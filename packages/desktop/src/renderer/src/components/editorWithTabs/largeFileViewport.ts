import { nextTick } from 'vue'
import { readBufferedTextRange } from '@shared/bufferedEdit'
import {
  FenceEndScanner, fenceBodyRange, findOpeningFenceAtPrefix, formatFenceReplacement, parseFenceOpener,
  resolveFenceBoundsInWindow, unformatFenceBody, type BufferedFenceBounds, type BufferedFencePage, type ParsedFenceOpener
} from '@shared/bufferedFence'
import { getMarkdownOutline, parseMarkdownWithSourceOffsets, SelectionType, type ClipboardText, type IDocumentContext, type IViewportOverlap, type Muya } from '@muyajs/core'
import { getMarkdownToStateOptions } from '@muyajs/core/state/markdownToState'
import { getPreviousDoc, getRecordSelection, type IJSONChangePayload } from '@muyajs/core/state/changePayload'
import { stateAtPath } from '@muyajs/core/state/paths'
import { comparePaths } from '@muyajs/core/selection/state'
import { checkQuickInsert, inlineInsertQuery } from '@muyajs/core/ui/paragraphQuickInsertMenu/index'
import { getReferenceDefinitionParagraphs, ReferenceDefinitionIndex } from '@muyajs/core/inline/referenceDefinitions'
import { buildRegexValue } from '@muyajs/core/utils/search'
import { LARGE_TAB_MARKDOWN_CHARS } from '@/services/tabPrewarm'
import type { TabHover } from '@/services/tabHover'
import { prepareHoverViewport, type HoverViewport } from './hoverViewport'
import { MarkdownParserWorker } from '@/services/markdownParserWorker'
import { BufferedDocumentSearch, type DocumentSearchStatus } from '@/services/documentSearch'
import { SearchProjectionCache } from '@/services/searchProjectionCache'
import type { RipgrepTextMatch } from '@shared/ripgrep'
import { BufferedOutlineReader } from '@/services/bufferedOutline'
import type { BufferedOutlineHeading, BufferedOutlineStatus, BufferedOutlineTitle } from '@shared/bufferedOutline'
import type { BufferedReplaceRequest, BufferedReplaceResponse } from '@/services/bufferedReplace.worker'
import type { DocumentSearchOptions } from '@shared/documentSearch'
import {
  BUFFERED_PAGE_END, LARGE_FILE_CLIPBOARD_MAX_UNITS, LARGE_FILE_PAGE_BYTES, LARGE_FILE_RECOVERY_CHARS, LARGE_FILE_SCAN_PAGES, LARGE_FILE_SEARCH_CHARS,
  bufferedDraftLengthLimit, isLargeFileChange, type BufferedEditRequest, type BufferedEditResult, type BufferedMarkdownContext, type BufferedReferenceLookup, type BufferedSaveProjection,
  type BufferedTextPosition, type BufferedTextRange,
  type LargeFileDraft, type LargeFilePage
} from '@shared/largeFile'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { applyMarkdownEdits, changedPageEdits, rawMarkdownOffset, type MarkdownEdit } from '@shared/markdownEdits'
import { mapCanonicalOffset, textChanges } from '@shared/reversibleText'
import { selectionLimit } from '@shared/editorSelection'
import type { DocumentChatExcerpt, DocumentChatProjectionOptions, DocumentChatSection, DocumentChatSnapshot } from '@shared/documentChat'
import { clipChatViewport, jsonMarkdownBytes, maxDocumentChatMarkdownBytes } from '@shared/documentChatContext'
import { chatImageProjectedOffset, projectChatImages } from '@shared/documentChatImages'
import { onDocumentCacheCleanup } from '@/services/editorDocumentCache'
import type { IFileState } from '@shared/types/files'
import { isDocumentScrollStart, usesMarkdownViewport, viewportEditingLocked } from '@shared/types/files'
import {
  applyRenderedRangeEdits, applyRenderedWindowEdits, codeLineLimit, coversBefore, excludeSyntheticFenceLines, excludeSyntheticListParent, excludeSyntheticTableHeader,
  findRow, getOrderedListStart, getViewportReferenceLabels, hasFencedBoundary, includeReadingPage, limitFencedViewportRows, limitListViewportItems, limitParagraphViewport,
  limitTableViewportRows, listVisibleItems, normalizePageText, pageTextEdit, visibleFenceText, withOrderedListStart,
  extendMeasuredRange, selectMarkdownViewport, sourceOffsetsWithoutPrefix, tableRowOffsets, viewportFolds, viewportTextOffsets,
  type MarkdownViewportRange, type ParagraphSpans, type ScrollEdge, type ViewportRowOffsets
} from './largeFileText'
import { MemoryMarkdownBuffer } from './memoryMarkdownBuffer'
import { changedTableCell, projectedOffset, renderedTextChanges, type RenderedCellEdit } from './renderedTextChanges'
import { BlockMeasurements, firstBlockBelow, measureScrollBuffer, paragraphCharacterTop, paragraphReadingPoint, viewportBlocks } from './viewportBlocks'
import {
  applyHistoryBasis, historyBasisOffset, rebaseImagePageHistory, rebaseMemoryPageHistory, rebaseSavedPageHistory,
  type PageHistoryBasis, type PageHistoryEntry, type PatchChange
} from './bufferedSaveHistory'
import { markHoverAdoption, markTabPrewarmed } from '@/services/tabSwitchPerf'
import { sectionEdit, type BeginOutlineMove } from '@/util/outlineMove'
import { TOC_HEADING_TOP_GAP } from '@/util/tocNavigation'
import { documentVideos } from '@/util/videoAttachments'
import { isNestedEditorControl } from '@/contextMenu/documentBackground'

type Parsed = ReturnType<typeof parseMarkdownWithSourceOffsets>
type Page = { disk: LargeFilePage; text: string; normalized: string }
type SourcePosition = { index: number; page: number; offset: number; tableOffsets?: number[] }
type Position = SourcePosition & { element: HTMLElement }
type Anchor = { page: number; offset: number; inset: number; character?: true }
type ScrollAnchor = Anchor & { track?: BufferedTextPosition }
type SourceSelection = { anchor: Anchor; focus: Anchor }
export type LocalSourceSelection = { anchor: number; focus: number; text: string }
type ScrollSelection = {
  file: IFileState
  version: string | undefined
  patches: Map<number, MarkdownEdit>
  content: { source: string } | { rendered: ClipboardText }
  points?: SourceSelection
}
type CodeBlockSelection = {
  file: IFileState
  version: string | undefined
  patches: ReadonlyMap<number, MarkdownEdit>
  bounds?: BufferedFenceBounds
  pending?: Promise<BufferedFenceBounds | null>
}
type QueuedCodeEdit = { kind: 'insert'; text: string } | { kind: 'backspace' } | { kind: 'delete' }
type CodeBlockReplace = {
  file: IFileState
  selection: CodeBlockSelection
  queue: QueuedCodeEdit[]
}
type CompositionTarget =
  | { kind: 'range'; range: BufferedTextRange }
  | { kind: 'code'; selection: CodeBlockSelection }
  | 'blocked'
type FenceTarget = { kind: 'prefix' } | { kind: 'local'; localStart: number }
type ResolvedFenceOpener = {
  opener: ParsedFenceOpener
  blockStart: BufferedTextPosition
  bodyStart: BufferedTextPosition
}
type Typing = { time: number; index: number; edit: MarkdownEdit }
type HistoryEntry = PageHistoryEntry & { typing?: Typing }
type ViewportHistory = { version?: string; undo: HistoryEntry[]; redo: HistoryEntry[]; pages: Map<number, PageHistoryBasis> }
type ArchivedState = {
  snapshot: string
  patches: Map<number, MarkdownEdit>
  position?: BufferedTextPosition
  history?: ViewportHistory
}
type ArchivedHistory = { version: string; undo: Array<{ before: ArchivedState; after: ArchivedState }>;
  redo: Array<{ before: ArchivedState; after: ArchivedState }> }
type SavedViewport = {
  anchor: Anchor
  version?: string
  atEnd: boolean
  editedSelection?: { text: string; anchor: number; focus: number }
  visual?: { windowKey?: object; layoutKey?: object; scale: number; range: MarkdownViewportRange; width: number; height: number; top: number }
  source?: {
    center: number
    first: number
    last: number
    split: boolean
    version?: string
    draft?: string
    memory?: string
    selection?: SourceSelection
    range?: MarkdownViewportRange
    syntax?: ViewportSyntax
    windowKey?: object
  }
}
type SavedOutline = {
  status: BufferedOutlineStatus
  reader: BufferedOutlineReader
  version?: string
  snapshot?: string
  markdown?: string
  patches: Map<number, MarkdownEdit>
  indexedPatches?: ReadonlyMap<number, MarkdownEdit>
  dirtyPage?: number
  dirtyThrough?: number
}
type Placement = 'top' | 'bottom' | 'anchor'
type Seek = {
  page: number
  fraction: number
  atEnd: boolean
  focus?: boolean
  previousSelection?: { range?: BufferedTextRange; anchor?: BufferedTextPosition }
}
type ScrollbarDrag = { progress: number; direction: number; time: number }
type WheelHandoff = { direction: number; pixels: number; scrolled: number }
type NestedWheel = { target: Element; top: number; innerTop: number; direction: number; pixels: number; frame: number; time: number }
type PendingWheel = { container: HTMLElement; direction: number; pixels: number; distance: number }
type WindowLoadOptions = {
  selection?: SourceSelection
  preventSelectionScroll?: boolean
  historyCaret?: BufferedTextPosition
  archive?: { snapshot?: string; patches: Map<number, MarkdownEdit>; draft: string; commit(): void }
  trackScroll?: boolean
  preserveSavedView?: boolean
  installVersion?: boolean
  scrollEdge?: { position: BufferedTextPosition; direction: number; fromCappedCode?: boolean; boundaryFallback?: boolean }
  wheelHandoff?: WheelHandoff
  isCurrent?: () => boolean
}
export type BufferedReplacementProgress = { phase: 'scan'; percent: number } | { phase: 'prepare' | 'commit' }
type PointerSelection = {
  id: number
  x: number
  y: number
  startX: number
  startY: number
  anchor?: BufferedTextPosition
  frame?: number
}
type ReadContext = (labels: string[], references?: BufferedReferenceLookup) => Promise<BufferedMarkdownContext | null>
type OutsideViewport = { before: Parsed['state']; after: Parsed['state'] }
type ParsedWindow = {
  context?: BufferedMarkdownContext
  external?: BufferedMarkdownContext
  pendingLabels?: string[]
  prepared?: Parsed
  options?: ReturnType<typeof getMarkdownToStateOptions>
  definitions?: Array<{ index: number; block: Parsed['state'][number] }>
  paragraphSpans?: ParagraphSpans
  rowOffsets?: ViewportRowOffsets
  folds?: ReturnType<typeof viewportFolds>
  orderedList?: { index: number; quoteDepth?: number }
}
type PreparedWindow = { key?: object; diskPages: LargeFilePage[]; pages: Page[]; markdown: string; parsed: ParsedWindow }
type MemoryRevision = { buffer: MemoryMarkdownBuffer; patches: ReadonlyMap<number, MarkdownEdit> }
type PendingViewportReferences = {
  file: IFileState
  parsed: ParsedWindow
  first: number
  last: number
  labels: string[]
  apply: (context: BufferedMarkdownContext) => void
}
type WarmTab = {
  idle?: boolean
  refused?: boolean
  hover?: TabHover
  activating?: boolean
  fileId: string
  key: string | undefined
  draft: string | undefined
  index: number
  settings: string
  controller?: AbortController
  memory?: MemoryRevision
  ready?: PreparedWindow
  promise?: Promise<void>
}
type WarmScroll = WarmTab & { direction: number; retryAt?: number }
export interface ViewportSyntax {
  cacheKey?: object
  prefix: string
  preview?: Parsed & { revision: number; markdown: string; optionsKey: string }
  overlap?: IViewportOverlap
  overlapRevision?: number
  orderedList?: { index: number; start: number; quoteDepth?: number }
  before: Parsed['state']
  after: Parsed['state']
  resolveCodeBlockText?: (codeBlock: HTMLElement) => Promise<string | null> | string | null | undefined
}

export interface LargeFileSourceWindow {
  documentId: string
  cacheKey?: object
  version?: string
  installed?: () => void
  revision: number
  viewportRevision?: number
  startsDocument: boolean
  endsDocument: boolean
  markdown: string
  offset: number
  inset: number
  end: boolean
  focus: boolean
  scrolling?: boolean
  finishScroll?: (pane: HTMLElement) => void
  selection?: { start: number; end: number }
  syntax?: ViewportSyntax
}

export interface LargeFileSourceAnchor {
  offset: number
  inset: number
}

export interface LargeFileSourceScroll extends LargeFileSourceAnchor {
  revision: number
  direction: number
  distance: number
  atEnd: boolean
  nearStart: boolean
  nearEnd: boolean
}

const seekLoadingDelay = 80
const endPadding = 24
const ipc = () => window.electron.ipcRenderer
const missingSource = (file: IFileState) => file.diskMissing && !file.bufferedMemory
const visiblePage = (disk: LargeFilePage, text: string): Page => ({ disk, text, normalized: normalizePageText(text) })
const SCROLL_REFERENCE_DELAY_MS = 250
const PREWARM_RETRY_MS = 150
const MAX_RECENT_WINDOWS = 8
const EXTRA_WINDOW_CHARS = 256 * 1024
const EXTRA_WINDOW_BLOCKS = 4096
const MAX_IDLE_WINDOWS = 2
const MAX_IDLE_ATTEMPTS = 4
const IDLE_RETRY_MS = 5000
const FIRST_WINDOW_BYTES = 2 * LARGE_FILE_PAGE_BYTES
const IMMEDIATE_MEMORY_CHARS = 8192
const MAX_CARRIED_SCREENS = 3

function sharedBlock(previous: SourcePosition[], next: SourcePosition[]): IViewportOverlap | undefined {
  const key = (position: SourcePosition) => String(position.page) + '/' + String(position.offset)
  const indices = new Map(previous.map(position => [key(position), position.index]))
  for (const position of next) {
    const index = indices.get(key(position))
    if (index !== undefined) return { previous: index, next: position.index }
  }
}

function hasClippedBlock(range: MarkdownViewportRange): boolean {
  return !!(range.table || range.list || range.code || range.paragraph)
}

function outsideViewport(parsed: ParsedWindow, range: MarkdownViewportRange, definitions = parsed.external): OutsideViewport {
  return {
    before: [
      ...(definitions?.definitionsBefore.map(text => ({ name: 'paragraph' as const, text })) ?? []),
      ...(parsed.definitions?.filter(entry => entry.index < range.first).map(entry => entry.block) ?? [])
    ],
    after: [
      ...(parsed.definitions?.filter(entry => entry.index >= range.end).map(entry => entry.block) ?? []),
      ...(definitions?.definitionsAfter.map(text => ({ name: 'paragraph' as const, text })) ?? [])
    ]
  }
}

/** Snapshot offsets belong to the physical window. The split preview scroll map starts at the slice. */
function preparedPreview(
  parsed: ParsedWindow, range: MarkdownViewportRange, revision: number, markdown: string,
  startsDocument: boolean, endsDocument: boolean
): ViewportSyntax['preview'] {
  if (!parsed.prepared || !parsed.options || hasClippedBlock(range)) return
  const { first, end, startOffset, endOffset } = range
  const state = parsed.prepared.state.slice(first, end)
  const offsets = parsed.prepared.offsets.slice(first, end)
  // Leave context-sensitive blocks and ambiguous source boundaries to the standalone parser.
  if (offsets[0] !== startOffset || offsets.some(offset => offset === null || offset < startOffset || offset >= endOffset) ||
      state.some(block => block.name !== 'paragraph' && block.name !== 'atx-heading' && block.name !== 'setext-heading')) return
  return {
    revision, markdown, state, offsets: offsets.map(offset => offset === null ? null : offset - startOffset),
    optionsKey: JSON.stringify({
      ...parsed.options, frontMatter: startsDocument, preserveLeadingEmptyParagraphs: startsDocument,
      preserveTrailingEmptyParagraphs: endsDocument
    })
  }
}

function coversSeek(pages: LargeFilePage[], page: number): boolean {
  const last = pages[pages.length - 1]
  // A non-final trailing page may not contain enough text below the target.
  return page >= pages[0].index && (page < last.index || page === last.index && last.index === last.count - 1)
}

function atScrollLimit(container: HTMLElement, direction: number): boolean {
  return direction > 0
    ? container.scrollTop + container.clientHeight >= container.scrollHeight - 1
    : container.scrollTop <= 1
}

function carryWheel(pane: HTMLElement, pixels: number, startedAt: number): void {
  // A late disk response should not move the reader several screens after the gesture ends.
  const limit = performance.now() - startedAt > 120 ? pane.clientHeight : pane.clientHeight * MAX_CARRIED_SCREENS
  pane.scrollTop += Math.sign(pixels) * Math.min(limit, Math.abs(pixels))
}

function wheelCanReachEditor(event: WheelEvent, container: HTMLElement, direction: number): boolean {
  for (const target of event.composedPath()) {
    if (target === container) return true
    if (!(target instanceof HTMLElement) || target.scrollHeight <= target.clientHeight) continue
    const style = getComputedStyle(target)
    if (/^(auto|scroll|overlay)$/.test(style.overflowY) &&
        (!atScrollLimit(target, direction) || style.overscrollBehaviorY !== 'auto')) return false
  }
  return false
}

function textCursor(text: string, offset: number) {
  const before = text.slice(0, offset).split('\n')
  return { line: before.length - 1, ch: before.at(-1)?.length ?? 0 }
}

function renderedTable(element: HTMLElement) {
  return element.querySelector<HTMLTableElement>(':scope > .mu-table-inner')
}

function positionedTable({ element, tableOffsets }: Position) {
  if (!tableOffsets) return
  const table = renderedTable(element)
  if (table && table.rows.length + 1 === tableOffsets.length) return { rows: table.rows, offsets: tableOffsets }
}

function rowBounds(rows: HTMLCollection, figure: DOMRect, index: number) {
  const top = index === 0 ? figure.top : rows[index].getBoundingClientRect().top
  const bottom = rows[index + 1]?.getBoundingClientRect().top ?? figure.bottom
  return { top, height: bottom - top }
}

// Document-keyed viewport history and scroll anchors survive moving tabs across panes.
const sharedArchivedHistory = new Map<string, ArchivedHistory>()
const sharedSavedArchive = new Map<string, { version: string; draft: LargeFileDraft }>()
const sharedViewportHistory = new Map<string, ViewportHistory>()
const sharedHistoryRebases = new Map<string, { version: string; promise: Promise<void> }>()
const sharedTabPositions = new Map<string, SavedViewport>()
const sharedTabOutlines = new Map<string, SavedOutline>()
const activeViewports = new Set<LargeFileViewport>()

onDocumentCacheCleanup((id) => {
  sharedViewportHistory.delete(id)
  sharedArchivedHistory.delete(id)
  sharedSavedArchive.delete(id)
  sharedHistoryRebases.delete(id)
  sharedTabPositions.delete(id)
  const outline = sharedTabOutlines.get(id)
  if (outline) {
    outline.reader.close()
    sharedTabOutlines.delete(id)
  }
  for (const viewport of activeViewports) {
    viewport.evictWarmTab(id)
  }
})

/** A scroll window rendered by the same Muya instance that owns ordinary documents. */
function dropLastCodePoint(text: string): string {
  if (!text.length) return ''
  const last = text.charCodeAt(text.length - 1)
  const count = last >= 0xdc00 && last <= 0xdfff && text.length >= 2 ? 2 : 1
  return text.slice(0, text.length - count)
}

function countCodeBlocksInState(blocks: readonly Parsed['state'][number][]): number {
  let count = 0
  for (const block of blocks) {
    if (block.name === 'code-block') count++
    else if ('children' in block && Array.isArray(block.children)) count += countCodeBlocksInState(block.children as Parsed['state'])
  }
  return count
}

export class LargeFileViewport {
  private _file: IFileState | undefined
  private _memory: MemoryMarkdownBuffer | undefined
  private _memoryNeedsSnapshot = false
  private _pages: Page[] = []
  private _patches = new Map<number, MarkdownEdit>()
  private _snapshot: string | undefined
  private _pendingHistoryActions: boolean[] = []
  private _archivedHistory = sharedArchivedHistory
  private _savedArchive = sharedSavedArchive
  private _cache = new Map<number, LargeFilePage>()
  private _history = sharedViewportHistory
  private _historyRebases = sharedHistoryRebases
  private _tabPositions = sharedTabPositions
  private _positions: Position[] = []
  private _editedOffsets: number[] | undefined
  private _positionsReusable = false
  private _mountedRoot: Readonly<Parsed['state']> | undefined
  private _tableOffsetPages: Page[] | undefined
  private _endLayout: ResizeObserver | undefined
  private _epoch = 0
  private _scrollLoadEpoch: number | undefined
  private _caretScrollEpoch: number | undefined
  private _wheelHandoff: WheelHandoff | undefined
  private _pendingWheel: PendingWheel | undefined
  private _previousPreviewEdge?: { pane: HTMLElement; direction: number; available: number; time: number }
  private _tableBuffer: { container: HTMLElement; page: HTMLElement; timer: ReturnType<typeof setTimeout> } | undefined
  private _loading = false
  private _diskRetryAt = 0
  private _pendingDiskError: unknown
  private _center = 0
  private _atEnd = false
  private _restoredScroll: number | undefined
  private _seekTarget: Seek | undefined
  private _seekFrame: number | undefined
  private _drag: ScrollbarDrag | undefined
  private _seekRead: { target: Seek; drag?: ScrollbarDrag; started: number } | undefined
  private _contextNumber = 0
  private _contextRequest: {
    id: number
    file: IFileState
    first: number
    last: number
    references: boolean
    memory?: AbortController
  } | undefined
  private _pendingViewportReferences: PendingViewportReferences | undefined
  private _referenceTimer: ReturnType<typeof setTimeout> | undefined
  private _seekLoadingTimer: ReturnType<typeof setTimeout> | undefined
  private _seekLoading = false
  private _scrollbarDriven = false
  private _source = false
  private _sourceRevision = 0
  private _viewportRevision = 0
  private _nestedWheel: NestedWheel | undefined
  private _flowFence: BufferedTextPosition | undefined
  private _expandedFence: BufferedTextPosition | undefined
  private _windowContext: BufferedMarkdownContext | undefined
  private _folderJump = 0
  private _lastInputAt = -Infinity
  private _scrollRetry: ReturnType<typeof setTimeout> | undefined
  private _opening?: Promise<boolean>
  private _sourceAnchor: Anchor | undefined
  private _sourceSelection: SourceSelection | undefined
  private _renderedBeforeSource: {
    anchor: Anchor
    epoch: number
    followingEnd: boolean
    patches: ReadonlyMap<number, MarkdownEdit>
    selection?: SourceSelection
  } | undefined
  private _baseline: string | (() => string) = ''
  private _renderedRange: MarkdownViewportRange | undefined
  private _sourceSyntax: ViewportSyntax | undefined
  private _syntheticFence = { opening: false, closing: false }
  private _syntheticTable = false
  private _syntheticList = 0
  private _lastScrollTop = 0
  private _composition = false
  private _pointerEditing = false
  private _placeholder: string | undefined
  private _search: BufferedDocumentSearch | undefined
  private _searchRequest: { options: DocumentSearchOptions; select: boolean; direction?: 'next' | 'previous' } | undefined
  private _searchTimer: ReturnType<typeof setTimeout> | undefined
  private _outlineVisible = false
  private _outline: BufferedOutlineStatus | undefined
  private _outlinePatches: ReadonlyMap<number, MarkdownEdit> | undefined
  private _outlineScan: AbortController | undefined
  private _outlineReader: BufferedOutlineReader | undefined
  private _outlineDirtyPage: number | undefined
  private _outlineDirtyThrough: number | undefined
  private _outlineAnchor: string | undefined
  private _outlineTimer: ReturnType<typeof setTimeout> | undefined
  private readonly _tabOutlines = sharedTabOutlines
  private _documentEdit: {
    file: IFileState; controller: AbortController; memory: boolean; replacement: boolean; committing: boolean
  } | undefined
  private _documentRange: BufferedTextRange | undefined
  private readonly _rangeText = new WeakMap<BufferedTextRange, string>()
  private _documentRangeAnchor: BufferedTextPosition | undefined
  private _codeBlockSelection: CodeBlockSelection | undefined
  private _codeBlockReplace: CodeBlockReplace | undefined
  private _scrollSelection?: ScrollSelection
  private _scrolledCaretEvicted = false
  private _compositionRange: CompositionTarget | undefined
  private _pointerSelection: PointerSelection | undefined
  private readonly _parser = new MarkdownParserWorker()
  private readonly _prewarmer = new MarkdownParserWorker()
  private readonly _tabParser = new MarkdownParserWorker()
  private _hoverViewport?: HoverViewport
  private _warmTab: WarmTab | undefined
  private _warmScroll: WarmScroll | undefined
  private _recentTabs = new Map<string, WarmTab>()
  // One next-tab prediction per recently visited document in this pane.
  private readonly _transitions = new Map<string, string>()
  private _idleWindows = new Map<string, WarmTab>()
  private _idleNeighbor?: WarmTab
  private _idleMisses = new Map<string, WarmTab & { retryAt: number }>()
  private _pendingVisual?: { epoch: number; view: SavedViewport }
  private _pendingReveal?: number

  constructor(private readonly port: {
    isTabOpen(id: string): boolean
    isActivePane(): boolean
    isVisibleInOtherPane(id: string): boolean
    editor(): Muya | null | undefined
    layoutKey?(): object
    canPrepareViewport?(): boolean
    onOpened?(): void
    show(
      file: IFileState, markdown: string, state: Parsed['state'],
      outside: OutsideViewport,
      overlap?: IViewportOverlap,
      scrolling?: boolean,
      cacheKey?: object,
      prepared?: boolean
    ): void
    sourceMode(file?: IFileState): boolean
    splitMode(file?: IFileState): boolean
    rememberScrollPosition(): boolean
    showSource(view: LargeFileSourceWindow): void
    updateSourceSyntax(documentId: string, revision: number, syntax: ViewportSyntax): void
    selectSource(start: number, end: number): void
    sourceSelection(revision: number): LocalSourceSelection | undefined
    clearSelectionCount(id: string): void
    bufferedSelectionChanged?(id: string, markdown: string, truncated?: boolean): void
    stopSourceEndFollow(): void
    sourceScroller(): HTMLElement | undefined
    sourcePointer(x: number, y: number): number | undefined
    sourceAnchorForVisibleOffset(offset: number): LargeFileSourceAnchor | undefined
    updateSource(markdown: string): void
    progress(file: IFileState, progress: number): void
    seeking(file: IFileState, loading: boolean): void
    replacing(file: IFileState, progress?: BufferedReplacementProgress): void
    searching(file: IFileState, status?: DocumentSearchStatus): void
    outline(status: BufferedOutlineStatus | undefined, id: string): void
    activeHeading(slug: string | null, id: string): void
    sourceCaretRestored?(id: string): void
    customAnchor(anchor: string, id: string): void
    searchRevealed(match?: string): void
    publish(file: IFileState, markdown: string | undefined, partial: boolean, sizeBytes: number): void
    update(file: IFileState, edits: string): void
    touchMemory(file: IFileState): void
    updateMemory(file: IFileState, markdown: string): void
    remember(file: IFileState, page: number): void
    error(error: unknown): void
    showClipboardLimit(): void
    showPasteLimit(): void
    replaceBlockLimit(): string
    ambiguousCapture(): string
    editLimit(hasPendingEdits?: boolean): string
  }) {}

  get active(): boolean { return !!this._file }
  get hasDocumentRange(): boolean { return this._documentRange !== undefined || this._codeBlockSelection !== undefined }
  get hasScrollSelection(): boolean { return !!this._scrollSelection }
  get hasBufferedSelection(): boolean { return this.hasDocumentRange || this.hasScrollSelection }

  get hasPassiveScrolledCaret(): boolean {
    return !this._source && (this._scrolledCaretEvicted || this._caretScrollEpoch === this._epoch)
  }
  // A repeated header has no source lines in this window to hold the layout comment.
  hasRepeatedTableHeader(target: EventTarget | null): boolean {
    return this._syntheticTable && target instanceof Node && !!this._positions[0]?.element.contains(target)
  }

  get canCutSelection(): boolean {
    return this.hasDocumentRange && !!this._file && !this._file.readOnly && !viewportEditingLocked(this._file)
  }
  get complete(): boolean {
    return this._pages.length > 0 && this._pages.length === this._pages[0].disk.count
  }
  get viewportComplete(): boolean {
    return this.complete && !this._isClipped()
  }

  coverOffset(): number {
    if (!this._file || !this._renderedRange) return 0
    const state = this._recentTabs.get(this._file.id)?.ready?.parsed.prepared?.state
    if (!state || this._renderedRange.first > state.length) return 0
    const local = coversBefore(state, this._renderedRange.first)
    const page = this._pages[0]?.disk.index
    const outline = this._outline
    // A TOC jump can skip whole disk pages. Reuse the existing index without starting a file scan for a theme.
    if (!page || !outline || page > Math.min(outline.scannedPages, this._outlineDirtyPage ?? Infinity)) return local
    const first = this._headingIndex(outline.items, { page, offset: -1 }) + 1
    return coversBefore(outline.items, first) + local
  }

  // Identical text can appear in separate windows. Keep the identity when a save retains the mounted blocks.
  get viewportRevision(): number | undefined {
    if (this._file && !this.viewportComplete) return this._viewportRevision
  }

  async refreshDrawingNote(id: string): Promise<void> {
    const file = this._file
    if (file?.id !== id) throw new Error('Document unavailable')
    const version = await ipc().invoke('mt::large-file::refresh', id)
    await this._opening
    if (file !== this._file || !version || file.diskConflict || this._pages[0]?.disk.version !== version)
      throw new Error('Document changed')
  }

  private _chatVersion(): string | undefined {
    return this._memory?.chatVersion ?? this._snapshot ?? this._file?.largeFileVersion
  }

  async readChatMarkdown(id: string, maxBytes: number, options?: DocumentChatProjectionOptions): Promise<DocumentChatSnapshot | null | undefined> {
    const file = this._file
    if (file?.id !== id || !this._pages.length) return
    this.port.editor()?.flush()
    const patches = this._patches
    const version = this._chatVersion()
    const snapshot = this._memory ? await this._memory.readChatMarkdown(patches, maxBytes, options) :
      await ipc().invoke('mt::large-file::chat-snapshot', id, file.largeFileEdits ?? '', maxBytes, options)
    if (file === this._file && patches === this._patches && version === this._chatVersion()) return snapshot
  }

  chatViewport(id: string, maxBytes: number, imageNamespace: string, anchorOffset?: number): DocumentChatExcerpt | undefined {
    const file = this._file
    if (file?.id !== id || !this._pages.length || this._loading || this._seekTarget) return
    this.port.editor()?.flush()
    const version = this._chatVersion()
    if (!version) return
    const viewportStart = this._renderedRange?.startOffset ?? 0
    const anchor = this._captureAnchor()
    const markdown = this._sourceSlice()
    const { markdown: compact, projection } = projectChatImages(markdown, imageNamespace)
    const origin = anchorOffset ?? (anchor ? this._sourceOffset(anchor) - viewportStart : 0)
    const offsets = clipChatViewport(compact, chatImageProjectedOffset(projection.images, origin), maxBytes)
    if (!offsets) return
    const from = mapCanonicalOffset(projection.images, offsets.start, true)
    const to = mapCanonicalOffset(projection.images, offsets.end, false)
    if (from >= to) return
    const start = this._sourcePosition(viewportStart + from, 0)
    const end = this._sourcePosition(viewportStart + to, 0)
    if (start && end) {
      const patches = this._patches
      return {
        viewportStart: from, markdown: markdown.slice(from, to), section: {
          range: { start: { page: start.page, offset: start.offset }, end: { page: end.page, offset: end.offset } }, version
        },
        isCurrent: () => this._file === file && this._patches === patches && this._chatVersion() === version
      }
    }
  }

  async editChatMarkdown(id: string, before: string, after: string, section?: DocumentChatSection, isCurrent?: () => boolean): Promise<DocumentChatSection | undefined> {
    const file = this._file
    if (file?.id !== id || file.diskConflict || file.modeChanging) throw new Error('Document changed')
    if (before === after) return section
    const newline = file.lineEnding === 'crlf' ? '\r\n' : '\n'
    let updated: DocumentChatSection | undefined
    const applied = await this._editDocument(async() => {
      if (isCurrent && !isCurrent()) throw new Error('Document changed')
      if (!section) {
        const live = await this.readChatMarkdown(id, Math.min(maxDocumentChatMarkdownBytes, jsonMarkdownBytes(before)))
        if (live?.markdown !== before) throw new Error('Document changed')
        return { kind: 'source-edits', edits: textChanges(before, after).map(edit => ({ ...edit, text: edit.text.replaceAll('\n', newline) })) }
      }
      const { range, version } = section
      if (version !== this._chatVersion()) throw new Error('Document changed')
      const maxUnits = Math.min(maxDocumentChatMarkdownBytes, before.length * 2)
      const live = this._memory ? await this._memory.readRange(range, this._patches, maxUnits) :
        await ipc().invoke('mt::large-file::chat-range', id, file.largeFileEdits ?? '', range, maxUnits)
      if (live === null || normalizePageText(live) !== before || version !== this._chatVersion()) throw new Error('Document changed')
      const edits = textChanges(before, after).map(edit => ({
        start: rawMarkdownOffset(live, edit.start), end: rawMarkdownOffset(live, edit.end), text: edit.text.replaceAll('\n', newline)
      }))
      return { kind: 'range', range, replacement: applyMarkdownEdits(live, edits) }
    }, false, result => {
      if (!section) return
      if (result.status === 'snapshot') {
        if (result.position && result.endPosition) {
          updated = { version: result.after, range: { start: result.position, end: result.endPosition } }
        }
      } else {
        const { start } = section.range
        updated = { version: section.version, range: { start, end: { page: start.page, offset: start.offset + after.length } } }
      }
    })
    if (!applied || section && !updated) throw new Error('Document changed')
    return updated
  }

  async resolveExternalFootnote(identifier: string): Promise<{ preview: string; reveal: () => void } | null> {
    const file = this._file
    if (!file || this.viewportComplete) return null
    const patches = this._patches
    const note = this._memory ? await this._memory.footnote(identifier, patches) :
      await ipc().invoke('mt::large-file::footnote', file.id, file.largeFileEdits ?? '', identifier)
    if (!note || file !== this._file || patches !== this._patches) return null
    return {
      preview: note.preview,
      reveal: () => {
        if (file !== this._file || patches !== this._patches) return
        this.dismissRange()
        this.takeScrollControl()
        void this.goTo(note.position.page, 'anchor', false, 0, { ...note.position, inset: 35 })
      }
    }
  }

  private _isClipped(): boolean {
    const range = this._renderedRange
    return !!range && (range.startOffset > 0 || range.endOffset < this._sourceLength())
  }

  private _sourceLength(): number {
    return this._pages.reduce((length, page) => length + page.normalized.length, 0)
  }

  // The center page and its immediate neighbors cover these documents at every seek position.
  // A short final page should occupy only its share of the text on the track.
  private _scrollLength(): number | undefined {
    return this.complete && this._pages.length <= 2 ? this._sourceLength() : undefined
  }

  open(file: IFileState | undefined, reload = false): void {
    const old = this._file
    const sameFile = !!old && old.id === file?.id
    const search = sameFile ? this._searchRequest?.options : undefined
    const pageEnds = reload ? undefined : file?.bufferedSaveProjection?.memoryPageEnds
    if (sameFile && file.bufferedMemory && !reload && !pageEnds) return
    this._diskRetryAt = 0
    this._pendingDiskError = undefined
    this._releaseTableBuffer()
    let savedVersion = false
    if (sameFile) {
      this._epoch++
      this.takeScrollControl()
      this.cancelFind()
      const patches = new Map<number, MarkdownEdit>()
      const outline = this._outline
      const projection = !reload && this._matchingSaveProjection(file)
      savedVersion = !!projection
      if (outline && projection) this._reuseSavedOutline(outline, projection, patches)
      else this._resetOutline()
      this.cancelDocumentEdit()
      this.dismissRange()
      this._cache.clear()
      this._patches = patches
      this._memoryNeedsSnapshot = false
      if (file.bufferedMemory && !pageEnds) this._history.delete(file.id)
    } else {
      this._clear(false, usesMarkdownViewport(file))
    }
    if (this._hoverViewport && (!usesMarkdownViewport(file) || this._hoverViewport.id !== file?.id)) this._cancelHoverViewport()
    if (!file || !usesMarkdownViewport(file)) return
    // Vue can update the destination before the source receives its next tab or unmounts.
    for (const viewport of activeViewports) {
      if (viewport === this) continue
      if (viewport._file?.id === file.id) viewport._clear(true)
      viewport.evictWarmTab(file.id)
    }
    if (old && !sameFile) {
      this._transitions.delete(old.id)
      this._transitions.set(old.id, file.id)
      if (this._transitions.size > MAX_RECENT_WINDOWS) {
        const oldest = this._transitions.keys().next().value
        if (oldest !== undefined) this._transitions.delete(oldest)
      }
    }
    this._file = file
    activeViewports.add(this)
    this._opening = undefined
    try {
      this._memory = file.bufferedMemory ? new MemoryMarkdownBuffer(file.markdown, 'memory:' + file.id, pageEnds) : undefined
      this._source = this.port.sourceMode(file)
      this.restoreHistoryAfterSave(file)
      if (file.largeFileEdits) {
        const draft = JSON.parse(file.largeFileEdits) as LargeFileDraft
        this._snapshot = draft.snapshot
        this._patches = new Map(draft.pages)
      } else this._snapshot = undefined
      // The old page boundaries keep all mounted positions valid, including the source editor's selection.
      if (savedVersion && this._memory && !this._loading && this._renderedRange) {
        const pages = this._memory.pages(this._pages[0].disk.index, this._pages.length)
        if (pages.length === this._pages.length && pages.every((page, i) => page.text === this._pages[i].normalized)) {
          this._pages = pages.map(page => visiblePage(page, page.text))
          this._scheduleViewportReferences(0)
          if (search) this.findDocument(search, false)
          return
        }
      }
      if (!sameFile) this._restoreTabOutline(file)
      const view = this._tabPositions.get(file.id)
      const retained = view?.version === file.largeFileVersion && !sameFile ? view : undefined
      const saved = !retained && !sameFile && this.port.rememberScrollPosition() ? file.scrollPosition : undefined
      const page = this._tabStart(file, retained) ?? (sameFile ? this._center : saved?.page ?? file.largeFilePage ?? 0)
      const placement = this._atEnd || retained?.atEnd || saved?.atEnd ? 'bottom'
        : sameFile || retained || (saved && !isDocumentScrollStart(saved)) ? 'anchor' : 'top'
      // Saving can change the disk version without supplying a reusable view (e.g. a media conversion).
      const version = file.largeFileVersion
      const installVersion = !!file.bufferedViewportStatus || savedVersion ||
        (sameFile && !!version && this._pages[0]?.disk.version !== version)
      if (installVersion) file.bufferedViewportStatus = 'loading'
      const load = this.goTo(page, placement, false, 0, retained?.anchor ?? saved, false, {
        preserveSavedView: savedVersion && !this._loading, installVersion,
        selection: installVersion && this._source && sameFile ? this._sourceSelection : undefined
      })
      this._trackOpening(file, load)
      if (search) this.findDocument(search, false)
    } catch (error) {
      this._opening = undefined
      this._failOpening(file)
      this.port.error(error)
    }
  }

