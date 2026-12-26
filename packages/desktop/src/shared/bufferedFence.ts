import type { BufferedTextPosition, BufferedTextRange } from './largeFile'
import { MarkdownContextIndex, splitQuotePrefix } from './markdownContextIndex'

export interface ParsedFenceOpener {
  marker: '`' | '~'
  length: number
  indent: number
  quoteDepth: number
  quotePrefix: string
  linePrefix: string
  opening: string
}

export interface BufferedFenceBounds {
  opener: ParsedFenceOpener
  blockStart: BufferedTextPosition
  bodyStart: BufferedTextPosition
  /** End of code text, excluding the single separator newline before a closing fence or EOF. */
  bodyEnd: BufferedTextPosition
  /** Exclusive end of the body span including its trailing separator newline; preserves fences on replace. */
  replaceEnd: BufferedTextPosition
  /** Start of the first content after the fence (after the closing fence line, or at quote break / EOF). */
  blockEnd: BufferedTextPosition
  closedByFence: boolean
  hadTrailingNewline: boolean
}

export interface BufferedFencePage {
  index: number
  normalized: string
}

const fenceOpenerLine = /^( {0,3})(`{3,}|~{3,})(.*)$/
const fenceCloserLine = /^ {0,3}(`{3,}|~{3,})[ \t]*$/
const MAX_LINE_SCAN_CHARS = 4096

export function parseFenceOpener(line: string): ParsedFenceOpener | null {
  const quote = splitQuotePrefix(line)
  const match = fenceOpenerLine.exec(quote.text)
  if (!match) return null
  const marker = match[2][0] as '`' | '~'
  if (marker === '`' && match[3].includes('`')) return null
  const quotePrefix = line.slice(0, line.length - quote.text.length)
  const indent = match[1].length
  return {
    marker,
    length: match[2].length,
    indent,
    quoteDepth: quote.depth,
    quotePrefix,
    linePrefix: quotePrefix + ' '.repeat(indent),
    opening: line
  }
}

export function unformatFenceBody(rawBody: string, opener: ParsedFenceOpener): string {
  const normalized = rawBody.replace(/\r\n?/g, '\n')
  if (opener.quoteDepth === 0 && opener.indent === 0) return normalized
  return normalized.split('\n').map(line => {
    const content = splitQuotePrefix(line, opener.quoteDepth).text
    let spaces = 0
    while (spaces < opener.indent && content[spaces] === ' ') spaces++
    return content.slice(spaces)
  }).join('\n')
}

export function formatFenceReplacement(
  text: string, opener: ParsedFenceOpener, lineEnding: 'lf' | 'crlf', needsTrailingNewline: boolean
): string {
  if (!text) return ''
  const eol = lineEnding === 'crlf' ? '\r\n' : '\n'
  const normalized = text.replace(/\r\n?/g, '\n')
  const prefixed = opener.linePrefix
    ? normalized.split('\n').map(line => opener.linePrefix + line).join('\n')
    : normalized
  const formatted = eol === '\r\n' ? prefixed.replaceAll('\n', eol) : prefixed
  return needsTrailingNewline ? formatted + eol : formatted
}

export function fenceBodyRange(bounds: BufferedFenceBounds): BufferedTextRange {
  return { start: bounds.bodyStart, end: bounds.bodyEnd }
}

/**
 * Incremental CommonMark fenced-block end scanner over normalized-LF pages.
 * Feed chunks from `blockStart` onward until `bounds` becomes defined, then call `finish` at EOF.
 */
export class FenceEndScanner {
  bounds: BufferedFenceBounds | undefined
  private _inOpener = true
  private _bodyStart: BufferedTextPosition | undefined
  private _lineStart: BufferedTextPosition
  private _lineText = ''
  private _lineTooLong = false
  private _quotePrefixValid = true
  private _prevLineContentEnd: BufferedTextPosition
  private _prevLineHadNewline = false
  private _lastPosition: BufferedTextPosition

