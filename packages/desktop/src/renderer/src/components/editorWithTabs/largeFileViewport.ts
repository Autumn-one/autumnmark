import { parseMarkdownWithSourceOffsets, type Muya } from '@muyajs/core'
import {
  LARGE_FILE_PAGE_EDIT_CHARS, LARGE_FILE_RECOVERY_CHARS, LARGE_FILE_SEARCH_CHARS, type LargeFileDraft, type LargeFilePage
} from '@shared/largeFile'
import { applyMarkdownEdits, type MarkdownEdit } from '@shared/markdownEdits'
import type { IFileState } from '@shared/types/files'
import { applyRenderedWindowEdits, normalizePageText, pageTextEdit } from './largeFileText'

type Parsed = ReturnType<typeof parseMarkdownWithSourceOffsets>
type Page = { disk: LargeFilePage; text: string; normalized: string }
type Position = { element: HTMLElement; page: number; offset: number }
type Anchor = { page: number; offset: number; inset: number }
type PatchChange = { index: number; before?: MarkdownEdit; after?: MarkdownEdit }
type HistoryEntry = { page: number; changes: PatchChange[] }
type Placement = 'top' | 'bottom' | 'anchor'

export interface LargeFileSourceWindow {
  documentId: string
  revision: number
  firstPage: number
  markdown: string
  offset: number
  inset: number
  end: boolean
  focus: boolean
}

export interface LargeFileSourceScroll {
  revision: number
  offset: number
  inset: number
  atEnd: boolean
}

const ipc = () => window.electron.ipcRenderer
const visiblePage = (disk: LargeFilePage, text: string): Page => ({ disk, text, normalized: normalizePageText(text) })

/** A scroll window rendered by the same Muya instance that owns ordinary documents. */
export class LargeFileViewport {
  private _file: IFileState | undefined
  private _pages: Page[] = []
  private _patches = new Map<number, MarkdownEdit>()
  private _cache = new Map<number, Promise<LargeFilePage>>()
  private _history = new Map<string, { undo: HistoryEntry[]; redo: HistoryEntry[] }>()
  private _positions: Position[] = []
  private _epoch = 0
  private _loading = false
  private _center = 0
  private _atEnd = false
  private _restoredScroll = -1
  private _seekTimer: ReturnType<typeof setTimeout> | undefined
  private _scrollbarDriven = false
  private _source = false
  private _sourceRevision = 0
  private _sourceAnchor: Anchor | undefined
  private _rendered = ''
  private _composition = false
  private _searching = false
  private _searchEpoch = 0

  constructor(private readonly port: {
    editor(): Muya | null | undefined
    show(file: IFileState, markdown: string, state: Parsed['state']): void
    sourceMode(): boolean
    showSource(view: LargeFileSourceWindow): void
    updateSource(markdown: string): void
    progress(file: IFileState, progress: number): void
    update(file: IFileState, edits: string): void
    remember(file: IFileState, page: number): void
    error(error: unknown): void
    editLimit(): string
  }) {}

  get active(): boolean { return !!this._file }

  open(file: IFileState | undefined): void {
    const old = this._file
    const sameFile = !!old && old.id === file?.id
    if (sameFile) {
      this._epoch++
      this.cancelFind()
      this._history.delete(old.id)
      this._cache.clear()
      this._patches.clear()
    } else this.clear()
    if (file?.largeFileEdits === undefined) return
    this._file = file
    this._source = this.port.sourceMode()
    try {
      if (file.largeFileEdits) {
        const draft = JSON.parse(file.largeFileEdits) as LargeFileDraft
        this._patches = new Map(draft.pages)
      }
      void this.goTo(sameFile ? this._center : file.largeFilePage ?? 0, this._atEnd ? 'bottom' : sameFile ? 'anchor' : 'top')
    } catch (error) {
      this.port.error(error)
    }
  }