  private _failOpening(file: IFileState): void {
    file.bufferedViewportStatus = 'failed'
    this._recentTabs.delete(file.id)
    if (this._warmTab?.fileId === file.id) this._cancelWarmTab()
    this._resetOutline()
  }

  private _trackOpening(file: IFileState, load: Promise<boolean>, restoringSourceCaret = false): void {
    const version = file.largeFileVersion
    const epoch = this._epoch
    this._opening = load
    const current = () => this._opening === load && this._file === file && file.largeFileVersion === version &&
      this._epoch === epoch
    void load.then(mounted => {
      if (!current()) return
      if (mounted && (file.bufferedMemory || !version || this._pages[0]?.disk.version === version)) {
        file.bufferedViewportStatus = undefined
        if (restoringSourceCaret) this.port.sourceCaretRestored?.(file.id)
        this.port.onOpened?.()
      } else this._failOpening(file)
    }, error => {
      if (!current()) return
      this._failOpening(file)
      this.port.error(error)
    })
  }

  async retryViewport(): Promise<void> {
    const file = this._file
    if (file?.bufferedViewportStatus !== 'failed' || file.largeFileSaving) return
    if (!file.bufferedMemory && (!this._snapshot || file.diskMissing || file.diskConflict)) {
      const opening = this._opening
      const version = file.largeFileVersion
      const epoch = this._epoch
      const current = () => this._file === file && this._opening === opening && file.largeFileVersion === version &&
        this._epoch === epoch
      file.bufferedViewportStatus = 'loading'
      try {
        const result = await ipc().invoke('mt::large-file::refresh', file.id, version)
        if (!current()) return
        // Changed versions arrive through buffer-reloaded or require the user's confirmation.
        if (typeof result !== 'string') {
          if (result?.missing) file.diskMissing = true
          file.bufferedViewportStatus = 'failed'
          return
        }
        if (version && result !== version) {
          file.bufferedViewportStatus = 'failed'
          return
        }
        file.diskMissing = false
        file.diskConflict = false
        file.notifications = file.notifications.filter(item => item.exclusiveType !== 'file_changed')
        if (!version) {
          file.largeFileVersion = result
          return
        }
      } catch (error) {
        if (!current()) return
        file.bufferedViewportStatus = 'failed'
        this.port.error(error)
        return
      }
    }
    this.open(file, true)
  }

  restoreBackgroundHistory(file: IFileState): void {
    for (const viewport of activeViewports) {
      if (viewport._file?.id === file.id) return
    }
    this.restoreHistoryAfterSave(file)
  }

  restoreHistoryAfterSave(file: IFileState): void {
    const history = this._history.get(file.id)
    const version = file.largeFileVersion
    const projection = file.bufferedSaveProjection
    if (projection?.memoryPageEnds && this._memory && this._file === file) {
      const memory = this._memory
      this._history.delete(file.id)
      if (history?.version === projection.previousVersion) {
        try {
          const draft = projection.savedDraft ? JSON.parse(projection.savedDraft) as LargeFileDraft : undefined
          const rebased = rebaseImagePageHistory(history, new Map(draft?.pages), index => memory.pages(index, 1)[0])
          this._history.set(file.id, rebased)
        } catch (error) {
          this.port.error(error)
        }
      }
      this._archivedHistory.delete(file.id)
      this._savedArchive.delete(file.id)
      file.bufferedSaveProjection = undefined
      return
    }
    const archived = this._archivedHistory.get(file.id)
    if (version && archived && archived.version !== version) {
      if (projection?.previousVersion === archived.version) {
        archived.version = version
        const draft = projection.savedDraft ? JSON.parse(projection.savedDraft) as LargeFileDraft : undefined
        if (draft?.snapshot && !projection.lineEnding) this._savedArchive.set(file.id, { version, draft })
        else this._savedArchive.delete(file.id)
      } else {
        this._archivedHistory.delete(file.id)
        this._savedArchive.delete(file.id)
      }
    }
    if (!history) {
      file.bufferedSaveProjection = undefined
      return
    }
    if (history.version === version || this._historyRebases.get(file.id)?.version === version) return
    if (!version || !projection || history.version !== projection.previousVersion) {
      this._history.delete(file.id)
      return
    }
    file.bufferedHistoryRebasing = true
    const promise = rebaseSavedPageHistory(history, projection, version, file.encoding,
      index => ipc().invoke('mt::large-file::window', file.id, index),
      (text, byteOffset) => ipc().invoke('mt::large-file::measure-offset', file.id, text, byteOffset))
      .then(result => {
        if (file.largeFileVersion === version && this._history.get(file.id) === history)
          this._history.set(file.id, { ...result, version })
      }, error => {
        if (this._history.get(file.id) === history) this._history.delete(file.id)
        if (this._file === file && file.largeFileVersion === version) this._reportReadFailure(error)
      }).finally(() => {
        if (this._historyRebases.get(file.id)?.version === version) {
          this._historyRebases.delete(file.id)
          file.bufferedHistoryRebasing = false
          if (file.bufferedSaveProjection === projection) file.bufferedSaveProjection = undefined
        }
      })
    this._historyRebases.set(file.id, { version, promise })
  }

  private _clear(handoff = false, switchingViewport = false): void {
    this._releaseTableBuffer()
    const file = this._file
    if (!file) return
    if (this.port.isTabOpen(file.id)) {
      this.flushMemory()
      this._saveOutgoingPosition(file)
      if (this._memory && (this._patches.size || this._memory.retainedPages)) this._rebaseMemoryHistory(file)
      this._saveTabOutline(file)
    }
    this.cancelFind()
    this._resetOutline(handoff || this.port.isVisibleInOtherPane(file.id))
    this.cancelDocumentEdit()
    this.dismissRange()
    this.pointerUp()
    this._cancelContext()
    this._pendingViewportReferences = undefined
    clearTimeout(this._referenceTimer)
    this._drag = undefined
    this._cancelSeek()
    this._cancelWarmScroll()
    if (this._recentTabs.get(file.id)?.memory) this._recentTabs.delete(file.id)
    this._stopFollowingEnd()
    this._epoch++
    this._file = undefined
    this._pendingVisual = undefined
    this._pendingReveal = undefined
    this._pendingHistoryActions.length = 0
    this._snapshot = undefined
    this._memory = undefined
    this._loading = false
    this._wheelHandoff = undefined
    this._pendingWheel = undefined
    this._previousPreviewEdge = undefined
    this._atEnd = false
    this._composition = false
    this._compositionRange = undefined
    this._codeBlockReplace = undefined
    this._scrolledCaretEvicted = false
    this._hideCaret(false)
    this._pointerEditing = false
    this._placeholder = undefined
    this._scrollbarDriven = false
    this._sourceAnchor = undefined
    this._sourceRevision = 0
    this._viewportRevision = 0
    this._cancelScrollRetry()
    this._lastInputAt = -Infinity
    this._flowFence = undefined
    this._expandedFence = undefined
    this._windowContext = undefined
    this._cancelNestedWheel()
    this._opening = undefined
    this._sourceSelection = undefined
    this._renderedBeforeSource = undefined
    this._pages = []
    this._positions = []
    this._editedOffsets = undefined
    this._positionsReusable = false
    this._mountedRoot = undefined
    this._tableOffsetPages = undefined
    this._patches = new Map()
    this._cache.clear()
    this._baseline = ''
    this._renderedRange = undefined
    this._sourceSyntax = undefined
    this._syntheticFence = { opening: false, closing: false }
    this._syntheticTable = false
    this._syntheticList = 0
    this._lastScrollTop = 0
    this._restoredScroll = undefined
    const container = this.port.editor()?.domNode
    this.port.editor()?.editor.inlineEngine.setViewportReferenceDefinitions([], [])
    if (!switchingViewport) {
      container?.removeAttribute('data-large-file')
      container?.removeAttribute('data-virtual-document')
    }
  }

  private _rebaseMemoryHistory(file: IFileState): void {
    const history = this._history.get(file.id)
    if (!history) return
    const markdown = file.markdown
    const version = 'memory:' + file.id
    const memory = new MemoryMarkdownBuffer(markdown, version)
    const promise = rebaseMemoryPageHistory(history, this._patches, version, index => memory.window(index))
      .then(result => {
        if (file.markdown === markdown && this._history.get(file.id) === history)
          this._history.set(file.id, { ...result, version: history.version })
      }, error => {
        if (this._history.get(file.id) === history) this._history.delete(file.id)
        if (file === this._file) this.port.error(error)
      }).finally(() => {
        if (this._historyRebases.get(file.id)?.promise === promise) this._historyRebases.delete(file.id)
      })
    this._historyRebases.set(file.id, { version, promise })
  }

  invalidateBackgroundTab(id: string): void {
    this.invalidateTabOutlines(id)
    this._history.delete(id)
    this.evictWarmTab(id)
  }

  evictWarmTab(id: string): void {
    this._transitions.delete(id)
    for (const [from, to] of this._transitions) if (to === id) this._transitions.delete(from)
    this._recentTabs.delete(id)
    this._idleWindows.delete(id)
    this._idleMisses.delete(id)
    if (this._idleNeighbor?.fileId === id) this._idleNeighbor = undefined
    if (this._hoverViewport?.id === id) this._cancelHoverViewport()
    if (this._warmTab?.fileId === id) this._cancelWarmTab()
  }

  private _saveOutgoingPosition(old: IFileState): void {
    // A second switch can arrive before Vue applies the first tab's saved scroll offset.
    if (this._pendingVisual?.epoch === this._epoch || this._pendingReveal === this._epoch) return
    const container = this.port.editor()?.domNode
    const range = this._renderedRange
    const anchor = this._captureAnchor()
    const layout = container?.closest('.document-body')?.parentElement ?? container
    const ready = this._recentTabs.get(old.id)?.ready
    // Only the exact parsed window owns these offsets. A new buffer may have different page boundaries.
    const windowKey = ready?.pages === this._pages && !this._composition && !this._compositionRange &&
      !this._pendingViewportReferences && !this._historyRebases.has(old.id) ? ready.key : undefined
    const visual = !this._source && this._positionsReusable && container && range ? {
      range, windowKey, layoutKey: this.port.layoutKey?.(), scale: globalThis.devicePixelRatio,
      width: layout?.clientWidth ?? 0, height: container.clientHeight, top: container.scrollTop
    } : undefined
    const first = this._pages[0]?.disk.index
    const last = this._pages.at(-1)?.disk.index
    const source = this._source && first !== undefined && last !== undefined ? {
      center: this._center, first, last, split: this.port.splitMode(old), version: old.largeFileVersion, draft: old.largeFileEdits,
      memory: old.bufferedMemory ? old.markdown : undefined, range, syntax: this._sourceSyntax,
      selection: this._sourceSelection, windowKey
    } : undefined
    if (!anchor) return
    const saved: SavedViewport = { anchor, version: old.largeFileVersion, atEnd: this._atEnd, visual, source }
    // Repagination after an edit invalidates block paths. Only carry source offsets into the exact same text.
    if (!this._source && this.complete && !this.viewportComplete && !this._positionsReusable &&
      !this._composition && !this._scrolledCaretEvicted && !this.hasBufferedSelection && !old.readOnly) {
      const cursor = this.port.editor()?.getCursorOffset()
      const selection = this._renderedSelection(cursor)
      if (selection) {
        saved.editedSelection = {
          text: old.markdown, anchor: this._sourceOffset(selection.anchor), focus: this._sourceOffset(selection.focus)
        }
      }
    }
    this._tabPositions.set(old.id, saved)
  }

  dispose(): void {
    activeViewports.delete(this)
    this._transitions.clear()
    this._clear()
    this._parser.dispose()
    this._cancelWarmTab()
    this._prewarmer.dispose()
    this._tabParser.dispose()
    this._idleWindows.clear()
    this._idleMisses.clear()
    this._idleNeighbor = undefined
    this._cancelHoverViewport()
  }

  private _warmIndex(file: IFileState): number {
    const saved = this._tabPositions.get(file.id)
    const position = this.port.rememberScrollPosition() ? file.scrollPosition : undefined
    return this._tabStart(file, saved) ?? position?.page ?? file.largeFilePage ?? 0
  }

  private _tabStart(file: IFileState, view: SavedViewport | undefined): number | undefined {
    if (!view || view.version !== file.largeFileVersion) return
    const source = view.source
    const sourceMode = this.port.sourceMode(file)
    if (sourceMode && source && this._matchesSourceScope(file, source)) return source.center
    // The first visible line can be on the preceding physical page, especially after a scrollbar seek.
    // Keep the center of the exact saved window so its parsed offsets and detached DOM remain reusable.
    if (view.visual?.windowKey && !sourceMode) {
      const recent = this._recentTabs.get(file.id)
      if (recent?.ready?.key === view.visual.windowKey && this._matchingTab(file, recent.index, recent) &&
        recent.ready.pages.some(page => page.disk.index === view.anchor.page)) return recent.index
    }
    return view.anchor.page
  }

  private _matchesSourceScope(file: IFileState, source: NonNullable<SavedViewport['source']>): boolean {
    return this.port.splitMode(file) === source.split && file.largeFileVersion === source.version && file.largeFileEdits === source.draft &&
      (!file.bufferedMemory || file.markdown === source.memory)
  }

  private _warmSettings(file: IFileState): string {
    const editor = this.port.editor()
    return JSON.stringify([this.port.sourceMode(file), this.port.splitMode(file),
      editor && getMarkdownToStateOptions(editor.options)])
  }

  private _matchingTab(file: IFileState, index: number, warm: WarmTab | undefined): WarmTab | undefined {
    if (!missingSource(file) && !file.largeFileSaving && warm?.fileId === file.id &&
      warm.key === (file.largeFileVersion ?? file.markdown) && warm.draft === file.largeFileEdits &&
      warm.index === index && warm.settings === this._warmSettings(file)) {
      if (warm.memory) {
        if (warm.memory.buffer === this._memory && warm.memory.patches === this._patches) return warm
      } else if (this._canReuseCachedWindow(file)) return warm
    }
  }

  isTabReady(file: IFileState): boolean {
    return !!this._preparedTab(file, this._warmIndex(file))
  }

  canMountSynchronously(file: IFileState): boolean {
    return !this.port.sourceMode(file) && !file.modeChanging && !viewportEditingLocked(file) &&
      !this._historyRebases.has(file.id) && !file.bufferedSaveProjection && this.isTabReady(file)
  }

  canActivateImmediately(file: IFileState): boolean {
    if (this.isTabReady(file)) return true
    // A short in-memory page needs neither disk access nor a worker round trip.
    return !!file.bufferedMemory && file.largeFileEdits === undefined && file.markdown.length <= IMMEDIATE_MEMORY_CHARS &&
      !file.bufferedViewportPartial && !file.bufferedSaveProjection && !file.modeChanging && !viewportEditingLocked(file) &&
      !this._historyRebases.has(file.id)
  }

  private _trimRecentTabs(): void {
    // Reserve the two most recent windows even when alternating between very large documents.
    if (this._recentTabs.size <= 2) return
    // Keep extra parsed windows for small viewport rotations. Their immutable
    // offsets also identify reusable DOM in the editor's independent node budget.
    let chars = 2 * EXTRA_WINDOW_CHARS
    let blocks = 2 * EXTRA_WINDOW_BLOCKS
    let kept = 2
    const windows = Array.from(this._recentTabs.values())
    for (let index = windows.length - 3; index >= 0; index--) {
      const tab = windows[index]
      const window = tab.ready
      const length = (window?.markdown.length ?? 0) + (tab.draft?.length ?? 0) + (tab.key?.length ?? 0)
      const count = window?.parsed.prepared?.state.length ?? 0
      if (!window || tab.memory || kept >= MAX_RECENT_WINDOWS ||
        length > Math.min(chars, EXTRA_WINDOW_CHARS) || count > Math.min(blocks, EXTRA_WINDOW_BLOCKS)) {
        this._recentTabs.delete(tab.fileId)
        continue
      }
      chars -= length
      blocks -= count
      kept++
    }
  }

  private _canReuseCachedWindow(file: IFileState): boolean {
    // A new tab activation paginates the stored snapshot, which can differ in text or page boundaries.
    return file !== this._file || !this._memory ||
      (!this._memory.retainedPages && !this._patches.size && this._memory.snapshot(this._patches) === file.markdown)
  }

  private _preparedTab(file: IFileState, index: number) {
    return this._matchingTab(file, index, this._warmTab)?.ready ??
      this._matchingTab(file, index, this._recentTabs.get(file.id))?.ready ??
      this._matchingTab(file, index, this._idleNeighbor)?.ready ??
      this._matchingTab(file, index, this._idleWindows.get(file.id))?.ready
  }

  private _cancelWarmTab(): void {
    const warm = this._warmTab
    this._warmTab = undefined
    warm?.controller?.abort()
    // Discard an interrupted idle reply without paying worker startup again on the next pause.
    if (warm && !warm.idle) this._tabParser.cancelPending()
  }

  private _cancelHoverViewport(): void {
    this._hoverViewport?.cancel()
    this._hoverViewport = undefined
  }

  private _cancelWarmScroll(): void {
    const warm = this._warmScroll
    this._warmScroll = undefined
    warm?.controller?.abort()
  }

  private _prewarmAdjacent(file: IFileState, first: LargeFilePage, last: LargeFilePage, direction: number): void {
    if (!direction) return
    if (this._pendingViewportReferences) this._scheduleViewportReferences(SCROLL_REFERENCE_DELAY_MS)
    if (this._warmScroll && this._warmScroll.direction !== direction) this._cancelWarmScroll()
    if (direction > 0 && last.index < last.count - 1 && last.index > this._center)
      this._prewarmScroll(file, last.index, direction)
    else if (direction < 0 && first.index > 0 && first.index < this._center)
      this._prewarmScroll(file, first.index, direction)
  }

  private _prewarmScroll(file: IFileState, index: number, direction: number): void {
    const editor = this.port.editor()
    if (!editor || this._preparedTab(file, index)) return
    const existing = this._warmScroll
    if (existing && this._matchingTab(file, index, existing) && (!existing.retryAt || performance.now() < existing.retryAt)) return
    this._cancelWarmScroll()
    const controller = new AbortController()
    const pending = file.largeFileEdits ?? ''
    const warm: WarmScroll = {
      fileId: file.id, key: file.largeFileVersion ?? file.markdown, draft: file.largeFileEdits,
      index, settings: this._warmSettings(file), controller, direction,
      memory: this._memory ? { buffer: this._memory, patches: this._patches } : undefined
    }
    this._warmScroll = warm
    const wanted = () => !controller.signal.aborted && this._file === file &&
      this._matchingTab(file, index, this._warmScroll) === warm
    warm.promise = this._readWarmTab(file, index, editor, pending, controller.signal, wanted, warm.memory).then(ready => {
      if (ready && wanted()) warm.ready = ready
    }).catch(() => {}).finally(() => {
      // A foreground context request can briefly reject prewarming. Foreground reads never wait for this cooldown.
      if (this._warmScroll === warm && !warm.ready) warm.retryAt = performance.now() + PREWARM_RETRY_MS
    })
  }

  private _awaitWarmTab(warm: WarmTab, signal?: AbortSignal): Promise<void> | undefined {
    if (!signal || !warm.promise || warm.ready) return warm.promise
    const cancel = () => {
      if (this._warmTab === warm && !warm.ready) this._cancelWarmTab()
    }
    signal.addEventListener('abort', cancel, { once: true })
    return warm.promise.finally(() => signal.removeEventListener('abort', cancel))
  }

  interruptIdleRead(pressedId?: string): void {
    if (this._warmTab?.idle && !this._warmTab.ready && this._warmTab.fileId !== pressedId) this._cancelWarmTab()
  }

  primeTabParser(tabs: readonly IFileState[]): void {
    // Starting the worker loads its grammar without reading any inactive document.
    const needed = tabs.some(tab => tab.id !== this._file?.id && usesMarkdownViewport(tab) &&
      (tab.largeFileSizeBytes ?? tab.markdown.length) >= LARGE_TAB_MARKDOWN_CHARS &&
      (!this.port.sourceMode(tab) || this.port.splitMode(tab)) && !this.isTabReady(tab))
    if (needed) this._tabParser.start()
  }

  private _missedIdleWindow(tab: IFileState): boolean {
    const miss = this._idleMisses.get(tab.id)
    return !!miss && performance.now() < miss.retryAt && !!this._matchingTab(tab, this._warmIndex(tab), miss)
  }

  private _canPrefetchHead(tab: IFileState): boolean {
    // A restored position may need every preceding page indexed to resolve its Markdown context.
    return !tab.bufferedMemory && tab.largeFileEdits === '' && !!tab.largeFileVersion &&
      (tab.largeFileSizeBytes ?? 0) > FIRST_WINDOW_BYTES && !viewportEditingLocked(tab) &&
      !tab.modeChanging && !missingSource(tab) && !tab.bufferedSaveProjection && this._warmIndex(tab) === 0 &&
      !this._matchingTab(tab, 0, this._recentTabs.get(tab.id))
  }

  async prewarmNeighbor(tabs: readonly IFileState[], quiet: () => boolean): Promise<void> {
    const active = this._file
    const canRead = () => this._file === active && !this._composition && !this._loading && !this._warmScroll &&
      !this._warmTab && !this._pendingWheel && !this._seekTarget && !this._drag &&
      performance.now() - this._lastInputAt >= 300 && quiet()
    if (!active || !canRead()) return
    const index = tabs.findIndex(tab => tab.id === active.id)
    if (index < 0) return
    for (const [id, warm] of this._idleWindows) {
      const tab = tabs.find(tab => tab.id === id)
      if (!tab || !this._matchingTab(tab, this._warmIndex(tab), warm)) this._idleWindows.delete(id)
    }
    const preferred = new Set<string>()
    let attempts = 0
    const predictedId = this._transitions.get(active.id)
    const predicted = predictedId ? tabs.find(tab => tab.id === predictedId) : undefined
    const distanceFromActive = (id: string) => Math.abs(tabs.findIndex(t => t.id === id) - index)
    for (let distance = predicted ? 0 : 1; distance < tabs.length && preferred.size < MAX_IDLE_WINDOWS && attempts < MAX_IDLE_ATTEMPTS; distance++) {
      for (const tab of distance ? [tabs[index + distance], tabs[index - distance]] : [predicted]) {
        if (preferred.size === MAX_IDLE_WINDOWS || attempts >= MAX_IDLE_ATTEMPTS) break
        if (distance && tab === predicted) continue
        if (!tab || !this._canPrefetchHead(tab)) continue
        if (this._idleWindows.has(tab.id)) {
          preferred.add(tab.id)
          continue
        }
        if (this._missedIdleWindow(tab)) continue
        if (!canRead() || !this.port.isTabOpen(tab.id)) return
        attempts++
        await this.prewarmTab(tab)
        const warm = this._warmTab
        if (!warm?.idle || warm.fileId !== tab.id || !warm.ready) continue
        this._warmTab = undefined
        if (!this._matchingTab(tab, this._warmIndex(tab), warm)) continue
        // Replace a farther candidate only after the closer one succeeded.
        if (this._idleWindows.size >= MAX_IDLE_WINDOWS) {
          const replace = [...this._idleWindows.keys()].filter(id => !preferred.has(id))
            .sort((a, b) => distanceFromActive(b) - distanceFromActive(a))[0]
          this._idleWindows.delete(replace)
        }
        this._idleWindows.set(tab.id, warm)
        preferred.add(tab.id)
      }
    }
    if (!canRead()) return
    const neighbor = this._idleNeighbor
    const candidates = [predicted, tabs[index + 1], tabs[index - 1]]
    if (neighbor && candidates.some(tab => tab && this._matchingTab(tab, this._warmIndex(tab), neighbor))) return
    this._idleNeighbor = undefined
    const next = candidates.find(tab => {
      if (!tab || !usesMarkdownViewport(tab) || viewportEditingLocked(tab) || this.isTabReady(tab) || this._missedIdleWindow(tab)) return false
      return tab.bufferedMemory ? tab.markdown.length <= EXTRA_WINDOW_CHARS : (tab.largeFileSizeBytes ?? Infinity) <= FIRST_WINDOW_BYTES
    })
    if (next) {
      await this.prewarmTab(next)
      if (this._warmTab?.idle && this._warmTab.fileId === next.id && this._warmTab.ready) {
        this._idleNeighbor = this._warmTab
        this._warmTab = undefined
      }
    }
  }

  async hoverTab(file: IFileState, hover: TabHover, context: IDocumentContext, preview?: Muya): Promise<void> {
    const editor = this.port.editor()
    if (!editor || hover.signal.aborted || this._composition || this._pendingWheel || this._drag || this._seekTarget ||
      this._warmTab?.activating || file.modeChanging || viewportEditingLocked(file) || file.id === this._file?.id ||
      (file.largeFileEdits?.length ?? 0) > EXTRA_WINDOW_CHARS || this._historyRebases.has(file.id)) return
    const index = this._warmIndex(file)
    await this.prewarmTab(file, undefined, false, hover)
    if (hover.signal.aborted || (hover.claimed && !hover.pressing)) return
    const window = this._preparedTab(file, index)
    if (!window) return
    hover.ready = true
    const source = this.port.sourceMode(file)
    const view = source ? preview : editor
    if (!view || (source && (!this.port.splitMode(file) || file.readOnly)) ||
      view.editor.documentSessions.hasRetainedViewport(context, source || !!file.readOnly)) return

    const wanted = () => !hover.signal.aborted && !document.hidden && !this._composition &&
      this.port.canPrepareViewport?.() !== false && !file.bufferedSaveProjection && !viewportEditingLocked(file) &&
      !file.modeChanging && !this._historyRebases.has(file.id) && this._warmIndex(file) === index &&
      this._preparedTab(file, index) === window && this.port.editor() === editor
    hover.whenStable(() => {
      const { prepared, pendingLabels, folds } = window.parsed
      if (!prepared || pendingLabels || !wanted()) return
      const saved = this._tabPositions.get(file.id)
      const retained = saved?.version === file.largeFileVersion ? saved : undefined
      const anchor = retained?.anchor ?? (this.port.rememberScrollPosition() ? file.scrollPosition : undefined)
      const target = retained?.atEnd || (!retained && file.scrollPosition?.atEnd && this.port.rememberScrollPosition())
        ? window.markdown.length : this._sourceOffset(anchor ?? { page: index, offset: 0 }, window.pages)
      this._cancelHoverViewport()
      const prediction = prepareHoverViewport({
        file, editor, view, context, hover, source, target, window, prepared, folds, wanted,
        syntheticTable: !!window.parsed.context?.openingTable,
        layoutKey: this.port.layoutKey,
        outside: range => outsideViewport(window.parsed, range),
        canPreview: range => {
          const { parsed, diskPages, markdown } = window
          if (parsed.context?.openingFence || parsed.context?.openingTable || parsed.context?.openingList || parsed.orderedList) return false
          const start = diskPages[0].index === 0 && !range.startOffset
          const end = diskPages.at(-1)?.index === diskPages[0].count - 1 && range.endOffset === markdown.length
          const preview = preparedPreview(parsed, range, 0, markdown.slice(range.startOffset, range.endOffset), start, end)
          return !!preview && preview.optionsKey === JSON.stringify(getMarkdownToStateOptions({
            ...view.options, frontMatter: start, preserveLeadingEmptyParagraphs: start, preserveTrailingEmptyParagraphs: end
          }))
        }
      })
      if (!prediction) return
      this._hoverViewport = prediction
      hover.signal.addEventListener('abort', () => {
        if (this._hoverViewport === prediction) this._cancelHoverViewport()
      }, { once: true })
    })
  }

  private _bindHover(warm: WarmTab, hover: TabHover): void {
    warm.idle = false
    warm.hover = hover
    hover.signal.addEventListener('abort', () => {
      if (this._warmTab === warm && warm.hover === hover && !warm.activating) this._cancelWarmTab()
    }, { once: true })
  }

  prewarmTab(file: IFileState, signal?: AbortSignal, activating = false, hover?: TabHover): Promise<void> | undefined {
    if (signal?.aborted) return
    const editor = this.port.editor()
    if (!editor || !usesMarkdownViewport(file) || missingSource(file) || file.largeFileSaving || file.id === this._file?.id) return
    const index = this._warmIndex(file)
    const existing = this._matchingTab(file, index, this._warmTab)
    if (existing) {
      if (hover && existing.idle && !existing.ready) this._bindHover(existing, hover)
      if (signal || activating) existing.idle = false
      if (activating) existing.activating = true
      return this._awaitWarmTab(existing, signal)
    }
    if (this._preparedTab(file, index)) return
    this._cancelWarmTab()
    const controller = new AbortController()
    const warm: WarmTab = {
      fileId: file.id, key: file.largeFileVersion ?? file.markdown, draft: file.largeFileEdits, index, settings: this._warmSettings(file),
      controller, hover, activating, idle: !signal && !hover && !activating
    }
    this._warmTab = warm
    if (hover) this._bindHover(warm, hover)
    const pending = file.largeFileEdits ?? ''
    const wanted = () => !controller.signal.aborted && this._matchingTab(file, index, this._warmTab) === warm &&
      pending === (file.largeFileEdits ?? '')
    warm.promise = this._readWarmTab(file, index, editor, pending, controller.signal, wanted, undefined, warm).then(ready => {
      if (!ready || !wanted()) return
      if (warm.idle && !file.bufferedMemory && (ready.markdown.length > EXTRA_WINDOW_CHARS ||
        (ready.parsed.prepared?.state.length ?? 0) > EXTRA_WINDOW_BLOCKS)) {
        warm.refused = true
        return
      }
      this._idleMisses.delete(file.id)
      warm.ready = ready
      markTabPrewarmed(file.id)
    }).catch(() => {}).finally(() => {
      if (this._warmTab !== warm || warm.ready) return
      if (warm.idle && wanted() && !file.bufferedMemory) {
        this._idleMisses.set(file.id, {
          fileId: warm.fileId, key: warm.key, draft: warm.draft, index, settings: warm.settings,
          retryAt: warm.refused ? Infinity : performance.now() + IDLE_RETRY_MS
        })
      }
      this._warmTab = undefined
    })
    return this._awaitWarmTab(warm, signal)
  }

  private async _readWarmTab(
    file: IFileState, index: number, editor: Muya, pending: string, signal: AbortSignal, wanted: () => boolean,
    active?: MemoryRevision, tab?: WarmTab
  ) {
    const speculative = () => !!tab?.idle || (!!tab?.hover && !tab.hover.claimed && !tab.activating)
    if (speculative() && file.bufferedMemory && index + 3 > LARGE_FILE_SCAN_PAGES) return
    const memory = active?.buffer ?? (file.bufferedMemory ? new MemoryMarkdownBuffer(file.markdown, 'memory:' + file.id) : undefined)
    const draft = pending ? JSON.parse(pending) as LargeFileDraft : undefined
    const snapshot = draft?.snapshot
    const diskPages = memory ? memory.window(index) : await ipc().invoke('mt::large-file::window', file.id, index, snapshot)
    if (!wanted()) return
    const tail = diskPages.at(-1)
    // An unterminated line may be a multi-page attachment. Avoid speculative media lookahead.
    if ((tab?.idle || (memory && speculative())) && tail && tail.index < tail.count - 1 && !/[\r\n]$/.test(tail.text)) {
      if (tab?.idle) tab.refused = true
      return
    }
    const patches = active?.patches ?? new Map(draft?.pages)
    const readContext = async(first: number, last: number, labels: string[], references?: BufferedReferenceLookup) => {
      if (memory) return memory.context(first, last, labels, patches, signal, references)
      const request = ++this._contextNumber
      const cancel = () => { void ipc().invoke('mt::large-file::cancel-context', file.id, request).catch(() => {}) }
      signal.addEventListener('abort', cancel, { once: true })
      try {
        return await ipc().invoke('mt::large-file::context', file.id, pending, first, last, labels, request, !tab?.activating, references)
      } finally {
        signal.removeEventListener('abort', cancel)
      }
    }
    const parser = tab ? (tab.activating ? this._parser : this._tabParser) : this._prewarmer
    if (parser === this._tabParser && parser.busy) {
      if (tab?.idle) return
      // A different target must not wait behind a discarded idle job.
      parser.cancelPending()
    }
    return this._prepareWindow(diskPages, patches, editor, parser, wanted, {
      speculative,
      onMediaRefusal: () => { if (tab?.idle) tab.refused = true },
      readContext,
      readPages: (first, count) => memory ? memory.pages(first, count) : ipc().invoke('mt::large-file::pages', file.id, first, count, snapshot),
      styled: !this.port.sourceMode(file) || this.port.splitMode(file)
    })
  }

  setSourceMode(source: boolean, layoutChanged = false): void {
    if (!this._file || source === this._source && !layoutChanged) return
    if (this._file.bufferedViewportStatus) {
      this.open(this._file, true)
      return
    }
    if (this._scrollSelection) this.dismissRange(true)
    const previousEdit = this._history.get(this._file.id)?.undo.at(-1)
    if (previousEdit) previousEdit.typing = undefined
    const anchor = this._captureAnchor()
    const enteringSource = source && !this._source
    const transferFocus = this._source
      ? !!this.port.sourceScroller()?.contains(document.activeElement)
      : !!this.port.editor()?.hasFocus()
    const followingEnd = this._atEnd && !!this._endLayout
    const cursor = enteringSource ? this.port.editor()?.getCursorOffset() : undefined
    const renderedSelection = this._renderedSelection(cursor)
    const previousView = this._renderedBeforeSource
    const saved = !source && previousView?.epoch === this._epoch && previousView.patches === this._patches
      ? previousView : undefined
    // A quick toggle can return before the source window installs its selection.
    const selection = source ? renderedSelection : saved && this._sourceRevision !== saved.epoch
      ? saved.selection : this._sourceSelection
    const samePosition = (a?: Anchor, b?: Anchor) => a?.page === b?.page && a?.offset === b?.offset
    // Source and rendered views lay out the same text differently, especially near the end.
    const restored = saved && samePosition(saved.selection?.anchor, selection?.anchor) &&
      samePosition(saved.selection?.focus, selection?.focus)
      ? saved : undefined
    this._sourceSelection = undefined
    this._pendingViewportReferences = undefined
    this._source = source
    this._scrolledCaretEvicted = false
    this._syncOffscreenCaret()
    this.takeScrollControl()
    const target = restored?.anchor ?? (source ? anchor ?? selection?.focus : selection?.focus ?? anchor)
    const atEnd = restored?.followingEnd ?? this._atEnd
    const load = this.goTo(atEnd ? this._center : target?.page ?? this._center,
      atEnd ? 'bottom' : 'anchor', transferFocus, 0, target, false, { selection, preventSelectionScroll: !!restored })
    this._trackOpening(this._file, load, !source && !!selection)
    this._renderedBeforeSource = enteringSource && anchor
      ? { anchor, epoch: this._epoch, followingEnd, patches: this._patches, selection: renderedSelection } : undefined
  }

  rememberSourceSelection(revision: number, anchorOffset: number, focusOffset: number): void {
    if (!this._source || revision !== this._sourceRevision || this._scrollSelection) return
    const start = this._renderedRange?.startOffset ?? 0
    const anchor = this._sourcePosition(start + anchorOffset, 35)
    const focus = this._sourcePosition(start + focusOffset, 35)
    if (anchor && focus) this._sourceSelection = { anchor, focus }
  }

  canFormatLocalSelection(): boolean {
    return !this._loading && !this.hasBufferedSelection && !this._compositionRange && !this._scrolledCaretEvicted
  }