  constructor(
    private readonly _opener: ParsedFenceOpener,
    private readonly _blockStart: BufferedTextPosition,
    knownBodyStart?: BufferedTextPosition
  ) {
    this._inOpener = !knownBodyStart
    this._bodyStart = knownBodyStart
    this._lineStart = knownBodyStart ?? _blockStart
    this._prevLineContentEnd = knownBodyStart ?? _blockStart
    this._lastPosition = knownBodyStart ?? _blockStart
  }

  feed(pageIndex: number, normalized: string, startOffset = 0): BufferedFenceBounds | undefined {
    if (this.bounds) return this.bounds
    const length = normalized.length
    let cursor = Math.min(Math.max(0, startOffset), length)
    this._lastPosition = { page: pageIndex, offset: length }

    if (this._inOpener) {
      const newline = normalized.indexOf('\n', cursor)
      if (newline < 0) return
      cursor = newline + 1
      this._inOpener = false
      const bodyStart = { page: pageIndex, offset: cursor }
      this._bodyStart = bodyStart
      this._lineStart = bodyStart
      this._prevLineContentEnd = bodyStart
    }

    while (cursor < length) {
      if (!this._lineText && !this._lineTooLong) {
        this._lineStart = { page: pageIndex, offset: cursor }
      }
      const newline = normalized.indexOf('\n', cursor)
      if (newline < 0) {
        this._appendPartial(normalized.slice(cursor))
        return
      }
      this._appendPartial(normalized.slice(cursor, newline))
      const lineContentEnd: BufferedTextPosition = { page: pageIndex, offset: newline }
      const nextLineStart: BufferedTextPosition = { page: pageIndex, offset: newline + 1 }
      this._completeLine(lineContentEnd, nextLineStart)
      if (this.bounds) return this.bounds
      cursor = newline + 1
    }
    return this.bounds
  }

  finish(eof: BufferedTextPosition = this._lastPosition): BufferedFenceBounds {
    if (this.bounds) return this.bounds
    if (this._inOpener || !this._bodyStart) {
      this.bounds = {
        opener: this._opener,
        blockStart: this._blockStart,
        bodyStart: eof,
        bodyEnd: eof,
        replaceEnd: eof,
        blockEnd: eof,
        closedByFence: false,
        hadTrailingNewline: false
      }
      return this.bounds
    }
    if (this._lineText || this._lineTooLong) {
      this._completeLine(eof, eof)
      if (this.bounds) return this.bounds
      this.bounds = {
        opener: this._opener,
        blockStart: this._blockStart,
        bodyStart: this._bodyStart,
        bodyEnd: eof,
        replaceEnd: eof,
        blockEnd: eof,
        closedByFence: false,
        hadTrailingNewline: false
      }
      return this.bounds
    }
    this.bounds = {
      opener: this._opener,
      blockStart: this._blockStart,
      bodyStart: this._bodyStart,
      bodyEnd: this._prevLineHadNewline ? this._prevLineContentEnd : this._bodyStart,
      replaceEnd: eof,
      blockEnd: eof,
      closedByFence: false,
      hadTrailingNewline: this._prevLineHadNewline
    }
    return this.bounds
  }

  private _appendPartial(chunk: string): void {
    if (this._lineTooLong) return
    if (this._lineText.length + chunk.length > MAX_LINE_SCAN_CHARS) {
      const sample = (this._lineText + chunk).slice(0, MAX_LINE_SCAN_CHARS)
      this._quotePrefixValid = splitQuotePrefix(sample, this._opener.quoteDepth).depth === this._opener.quoteDepth
      this._lineText = ''
      this._lineTooLong = true
      return
    }
    this._lineText += chunk
  }