  clear(): void {
    if (!this._file) return
    this.cancelFind()
    this._cancelSeek()
    this._epoch++
    this._file = undefined
    this._loading = false
    this._atEnd = false
    this._composition = false
    this._scrollbarDriven = false
    this._sourceAnchor = undefined
    this._sourceRevision = 0
    this._pages = []
    this._positions = []
    this._patches.clear()
    this._cache.clear()
    this._rendered = ''
    const container = this.port.editor()?.domNode
    container?.removeAttribute('data-large-file')
  }

  setSourceMode(source: boolean): void {
    if (!this._file || source === this._source) return
    const anchor = this._captureAnchor()
    this._source = source
    this.takeScrollControl()
    void this.goTo(this._atEnd ? this._center : anchor?.page ?? this._center, this._atEnd ? 'bottom' : 'anchor', false, 0, anchor)
  }

  seek(progress: number): void {
    const count = this._pages[0]?.disk.count
    if (!count) return
    this._scrollbarDriven = true
    this._epoch++
    this._cancelSeek()
    // Native thumb motion owns the scrollbar. Only the latest target needs a new render.
    this._seekTimer = setTimeout(() => {
      this._seekTimer = undefined
      const index = Math.min(count - 1, Math.floor(progress * count))
      void this.goTo(index, progress >= 1 ? 'bottom' : 'top', false, progress * count - index, undefined, true)
    }, 55)
  }

  takeScrollControl(): void {
    this._scrollbarDriven = false
    if (this._seekTimer !== undefined) {
      this._cancelSeek()
      this._loading = false
    }
  }

  private _cancelSeek(): void {
    clearTimeout(this._seekTimer)
    this._seekTimer = undefined
  }

  keepHistory(ids: readonly string[]): void {
    for (const id of this._history.keys()) {
      if (!ids.includes(id)) this._history.delete(id)
    }
  }

  cancelFind(): void {
    this._searchEpoch++
    if (this._searching && this._file) {
      this._searching = false
      void ipc().invoke('mt::large-file::cancel-find', this._file.id).catch(() => {})
    }
  }

  async find(query: string, caseSensitive: boolean, afterWindow: boolean): Promise<boolean> {
    const file = this._file
    const last = this._pages.at(-1)?.disk
    if (!file || !last || !query || query.length > LARGE_FILE_SEARCH_CHARS || this._searching) return false
    const start = afterWindow && last.index < last.count - 1 ? last.index + 1 : afterWindow ? 0 : this._center
    const epoch = ++this._searchEpoch
    this._searching = true
    try {
      const find = (page: number) => ipc().invoke(
        'mt::large-file::find', file.id, file.largeFileEdits ?? '', query, page, 0, caseSensitive
      )
      let match = await find(start)
      if (!match && start !== 0 && epoch === this._searchEpoch) match = await find(0)
      if (!match || epoch !== this._searchEpoch) return false
      this.takeScrollControl()
      const loaded = await this.goTo(match.page)
      return loaded && epoch === this._searchEpoch
    } catch (error) {
      if (epoch === this._searchEpoch) this.port.error(error)
      return false
    } finally {
      if (epoch === this._searchEpoch) this._searching = false
    }
  }

  private _load(file: IFileState, index: number): Promise<LargeFilePage> {
    const cached = this._cache.get(index)
    if (cached) return cached
    const pending = ipc().invoke('mt::large-file::page', file.id, index)
    this._cache.set(index, pending)
    return pending
  }

  private _visibleAnchor(container: HTMLElement): Position | undefined {
    const top = container.getBoundingClientRect().top
    let left = 0
    let right = this._positions.length
    while (left < right) {
      const middle = Math.floor((left + right) / 2)
      const element = this._positions[middle].element
      if (!element.isConnected || element.getBoundingClientRect().bottom <= top) left = middle + 1
      else right = middle
    }
    return this._positions[left]
  }