  seek(progress: number, continuingOpen = false, dragging = false): void {
    if (this._file?.bufferedViewportStatus) return
    const count = this._pages[0]?.disk.count
    if (!count) return
    this._cancelScrollRetry()
    this._cancelNestedWheel()
    this._wheelHandoff = undefined
    this._pendingWheel = undefined
    this._previousPreviewEdge = undefined
    this._cancelWarmScroll()
    this._releaseTableBuffer()
    if (this._seekTarget?.focus) this.takeScrollControl()
    this._stopFollowingEnd()
    if (!this._scrollbarDriven) {
      this._epoch++
      this._cancelContext()
      this._loading = false
    }
    this._scrollbarDriven = true
    const length = this._scrollLength()
    const position = length ? this._sourcePosition(length * progress, 0) : undefined
    const page = position?.page ?? Math.min(count - 1, Math.floor(progress * count))
    const fraction = position ? position.offset / Math.max(this._pages[page].normalized.length, 1) : progress * count - page
    this._updateDrag(dragging ? progress : undefined)
    const context = this._contextRequest
    if (context && (page < context.first || context.references && page > context.last) && !this._canAdvanceDrag())
      this._cancelContext()
    this._seekTarget = { page, fraction, atEnd: progress >= 1 }
    const missing = !this._seekAnchor(this._seekTarget)
    if (this._file && missing) this._markSeekMissing(this._file, continuingOpen)
    this._queueSeek()
  }

  finishSeek(): void {
    const wasDragging = !!this._drag
    this._drag = undefined
    if (this._seekFrame !== undefined) cancelAnimationFrame(this._seekFrame)
    this._seekFrame = undefined
    if (wasDragging && !this._seekTarget && this._pendingViewportReferences && !this._contextRequest?.references)
      this._scheduleViewportReferences(0)
    void this._runSeek()
  }

  private _updateDrag(progress: number | undefined): void {
    if (progress === undefined || progress <= 0 || progress >= 1) {
      this._drag = undefined
      return
    }
    const time = performance.now()
    const previous = this._drag
    const delta = previous ? progress - previous.progress : 0
    const direction = previous && time - previous.time < seekLoadingDelay && Math.abs(delta) < 0.1 ? Math.sign(delta) : 0
    // Object identity distinguishes a continuous stroke from a reversal,
    // including a second reversal while the same disk read is outstanding.
    if (previous && direction && direction === previous.direction) {
      previous.progress = progress
      previous.time = time
    } else this._drag = { progress, direction, time }
  }

  private _canAdvanceDrag(): boolean {
    const read = this._seekRead
    return !!read && !!this._drag?.direction && this._drag === read.drag &&
      !this._seekLoading && performance.now() - read.started < seekLoadingDelay
  }

  private _windowSeek(pages: LargeFilePage[]): Seek | undefined {
    const latest = this._seekTarget
    if (!latest || coversSeek(pages, latest.page)) return latest
    // A fast thumb can outrun every parse. Show one completed step along
    // the same stroke without consuming the newer destination.
    const requested = this._seekRead?.target
    if (requested && this._canAdvanceDrag() && coversSeek(pages, requested.page)) return requested
  }

  takeScrollControl(keepWheelHandoff = false): void {
    this._drag = undefined
    this._lastInputAt = -Infinity
    this._cancelScrollRetry()
    if (!keepWheelHandoff) this._cancelNestedWheel()
    if (!keepWheelHandoff) {
      this._releaseTableBuffer()
      this._pendingWheel = undefined
      this._previousPreviewEdge = undefined
      this._wheelHandoff = undefined
      this._cancelWarmScroll()
    }
    this._scrollbarDriven = false
    this._stopFollowingEnd()
    const target = this._seekTarget
    if (target) {
      if (target.previousSelection) {
        this._documentRange = target.previousSelection.range
        this._documentRangeAnchor = target.previousSelection.anchor
      }
      this._epoch++
      this._cancelContext()
      this._cancelSeek()
      this._loading = false
    }
  }

  private _cancelSeek(): void {
    this._seekTarget = undefined
    if (this._seekFrame !== undefined) cancelAnimationFrame(this._seekFrame)
    this._seekFrame = undefined
    this._clearSeekLoading()
  }

  private _stopFollowingEnd(): void {
    this._endLayout?.disconnect()
    this._endLayout = undefined
    this.port.stopSourceEndFollow()
  }

  private _followEnd(container: HTMLElement, anchor: Anchor, epoch: number): void {
    const content = container.querySelector(':scope > .mu-container')
    if (!content) return
    // Compact blocks and syntax decorations can settle after the initial viewport reveal.
    this._endLayout = new ResizeObserver(() => {
      if (epoch === this._epoch) this._reveal(container, 'bottom', anchor)
    })
    this._endLayout.observe(content)
    for (const { element } of this._positions.slice(-3)) this._endLayout.observe(element)
  }

  private _queueSeek(): void {
    if (!this._seekTarget || this._seekFrame !== undefined) return
    this._seekFrame = requestAnimationFrame(() => {
      this._seekFrame = undefined
      void this._runSeek()
    })
  }

  private _clearSeekLoading(): void {
    clearTimeout(this._seekLoadingTimer)
    this._seekLoadingTimer = undefined
    if (this._seekLoading && this._file) this.port.seeking(this._file, false)
    this._seekLoading = false
  }

  private _markSeekMissing(file: IFileState, immediate = false): void {
    if (this._seekLoading || this._seekLoadingTimer !== undefined) return
    const show = () => {
      this._seekLoadingTimer = undefined
      if (file !== this._file || !this._seekTarget) return
      // An anchor near the slice edge may need a read to fill the screen below it.
      if (!this._seekRead && this._seekAnchor(this._seekTarget)) return
      this._seekLoading = true
      this.port.seeking(file, true)
    }
    if (immediate) show()
    else this._seekLoadingTimer = setTimeout(show, seekLoadingDelay)
  }

  private _seekAnchor(target: Seek): Anchor | undefined {
    const page = this._pages.find(entry => entry.disk.index === target.page)
    const last = this._pages.at(-1)?.disk
    if (!page || !last) return
    const anchor = { page: target.page, offset: Math.floor(page.normalized.length * target.fraction), inset: 0 }
    const offset = this._sourceOffset(anchor)
    const bounds = this._renderedRange
    if (!target.atEnd && last.index < last.count - 1 && offset === this._sourceLength()) return
    if (bounds && (offset < bounds.startOffset || offset > bounds.endOffset ||
      !target.atEnd && offset === bounds.endOffset && bounds.endOffset < this._sourceLength())) return
    return anchor
  }

  private _fitsBelowAnchor(container: HTMLElement, anchor: Anchor): boolean {
    const last = this._pages.at(-1)?.disk
    const includesEnd = last && last.index === last.count - 1
    if (includesEnd && this._renderedRange?.endOffset === this._sourceLength()) return true
    // The target can still be mounted while the rest of the screen lies
    // beyond this slice. Refill before the browser clamps scrollTop.
    const position = this._positionAt(anchor)
    const bottom = this._positions.at(-1)?.element.getBoundingClientRect().bottom
    if (!position || bottom === undefined) return false
    const bounds = this._positionBounds(position, this._sourceOffset(anchor), true)
    return bottom - bounds.top >= container.clientHeight * (includesEnd ? 2 : 1)
  }

  private _scrollWithin(target: Seek, file: IFileState, anchor: Anchor, container: HTMLElement): void {
    if (this._source) {
      this._renderedBeforeSource = undefined
      const offset = this._sourceOffset(anchor)
      const bounds = this._renderedRange
      const markdown = this._pages.map(entry => entry.normalized).join('').slice(bounds?.startOffset, bounds?.endOffset)
      this._sourceAnchor = anchor
      const last = this._pages.at(-1)?.disk
      this.port.showSource({
        documentId: file.id, version: file.largeFileVersion, revision: this._sourceRevision, viewportRevision: this.viewportRevision, markdown,
        startsDocument: this._pages[0].disk.index === 0 && !bounds?.startOffset,
        endsDocument: !!last && last.index === last.count - 1 && (!bounds || bounds.endOffset === this._sourceLength()),
        offset: offset - (bounds?.startOffset ?? 0), inset: 0, end: target.atEnd, focus: false, syntax: this._sourceSyntax
      })
    } else {
      this._reveal(container, target.atEnd ? 'bottom' : 'top', anchor)
      if (target.atEnd) this._followEnd(container, anchor, this._epoch)
    }
    this._atEnd = target.atEnd
    this.port.remember(file, target.page)
  }

  private _reportReadFailure(error: unknown): void {
    if (isLargeFileChange(error)) {
      // Momentum scrolling can request the same unavailable disk version on every frame.
      const reported = this._diskRetryAt > 0
      this._diskRetryAt = performance.now() + 1000
      this._cancelWarmScroll()
      this._cancelScrollRetry()
      if (reported || this._file?.diskConflict) return
      // Our own rename can reach disk before the saved version reaches the renderer.
      if (this._file?.largeFileSaving) {
        this._pendingDiskError = error
        return
      }
    }
    this.port.error(error)
  }

  private async _runSeek(): Promise<void> {
    const file = this._file
    const target = this._seekTarget
    if (!file || !target) return
    const version = file.largeFileVersion
    const container = this.port.editor()?.domNode
    if (!container) {
      this._cancelSeek()
      return
    }
    this._refreshEditedPositions(container)
    const anchor = target.focus ? undefined : this._seekAnchor(target)
    if (anchor) {
      const fits = this._source || (this._positions.length > 0 && this._fitsBelowAnchor(container, anchor))
      if (fits) {
        this._scrollWithin(target, file, anchor, container)
        this._cancelContext()
        this._cancelSeek()
        if (this._pendingViewportReferences) this._scheduleViewportReferences(this._drag ? seekLoadingDelay : SCROLL_REFERENCE_DELAY_MS)
        return
      }
    }
    if (missingSource(file) || performance.now() < this._diskRetryAt) {
      this.takeScrollControl()
      return
    }
    this._markSeekMissing(file)
    if (this._seekRead) return
    this._seekRead = { target, drag: this._drag, started: performance.now() }
    let applied = false
    try {
      applied = await this.goTo(target.page, target.atEnd ? 'bottom' : 'top', target.focus ?? false, target.fraction, undefined, true)
    } catch (error) {
      if (this._file === file && file.largeFileVersion === version &&
          (this._seekTarget === target || isLargeFileChange(error))) {
        this.takeScrollControl()
        this._reportReadFailure(error)
      }
    } finally {
      this._seekRead = undefined
      if (applied && this._seekTarget && file === this._file) {
        this._clearSeekLoading()
        void this._runSeek()
      } else this._queueSeek()
    }
  }

  keepHistory(ids: readonly string[]): void {
    for (const [from, to] of this._transitions) {
      if (!ids.includes(from) || !ids.includes(to)) this._transitions.delete(from)
    }
    if (this._hoverViewport && !ids.includes(this._hoverViewport.id)) this._cancelHoverViewport()
    const warm = this._warmTab
    if (warm && !ids.includes(warm.fileId)) {
      this._cancelWarmTab()
    }
    for (const id of this._history.keys()) {
      if (!ids.includes(id)) this._history.delete(id)
    }
    for (const id of this._historyRebases.keys()) {
      if (!ids.includes(id)) this._historyRebases.delete(id)
    }
    for (const id of this._archivedHistory.keys()) {
      if (!ids.includes(id)) {
        this._archivedHistory.delete(id)
        this._savedArchive.delete(id)
      }
    }
    for (const id of this._tabPositions.keys()) {
      if (!ids.includes(id)) this._tabPositions.delete(id)
    }
    for (const id of this._recentTabs.keys()) {
      if (!ids.includes(id)) this._recentTabs.delete(id)
    }
    for (const id of this._idleWindows.keys()) {
      if (!ids.includes(id)) this._idleWindows.delete(id)
    }
    for (const id of this._idleMisses.keys()) {
      if (!ids.includes(id)) this._idleMisses.delete(id)
    }
    if (this._idleNeighbor && !ids.includes(this._idleNeighbor.fileId)) this._idleNeighbor = undefined
    for (const [id, outline] of this._tabOutlines) {
      if (!ids.includes(id)) {
        outline.reader.close()
        this._tabOutlines.delete(id)
      }
    }
  }

  private readonly _searchProjection = new SearchProjectionCache()

  cancelFind(keepProjection = false): void {
    if (!keepProjection) this._searchProjection.clear()
    this._search?.close()
    this._search = undefined
    this._searchRequest = undefined
    clearTimeout(this._searchTimer)
    this._searchTimer = undefined
    if (this._file) this.port.searching(this._file)
  }

  findDocument(options: DocumentSearchOptions, select: boolean): void {
    const current = this._searchRequest?.options
    if (current?.query === options.query && current.caseSensitive === options.caseSensitive &&
      current.wholeWord === options.wholeWord && current.regexp === options.regexp) return
    this.cancelFind(true)
    if (!options.query || !this._file) return
    this._searchRequest = { options, select }
    this.port.searching(this._file, { index: -1, count: 0, scanning: true })
    this._startFind()
  }

  navigateFind(direction: 'next' | 'previous'): void {
    if (this._search) this._search.navigate(direction)
    else if (this._searchRequest) this._searchRequest.direction = direction
  }

  jumpToFindMatch(index: number): void {
    this._search?.jumpTo(index)
  }

