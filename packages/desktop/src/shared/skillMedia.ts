export type SkillMediaKind = 'image' | 'video'
export type SkillMediaEncoding = 'base64' | 'compact' | 'staged' | 'attachment'

export interface SkillMediaItem {
  ref: string
  kind: SkillMediaKind
  mime: string
  encoding: SkillMediaEncoding
  bytes?: number
  line: number
}

export interface SkillMediaSpan extends SkillMediaItem {
  start: number
  end: number
  headerLength: number
}

export interface SkillMediaProjection {
  markdown: string
  media: SkillMediaItem[]
  spans: SkillMediaSpan[]
  prefix: string
}

export interface SkillMediaProjectionOptions {
  compactMime?: (raw: string) => string | undefined
}

export type SkillTextEdit =
  | { oldText: string; newText: string; replaceAll?: boolean }
  | { startLine: number; endLine: number; text: string }

const defaultPrefix = 'autumnmark-media:'
const headerPattern = /data:(image|video)\/([\w.+-]{1,64})((?:;[\w-]+=[\w.%+-]+)*);base64,|am3:/gi
const amSizePattern = /(?:^|;)am-size=([1-9]\d{0,15}|0)(?:$|;)/i
const amCompactPattern = /(?:^|;)am-compact=1(?:$|;)/i

function isBase64Start(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || (code >= 48 && code <= 57) || code === 43 || code === 47
}

function isBase64Char(code: number): boolean {
  return isBase64Start(code) || code === 61
}

function isCompactStart(code: number): boolean {
  return (code >= 0x00a1 && code <= 0x00ac) || (code >= 0x00ae && code <= 0x01ff)
}

function isCompactChar(code: number): boolean {
  return (code >= 0x00a1 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd)
}

function isHexChar(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 70) || (code >= 97 && code <= 102)
}

function matchStagedToken(source: string, offset: number, marker: '~ami-' | '~amv-'): boolean {
  if (!source.startsWith(marker, offset) || offset + 70 > source.length || source.charCodeAt(offset + 69) !== 126) {
    return false
  }
  for (let i = offset + 5; i < offset + 69; i++) {
    if (!isHexChar(source.charCodeAt(i))) return false
  }
  return true
}

function matchPrivateVideoToken(source: string, offset: number): boolean {
  if (offset + 18 > source.length || source.charCodeAt(offset) !== 0xe200 || source.charCodeAt(offset + 17) !== 0xe201) {
    return false
  }
  for (let i = offset + 1; i < offset + 17; i++) {
    const code = source.charCodeAt(i)
    if (code < 0xe300 || code > 0xe3ff) return false
  }
  return true
}

function fnv1aRange(source: string, start: number, end: number, seed = 0x811c9dc5): number {
  let hash = seed
  for (let i = start; i < end; i++) {
    hash = Math.imul(hash ^ source.charCodeAt(i), 0x01000193)
  }
  return hash >>> 0
}

function countNewlines(source: string, start: number, end: number): number {
  let count = 0
  let pos = source.indexOf('\n', start)
  while (pos !== -1 && pos < end) {
    count++
    pos = source.indexOf('\n', pos + 1)
  }
  return count
}

