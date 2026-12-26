import { createHash, type Hash } from 'node:crypto'
import { inlineVideoThreshold } from '@shared/diskVideo'
import { diskImageInfo } from '@shared/diskImage'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { LARGE_FILE_PAGE_BYTES } from '@shared/largeFile'
import type { LinkedMedia } from '@shared/types/ipc'
import { processImages } from './imageStorage'
import { isCompactImageMime } from './compactImage/codec'
import type { CompactRange } from './compactImage/reuse'

export type TextSource = () => AsyncIterable<string>

export interface MediaSpan {
  start: number
  end: number
  header: string
  mime: string
  kind: 'compact' | 'base64' | 'cache' | 'video' | 'inlineVideo'
  unquoted?: boolean
  framed?: boolean
  padding?: number
  keepBase64?: boolean
  compactDigest?: string
  compactPrefix?: string
  imageKey?: string
  reuse?: CompactRange
}

export function stringSource(text: string): TextSource {
  return async function* () {
    let offset = 0
    while (offset < text.length) {
      let end = Math.min(text.length, offset + 128 * 1024)
      const last = text.charCodeAt(end - 1)
      if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--
      yield text.slice(offset, end)
      offset = end
    }
  }
}

const headerPattern = /data:(image\/[\w.+-]{1,64});(?:am-size|am-compact)=\d{1,16}(?:;am-store=(?:compact|base64))?;base64,~ami-[a-f\d]{64}~|data:(image\/[\w.+-]{1,64});base64,|am3:|data:(video\/[\w.+-]{1,64});(?:am-size=\d{1,16};)?base64,/gi
const placeholder = 'data:image/png;base64,AAAA'
const videoPlaceholder = 'data:video/mp4;base64,AAAA'

// The retained text is used only to classify candidates. Keep the syntax at both
// page boundaries and around Markdown delimiters, never copy this into the file.
function syntaxFragment(value: string, shortened?: (start: number, length: number, removed: number) => void) {
  if (value.length < 4096) return value
  let delta = 0
  return value.replace(/[^\x60~<>[\]\\!()]+/g, (prose, offset: number) => {
    if (prose.length < 4096) return prose
    const body = prose.slice(128, -128)
    const middle = /\n[\t ]*\r?\n/.test(body) ? '\n\n' : /[\r\n]/.test(body) ? '\n' : ''
    const replacement = (body.trim() ? 'word' : ' ') + middle
    const removed = body.length - replacement.length
    shortened?.(offset + 128 - delta, replacement.length, removed)
    delta += removed
    return prose.slice(0, 128) + replacement + prose.slice(-128)
  })
}

type CompactObserver = (span: MediaSpan, part: string, final: boolean) => void

export async function scanImageSpans(
  source: TextSource, editor = false, observeCompact?: CompactObserver,
  links?: LinkedMedia[]
) {
  const spans: MediaSpan[] = []
  for await (const span of imageDestinations(source, { editor, observeCompact, links })) spans.push(span)
  return spans.sort((a, b) => a.start - b.start)
}