  /** Folder matches use editor UTF-16 columns. Long lines may cross several page boundaries. */
  async revealFolderMatch(range: RipgrepTextMatch['range']): Promise<void> {
    const file = this._file
    if (!file) return
    const jump = ++this._folderJump
    const epoch = this._epoch
    const patches = this._patches
    const current = () => jump === this._folderJump && file === this._file && this._patches === patches
    await this._opening
    const first = this._pages[0]?.disk
    if (!first || !current() || epoch !== this._epoch) return
    let line = 0
    let column = 0
    const points: Anchor[] = []
    try {
      for (let index = 0; index < first.count;) {
        const pages = this.complete ? this._pages.map(page => page.disk)
          : await this._readScanPages(file.id, index, first, this._memory, this._snapshot)
        if (!current() || epoch !== this._epoch) return
        for (const page of pages) {
          const edit = patches.get(page.index)
          const text = normalizePageText(edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
          let offset = 0
          while (offset <= text.length) {
            const newline = text.indexOf('\n', offset)
            const length = (newline < 0 ? text.length : newline) - offset
            const [row, ch] = range[points.length]
            if (row === line && ch >= column && ch <= column + length) {
              points.push({ page: page.index, offset: offset + ch - column, inset: 72 })
              if (points.length === 2) {
                const [anchor, focus] = points
                this.takeScrollControl()
                this.dismissRange()
                await this.goTo(anchor.page, 'top', true, 0, anchor, false, { selection: { anchor, focus }, isCurrent: current })
                return
              }
              continue
            }
            if (newline < 0) {
              column += length
              break
            }
            if (line >= row) return
            line++
            column = 0
            offset = newline + 1
          }
        }
        index += pages.length
      }
    } catch (error) {
      if (current()) this.port.error(error)
    }
  }

  cancelFindJump(): void {
    this._search?.cancelJump()
  }

  async replaceSearchMatch(replacement: string): Promise<void> {
    const selection = this._search?.selection
    if (!selection) return
    const { groups, range } = selection
    const text = groups ? buildRegexValue({ match: groups[0] ?? '', subMatches: groups.slice(1) }, replacement) : replacement
    await this._replaceRange(range, text)
  }

  private _refreshFind(): void {
    this._searchProjection.clear()
    const options = this._searchRequest?.options
    if (!options || !this._file) return
    this.cancelFind()
    this._searchRequest = { options, select: false }
    this.port.searching(this._file, { index: -1, count: 0, scanning: true })
    this._searchTimer = setTimeout(() => {
      this._searchTimer = undefined
      this._startFind()
    }, 150)
  }

  private _startFind(): void {
    const file = this._file
    const first = this._pages[0]?.disk
    const request = this._searchRequest
    if (!file || !first || !request || this._search || this._loading || this._searchTimer !== undefined) return
    const memory = this._memory
    const patches = this._patches
    const snapshot = this._snapshot
    const search: BufferedDocumentSearch = new BufferedDocumentSearch(request.options, first.count, async index => {
      const pages = await this._readScanPages(file.id, index, first, memory, snapshot)
      return pages.map(({ text, index }) => {
        const edit = patches.get(index)
        return normalizePageText(edit ? applyMarkdownEdits(text, [edit]) : text)
      })
    }, status => {
      if (status.error && this._search === search) this.dismissRange(true)
      this.port.searching(file, status)
    }, async(range, match, signal) => {
      const isCurrent = () => this._search === search && !signal.aborted && !search.failed
      if (!isCurrent()) return false
      const editor = this._source || document.activeElement?.closest('.search-bar') ? undefined : this.port.editor()
      this.takeScrollControl()
      const { page, offset } = range.start
      const visible = this._renderedRange
      const inWindow = this._pages.some(item => item.disk.index === page)
      const local = this._sourceOffset(range.start)
      if (this._source || !inWindow || visible && (local < visible.startOffset || local >= visible.endOffset)) {
        const loaded = await this.goTo(page, 'top', false, 0, { page, offset, inset: 72 }, false, { isCurrent })
        if (!loaded || !isCurrent()) return false
      }
      this.dismissRange()
      editor?.domNode.focus({ preventScroll: true })
      this._paintRange(range, false)
      const selection = editor?.getSelectionState()
      this.port.searchRevealed(match)
      if (selection) editor?.setSelection(selection, { preventScroll: true })
      return true
    }, async signal => {
      if (memory) return memory.searchProjection(patches, signal)
      const edits = this._serializePatches(file, patches, snapshot)
      if (edits === undefined) throw new Error('The document draft exceeds the search limit')
      return this._searchProjection.get({ documentId: file.id, version: first.version, snapshot, edits }, signal, async() => {
        const request = crypto.randomUUID()
        const cancel = () => { void ipc().invoke('mt::large-file::cancel-search-projection', file.id, request).catch(() => {}) }
        signal.addEventListener('abort', cancel, { once: true })
        try {
          const projection = await ipc().invoke('mt::large-file::search-projection', file.id, edits, request)
          signal.throwIfAborted()
          if (!projection) throw new Error('Search projection was cancelled')
          return projection
        } finally {
          signal.removeEventListener('abort', cancel)
        }
      })
    })
    this._search = search
    if (request.direction) search.navigate(request.direction)
    const selection = this._searchSelection()
    const origin = selection?.start ?? this._captureAnchor() ?? { page: this._center, offset: 0 }
    void search.scan(origin, request.select, selection)
  }

  private async _readScanPages(
    id: string, index: number, first: LargeFilePage, memory: MemoryMarkdownBuffer | undefined, snapshot: string | undefined
  ): Promise<LargeFilePage[]> {
    const pages = memory ? memory.pages(index, LARGE_FILE_SCAN_PAGES) :
      await ipc().invoke('mt::large-file::pages', id, index, LARGE_FILE_SCAN_PAGES, snapshot)
    if (pages.length !== Math.min(LARGE_FILE_SCAN_PAGES, first.count - index) ||
      pages.some((page, offset) => page.index !== index + offset || page.version !== first.version || page.count !== first.count))
      throw new Error('The document changed during scanning')
    return pages
  }

  setOutlineVisible(visible: boolean): void {
    this._outlineVisible = visible
    if (visible) this._startOutline()
    else if (this._outline?.failed) this._resetOutline()
    else if (!this._outlineAnchor) this._pauseOutline()
  }

  onSavingChange(saving: boolean): void {
    if (saving) {
      this._releaseTableBuffer()
      this._pauseOutline()
    } else {
      const error = this._pendingDiskError
      this._pendingDiskError = undefined
      if (error && !this._file?.diskConflict) this.port.error(error)
      this._scheduleOutline()
    }
  }

  private _matchingSaveProjection(file: IFileState): BufferedSaveProjection | undefined {
    const projection = file.bufferedSaveProjection
    if (!projection || (!file.largeFileVersion && !projection.memoryPageEnds) || projection.previousVersion === file.largeFileVersion ||
      projection.previousVersion !== this._pages[0]?.disk.version) return
    const draft = projection.savedDraft ? JSON.parse(projection.savedDraft) as LargeFileDraft : undefined
    if (draft?.snapshot === this._snapshot && changedPageEdits(this._patches, new Map(draft?.pages)).next().done)
      return projection
  }

  private _reuseSavedOutline(
    outline: BufferedOutlineStatus, projection: BufferedSaveProjection, patches: ReadonlyMap<number, MarkdownEdit>
  ): void {
    this._pauseOutline()
    const reflow = projection.lineEnding ? 0 : projection.firstReflowedPage
    this._outlinePatches = reflow === undefined && this._outlinePatches === this._patches ? patches : undefined
    if (reflow !== undefined) {
      this._outlineDirtyPage = Math.min(this._outlineDirtyPage ?? reflow, reflow)
      // An edit can move every later page boundary, so the scanner cannot splice in the old suffix.
      this._outlineDirtyThrough = Infinity
    }
    if (reflow !== undefined || outline.failed) {
      this._outline = { ...outline, updating: reflow !== undefined || outline.updating, failed: undefined }
      this.port.outline(this._outline, this._outline.fileId)
    }
  }

  private _pauseOutline(): void {
    this._outlineScan?.abort()
    this._outlineScan = undefined
    clearTimeout(this._outlineTimer)
    this._outlineTimer = undefined
  }

  private _saveTabOutline(file: IFileState): void {
    const { _outline: status, _outlineReader: reader, _memory: memory } = this
    const disk = this._pages[0]?.disk
    if (!status || status.failed || !reader || !disk || (!memory && disk.version !== file.largeFileVersion)) return
    if (memory && !this._patches.size && memory.snapshot(this._patches) !== file.markdown) return
    const nextMemory = memory && (this._patches.size || memory.retainedPages) ? new MemoryMarkdownBuffer(file.markdown, disk.version) : undefined
    const reflow = memory && nextMemory && memory.firstReflowedPage(nextMemory, this._patches)
    const patches = nextMemory ? new Map<number, MarkdownEdit>() : this._patches
    const indexedPatches = !nextMemory ? this._outlinePatches :
      reflow === undefined && this._outlinePatches === this._patches ? patches : undefined
    this._tabOutlines.get(file.id)?.reader.close()
    this._tabOutlines.set(file.id, {
      status: reflow === undefined ? status : { ...status, updating: true, liveTitles: undefined }, reader,
      version: file.largeFileVersion, snapshot: this._snapshot, markdown: memory && file.markdown, patches,
      indexedPatches,
      dirtyPage: reflow === undefined ? this._outlineDirtyPage : Math.min(reflow, this._outlineDirtyPage ?? Infinity),
      dirtyThrough: reflow === undefined ? this._outlineDirtyThrough : Infinity
    })
    this._outlineReader = undefined
  }

  private _restoreTabOutline(file: IFileState): void {
    const saved = this._tabOutlines.get(file.id)
    if (!saved) return
    this._tabOutlines.delete(file.id)
    if (saved.version !== file.largeFileVersion || saved.snapshot !== this._snapshot ||
      saved.markdown !== (file.bufferedMemory ? file.markdown : undefined) ||
      !changedPageEdits(saved.patches, this._patches).next().done) {
      saved.reader.close()
      return
    }
    this._outline = saved.status
    this._outlineReader = saved.reader
    this._outlinePatches = saved.indexedPatches
    this._patches = saved.patches
    this._outlineDirtyPage = saved.dirtyPage
    this._outlineDirtyThrough = saved.dirtyThrough
    this.port.outline(saved.status, saved.status.fileId)
  }

  invalidateTabOutlines(fileId?: string): void {
    for (const [id, outline] of this._tabOutlines) {
      if (fileId === undefined || fileId === id) {
        outline.reader.close()
        this._tabOutlines.delete(id)
      }
    }
  }

  private _resetOutline(handoff = false): void {
    this._pauseOutline()
    this._outlineReader?.close()
    this._outlineReader = undefined
    this._outlineDirtyPage = undefined
    this._outlineDirtyThrough = undefined
    this._outlineAnchor = undefined
    this._outline = undefined
    this._outlinePatches = undefined
    if (!handoff && this._file) {
      this.port.outline(undefined, this._file.id)
      this.port.activeHeading(null, this._file.id)
    }
  }

  refreshOutline(): void {
    this._resetOutline()
    this._scheduleOutline()
  }

  private _invalidateOutline(patches: ReadonlyMap<number, MarkdownEdit>): void {
    const outline = this._outline
    if (!outline) return
    let first = Number.POSITIVE_INFINITY
    let last = -1
    const liveTitles = new Map(outline.liveTitles)
    for (const page of changedPageEdits(this._patches, patches)) {
      first = Math.min(first, page)
      last = Math.max(last, page)
      this._updateLiveOutlineTitle(outline, liveTitles, page, patches.get(page))
    }
    if (last < 0) return
    this._outlineDirtyPage = Math.min(this._outlineDirtyPage ?? first, first)
    this._outlineDirtyThrough = Math.max(this._outlineDirtyThrough ?? last, last)
    this._pauseOutline()
    if (!outline.updating || outline.liveTitles || liveTitles.size) {
      this._outline = { ...outline, updating: true, failed: undefined, liveTitles: liveTitles.size ? liveTitles : undefined }
      this.port.outline(this._outline, this._outline.fileId)
    }
    this._scheduleOutline()
  }

  private _updateLiveOutlineTitle(
    outline: BufferedOutlineStatus, titles: Map<string, BufferedOutlineTitle>,
    page: number, patch: MarkdownEdit | undefined
  ): void {
    for (const [slug, title] of titles) {
      if (title.position.page === page) titles.delete(slug)
    }
    const disk = this._pages.find(candidate => candidate.disk.index === page)?.disk
    const editor = this.port.editor()
    if (!this._outlinePatches || !disk || !editor || page >= outline.scannedPages) return
    const last = outline.items[this._headingIndex(outline.items, { page, offset: Infinity })]
    if (last?.position.page !== page) return
    const indexed = this._outlinePatches.get(page)
    if (indexed === patch) return
    const before = normalizePageText(indexed ? applyMarkdownEdits(disk.text, [indexed]) : disk.text)
    const after = normalizePageText(patch ? applyMarkdownEdits(disk.text, [patch]) : disk.text)
    const edits = textChanges(before, after)
    let shift = 0
    for (let index = 0; index < edits.length;) {
      const start = edits[index].start
      const offset = start ? before.lastIndexOf('\n', start - 1) + 1 : 0
      const lineEnd = before.indexOf('\n', start)
      const end = lineEnd < 0 ? before.length : lineEnd
      const adjustedStart = offset + shift
      while (index < edits.length && edits[index].start <= end) {
        const { end: editEnd, start: editStart, text } = edits[index++]
        if (editEnd > end || text.includes('\n')) return
        shift += text.length - (editEnd - editStart)
      }
      if (lineEnd < 0 && page + 1 < outline.pageCount) return
      const heading = outline.items[this._headingIndex(outline.items, { page, offset })]
      const line = before.slice(offset, end)
      const adjustedLine = after.slice(adjustedStart, end + shift)
      if (heading?.position.page !== page || heading.position.offset !== offset) {
        // A preceding syntax change can put later titles inside a container.
        const plainParagraph = /^[\p{L}\p{N}][^<>`~|]*$/u
        if (plainParagraph.test(line) && plainParagraph.test(adjustedLine)) continue
        return
      }
      const atx = /^ {0,3}#{1,6}(?:[ \t]|$)/.test(line)
      const underline = atx ? undefined : /^\n {0,3}(?:=+|-+)[ \t]*(?=\n|$)/.exec(before.slice(end))
      const headingEnd = end + (underline?.[0].length ?? 0)
      if ((!atx && !underline) || (headingEnd === before.length && page + 1 < outline.pageCount) ||
        edits[index]?.start <= headingEnd) return
      try {
        const [title] = getMarkdownOutline(after.slice(adjustedStart, headingEnd + shift), {
          ...editor.options, frontMatter: false
        }).headings
        if (title?.offset !== 0 || title.lvl !== heading.lvl) return
        titles.set(heading.slug, { content: title.content, contentHtml: title.contentHtml, position: { page, offset: adjustedStart } })
      } catch {
        return
      }
    }
  }

  private _scheduleOutline(): void {
    if ((!this._outlineVisible && !this._outlineAnchor) || this._outlineScan || this._outlineTimer !== undefined) return
    this._outlineTimer = setTimeout(() => {
      this._outlineTimer = undefined
      this._startOutline()
    }, 25)
  }

  private _startOutline(): void {
    const file = this._file
    const first = this._pages[0]?.disk
    const editor = this.port.editor()
    if ((!this._outlineVisible && !this._outlineAnchor) || !file || !first || !editor || this.viewportComplete ||
        this._loading || file.bufferedViewportStatus === 'failed' || file.largeFileSaving || (!this._memory && first.version !== file.largeFileVersion) ||
        this._outlineScan || this._outline?.failed || this._outlineTimer !== undefined) return
    const status = this._outline ?? { fileId: file.id, items: [], scannedPages: 0, pageCount: first.count }
    const publishFrom = Math.min(status.scannedPages, first.count)
    const startPage = Math.min(publishFrom, this._outlineDirtyPage ?? publishFrom)
    if (startPage === first.count) return
    const controller = new AbortController()
    const { signal } = controller
    const memory = this._memory
    const patches = this._patches
    const snapshot = this._snapshot
    let items: BufferedOutlineHeading[] = status.items
    this._outlineScan = controller
    if (!this._outline) {
      this._outline = status
      this.port.outline(status, status.fileId)
    }
    const { cjkEmphasis, superSubScript, highlightSyntax, inlineDiff } = editor.options
    const options = { ...getMarkdownToStateOptions(editor.options), cjkEmphasis, superSubScript, highlightSyntax, inlineDiff }
    this._outlineReader ??= new BufferedOutlineReader()
    let percent = Math.floor(100 * status.scannedPages / status.pageCount)
    void this._outlineReader.scan(first.count, startPage, this._outlineDirtyThrough, status.projection, options, signal,
      async index => {
        const pages = await this._readScanPages(file.id, index, first, memory, snapshot)
        return pages.map(({ text, index }) => ({ text, edit: patches.get(index) }))
      },
      ({ start, items: batch, scannedPages, projection, change: diff, replacesProjection }) => {
        const rewound = start !== items.length
        const updating = this._outline?.updating
        const change = diff && status.projection !== undefined ? { ...diff, previousProjection: status.projection } : undefined
        if (replacesProjection && change) {
          items = change.previousEnd === start && !batch.length
            ? status.items : status.items.slice(0, start).concat(batch, status.items.slice(change.previousEnd))
        } else {
          if (rewound || (updating && batch.length && items === status.items)) items = items.slice(0, start)
          for (const heading of batch) items.push(heading)
        }

        // Publish once the new scan covers the displayed range, including any document-wide anchors.
        if (updating && scannedPages < publishFrom) return
        this._outline = { ...status, items, liveTitles: undefined, scannedPages, pageCount: first.count, updating: undefined, projection, change }
        this._outlinePatches = patches
        this._outlineDirtyPage = undefined
        this._outlineDirtyThrough = undefined
        const nextPercent = Math.floor(100 * scannedPages / first.count)
        if (updating || rewound || batch.length || nextPercent !== percent) {
          percent = nextPercent
          this.port.outline(this._outline, this._outline.fileId)
          this.updateOutlineHighlight()
        }
        if (scannedPages === first.count) this._revealPendingAnchor()
      }, this.port.isActivePane).catch(error => {
      if (signal.aborted || !this._outline) return
      console.error('Could not load the document outline', error)
      this._outline = { ...this._outline, updating: undefined, failed: true }
      this.port.outline(this._outline, this._outline.fileId)
      this._revealPendingAnchor()
    }).finally(() => {
      if (this._outlineScan === controller) this._outlineScan = undefined
    })
  }

  updateOutlineHighlight(viewportY?: number, measurements?: BlockMeasurements): void {
    if (this._pendingVisual?.epoch === this._epoch || this._pendingReveal === this._epoch) return
    const outline = this._outline
    if (!outline || this.viewportComplete) return
    const container = this.port.editor()?.domNode
    const position = this._source ? this._sourceAnchor : container && this._visibleAnchor(container, viewportY, measurements)
    if (!position || position.page >= Math.min(outline.scannedPages, this._outlineDirtyPage ?? Infinity)) return
    const index = this._headingIndex(outline.items, position)
    this.port.activeHeading(outline.items[index]?.slug ?? null, outline.fileId)
  }

  private _headingIndex(items: BufferedOutlineHeading[], position: BufferedTextPosition): number {
    let low = 0
    let high = items.length
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      const candidate = items[middle].position
      if (candidate.page < position.page || candidate.page === position.page && candidate.offset <= position.offset)
        low = middle + 1
      else high = middle
    }
    return low - 1
  }

  indexedAnchorFor(element: Element): string | undefined {
    const items = this._outline?.items
    const position = this._positions.find(candidate => candidate.element === element)
    if (!items || !position || (this._outlineDirtyThrough === Infinity && position.page >= (this._outlineDirtyPage ?? Infinity))) return
    const heading = items[this._headingIndex(items, position)]
    if (heading?.position.page === position.page && heading.position.offset === position.offset)
      return heading.anchor
  }

  revealOutlineAnchor(anchor: string): void {
    const outline = this._outline
    this._outlineAnchor = anchor
    if (outline && (outline.failed || (!outline.updating && outline.scannedPages === outline.pageCount)))
      this._revealPendingAnchor()
    else this._startOutline()
  }

  private _revealPendingAnchor(): void {
    const anchor = this._outlineAnchor
    if (!anchor) return
    this._outlineAnchor = undefined
    const heading = this._outline?.items.find(item => item.anchor === anchor)
    if (heading && heading.position.page < (this._outlineDirtyPage ?? Infinity))
      void this.revealOutlineHeading(heading.slug)
    else if (this._file) this.port.customAnchor(anchor, this._file.id)
  }

  // Muya can mount just a slice even when every source page is already in memory.
  completeMarkdown(): string | undefined {
    if (this.complete) return this._pages.map(page => page.normalized).join('')
  }

  revealDocumentLine(line: number): void {
    const text = this.completeMarkdown()
    if (text === undefined) return
    let offset = 0
    for (let i = 0; i < line; i++) {
      const end = text.indexOf('\n', offset)
      if (end < 0) return
      offset = end + 1
    }
    const target = this._sourcePosition(offset, TOC_HEADING_TOP_GAP)
    if (!target) return
    this.dismissRange()
    this.takeScrollControl()
    void this.goTo(target.page, 'anchor', false, 0, target)
  }

  async revealOutlineHeading(slug: string): Promise<void> {
    const outline = this._outline
    if (!outline) return
    const heading = outline.items.find(item => item.slug === slug)
    if (!heading) return
    const title = outline.liveTitles?.get(slug)
    if ((!title || this._outlineDirtyThrough === Infinity) && heading.position.page >= (this._outlineDirtyPage ?? Infinity)) {
      if (outline.updating) this.revealOutlineAnchor(heading.anchor)
      return
    }
    const patches = this._patches
    this.dismissRange()
    this.takeScrollControl()
    const target = { ...(title?.position ?? heading.position), inset: TOC_HEADING_TOP_GAP }
    const loaded = await this.goTo(target.page, 'anchor', false, 0, target, false, {
      isCurrent: () => this._patches === patches && this._outline?.fileId === outline.fileId
    })
    if (loaded) this.port.activeHeading(slug, outline.fileId)
  }

  beginOutlineMove(send: BeginOutlineMove): void {
    const outline = this._outline
    const file = this._file
    const editor = this.port.editor()
    if (!outline || outline.updating || outline.failed || outline.scannedPages !== outline.pageCount ||
      !file || file.readOnly || viewportEditingLocked(file) || !editor || this._loading) return
    editor.flush()
    if (outline !== this._outline) return
    const range = this._renderedRange
    const startOffset = range?.startOffset ?? 0
    const markdown = this._sourceSlice()
    const startsDocument = this._pages[0]?.disk.index === 0 && startOffset === 0
    const local = getMarkdownOutline(markdown, { ...editor.options, frontMatter: startsDocument && editor.options.frontMatter })
    const first = local.headings[0] && this._sourcePosition(startOffset + local.headings[0].offset, 0)
    if (!first) return
    const firstHeading = this._headingIndex(outline.items, first)
    if (firstHeading < 0 || local.headings.some((heading, index) => {
      const position = this._sourcePosition(startOffset + heading.offset, 0)
      const item = outline.items[firstHeading + index]
      return !position || item?.position.page !== position.page || item.position.offset !== position.offset
    })) return
    const epoch = this._epoch
    const patches = this._patches
    const endsDocument = this._pages.at(-1)?.disk.index === outline.pageCount - 1 &&
      (!range || range.endOffset === this._sourceLength())
    send({
      outline: local, firstHeading,
      accepts: ([from, , to]) => (to < local.length || endsDocument) &&
        !/<!--\s*\/?(?:tabs|fold)\b/i.test(markdown.slice(from, to)),
      apply: ([from, pivot, to]) => {
        editor.flush()
        if (this._file !== file || this._patches !== patches || this._epoch !== epoch || file.readOnly) return
        const start = this._sourcePosition(startOffset + from, 0)
        const end = this._sourcePosition(startOffset + to, 0)
        if (!start || !end) return
        const raw = this._pages.map(page => page.text).join('')
        const edit = sectionEdit(raw, [
          rawMarkdownOffset(raw, startOffset + from),
          rawMarkdownOffset(raw, startOffset + pivot),
          rawMarkdownOffset(raw, startOffset + to)
        ])
        void this._editDocument({ kind: 'range', range: { start, end }, replacement: edit.text })
      }
    })
  }

  private _searchSelection(): BufferedTextRange | undefined {
    if (!this._source && this._scrolledCaretEvicted) return
    const cursor = this._source ? undefined : this.port.editor()?.getCursorOffset()
    const selection = this._source ? this._sourceSelection : this._renderedSelection(cursor)
    if (!selection) return
    const { anchor, focus } = selection
    return anchor.page < focus.page || anchor.page === focus.page && anchor.offset <= focus.offset
      ? { start: anchor, end: focus } : { start: focus, end: anchor }
  }

  private async _loadWindow(file: IFileState, index: number): Promise<LargeFilePage[]> {
    const count = this._pages[0]?.disk.count
    if (count) {
      const center = Math.min(index, count - 1)
      const first = Math.max(0, center - 1)
      const last = Math.min(count - 1, center + 1)
      const pages: LargeFilePage[] = []
      for (let page = first; page <= last; page++) {
        const cached = this._cache.get(page)
        if (cached) pages.push(cached)
      }
      if (pages.length === last - first + 1) return pages
    }
    return this._memory ? this._memory.window(index) : ipc().invoke('mt::large-file::window', file.id, index, this._snapshot)
  }

  private _cancelContext(): void {
    const request = this._contextRequest
    if (!request) return
    this._contextRequest = undefined
    if (request.memory) request.memory.abort()
    else void ipc().invoke('mt::large-file::cancel-context', request.file.id, request.id).catch(() => {})
  }

  private async _markdownContext(
    file: IFileState, first: number, last: number, labels: string[],
    references: BufferedReferenceLookup = 'available', draft = file.largeFileEdits ?? ''
  ) {
    this._cancelContext()
    const memory = this._memory ? new AbortController() : undefined
    const request = { id: ++this._contextNumber, file, first, last, references: references === 'complete', memory }
    this._contextRequest = request
    try {
      if (this._memory) return await this._memory.context(first, last, labels, this._patches, memory?.signal, references)
      return await ipc().invoke('mt::large-file::context', file.id, draft, first, last, labels, request.id, false, references)
    } catch (error) {
      if (memory?.signal.aborted) return null
      throw error
    } finally {
      if (this._contextRequest === request) this._contextRequest = undefined
    }
  }

  private _scheduleViewportReferences(delay = 50): void {
    clearTimeout(this._referenceTimer)
    const pending = this._pendingViewportReferences
    if (!pending || this._loading || this._composition) return
    if (this._contextRequest?.references) this._cancelContext()
    const timer = setTimeout(async() => {
      // The main process accepts only one context scan per file. Let a slow adjacent read finish first.
      const warm = this._warmScroll
      if (warm && !warm.ready) await warm.promise
      const { file, first, last, labels } = pending
      if (timer !== this._referenceTimer || pending !== this._pendingViewportReferences || this._loading || this._composition) return
      const { largeFileVersion: version, largeFileEdits: draft } = file
      const patches = this._patches
      const epoch = this._epoch
      const wanted = () => timer === this._referenceTimer && pending === this._pendingViewportReferences && epoch === this._epoch &&
        this._file === file && version === file.largeFileVersion && draft === file.largeFileEdits && patches === this._patches
      try {
        const context = await this._markdownContext(file, first, last, labels, 'complete')
        if (!context || !wanted() || this._composition) return
        this.port.editor()?.flush()
        if (!wanted()) return
        this._pendingViewportReferences = undefined
        if (pending.parsed === this._preparedTab(file, this._center)?.parsed) {
          pending.parsed.external = context
          pending.parsed.pendingLabels = undefined
          pending.parsed.paragraphSpans?.clear()
        }
        pending.apply(context)
      } catch (error) {
        if (wanted()) console.error('Could not resolve references for the Markdown viewport', error)
      }
    }, delay)
    this._referenceTimer = timer
  }

  private _visibleAnchor(container: HTMLElement, top = container.getBoundingClientRect().top, measurements?: BlockMeasurements): Position | undefined {
    return firstBlockBelow(this._positions.length, top, index => this._livePosition(container, this._positions[index]), measurements)
  }

  private _edgePosition(container: HTMLElement, end: boolean, measurements?: BlockMeasurements): Position | undefined {
    for (let i = 0; i < this._positions.length; i++) {
      const index = end ? this._positions.length - 1 - i : i
      const position = this._livePosition(container, this._positions[index])
      if (!position) continue
      const rects = measurements?.rects(position.element) ?? position.element.getClientRects()
      if (rects.length) return position
    }
  }

  private _sourceLocations(pages: Page[], offsets: Parsed['offsets']): SourcePosition[] {
    const positions: SourcePosition[] = []
    const starts: number[] = []
    let length = 0
    for (const page of pages) {
      starts.push(length)
      length += page.normalized.length
    }
    let pageIndex = 0
    offsets.forEach((offset, index) => {
      if (offset === null) return
      while (pageIndex + 1 < starts.length && offset >= starts[pageIndex + 1]) pageIndex++
      positions.push({ index, page: pages[pageIndex].disk.index, offset: offset - starts[pageIndex] })
    })
    return positions
  }

  private _locate(container: HTMLElement, positions: SourcePosition[]): Position[] {
    const root = container.querySelector(':scope > .mu-container')
    if (!root) return []
    const blocks = viewportBlocks(root)
    return positions.flatMap(position => {
      const element = blocks[position.index]
      return element instanceof HTMLElement ? [{ ...position, element }] : []
    })
  }

  private _refreshEditedPositions(container: HTMLElement): void {
    const offsets = this._editedOffsets
    const range = this._renderedRange
    if (!offsets || !range || this._source) return
    // Defer the source projection and DOM lookup until scrolling, outside the typing path.
    const source = this._sourceSlice()
    const map = viewportTextOffsets(source, this._renderedMarkdown(), this._syntheticTable, this._syntheticList, this._syntheticFence)
    const starts = offsets.map(offset => range.startOffset + (map.sourceOffset(offset) ?? 0))
    const positions = this._locate(container, this._sourceLocations(this._pages, starts))
    for (const position of positions) {
      const table = renderedTable(position.element)
      if (!table) continue
      const start = starts[position.index] - range.startOffset
      const end = (starts[position.index + 1] ?? range.endOffset) - range.startOffset
      const rows = tableRowOffsets(source, start, end, table.rows.length, position.index === 0 && this._syntheticTable)
      position.tableOffsets = rows?.map(offset => range.startOffset + offset)
    }
    this._positions = positions
    this._tableOffsetPages = positions.some(position => position.tableOffsets) ? this._pages : undefined
    this._editedOffsets = undefined
  }

  private _livePosition(container: HTMLElement, position: Position): Position | undefined {
    // Block conversion can replace an element before the viewport refreshes its positions.
    return position.element.isConnected ? position : this._locate(container, [position])[0]
  }

  private _overlap(
    positions: SourcePosition[], range: MarkdownViewportRange, previousRange: MarkdownViewportRange | undefined, previousPages: Page[]
  ): IViewportOverlap | undefined {
    if (!this._positionsReusable) return
    if (previousRange && previousPages === this._pages && this._mountedRoot &&
        !hasClippedBlock(previousRange) && !hasClippedBlock(range)) {
      const start = Math.max(previousRange.first, range.first)
      const count = Math.min(previousRange.end, range.end) - start
      if (count > 0) return {
        previous: start - previousRange.first, next: start - range.first,
        unchanged: { root: this._mountedRoot, count }
      }
    }
    if (previousRange) {
      const child = this._childOverlap(positions, range, previousRange, previousPages)
      if (child) return child
    }
    return sharedBlock(this._positions, positions)
  }

  private _childOverlap(
    positions: SourcePosition[], range: MarkdownViewportRange, previousRange: MarkdownViewportRange, previousPages: Page[]
  ): IViewportOverlap | undefined {
    const list = range.list
    const oldList = previousRange.list
    const before = previousRange.table ?? oldList
    const after = range.table ?? list
    if (!before || !after || !!range.table !== !!previousRange.table || oldList?.nested || list?.nested) return
    const container = { previous: before.index - previousRange.first, next: after.index - range.first }
    const unit = range.table ? 'row' : 'item'
    if (previousPages === this._pages) {
      if (before.index !== after.index) return
      const delta = ('firstRow' in after ? after.firstRow : after.firstItem) -
        ('firstRow' in before ? before.firstRow : before.firstItem)
      return { unit, container, previous: Math.max(0, delta), next: Math.max(0, -delta) }
    }
    // Local row numbers restart in the adjacent parse. The header and end sentinel are not body rows.
    const oldOffsets = oldList?.itemOffsets ?? this._positions.find(p => p.index === container.previous)?.tableOffsets?.slice(1)
    const offsets = list?.itemOffsets ?? positions.find(p => p.index === container.next)?.tableOffsets?.slice(1)
    if (!oldOffsets || !offsets) return
    const match = sharedBlock(
      this._sourceLocations(previousPages, oldOffsets.slice(0, -1)),
      this._sourceLocations(this._pages, offsets.slice(0, -1))
    )
    if (match) return { ...match, unit, container }
  }

  private _measureStitch(
    container: HTMLElement, direction: number, previous: PreparedWindow, range: MarkdownViewportRange, next: PreparedWindow
  ): Pick<ScrollEdge, 'remaining' | 'retain'> | undefined {
    if (!this._positionsReusable || hasClippedBlock(range)) return
    const buffer = measureScrollBuffer(this._positions, range.end - range.first,
      container.getBoundingClientRect().top, container.clientHeight, direction)
    if (!buffer) return
    const boundary = range.first + buffer.boundary
    if (previous === next) return { remaining: buffer.remaining, retain: boundary }
    const old = previous.parsed.prepared
    const current = next.parsed.prepared
    if (!old || !current) return
    const offset = boundary === old.state.length ? previous.markdown.length : old.offsets[boundary]
    if (offset == null) return
    const point = this._sourcePosition(offset, 0, previous.pages)
    if (!point || point.page < next.diskPages[0].index || point.page > next.diskPages[next.diskPages.length - 1].index) return
    const mapped = this._sourceOffset(point, next.pages)
    const retain = mapped === next.markdown.length ? current.state.length : current.offsets.indexOf(mapped)
    if (retain >= 0) return { remaining: buffer.remaining, retain }
  }

  private _sourceOverlap(
    previous: PreparedWindow, previousRange: MarkdownViewportRange, next: PreparedWindow, range: MarkdownViewportRange
  ): IViewportOverlap | undefined {
    if (previous.pages === next.pages) {
      const shared = Math.max(previousRange.first, range.first)
      if (shared < Math.min(previousRange.end, range.end))
        return { previous: shared - previousRange.first, next: shared - range.first }
      return
    }
    const before = previous.parsed.prepared
    const after = next.parsed.prepared
    if (!before || !after || hasClippedBlock(previousRange) || hasClippedBlock(range)) return
    return sharedBlock(
      this._sourceLocations(previous.pages, before.offsets.slice(previousRange.first, previousRange.end)),
      this._sourceLocations(next.pages, after.offsets.slice(range.first, range.end))
    )
  }

  private _refreshTableOffsets(): void {
    const previous = this._tableOffsetPages
    if (!previous || previous === this._pages) return
    this._tableOffsetPages = this._pages
    const markdown = this._pages.map(page => page.normalized).join('')
    const projection = textChanges(markdown, previous.map(page => page.normalized).join(''))
    for (const position of this._positions) {
      const offsets = position.tableOffsets
      if (!offsets) continue
      const table = renderedTable(position.element)
      if (!table?.isConnected) {
        position.tableOffsets = undefined
        continue
      }
      const start = mapCanonicalOffset(projection, offsets[0], true)
      const end = mapCanonicalOffset(projection, offsets[offsets.length - 1], false)
      position.tableOffsets = tableRowOffsets(markdown, start, end, table.rows.length, offsets[0] === offsets[1])
    }
  }

  captureScrollPosition(): void {
    const file = this._file
    const last = this._pages.at(-1)
    if (!file || !last || this._loading || !this.port.rememberScrollPosition()) return
    if (this._pendingVisual?.epoch === this._epoch) {
      const { anchor, atEnd } = this._pendingVisual.view
      file.scrollPosition = { ...anchor, atEnd }
      return
    }
    const container = this._source ? this.port.sourceScroller() : this.port.editor()?.domNode
    if (!container?.clientHeight) return
    if (this._atEnd && (!this.viewportComplete || this._scrollbarDriven || this._endLayout)) {
      file.scrollPosition = { page: last.disk.index, offset: last.normalized.length, inset: 0, atEnd: true }
    } else if (container.scrollTop === 0 && this._pages[0].disk.index === 0 && !this._renderedRange?.startOffset) {
      file.scrollPosition = { page: 0, offset: 0, inset: 0, atEnd: false }
    } else {
      const anchor = this._captureAnchor()
      if (anchor) file.scrollPosition = { ...anchor, atEnd: false }
    }
  }

  private _positionedRows(position: Position) {
    if (position.tableOffsets) return positionedTable(position)
    const range = this._renderedRange
    const list = range?.list
    if (!this._positionsReusable || !range || !list || list.nested || position.index !== list.index - range.first) return
    const rows = position.element.children
    if (rows.length + 1 === list.itemOffsets.length) return { rows, offsets: list.itemOffsets }
  }

  private _blockEnd(position: Position): number | undefined {
    const next = this._positions[position.index + 1]
    if (next?.index === position.index + 1) return this._sourceOffset(next)
    const range = this._renderedRange
    if (range && position.index === range.end - range.first - 1) return range.endOffset
  }

  private _captureAnchor(trackY?: number, measurements?: BlockMeasurements): ScrollAnchor | undefined {
    if (this._source) return this._sourceAnchor
    const container = this.port.editor()?.domNode
    if (!container) return
    const top = trackY ?? container.getBoundingClientRect().top
    this._refreshEditedPositions(container)
    const visible = this._visibleAnchor(container, top, measurements)
    if (!visible) return
    const figure = measurements?.bounds(visible.element) ?? visible.element.getBoundingClientRect()
    if (visible.tableOffsets) this._refreshTableOffsets()
    const positioned = this._positionedRows(visible)
    if (positioned) {
      const { rows, offsets } = positioned
      const index = findRow(rows.length, row => rows[row].getBoundingClientRect().top > top)
      const bounds = rowBounds(rows, figure, index)
      const span = offsets[index + 1] - offsets[index]
      if (bounds.height > 0) {
        // A repeated header shares the source position of the first body row.
        if (!span) return this._sourcePosition(offsets[index], bounds.top + bounds.height - top)
        const local = Math.floor(Math.max(0, top - bounds.top) / bounds.height * span)
        const inset = bounds.top + local / span * bounds.height - top
        return this._sourcePosition(offsets[index] + local, inset)
      }
    }
    const range = this._renderedRange
    const segment = range?.code ?? range?.table ?? range?.paragraph ?? range?.list
    if (range && segment && visible.index === segment.index - range.first) {
      const body = this._clippedBody(visible.element, range)
      if (body && body.height > 0 && top >= body.top && top < body.bottom) {
        const offset = segment.startOffset + Math.floor((top - body.top) / body.height * (segment.endOffset - segment.startOffset))
        return this._sourcePosition(offset, 0)
      }
    }
    // The thumb can move inside a block while layout restoration still needs its exact start and pixel inset.
    const anchor: ScrollAnchor = { page: visible.page, offset: visible.offset, inset: figure.top - top }
    if (trackY !== undefined && this._positionsReusable && !positioned && top > figure.top && figure.height > 0) {
      const end = this._blockEnd(visible)
      const start = this._sourceOffset(visible)
      if (end !== undefined && end > start)
        anchor.track = this._sourcePosition(start + (top - figure.top) / figure.height * (end - start), 0)
    }
    return anchor
  }

  private _captureLiveAnchor(container: HTMLElement) {
    const top = container.getBoundingClientRect().top
    const block = this._visibleAnchor(container, top)
    if (!block) return
    const positioned = this._positionedRows(block)
    let element: Element = block.element
    if (positioned) {
      const { rows, offsets } = positioned
      const index = findRow(rows.length, row => rows[row].getBoundingClientRect().top > top)
      // The repeated header belongs to the slice. Its first body row belongs to the document.
      element = rows[index === 0 && offsets[0] === offsets[1] && rows.length > 1 ? 1 : index]
    }
    return { element, top: element.getBoundingClientRect().top }
  }

  private _restoreLiveAnchor(container: HTMLElement, anchor: { element: Element; top: number }): void {
    const delta = anchor.element.getBoundingClientRect().top - anchor.top
    container.scrollTop += delta - this._tableOverflow(container)
    this._restoredScroll = this._lastScrollTop = container.scrollTop
  }

  onPreviewScrollAdjustment(previous: number, current: number): void {
    if (!this._file || this._source || this._loading || this._scrollbarDriven ||
        previous !== this._lastScrollTop || previous === current) return
    this._restoredScroll = this._lastScrollTop = current
  }

  private _sourceOffset(anchor: BufferedTextPosition, pages = this._pages): number {
    let offset = 0
    for (const page of pages) {
      if (page.disk.index === anchor.page) return offset + Math.min(anchor.offset, page.normalized.length)
      if (page.disk.index > anchor.page) return offset
      offset += page.normalized.length
    }
    return offset
  }

  private _sourcePosition(offset: number, inset: number, pages = this._pages): Anchor | undefined {
    for (const page of pages) {
      if (offset < page.normalized.length || page === pages.at(-1)) return { page: page.disk.index, offset, inset }
      offset -= page.normalized.length
    }
  }

  private _progressAt(anchor: ScrollAnchor): number | undefined {
    const point = anchor.track ?? anchor
    const length = this._scrollLength()
    if (length) return this._sourceOffset(point) / length
    const page = this._pages.find(part => part.disk.index === point.page)
    if (page) return (page.disk.index + Math.min(point.offset / Math.max(page.normalized.length, 1), 1)) / page.disk.count
  }

  // A compact fence can occupy much of the remaining source. Map the final screen of travel
  // to the rest of the track, using the same endpoint for wheel and drag.
  private _endTrack(view: DOMRect, lastBlock?: DOMRect) {
    const last = this._pages.at(-1)?.disk
    if (!last || last.index !== last.count - 1 || this._renderedRange?.endOffset !== this._sourceLength()) return
    const bottom = lastBlock?.bottom ?? this._positions.at(-1)?.element.getBoundingClientRect().bottom
    if (bottom === undefined) return
    const first = this._positions[0]?.element
    if (!first || view.height <= 0) return
    const travel = Math.min(view.height, bottom - first.getBoundingClientRect().top - view.height)
    if (travel <= 0) return
    const top = bottom - view.height - travel
    const anchor = this._captureAnchor(top)
    const start = anchor && this._progressAt(anchor)
    if (start !== undefined && start < 1) return { start, travel, remaining: bottom - view.bottom }
  }

  private _progress(anchor: ScrollAnchor): void {
    const file = this._file
    if (!file || this._scrollbarDriven) return
    const progress = this._progressAt(anchor)
    if (progress !== undefined) this.port.progress(file, progress)
  }

  private async _prepareWindow(
    diskPages: LargeFilePage[], patches: ReadonlyMap<number, MarkdownEdit>, editor: Muya,
    parser: MarkdownParserWorker, wanted: () => boolean,
    { readContext, readPages, styled, speculative, onMediaRefusal }: {
      onMediaRefusal?: () => void
      speculative?: () => boolean
      readContext: (first: number, last: number, ...args: Parameters<ReadContext>) => ReturnType<ReadContext>
      readPages: (first: number, count: number) => LargeFilePage[] | Promise<LargeFilePage[]>
      styled: boolean
    }
  ): Promise<PreparedWindow | null> {
    let first = diskPages[0].index
    let last = diskPages[diskPages.length - 1].index
    const count = diskPages[0].count
    const optionsForWindow = () => getMarkdownToStateOptions({
      ...editor.options,
      frontMatter: first === 0,
      preserveLeadingEmptyParagraphs: first === 0,
      preserveTrailingEmptyParagraphs: last === count - 1
    })
    const prepareText = () => {
      const pages = diskPages.map(page => {
        const edit = patches.get(page.index)
        return visiblePage(page, edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
      })
      return { pages, markdown: pages.map(page => page.normalized).join('') }
    }
    const contextRequest = styled && diskPages.length < count ? readContext(first, last, []) : undefined
    // Page zero cannot continue a preceding block. Start the worker during the context read,
    // but only consume its reply for the same source boundaries and parser settings.
    const head = contextRequest && first === 0 && diskPages.at(-1)?.text.endsWith('\n') ? prepareText() : undefined
    const initialOptions = head && optionsForWindow()
    const parsing = head && initialOptions && head.markdown.length >= LARGE_TAB_MARKDOWN_CHARS
      ? parser.parse(head.markdown, initialOptions, 'preview').catch(() => null) : undefined
    let context = contextRequest ? await contextRequest : undefined
    if (context === null || !wanted()) return null
    if (context?.mediaPages) {
      const { first: mediaFirst, last: mediaLast } = context.mediaPages
      // An inline attachment can span the rest of the file. Only a real selection may expand that window.
      if (speculative?.() && (mediaFirst < first || mediaLast > last)) {
        onMediaRefusal?.()
        return null
      }
      const before: LargeFilePage[] = []
      const after: LargeFilePage[] = []
      for (let index = mediaFirst; index < first; index += LARGE_FILE_SCAN_PAGES) {
        before.push(...await readPages(index, Math.min(first - index, LARGE_FILE_SCAN_PAGES)))
        if (!wanted()) return null
      }
      for (let index = last + 1; index <= mediaLast; index += LARGE_FILE_SCAN_PAGES) {
        after.push(...await readPages(index, Math.min(mediaLast - index + 1, LARGE_FILE_SCAN_PAGES)))
        if (!wanted()) return null
      }
      diskPages = [...before, ...diskPages, ...after]
      first = mediaFirst
      last = mediaLast
      context = diskPages.length < count ? await readContext(first, last, []) : undefined
      if (context === null || !wanted()) return null
    }
    const text = head && head.pages.length === diskPages.length ? head : prepareText()
    const { pages, markdown } = text
    const options = optionsForWindow()
    const pending = text === head && parsing && JSON.stringify(initialOptions) === JSON.stringify(options) ? parsing : undefined
    const definitions: ReadContext | undefined = diskPages.length < count
      ? (labels, references) => readContext(first, last, labels, references) : undefined
    const parsed = styled ? await this._parseWindow(markdown, options, parser, wanted, context, definitions, speculative, pending) : {}
    return parsed && wanted() ? { diskPages, pages, markdown, parsed } : null
  }

  private async _parseWindow(
    markdown: string, options: ReturnType<typeof getMarkdownToStateOptions>,
    parser: MarkdownParserWorker, wanted: () => boolean, context?: BufferedMarkdownContext, readContext?: ReadContext,
    speculative?: () => boolean, pending?: ReturnType<MarkdownParserWorker['parse']>
  ): Promise<ParsedWindow | null> {
    const prefix = (context?.openingFence ? context.openingFence + '\n' : '') || context?.openingTable ||
      (context?.openingList ? context.openingList + '\n' : '')
    const input = prefix + markdown
    if (!wanted()) return null
    const background = parser !== this._parser && input.length > IMMEDIATE_MEMORY_CHARS
    const parsed = pending && !prefix ? await pending
      : background || input.length >= LARGE_TAB_MARKDOWN_CHARS ? await parser.parse(input, options, 'preview') : null
    if (!wanted() || (background && !parsed?.offsets && speculative?.())) return null
    const result = parsed?.offsets ? { state: parsed.state, offsets: parsed.offsets } : parseMarkdownWithSourceOffsets(input, options)
    const state = result.state.slice()
    const offsets = sourceOffsetsWithoutPrefix(result.offsets, prefix)
    let orderedList: ParsedWindow['orderedList']
    if (context?.orderedListStart !== undefined) {
      const marker = context.orderedListOffset ?? 0
      let index = 0
      for (let i = 0; i < offsets.length; i++) {
        const offset = offsets[i]
        if (offset === null) continue
        if (offset > marker) break
        index = i
      }
      const list = state[index]
      const quoteDepth = context.orderedListQuoteDepth
      if (getOrderedListStart(list, quoteDepth) !== undefined) {
        state[index] = withOrderedListStart(list, context.orderedListStart, quoteDepth)
        orderedList = { index, quoteDepth }
      }
    }
    const prepared = { state, offsets }
    const labels = readContext ? getViewportReferenceLabels(prepared.state) : []
    const external = readContext && labels.length ? await readContext(labels, 'available') : undefined
    if (external === null || !wanted()) return null
    const definitions = input.includes(']:')
      ? state.flatMap((root, index) => getReferenceDefinitionParagraphs(root).map(block => ({ index, block })))
      : undefined
    return {
      context, prepared, options, external, orderedList, folds: viewportFolds(state, offsets, markdown, options), definitions,
      pendingLabels: external?.referencesPending ? labels : undefined
    }
  }

  async goTo(
    index: number, placement: Placement = 'top', focus = false, fraction = 0, previous?: Anchor, fromScrollbar = false,
    { selection, preventSelectionScroll, historyCaret, archive, trackScroll, preserveSavedView, installVersion, scrollEdge, wheelHandoff, isCurrent }: WindowLoadOptions = {}
  ): Promise<boolean> {
    const file = this._file
    const editor = this.port.editor()
    if (!file || !editor || missingSource(file) || (file.bufferedViewportStatus && !installVersion)) return false
    this._cancelContext()
    this._stopFollowingEnd()
    const epoch = ++this._epoch
    this._loading = true
    this._scrollLoadEpoch = trackScroll ? epoch : undefined
    this._caretScrollEpoch = trackScroll || scrollEdge || wheelHandoff || (fromScrollbar && !focus) ? epoch : undefined
    this._wheelHandoff = wheelHandoff
    const container = editor.domNode
    const outgoingCenter = this._center
    const startedAt = performance.now()
    let mounted = false
    const outgoingPatches = this._patches
    const outgoingSnapshot = this._snapshot
    const version = file.largeFileVersion
    const prediction = this._hoverViewport?.id === file.id ? this._hoverViewport : undefined
    if (prediction) {
      this._hoverViewport = undefined
      prediction.stop()
    }
    try {
      const rebase = this._historyRebases.get(file.id)
      if (rebase) await rebase.promise
      if (epoch !== this._epoch) return false
      const pending = (trackScroll || scrollEdge) && this._matchingTab(file, index, this._warmScroll)
      if (pending && !pending.ready) await pending.promise
      if (epoch !== this._epoch) return false
      editor.flush()
      const warmedScroll = this._matchingTab(file, index, this._warmScroll)?.ready
      // Many DOM slices fit in one disk window. Advancing a slice must not cancel the next window's read.
      if ((!trackScroll && !scrollEdge) || index !== this._center || warmedScroll) this._cancelWarmScroll()
      const current = fromScrollbar && this.complete ? this._preparedTab(file, this._center) : undefined
      const warm = archive ? undefined : warmedScroll ??
        (current?.pages === this._pages ? current : this._preparedTab(file, index))
      this._idleWindows.delete(file.id)
      this._idleMisses.delete(file.id)
      if (this._idleNeighbor?.fileId === file.id) this._idleNeighbor = undefined
      if (warm && this._warmTab?.ready === warm) {
        const hover = this._warmTab.hover
        if (hover?.paneId) markHoverAdoption(hover.paneId, file.id, 'parsed')
        this._warmTab = undefined
      }
      if (this._warmTab?.fileId === file.id) this._cancelWarmTab()
      let diskPages = archive ? await ipc().invoke('mt::large-file::window', file.id, Math.max(index, 0), archive.snapshot)
        : warm?.diskPages ?? await this._loadWindow(file, Math.max(index, 0))
      if (epoch !== this._epoch) return false
      if (fromScrollbar && !this._windowSeek(diskPages)) return false
      if (!warm) editor.flush()
      const edits = this._memory ? this._patches : file.largeFileEdits
      const patches = archive?.patches ?? this._patches
      const styled = !this._source || this.port.splitMode()
      const wanted = () => epoch === this._epoch && (!isCurrent || isCurrent()) &&
        (!fromScrollbar || !!this._windowSeek(diskPages))
      const memory = this._memory
      const snapshot = archive ? archive.snapshot : this._snapshot
      // The pane restores its outline before Vue passes the new document to the editor.
      if (!wanted()) return false
      const reading = trackScroll && scrollEdge && !this._source && !archive && warm?.pages !== this._pages
        ? this._captureAnchor() : undefined
      const extended = reading && scrollEdge && snapshot === outgoingSnapshot && version === file.largeFileVersion
        ? includeReadingPage(diskPages, this._pages.map(page => page.disk), reading.page, scrollEdge.direction) : diskPages
      const window = (extended === diskPages ? warm : undefined) ?? await this._prepareWindow(extended, patches, editor, this._parser, wanted, {
        readContext: (first, last, labels, references) => this._markdownContext(file, first, last, labels, references, archive?.draft),
        readPages: (first, count) => memory ? memory.pages(first, count) : ipc().invoke('mt::large-file::pages', file.id, first, count, snapshot),
        styled
      })
      if (!window || !wanted()) return false
      diskPages = window.diskPages
      if (!memory && version && diskPages.some(page => page.version !== version)) return false
      const { pages, markdown, parsed } = window
      window.key ??= {}
      const first = diskPages[0].index
      const last = diskPages[diskPages.length - 1].index
      const { context, prepared, external, pendingLabels } = parsed
      const fencePrefix = context?.openingFence ? context.openingFence + '\n' : ''
      const tablePrefix = context?.openingTable ?? ''
      const listPrefix = context?.openingList ? context.openingList + '\n' : ''
      const prefix = fencePrefix || tablePrefix || listPrefix
      editor.flush()
      if (scrollEdge || wheelHandoff) {
        if (this._composition || file.largeFileSaving || version !== file.largeFileVersion || !wanted()) return false
        if (!this._source && this._selectionBlocksScrolling(container)) return false
      }
      if (archive && (outgoingPatches !== this._patches || version !== file.largeFileVersion || file.largeFileSaving || file.readOnly))
        return false
      if (edits !== (this._memory ? this._patches : file.largeFileEdits)) {
        if (fromScrollbar && this._seekTarget) this._seekTarget = { ...this._seekTarget }
        if (trackScroll && !archive) {
          const anchor = this._captureAnchor() ?? previous
          const range = this._renderedRange
          const offset = range && scrollEdge && this._sourcePosition(scrollEdge.direction > 0 ? range.endOffset : range.startOffset, 0)
          return this.goTo(index, placement, focus, fraction, anchor, fromScrollbar, {
            trackScroll, scrollEdge: offset && scrollEdge && { ...scrollEdge, position: offset },
            wheelHandoff: this._wheelHandoff, isCurrent
          })
        }
        return false
      }
      const seek = fromScrollbar ? this._windowSeek(diskPages) : undefined
      if (fromScrollbar && !seek) return false
      if (seek) {
        index = seek.page
        fraction = seek.fraction
        placement = seek.atEnd ? 'bottom' : 'top'
      }
      const center = diskPages[Math.max(0, Math.min(index, last) - first)]
      const measurement = trackScroll ? this._scrollAnchor(container, wheelHandoff) : undefined
      let latest = measurement?.anchor
      if (latest && (latest.page < first || latest.page > last)) {
        if (!scrollEdge?.boundaryFallback)
          return this.goTo(latest.page, 'anchor', false, 0, latest, false, { trackScroll, scrollEdge, wheelHandoff: this._wheelHandoff })
        if (!this._atSliceLimit(container, scrollEdge.direction)) return false
        latest = undefined
      }
      const anchor = latest ?? previous ?? (placement === 'anchor' ? this._captureAnchor() : undefined)
      const editorFocused = container.contains(document.activeElement)
      const sameVersion = !archive && this._pages[0]?.disk.version === center.version
      const previousPages = this._pages
      const previousRange = this._renderedRange
      const previousContext = this._windowContext
      const liveAnchor = latest && !measurement?.shift && scrollEdge && !this._source && sameVersion && this._positionsReusable
        ? this._captureLiveAnchor(container) : undefined
      // Parsing a saved viewport would discard live empty paragraphs even when its Markdown is identical.
      const keepView = preserveSavedView && !this._source && previousRange && previousPages[0]?.disk.index === first &&
        previousPages.map(page => page.normalized).join('').slice(0, previousRange.endOffset) === markdown.slice(0, previousRange.endOffset)
      const hadEvictedCaret = this._scrolledCaretEvicted
      const scrolling = trackScroll || wheelHandoff || (seek && !seek.focus)
      const captured = scrolling && sameVersion && !focus && !selection && !historyCaret
        ? this._captureScrollSelection(file, editor) : undefined
      const oldText = !archive && !keepView && !selection && !focus && (placement === 'anchor' || installVersion) &&
        !this._source && editorFocused && !hadEvictedCaret && !captured && !this.hasBufferedSelection ? this._viewportTextMap() : undefined
      const cursor = oldText ? editor.getCursorOffset() : null
      if (archive) archive.commit()
      if (!keepView) this._pendingViewportReferences = undefined
      this._center = center.index
      this._atEnd = placement === 'bottom'
      this._pages = pages
      file.cardTrailer = pages.at(-1)?.disk.trailer
      const recent = this._recentTabs.get(file.id)
      this._recentTabs.delete(file.id)
      if (recent?.ready === window && center.index === recent.index) {
        this._recentTabs.set(file.id, recent)
      } else {
        this._recentTabs.set(file.id, {
          fileId: file.id, key: file.largeFileVersion ?? file.markdown, draft: file.largeFileEdits, index: center.index,
          memory: this._memory && !this._canReuseCachedWindow(file) ? { buffer: this._memory, patches: this._patches } : undefined,
          settings: this._warmSettings(file), ready: window
        })
      }
      this._trimRecentTabs()
      for (const key of this._cache.keys()) {
        if (key < first || key > last) this._cache.delete(key)
      }
      for (const page of diskPages) this._cache.set(page.index, page)
      const centerLength = this._pages.find(page => page.disk.index === center.index)?.normalized.length ?? 0
      let destination = anchor && anchor.page >= first && anchor.page <= last
        ? anchor : { page: center.index, offset: Math.floor(centerLength * fraction), inset: center.index > 0 && !seek ? 20 : 0 }
      container.toggleAttribute('data-large-file', true)
      this.port.remember(file, center.index)
      if (!fromScrollbar && !this._scrollbarDriven) {
        if (placement === 'bottom') this.port.progress(file, 1)
        else this._progress(destination)
      }
      if (keepView) {
        this._retainSavedView(file, container, previousPages, previousRange, markdown, diskPages[0].sizeBytes)
        return true
      }
      const sourceWheel = this._source && trackScroll && (!scrollEdge || this._pendingWheel?.direction === scrollEdge.direction)
        ? this._pendingWheel : undefined
      if (sourceWheel && this.port.splitMode(file) && sourceWheel.container !== this.port.sourceScroller()) {
        const { container: pane, direction } = sourceWheel
        const available = direction < 0 ? pane.scrollTop : pane.scrollHeight - pane.clientHeight - pane.scrollTop
        this._previousPreviewEdge = { pane, direction, available, time: performance.now() }
      }
      if (sourceWheel && !atScrollLimit(sourceWheel.container, sourceWheel.direction)) sourceWheel.pixels = 0
      const distance = sourceWheel?.distance ?? (wheelHandoff && this._wheelHandoff === wheelHandoff
        ? wheelHandoff.scrolled + Math.abs(wheelHandoff.pixels) : undefined)
      const edge: ScrollEdge | undefined = scrollEdge && scrollEdge.position.page >= first && scrollEdge.position.page <= last
        ? { offset: this._sourceOffset(scrollEdge.position), direction: scrollEdge.direction, distance } : undefined
      const outside = (range: MarkdownViewportRange, definitions = external) => outsideViewport(parsed, range, definitions)
      const paragraphSpans: ParagraphSpans = parsed.paragraphSpans ??= new Map()
      const rowOffsets: ViewportRowOffsets = parsed.rowOffsets ??= new Map()
      const fast = !this._source && !!edge && (edge.distance ?? 0) >= container.clientHeight * 0.6
      const rewind = fast && previousRange?.table && previousPages === pages && this._positionsReusable &&
        previousRange.first === previousRange.table.index && previousRange.end === previousRange.first + 1 &&
        wheelHandoff && this._wheelHandoff === wheelHandoff && wheelHandoff.pixels < 0
        ? this._tableRewind(previousRange, wheelHandoff.pixels) : undefined
      const limitRows = (range: MarkdownViewportRange, document: Parsed, offset: number, rows: number, columns: number, measuredChars = 0) =>
        limitListViewportItems(
          limitParagraphViewport(
            limitTableViewportRows(
              limitFencedViewportRows(range, document.state, document.offsets, markdown, offset, fencePrefix, rows, this._source ? undefined : editor.options,
                fast ? edge.direction : 0),
              document.state, document.offsets, markdown, offset, tablePrefix, rows, rowOffsets,
              this._source ? undefined : { endsDocument: last === diskPages[0].count - 1, fast, extraBefore: rewind?.rows }, edge?.direction
            ),
            document.state, document.offsets, markdown, offset, rows, columns, () => {
              const context = outside({ first: 0, end: document.state.length, startOffset: 0, endOffset: markdown.length })
              return {
                options: editor.options,
                labels: new ReferenceDefinitionIndex().collect([...context.before, ...document.state, ...context.after])
              }
            }, paragraphSpans, measuredChars
          ),
          document.state, document.offsets, markdown, offset,
          Math.max(8, Math.ceil(rows * (fast ? 1.8 : scrollEdge ? 1.25 : 0.65))), context?.openingList, rowOffsets, fast ? edge.direction : 0
        )
      if (this._source) {
        this._scrolledCaretEvicted = false
        this._syncOffscreenCaret()
        this._positionsReusable = false
        this._mountedRoot = undefined
        const previousRevision = this._sourceRevision
        this._sourceRevision = epoch
        this._sourceAnchor = placement === 'bottom' ? { page: last, offset: this._pages.at(-1)?.normalized.length ?? 0, inset: 0 } : destination
        const offset = this._sourceOffset(this._sourceAnchor)
        const height = container.closest('.document-body')?.clientHeight ?? 680
        const font = Math.max(12, Number(editor.options.fontSize) || 16)
        const saved = this._tabPositions.get(file.id)
        const scope = saved?.source && previous === saved.anchor && saved.source.first === first && saved.source.last === last &&
          this._matchesSourceScope(file, saved.source) ? saved.source : undefined
        // The source and preview have different line pitches. Allow extra space for the leading pane.
        const travel = Math.min(3.5, (distance ?? 0) / Math.max(1, height))
        const sourceHeight = Math.max(240, height * (edge ? Math.max(1.4, Math.min(3.5, travel * 1.2)) : 2.25))
        const range = scope ? scope.range : prepared ? limitRows(
          selectMarkdownViewport(prepared.state, prepared.offsets, markdown.length, offset, sourceHeight, font * 1.6, 60,
            { mode: 'source', scrollEdge: edge && { ...edge, distance: undefined } }),
          prepared, offset, Math.max(12, Math.ceil(height / (font * 1.4) * Math.max(2, travel * 2.25))), 60
        ) : undefined
        // A source save reissues the CodeMirror window even when its coordinates are unchanged.
        if (!preserveSavedView || previousPages[0]?.disk.index !== first ||
          previousRange?.startOffset !== range?.startOffset || previousRange?.endOffset !== range?.endOffset)
          this._viewportRevision = epoch
        this._renderedRange = range
        this._windowContext = context
        const continuation = parsed.orderedList
        const continuedIndex = range && continuation && continuation.index >= range.first && continuation.index < range.end
          ? continuation.index : undefined
        const numberedIndex = range?.list?.index ?? continuedIndex ?? range?.first
        const quoteDepth = numberedIndex === continuedIndex ? continuation?.quoteDepth : undefined
        const orderedStart = numberedIndex === undefined ? undefined : getOrderedListStart(prepared?.state[numberedIndex], quoteDepth)
        // Edits replace the page array, invalidating the previous parser's source coordinates.
        const overlap = trackScroll && sameVersion && range && previousRange && recent?.ready?.pages === previousPages
          ? this._sourceOverlap(recent.ready, previousRange, window, range) : undefined
        const sourceSynthetic = {
          opening: !!range?.code?.clippedStart || !!fencePrefix && range?.first === 0 &&
            (!prepared || hasFencedBoundary(prepared.state[0], 'first')),
          closing: !!range?.code?.clippedEnd || !!context?.endsInsideFence &&
            (!prepared || (range?.end === prepared.state.length && hasFencedBoundary(prepared.state.at(-1), 'last')))
        }
        const resolveCodeBlockText = (codeBlock: HTMLElement) =>
          this._resolveSourcePreviewCodeBlockText(codeBlock, epoch, sourceSynthetic)
        this._sourceSyntax = scope?.syntax
          ? { ...scope.syntax, resolveCodeBlockText }
          : range ? {
            overlap,
            overlapRevision: overlap && previousRevision,
            prefix: range.code?.clippedStart ? range.code.opening :
              range.table?.clippedStart ? range.table.prefix : range.list?.nested?.prefix || (range.first === 0 ? prefix : ''),
            ...outside(range),
            orderedList: numberedIndex !== undefined && orderedStart !== undefined
              ? { index: numberedIndex - range.first, start: orderedStart + (range.list?.nested ? 0 : range.list?.firstItem ?? 0), quoteDepth }
              : undefined,
            resolveCodeBlockText
          } : undefined
        const startOffset = range?.startOffset ?? 0
        const endOffset = range?.endOffset ?? markdown.length
        const sourceText = markdown.slice(startOffset, endOffset)
        const startsDocument = first === 0 && !startOffset
        const endsDocument = last === diskPages[0].count - 1 && endOffset === markdown.length
        const predicted = !scope && range && !hasClippedBlock(range) && prediction?.matches(window, range, offset, file)
          ? prediction.range : undefined
        const cacheKey = scope?.windowKey === window.key ? scope.syntax?.cacheKey ?? scope.range ?? window.key
          : predicted ?? {}
        if (this._sourceSyntax) {
          this._sourceSyntax.cacheKey = pendingLabels ? undefined : cacheKey
          if (range && !this._sourceSyntax.prefix && !this._sourceSyntax.orderedList && !prefix)
            this._sourceSyntax.preview = preparedPreview(parsed, range, epoch, sourceText, startsDocument, endsDocument)
        }
        if (captured) this._adoptScrollSelection(captured)
        let visibleSelection = this._scrollSelection ? this._sourceProjection() : this._visibleRange()
        let focusSource = focus
        // Only a matching tab window can reuse a caret independently of its scroll anchor.
        const sourceSelection = selection ?? scope?.selection
        if (sourceSelection && !visibleSelection) {
          const localOffset = (point: Anchor) => {
            if (point.page < first || point.page > last) return
            const offset = this._sourceOffset(point)
            if (offset >= startOffset && offset <= endOffset) return offset - startOffset
          }
          const start = localOffset(sourceSelection.anchor)
          const end = localOffset(sourceSelection.focus)
          if (start !== undefined && end !== undefined) {
            visibleSelection = { start, end }
            if (selection) focusSource = !installVersion || !!this.port.sourceScroller()?.contains(document.activeElement)
            // The source view does not report caret changes while installing the window.
            this.rememberSourceSelection(epoch, start, end)
          }
        }
        container.toggleAttribute('data-virtual-document', !this.viewportComplete)
        this.port.publish(file, this.complete ? markdown : undefined, !this.viewportComplete, diskPages[0].sizeBytes)
        let installed = false
        this.port.showSource({
          documentId: file.id, version, cacheKey: this._sourceSyntax?.cacheKey ?? window.key,
          revision: epoch, viewportRevision: this.viewportRevision, startsDocument, endsDocument,
          installed: installVersion ? () => { installed = true } : undefined,
          markdown: sourceText, offset: offset - startOffset,
          inset: destination.inset, end: placement === 'bottom', focus: focusSource, syntax: this._sourceSyntax, selection: visibleSelection,
          scrolling: trackScroll,
          finishScroll: sourceWheel && (pane => {
            if (this._sourceRevision !== epoch || this._pendingWheel !== sourceWheel || pane !== sourceWheel.container) return
            this._pendingWheel = undefined
            if (sourceWheel.pixels && this._epoch === epoch && !this._composition && !file.largeFileSaving)
              carryWheel(pane, sourceWheel.pixels, startedAt)
          })
        })
        if (installVersion) {
          // CodeMirror applies this prop in a post-flush watcher, after the parent publishes it.
          await nextTick()
          if (!installed || !wanted()) return false
        }
        const syntax = this._sourceSyntax
        if (pendingLabels && range && syntax) {
          this._pendingViewportReferences = { file, parsed, first, last, labels: pendingLabels, apply: definitions => {
            this._sourceSyntax = { ...syntax, ...outside(range, definitions) }
            this.port.updateSourceSyntax(file.id, epoch, this._sourceSyntax)
          } }
        }
        if (seek && seek === this._seekTarget) this._cancelSeek()
        mounted = true
        return true
      }
      if (!prepared) return false
      const movingBeforeFence = scrollEdge?.fromCappedCode && scrollEdge.direction < 0
      const target = placement === 'bottom' ? markdown.length : Math.max(0, this._sourceOffset(destination) - (movingBeforeFence ? 1 : 0))
      const fontSize = Math.max(12, Number(editor.options.fontSize) || 16)
      const viewportHeight = Math.max(200, container.clientHeight)
      const columns = Math.max(30, Math.floor(container.clientWidth * 0.65 / (fontSize * 0.55)))
      const saved = warm && this._tabPositions.get(file.id)
      const layout = container.closest('.document-body')?.parentElement ?? container
      const visual = saved && previous === saved.anchor && saved.visual?.windowKey === window.key &&
        saved.visual.layoutKey === this.port.layoutKey?.() && saved.visual.scale === globalThis.devicePixelRatio &&
        saved.visual.width === layout.clientWidth && saved.visual.height === container.clientHeight ? saved.visual : undefined
      const staysAtTop = visual?.top === 0 && container.scrollTop === 0
      if (visual && saved && !staysAtTop && placement !== 'bottom') {
        // Restore after the pane styles settle, before the host measures the first mounted frame.
        const pending = { epoch, view: saved }
        this._pendingVisual = pending
        void nextTick(() => {
          if (this._pendingVisual !== pending) return
          this._pendingVisual = undefined
          if (!mounted || !wanted() || this._renderedRange !== visual.range) return
          container.scrollTop = visual.top
          this._restoredScroll = this._lastScrollTop = container.scrollTop
          this.updateOutlineHighlight()
        })
      }
      // Hidden link destinations can leave a character-based slice shorter than the viewport.
      const paragraph = scrollEdge && previousRange?.paragraph
      const element = paragraph && previousRange && this._positions[paragraph.index - previousRange.first]?.element
      const body = element && previousRange && this._clippedBody(element, previousRange)
      const measuredChars = paragraph && body && body.height > 0
        ? Math.ceil(paragraph.text.length * viewportHeight * 2.5 / body.height) : 0
      if (edge && liveAnchor && previousRange && recent?.ready?.pages === previousPages) {
        const buffer = this._measureStitch(container, edge.direction, recent.ready, previousRange, window)
        if (buffer) Object.assign(edge, buffer)
      }
      const fastScreens = Math.min(3.5, (edge?.distance ?? 0) / viewportHeight)
      const rows = Math.max(12, Math.ceil(viewportHeight / (fontSize * 1.4) * Math.max(2.25, fastScreens * 2.25)))
      const { folds } = parsed
      const scrollbar = seek ? last === diskPages[0].count - 1 ? 'document-end' : 'window' : undefined
      const selected = visual?.range ?? selectMarkdownViewport(prepared.state, prepared.offsets, markdown.length, target, viewportHeight,
        fontSize * 1.6, columns, { scrollEdge: edge, options: editor.options, folds, scrollbar })
      let range = visual?.range ?? limitRows(selected, prepared, target, rows, columns, measuredChars)
      if (!visual && !hasClippedBlock(range) && prediction?.matches(window, range, target, file)) range = prediction.range
      // When a multi-page collapsed fence crosses into the window holding its boundary, land on that edge directly.
      if (!visual && scrollEdge?.fromCappedCode && range.code && edge &&
          range.code.blockStart <= target && target <= range.code.blockEnd &&
          codeLineLimit(prepared.state[range.code.index], editor.options) > 0) {
        const canLand = scrollEdge.direction > 0
          ? range.code.clippedEnd && (range.code.blockEnd < markdown.length || last === diskPages[0].count - 1)
          : range.code.clippedStart && (range.code.blockStart > 0 || (first === 0 && !fencePrefix))
        if (canLand) {
          const landed = scrollEdge.direction > 0 ? range.code.blockEnd : Math.max(0, range.code.blockStart - 1)
          const landedSelected = selectMarkdownViewport(prepared.state, prepared.offsets, markdown.length, landed, viewportHeight,
            fontSize * 1.6, columns, { scrollEdge: { ...edge, offset: landed }, options: editor.options, folds, scrollbar })
          range = limitRows(landedSelected, prepared, landed, rows, columns, measuredChars)
          const revealOffset = scrollEdge.direction > 0 ? landed : range.code?.blockStart ?? landed
          const landedDestination = this._sourcePosition(revealOffset, destination.inset)
          if (landedDestination) {
            destination = landedDestination
            if (!fromScrollbar && !this._scrollbarDriven && placement !== 'bottom') this._progress(destination)
          }
        }
      }
      const oldFence = previousRange?.code
      const oldCode = oldFence && previousRange && this._positions[oldFence.index - previousRange.first]?.element.querySelector<HTMLElement>('.mu-code')
      if (sameVersion && oldCode) {
        if (oldCode.classList.contains('mu-compact-expanded')) {
          this._expandedFence = this._fenceIdentity(previousRange, previousPages, previousContext)
        } else {
          this._expandedFence = undefined
          this._flowFence = undefined
        }
      } else if (!sameVersion) {
        this._expandedFence = undefined
        this._flowFence = undefined
      }
      const stalled = () => edge && (edge.direction > 0
        ? range.endOffset < markdown.length && range.endOffset <= edge.offset
        : range.startOffset > 0 && range.startOffset >= edge.offset)
      if (!visual && edge && previousRange?.code && stalled()) {
        const sameWindow = trackScroll && previousPages === pages && this._positionsReusable
        if (sameWindow && !this._atSliceLimit(container, edge.direction)) return true
        // Compact blocks can leave the reading anchor before the clipped content, even at the scroll limit.
        // First extend around that anchor; only slide the window when the overlap is exhausted.
        range = limitRows(selected, prepared, target, rows * 2, columns, measuredChars)
        if (stalled()) {
          if (sameWindow && !scrollEdge?.fromCappedCode && oldFence && oldCode?.matches('.mu-compact-limited:not(.mu-compact-expanded)') && oldCode.scrollHeight > oldCode.clientHeight + 1) {
            // A compact box and a sliced fence can both run out of scroll room while earlier prose is still visible.
            // Let the already-mounted rows scroll with the document before evicting that prose.
            this._flowFence = this._fenceIdentity(previousRange, previousPages, previousContext)
            editor.editor.compactBlocks.expand(oldCode)
            this._reveal(container, placement, destination)
            return true
          }
          range = limitRows(selected, prepared, edge.offset, rows, columns, measuredChars)
        }
      }
      const measureAfterPatch = !visual && !previousPages.length && !fromScrollbar && !scrollEdge && !archive && !installVersion
      const mount = (
        range: MarkdownViewportRange, before: MarkdownViewportRange | undefined, beforePages: Page[],
        reading: typeof liveAnchor
      ) => {
        this._viewportRevision = epoch
        this._renderedRange = range
        this._windowContext = context
        this._syntheticFence = {
          opening: !!range.code?.clippedStart || !!fencePrefix && range.first === 0 && hasFencedBoundary(prepared.state[0], 'first'),
          closing: !!range.code?.clippedEnd ||
            !!context?.endsInsideFence && range.end === prepared.state.length && hasFencedBoundary(prepared.state.at(-1), 'last')
        }
        this._syntheticTable = !!range.table?.clippedStart || !!tablePrefix &&
          range.first === 0 && prepared.state[0]?.name === 'table'
        const firstState = prepared.state[0]
        const syntheticList = range.list?.nested?.prefix || (range.first === 0 &&
          (firstState?.name === 'order-list' || firstState?.name === 'bullet-list' || firstState?.name === 'task-list') ? listPrefix : '')
        this._syntheticList = syntheticList.split('\n').length - 1
        container.toggleAttribute('data-virtual-document', !this.viewportComplete)
        this.port.publish(file, this.complete ? markdown : undefined, !this.viewportComplete, diskPages[0].sizeBytes)
        const visibleOffsets = prepared.offsets.slice(range.first, range.end)
        const visibleStates = prepared.state.slice(range.first, range.end)
        if (range.code) {
          const index = range.code.index - range.first
          visibleStates[index] = visibleFenceText(visibleStates[index], range.code.text)
          if (range.code.clippedStart) visibleOffsets[index] = range.code.startOffset
        }
        if (range.table) {
          const { firstRow, endRow, clippedStart, startOffset } = range.table
          const index = range.table.index - range.first
          const table = visibleStates[index]
          if (table.name === 'table') {
            visibleStates[index] = { ...table, children: [table.children[0], ...table.children.slice(firstRow + 1, endRow + 1)] }
            if (clippedStart) visibleOffsets[index] = startOffset
          }
        }
        if (range.paragraph) {
          const { index, startOffset, text } = range.paragraph
          const slot = index - range.first
          const block = visibleStates[slot]
          if (block.name === 'paragraph') {
            visibleStates[slot] = { ...block, text }
            visibleOffsets[slot] = startOffset
          }
        }
        if (range.list) {
          const { index, firstItem, endItem, startOffset, nested } = range.list
          const slot = index - range.first
          visibleStates[slot] = listVisibleItems(visibleStates[slot], firstItem, endItem, nested)
          visibleOffsets[slot] = startOffset
        }
        const positions = this._sourceLocations(pages, visibleOffsets)
        if (!this.viewportComplete) {
          for (const position of positions) {
            const index = position.index
            const table = visibleStates[index]
            const start = visibleOffsets[index]
            if (table.name !== 'table' || start == null) continue
            const end = Math.min(range.endOffset, prepared.offsets[range.first + index + 1] ?? markdown.length)
            position.tableOffsets = tableRowOffsets(markdown, start, end, table.children.length, index === 0 && this._syntheticTable)
          }
        }
        this._cancelNestedWheel()
        this.port.show(
          file, markdown.slice(range.startOffset, range.endOffset), visibleStates,
          outside(range),
          // A short first screen is extended from these same pages, even if the outgoing tab had a different version.
          // IME may have written into a DOM node without changing the backing state.
          (beforePages === pages || sameVersion) && !this._compositionRange ? this._overlap(positions, range, before, beforePages) : undefined,
          !!scrollEdge || fromScrollbar,
          !pendingLabels && !archive && !installVersion ? range : undefined,
          !!warm
        )
        this._mountedRoot = editor.editor.jsonState.rawState
        this._baseline = editor.editor.jsonState.captureMarkdown()
        this._placeholder = undefined
        this._editedOffsets = undefined
        this._positions = this._locate(container, positions)
        this._positionsReusable = true
        this._tableOffsetPages = this._positions.some(position => position.tableOffsets) ? pages : undefined
        // Apply caps before restoring the reading position. Otherwise a later shrink can clamp scrollTop.
        if (visibleStates.some(block => block.name === 'code-block' || block.name === 'block-quote')) {
          const code = container.querySelectorAll<HTMLElement>('.mu-code:not(.mu-compact-limited)')
          if (code.length) editor.editor.compactBlocks.refresh(code)
        }
        // A blank slice can still belong to a non-empty fence.
        if (range.code || this._syntheticFence.opening || this._syntheticFence.closing) {
          const slot = range.code ? range.code.index - range.first
            : this._syntheticFence.opening ? 0 : this._positions.length - 1
          const buttons = this._positions[slot]?.element.querySelectorAll<HTMLButtonElement>('.mu-code-copy, .mu-code-copy-image')
          buttons?.forEach(button => { button.hidden = false })
        }
        const expandedFence = this._expandedFence ?? this._flowFence
        if (expandedFence) {
          const fence = this._fenceIdentity(range, pages, context)
          const code = this._codeViewport(range)
          if (fence && fence.page === expandedFence.page && fence.offset === expandedFence.offset && code) {
            editor.editor.compactBlocks.expand(code)
          } else {
            this._expandedFence = undefined
            this._flowFence = undefined
          }
        }
        const table = range.table
        if (fast && trackScroll && table?.clippedStart && table.endOffset === range.endOffset &&
            range.endOffset < markdown.length && range.end === range.first + 1 && this._tableOffsetPages &&
            !container.closest('.typewriter')) {
          this._bufferTableScroll(container)
        } else this._releaseTableBuffer()
        if (visual && range === visual.range) {
          if (staysAtTop) this._restoredScroll = this._lastScrollTop = 0
        } else if (rewind && wheelHandoff && range.table?.index === previousRange?.table?.index) {
          // Applying the reversal after restoring the old row would let scrollTop clamp it to the new slice's bottom.
          this._reveal(container, placement, { ...destination, inset: destination.inset - rewind.pixels })
          wheelHandoff.pixels = 0
          this._restoredScroll = undefined
        } else if (reading && container.contains(reading.element) && reading.element.getClientRects().length) {
          this._restoreLiveAnchor(container, reading)
        } else if (!measureAfterPatch || before) this._reveal(container, placement, destination)
        return visibleStates
      }
      if (captured) this._adoptScrollSelection(captured)
      if (measureAfterPatch) this._pendingReveal = epoch
      let visibleStates = mount(range, previousRange, previousPages, liveAnchor)
      if (measureAfterPatch) {
        // Claim any detached blocks before Vue changes the layout. Measure the real pane once
        // the patch settles, still before the first paint and the host's timing sample.
        await nextTick()
        if (!wanted() || this._file !== file) return false
        this._pendingReveal = undefined
        this._reveal(container, placement, destination)
      }
      // Correct a short estimate without replacing the parsed window or chasing a clipped row boundary.
      const direction = edge?.direction ?? (placement === 'bottom' ? -1 : 1)
      for (let pass = 0; pass < 2 && !visual && !hasClippedBlock(range) && wanted(); pass++) {
        const forward = direction > 0
        if (forward ? range.end === prepared.state.length : range.first === 0) break
        const view = container.getBoundingClientRect()
        const boundary = this._edgePosition(container, forward)?.element.getBoundingClientRect()
        if (!boundary) break
        const available = forward ? boundary.bottom - view.bottom : view.top - boundary.top
        const remaining = available - Math.abs(wheelHandoff?.pixels ?? 0)
        // Only continuous scrolling needs enough overhang to absorb another pending wheel event.
        const landing = !scrollEdge && !wheelHandoff && (!previousPages.length || fromScrollbar)
        if (remaining >= viewportHeight * (landing ? 0.2 : 0.35)) break
        const extra = Math.ceil((viewportHeight * (landing ? 0.5 : 0.9) - remaining) / (fontSize * 1.8))
        const expanded = extendMeasuredRange(range, prepared.offsets, markdown.length, direction, extra, folds)
        if (!expanded) break
        const next = limitRows(expanded, prepared, target, rows, columns, measuredChars)
        if (hasClippedBlock(next)) break
        visibleStates = mount(next, range, pages, this._captureLiveAnchor(container))
        range = next
      }
      if (pendingLabels) {
        this._pendingViewportReferences = { file, parsed, first, last, labels: pendingLabels, apply: definitions => {
          this._releaseTableBuffer()
          const anchor = this._captureAnchor()
          const revision = editor.editor.inlineEngine.referenceContextRevision
          editor.updateViewportReferenceDefinitions(outside(range, definitions))
          if (anchor && !this._atEnd && revision !== editor.editor.inlineEngine.referenceContextRevision)
            this._reveal(container, 'anchor', anchor)
        } }
      }
      const retainedCursor = !historyCaret && previousPages[0]?.disk.index === first &&
        previousRange?.startOffset === range.startOffset && previousRange.endOffset === range.endOffset ? cursor : null
      const canFocusHistory = editorFocused || !document.activeElement || document.activeElement === document.body
      const historySelection = historyCaret && canFocusHistory
        ? { anchor: historyCaret, focus: historyCaret } : undefined
      let liveSelection: SourceSelection | undefined
      if (!historySelection && !retainedCursor && cursor?.anchor && cursor.focus && oldText) {
        const a = cursor.anchor
        const b = cursor.focus
        const collapsed = a.line === b.line && a.ch === b.ch
        const mapped = this._renderedSelection(cursor, oldText)
        const backward = a.line > b.line || (a.line === b.line && a.ch > b.ch)
        const inViewport = (point: Anchor, rangeEnd: boolean) => {
          const adjoiningEnd = rangeEnd && point.page === last + 1 && point.offset === 0
          if (point.page < first || (point.page > last && !adjoiningEnd)) return false
          const offset = this._sourceOffset(point)
          return offset >= range.startOffset && (offset < range.endOffset || (offset === range.endOffset &&
            (rangeEnd || (last === diskPages[0].count - 1 && range.endOffset === markdown.length))))
        }
        if (mapped && inViewport(mapped.anchor, backward) && inViewport(mapped.focus, !backward && !collapsed)) liveSelection = mapped
      }
      const previousView = !previousRange && this.complete && !file.readOnly && canFocusHistory
        ? this._tabPositions.get(file.id) : undefined
      const edited = previousView && previousView.anchor === previous && previousView.version === version
        ? previousView.editedSelection : undefined
      if (edited && edited.text === file.markdown && this.port.isActivePane() &&
        edited.anchor >= range.startOffset && edited.anchor <= range.endOffset &&
        edited.focus >= range.startOffset && edited.focus <= range.endOffset) {
        const anchor = this._sourcePosition(edited.anchor, 0)
        const focus = this._sourcePosition(edited.focus, 0)
        if (anchor && focus) {
          liveSelection = { anchor, focus }
          preventSelectionScroll = true
        }
      }
      const restoredSelection = selection ?? historySelection ?? liveSelection
      const restoredRealCaret = !!(restoredSelection || focus || retainedCursor)
      if (restoredRealCaret) {
        this._scrolledCaretEvicted = false
        this._caretScrollEpoch = undefined
        this._syncOffscreenCaret()
      } else if (!this.hasBufferedSelection) {
        // Focused contenteditable roots synthesize a caret at block 0 once the old caret node leaves the DOM.
        const caretEvicted = !this.viewportComplete && (!!scrolling || hadEvictedCaret || (sameVersion && !!cursor)) &&
          (editorFocused || hadEvictedCaret)
        this._scrolledCaretEvicted = caretEvicted
        this._syncOffscreenCaret()
      }
      if (restoredSelection) {
        const sourceText = markdown.slice(range.startOffset, range.endOffset)
        const trimmed = sourceText.replace(/[ \t\n]+$/, '')
        const finalLineStart = trimmed.lastIndexOf('\n') + 1
        const marker = /^(?: {0,3}>[ \t]?)* {0,3}(`{3,}|~{3,})$/.exec(trimmed.slice(finalLineStart))?.[1]
        let lastBlock = visibleStates.at(-1)
        while (lastBlock?.name === 'block-quote') lastBlock = lastBlock.children.at(-1)
        const closesCode = !this._syntheticFence.closing && lastBlock?.name === 'code-block' &&
          lastBlock.meta.type === 'fenced' && marker?.[0] === (lastBlock.meta.fenceChar ?? '`') &&
          marker.length >= (lastBlock.meta.fenceLength ?? 3)
        const editableEnd = closesCode ? finalLineStart : sourceText.length
        const offsets = this._viewportTextMap()
        const locate = (point: BufferedTextPosition) => {
          const offset = Math.max(0, this._sourceOffset(point) - range.startOffset)
          // The closing delimiter and the final Markdown newline have no editable caret position.
          if (offset >= editableEnd && !this._syntheticFence.closing) return 'end' as const
          return textCursor(this._renderedMarkdown(), offsets.renderedOffset(offset))
        }
        editor.domNode.focus({ preventScroll: true })
        editor.setCursorByOffset({ anchor: locate(restoredSelection.anchor), focus: locate(restoredSelection.focus) },
          { preventScroll: preventSelectionScroll || !!historySelection || !!liveSelection })
      } else if (focus) {
        const lines = this._renderedMarkdown().trimEnd().split('\n')
        const line = placement === 'bottom'
          ? Math.max(0, lines.length - 1 - Number(this._syntheticFence.closing))
          : Number(this._syntheticFence.opening)
        const ch = placement === 'bottom' ? lines[line].length : 0
        editor.domNode.focus({ preventScroll: true })
        editor.setCursorByOffset({ anchor: { line, ch }, focus: { line, ch } })
      } else if (retainedCursor) {
        const scrollTop = container.scrollTop
        editor.setCursorByOffset(retainedCursor, { preventScroll: !!historyCaret || preserveSavedView })
        container.scrollTop = scrollTop
      }
      if (placement === 'bottom') {
        this._reveal(container, placement, destination)
        this._followEnd(container, destination, epoch)
      }
      this._paintRange()
      if (seek && seek === this._seekTarget) this._cancelSeek()
      mounted = true
      if (wheelHandoff && this._wheelHandoff === wheelHandoff && wheelHandoff.pixels &&
          !this._composition && !file.largeFileSaving)
        this._applyWheelHandoff(container, wheelHandoff, latest ? measurement?.shift ?? 0 : 0, startedAt)
      return true
    } catch (error) {
      if (epoch === this._epoch) {
        this._releaseTableBuffer()
        this._cache.clear()
        if (fromScrollbar) throw error
        this._reportReadFailure(error)
      }
      return false
    } finally {
      if (this._pendingReveal === epoch) this._pendingReveal = undefined
      if (prediction) {
        // The split preview claims the detached page in Vue's update after showSource.
        if (mounted && this._source) setTimeout(prediction.cancel, 0)
        else prediction.cancel()
      }
      if (epoch === this._epoch) {
        this._loading = false
        this._scrollLoadEpoch = undefined
        this._caretScrollEpoch = undefined
        this._wheelHandoff = undefined
        if (mounted && scrollEdge && outgoingCenter !== this._center && this._file === file && this._pages.length)
          this._prewarmAdjacent(file, this._pages[0].disk, this._pages[this._pages.length - 1].disk, scrollEdge.direction)
        const delay = trackScroll || scrollEdge || wheelHandoff ? SCROLL_REFERENCE_DELAY_MS : 0
        this._scheduleViewportReferences(fromScrollbar && this._drag ? seekLoadingDelay : delay)
        this.flushHistoryActions()
        this._startFind()
        this._scheduleOutline()
        this.updateOutlineHighlight()
      }
    }
  }

  private _retainSavedView(
    file: IFileState, container: HTMLElement, previousPages: Page[], range: MarkdownViewportRange,
    markdown: string, sizeBytes: number
  ): void {
    // The saved parse can omit live placeholder paragraphs even when the source text matches.
    this._mountedRoot = undefined
    this._positions = this._positions.map(position => {
      const rebased = this._sourcePosition(this._sourceOffset(position, previousPages), 0)
      return rebased ? { ...position, page: rebased.page, offset: rebased.offset } : position
    })
    this._restoredScroll = this._lastScrollTop = container.scrollTop
    container.toggleAttribute('data-virtual-document', !this.viewportComplete)
    this.port.publish(file, this.complete ? markdown : undefined, !this.viewportComplete, sizeBytes)
  }

  private _bufferTableScroll(container: HTMLElement): void {
    const page = this._positions[0]?.element.parentElement
    const height = page?.getBoundingClientRect().height ?? 0
    if (!page || height <= container.clientHeight + 1 || height >= container.clientHeight * 3.5) {
      this._releaseTableBuffer()
      return
    }
    // A short table slice can run out of native scroll range one compositor frame before
    // its replacement is painted. Sticky edges hold the last rows in view during that frame.
    clearTimeout(this._tableBuffer?.timer)
    container.toggleAttribute('data-table-scroll-buffer', true)
    page.style.insetBlock = `calc(100% - ${height}px)`
    this._tableBuffer = { container, page, timer: setTimeout(() => this._releaseTableBuffer(), 250) }
  }

  private _releaseTableBuffer(): void {
    const buffer = this._tableBuffer
    if (!buffer) return
    const { container, page, timer } = buffer
    this._tableBuffer = undefined
    clearTimeout(timer)
    const top = container.scrollTop - (container.scrollHeight - page.offsetHeight) / 2
    container.removeAttribute('data-table-scroll-buffer')
    page.style.removeProperty('inset-block')
    container.scrollTop = top
    this._lastScrollTop = this._restoredScroll = container.scrollTop
  }

  private _tableOverflow(container: HTMLElement, top = container.scrollTop): number {
    if (!this._tableBuffer) return 0
    const margin = (container.scrollHeight - this._tableBuffer.page.offsetHeight) / 2
    return top - Math.max(margin, Math.min(container.scrollHeight - container.clientHeight - margin, top))
  }

  private _atSliceLimit(container: HTMLElement, direction: number): boolean {
    if (!this._tableBuffer) return atScrollLimit(container, direction)
    // Test the real rows, including a position within one CSS pixel of the sticky boundary.
    return direction * this._tableOverflow(container, container.scrollTop + direction) > 0
  }

  private _applyWheelHandoff(container: HTMLElement, handoff: WheelHandoff, shift: number, startedAt: number): void {
    const remaining = handoff.pixels - shift
    if (!remaining) return
    carryWheel(container, remaining, startedAt)
    // Only movement beyond the real rows needs a second slice. Native scrollTop includes the sticky margins.
    if (!this._atSliceLimit(container, handoff.direction)) this._lastScrollTop = container.scrollTop
  }

  private _tableRewind(range: MarkdownViewportRange, pixels: number) {
    const table = range.table
    if (!table) return
    const element = this._positions[table.index - range.first]?.element
    const body = element && this._clippedBody(element, range)
    if (body && body.height > 0)
      return { pixels, rows: Math.ceil(-pixels * (table.endRow - table.firstRow) / body.height) }
  }

  private _scrollAnchor(container: HTMLElement, handoff?: WheelHandoff) {
    if (this._source) return { anchor: this._sourceAnchor, shift: 0 }
    const top = container.getBoundingClientRect().top
    const range = this._renderedRange
    if (this._positionsReusable) {
      const visible = this._visibleAnchor(container, top)
      const block = visible && this._mountedRoot?.[visible.index]
      // The next slice may clip a paragraph that is still fully mounted in this slice.
      if (visible && block?.name === 'paragraph') {
        const point = paragraphReadingPoint(visible.element, block.text, top)
        if (point) {
          const anchor = this._sourcePosition(this._sourceOffset(visible) + point.offset, point.inset)
          if (anchor) return { anchor: { ...anchor, character: true as const }, shift: 0 }
        }
      }
    }
    const table = range?.table
    if (table && handoff && this._wheelHandoff === handoff && handoff.pixels > 0 && this._positionsReusable) {
      // Wide tables may only fit two screens. Measure the destination in the still-mounted rows
      // so the new slice has room for the next step. The final row's bounds include table padding.
      const shift = Math.min(handoff.pixels, container.clientHeight * 0.8)
      const next = this._captureAnchor(top + shift)
      if (next) {
        const offset = this._sourceOffset(next)
        if (offset >= table.startOffset && offset < table.endOffset) return { anchor: next, shift }
      }
    }
    return { anchor: this._captureAnchor(top), shift: 0 }
  }

  private _reveal(container: HTMLElement, placement: Placement, anchor: Anchor): void {
    // No anchor lookup, table row measurements or readback on a fresh tab at the top.
    if (placement === 'top' && anchor.page === 0 && anchor.offset === 0) {
      this._restoredScroll = this._lastScrollTop = container.scrollTop = 0
      return
    }
    const target = placement === 'bottom' ? this._edgePosition(container, true) : this._positionAt(anchor)
    if (!target) container.scrollTop = 0
    else {
      const view = container.getBoundingClientRect()
      const top = view.top
      if (placement === 'bottom') {
        container.scrollTop += target.element.getBoundingClientRect().bottom - top - container.clientHeight + endPadding
      } else {
        const scrollbar = this._scrollbarDriven && placement === 'top'
        const track = scrollbar ? this._endTrack(view) : undefined
        const progress = track && this._progressAt(anchor)
        if (track && progress !== undefined && progress >= track.start)
          container.scrollTop += track.remaining + endPadding - (track.travel + endPadding) * (1 - progress) / (1 - track.start)
        else {
          const offset = this._sourceOffset(anchor)
          const character = anchor.character ? paragraphCharacterTop(target.element, offset - this._sourceOffset(target)) : undefined
          const y = character ?? this._positionBounds(target, offset, scrollbar).top
          container.scrollTop += y - top - anchor.inset - this._tableOverflow(container)
        }
      }
    }
    this._restoredScroll = this._lastScrollTop = container.scrollTop
  }

  private _positionAt(anchor: BufferedTextPosition, offset = this._sourceOffset(anchor)): Position | undefined {
    if (this._tableOffsetPages) {
      this._refreshTableOffsets()
      const table = this._positions.find(position => {
        const offsets = position.tableOffsets
        return offsets && offsets[0] <= offset && offset < offsets[offsets.length - 1]
      })
      if (table) return table
    }
    // The first line of a list or paragraph can be on the page before the anchor.
    let target = this._positions[0]
    for (const position of this._positions) {
      if (position.page > anchor.page || position.page === anchor.page && position.offset > anchor.offset) break
      target = position
    }
    return target
  }

  private _positionBounds(target: Position, offset: number, scrollbar = false): Pick<DOMRect, 'top' | 'bottom'> {
    const figure = target.element.getBoundingClientRect()
    const positioned = this._positionedRows(target)
    if (positioned) {
      const { rows, offsets } = positioned
      if (offset >= offsets[0] && offset < offsets[rows.length]) {
        const index = findRow(rows.length, row => offsets[row] > offset)
        const bounds = rowBounds(rows, figure, index)
        const top = bounds.top + (offset - offsets[index]) / (offsets[index + 1] - offsets[index]) * bounds.height
        return { top, bottom: top }
      }
    }
    const range = this._renderedRange
    const segment = range?.code ?? range?.table ?? range?.paragraph ?? range?.list
    if (range && segment && target.index === segment.index - range.first &&
        offset >= segment.startOffset && offset < segment.endOffset) {
      const body = this._clippedBody(target.element, range)
      if (body) {
        const top = body.top + (offset - segment.startOffset) / (segment.endOffset - segment.startOffset) * body.height
        return { top, bottom: top }
      }
    }
    if (scrollbar && this._positionsReusable && !positioned && !target.tableOffsets) {
      const start = this._sourceOffset(target)
      const end = this._blockEnd(target)
      if (end !== undefined && start < offset && offset < end) {
        const top = figure.top + (offset - start) / (end - start) * figure.height
        return { top, bottom: top }
      }
    }
    return figure
  }

  private _clippedBody(element: HTMLElement, range: MarkdownViewportRange): Pick<DOMRect, 'top' | 'bottom' | 'height'> | undefined {
    if (range.table) {
      const rows = element.querySelector('table')?.rows
      const first = rows?.item(1)
      const last = rows?.item(rows.length - 1)
      if (!first || !last) return

      // The repeated header is outside the sliced source range.
      const top = first.getBoundingClientRect().top
      const bottom = last.getBoundingClientRect().bottom
      return { top, bottom, height: bottom - top }
    }
    if (range.list) return element.getBoundingClientRect()
    if (range.code) {
      const viewport = element.querySelector<HTMLElement>('.mu-code')
      // Collapsed code clips its content inside a short scroll box; use the outer block bounds instead.
      if (viewport?.matches('.mu-compact-limited:not(.mu-compact-expanded)')) return
      return element.querySelector('.mu-codeblock-content')?.getBoundingClientRect()
    }
    return element.querySelector('.mu-paragraph-content')?.getBoundingClientRect()
  }

  private _codeViewport(range: MarkdownViewportRange): HTMLElement | null | undefined {
    const code = range.code
    if (!code) return
    const block = this._positions.find(position => position.index === code.index - range.first)
    return block?.element.querySelector<HTMLElement>('.mu-code')
  }

  private _cancelNestedWheel(): void {
    if (this._nestedWheel) cancelAnimationFrame(this._nestedWheel.frame)
    this._nestedWheel = undefined
  }

  private _observeNestedWheel(container: HTMLElement, target: Element, delta: number): void {
    const direction = Math.sign(delta)
    const previous = this._nestedWheel
    const now = performance.now()
    let probe: NestedWheel
    if (previous?.target === target && previous.top === container.scrollTop && previous.innerTop === target.scrollTop &&
        previous.direction === direction && now - previous.time < 250) {
      previous.pixels = direction * Math.min(container.clientHeight, Math.abs(previous.pixels + delta))
      previous.time = now
      if (previous.frame) return
      probe = previous
    } else {
      this._cancelNestedWheel()
      probe = { target, top: container.scrollTop, innerTop: target.scrollTop, direction, pixels: 0, frame: 0, time: now }
      this._nestedWheel = probe
    }
    // Passive events can precede compositor scrolling. Allow a paint before crediting any unconsumed input.
    probe.frame = requestAnimationFrame(() => {
      probe.frame = requestAnimationFrame(() => {
        if (this._nestedWheel !== probe) return
        probe.frame = 0
        if (!probe.pixels) return
        this._nestedWheel = undefined
        if (probe.pixels && target.isConnected && container.contains(target) && target.scrollTop === probe.innerTop && container.scrollTop === probe.top)
          container.scrollTop += probe.pixels
      })
    })
  }

  onWheel(event: WheelEvent, pane?: HTMLElement, previousTop?: number): void {
    if (this._file?.bufferedViewportStatus) return
    const container = pane ?? this.port.editor()?.domNode
    const vertical = !!container && event.target instanceof Node && container.contains(event.target) &&
      !event.ctrlKey && !event.shiftKey && !event.metaKey && !!event.deltaY && Math.abs(event.deltaY) >= Math.abs(event.deltaX)
    this.takeScrollControl(vertical)
    if (!container || !vertical || !this._file || !!pane !== this._source || this._composition ||
        this._file.largeFileSaving || this.viewportComplete) return
    const direction = Math.sign(event.deltaY)
    const prior = this._pendingWheel
    const previousEdge = this._previousPreviewEdge
    this._previousPreviewEdge = undefined
    this._pendingWheel = undefined
    if (this._warmScroll && this._warmScroll.direction !== direction) this._cancelWarmScroll()
    if (this._wheelHandoff && this._wheelHandoff.direction !== direction) this._wheelHandoff.pixels = 0
    const height = container.clientHeight
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? height : event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? parseFloat(getComputedStyle(container).lineHeight) || 16 : 1
    const distance = Math.abs(event.deltaY * unit)
    const before = previousTop ?? this._lastScrollTop
    const max = container.scrollHeight - height
    // Passive wheel events may arrive on either side of the compositor's native scroll.
    const available = Math.max(0, direction > 0 ? max - before : before)
    const atLimit = atScrollLimit(container, direction)
    const nested = !pane && event.target instanceof Element
      ? event.target.closest('.mu-code, .mu-paragraph-content.mu-compact-limited') : null
    if ((!nested || nested.scrollHeight <= nested.clientHeight + 1) && !pane && !atLimit && distance <= available && distance <= height * 1.15) {
      this._cancelNestedWheel()
      return
    }
    if (!wheelCanReachEditor(event, container, direction)) {
      this._cancelNestedWheel()
      return
    }
    if (nested && !atLimit && nested.scrollHeight > nested.clientHeight + 1) {
      this._observeNestedWheel(container, nested, event.deltaY * unit)
      return
    }
    this._cancelNestedWheel()
    // A compositor tick can hit the old preview boundary while Vue installs the next slice.
    // Only credit a partial native movement that matches that boundary to within a CSS pixel.
    if (previousEdge?.pane === container && previousEdge.direction === direction && distance > height &&
      performance.now() - previousEdge.time < 160 && available >= distance) {
      const moved = (container.scrollTop - before) * direction
      if (moved > 1 && moved < distance - 1 && Math.abs(moved - previousEdge.available) <= 1)
        container.scrollTop = before + direction * distance
    }
    const excess = max > 1 ? Math.max(0, distance - available) : 0
    const carried = prior?.container === container && prior.direction === direction ? Math.abs(prior.pixels) : 0
    const pixels = direction * Math.min(height * MAX_CARRIED_SCREENS, excess + carried)
    if (pane || !atLimit) {
      this._pendingWheel = { container, direction, distance, pixels }
      return
    }
    if (!this._loading || this._tableBuffer) {
      this.onScroll(direction, pixels)
      return
    }
    const handoff = this._wheelHandoff
    if (handoff?.direction !== direction) return
    handoff.scrolled += Math.max(0, direction * (container.scrollTop - before))
    this._lastScrollTop = container.scrollTop
    // Bound delayed movement so a stalled read cannot queue unbounded travel.
    handoff.pixels = direction * Math.min(height * MAX_CARRIED_SCREENS, Math.abs(handoff.pixels + pixels))
  }

  private _selectionBlocksScrolling(container: HTMLElement): boolean {
    const selection = document.getSelection()
    return !this.hasBufferedSelection && !!selection && !selection.isCollapsed && container.contains(selection.anchorNode) &&
      (!!this._pointerSelection || !container.contains(selection.focusNode) || !this.port.editor()?.editor.selection.getTextSelection())
  }

  onScroll(wheelDirection?: number, pixels = 0, onMeasured?: (top: number, measurements: BlockMeasurements) => void): void {
    if (this._file?.bufferedViewportStatus || performance.now() < this._diskRetryAt) return
    const container = this.port.editor()?.domNode
    if (!container || !this._file || this._source || this._scrollbarDriven || this._composition || this._file.largeFileSaving) return
    const pending = this._pendingWheel
    if (!wheelDirection && !this._loading && container.scrollTop === this._restoredScroll) return
    this._pendingWheel = undefined
    if (!wheelDirection && !pending && performance.now() - this._lastInputAt < 250) {
      const direction = Math.sign(container.scrollTop - this._lastScrollTop)
      this._lastScrollTop = container.scrollTop
      this._scheduleEditedEdge(direction)
      return
    }
    if (this._loading) {
      const handoff = this._wheelHandoff
      if (handoff && this._tableBuffer) {
        const { direction } = handoff
        const overflow = this._tableOverflow(container)
        const previous = this._tableOverflow(container, this._lastScrollTop)
        // The initiating scroll already credited its overshoot. Only the additional native travel belongs to this event.
        const extra = Math.max(0, direction * overflow) - Math.max(0, direction * previous)
        const movement = direction * (container.scrollTop - this._lastScrollTop)
        if (movement < 0) handoff.pixels = 0
        else handoff.scrolled += Math.max(0, movement - Math.max(0, extra))
        const remaining = wheelDirection === direction ? Math.abs(pixels) : 0
        handoff.pixels = direction * Math.min(container.clientHeight, Math.abs(handoff.pixels) + Math.max(0, extra) + remaining)
        // Keep the first reverse step attached to the visible edge while a disk read is outstanding.
        if (overflow) container.scrollTop -= overflow
        this._lastScrollTop = container.scrollTop
        return
      }
      if (this._scrollLoadEpoch === this._epoch) {
        const handoff = this._wheelHandoff
        const movement = container.scrollTop - this._lastScrollTop
        if (handoff) {
          if (movement * handoff.direction < 0) handoff.pixels = 0
          else handoff.scrolled += Math.abs(movement)
          if (pending?.direction === handoff.direction && atScrollLimit(container, handoff.direction))
            handoff.pixels = handoff.direction * Math.min(container.clientHeight * MAX_CARRIED_SCREENS, Math.abs(handoff.pixels + pending.pixels))
        }
        this._lastScrollTop = container.scrollTop
      }
      return
    }
    if (this._endLayout) {
      this._reveal(container, 'bottom', { page: this._center, offset: 0, inset: 0 })
      return
    }
    this._restoredScroll = undefined
    const first = this._pages[0]?.disk
    const last = this._pages.at(-1)?.disk
    if (!first || !last || this.viewportComplete) return
    if (this._selectionBlocksScrolling(container)) return
    const view = container.getBoundingClientRect()
    this._refreshEditedPositions(container)
    const measurements = new BlockMeasurements()
    const leading = this._edgePosition(container, false, measurements)
    const trailing = this._edgePosition(container, true, measurements)
    const firstBlock = leading && measurements.bounds(leading.element)
    const lastBlock = trailing && measurements.bounds(trailing.element)
    const sourceLength = this._sourceLength()
    const range = this._renderedRange
    const hasFollowingPage = last.index < last.count - 1
    const hasFollowingBlocks = !!range && range.endOffset < sourceLength
    const hasPrecedingBlocks = !!range && range.startOffset > 0
    this._atEnd = last.index === last.count - 1 &&
      !hasFollowingBlocks && (!lastBlock || lastBlock.bottom <= view.bottom)
    const anchor = this._captureAnchor(view.top, measurements)
    onMeasured?.(view.top, measurements)
    const direction = wheelDirection ?? Math.sign(container.scrollTop - this._lastScrollTop)
    const overflow = direction * this._tableOverflow(container)
    const scrolled = Math.max(0, direction * (container.scrollTop - this._lastScrollTop) - Math.max(0, overflow))
    this._lastScrollTop = container.scrollTop
    if (pending?.direction === direction && atScrollLimit(container, direction)) pixels = pending.pixels
    if (overflow > 0) pixels = direction * Math.min(container.clientHeight, Math.abs(pixels) + overflow)
    const wheelHandoff = direction ? { direction, pixels, scrolled } : undefined
    if (anchor && range && firstBlock && lastBlock) {
      // A clipped block has a fixed row budget. Leave space between successive refills on short slices.
      const height = container.clientHeight
      const travel = (this._tableBuffer?.page.offsetHeight ?? container.scrollHeight) - height
      const distance = scrolled + Math.abs(pixels)
      const edge = range.table || range.list
        ? Math.max(1, Math.min(Math.max(height, distance * 1.2), travel * 0.4))
        : hasClippedBlock(range)
          ? Math.max(1, Math.min(height, travel * (direction > 0 ? 0.4 : 0.2)))
          : Math.max(height * 1.15, Math.min(height * 3, (pending?.distance ?? 0) * 1.1))
      const bottom = lastBlock.bottom - view.bottom
      const top = view.top - firstBlock.top
      this._prewarmAdjacent(this._file, first, last, direction)
      const forward = direction > 0 && (hasFollowingBlocks || hasFollowingPage) && bottom < edge
      const backward = direction < 0 && (hasPrecedingBlocks || first.index > 0) && top < edge
      if (forward || backward) {
        const collapsedClippedCode = !!range.code && (forward ? range.code.clippedEnd : range.code.clippedStart) &&
          !!this._codeViewport(range)?.matches('.mu-compact-limited:not(.mu-compact-expanded)')
        if (collapsedClippedCode && !atScrollLimit(container, direction)) {
          this._progress(anchor)
          return
        }
        if (range.code && !atScrollLimit(container, direction)) {
          const offset = this._sourceOffset(anchor)
          if ((forward && offset < range.code.startOffset) || (backward && offset >= range.code.endOffset)) {
            this._progress(anchor)
            return
          }
        }
        // A collapsed compact fence should not trap outer scrolling inside intermediate code slices.
        const cappedCode = collapsedClippedCode && atScrollLimit(container, direction)
        if (cappedCode && !wheelDirection && !pixels) {
          this._progress(anchor)
          return
        }
        const edgeInset = cappedCode
          ? (forward
            ? Math.min(height * 0.45, Math.max(0, lastBlock.bottom - view.top))
            : Math.max(height * 0.5, height - firstBlock.height))
          : 0
        if (cappedCode && range.code) {
          const needsCrossWindowJump = forward
            ? range.code.blockEnd >= sourceLength && hasFollowingPage
            : range.code.blockStart <= 0 && first.index > 0
          if (needsCrossWindowJump) {
            void this._crossCollapsedFence(direction, edgeInset, wheelHandoff)
            return
          }
        }
        const edgeOffset = cappedCode && range.code
          ? (forward ? range.code.blockEnd : range.code.blockStart)
          : (forward ? range.endOffset : range.startOffset)
        const position = this._sourcePosition(edgeOffset, edgeInset)
        if (position) {
          const adjacent = forward ? last.index : first.index
          const reachesWindowEdge = forward ? edgeOffset >= sourceLength : edgeOffset <= 0
          const hasAdjacentPage = forward ? hasFollowingPage : first.index > 0
          const crossesPage = reachesWindowEdge ||
            position.page === adjacent && hasAdjacentPage && (cappedCode ||
              Math.abs(adjacent - anchor.page) <= 1 && !!this._matchingTab(this._file, adjacent, this._warmScroll)?.ready)
          const page = crossesPage ? adjacent : this._center
          // A short rendered fragment can hit the limit before the anchor passes the overlap in the next slice.
          const shortParagraph = range.paragraph && container.scrollHeight < height * 1.5
          // An embedded image can extend a prepared window well beyond its nominal page radius.
          const distant = crossesPage && Math.abs(page - anchor.page) > 1
          const covered = distant && this._matchingTab(this._file, page, this._warmScroll)?.ready?.diskPages
            .some(part => part.index === anchor.page)
          const keepsAnchor = (!distant || covered) && !shortParagraph && !cappedCode
          if (!keepsAnchor && !this._atSliceLimit(container, direction)) return
          const boundaryFallback = distant && !covered && !shortParagraph && !cappedCode
          void this.goTo(page, 'anchor', false, 0, keepsAnchor ? anchor : position, false, {
            trackScroll: !!keepsAnchor || boundaryFallback,
            scrollEdge: { position, direction, fromCappedCode: cappedCode, boundaryFallback },
            wheelHandoff
          })
          return
        }
      }
    }
    if (anchor) {
      if (this._atEnd) this.port.progress(this._file, 1)
      else {
        const track = lastBlock && lastBlock.bottom - view.bottom < view.height ? this._endTrack(view, lastBlock) : undefined
        if (track && track.remaining <= track.travel)
          this.port.progress(this._file, 1 - (1 - track.start) * (track.remaining + endPadding) / (track.travel + endPadding))
        else this._progress(anchor)
      }
      return
    }
    if (!direction) return
    const forward = direction > 0
    if (range && (forward ? hasFollowingBlocks : hasPrecedingBlocks)) {
      const next = this._sourcePosition(forward ? range.endOffset : range.startOffset, 20)
      if (next) void this.goTo(next.page, 'top', false, 0, next, false, { wheelHandoff })
      return
    }
    const nextPage = forward ? last.index + 1 : first.index - 1
    if (nextPage >= 0 && nextPage < last.count)
      void this.goTo(nextPage, 'top', false, forward ? 0 : 1, undefined, false, { wheelHandoff })
    else this.port.progress(this._file, forward ? 1 : 0)
  }

  onSourceScroll(position: LargeFileSourceScroll): void {
    if (this._file?.bufferedViewportStatus || performance.now() < this._diskRetryAt) return
    if (!this._source || !this._file || position.revision !== this._sourceRevision ||
        this._loading && this._scrollLoadEpoch !== this._epoch ||
        this._scrollbarDriven || this._composition || this._file.largeFileSaving) return
    const first = this._pages[0]?.disk
    const last = this._pages.at(-1)?.disk
    const range = this._renderedRange
    const anchor = this._sourcePosition((range?.startOffset ?? 0) + position.offset, position.inset)
    if (!anchor || !first || !last) return
    this._sourceAnchor = anchor
    this._renderedBeforeSource = undefined
    this.updateOutlineHighlight()
    if (this._loading || this.viewportComplete) return
    if (this._pointerSelection && !this._documentRange && this.hasLocalSelection()) return
    this._prewarmAdjacent(this._file, first, last, position.direction)
    if (range && (position.nearEnd && (range.endOffset < this._sourceLength() || last.index < last.count - 1) ||
      position.nearStart && (range.startOffset > 0 || first.index > 0))) {
      const offset = position.nearEnd ? range.endOffset : range.startOffset
      const boundary = this._sourcePosition(offset, 0)
      const adjacent = position.nearEnd ? last.index : first.index
      const crosses = position.nearEnd ? offset === this._sourceLength() : offset === 0
      const page = crosses || anchor.page === adjacent && this._warmScroll?.ready ? adjacent : this._center
      void this.goTo(page, 'anchor', false, 0, anchor, false, {
        trackScroll: true, scrollEdge: boundary && { position: boundary, direction: position.direction },
        wheelHandoff: { direction: position.direction, scrolled: position.distance, pixels: 0 }
      })
      return
    }
    this._atEnd = position.atEnd && last.index === last.count - 1 &&
      (!range || range.endOffset >= this._sourceLength())
    if (this._atEnd) this.port.progress(this._file, 1)
    else {
      this._progress(anchor)
      if (!range && anchor.page !== this._center &&
        (anchor.page === first.index && first.index > 0 || anchor.page === last.index && last.index < last.count - 1))
        void this.goTo(anchor.page, 'anchor', false, 0, anchor, false, { trackScroll: true })
    }
  }

  composition(active: boolean, text?: string): void {
    if (active && this._file?.bufferedViewportStatus) return
    this._composition = active
    if (active) {
      this._beginEditing()
      this._wheelHandoff = undefined
      // Chromium can commit IME input even after a non-cancelable beforeinput.
      if (this._codeBlockSelection) {
        this._compositionRange = this.canCutSelection ? { kind: 'code', selection: this._codeBlockSelection } : 'blocked'
      } else if (this._codeBlockReplace) {
        this._compositionRange = 'blocked'
      } else if (this.hasBufferedSelection) {
        this._compositionRange = this.canCutSelection && this._documentRange ? { kind: 'range', range: this._documentRange } : 'blocked'
      } else if (this._scrolledCaretEvicted) {
        this._compositionRange = 'blocked'
      }
      return
    }
    this._scheduleViewportReferences()
    const pending = this._compositionRange
    if (!pending) return
    const file = this._file
    queueMicrotask(() => {
      void (async() => {
        if (file !== this._file || pending !== this._compositionRange) return
        try {
          let changed = false
          if (pending !== 'blocked' && text && this.canCutSelection) {
            if (pending.kind === 'code' && pending.selection === this._codeBlockSelection) {
              changed = await this._replaceCodeBlockSelection(pending.selection, text)
            } else if (pending.kind === 'range' && pending.range === this._documentRange) {
              changed = await this._replaceRange(pending.range, text)
            }
          }
          if (!changed && file === this._file) await this.goTo(this._center, 'anchor')
        } finally {
          if (pending === this._compositionRange) this._compositionRange = undefined
        }
      })()
    })
  }

  pointerDown(event?: PointerEvent): void {
    if (this._file?.bufferedViewportStatus) return
    if (event && (event.button !== 0 || isNestedEditorControl(event.target))) return
    this._codeBlockReplace = undefined
    this._scrolledCaretEvicted = false
    this._syncOffscreenCaret()
    this.takeScrollControl()
    this.dismissRange()
    this._pointerEditing = true
    this.pointerUp()
    if (event?.button === 0 && this._file && !this.viewportComplete)
      this._pointerSelection = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY }
  }

