import {
  LARGE_FILE_PAGE_BYTES, type BufferedEditCommand, type BufferedMarkdownContext, type BufferedTextRange, type LargeFileMatch, type LargeFilePage
} from '@shared/largeFile'
import { applyMarkdownEdits, type MarkdownEdit } from '@shared/markdownEdits'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { findBufferedText } from '@shared/bufferedSearch'
import { prepareBufferedEdit, readBufferedTextRange } from '@shared/bufferedEdit'
import { normalizePageText } from './largeFileText'
import type { DocumentChatProjectionOptions } from '@shared/documentChat'
import { collectChatSnapshot } from '@shared/documentChatContext'

/** Memory storage for documents that have no disk baseline yet. */
export class MemoryMarkdownBuffer {
  readonly chatVersion = crypto.randomUUID()
  private readonly _offsets = [0]
  private _patches: ReadonlyMap<number, MarkdownEdit> | undefined
  private _index = new MarkdownContextIndex()

  constructor(private readonly _text: string, private readonly _version: string) {
    const length = _text.length
    for (let offset = LARGE_FILE_PAGE_BYTES; offset + 2048 < length; offset += LARGE_FILE_PAGE_BYTES) {
      const lookahead = _text.slice(offset, offset + 2048).indexOf('\n')
      const code = _text.charCodeAt(offset)
      const boundary = _text[offset - 1] === '\n' ? offset :
        lookahead >= 0 ? offset + lookahead + 1 :
          code >= 0xdc00 && code <= 0xdfff ? offset + 1 : offset
      this._offsets.push(boundary)
    }
    this._offsets.push(length)
  }

  private _raw(index: number): string {
    return this._text.slice(this._offsets[index], this._offsets[index + 1])
  }

  private _pageText(index: number, edits: ReadonlyMap<number, MarkdownEdit>): string {
    const edit = edits.get(index)
    const text = this._raw(index)
    return edit ? applyMarkdownEdits(text, [edit]) : text
  }

  window(index: number): LargeFilePage[] {
    const count = this._offsets.length - 1
    const center = Math.min(index, count - 1)
    const first = Math.max(0, center - 1)
    return this.pages(first, center - first + 2)
  }

  pages(first: number, length: number): LargeFilePage[] {
    const count = this._offsets.length - 1
    const pages: LargeFilePage[] = []
    for (let item = first; item < Math.min(count, first + length); item++) {
      // At the host boundary these coordinates are opaque; the memory source uses UTF-16.
      pages.push({
        index: item, count, text: this._raw(item), version: this._version,
        sizeBytes: this._text.length, startByte: this._offsets[item], endByte: this._offsets[item + 1]
      })
    }
    return pages
  }

  prepareEdit(command: BufferedEditCommand, edits: ReadonlyMap<number, MarkdownEdit>,
    extents: Array<{ index: number; start: number; end: number }>, signal: AbortSignal) {
    return prepareBufferedEdit(command, this._offsets.length - 1, async index => {
      if (index % 8 === 7) await new Promise<void>(resolve => setTimeout(resolve, 0))
      return {
        index, count: this._offsets.length - 1, text: this._raw(index), version: this._version,
        sizeBytes: this._text.length, startByte: this._offsets[index], endByte: this._offsets[index + 1]
      }
    }, edits, extents, text => text.length, signal)
  }

  readRange(range: BufferedTextRange, edits: ReadonlyMap<number, MarkdownEdit>, maxUnits?: number) {
    return readBufferedTextRange(range, this._offsets.length - 1, page => this._pageText(page, edits), maxUnits ?? (this._text.length +
      [...edits.values()].reduce((length, edit) => length + edit.text.length, 0)))
  }

  readChatMarkdown(edits: ReadonlyMap<number, MarkdownEdit>, maxBytes: number, options?: DocumentChatProjectionOptions) {
    return collectChatSnapshot(this._chatPages(edits), maxBytes, options)
  }

  private *_chatPages(edits: ReadonlyMap<number, MarkdownEdit>): Generator<string> {
    for (let page = 0; page < this._offsets.length - 1; page++) yield this._pageText(page, edits)
  }

  snapshot(edits: ReadonlyMap<number, MarkdownEdit>): string {
    if (!edits.size) return this._text
    return applyMarkdownEdits(this._text, [...edits].sort(([a], [b]) => a - b).map(([page, edit]) => ({
      start: this._offsets[page] + edit.start, end: this._offsets[page] + edit.end, text: edit.text
    })))
  }

  async context(
    first: number, last: number, labels: string[], edits: ReadonlyMap<number, MarkdownEdit>, signal?: AbortSignal
  ): Promise<BufferedMarkdownContext> {
    signal?.throwIfAborted()
    const index = this._syntaxFor(edits)
    const count = this._offsets.length - 1
    const limit = labels.length ? count : Math.min(count, last + 2)
    while (index.pagesIndexed < count && (index.pagesIndexed < limit || index.needsMediaLookahead(last))) {
      signal?.throwIfAborted()
      const page = index.pagesIndexed
      index.addPage(normalizePageText(this._pageText(page, edits)), page === count - 1)
      if (page % 8 === 7) await new Promise(resolve => setTimeout(resolve, 0))
    }
    return index.context(first, last, labels)
  }

  async footnote(identifier: string, edits: ReadonlyMap<number, MarkdownEdit>) {
    const index = this._syntaxFor(edits)
    const count = this._offsets.length - 1
    while (index.pagesIndexed < count && !index.footnote(identifier)) {
      const page = index.pagesIndexed
      index.addPage(normalizePageText(this._pageText(page, edits)), page === count - 1)
      if (page % 8 === 7) await new Promise(resolve => setTimeout(resolve, 0))
    }
    return index.footnote(identifier) ?? null
  }

  private _syntaxFor(edits: ReadonlyMap<number, MarkdownEdit>): MarkdownContextIndex {
    if (edits !== this._patches) {
      this._patches = edits
      this._index = new MarkdownContextIndex()
    }
    return this._index
  }

  find(
    query: string, fromPage: number, caseSensitive: boolean, edits: ReadonlyMap<number, MarkdownEdit>,
    signal = new AbortController().signal, fromOffset = 0
  ): Promise<LargeFileMatch | null> {
    return findBufferedText(query, caseSensitive, fromPage, fromOffset, this._offsets.length - 1, async page => {
      if (page % 8 === 7) await new Promise<void>(resolve => setTimeout(resolve, 0))
      return normalizePageText(this._pageText(page, edits))
    }, signal)
  }
}
