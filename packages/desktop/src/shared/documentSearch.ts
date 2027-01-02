import {
  StreamingMediaProjector, coversSearchMedia, safeSearchMatch, searchProjectedOffset, searchSourceOffset,
  type ISearchMediaSpan
} from '@muyajs/core/utils/searchMediaProjection'
import { hasWordBoundaries, searchPattern } from '@muyajs/core/utils/searchPattern'
import { SEARCH_PROJECTION_MAX_SPANS } from './searchProjection'

export interface DocumentSearchOptions {
  query: string
  caseSensitive: boolean
  wholeWord: boolean
  regexp: boolean
}

/** UTF-16 offsets in the normalized document. Context keeps any preceding text required by the matcher. */
export interface DocumentSearchCheckpoint {
  index: number
  start: number
  context: number
}

export interface DocumentSearchHit extends DocumentSearchCheckpoint {
  end: number
  groups?: Array<string | undefined>
}

export interface DocumentSearchBatch {
  count: number
  checkpoints: DocumentSearchCheckpoint[]
  first?: DocumentSearchHit
  selected?: DocumentSearchHit
}

export interface DocumentSearchRequest {
  text: string
  final: boolean
  origin?: number
  setup?: {
    options: DocumentSearchOptions
    checkpoint: DocumentSearchCheckpoint
    target?: number
    spans?: ISearchMediaSpan[]
  }
}

export type DocumentSearchResponse = DocumentSearchBatch | { error: 'lineTooLong' | 'failed' }

const CHECKPOINT_INTERVAL = 4096
const MAX_REGEX_LINE = 32 * 1024 ** 2

function patternFor({ query, caseSensitive, wholeWord, regexp }: DocumentSearchOptions): RegExp | undefined {
  if (!regexp && caseSensitive && !wholeWord) return
  const source = regexp ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return searchPattern(source, caseSensitive ? 'gd' : 'gid', wholeWord, true)
}

export class SearchLineTooLong extends Error {}

export class DocumentSearchScanner {
  private readonly _pattern: RegExp | undefined
  private _count: number
  private _offset: number
  private _minimum: number
  private _tail = ''
  private _lineParts: string[] = []
  private _lineLength = 0
  private readonly _projector: StreamingMediaProjector | undefined
  private readonly _spans: ISearchMediaSpan[]
  private readonly _sourceBase: number
  private readonly _projectedBase: number

  constructor(
    private readonly _options: DocumentSearchOptions,
    checkpoint: DocumentSearchCheckpoint,
    private readonly _target?: number,
    spans?: ISearchMediaSpan[]
  ) {
    this._pattern = patternFor(_options)
    this._count = checkpoint.index
    // A restarted streaming projector uses local coordinates; snapshots retain document coordinates.
    this._sourceBase = spans ? 0 : checkpoint.context
    this._projectedBase = spans ? searchProjectedOffset(spans, checkpoint.context) : 0
    this._spans = spans ?? []
    this._projector = spans ? undefined : new StreamingMediaProjector()
    this._offset = this._projectedBase
    this._minimum = checkpoint.start
  }

  scan(
    text: string, final: boolean, origin?: number,
    receive?: (start: number, end: number, match?: RegExpExecArray) => void
  ): DocumentSearchBatch {
    if (this._projector) {
      const result = this._projector.push(text, final)
      if (this._spans.length + result.spans.length > SEARCH_PROJECTION_MAX_SPANS)
        throw new Error('Search media index exceeds the document limit')
      for (const span of result.spans) this._spans.push(span)
      text = result.text
    }
    const batch: DocumentSearchBatch = { count: this._count, checkpoints: [] }
    const accept = (start: number, end: number, context: number, result?: RegExpExecArray): void => {
      start = this._toSource(start)
      end = this._toSource(end)
      // Restart before all media so a fresh projector never resumes inside a data URL.
      context = this._projector && this._spans.length ? 0 : this._toSource(context)
      receive?.(start, end, result)
      const index = this._count++
      const first = !batch.first
      const selected = !batch.selected && (this._target === undefined ? origin !== undefined && start >= origin : index === this._target)
      if (first || selected || index % CHECKPOINT_INTERVAL === 0) {
        const checkpoint = { index, start, context }
        if (first || index % CHECKPOINT_INTERVAL === 0) batch.checkpoints.push(checkpoint)
        if (first || selected) {
          const hit = { ...checkpoint, end, groups: this._options.regexp ? result?.slice() : undefined }
          if (first) batch.first = hit
          if (selected) batch.selected = hit
        }
      }
    }
    if (this._options.regexp) this._scanLines(text, final, accept)
    else this._scanLiteral(text, final, accept)
    batch.count = this._count
    return batch
  }