  private _locate(container: HTMLElement, offsets: Parsed['offsets']): Position[] {
    const root = container.querySelector(':scope > .mu-container')
    if (!root) return []
    const positions: Position[] = []
    const starts: number[] = []
    let length = 0
    for (const page of this._pages) {
      starts.push(length)
      length += page.normalized.length
    }
    let pageIndex = 0
    offsets.forEach((offset, index) => {
      const element = root.children[index]
      if (offset === null || !(element instanceof HTMLElement)) return
      while (pageIndex + 1 < starts.length && offset >= starts[pageIndex + 1]) pageIndex++
      positions.push({ element, page: this._pages[pageIndex].disk.index, offset: offset - starts[pageIndex] })
    })
    return positions
  }

  private _captureAnchor(): Anchor | undefined {
    if (this._source) return this._sourceAnchor
    const container = this.port.editor()?.domNode
    if (!container) return
    const visible = this._visibleAnchor(container)
    if (!visible) return
    return {
      page: visible.page,
      offset: visible.offset,
      inset: visible.element.getBoundingClientRect().top - container.getBoundingClientRect().top
    }
  }

  private _sourceOffset(anchor: Anchor): number {
    let offset = 0
    for (const page of this._pages) {
      if (page.disk.index === anchor.page) return offset + Math.min(anchor.offset, page.normalized.length)
      if (page.disk.index > anchor.page) return offset
      offset += page.normalized.length
    }
    return offset
  }

  private _sourcePosition(offset: number, inset: number): Anchor | undefined {
    for (const page of this._pages) {
      if (offset < page.normalized.length || page === this._pages.at(-1)) return { page: page.disk.index, offset, inset }
      offset -= page.normalized.length
    }
  }

  private _progress(anchor: Anchor): void {
    const file = this._file
    const page = this._pages.find(part => part.disk.index === anchor.page)
    if (!file || !page || this._scrollbarDriven) return
    this.port.progress(file, (page.disk.index + Math.min(anchor.offset / Math.max(page.normalized.length, 1), 1)) / page.disk.count)
  }