  pointerMove(event: PointerEvent): void {
    const drag = this._pointerSelection
    if (!drag || event.pointerId !== drag.id || !(event.buttons & 1)) return
    drag.x = event.clientX
    drag.y = event.clientY
    if (drag.frame === undefined && (drag.anchor || Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= 4))
      drag.frame = requestAnimationFrame(() => this._dragRange(drag))
  }

  pointerUp(event?: PointerEvent): void {
    const drag = this._pointerSelection
    if (!drag || event && event.pointerId !== drag.id) return
    if (drag.frame !== undefined) cancelAnimationFrame(drag.frame)
    this._pointerSelection = undefined
    if (drag.anchor) this._paintRange()
  }

  private _dragRange(drag: PointerSelection): void {
    drag.frame = undefined
    if (this._pointerSelection !== drag || !this._file || this._composition) return
    const scroller = this._source ? this.port.sourceScroller() : this.port.editor()?.domNode
    if (!scroller) return
    const bounds = scroller.getBoundingClientRect()
    const edge = 28
    const delta = drag.y >= bounds.bottom - edge ? Math.min(64, drag.y - bounds.bottom + edge) :
      drag.y <= bounds.top + edge ? Math.max(-64, drag.y - bounds.top - edge) : 0
    if (!drag.anchor && delta && this.hasLocalSelection()) drag.anchor = this._selectionOrigin()
    if (drag.anchor && !this._loading) {
      const x = Math.max(bounds.left + 1, Math.min(drag.x, bounds.right - 1))
      const y = Math.max(bounds.top + 1, Math.min(drag.y, bounds.bottom - 1))
      const endpoint = this._pointerPosition(x, y) ?? this._sourcePosition(
        delta < 0 ? this._renderedRange?.startOffset ?? 0 : this._renderedRange?.endOffset ?? this._sourceLength(), 0
      )
      if (endpoint) {
        const forward = drag.anchor.page < endpoint.page || drag.anchor.page === endpoint.page && drag.anchor.offset <= endpoint.offset
        this._documentRange = forward ? { start: drag.anchor, end: endpoint } : { start: endpoint, end: drag.anchor }
        this._documentRangeAnchor = drag.anchor
        this._paintRange()
      }
      scroller.scrollTop += delta
    }
    if (delta) drag.frame = requestAnimationFrame(() => this._dragRange(drag))
  }

