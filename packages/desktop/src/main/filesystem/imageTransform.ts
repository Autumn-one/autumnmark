import { inlineVideoReferenceLength, inlineVideoThreshold } from '@shared/diskVideo'
import { createHash } from 'node:crypto'
import { embeddedImageDestination, findLinkedDocumentMedia, findStoredDocumentMedia } from '@muyajs/core/clipboard/pastedImageSources'
import type { LinkedMedia } from '@shared/types/ipc'
import { applyMarkdownEdits, type MarkdownEdit } from '@shared/markdownEdits'
import { decodeCompactImage, encodeCompactImage, isCompactImageMime } from './compactImage/codec'

export type ImageStorage = 'compact' | 'base64'
export interface ImageJob {
  markdown: string
  operation: ImageStorage | 'auto' | 'inspect' | 'expand' | 'columns' | 'destinations' | 'media' | 'compactSource'
}
export interface ImageResult {
  markdown: string
  compact: number
  base64: number
  changed: number
  originals?: Map<string, string>
  links?: LinkedMedia[]
  destinations?: Map<number, { end: number; unquoted: boolean; kind: 'image' | 'video' }>
  /** Change in editor columns keyed by the destination's original UTF-16 offset. */
  columnChanges?: Map<number, number>
}

// Retain both directions for repeated inline previews and source requests.
const cache = new Map<string, { compact: string; base64: string; cost: number }>()
const cacheBudget = 48 * 1024 ** 2
let cacheSize = 0

function cacheKey(url: string) {
  return createHash('sha256').update(url, 'utf16le').digest('hex')
}

function remember(compact: string, base64: string) {
  const cost = compact.length * 2 + base64.length
  if (cost > cacheBudget) return
  const key = cacheKey(base64)
  if (cache.has(key)) return
  while (cacheSize + cost > cacheBudget && cache.size) {
    const oldest = cache.entries().next().value
    if (!oldest) break
    cacheSize -= oldest[1].cost
    cache.delete(oldest[0])
    cache.delete(cacheKey(oldest[1].compact))
  }
  const item = { compact, base64, cost }
  cache.set(key, item)
  cache.set(cacheKey(compact), item)
  cacheSize += cost
}

function toBase64(url: string) {
  const cached = cache.get(cacheKey(url))
  if (cached?.compact === url) return cached.base64
  const { bytes, mime } = decodeCompactImage(url)
  const base64 = 'data:' + mime + ';base64,' + bytes.toString('base64')
  remember(url, base64)
  return base64
}

function toCompact(url: string, mime: string, offset: number) {
  const cached = cache.get(cacheKey(url))
  if (cached?.base64 === url) return cached.compact
  const data = url.slice(offset)
  const bytes = Buffer.from(data, 'base64')
  // Buffer.from accepts arbitrary punctuation and incomplete groups. Never silently
  // rewrite malformed data as a different image.
  const canonical = bytes.toString('base64')
  if (!bytes.length ||
      (data !== canonical && data !== canonical.replace(/=+$/, ''))) return
  const compact = encodeCompactImage(bytes, mime)
  remember(compact, 'data:' + mime.toLowerCase() + ';base64,' + canonical)
  return compact
}

export function transformImages({ markdown, operation }: ImageJob): ImageResult {
  if (operation === 'compactSource') {
    const header = /^data:(image\/[\w.+-]+);base64,/i.exec(markdown)
    const url = header && isCompactImageMime(header[1]) ? toCompact(markdown, header[1], header[0].length) : undefined
    const originals = new Map<string, string>()
    if (url && header) {
      const digest = createHash('sha256').update(markdown.slice(header[0].length), 'base64').digest('hex')
      originals.set(cacheKey(url), header[1].toLowerCase() + '/' + digest)
    }
    return { markdown: url ?? '', compact: 0, base64: 1, changed: url ? 1 : 0, originals }
  }
  const edits: MarkdownEdit[] = []
  let compact = 0
  let base64 = 0
  const replacements = new Map<string, string>()
  const originals = new Map<string, string>()
  const media = findStoredDocumentMedia(markdown)
  if (operation === 'destinations' || operation === 'media') {
    const destinations = new Map<number, { end: number; unquoted: boolean; kind: 'image' | 'video' }>()
    for (const item of media) {
      destinations.set(item.start, { end: item.end, unquoted: !!item.unquotedAttribute, kind: item.kind })
    }
    const links = operation === 'media' ? findLinkedDocumentMedia(markdown) : undefined
    return { markdown: '', compact, base64, changed: 0, destinations, links }
  }
  for (const item of media) {
    if (item.kind !== 'image') continue
    const { src, start, end } = item
    let replacement = replacements.get(src)
    if (src.startsWith('am3:')) {
      compact++
      if (operation !== 'base64' && operation !== 'expand' && operation !== 'columns') continue
      if (!replacement) {
        replacement = toBase64(src)
        if (operation === 'expand') {
          const mime = replacement.slice(5, replacement.indexOf(';'))
          const digest = createHash('sha256').update(replacement.slice(replacement.indexOf(',') + 1), 'base64').digest('hex')
          originals.set(cacheKey(src), mime + '/' + digest)
        }
      }
    } else {
      const header = /^data:(image\/[\w.+-]+);base64,/i.exec(src)
      if (!header || !isCompactImageMime(header[1])) continue
      base64++
      if (operation !== 'compact' && operation !== 'auto') continue
      if (!replacement) replacement = toCompact(src, header[1], header[0].length)
      if (!replacement && operation === 'auto') continue
      if (!replacement) throw new Error('Invalid Base64 image')
    }
    replacements.set(src, replacement)
    edits.push({ start, end, text: embeddedImageDestination(item, replacement) })
  }
  if (operation === 'columns') {
    const columnChanges = new Map(edits.map(edit => [edit.start, edit.text.length - (edit.end - edit.start)]))
    for (const item of media) {
      if (item.kind === 'video' && item.src.length >= inlineVideoThreshold && /^data:video\//i.test(item.src)) {
        columnChanges.set(item.start, item.src.indexOf(',') + 1 + inlineVideoReferenceLength - item.src.length)
      }
    }
    return { markdown: '', compact, base64, changed: 0, columnChanges }
  }
  return { markdown: operation === 'inspect' ? '' : applyMarkdownEdits(markdown, edits), compact, base64, changed: edits.length, originals }
}