  private _toSource(offset: number): number {
    return this._sourceBase + searchSourceOffset(this._spans, offset)
  }

  private _toProjected(offset: number): number {
    return searchProjectedOffset(this._spans, offset - this._sourceBase)
  }

  private _scanLiteral(text: string, final: boolean, accept: AcceptMatch): void {
    const input = this._tail + text
    const { query, wholeWord } = this._options
    // A Unicode word boundary needs the complete code point after the match.
    let limit = final ? input.length : Math.max(0, input.length - query.length + 1 - (wholeWord ? 2 : 0))
    if (splitsSurrogate(input, limit)) limit--
    const next = this._match(input, limit, false, accept)
    let context = Math.max(0, Math.min(next, input.length) - 2)
    if (splitsSurrogate(input, context)) context--
    this._minimum = this._toSource(this._offset + next)
    this._offset += context
    this._tail = input.slice(context)
  }

  private _scanLines(text: string, final: boolean, accept: AcceptMatch): void {
    let start = 0
    let end = text.indexOf('\n')
    while (end !== -1 || final) {
      const last = end === -1
      const length = (last ? text.length : end) - start
      if (this._lineLength + length > MAX_REGEX_LINE) throw new SearchLineTooLong()
      const part = text.slice(start, start + length)
      const line = this._lineParts.length ? this._lineParts.join('') + part : part
      this._match(line, line.length + 1, true, accept)
      if (this._target !== undefined && this._count > this._target) return
      this._offset += line.length + 1
      this._lineParts = []
      this._lineLength = 0
      if (last) return
      start = end + 1
      end = text.indexOf('\n', start)
    }
    if (start < text.length) {
      this._lineLength += text.length - start
      if (this._lineLength > MAX_REGEX_LINE) throw new SearchLineTooLong()
      this._lineParts.push(text.slice(start))
    }
  }

  private _match(input: string, limit: number, line: boolean, accept: AcceptMatch): number {
    const pattern = this._pattern
    let next = Math.max(0, this._toProjected(this._minimum) - this._offset)
    while (next < limit) {
      if (pattern) pattern.lastIndex = next
      const result = pattern?.exec(input)
      const start = pattern ? result?.index ?? -1 : input.indexOf(this._options.query, next)
      if (start < 0 || start >= limit) break
      const end = start + (result?.[0].length ?? this._options.query.length)
      if (pattern && !pattern.unicode && this._options.wholeWord && !hasWordBoundaries(input, start, end)) {
        next = start + 1
        continue
      }
      const context = line ? this._offset : this._offset + Math.max(0, start - 2)
      const safe = result ? safeSearchMatch(this._spans, result, this._offset) :
        !coversSearchMedia(this._spans, this._offset + start, this._offset + end)
      if (safe) accept(this._offset + start, this._offset + end, context, result ?? undefined)
      if (this._target !== undefined && this._count > this._target) return end
      next = end > start ? end : end + (pattern?.unicode && splitsSurrogate(input, end + 1) ? 2 : 1)
    }
    return Math.max(next, limit)
  }
}

type AcceptMatch = (start: number, end: number, context: number, result?: RegExpExecArray) => void

function splitsSurrogate(text: string, offset: number): boolean {
  const before = text.charCodeAt(offset - 1)
  const after = text.charCodeAt(offset)
  return before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff
}