function choosePrefix(source: string, rawSpans: readonly { start: number; end: number }[]): string {
  const proseHas = (candidate: string): boolean => {
    let cursor = 0
    for (const span of rawSpans) {
      if (source.slice(cursor, span.start).includes(candidate)) return true
      cursor = span.end
    }
    return source.slice(cursor).includes(candidate)
  }
  if (!proseHas(defaultPrefix)) return defaultPrefix
  let seed = 0x811c9dc5
  for (const span of rawSpans) {
    seed = Math.imul(seed ^ span.start ^ span.end, 0x01000193) >>> 0
  }
  for (let attempt = 0; attempt < 64; attempt++) {
    const tag = ((seed + attempt) >>> 0).toString(16).padStart(8, '0')
    const candidate = `autumnmark-media-${tag}:`
    if (!proseHas(candidate)) return candidate
  }
  throw new Error('media-prefix-collision')
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface RawMediaSpan {
  start: number
  end: number
  headerLength: number
  kind: SkillMediaKind
  mime: string
  encoding: SkillMediaEncoding
  bytes?: number
  line: number
  hash: string
}

export function projectSkillMedia(source: string, options?: SkillMediaProjectionOptions): SkillMediaProjection {
  const matcher = new RegExp(headerPattern.source, 'gi')
  const rawSpans: RawMediaSpan[] = []
  let cursor = 0
  let line = 1

  while (cursor < source.length) {
    matcher.lastIndex = cursor
    const match = matcher.exec(source)
    if (!match) break
    const start = match.index
    const header = match[0]
    const payloadStart = start + header.length
    line += countNewlines(source, cursor, start)

    let end = payloadStart
    let kind: SkillMediaKind
    let mime: string
    let encoding: SkillMediaEncoding
    let bytes: number | undefined

    if (header.toLowerCase() === 'am3:') {
      if (header !== 'am3:' || payloadStart >= source.length || !isCompactStart(source.charCodeAt(payloadStart))) {
        cursor = payloadStart
        continue
      }
      while (end < source.length && isCompactChar(source.charCodeAt(end))) end++
      if (end - payloadStart < 2) {
        cursor = payloadStart
        continue
      }
      kind = 'image'
      encoding = 'compact'
      const prefixSample = source.slice(payloadStart, Math.min(end, payloadStart + 24))
      try {
        mime = options?.compactMime?.(prefixSample) ?? 'image/unknown'
      } catch {
        mime = 'image/unknown'
      }
    } else {
      kind = match[1].toLowerCase() === 'video' ? 'video' : 'image'
      mime = `${kind}/${match[2].toLowerCase()}`
      const params = match[3] ?? ''
      if (kind === 'image' && matchStagedToken(source, payloadStart, '~ami-')) {
        end = payloadStart + 70
        const isCompact = amCompactPattern.test(params)
        encoding = isCompact ? 'compact' : 'staged'
        const sizeMatch = amSizePattern.exec(params)
        if (!isCompact && sizeMatch) bytes = Number(sizeMatch[1])
      } else if (kind === 'video' && matchStagedToken(source, payloadStart, '~amv-')) {
        end = payloadStart + 70
        encoding = 'staged'
        const sizeMatch = amSizePattern.exec(params)
        if (sizeMatch) bytes = Number(sizeMatch[1])
      } else if (kind === 'video' && matchPrivateVideoToken(source, payloadStart)) {
        end = payloadStart + 18
        encoding = 'attachment'
      } else if (payloadStart < source.length && isBase64Start(source.charCodeAt(payloadStart))) {
        while (end < source.length && isBase64Char(source.charCodeAt(end))) end++
        encoding = 'base64'
        const payloadLen = end - payloadStart
        let padding = 0
        if (payloadLen >= 1 && source.charCodeAt(end - 1) === 61) padding++
        if (payloadLen >= 2 && source.charCodeAt(end - 2) === 61) padding++
        bytes = Math.max(0, Math.floor((payloadLen * 3) / 4) - padding)
      } else {
        cursor = payloadStart
        continue
      }
    }

    const hash = fnv1aRange(source, start, end).toString(16).padStart(8, '0')
    rawSpans.push({ start, end, headerLength: header.length, kind, mime, encoding, bytes, line, hash })
    cursor = end
  }

  if (!rawSpans.length) {
    return { markdown: source, media: [], spans: [], prefix: defaultPrefix }
  }

  const prefix = choosePrefix(source, rawSpans)
  const parts: string[] = []
  const spans: SkillMediaSpan[] = []
  const media: SkillMediaItem[] = []
  let lastEnd = 0

  for (const [index, raw] of rawSpans.entries()) {
    const tag = raw.kind === 'video' ? 'vid' : 'img'
    const ref = `${prefix}${tag}-${index + 1}-${raw.hash}`
    const item: SkillMediaItem = {
      ref,
      kind: raw.kind,
      mime: raw.mime,
      encoding: raw.encoding,
      ...(raw.bytes !== undefined ? { bytes: raw.bytes } : {}),
      line: raw.line
    }
    media.push(item)
    spans.push({ ...item, start: raw.start, end: raw.end, headerLength: raw.headerLength })
    parts.push(source.slice(lastEnd, raw.start), ref)
    lastEnd = raw.end
  }
  parts.push(source.slice(lastEnd))

  return { markdown: parts.join(''), media, spans, prefix }
}

export function restoreSkillMedia(edited: string, source: string, projection: SkillMediaProjection): string {
  if (!projection.spans.length) return edited
  const byRef = new Map(projection.spans.map(span => [span.ref, span]))
  const pattern = new RegExp(escapeRegExp(projection.prefix) + '[\\w-]*', 'g')
  return edited.replace(pattern, reference => {
    const span = byRef.get(reference)
    if (!span) throw new Error('unknown-media-reference')
    return source.slice(span.start, span.end)
  })
}

export function sliceMarkdownLines(
  markdown: string,
  startLine?: number,
  endLine?: number,
  maxLength?: number
): { markdown: string; totalLines: number; startLine: number; endLine: number; truncated: boolean } {
  const lines = markdown.split(/\r?\n/)
  const totalLines = lines.length
  const from = startLine === undefined ? 1 : Math.max(1, Math.min(startLine, totalLines))
  const to = endLine === undefined ? totalLines : Math.max(from, Math.min(endLine, totalLines))
  if (from === 1 && to === totalLines && (maxLength === undefined || markdown.length <= maxLength)) {
    return { markdown, totalLines, startLine: 1, endLine: totalLines, truncated: false }
  }

  const lineEnding = markdown.includes('\r\n') ? '\r\n' : '\n'
  const selected = lines.slice(from - 1, to)
  if (maxLength === undefined) {
    return {
      markdown: selected.join(lineEnding),
      totalLines,
      startLine: from,
      endLine: to,
      truncated: from > 1 || to < totalLines
    }
  }

  const kept: string[] = []
  let length = 0
  let truncated = from > 1 || to < totalLines
  for (const item of selected) {
    const addition = (kept.length ? lineEnding.length : 0) + item.length
    if (kept.length > 0 && length + addition > maxLength) {
      truncated = true
      break
    }
    if (!kept.length && item.length > maxLength) {
      kept.push(item.slice(0, maxLength))
      truncated = true
      break
    }
    kept.push(item)
    length += addition
  }
  return {
    markdown: kept.join(lineEnding),
    totalLines,
    startLine: from,
    endLine: from + kept.length - 1,
    truncated
  }
}

export function applySkillTextEdits(markdown: string, edits: readonly SkillTextEdit[]): string {
  if (!edits.length) return markdown
  const lineEnding = markdown.includes('\r\n') ? '\r\n' : '\n'
  let current = markdown
  for (const edit of edits) {
    if ('oldText' in edit) {
      if (typeof edit.oldText !== 'string' || !edit.oldText.length || typeof edit.newText !== 'string') {
        throw new Error('invalid-edit')
      }
      const first = current.indexOf(edit.oldText)
      if (first === -1) throw new Error('edit-target-not-found')
      if (edit.replaceAll) {
        current = current.split(edit.oldText).join(edit.newText)
      } else {
        const second = current.indexOf(edit.oldText, first + edit.oldText.length)
        if (second !== -1) throw new Error('edit-target-ambiguous')
        current = current.slice(0, first) + edit.newText + current.slice(first + edit.oldText.length)
      }
    } else {
      const { startLine, endLine, text } = edit
      if (!Number.isSafeInteger(startLine) || !Number.isSafeInteger(endLine) || typeof text !== 'string') {
        throw new Error('invalid-edit')
      }
      const lines = current.split(/\r?\n/)
      if (startLine < 1 || endLine < startLine || endLine > lines.length) {
        throw new Error('edit-line-out-of-range')
      }
      const replacementLines = text.length ? text.split(/\r?\n/) : []
      lines.splice(startLine - 1, endLine - startLine + 1, ...replacementLines)
      current = lines.join(lineEnding)
    }
  }
  return current
}