  private _completeLine(lineContentEnd: BufferedTextPosition, nextLineStart: BufferedTextPosition): void {
    const line = this._lineText
    const tooLong = this._lineTooLong
    const quoteValid = this._quotePrefixValid
    this._lineText = ''
    this._lineTooLong = false
    this._quotePrefixValid = true

    const bodyStart = this._bodyStart
    if (!bodyStart) return
    const quoteLost = tooLong
      ? !quoteValid
      : splitQuotePrefix(line, this._opener.quoteDepth).depth < this._opener.quoteDepth
    if (quoteLost) {
      this.bounds = {
        opener: this._opener,
        blockStart: this._blockStart,
        bodyStart,
        bodyEnd: this._prevLineHadNewline ? this._prevLineContentEnd : bodyStart,
        replaceEnd: this._lineStart,
        blockEnd: this._lineStart,
        closedByFence: false,
        hadTrailingNewline: this._prevLineHadNewline
      }
      return
    }

    if (!tooLong) {
      const quoted = splitQuotePrefix(line, this._opener.quoteDepth).text
      const match = fenceCloserLine.exec(quoted)
      if (match && match[1][0] === this._opener.marker && match[1].length >= this._opener.length) {
        this.bounds = {
          opener: this._opener,
          blockStart: this._blockStart,
          bodyStart,
          bodyEnd: this._prevLineHadNewline ? this._prevLineContentEnd : bodyStart,
          replaceEnd: this._lineStart,
          blockEnd: nextLineStart,
          closedByFence: true,
          hadTrailingNewline: this._prevLineHadNewline
        }
        return
      }
    }

    this._prevLineContentEnd = lineContentEnd
    this._prevLineHadNewline = nextLineStart.page !== lineContentEnd.page || nextLineStart.offset !== lineContentEnd.offset
    this._lineStart = nextLineStart
  }
}

/** Find the fence open at `prefixEnd` (normalized offset within `pages`), seeded by any fence active before `pages[0]`. */
export function findOpeningFenceAtPrefix(
  pages: readonly BufferedFencePage[], prefixEnd: number,
  seed?: { opening: string; start: BufferedTextPosition; bodyStart: BufferedTextPosition }
): { opener: ParsedFenceOpener; blockStart: BufferedTextPosition; bodyStart: BufferedTextPosition } | null {
  if (!pages.length) return null
  const index = new MarkdownContextIndex(undefined, pages[0].index === 0)
  if (seed) index.seedOpeningFence(seed.opening, seed.start, seed.bodyStart)
  let remaining = Math.max(0, prefixEnd)
  for (const page of pages) {
    if (remaining <= 0) break
    const slice = remaining < page.normalized.length ? page.normalized.slice(0, remaining) : page.normalized
    index.addPage(slice, false, page.index)
    remaining -= slice.length
  }
  const active = index.activeFence
  if (!active) return null
  const opener = parseFenceOpener(active.opening)
  return opener ? { opener, blockStart: active.start, bodyStart: active.bodyStart } : null
}

/** Scan synchronously across already-loaded `pages`; returns `null` if the fence continues past `pages`. */
export function resolveFenceBoundsInWindow(
  pages: readonly BufferedFencePage[], opener: ParsedFenceOpener,
  blockStart: BufferedTextPosition, endsDocument: boolean, knownBodyStart?: BufferedTextPosition
): BufferedFenceBounds | null {
  if (!pages.length) return null
  const resumeBody = knownBodyStart && knownBodyStart.page < pages[0].index ? knownBodyStart : undefined
  const scanner = new FenceEndScanner(opener, blockStart, resumeBody)
  let started = false
  for (const page of pages) {
    if (!resumeBody && page.index < blockStart.page) continue
    const offset = !resumeBody && page.index === blockStart.page ? blockStart.offset : 0
    started = true
    const found = scanner.feed(page.index, page.normalized, offset)
    if (found) {
      // Closing on line 0 of a resumed window needs the preceding page's final offset for bodyEnd.
      if (resumeBody && found.bodyEnd === resumeBody &&
          (found.replaceEnd.page > resumeBody.page || found.replaceEnd.offset > resumeBody.offset)) {
        return null
      }
      return found
    }
  }
  if (!started) return null
  return endsDocument ? scanner.finish() : null
}