  private _fenceIdentity(
    range: MarkdownViewportRange | undefined, pages: readonly Page[], context: BufferedMarkdownContext | undefined
  ): BufferedTextPosition | undefined {
    const code = range?.code
    if (!code) return
    if (code.index === 0 && context?.openingFence) {
      return context.openingFenceStart ?? { page: 0, offset: 0 }
    }
    return this._sourcePosition(code.blockStart, 0, pages as Page[])
  }

  private _fencePages(pages: readonly Page[] = this._pages): BufferedFencePage[] {
    return pages.map(page => ({ index: page.disk.index, normalized: page.normalized }))
  }

  private _fenceTargetInContainer(
    codeBlock: HTMLElement,
    synthetic: { opening: boolean; closing: boolean },
    range: MarkdownViewportRange | undefined,
    markdownOptions: ReturnType<typeof getMarkdownToStateOptions>
  ): FenceTarget | null {
    if (!synthetic.opening && !synthetic.closing && !range?.code) return null
    const root = codeBlock.closest('.mu-container')
    if (!root) return null
    let topLevel: HTMLElement | null = codeBlock
    while (topLevel && topLevel.parentElement !== root) topLevel = topLevel.parentElement
    if (!topLevel) return null
    const blocks = Array.from(viewportBlocks(root))
    const slot = blocks.indexOf(topLevel)
    if (slot < 0) return null

    if (slot === 0 && synthetic.opening) {
      const firstCode = topLevel.matches('.mu-code-block') ? topLevel : topLevel.querySelector('.mu-code-block')
      return firstCode === codeBlock ? { kind: 'prefix' } : null
    }

    const isTrailingSynthetic = slot === blocks.length - 1 && synthetic.closing
    const isClippedCodeSlot = !!range?.code && slot === range.code.index - range.first
    if (!isTrailingSynthetic && !isClippedCodeSlot) return null
    if (isTrailingSynthetic && !topLevel.matches('.mu-code-block')) {
      const nested = Array.from(topLevel.querySelectorAll('.mu-code-block'))
      if (nested.at(-1) !== codeBlock) return null
    }

    const slice = this._sourceSlice()
    const openerLine = synthetic.opening ? this._openingFenceLineForSlice() : undefined
    const slicePrefix = openerLine ? openerLine + '\n' : ''
    const parsed = parseMarkdownWithSourceOffsets(slicePrefix + slice, markdownOptions)
    const offset = parsed.offsets[slot]
    if (offset != null) {
      const localStart = offset - slicePrefix.length
      if (localStart >= 0 && localStart < slice.length) {
        const lineEnd = slice.indexOf('\n', localStart)
        const opener = parseFenceOpener(lineEnd < 0 ? slice.slice(localStart) : slice.slice(localStart, lineEnd))
        if (opener) {
          const scanner = new FenceEndScanner(opener, { page: 0, offset: localStart })
          const closedInSlice = scanner.feed(0, slice, localStart)
          if (closedInSlice && !isTrailingSynthetic) return null
          return { kind: 'local', localStart }
        }
      }
    }
    return isTrailingSynthetic ? { kind: 'local', localStart: -1 } : null
  }

  private _openingFenceLineForSlice(): string | undefined {
    const range = this._renderedRange
    if (range?.code?.clippedStart) return range.code.opening.trimEnd()
    return this._windowContext?.openingFence ?? undefined
  }

  private _contextOpeningSeed(
    context: BufferedMarkdownContext | undefined
  ): { opening: string; start: BufferedTextPosition; bodyStart: BufferedTextPosition } | undefined {
    if (context?.openingFence && context.openingFenceStart && context.openingFenceBodyStart) {
      return { opening: context.openingFence, start: context.openingFenceStart, bodyStart: context.openingFenceBodyStart }
    }
  }

  private _resolveFenceOpenerSync(
    target: FenceTarget, range: MarkdownViewportRange | undefined, context: BufferedMarkdownContext | undefined
  ): ResolvedFenceOpener | null {
    const pages = this._pages
    if (!pages.length) return null
    const firstIndex = pages[0].disk.index
    const fencePages = this._fencePages(pages)

    if (target.kind === 'local' && target.localStart >= 0) {
      const offset = (range?.startOffset ?? 0) + target.localStart
      const blockStart = this._sourcePosition(offset, 0, pages)
      if (!blockStart) return null
      const page = pages.find(part => part.disk.index === blockStart.page)
      if (!page) return null
      const lineEnd = page.normalized.indexOf('\n', blockStart.offset)
      let openingLine = lineEnd < 0 ? page.normalized.slice(blockStart.offset) : page.normalized.slice(blockStart.offset, lineEnd)
      let bodyStart: BufferedTextPosition = lineEnd < 0
        ? { page: blockStart.page, offset: page.normalized.length }
        : { page: blockStart.page, offset: lineEnd + 1 }
      if (lineEnd < 0) {
        for (let i = pages.indexOf(page) + 1; i < pages.length; i++) {
          const next = pages[i]
          const nextBreak = next.normalized.indexOf('\n')
          if (nextBreak >= 0) {
            openingLine += next.normalized.slice(0, nextBreak)
            bodyStart = { page: next.disk.index, offset: nextBreak + 1 }
            break
          }
          openingLine += next.normalized
          bodyStart = { page: next.disk.index, offset: next.normalized.length }
        }
      }
      const opener = parseFenceOpener(openingLine)
      return opener ? { opener, blockStart, bodyStart } : null
    }

    const needsPriorSeed = firstIndex > 0 && !!context?.openingFence
    const seed = this._contextOpeningSeed(context)
    if (needsPriorSeed && !seed) return null
    const prefixEnd = target.kind === 'prefix' ? (range?.startOffset ?? 0) : (range?.endOffset ?? this._sourceLength())
    return findOpeningFenceAtPrefix(fencePages, prefixEnd, seed)
  }