// A preview can stop at the matching destination. Saves keep absolute offsets
// but must not retain a document-sized syntax string for the worker.
export async function* imageDestinations(source: TextSource, options: {
  editor?: boolean; observeCompact?: CompactObserver; links?: LinkedMedia[]; preview?: AbortSignal
}) {
  const { editor, observeCompact, links, preview } = options
  const fragments: string[] = []
  let candidates = new Map<number, MediaSpan>()
  const videos: MediaSpan[] = []
  const matcher = new RegExp(headerPattern)
  let maskedLength = 0
  let offset = 0
  let carry = ''
  let active: MediaSpan | undefined
  let digest: Hash | undefined
  const cuts: { start: number; end: number; removed: number }[] = []
  function shortened(offset: number, length: number, removed: number) {
    const start = maskedLength + offset
    cuts.push({ start, end: start + length, removed })
  }
  function literal(value: string, span?: MediaSpan) {
    if (!value) return
    if (links && span) shortened(0, value.length, span.end - span.start - value.length)
    const text = syntaxFragment(value, links ? shortened : undefined)
    fragments.push(text)
    maskedLength += text.length
  }
  function finish(span: MediaSpan) {
    if (span.kind === 'compact') {
      span.compactDigest = digest?.digest('hex')
      digest = undefined
      observeCompact?.(span, '', true)
    }
    const hasPayload = span.end > span.start + span.header.length
    if (span.kind === 'video') {
      if (span.header.includes(';am-size=') && hasPayload) {
        if (!preview) videos.push(span)
      } else if (span.end - span.start >= inlineVideoThreshold) {
        span.kind = 'inlineVideo'
        candidates.set(maskedLength, span)
      }
      literal(videoPlaceholder, span)
    } else if (span.kind === 'cache' || (hasPayload && (span.kind === 'compact' || isCompactImageMime(span.mime)))) {
      candidates.set(maskedLength, span)
      literal(placeholder, span)
    } else {
      literal(span.header, span)
    }
  }
  function scan(text: string, final: boolean) {
    // Leave room for a complete attachment header and its optional storage hint across pages.
    const limit = final ? text.length : Math.max(0, text.length - 256)
    let pos = 0
    while (pos < limit) {
      if (active) {
        const piece = text.slice(pos)
        const end = piece.search(active.kind === 'compact' ? /[^\u00a1-\ud7ff\ue000-\ufffd]/ : /[^a-z\d+/=]/i)
        if (active.kind === 'compact' && active.end === active.start + 4) active.framed = piece.startsWith('ǿ')
        const consumed = end < 0 ? piece.length : end
        if (active.kind === 'compact' && consumed) {
          const fragment = piece.slice(0, consumed)
          digest?.update(fragment, 'utf16le')
          const prefix = active.compactPrefix ?? ''
          if (prefix.length < 12) active.compactPrefix = prefix + fragment.slice(0, 12 - prefix.length)
          observeCompact?.(active, fragment, false)
        }
        if (active.kind === 'base64' && consumed) {
          let paddingStart = consumed
          while (paddingStart && piece[paddingStart - 1] === '=') paddingStart--
          // The two padding characters can fall on opposite sides of a page boundary.
          const previous = paddingStart ? 0 : (active.padding ?? 0)
          active.padding = previous + consumed - paddingStart
        }
        pos += consumed
        active.end = offset + pos
        if (end < 0) break
        finish(active)
        active = undefined
        continue
      }
      matcher.lastIndex = pos
      const match = matcher.exec(text)
      if (!match || match.index >= limit) {
        literal(text.slice(pos, limit))
        pos = limit
        break
      }
      literal(text.slice(pos, match.index))
      const [header, cached, image, video] = match
      pos = matcher.lastIndex
      const span: MediaSpan = {
        start: offset + match.index, end: offset + pos, header,
        mime: (cached ?? image ?? video ?? '').toLowerCase(),
        kind: cached ? 'cache' : image ? 'base64' : video ? 'video' : 'compact'
      }
      if (span.kind === 'compact') digest = createHash('sha256').update(header, 'utf16le')
      if (cached) {
        if (editor && diskImageInfo(header)) finish(span)
        else literal(header)
      } else active = span
    }
    offset += pos
    carry = text.slice(pos)
  }
  for await (const part of source()) {
    preview?.throwIfAborted()
    scan(carry + part, false)
    if (links || (preview ? !candidates.size && maskedLength < LARGE_FILE_PAGE_BYTES : maskedLength < 8 * LARGE_FILE_PAGE_BYTES)) continue
    const text = fragments.join('')
    const boundary = previewBoundary(text)
    if (!boundary) continue
    const prefix = blockPrefix(text.slice(0, boundary))
    const remaining = new Map<number, MediaSpan>()
    let last = -1
    for (const [start, span] of candidates) {
      if (start >= boundary) {
        remaining.set(prefix.length + start - boundary, span)
        candidates.delete(start)
      } else last = start
    }
    if (last >= 0) {
      const blank = /\n\r?\n/g
      blank.lastIndex = last
      const after = blank.exec(text)
      yield* classify(preview && after ? text.slice(0, blank.lastIndex) : text)
    }
    candidates = remaining
    fragments.length = 0
    fragments.push(prefix + text.slice(boundary))
    maskedLength = fragments[0].length
  }
  scan(carry, true)
  if (active) finish(active)
  yield* videos
  if (candidates.size || links) yield* classify(fragments.join(''))

  async function* classify(text: string) {
    const result = await processImages(text, links ? 'media' : 'destinations', preview)
    // Link edits use original file offsets. Never treat shortened text as a real file path.
    if (links && result.links) {
      let index = 0
      let delta = 0
      for (const { start, end, src, kind, unquotedAttribute, singleQuotedAttribute, referenceTitle } of result.links) {
        while (index < cuts.length && cuts[index].end <= start) {
          delta += cuts[index].removed
          index++
        }
        if (index < cuts.length && cuts[index].start < end) continue
        links.push({ start: start + delta, end: end + delta, src, kind, unquotedAttribute, singleQuotedAttribute, referenceTitle })
      }
    }
    for (const [start, span] of candidates) {
      const destination = result.destinations?.get(start)
      // A URL such as an SVG data URI with a #fragment must never be rewritten by prefix.
      const video = span.kind === 'inlineVideo'
      if (destination?.kind === (video ? 'video' : 'image') &&
          destination.end === start + (video ? videoPlaceholder : placeholder).length) {
        yield { ...span, unquoted: destination.unquoted }
      } else if (span.kind === 'cache') {
        // Moving the image into code or prose removes the syntax that would decode am3 on reopen.
        yield { ...span, keepBase64: true }
      }
    }
  }
}