  async goTo(
    index: number, placement: Placement = 'top', focus = false, fraction = 0, previous?: Anchor, fromScrollbar = false
  ): Promise<boolean> {
    const file = this._file
    const editor = this.port.editor()
    if (!file || !editor || file.diskMissing) return false
    const epoch = ++this._epoch
    this._loading = true
    const container = editor.domNode
    try {
      const center = await this._load(file, Math.max(index, 0))
      if (epoch !== this._epoch) return false
      const first = Math.max(0, center.index - 1)
      const last = Math.min(center.count - 1, center.index + 1)
      const requests: Promise<LargeFilePage>[] = []
      for (let page = first; page <= last; page++) {
        requests.push(page === center.index ? Promise.resolve(center) : this._load(file, page))
      }
      const diskPages = await Promise.all(requests)
      if (epoch !== this._epoch) return false
      editor.flush()
      const anchor = previous ?? (placement === 'anchor' ? this._captureAnchor() : undefined)
      const cursor = placement === 'anchor' && !this._source && this._pages[0]?.disk.index === first &&
        container.contains(document.activeElement) ? editor.getCursorOffset() : null
      this._center = center.index
      this._atEnd = placement === 'bottom'
      this._pages = diskPages.map(page => {
        const edit = this._patches.get(page.index)
        return visiblePage(page, edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
      })
      for (const key of this._cache.keys()) {
        if (key < first || key > last) this._cache.delete(key)
      }
      const markdown = this._pages.map(page => page.normalized).join('')
      const centerLength = this._pages.find(page => page.disk.index === center.index)?.normalized.length ?? 0
      const destination = anchor && anchor.page >= first && anchor.page <= last
        ? anchor : { page: center.index, offset: Math.floor(centerLength * fraction), inset: center.index > 0 ? 20 : 0 }
      container.setAttribute('data-large-file', '')
      this.port.remember(file, center.index)
      if (!fromScrollbar && !this._scrollbarDriven) {
        if (placement === 'bottom') this.port.progress(file, 1)
        else this._progress(destination)
      }
      if (this._source) {
        this._sourceRevision = epoch
        this._sourceAnchor = placement === 'bottom' ? { page: last, offset: this._pages.at(-1)?.normalized.length ?? 0, inset: 0 } : destination
        this.port.showSource({
          documentId: file.id, revision: epoch, firstPage: first, markdown, offset: this._sourceOffset(this._sourceAnchor),
          inset: destination.inset, end: placement === 'bottom', focus
        })
        return true
      }
      const parsed = parseMarkdownWithSourceOffsets(markdown, { ...editor.options, frontMatter: first === 0 })
      this.port.show(file, markdown, parsed.state)
      this._rendered = editor.getMarkdown()
      this._positions = this._locate(container, parsed.offsets)
      this._reveal(container, placement, destination)
      if (focus) {
        const lines = this._rendered.trimEnd().split('\n')
        const line = placement === 'bottom' ? lines.length - 1 : 0
        const ch = placement === 'bottom' ? lines[line].length : 0
        editor.domNode.focus({ preventScroll: true })
        editor.setCursorByOffset({ anchor: { line, ch }, focus: { line, ch } })
      } else if (cursor) {
        const scrollTop = container.scrollTop
        editor.setCursorByOffset(cursor)
        container.scrollTop = scrollTop
      }
      return true
    } catch (error) {
      if (epoch === this._epoch) {
        this._cache.clear()
        this.port.error(error)
      }
      return false
    } finally {
      if (epoch === this._epoch) this._loading = false
    }
  }

  private _reveal(container: HTMLElement, placement: Placement, anchor: Anchor): void {
    let target = placement === 'bottom' ? this._positions.at(-1) : undefined
    if (placement !== 'bottom') {
      for (const position of this._positions) {
        if (position.page < anchor.page) continue
        target ??= position
        if (position.page > anchor.page || position.offset > anchor.offset) break
        target = position
      }
    }
    if (!target || (placement === 'top' && anchor.page === 0 && anchor.offset === 0)) container.scrollTop = 0
    else {
      const top = container.getBoundingClientRect().top
      const rect = target.element.getBoundingClientRect()
      container.scrollTop += placement === 'bottom'
        ? rect.bottom - top - container.clientHeight + 24
        : rect.top - top - anchor.inset
    }
    this._restoredScroll = container.scrollTop
  }

  onScroll(): void {
    const container = this.port.editor()?.domNode
    if (!container || !this._file || this._source || this._loading || this._scrollbarDriven || this._composition || this._file.largeFileSaving) return
    if (Math.abs(container.scrollTop - this._restoredScroll) <= 1) return
    this._restoredScroll = -1
    const first = this._pages[0]?.disk
    const last = this._pages.at(-1)?.disk
    if (!first || !last || !this._positions.length) return
    const selection = document.getSelection()
    if (selection && !selection.isCollapsed && container.contains(selection.anchorNode)) return
    const bottom = this._positions.at(-1)?.element.getBoundingClientRect().bottom
    this._atEnd = last.index === last.count - 1 && bottom !== undefined &&
      bottom <= container.getBoundingClientRect().bottom
    const anchor = this._captureAnchor()
    if (anchor) this._scrollToAnchor(anchor, first, last)
    else if (last.index < last.count - 1) void this.goTo(last.index + 1)
    else this.port.progress(this._file, 1)
  }

  onSourceScroll(position: LargeFileSourceScroll): void {
    if (!this._source || !this._file || position.revision !== this._sourceRevision ||
        this._loading || this._scrollbarDriven || this._composition || this._file.largeFileSaving) return
    const first = this._pages[0]?.disk
    const last = this._pages.at(-1)?.disk
    const anchor = this._sourcePosition(position.offset, position.inset)
    if (!anchor || !first || !last) return
    this._sourceAnchor = anchor
    this._atEnd = position.atEnd && last.index === last.count - 1
    if (this._atEnd) this.port.progress(this._file, 1)
    else this._scrollToAnchor(anchor, first, last)
  }

  private _scrollToAnchor(anchor: Anchor, first: LargeFilePage, last: LargeFilePage): void {
    this._progress(anchor)
    if (anchor.page === this._center) return
    if ((anchor.page === first.index && first.index > 0) || (anchor.page === last.index && last.index < last.count - 1))
      void this.goTo(anchor.page, 'anchor', false, 0, anchor)
  }

  composition(active: boolean): void {
    this._composition = active
  }

  keydown(event: KeyboardEvent): void {
    if (!this._file || event.isComposing) return
    this.takeScrollControl()
    if ((!event.ctrlKey && !event.metaKey) || event.altKey) return
    if ((event.key === 'Home' || event.key === 'End') && !event.shiftKey) {
      event.preventDefault()
      event.stopPropagation()
      const end = event.key === 'End'
      const count = this._pages[0]?.disk.count
      if (count) void this.goTo(end ? count - 1 : 0, end ? 'bottom' : 'top', true)
    } else if (event.key.toLowerCase() === 'z' || event.key.toLowerCase() === 'y') {
      event.preventDefault()
      event.stopPropagation()
      this.undo(event.shiftKey || event.key.toLowerCase() === 'y')
    }
  }

  private _savePatches(file: IFileState, patches: Map<number, MarkdownEdit>): boolean {
    const version = this._pages[0]?.disk.version
    if (!version) return false
    const draft: LargeFileDraft = { version, pages: [...patches] }
    const serialized = patches.size ? JSON.stringify(draft) : ''
    if (serialized.length > LARGE_FILE_RECOVERY_CHARS) return false
    this._patches = patches
    this.port.update(file, serialized)
    return true
  }

  edit(rendered: string): void {
    if (this._source) return
    this._edit(this._rendered, rendered)
  }

  editSource(revision: number, markdown: string): void {
    if (!this._source || revision !== this._sourceRevision) return
    this._edit(this._pages.map(page => page.normalized).join(''), markdown)
  }

  private _edit(before: string, rendered: string): void {
    const file = this._file
    if (!file || file.readOnly || file.largeFileSaving || rendered === before || !this._pages.length) return
    try {
      const updated = applyRenderedWindowEdits(this._pages.map(page => page.text), before, rendered, file.lineEnding === 'crlf')
      if (updated.some(text => text.length > LARGE_FILE_PAGE_EDIT_CHARS || !text.isWellFormed()))
        throw new Error(this.port.editLimit())
      const next = new Map(this._patches)
      const changes: PatchChange[] = []
      this._pages.forEach((page, index) => {
        if (page.text === updated[index]) return
        const before = next.get(page.disk.index)
        const after = pageTextEdit(page.disk.text, updated[index])
        if (after) next.set(page.disk.index, after)
        else next.delete(page.disk.index)
        changes.push({ index: page.disk.index, before, after })
      })
      if (!this._savePatches(file, next)) throw new Error(this.port.editLimit())
      this._pages = this._pages.map((page, index) => visiblePage(page.disk, updated[index]))
      if (this._source) this.port.updateSource(rendered)
      else this._rendered = rendered
      if (changes.length) {
        const history = this._history.get(file.id) ?? { undo: [], redo: [] }
        this._history.set(file.id, history)
        history.undo.push({ page: this._center, changes })
        if (history.undo.length > 40) history.undo.shift()
        history.redo.length = 0
      }
    } catch (error) {
      this.port.error(error)
      queueMicrotask(() => { if (file === this._file) void this.goTo(this._center, 'anchor') })
    }
  }

  undo(redo = false): void {
    const file = this._file
    if (!file || file.readOnly || file.largeFileSaving || this._loading) return
    this.port.editor()?.flush()
    const history = this._history.get(file.id)
    const from = redo ? history?.redo : history?.undo
    const to = redo ? history?.undo : history?.redo
    const entry = from?.at(-1)
    if (!entry) return
    const patches = new Map(this._patches)
    for (const { index, before, after } of entry.changes) {
      const edit = redo ? after : before
      if (edit) patches.set(index, edit)
      else patches.delete(index)
    }
    if (!this._savePatches(file, patches)) return
    from?.pop()
    to?.push(entry)
    this.takeScrollControl()
    void this.goTo(entry.page, 'anchor')
  }
}
