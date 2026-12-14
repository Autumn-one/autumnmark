import { createHash, type Hash } from 'node:crypto'
import { inlineVideoThreshold } from '@shared/diskVideo'
import { diskImageInfo } from '@shared/diskImage'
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

const headerPattern = /data:(image\/[\w.+-]{1,64});(?:am-size|am-compact)=\d{1,16};base64,~ami-[a-f\d]{64}~|data:(image\/[\w.+-]{1,64});base64,|am3:|data:(video\/[\w.+-]{1,64});(?:am-size=\d{1,16};)?base64,/gi
const placeholder = 'data:image/png;base64,AAAA'
const videoPlaceholder = 'data:video/mp4;base64,AAAA'

// The retained text is used only to classify candidates. Keep the syntax at both
// page boundaries and around Markdown delimiters, never copy this into the file.
function syntaxFragment(value: string) {
  if (value.length < 4096) return value
  return value.replace(/[^\x60~<>[\]\\!()]+/g, prose => {
    if (prose.length < 4096) return prose
    const body = prose.slice(128, -128)
    const middle = /\n[\t ]*\r?\n/.test(body) ? '\n\n' : /[\r\n]/.test(body) ? '\n' : ''
    return prose.slice(0, 128) + (body.trim() ? 'word' : ' ') + middle + prose.slice(-128)
  })
}

// Keep the original source offsets, but let Muya distinguish actual image destinations
// from examples and prose without feeding the parser a multi-gigabyte URL.
export async function scanImageSpans(
  source: TextSource, editor = false, observeCompact?: (span: MediaSpan, part: string, final: boolean) => void
) {
  const fragments: string[] = []
  const candidates = new Map<number, MediaSpan>()
  const spans: MediaSpan[] = []
  const matcher = new RegExp(headerPattern)
  let maskedLength = 0
  let offset = 0
  let carry = ''
  let active: MediaSpan | undefined
  let digest: Hash | undefined
  function literal(value: string) {
    if (!value) return
    const text = syntaxFragment(value)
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
      if (span.header.includes(';am-size=') && hasPayload) spans.push(span)
      else if (span.end - span.start >= inlineVideoThreshold) {
        span.kind = 'inlineVideo'
        candidates.set(maskedLength, span)
      }
      literal(videoPlaceholder)
    } else if (span.kind === 'cache' || (hasPayload && (span.kind === 'compact' || isCompactImageMime(span.mime)))) {
      candidates.set(maskedLength, span)
      literal(placeholder)
    } else {
      literal(span.header)
    }
  }
  function scan(text: string, final: boolean) {
    // Leave a whole possible header for the next page. The longest marker is under 192 units.
    const limit = final ? text.length : Math.max(0, text.length - 192)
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
  for await (const part of source()) scan(carry + part, false)
  scan(carry, true)
  if (active) finish(active)
  if (candidates.size) {
    const result = await processImages(fragments.join(''), 'destinations')
    for (const [start, span] of candidates) {
      const destination = result.destinations?.get(start)
      // A URL such as an SVG data URI with a #fragment must never be rewritten by prefix.
      const video = span.kind === 'inlineVideo'
      if (destination?.kind === (video ? 'video' : 'image') &&
          destination.end === start + (video ? videoPlaceholder : placeholder).length) {
        spans.push({ ...span, unquoted: destination.unquoted })
      } else if (span.kind === 'cache') {
        // Moving the image into code or prose removes the syntax that would decode am3 on reopen.
        spans.push({ ...span, keepBase64: true })
      }
    }
  }
  return spans.sort((a, b) => a.start - b.start)
}

/** The producer is replayed once after parsing. Consumers must exhaust each span in order. */
export async function* rewriteSpans(
  source: TextSource, spans: MediaSpan[],
  transform: (span: MediaSpan, input: AsyncIterable<string>) => AsyncIterable<string>
): AsyncGenerator<string> {
  const reader = source()[Symbol.asyncIterator]()
  let position = 0
  let pending = ''
  async function* until(end: number) {
    while (position < end) {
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
  try {
    for (const span of spans) {
      yield* until(span.start)
      yield* transform(span, until(span.end))
      if (position !== span.end) throw new Error('Image source was not consumed')
    }
    yield* until(Infinity)
  } finally {
    await reader.return?.()
  }
}