function previewBoundary(text: string) {
  const blank = Math.max(text.lastIndexOf('\n\n'), text.lastIndexOf('\n\r\n'))
  if (blank >= 0 && text.length - blank <= LARGE_FILE_PAGE_BYTES) return blank + (text[blank + 1] === '\r' ? 3 : 2)
  if (text.length < LARGE_FILE_PAGE_BYTES) return 0
  // A single paragraph can be longer than the JS string limit. Keep a suffix
  // for destinations whose surrounding markup crosses the page boundary.
  const limit = text.length - LARGE_FILE_PAGE_BYTES / 4
  const line = text.lastIndexOf('\n', limit)
  return line > limit / 2 ? line + 1 : limit
}

function blockPrefix(text: string) {
  if (!/\x60{3}|~{3}|<[!?a-z]/i.test(text)) return ''
  const context = new MarkdownContextIndex(undefined, false)
  context.addPage(text, true)
  return context.blockPrefix
}

/** The producer is replayed once after parsing. Consumers must exhaust each span in order. */
export function spanReader(source: TextSource, signal?: AbortSignal) {
  const reader = source()[Symbol.asyncIterator]()
  let position = 0
  let pending = ''
  async function* until(end: number) {
    while (position < end) {
      signal?.throwIfAborted()
      if (!pending) {
        const next = await reader.next()
        if (next.done) {
          if (end !== Infinity) throw new Error('Incomplete image source')
          return
        }
        pending = next.value
      }
      const size = Math.min(pending.length, end - position)
      const piece = pending.slice(0, size)
      position += size
      pending = pending.slice(size)
      if (piece) yield piece
    }
  }
  return { until, position: () => position, close: () => reader.return?.() }
}

export async function* rewriteSpans<T extends { start: number; end: number }, R extends string | Buffer>(
  source: TextSource, spans: T[],
  transform: (span: T, input: AsyncIterable<string>) => AsyncIterable<R>
): AsyncGenerator<string | R> {
  const { until, position, close } = spanReader(source)
  try {
    for (const span of spans) {
      yield* until(span.start)
      yield* transform(span, until(span.end))
      if (position() !== span.end) throw new Error('Image source was not consumed')
    }
    yield* until(Infinity)
  } finally {
    await close()
  }
}