  private async _resolveFenceOpenerAsync(
    target: FenceTarget,
    range: MarkdownViewportRange | undefined,
    context: BufferedMarkdownContext | undefined,
    state: {
      file: IFileState
      first: LargeFilePage
      patches: ReadonlyMap<number, MarkdownEdit>
      memory: MemoryMarkdownBuffer | undefined
      snapshot: string | undefined
      current: () => boolean
    }
  ): Promise<ResolvedFenceOpener | null> {
    const sync = this._resolveFenceOpenerSync(target, range, context)
    if (sync) return sync
    const firstIndex = this._pages[0]?.disk.index ?? 0
    if (firstIndex <= 0 || !context?.openingFence) return null
    const index = new MarkdownContextIndex(undefined, true)
    for (let pageNumber = 0; pageNumber < firstIndex;) {
      const batch = await this._readScanPages(state.file.id, pageNumber, state.first, state.memory, state.snapshot)
      if (!state.current()) return null
      for (const page of batch) {
        if (page.index >= firstIndex) break
        const edit = state.patches.get(page.index)
        const text = normalizePageText(edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
        index.addPage(text, false, page.index)
      }
      pageNumber += batch.length
    }
    const seed = index.activeFence
    if (!seed) return null
    const prefixEnd = target.kind === 'prefix' ? (range?.startOffset ?? 0) : (range?.endOffset ?? this._sourceLength())
    return findOpeningFenceAtPrefix(this._fencePages(this._pages), prefixEnd, seed)
  }

  private async _resolveFenceBoundsAsync(
    openerInfo: ResolvedFenceOpener,
    state: {
      file: IFileState
      first: LargeFilePage
      patches: ReadonlyMap<number, MarkdownEdit>
      memory: MemoryMarkdownBuffer | undefined
      snapshot: string | undefined
      current: () => boolean
    },
    startWindowPages: readonly Page[] = this._pages
  ): Promise<BufferedFenceBounds | null> {
    const { opener, blockStart, bodyStart } = openerInfo
    const count = state.first.count
    const lastLoaded = startWindowPages.at(-1)?.disk.index ?? -1
    const sync = resolveFenceBoundsInWindow(this._fencePages(startWindowPages), opener, blockStart, lastLoaded === count - 1, bodyStart)
    if (sync) return sync

    const firstLoaded = startWindowPages[0]?.disk.index ?? 0
    const resumeMidBody = bodyStart.page < firstLoaded
    const scanner = new FenceEndScanner(opener, blockStart, resumeMidBody ? bodyStart : undefined)
    let nextPage = resumeMidBody ? firstLoaded : blockStart.page
    let lineZeroClosedOnResumed = false

    for (const page of startWindowPages) {
      if (page.disk.index < nextPage) continue
      const offset = !resumeMidBody && page.disk.index === blockStart.page ? blockStart.offset : 0
      const found = scanner.feed(page.disk.index, page.normalized, offset)
      nextPage = page.disk.index + 1
      if (found) {
        if (resumeMidBody && found.bodyEnd === bodyStart &&
            (found.replaceEnd.page > bodyStart.page || found.replaceEnd.offset > bodyStart.offset)) {
          lineZeroClosedOnResumed = true
          break
        }
        return found
      }
    }

    if (lineZeroClosedOnResumed && firstLoaded > 0) {
      const previousBatch = await this._readScanPages(state.file.id, firstLoaded - 1, state.first, state.memory, state.snapshot)
      if (!state.current()) return null
      const prevPage = previousBatch[0]
      if (!prevPage || prevPage.index !== firstLoaded - 1) return null
      const edit = state.patches.get(prevPage.index)
      const prevNorm = normalizePageText(edit ? applyMarkdownEdits(prevPage.text, [edit]) : prevPage.text)
      const rescan = new FenceEndScanner(opener, blockStart, bodyStart)
      const prevFound = rescan.feed(prevPage.index, prevNorm, prevPage.index === bodyStart.page ? bodyStart.offset : 0)
      if (prevFound) return prevFound
      const firstPage = startWindowPages[0]
      const found = rescan.feed(firstPage.disk.index, firstPage.normalized, 0)
      if (found) return found
    }

    while (nextPage < count) {
      const batch = await this._readScanPages(state.file.id, nextPage, state.first, state.memory, state.snapshot)
      if (!state.current()) return null
      for (const page of batch) {
        const edit = state.patches.get(page.index)
        const text = normalizePageText(edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
        const offset = !resumeMidBody && page.index === blockStart.page ? blockStart.offset : 0
        const found = scanner.feed(page.index, text, offset)
        if (found) {
          if (found.blockEnd.page === page.index && found.blockEnd.offset >= text.length && page.index + 1 < count) {
            return { ...found, blockEnd: { page: page.index + 1, offset: 0 } }
          }
          return found
        }
      }
      nextPage += batch.length
    }
    return scanner.finish()
  }

  private _readFenceBodySync(bounds: BufferedFenceBounds): { status: 'ok'; text: string } | { status: 'limit' } | null {
    const pages = this._pages
    if (!pages.length) return null
    const firstIndex = pages[0].disk.index
    const lastIndex = pages[pages.length - 1].disk.index
    const range = fenceBodyRange(bounds)
    if (range.start.page < firstIndex || range.end.page > lastIndex) return null
    const parts: string[] = []
    let units = 0
    for (const page of pages) {
      if (page.disk.index < range.start.page) continue
      if (page.disk.index > range.end.page) break
      const start = page.disk.index === range.start.page ? range.start.offset : 0
      const end = page.disk.index === range.end.page ? range.end.offset : page.normalized.length
      if (start > end || end > page.normalized.length) return null
      const chunk = page.normalized.slice(start, end)
      units += chunk.length
      if (units > LARGE_FILE_CLIPBOARD_MAX_UNITS) return { status: 'limit' }
      parts.push(chunk)
    }
    return { status: 'ok', text: unformatFenceBody(parts.join(''), bounds.opener) }
  }

  private async _readFenceBodyAsync(
    bounds: BufferedFenceBounds,
    state: {
      file: IFileState
      first: LargeFilePage
      patches: ReadonlyMap<number, MarkdownEdit>
      memory: MemoryMarkdownBuffer | undefined
      snapshot: string | undefined
      current: () => boolean
    }
  ): Promise<{ status: 'ok'; text: string } | { status: 'limit' | 'stale' }> {
    const sync = this._readFenceBodySync(bounds)
    if (sync) return state.current() ? sync : { status: 'stale' }
    const range = fenceBodyRange(bounds)
    let cached: LargeFilePage[] = []
    const read = async(index: number) => {
      const inWindow = this._pages.find(page => page.disk.index === index)
      if (inWindow && state.current()) return inWindow.text
      while (!cached.length || cached[0].index > index || cached[cached.length - 1].index < index) {
        cached = await this._readScanPages(state.file.id, index, state.first, state.memory, state.snapshot)
        if (!state.current()) throw new Error('Selection changed during copy')
      }
      while (cached.length && cached[0].index < index) cached.shift()
      const page = cached.shift()
      if (!page || page.index !== index) throw new Error('Missing selection page')
      const edit = state.patches.get(index)
      return edit ? applyMarkdownEdits(page.text, [edit]) : page.text
    }
    let raw: string | null
    try {
      raw = await readBufferedTextRange(range, state.first.count, read, LARGE_FILE_CLIPBOARD_MAX_UNITS)
    } catch (error) {
      if (!state.current()) return { status: 'stale' }
      throw error
    }
    if (!state.current()) return { status: 'stale' }
    if (raw === null) return { status: 'limit' }
    return { status: 'ok', text: unformatFenceBody(raw, bounds.opener) }
  }

  resolveCodeBlockText(codeBlock: HTMLElement): Promise<string | null> | string | null | undefined {
    const file = this._file
    const editor = this.port.editor()
    if (!file || !editor || this._source || this.viewportComplete) return undefined
    editor.flush()
    if (!this._pages.length) return this._loading || this._seekTarget ? null : undefined
    const target = this._fenceTargetInContainer(codeBlock, this._syntheticFence, this._renderedRange, getMarkdownToStateOptions(editor.options))
    if (!target) return undefined
    if (this._loading || this._seekTarget) return null
    const patches = this._patches
    const version = this._chatVersion()
    return this._resolveCodeBlockTextForTarget(target, file, this._renderedRange, this._windowContext, () =>
      this._file === file && !this._source && this._patches === patches && this._chatVersion() === version
    )
  }

  private _resolveSourcePreviewCodeBlockText(
    codeBlock: HTMLElement, revision: number, synthetic: { opening: boolean; closing: boolean }
  ): Promise<string | null> | string | null | undefined {
    const file = this._file
    const editor = this.port.editor()
    if (!file || !editor || !this._source || this._sourceRevision !== revision) return null
    if (this.viewportComplete) return undefined
    if (!this._pages.length) return this._loading || this._seekTarget ? null : undefined
    const target = this._fenceTargetInContainer(codeBlock, synthetic, this._renderedRange, getMarkdownToStateOptions(editor.options))
    if (!target) return undefined
    if (this._loading || this._seekTarget) return null
    const patches = this._patches
    const version = this._chatVersion()
    return this._resolveCodeBlockTextForTarget(target, file, this._renderedRange, this._windowContext, () =>
      this._file === file && this._source && this._sourceRevision === revision &&
      this._patches === patches && this._chatVersion() === version
    )
  }

  private _resolveCodeBlockTextForTarget(
    target: FenceTarget,
    file: IFileState,
    range: MarkdownViewportRange | undefined,
    context: BufferedMarkdownContext | undefined,
    isCurrent: () => boolean
  ): Promise<string | null> | string | null {
    const first = this._pages[0]?.disk
    if (!first) return null
    const patches = this._patches
    const memory = this._memory
    const snapshot = this._snapshot
    const openerSync = this._resolveFenceOpenerSync(target, range, context)
    if (openerSync) {
      const endsDocument = this._pages[this._pages.length - 1].disk.index === first.count - 1
      const boundsSync = resolveFenceBoundsInWindow(
        this._fencePages(this._pages), openerSync.opener, openerSync.blockStart, endsDocument, openerSync.bodyStart
      )
      if (boundsSync) {
        const body = this._readFenceBodySync(boundsSync)
        if (body) {
          if (body.status === 'limit') {
            this.port.showClipboardLimit()
            return null
          }
          return body.text
        }
      }
    }
    const state = { file, first, patches, memory, snapshot, current: isCurrent }
    const startPages = this._pages
    return (async() => {
      try {
        const opener = openerSync ?? await this._resolveFenceOpenerAsync(target, range, context, state)
        if (!opener || !isCurrent()) return null
        const bounds = await this._resolveFenceBoundsAsync(opener, state, startPages)
        if (!bounds || !isCurrent()) return null
        const body = await this._readFenceBodyAsync(bounds, state)
        if (body.status === 'limit') {
          if (isCurrent()) this.port.showClipboardLimit()
          return null
        }
        return body.status === 'ok' ? body.text : null
      } catch (error) {
        if (isCurrent()) this.port.error(error)
        return null
      }
    })()
  }

  private async _crossCollapsedFence(direction: number, edgeInset: number, wheelHandoff?: WheelHandoff): Promise<void> {
    const file = this._file
    const range = this._renderedRange
    const first = this._pages[0]?.disk
    const last = this._pages.at(-1)?.disk
    if (!file || !range?.code || !first || !last) return
    const forward = direction > 0
    const adjacent = forward ? last.index : first.index
    const fallbackEdgeOffset = forward ? range.code.blockEnd : range.code.blockStart
    const fallbackPosition = this._sourcePosition(fallbackEdgeOffset, edgeInset)
    const context = this._windowContext
    const patches = this._patches
    const memory = this._memory
    const snapshot = this._snapshot
    const startPages = this._pages
    const epoch = ++this._epoch
    this._loading = true
    this._scrollLoadEpoch = epoch
    this._wheelHandoff = wheelHandoff
    const current = () => epoch === this._epoch && this._file === file && this._patches === patches
    const fallback = () => {
      if (!current() || !fallbackPosition) return
      void this.goTo(adjacent, 'anchor', false, 0, fallbackPosition, false, {
        trackScroll: false,
        scrollEdge: { position: fallbackPosition, direction, fromCappedCode: true, boundaryFallback: false },
        wheelHandoff
      })
    }
    try {
      const state = { file, first, patches, memory, snapshot, current }
      let target: BufferedTextPosition | undefined
      if (!forward) {
        const opener = await this._resolveFenceOpenerAsync({ kind: 'prefix' }, range, context, state)
        if (!current()) return
        target = opener?.blockStart
      } else {
        const openerTarget: FenceTarget = range.code.clippedStart || (range.code.index === 0 && !!context?.openingFence)
          ? { kind: 'prefix' }
          : { kind: 'local', localStart: range.code.blockStart - range.startOffset }
        const opener = await this._resolveFenceOpenerAsync(openerTarget, range, context, state)
        if (!current()) return
        if (opener) {
          const bounds = await this._resolveFenceBoundsAsync(opener, state, startPages)
          if (!current()) return
          if (bounds) {
            const end = bounds.blockEnd
            target = end
            // Advance an offset sitting at page EOF to offset 0 of the next page when one exists.
            if (end.page + 1 < first.count) {
              const endPage = startPages.find(page => page.disk.index === end.page)
              if (endPage && end.offset >= endPage.normalized.length) {
                target = { page: end.page + 1, offset: 0 }
              }
            }
          }
        }
      }
      if (!current()) return
      if (!target) {
        fallback()
        return
      }
      const destination: Anchor = { ...target, inset: edgeInset }
      void this.goTo(target.page, 'anchor', false, 0, destination, false, {
        trackScroll: false,
        scrollEdge: { position: target, direction, fromCappedCode: true, boundaryFallback: false },
        wheelHandoff
      })
    } catch {
      fallback()
    } finally {
      if (epoch === this._epoch) {
        this._loading = false
        this._scrollLoadEpoch = undefined
        this._wheelHandoff = undefined
      }
    }
  }

  async readForAiCopy(id: string, selection: string): Promise<string | undefined> {
    const file = this._file
    const first = this._pages[0]?.disk
    if (!file || file.id !== id || !first || this._loading || this._seekTarget) return
    const patches = this._patches
    const version = this._chatVersion()
    const scroll = this._scrollSelection
    if (scroll) return this.selectionForFind(id) || undefined
    const codeSelection = this._codeBlockSelection
    if (codeSelection) {
      const current = () => this._file === file && this._codeBlockSelection === codeSelection &&
        this._patches === patches && this._chatVersion() === version
      const bounds = codeSelection.bounds ?? (codeSelection.pending ? await codeSelection.pending : null)
      if (!bounds || !current()) return
      const body = await this._readFenceBodyAsync(bounds, {
        file, first, patches, memory: this._memory, snapshot: this._snapshot, current
      })
      if (body.status === 'limit') {
        if (current()) this.port.showClipboardLimit()
        return
      }
      return body.status === 'ok' ? body.text : undefined
    }
    const selected = this._documentRange
    if (!selected && selection) return selection
    const range = selected ?? {
      start: { page: 0, offset: 0 }, end: { page: first.count - 1, offset: BUFFERED_PAGE_END }
    }
    const current = () => this._file === file && this._documentRange === selected &&
      this._patches === patches && this._chatVersion() === version
    let pages: LargeFilePage[] = []
    const read = async(index: number) => {
      if (!pages.length) pages = await this._readScanPages(id, index, first, this._memory, this._snapshot)
      if (!current()) throw new Error('Selection changed during copy')
      const page = pages.shift()
      if (!page || page.index !== index) throw new Error('Missing selection page')
      const edit = patches.get(index)
      return edit ? applyMarkdownEdits(page.text, [edit]) : page.text
    }
    const text = await readBufferedTextRange(range, first.count, read, LARGE_FILE_CLIPBOARD_MAX_UNITS)
    if (!current()) return
    if (text === null) {
      this.port.showClipboardLimit()
      return
    }
    return text
  }

  selectionForFind(documentId: string): string {
    if (this._file?.id !== documentId || this._loading || this.port.sourceMode() !== this._source) return ''
    if (this._scrollSelection) {
      const { file, version, patches, content } = this._scrollSelection
      if (file !== this._file || version !== file.largeFileVersion || patches !== this._patches) return ''
      if ('source' in content) return content.source
      return this.port.editor()?.editor.clipboard.formatText(content.rendered).text ?? ''
    }
    const range = this._documentRange
    if (range) {
      const opener = this._codeBlockSelection?.bounds?.opener
      if (this._pages.length && this._containsRange(range)) {
        const visible = this._visibleRange(range)
        if (visible) {
          const raw = this._sourceSlice().slice(visible.start, visible.end)
          return opener ? unformatFenceBody(raw, opener) : raw
        }
      }
      return this._rangeText.get(range) ?? ''
    }
    if (this._source) return this.port.sourceSelection(this._sourceRevision)?.text ?? ''
    return this.hasLocalSelection() ? this.port.editor()?.getSelectedMarkdown() ?? '' : ''
  }

  hasLocalSelection(): boolean {
    if (!this._source) {
      const sel = document.getSelection()
      const owner = this.port.editor()?.domNode
      return !!sel && !sel.isCollapsed && !!owner && owner.contains(sel.anchorNode) && owner.contains(sel.focusNode)
    }
    return !!this.port.sourceSelection(this._sourceRevision)
  }

  private _pointerPosition(x: number, y: number): BufferedTextPosition | undefined {
    if (this._source) {
      const offset = this.port.sourcePointer(x, y)
      if (offset !== undefined) return this._sourcePosition((this._renderedRange?.startOffset ?? 0) + offset, 0)
      return
    }
    const editor = this.port.editor()
    const caret = document.caretPositionFromPoint?.(x, y)
    const selection = document.getSelection()
    if (!editor || !selection || !caret || !editor.domNode.contains(caret.offsetNode)) return
    selection.collapse(caret.offsetNode, caret.offset)
    const cursor = editor.getCursorOffset()?.focus
    return cursor ? this._renderedPosition(cursor) : undefined
  }

  private async _publishRange(range: BufferedTextRange): Promise<void> {
    const file = this._file
    const first = this._pages[0]?.disk
    if (!file || !first || !this.port.bufferedSelectionChanged) return
    const patches = this._patches
    const opener = this._codeBlockSelection?.bounds?.opener
    const current = () => this._file === file && this._documentRange === range && this._patches === patches
    let markdown = ''
    try {
      for (let index = range.start.page; index <= range.end.page && index < first.count;) {
        const pages = await this._readScanPages(file.id, index, first, this._memory, this._snapshot)
        if (!current()) return
        for (const page of pages) {
          const edit = patches.get(page.index)
          const source = normalizePageText(edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
          const start = page.index === range.start.page ? range.start.offset : 0
          const end = page.index === range.end.page ? range.end.offset : source.length
          markdown += source.slice(start, Math.min(end, start + selectionLimit + 1 - markdown.length))
          if (markdown.length > selectionLimit || page.index === range.end.page) {
            const formatted = opener ? unformatFenceBody(markdown, opener) : markdown
            if (formatted.length <= selectionLimit) this._rangeText.set(range, formatted)
            this.port.bufferedSelectionChanged(file.id, formatted.slice(0, selectionLimit), formatted.length > selectionLimit)
            return
          }
        }
        index += pages.length
      }
    } catch {
      if (current()) this.port.bufferedSelectionChanged(file.id, '')
    }
  }

  private _releaseRange(): void {
    this._scrollSelection = undefined
    this._codeBlockSelection = undefined
    this._documentRange = undefined
    this._documentRangeAnchor = undefined
    this._syncOffscreenCaret()
  }

  dismissRange(collapseSelection = false): void {
    if (!this.hasBufferedSelection) return
    const sourceCaret = collapseSelection && this._source ? this._visibleRange()?.end : undefined
    if (this._scrollSelection && this._file) this.port.clearSelectionCount(this._file.id)
    this._releaseRange()
    if (this._file) this.port.bufferedSelectionChanged?.(this._file.id, '')
    if (!collapseSelection) return
    this._compositionRange = undefined
    this.pointerUp()
    if (sourceCaret !== undefined) {
      this.port.selectSource(sourceCaret, sourceCaret)
    } else if (!this._source) {
      const editor = this.port.editor()
      const caret = editor?.getCursorOffset()?.focus
      if (editor && caret) editor.setCursorByOffset({ anchor: caret, focus: caret }, {
        preventScroll: true, preserveFocus: !editor.hasFocus()
      })
    }
  }

  private get _canSelectDocument(): boolean {
    return !!this._file && !!this._pages[0]?.disk.count && !this.viewportComplete
  }

  private _notifyDocumentSelection(editor: Muya, buffered: boolean): void {
    if (this._source) return
    if (!buffered) {
      const range = document.getSelection()
      if (!range || range.isCollapsed || !editor.domNode.contains(range.anchorNode) ||
        !editor.domNode.contains(range.focusNode)) return
      // Progressive select-all may have selected just a paragraph or a table.
      if (editor.options.selectAllBehavior === 'progressive' && !editor.isReadOnly) {
        const { scrollPage, selection } = editor.editor
        const text = selection.getTextSelection()
        if (!scrollPage || !text || selection.table.hasSelection ||
          text.anchor.block !== scrollPage.firstContentInDescendant() || text.anchor.offset !== 0 ||
          text.focus.block !== scrollPage.lastContentInDescendant() ||
          text.focus.offset !== text.focus.block.text.length) return
      }
    }
    editor.domNode.dispatchEvent(new Event('autumnmark:document-selected', { bubbles: true }))
  }

  selectAll(): void {
    this._codeBlockReplace = undefined
    const editor = this.port.editor()
    if (!this._canSelectDocument) {
      this.dismissRange()
      if (editor) {
        // With no live caret, a cached paragraph must not become the first step of Select All.
        if (editor.options.selectAllBehavior === 'progressive' && document.activeElement === document.body &&
          !document.getSelection()?.rangeCount && !editor.editor.selection.table.hasSelection) {
          editor.setSelection(null)
        }
        editor.selectAll()
        this._notifyDocumentSelection(editor, false)
      }
      return
    }
    if (this._source || this.hasBufferedSelection || document.activeElement === document.body) {
      this._selectDocument()
      return
    }
    if (editor && !editor.isReadOnly && editor.options.selectAllBehavior === 'progressive') {
      const target = this._activeClippedCodeBlock(editor)
      if (target) {
        this._selectClippedCodeBlock(editor, target)
        return
      }
    }
    editor?.selectAll(() => this._selectDocument())
  }

  private _activeClippedCodeBlock(editor: Muya): { block: NonNullable<ReturnType<Muya['editor']['selection']['getTextSelection']>>['anchor']['block']; target: FenceTarget } | null {
    if (this._loading || this._seekTarget || !this._pages.length) return null
    const selection = editor.editor.selection.getTextSelection()
    if (!selection || !selection.isSelectionInSameBlock || selection.anchor.block.blockName !== 'codeblock.content') return null
    const codeBlock = selection.anchor.block.domNode?.closest<HTMLElement>('.mu-code-block')
    if (!codeBlock) return null
    editor.flush()
    const target = this._fenceTargetInContainer(codeBlock, this._syntheticFence, this._renderedRange, getMarkdownToStateOptions(editor.options))
    return target ? { block: selection.anchor.block, target } : null
  }

  private _selectClippedCodeBlock(
    editor: Muya,
    { block, target }: { block: NonNullable<ReturnType<Muya['editor']['selection']['getTextSelection']>>['anchor']['block']; target: FenceTarget }
  ): void {
    const file = this._file
    const first = this._pages[0]?.disk
    if (!file || !first) return
    const patches = this._patches
    const version = file.largeFileVersion
    const range = this._renderedRange
    const context = this._windowContext
    const path = [...block.path]
    editor.setSelection({
      kind: SelectionType.TEXT,
      anchor: { path, offset: 0 },
      focus: { path, offset: block.text.length }
    }, { preventScroll: true })
    this._scrolledCaretEvicted = false

    const openerSync = this._resolveFenceOpenerSync(target, range, context)
    const endsDocument = this._pages[this._pages.length - 1].disk.index === first.count - 1
    const boundsSync = openerSync
      ? resolveFenceBoundsInWindow(this._fencePages(this._pages), openerSync.opener, openerSync.blockStart, endsDocument, openerSync.bodyStart)
      : null
    if (boundsSync) {
      const bodyRange = fenceBodyRange(boundsSync)
      this._codeBlockSelection = { file, version, patches, bounds: boundsSync }
      this._documentRangeAnchor = bodyRange.start
      this._documentRange = bodyRange
      this._syncOffscreenCaret()
      void this._publishRange(bodyRange)
      return
    }

    const selection: CodeBlockSelection = { file, version, patches }
    this._codeBlockSelection = selection
    const memory = this._memory
    const snapshot = this._snapshot
    const startPages = this._pages
    const current = () => this._file === file && this._codeBlockSelection === selection &&
      this._patches === patches && file.largeFileVersion === version
    const state = { file, first, patches, memory, snapshot, current }
    selection.pending = (async() => {
      try {
        const opener = openerSync ?? await this._resolveFenceOpenerAsync(target, range, context, state)
        if (!opener || !current()) return null
        const bounds = await this._resolveFenceBoundsAsync(opener, state, startPages)
        if (!bounds || !current()) return null
        selection.bounds = bounds
        selection.pending = undefined
        const bodyRange = fenceBodyRange(bounds)
        this._documentRangeAnchor = bodyRange.start
        this._documentRange = bodyRange
        this._syncOffscreenCaret()
        void this._publishRange(bodyRange)
        return bounds
      } catch (error) {
        if (current()) {
          this.dismissRange()
          this.port.error(error)
        }
        return null
      }
    })()
  }

  private _selectDocument(): void {
    if (this._scrollSelection || this._codeBlockSelection) this.dismissRange()
    const count = this._pages[0]?.disk.count
    if (!count) return
    this._documentRangeAnchor = { page: 0, offset: 0 }
    this._documentRange = { start: this._documentRangeAnchor, end: { page: count - 1, offset: BUFFERED_PAGE_END } }
    this._paintRange()
    const editor = this.port.editor()
    if (editor) this._notifyDocumentSelection(editor, true)
  }

  ownsSelectionTarget(target: EventTarget | null): boolean {
    const owner = this._source ? this.port.sourceScroller() : this.port.editor()?.domNode
    if (!owner || owner.closest('[inert]')) return false
    const scrollbar = owner.closest('.container')?.querySelector('.large-file-scroll-control')
    const belongs = (node: EventTarget | null) => node === document.body || (node instanceof Node &&
      (scrollbar?.contains(node) || (owner.contains(node) && !isNestedEditorControl(node))))
    if (!belongs(target) || !belongs(document.activeElement)) return false
    const sel = document.getSelection()
    return !sel || sel.isCollapsed || (belongs(sel.anchorNode) && belongs(sel.focusNode))
  }

  private _captureScrollSelection(file: IFileState, editor: Muya): ScrollSelection | undefined {
    if (this.hasBufferedSelection || this._scrolledCaretEvicted || this._pointerSelection || this._composition || this.viewportComplete ||
        (!this._source && !this.hasLocalSelection()) || !this.ownsSelectionTarget(document.activeElement)) return
    const identity = { file, version: file.largeFileVersion, patches: this._patches }
    if (this._source) {
      const local = this.port.sourceSelection(this._sourceRevision)
      if (!local || local.anchor === local.focus || !local.text) return
      const start = this._renderedRange?.startOffset ?? 0
      const anchor = this._sourcePosition(start + local.anchor, 0)
      const focus = this._sourcePosition(start + local.focus, 0)
      const points = anchor && focus ? { anchor, focus } : undefined
      return { ...identity, content: { source: local.text }, points }
    }
    const rendered = editor.editor.clipboard.captureText()
    if (!rendered?.length) return
    const cursor = editor.getCursorOffset()
    const points = cursor ? this._renderedSelection(cursor, this._viewportTextMap(true)) : undefined
    return { ...identity, content: { rendered }, points }
  }

  private _adoptScrollSelection(selection: ScrollSelection): void {
    this._scrollSelection = selection
    this._sourceSelection = undefined
    // A synthetic fence or table header can be copied but has no editable source span.
    if (!selection.points) return
    const { anchor, focus } = selection.points
    if (anchor.page === focus.page && anchor.offset === focus.offset) return
    const forward = anchor.page < focus.page || (anchor.page === focus.page && anchor.offset < focus.offset)
    this._documentRangeAnchor = anchor
    this._documentRange = forward ? { start: anchor, end: focus } : { start: focus, end: anchor }
  }

  private _hideCaret(hidden: boolean): void {
    this.port.editor()?.domNode.closest('.document-body')?.toggleAttribute('data-offscreen-selection', hidden)
  }

  private _syncOffscreenCaret(): void {
    const hidden = this._scrolledCaretEvicted ||
      ((!!this._scrollSelection || !!this._codeBlockSelection?.bounds) && !this._visibleRange())
    this._hideCaret(hidden)
  }

  private _containsRange(range: BufferedTextRange): boolean {
    const first = this._pages[0].disk.index
    const last = this._pages[this._pages.length - 1].disk.index
    return range.start.page >= first && (range.end.page <= last || (range.end.page === last + 1 && range.end.offset === 0)) &&
      this._sourceOffset(range.start) >= (this._renderedRange?.startOffset ?? 0) &&
      this._sourceOffset(range.end) <= (this._renderedRange?.endOffset ?? this._sourceLength())
  }

  private _sourceProjection(): { start: number; end: number } | undefined {
    const range = this._documentRange
    const visible = this._visibleRange(range)
    this._hideCaret(!visible)
    if (!visible || !range) return
    const { start, end } = visible
    const local = this._documentRangeAnchor === range.end ? { start: end, end: start } : visible
    if (this._containsRange(range)) {
      this._releaseRange()
      this.rememberSourceSelection(this._sourceRevision, local.start, local.end)
    }
    return local
  }

  private _visibleRange(selection = this._documentRange): { start: number; end: number } | undefined {
    if (!selection) return
    const startOffset = this._renderedRange?.startOffset ?? 0
    const endOffset = this._renderedRange?.endOffset ?? this._sourceLength()
    const limit = (position: BufferedTextPosition) => Math.max(0, Math.min(this._sourceOffset(position), endOffset) - startOffset)
    const start = limit(selection.start)
    const end = limit(selection.end)
    if ((this._scrollSelection || this._codeBlockSelection) && start >= end) return
    return { start, end }
  }

  private _sourceSlice(): string {
    return this._pages.map(page => page.normalized).join('').slice(this._renderedRange?.startOffset, this._renderedRange?.endOffset)
  }

  private _mountedSelectedCodeContent(editor: Muya, bounds: BufferedFenceBounds) {
    const range = this._renderedRange
    const fence = this._fenceIdentity(range, this._pages, this._windowContext)
    if (!range?.code || !fence || fence.page !== bounds.blockStart.page || fence.offset !== bounds.blockStart.offset) return null
    const rootBlock = editor.editor.scrollPage?.queryBlock([range.code.index - range.first])
    const content = rootBlock?.isParent() ? rootBlock.lastContentInDescendant() : rootBlock
    return content?.isContent() && content.blockName === 'codeblock.content' ? content : null
  }

  private _paintRange(range = this._documentRange, includeEndInsertion = true): void {
    if (range) this._scrolledCaretEvicted = false
    if (range && range === this._documentRange && !this._pointerSelection && !this._scrollSelection) void this._publishRange(range)
    const selection = this._visibleRange(range)
    this._syncOffscreenCaret()
    if (!selection || !range) return
    if (this._source) {
      this.port.selectSource(selection.start, selection.end)
      return
    }
    const editor = this.port.editor()
    if (!editor) return
    const preserveFocus = document.activeElement !== document.body && !editor.hasFocus()
    const codeContent = this._codeBlockSelection?.bounds
      ? this._mountedSelectedCodeContent(editor, this._codeBlockSelection.bounds)
      : null
    if (codeContent) {
      const path = [...codeContent.path]
      editor.setSelection({
        kind: SelectionType.TEXT,
        anchor: { path, offset: 0 },
        focus: { path, offset: codeContent.text.length }
      }, { preventScroll: true, preserveFocus })
      return
    }
    const map = this._viewportTextMap()
    const baseline = this._renderedMarkdown()
    const endpoint = (offset: number, end = false) => {
      const rendered = map.renderedOffset(offset, end)
      if (rendered === 0) return 'start'
      if (rendered === baseline.length) return 'end'
      return textCursor(baseline, rendered)
    }
    const start = endpoint(selection.start)
    const end = endpoint(selection.end, !this._scrollSelection && includeEndInsertion)
    const backward = this._scrollSelection && this._documentRangeAnchor === range.end
    const restored = editor.setCursorByOffset({
      anchor: backward ? end : start, focus: backward ? start : end
    }, { preventScroll: true, preserveFocus })
    if (restored && this._scrollSelection && !preserveFocus && this._containsRange(range)) this._releaseRange()
  }

  private _selectionOrigin(): BufferedTextPosition | undefined {
    if (this._source) return this._sourceSelection?.anchor ?? this._sourceAnchor
    const caret = this._scrolledCaretEvicted ? undefined : this.port.editor()?.getCursorOffset()?.anchor
    return caret ? this._renderedPosition(caret) : this._captureAnchor()
  }

  private _renderedPosition(caret: { line: number; ch: number }): Anchor | undefined {
    return this._viewportTextMap().documentPosition(caret)
  }

  private _renderedSelection(cursor: ReturnType<Muya['getCursorOffset']> | undefined, captured?: ReturnType<LargeFileViewport['_viewportTextMap']>): SourceSelection | undefined {
    if (!cursor?.anchor || !cursor.focus) return
    const map = captured ?? this._viewportTextMap()
    const anchor = map.documentPosition(cursor.anchor)
    const focus = cursor.anchor.line === cursor.focus.line && cursor.anchor.ch === cursor.focus.ch ? anchor : map.documentPosition(cursor.focus)
    if (anchor && focus) return { anchor, focus }
  }

  private _viewportTextMap(requireExact = false) {
    const pages = this._pages
    const origin = this._renderedRange?.startOffset ?? 0
    const source = this._sourceSlice()
    const rendered = this._renderedMarkdown()
    const map = viewportTextOffsets(source, rendered, this._syntheticTable, this._syntheticList, this._syntheticFence)
    return {
      renderedOffset: map.renderedOffset,
      documentPosition: (caret: { line: number; ch: number }) => {
        let offset = 0
        for (let line = 0; line < caret.line; line++) {
          const newline = rendered.indexOf('\n', offset)
          if (newline < 0) return
          offset = newline + 1
        }
        const renderedOffset = offset + caret.ch
        const local = map.sourceOffset(renderedOffset)
        if (requireExact && local !== undefined && map.renderedOffset(local) !== renderedOffset) return
        if (local !== undefined) return this._sourcePosition(origin + local, 0, pages)
      }
    }
  }

  private _extendRange(end: boolean, page: number): void {
    this._codeBlockReplace = undefined
    const anchor = this._documentRangeAnchor ?? this._selectionOrigin()
    if (this._scrollSelection || this._codeBlockSelection) this.dismissRange()
    if (!anchor) return
    const boundary = { page, offset: end ? BUFFERED_PAGE_END : 0 }
    const previous = { range: this._documentRange, anchor: this._documentRangeAnchor }
    this._documentRangeAnchor = anchor
    this._documentRange = end ? { start: anchor, end: boundary } : { start: boundary, end: anchor }
    this._goToBoundary(page, end, previous)
  }

  private _goToBoundary(page: number, end: boolean, previousSelection?: Seek['previousSelection']): void {
    this._seekTarget = { page, fraction: end ? 1 : 0, atEnd: end, focus: true, previousSelection }
    this.finishSeek()
  }

  private _copyScrollSelection(event: ClipboardEvent, snapshot: ScrollSelection): void {
    event.preventDefault()
    event.stopImmediatePropagation()
    const { file, version, patches, content } = snapshot
    const range = this._documentRange
    if (file !== this._file || version !== file.largeFileVersion || patches !== this._patches) {
      this.dismissRange()
      return
    }
    const payload = 'source' in content
      ? { text: documentVideos(file.id).externalText(content.source), html: '' }
      : this.port.editor()?.editor.clipboard.formatText(content.rendered)
    if (!payload?.text) return
    if (payload.text.length + payload.html.length > LARGE_FILE_CLIPBOARD_MAX_UNITS) {
      this.port.showClipboardLimit()
      return
    }
    if (event.type === 'cut') {
      if (!range || !this.canCutSelection) return
      void window.electron.clipboard.writeText(payload.text).then(async written => {
        if (!written) throw new Error('Could not write text to the clipboard.')
        if (snapshot === this._scrollSelection && this._patches === patches && file.largeFileVersion === version &&
          range === this._documentRange && this.canCutSelection) await this._replaceRange(range, '')
      }).catch(error => { if (file === this._file) this.port.error(error) })
      return
    }
    if (payload.html) event.clipboardData?.setData('text/html', payload.html)
    event.clipboardData?.setData('text/plain', payload.text)
  }

  async pastePlainText(read: () => Promise<string | null>): Promise<void> {
    const codeSelection = this._codeBlockSelection
    const range = this._documentRange
    const file = this._file
    if ((!range && !codeSelection) || !file || !this.canCutSelection || !this.ownsSelectionTarget(document.activeElement)) return
    const patches = this._patches
    const version = file.largeFileVersion
    const text = await read()
    if (!text || this._file !== file || version !== file.largeFileVersion || patches !== this._patches ||
        !this.canCutSelection || !this.ownsSelectionTarget(document.activeElement)) return
    if (text.length > LARGE_FILE_CLIPBOARD_MAX_UNITS) {
      this.port.showPasteLimit()
      return
    }
    if (codeSelection) {
      if (this._codeBlockSelection !== codeSelection) return
      await this._replaceCodeBlockSelection(codeSelection, text)
    } else if (range && range === this._documentRange) {
      await this._replaceRange(range, text)
    }
  }

  private _copyCodeBlockSelection(event: ClipboardEvent, selection: CodeBlockSelection): void {
    const file = this._file
    const first = this._pages[0]?.disk
    if (!file || !first) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const patches = this._patches
    const version = file.largeFileVersion
    const memory = this._memory
    const snapshot = this._snapshot
    const isCut = event.type === 'cut'
    const current = () => this._file === file && this._codeBlockSelection === selection &&
      this._patches === patches && file.largeFileVersion === version
    void (async() => {
      try {
        const bounds = selection.bounds ?? (selection.pending ? await selection.pending : null)
        if (!bounds || !current()) return
        const body = await this._readFenceBodyAsync(bounds, { file, first, patches, memory, snapshot, current })
        if (body.status !== 'ok') {
          if (body.status === 'limit') this.port.showClipboardLimit()
          return
        }
        const payload = documentVideos(file.id).externalText(body.text)
        const written = await window.electron.clipboard.writeText(payload)
        if (!written) throw new Error('Could not write text to the clipboard.')
        if (isCut && current() && !file.readOnly && !viewportEditingLocked(file)) {
          await this._replaceCodeBlockSelection(selection, '')
        }
      } catch (error) {
        if (this._file === file) this.port.error(error)
      }
    })()
  }

  private _findMountedCodeContent(editor: Muya, blockStart: BufferedTextPosition) {
    const scrollPage = editor.editor.scrollPage
    if (!scrollPage) return null
    type BlockNode = NonNullable<ReturnType<typeof scrollPage.queryBlock>>
    type ContentNode = Extract<BlockNode, { text: string; replaceTextRange: (start: number, end: number, text: string) => void; setCursor: (begin: number, end: number, needUpdate?: boolean) => void }>
    const collectCodeContents = (node: BlockNode, out: ContentNode[]): void => {
      if (node.isContent()) {
        if (node.blockName === 'codeblock.content') out.push(node as ContentNode)
        return
      }
      if (node.isParent()) {
        node.forEach(child => collectCodeContents(child as BlockNode, out))
      }
    }
    const range = this._renderedRange
    if (range?.code) {
      const fence = this._fenceIdentity(range, this._pages, this._windowContext)
      if (fence && fence.page === blockStart.page && fence.offset === blockStart.offset) {
        const rootBlock = scrollPage.queryBlock([range.code.index - range.first])
        if (rootBlock) {
          const content = rootBlock.isParent() ? rootBlock.lastContentInDescendant() : rootBlock
          if (content?.isContent() && content.blockName === 'codeblock.content') return content as ContentNode
        }
      }
    }
    const pos = this._positionAt(blockStart)
    if (!pos) return null
    const rootBlock = scrollPage.queryBlock([pos.index])
    if (!rootBlock) return null
    const contents: ContentNode[] = []
    collectCodeContents(rootBlock, contents)
    if (!contents.length) return null
    if (contents.length === 1) return contents[0]
    const containerOffset = this._sourceOffset(pos)
    const targetOffset = this._sourceOffset(blockStart)
    const windowMarkdown = this._pages.map(page => page.normalized).join('')
    const prefix = windowMarkdown.slice(containerOffset, Math.max(containerOffset, targetOffset))
    const codeIndex = prefix
      ? countCodeBlocksInState(parseMarkdownWithSourceOffsets(prefix, getMarkdownToStateOptions(editor.options)).state)
      : 0
    return contents[Math.min(codeIndex, contents.length - 1)] ?? contents[0]
  }

  private _restoreCodeBlockCaret(
    blockStart: BufferedTextPosition, queued: QueuedCodeEdit[]
  ): void {
    const editor = this.port.editor()
    if (!editor || this._source) return
    const content = this._findMountedCodeContent(editor, blockStart)
    if (!content) return
    this._scrolledCaretEvicted = false
    this._caretScrollEpoch = undefined
    this._syncOffscreenCaret()
    let caretOffset = content.text.length
    if (queued.length) {
      let deleteBack = 0
      let deleteForward = 0
      let pendingInsert = ''
      for (const op of queued) {
        if (op.kind === 'insert') {
          pendingInsert += normalizePageText(op.text)
        } else if (op.kind === 'backspace') {
          if (pendingInsert.length) {
            pendingInsert = dropLastCodePoint(pendingInsert)
          } else if (deleteBack < caretOffset) {
            const remain = content.text.slice(0, caretOffset - deleteBack)
            deleteBack += remain.length - dropLastCodePoint(remain).length
          }
        } else if (op.kind === 'delete') {
          const rest = content.text.slice(caretOffset + deleteForward)
          if (rest.length) {
            const first = rest.charCodeAt(0)
            deleteForward += first >= 0xd800 && first <= 0xdbff && rest.length >= 2 ? 2 : 1
          }
        }
      }
      const start = caretOffset - deleteBack
      const end = caretOffset + deleteForward
      if (start !== end || pendingInsert.length) {
        content.replaceTextRange(start, end, pendingInsert)
        caretOffset = start + pendingInsert.length
        editor.domNode.focus({ preventScroll: true })
        content.setCursor(caretOffset, caretOffset, true)
        editor.flush()
        return
      }
    }
    editor.domNode.focus({ preventScroll: true })
    editor.setSelection({
      kind: SelectionType.TEXT,
      anchor: { path: [...content.path], offset: caretOffset },
      focus: { path: [...content.path], offset: caretOffset }
    }, { preventScroll: true })
  }

  private async _replaceCodeBlockSelection(selection: CodeBlockSelection, text: string): Promise<boolean> {
    const file = this._file
    if (!file || file.readOnly || viewportEditingLocked(file)) return false
    if (this._codeBlockReplace && this._codeBlockReplace.file === file && this._codeBlockReplace.selection === selection) {
      this._codeBlockReplace.queue.push(text ? { kind: 'insert', text } : { kind: 'backspace' })
      return true
    }
    const patches = this._patches
    const version = file.largeFileVersion
    const replace: CodeBlockReplace = { file, selection, queue: [] }
    this._codeBlockReplace = replace
    const current = () => this._file === file && this._codeBlockSelection === selection &&
      this._codeBlockReplace === replace && this._patches === patches &&
      file.largeFileVersion === version && !file.readOnly && !viewportEditingLocked(file)
    try {
      const bounds = selection.bounds ?? (selection.pending ? await selection.pending : null)
      if (!bounds || !current()) return false
      let nextText = normalizePageText(text)
      while (replace.queue.length) {
        const queued = replace.queue.shift()
        if (!queued) continue
        if (queued.kind === 'insert') nextText += normalizePageText(queued.text)
        else if (queued.kind === 'backspace') nextText = dropLastCodePoint(nextText)
      }
      const lineEnding = file.lineEnding === 'crlf' ? 'crlf' : 'lf'
      const needsTrailingNewline = bounds.closedByFence || bounds.hadTrailingNewline
      const replacement = formatFenceReplacement(nextText, bounds.opener, lineEnding, needsTrailingNewline)
      const replaceRange: BufferedTextRange = { start: bounds.bodyStart, end: bounds.replaceEnd }
      const insertedBodyNormalized = nextText
        ? (bounds.opener.linePrefix
          ? nextText.split('\n').map(line => bounds.opener.linePrefix + line).join('\n')
          : nextText)
        : ''
      const target: BufferedTextPosition = insertedBodyNormalized
        ? { page: bounds.bodyStart.page, offset: bounds.bodyStart.offset + insertedBodyNormalized.length }
        : bounds.bodyStart
      const replaced = await this._editDocument(
        { kind: 'range', range: replaceRange, replacement },
        false,
        undefined,
        { target, snapshotToEnd: !!nextText }
      )
      if (!replaced) return false
      if (selection === this._codeBlockSelection) this.dismissRange()
      if (this._compositionRange && typeof this._compositionRange === 'object' &&
          this._compositionRange.kind === 'code' && this._compositionRange.selection === selection) {
        this._compositionRange = undefined
      }
      if (this._file === file && this._codeBlockReplace === replace) {
        this._restoreCodeBlockCaret(bounds.blockStart, replace.queue.splice(0))
      }
      return true
    } finally {
      if (this._codeBlockReplace === replace) this._codeBlockReplace = undefined
    }
  }

  clipboard(event: ClipboardEvent): void {
    const codeSelection = this._codeBlockSelection
    const range = this._documentRange
    const file = this._file
    if (!file || isNestedEditorControl(event.target) || (this.hasBufferedSelection && !this.ownsSelectionTarget(event.target))) return
    if (this._scrollSelection && event.type !== 'paste') {
      this._copyScrollSelection(event, this._scrollSelection)
      return
    }
    if (codeSelection && event.type !== 'paste') {
      this._copyCodeBlockSelection(event, codeSelection)
      return
    }
    if (event.type === 'paste') {
      if ((this._scrollSelection && !this.canCutSelection) || this._scrolledCaretEvicted) {
        event.preventDefault()
        event.stopImmediatePropagation()
        return
      }
      if (file.readOnly) return
      const text = event.clipboardData?.getData('text/plain') ?? ''
      const hasRange = !!range || !!codeSelection || !!this._codeBlockReplace
      const htmlUnits = hasRange || text.length > LARGE_FILE_CLIPBOARD_MAX_UNITS ? 0 :
        event.clipboardData?.getData('text/html').length ?? 0
      const tooLarge = text.length + htmlUnits > LARGE_FILE_CLIPBOARD_MAX_UNITS
      if (!hasRange && !tooLarge) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (tooLarge) this.port.showPasteLimit()
      else if (this._codeBlockReplace && text) this._codeBlockReplace.queue.push({ kind: 'insert', text })
      else if (codeSelection && text) void this._replaceCodeBlockSelection(codeSelection, text)
      else if (range && text) void this._replaceRange(range, text)
      return
    }
    if (!range) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const memory = this._memory
    const draft = file.largeFileEdits ?? ''
    const patches = this._patches
    const copy = memory
      ? memory.readRange(range, patches, LARGE_FILE_CLIPBOARD_MAX_UNITS).then(async(text) => {
        if (text === null) return false
        const written = await window.electron.clipboard.writeText(text)
        if (!written) throw new Error('Could not write text to the clipboard.')
        return true
      })
      : ipc().invoke('mt::large-file::copy-range', file.id, draft, range)
    void copy.then(async(copied) => {
      if (this._file !== file) return
      if (!copied) {
        this.port.showClipboardLimit()
        return
      }
      if (event.type === 'cut' && this._patches === patches && this._documentRange === range && !file.readOnly) {
        await this._replaceRange(range, '')
      }
    }).catch(error => { if (file === this._file) this.port.error(error) })
  }

  beforeInput(event: InputEvent): void {
    if (this._file?.bufferedViewportStatus) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    if (isNestedEditorControl(event.target)) return
    const { inputType } = event
    if (this._composition) return
    if (this._codeBlockReplace) {
      if (!inputType.startsWith('insert') && !inputType.startsWith('delete')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (inputType === 'insertFromPaste' || inputType === 'deleteByCut' || inputType.includes('Composition')) return
      const text = inputType === 'insertParagraph' || inputType === 'insertLineBreak' ? '\n' : event.data
      if (text !== null) this._codeBlockReplace.queue.push({ kind: 'insert', text })
      else if (inputType.startsWith('deleteContentForward')) this._codeBlockReplace.queue.push({ kind: 'delete' })
      else if (inputType.startsWith('delete')) this._codeBlockReplace.queue.push({ kind: 'backspace' })
      return
    }
    if (this._scrolledCaretEvicted && (inputType.startsWith('insert') || inputType.startsWith('delete'))) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    this._beginEditing()
    if (this._scrollSelection && !this.canCutSelection) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    const codeSelection = this._codeBlockSelection
    const range = this._documentRange
    if ((!range && !codeSelection) || this._compositionRange) return
    if (!inputType.startsWith('insert') && !inputType.startsWith('delete')) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (inputType === 'insertFromPaste' || inputType === 'deleteByCut') return
    const text = inputType === 'insertParagraph' || inputType === 'insertLineBreak' ? '\n' : event.data
    if (text !== null) {
      if (codeSelection) void this._replaceCodeBlockSelection(codeSelection, text)
      else if (range) void this._replaceRange(range, text)
    } else if (inputType.startsWith('delete')) {
      if (codeSelection) void this._replaceCodeBlockSelection(codeSelection, '')
      else if (range) void this._replaceRange(range, '')
    }
  }

  private _replacementText(text: string): string {
    return normalizePageText(text).replaceAll('\n', this._file?.lineEnding === 'crlf' ? '\r\n' : '\n')
  }

  private async _replaceRange(range: BufferedTextRange, text: string): Promise<boolean> {
    const replacement = this._replacementText(text)
    const replaced = await this._editDocument({ kind: 'range', range, replacement })
    if (replaced && range === this._documentRange) this.dismissRange()
    return replaced
  }

  replaceAll(query: string, replacement: string, caseSensitive: boolean, wholeWord: boolean, regexp: boolean): Promise<boolean> {
    if (this._source && !regexp && query.length <= LARGE_FILE_SEARCH_CHARS) {
      return this._editDocument({ kind: 'replace', query, replacement: this._replacementText(replacement), caseSensitive, wholeWord }, true)
    }
    return this._editDocument(signal => this._prepareReplacement(query, replacement, caseSensitive, wholeWord, regexp, signal), true)
  }

  private async _prepareReplacement(
    query: string, replacement: string, caseSensitive: boolean, wholeWord: boolean, regexp: boolean, signal: AbortSignal
  ): Promise<BufferedEditRequest> {
    const file = this._file
    const editor = this.port.editor()
    const first = this._pages[0]?.disk
    if (!file || !editor || !first) throw new Error('The selected document is unavailable')
    const memory = this._memory
    const patches = this._patches
    const snapshot = this._snapshot
    performance.mark('mt:buffered-replace:begin')
    const worker = new Worker(new URL('../../services/bufferedReplace.worker.ts', import.meta.url))
    let journal: string | undefined
    let submitted = false
    let units = 0
    let readMs = 0
    let workerMs = 0
    let parseMs = 0
    let journalMs = 0
    const inline: MarkdownEdit[] = []
    const appendJournal = async(edits: MarkdownEdit[]): Promise<void> => {
      if (!journal) throw new Error('Missing replacement journal')
      for (let start = 0; start < edits.length; start += 4096) {
        signal.throwIfAborted()
        const started = performance.now()
        await ipc().invoke('mt::large-file::append-edit-journal', file.id, journal, edits.slice(start, start + 4096))
        journalMs += performance.now() - started
      }
    }
    const accept = async(response: Exclude<BufferedReplaceResponse, { error: string }>): Promise<void> => {
      if (!('edits' in response)) return
      parseMs += response.parseMs
      if (!response.edits.length) return
      if (journal) {
        await appendJournal(response.edits)
        return
      }
      for (const edit of response.edits) units += JSON.stringify(edit).length + 1
      if (units <= LARGE_FILE_RECOVERY_CHARS) {
        for (const edit of response.edits) inline.push(edit)
        return
      }
      if (memory) throw new Error('The replacement exceeds the recovery budget of this unsaved document')
      journal = crypto.randomUUID()
      performance.mark('mt:buffered-replace:journal')
      await appendJournal(inline)
      inline.length = 0
      await appendJournal(response.edits)
    }
    const send = async(request: BufferedReplaceRequest): Promise<Exclude<BufferedReplaceResponse, { error: string }>> => {
      signal.throwIfAborted()
      const started = performance.now()
      let cancel: () => void = () => {}
      try {
        return await new Promise((resolve, reject) => {
          cancel = () => reject(signal.reason)
          signal.addEventListener('abort', cancel, { once: true })
          worker.onmessage = (event: MessageEvent<BufferedReplaceResponse>) => {
            if ('error' in event.data) {
              const message = event.data.error === 'block-too-large' ? this.port.replaceBlockLimit() :
                event.data.error === 'ambiguous-capture' ? this.port.ambiguousCapture() : event.data.error
              reject(new Error(message))
            }
            else resolve(event.data)
          }
          worker.onerror = event => reject(new Error(event.message || 'The replacement worker stopped'))
          worker.postMessage(request)
        })
      } finally {
        signal.removeEventListener('abort', cancel)
        workerMs += performance.now() - started
      }
    }
    try {
      await send({
        type: 'begin', query, replacement, caseSensitive, wholeWord, regexp, sourceMode: this._source, crlf: file.lineEnding === 'crlf',
        options: getMarkdownToStateOptions(editor.options)
      })
      let percent = 0
      let batch = ''
      let batchPages = 0
      let pagesPerParse = 1
      for (let index = 0; index < first.count;) {
        signal.throwIfAborted()
        const started = performance.now()
        const pages = memory ? memory.pages(index, LARGE_FILE_SCAN_PAGES) :
          await ipc().invoke('mt::large-file::pages', file.id, index, LARGE_FILE_SCAN_PAGES, snapshot)
        readMs += performance.now() - started
        signal.throwIfAborted()
        if (!pages.length) throw new Error('The source changed during replacement')
        for (const page of pages) {
          if (page.index !== index || page.version !== first.version) throw new Error('The source changed during replacement')
          const patch = patches.get(index++)
          batch += normalizePageText(patch ? applyMarkdownEdits(page.text, [patch]) : page.text)
          batchPages++
          if (batchPages === pagesPerParse) {
            const response = await send({ type: 'page', text: batch })
            await accept(response)
            // A block can span many pages. Accumulate more input before parsing its unfinished tail again.
            pagesPerParse = 'completed' in response && !response.completed ? Math.min(pagesPerParse * 2, LARGE_FILE_SCAN_PAGES) : 1
            batch = ''
            batchPages = 0
          }
        }
        signal.throwIfAborted()
        const progress = Math.min(99, Math.floor(100 * index / first.count))
        if (progress !== percent) {
          percent = progress
          this.port.replacing(file, { phase: 'scan', percent })
        }
      }
      if (batchPages) await accept(await send({ type: 'page', text: batch }))
      await accept(await send({ type: 'prepare' }))
      for (const [stage, duration] of [['read', readMs], ['worker', workerMs], ['parse', parseMs], ['journal-write', journalMs]] as const)
        performance.measure(`mt:buffered-replace:${stage}`, { end: performance.now(), duration })
      performance.mark('mt:buffered-replace:matches-ready')
      if (journal) {
        submitted = true
        return { kind: 'journal', token: journal }
      }
      return { kind: 'source-edits', edits: inline }
    } finally {
      worker.terminate()
      if (journal && !submitted) void ipc().invoke('mt::large-file::discard-edit-journal', file.id, journal).catch(() => {})
    }
  }

  cancelDocumentEdit(): void {
    const operation = this._documentEdit
    if (!operation || operation.committing) return
    this._documentEdit = undefined
    operation.controller.abort()
    if (operation.replacement) this.port.replacing(operation.file)
    if (!operation.memory) void ipc().invoke('mt::large-file::cancel-edit', operation.file.id).catch(() => {})
  }

  private async _editDocument(
    input: BufferedEditRequest | ((signal: AbortSignal) => Promise<BufferedEditRequest>), replacement = false,
    onApplied?: (result: Extract<BufferedEditResult, { status: 'ready' | 'snapshot' }>) => void,
    options?: { target?: BufferedTextPosition; snapshotToEnd?: boolean }
  ): Promise<boolean> {
    const file = this._file
    if (!file || file.readOnly || viewportEditingLocked(file) || !this._pages.length) return false
    if (this._documentEdit?.committing) return false
    this.port.editor()?.flush()
    this.cancelDocumentEdit()
    const memory = this._memory
    const patches = this._patches
    const version = file.largeFileVersion
    const operation = { file, controller: new AbortController(), memory: !!memory, replacement, committing: false }
    this._documentEdit = operation
    if (replacement) this.port.replacing(file, typeof input === 'function' ? { phase: 'scan', percent: 0 } : { phase: 'prepare' })
    let journal: string | undefined
    try {
      const command = typeof input === 'function' ? await input(operation.controller.signal) : input
      if (command.kind === 'journal') journal = command.token
      if (this._documentEdit !== operation || file !== this._file) return false
      if (patches !== this._patches) throw new Error('The document changed while the edit was being prepared')
      if (command.kind === 'source-edits' && !command.edits.length) return false
      if (replacement) this.port.replacing(file, { phase: 'prepare' })
      const extents = [...(this._history.get(file.id)?.pages.values() ?? [])].map(page => {
        const start = historyBasisOffset(page)
        return { index: page.index, start, end: start + page.text.length }
      })
      if (memory && command.kind === 'journal') throw new Error('A disk journal cannot edit an unsaved memory buffer')
      const prepareStarted = performance.now()
      const result = memory && command.kind !== 'journal'
        ? await memory.prepareEdit(command, patches, extents, operation.controller.signal)
        : await ipc().invoke('mt::large-file::prepare-edit', file.id, file.largeFileEdits ?? '', command, extents)
      if (typeof input === 'function') {
        performance.mark('mt:buffered-replace:edit-ready')
        performance.measure('mt:buffered-replace:prepare-edit', { start: prepareStarted })
      }
      if (this._documentEdit !== operation || file !== this._file) return false
      this.port.editor()?.flush()
      if (patches !== this._patches || version !== file.largeFileVersion || file.largeFileSaving || file.readOnly || file.diskConflict)
        throw new Error('The document changed while the edit was being prepared')
      if (result.status === 'limit') throw new Error(this.port.editLimit())
      if (result.status !== 'snapshot' && (result.status !== 'ready' || !result.changes.length)) return false
      if (replacement) {
        operation.committing = true
        this.port.replacing(file, { phase: 'commit' })
      }
      if (result.status === 'snapshot') {
        if (onApplied && command.kind === 'range' && (!result.position || !result.endPosition)) throw new Error('Document changed')
        const version = file.largeFileVersion
        if (!version) throw new Error('The source version is no longer available')
        const history = this._archivedHistory.get(file.id) ?? { version, undo: [], redo: [] }
        const before = {
          snapshot: result.before, patches, history: this._history.get(file.id),
          position: command.kind === 'range' ? command.range.start : this._captureAnchor()
        }
        const after = {
          snapshot: result.after, patches: new Map<number, MarkdownEdit>(),
          position: options?.snapshotToEnd ? (result.endPosition ?? result.position) : result.position
        }
        return await this._applyArchivedState(file, after, () => {
          history.undo.push({ before, after })
          if (history.undo.length > 40) history.undo.shift()
          history.redo.length = 0
          this._archivedHistory.set(file.id, history)
          onApplied?.(result)
        })
      }
      const changes: PatchChange[] = []
      const next = new Map(patches)
      for (const { basis, edit } of result.changes) {
        changes.push({ index: basis.index, before: patches.get(basis.index), after: edit })
        if (edit) next.set(basis.index, edit)
        else next.delete(basis.index)
      }
      if (!this._savePatches(file, next)) throw new Error(this.port.editLimit())
      this._recordEdit(changes, { bases: result.changes.map(change => change.basis), center: changes[0].index })
      onApplied?.(result)
      this.takeScrollControl()
      this.dismissRange(true)
      const target = options?.target
        ? { ...options.target, inset: 35 }
        : (command.kind === 'range' ? { ...command.range.start, inset: 35 } : this._captureAnchor())
      await this.goTo(target?.page ?? this._center, target?.page === 0 && target.offset === 0 ? 'top' : 'anchor',
        false, 0, target)
      return true
    } catch (error) {
      if (this._documentEdit === operation && file === this._file) {
        console.error('Buffered document edit failed', error)
        this.port.error(error)
      }
      return false
    } finally {
      if (this._documentEdit === operation) {
        this._documentEdit = undefined
        if (replacement) this.port.replacing(file)
      }
      if (journal) void ipc().invoke('mt::large-file::discard-edit-journal', file.id, journal).catch(() => {})
    }
  }

  private async _applyArchivedState(file: IFileState, state: ArchivedState, commitHistory: () => void): Promise<boolean> {
    const latest = this._savedArchive.get(file.id)
    const saved = latest?.version === file.largeFileVersion && latest?.draft.snapshot === state.snapshot &&
      JSON.stringify(latest.draft.pages) === JSON.stringify([...state.patches])
    const snapshot = saved ? undefined : state.snapshot
    const patches = saved ? new Map<number, MarkdownEdit>() : state.patches
    const draft = this._serializePatches(file, patches, snapshot)
    if (draft === undefined) throw new Error(this.port.editLimit())
    this.takeScrollControl()
    const anchor = state.position
    return this.goTo(anchor?.page ?? 0, anchor ? 'anchor' : 'top', false, 0, anchor && { ...anchor, inset: 35 }, false, {
      archive: {
        snapshot, patches, draft,
        commit: () => {
          commitHistory()
          if (state.history) this._history.set(file.id, { ...state.history, version: file.largeFileVersion })
          else this._history.delete(file.id)
          this.dismissRange(true)
          this._cache.clear()
          this._snapshot = snapshot
          this._patches = patches
          this.port.update(file, draft)
          this._refreshFind()
          this.refreshOutline()
        }
      }
    })
  }

  private _undoArchivedEdit(file: IFileState, redo: boolean): void {
    const history = this._archivedHistory.get(file.id)
    const from = redo ? history?.redo : history?.undo
    const to = redo ? history?.undo : history?.redo
    const entry = from?.at(-1)
    if (!entry) return
    const outgoing = redo ? entry.before : entry.after
    void this._applyArchivedState(file, redo ? entry.after : entry.before, () => {
      outgoing.history = this._history.get(file.id)
      from?.pop()
      to?.push(entry)
    }).catch(error => this.port.error(error))
  }

  private _findVisibleCaretPoint(container: HTMLElement): { node: Node; offset: number } | undefined {
    const view = container.getBoundingClientRect()
    if (view.width <= 0 || view.height <= 0) return
    const visible = this._visibleAnchor(container, view.top)
    const blockRect = visible?.element.getBoundingClientRect()
    const x = blockRect
      ? Math.max(view.left + 8, Math.min(view.right - 8, blockRect.left + 12))
      : view.left + Math.min(view.width * 0.35, 220)
    const probes = [
      blockRect ? Math.max(view.top + 12, Math.min(view.bottom - 12, Math.max(blockRect.top + 12, view.top + 36))) : view.top + 36,
      view.top + Math.min(72, view.height / 3),
      view.top + Math.min(140, view.height / 2)
    ]
    for (const y of probes) {
      if (y < view.top || y > view.bottom) continue
      const caret = document.caretPositionFromPoint?.(x, y)
      let node = caret?.offsetNode ?? null
      let offset = caret?.offset ?? 0
      if (!node) {
        const range = document.caretRangeFromPoint?.(x, y)
        if (range) {
          node = range.startContainer
          offset = range.startOffset
        }
      }
      if (!node || !container.contains(node) || isNestedEditorControl(node)) continue
      const probeRange = document.createRange()
      const maxOffset = node.nodeType === Node.TEXT_NODE ? (node.textContent?.length ?? 0) : node.childNodes.length
      const clamped = Math.max(0, Math.min(offset, maxOffset))
      probeRange.setStart(node, clamped)
      probeRange.collapse(true)
      const rect = probeRange.getClientRects()[0] ?? probeRange.getBoundingClientRect()
      if ((rect.height > 0 || rect.top > 0) && rect.top >= view.top - 4 && rect.top <= view.bottom) {
        return { node, offset: clamped }
      }
    }
    if (visible && blockRect && blockRect.top >= view.top - 4) {
      const walker = document.createTreeWalker(visible.element, NodeFilter.SHOW_TEXT)
      const firstText = walker.nextNode()
      if (firstText && !isNestedEditorControl(firstText)) return { node: firstText, offset: 0 }
    }
  }

  private _restoreVisibleCaret(point: { node: Node; offset: number }): void {
    const selection = document.getSelection()
    selection?.collapse(point.node, point.offset)
    this._scrolledCaretEvicted = false
    this._syncOffscreenCaret()
  }

  private _scrollForEvictedCaret(event: KeyboardEvent): void {
    const container = this.port.editor()?.domNode
    if (!container) return
    const pageStep = Math.max(48, Math.round(container.clientHeight * 0.9))
    const deltas: Record<string, number> = {
      PageDown: pageStep,
      PageUp: -pageStep,
      ArrowDown: 48,
      ArrowUp: -48
    }
    const delta = deltas[event.key]
    if (!delta) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const direction = Math.sign(delta)
    if (atScrollLimit(container, direction)) {
      this.onScroll(direction, delta)
    } else {
      container.scrollTop += delta
    }
  }

  keydown(event: KeyboardEvent): void {
    if (!this._file || this._file.bufferedViewportStatus || event.isComposing || isNestedEditorControl(event.target)) return
    this._pointerEditing = false
    this.takeScrollControl()
    const command = (event.ctrlKey || event.metaKey) && !event.altKey
    if (this._codeBlockReplace) {
      if (event.key === 'Escape') {
        this._codeBlockReplace = undefined
        this.cancelDocumentEdit()
        this.dismissRange(true)
        return
      }
      if (!command && !event.altKey) {
        if (event.key === 'Backspace') {
          event.preventDefault()
          event.stopImmediatePropagation()
          this._codeBlockReplace.queue.push({ kind: 'backspace' })
          return
        }
        if (event.key === 'Delete') {
          event.preventDefault()
          event.stopImmediatePropagation()
          this._codeBlockReplace.queue.push({ kind: 'delete' })
          return
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          event.stopImmediatePropagation()
          this._codeBlockReplace.queue.push({ kind: 'insert', text: '\n' })
          return
        }
      }
      if (event.key.startsWith('Arrow') || event.key === 'PageUp' || event.key === 'PageDown' ||
          event.key === 'Home' || event.key === 'End' ||
          (command && ['a', 'z', 'y'].includes(event.key.toLowerCase()))) {
        this._codeBlockReplace = undefined
      }
    }
    if (this._scrolledCaretEvicted) {
      const key = event.key
      const lower = key.toLowerCase()
      const explicitDocumentCommand = command && (
        (lower === 'a' && !event.shiftKey) ||
        key === 'Home' || key === 'End' ||
        lower === 'z' || lower === 'y'
      )
      if (!explicitDocumentCommand) {
        const isVerticalScrollKey = !command && !event.altKey && !event.shiftKey &&
          (key === 'PageDown' || key === 'PageUp' || key === 'ArrowDown' || key === 'ArrowUp')
        if (isVerticalScrollKey) {
          this._scrollForEvictedCaret(event)
          return
        }
        const isCaretNavigationKey = key.startsWith('Arrow') || key === 'Home' || key === 'End' ||
          key === 'PageUp' || key === 'PageDown'
        if (isCaretNavigationKey) {
          const container = this.port.editor()?.domNode
          const point = container ? this._findVisibleCaretPoint(container) : undefined
          if (point) {
            this._restoreVisibleCaret(point)
          } else {
            event.preventDefault()
            event.stopImmediatePropagation()
            return
          }
        } else {
          const isEditKey = key === 'Backspace' || key === 'Delete' || key === 'Enter' ||
            (!command && (key === 'Tab' || key.length === 1))
          if (isEditKey) {
            event.preventDefault()
            event.stopImmediatePropagation()
            return
          }
        }
      }
    }
    if (this._scrollSelection && !this.canCutSelection &&
        (event.key === 'Backspace' || event.key === 'Delete' || event.key === 'Enter' || (!command && event.key.length === 1))) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    if (this._codeBlockSelection && event.key === 'Enter' && !command && !event.altKey && this.canCutSelection) {
      event.preventDefault()
      event.stopImmediatePropagation()
      void this._replaceCodeBlockSelection(this._codeBlockSelection, '\n')
      return
    }
    if ((this._documentRange || this._codeBlockSelection) && (event.key === 'Backspace' || event.key === 'Delete') && this.canCutSelection) {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (this._codeBlockSelection) void this._replaceCodeBlockSelection(this._codeBlockSelection, '')
      else if (this._documentRange) void this._replaceRange(this._documentRange, '')
      return
    }
    if (event.key === 'Escape') {
      this.cancelDocumentEdit()
      this.dismissRange(true)
    }
    if (event.key.startsWith('Arrow') || event.key === 'PageUp' || event.key === 'PageDown') {
      this.dismissRange()
      return
    }
    if (!command) {
      if (event.key === 'Home' || event.key === 'End') this.dismissRange()
      return
    }
    if (event.key.toLowerCase() === 'a' && !event.shiftKey && (this._canSelectDocument || this.hasDocumentRange)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      this.selectAll()
    } else if (event.key === 'Home' || event.key === 'End') {
      if (event.shiftKey && this.viewportComplete) return
      event.preventDefault()
      event.stopPropagation()
      const end = event.key === 'End'
      const count = this._pages[0]?.disk.count
      if (!count) return
      if (event.shiftKey) this._extendRange(end, end ? count - 1 : 0)
      else {
        this.dismissRange()
        this._goToBoundary(end ? count - 1 : 0, end)
      }
    } else if (event.key.toLowerCase() === 'z' || event.key.toLowerCase() === 'y') {
      event.preventDefault()
      event.stopPropagation()
      this.undo(event.shiftKey || event.key.toLowerCase() === 'y')
    }
  }

  private _savePatches(file: IFileState, patches: Map<number, MarkdownEdit>): boolean {
    if (this._scrollSelection) this.dismissRange()
    if (this._memory) {
      this._invalidateOutline(patches)
      this._patches = patches
      this._scheduleViewportReferences()
      this._refreshFind()
      if (!this._memoryNeedsSnapshot) {
        this._memoryNeedsSnapshot = true
        this.port.touchMemory(file)
      }
      if (this.viewportComplete) this.flushMemory()
      return true
    }
    const serialized = this._serializePatches(file, patches, this._snapshot)
    if (serialized === undefined) return false
    this._invalidateOutline(patches)
    this._patches = patches
    this.port.update(file, serialized)
    this._scheduleViewportReferences()
    this._refreshFind()
    return true
  }

  private _serializePatches(file: IFileState, patches: Map<number, MarkdownEdit>, snapshot?: string): string | undefined {
    const version = file.largeFileVersion ?? this._pages[0]?.disk.version
    if (!version) return
    const draft: LargeFileDraft = { version, pages: [...patches], snapshot }
    const serialized = patches.size || snapshot ? JSON.stringify(draft) : ''
    if (serialized.length <= bufferedDraftLengthLimit(snapshot !== undefined)) return serialized
  }

  flushMemory(): void {
    if (!this._file || !this._memory || !this._memoryNeedsSnapshot) return
    this._memoryNeedsSnapshot = false
    this.port.updateMemory(this._file, this._memory.snapshot(this._patches))
  }

  private _renderedMarkdown(): string {
    if (typeof this._baseline === 'function') this._baseline = this._baseline()
    return this._baseline
  }

  edit(rendered: string, offsets: number[], change?: IJSONChangePayload): void {
    if (this._source) return
    const baseline = this._renderedMarkdown()
    const edit = this._pointerEditing ? pageTextEdit(baseline, rendered) : undefined
    if (edit && edit.start === edit.end && edit.start === baseline.length && /^\n+$/.test(edit.text)) {
      // Muya creates an empty paragraph when a click lands below the document. Persist it once it gets content.
      this._placeholder = rendered
      return
    }
    const state = this.port.editor()?.editor.jsonState.rawState
    const op = change?.op
    const cell = state && changedTableCell(state, op)
    if (cell && this._syntheticTable && Array.isArray(op) && op[0] === 0) cell.headerOmitted = true
    this._edit(baseline, rendered, cell, offsets, change)
  }

  editSource(revision: number, markdown: string): void {
    if (!this._source || revision !== this._sourceRevision) return
    const range = this._renderedRange
    this._edit(this._pages.map(page => page.normalized).join('').slice(range?.startOffset, range?.endOffset), markdown)
  }

  private _cancelScrollRetry(): void {
    if (this._scrollRetry !== undefined) clearTimeout(this._scrollRetry)
    this._scrollRetry = undefined
  }

  private _scheduleEditedEdge(direction: number): void {
    const editor = this.port.editor()
    const page = editor?.editor.scrollPage
    const block = editor?.editor.activeContentBlock?.outMostBlock
    const range = this._renderedRange
    if (this._source || this._composition || !page || !block || !range || !this._pages.length) return
    const backward = block === page.firstChild && direction <= 0 && (range.startOffset > 0 || this._pages[0].disk.index > 0)
    const last = this._pages[this._pages.length - 1].disk
    const forward = block === page.lastChild && direction >= 0 && (range.endOffset < this._sourceLength() || last.index < last.count - 1)
    if (!backward && !forward) return
    const epoch = this._epoch
    this._cancelScrollRetry()
    this._scrollRetry = setTimeout(() => {
      this._scrollRetry = undefined
      if (epoch !== this._epoch || this._loading || this._composition || this._source || !editor.hasFocus() ||
          block !== editor.editor.activeContentBlock?.outMostBlock) return
      const viewport = editor.domNode
      const margin = Math.min(120, viewport.clientHeight / 4)
      const bottom = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop
      if (forward && bottom <= margin && (!backward || bottom <= viewport.scrollTop)) this.onScroll(1)
      else if (backward && viewport.scrollTop <= margin) this.onScroll(-1)
    }, 250)
  }

  private _beginEditing(): void {
    if (this._source) return
    this._releaseTableBuffer()
    this._lastInputAt = performance.now()
    this._cancelScrollRetry()
    this._cancelNestedWheel()
    this._pendingWheel = undefined
    if (this._loading && this._scrollLoadEpoch === this._epoch) {
      this._epoch++
      this._loading = false
      this._scrollLoadEpoch = undefined
      this._wheelHandoff = undefined
      this._cancelContext()
    }
  }

  private _edit(before: string, rendered: string, cell?: RenderedCellEdit, offsets?: number[], payload?: IJSONChangePayload): void {
    const file = this._file
    if (rendered === '\n' && this.complete && this._sourceLength() === 0) return
    if (!file || file.readOnly || viewportEditingLocked(file) || this._compositionRange ||
      (this._scrollSelection && !this.canCutSelection) ||
      rendered === before || !this._pages.length ||
      (!file.bufferedMemory && this._pages[0].disk.version !== file.largeFileVersion)) return
    if (!this._source) this._beginEditing()
    try {
      const texts = this._pages.map(page => page.text)
      const range = this._renderedRange
      // A cleared visual draft still serializes its editable placeholder paragraph with a newline.
      const clearedDraft = !this._source && file.bufferedMemory && !file.pathname && this.viewportComplete && rendered === '\n'
      const sourceText = clearedDraft ? '' : rendered
      let [original, edited] = [before, sourceText]
      if (!this._source) {
        if (this._syntheticTable) {
          [original, edited] = excludeSyntheticTableHeader(original, edited)
        } else if (this._syntheticList) {
          [original, edited] = excludeSyntheticListParent(original, edited, this._syntheticList)
        }
        [original, edited] = excludeSyntheticFenceLines(original, edited, this._syntheticFence.opening, this._syntheticFence.closing)
      }
      const rangeEdit = range ? applyRenderedRangeEdits(texts, original, edited, file.lineEnding === 'crlf', range, cell) : undefined
      const updated = rangeEdit?.pages ?? applyRenderedWindowEdits(texts, before, sourceText, file.lineEnding === 'crlf', cell)
      if (updated.some(text => !text.isWellFormed())) throw new Error(this.port.editLimit())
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
      if (!this._savePatches(file, next)) throw new Error(this.port.editLimit(!file.isSaved))
      const typingBase = this._placeholder ?? before
      this._placeholder = undefined
      this._recordEdit(changes, { before: typingBase, after: rendered, payload })
      this._pages = this._pages.map((page, index) =>
        updated[index] === page.text ? page : visiblePage(page.disk, updated[index])
      )
      if (range && rangeEdit) range.endOffset = rangeEdit.endOffset
      this.port.publish(
        file, this.complete ? this._pages.map(page => page.normalized).join('') : undefined,
        !this.viewportComplete, this._pages[0].disk.sizeBytes
      )
      if (this._source) this.port.updateSource(rendered)
      else this._baseline = rendered
      if (changes.length) {
        this._editedOffsets = this.viewportComplete ? undefined : offsets
        this._positionsReusable = false
        this._mountedRoot = undefined
        this._scheduleEditedEdge(0)
      }
    } catch (error) {
      this.port.error(error)
      // The rejected edit can move the DOM before the viewport is restored.
      const change = this._source ? undefined : pageTextEdit(before, rendered)
      const position = change && this._renderedPosition(textCursor(before, change.start))
      queueMicrotask(() => {
        if (file !== this._file) return
        const anchor = position && { ...position, inset: 35 }
        void this.goTo(anchor?.page ?? this._center, 'anchor', false, 0, anchor)
      })
    }
  }

  // A quick insert consumes the query with the caret at its end. Keep that edge
  // across saves without treating a forward delete or selected slash as a command.
  private _undoAtQueryEnd(before: string, edit: MarkdownEdit, payload?: IJSONChangePayload): boolean {
    if (edit.start === edit.end) return false
    const query = before.slice(edit.start, edit.end)
    if (!checkQuickInsert(query)) return false
    if (this._source) {
      const selection = this._sourceSelection
      const end = (this._renderedRange?.startOffset ?? 0) + edit.end
      return !!selection && this._sourceOffset(selection.anchor) === end && this._sourceOffset(selection.focus) === end
    }
    if (!payload) return false
    const selection = getRecordSelection(payload)
    if (selection?.kind !== SelectionType.TEXT) return false
    const { anchor, focus } = selection
    if (anchor.offset !== focus.offset || comparePaths(anchor.path, focus.path)) return false
    const text = stateAtPath(getPreviousDoc(payload), [...anchor.path])
    if (text === query) return anchor.offset === query.length
    if (typeof text !== 'string' || !edit.text) return false
    const range = inlineInsertQuery(text, anchor.offset)
    return !!range && text.slice(range.start, range.end) === query
  }

  private _recordEdit(changes: PatchChange[], options: {
    before?: string; after?: string; payload?: IJSONChangePayload; bases?: PageHistoryBasis[]; center?: number
  }): void {
    if (!this._file || !changes.length) return
    const { before = '', after = '', payload, bases = this._pages.map(page => page.disk), center = this._center } = options
    const history = this._history.get(this._file.id) ?? {
      version: this._file.largeFileVersion, undo: [], redo: [], pages: new Map<number, PageHistoryBasis>()
    }
    this._history.set(this._file.id, history)
    const change = changes[0]
    const edit = changes.length === 1 ? pageTextEdit(before, after) : undefined
    const isTyping = edit && (edit.start === edit.end && edit.text.length === 1 && edit.text !== '\n' ||
      !edit.text && edit.end - edit.start === 1 && before[edit.start] !== '\n')
    const typing = isTyping && edit ? { time: performance.now(), index: change.index, edit } : undefined
    const previous = history.undo.at(-1)
    const last = previous?.typing
    const adjacent = typing && last && typing.index === last.index && typing.time - last.time < 500 &&
      (typing.edit.text ? !!last.edit.text && typing.edit.start === last.edit.start + last.edit.text.length :
        !last.edit.text && (typing.edit.end === last.edit.start || typing.edit.start === last.edit.start))
    if (previous && adjacent && !history.redo.length) {
      previous.changes[0].after = change.after
      previous.typing = typing
    } else {
      const undoAtEnd = edit && this._undoAtQueryEnd(before, edit, payload)
      history.undo.push({ page: center, changes, typing, undoAtEnd })
      if (history.undo.length > 40) history.undo.shift()
    }
    history.redo.length = 0
    const changed = new Set(changes.map(change => change.index))
    for (const basis of bases) if (changed.has(basis.index)) history.pages.set(basis.index, basis)
    const affected = new Set([...history.undo, ...history.redo].flatMap(entry => entry.changes.map(change => change.index)))
    for (const index of history.pages.keys()) {
      if (!affected.has(index)) history.pages.delete(index)
    }
    const archived = this._archivedHistory.get(this._file.id)
    if (archived) archived.redo.length = 0
  }

  private _historyViewportAnchor(target: BufferedTextPosition, patches: ReadonlyMap<number, MarkdownEdit>): Anchor | undefined {
    if (!this._pages.some(page => page.disk.index === target.page)) return
    const offset = this._sourceOffset(target)
    const range = this._renderedRange
    const start = range?.startOffset ?? 0
    if (range && (offset < start || offset > range.endOffset)) return

    let anchor: Anchor | undefined
    if (this._source) {
      const visible = this.port.sourceAnchorForVisibleOffset(offset - start)
      if (visible) anchor = this._sourcePosition(start + visible.offset, visible.inset)
    } else {
      const container = this.port.editor()?.domNode
      const position = this._positionAt(target, offset)
      if (!container || !position) return
      const live = this._livePosition(container, position)
      if (!live) return
      const top = container.getBoundingClientRect().top
      const bounds = this._positionBounds(live, offset)
      if (bounds.bottom >= top && bounds.top < top + container.clientHeight) anchor = this._captureAnchor()
    }
    if (!anchor) return

    const page = this._pages.find(page => page.disk.index === anchor.page)
    if (!page) return
    const patch = patches.get(anchor.page)
    const next = normalizePageText(patch ? applyMarkdownEdits(page.disk.text, [patch]) : page.disk.text)
    return { ...anchor, offset: projectedOffset(renderedTextChanges(page.normalized, next), anchor.offset) }
  }

  undo(redo = false): void {
    this._codeBlockReplace = undefined
    const file = this._file
    if (!file || file.readOnly) return
    if (!this._historyReady(file)) {
      this._pendingHistoryActions.push(redo)
      return
    }
    this.port.editor()?.flush()
    const history = this._history.get(file.id)
    const from = redo ? history?.redo : history?.undo
    const to = redo ? history?.undo : history?.redo
    const entry = from?.at(-1)
    if (!entry) {
      this._undoArchivedEdit(file, redo)
      return
    }
    this.dismissRange()
    const patches = new Map(this._patches)
    for (const { index, before, after } of entry.changes) {
      const edit = redo ? after : before
      if (edit) patches.set(index, edit)
      else patches.delete(index)
    }
    if (!this._savePatches(file, patches)) return
    from?.pop()
    entry.typing = undefined
    to?.push(entry)
    this.takeScrollControl()
    const change = entry.changes.find(change => change.index === entry.page) ?? entry.changes[0]
    const base = history?.pages.get(change.index)
    if (!base) {
      void this.goTo(entry.page, 'anchor')
      return
    }
    const before = applyHistoryBasis(base, change.before)
    const after = applyHistoryBasis(base, change.after)
    const edit = pageTextEdit(before, after)
    const offset = edit && !redo && entry.undoAtEnd ? edit.end : edit?.start ?? 0
    const origin = 'normalizedOffset' in base ? base.normalizedOffset : 0
    const target = { page: change.index, offset: origin + normalizePageText((redo ? after : before).slice(0, offset)).length, inset: 35 }
    const viewportAnchor = this._historyViewportAnchor(target, patches)
    const anchor = viewportAnchor ?? target
    const restoreSourceCaret = this._source && this.port.sourceScroller()?.contains(document.activeElement)
    const options = restoreSourceCaret
      ? { selection: { anchor: target, focus: target } }
      : { historyCaret: this._source ? undefined : target }
    void this.goTo(anchor.page, 'anchor', false, 0, anchor, false, options)
  }

  private _historyReady(file: IFileState): boolean {
    return !file.readOnly && !viewportEditingLocked(file) && !this._loading &&
      (file.bufferedMemory || this._pages[0]?.disk.version === file.largeFileVersion)
  }

  flushHistoryActions(): void {
    const file = this._file
    while (file && this._pendingHistoryActions.length && this._historyReady(file)) {
      const redo = this._pendingHistoryActions.shift()
      if (redo !== undefined) this.undo(redo)
    }
  }
}
