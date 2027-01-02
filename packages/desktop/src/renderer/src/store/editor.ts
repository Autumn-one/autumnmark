import { noteBody } from '@shared/flashcards/trailer'
import type { SaveSource } from '@shared/documentVersions'
import isEqual from 'lodash/isEqual'
import { markRaw, toRaw } from 'vue'
import { adjustTrailingNewlines } from '@/util/markdown'
import { reportRendererError } from '@/util/rendererError'
import { cancelSelectionCount } from '@/services/wordCount'
import { documentVideos, releaseDocumentVideos } from '@/util/videoAttachments'
import { materializeCompactImages } from '@/util/diskImage'
import {
  DEFAULT_ROOT_PANE_ID,
  activatePaneTab,
  addTabToPane,
  clonePaneLayout,
  collectPaneLeaves,
  createSinglePaneLayout,
  equalizeSplit,
  findAdjacentPane,
  findPaneForTab,
  findPaneLeaf,
  mergeAllPanes,
  moveTabToPane,
  reconcileEditorPaneLayout,
  removeTabFromLayout,
  resizeSplitBoundary,
  setAllPanesSourceCode,
  setPaneSourceCode,
  splitPaneWithNewTab,
  splitPaneWithTab,
  type EditorPaneLayoutState,
  type EditorPaneLeaf,
  type PaneFocusDirection,
  type PaneSplitSide
} from '@shared/editorPanes'
import { forgetDocumentEditorCaches } from '@/services/editorDocumentCache'
import { prepareReading, applyReadOnly } from '../services/documentMode'
import bus from '../bus'
import { getUniqueId, deepClone } from '../util'
import listToTree, { type ListItem, type TreeNode } from '../util/listToTree'
import { createDocumentState } from './help'
import notice from '../services/notification'
import { showDocumentWarning } from '../services/documentWarning'
import {
  FileEncodingCommand,
  LineEndingCommand,
  QuickOpenCommand,
  QuickOpenRecentCommand,
  TrailingNewlineCommand
} from '../commands'
import { defineStore } from 'pinia'
import { usePreferencesStore } from './preferences'
import { useProjectStore } from './project'

import { t } from '../i18n'
import { scheduleWindowCheckpoint } from './checkpoint'
import type { PersistResult } from '@shared/types/applicationState'
import type { IFileState, FileChangePayload, FileNotification, FileWordCount, LineEnding, PageOptions, TabOptions } from '@shared/types/files'
import { usesMarkdownViewport } from '@shared/types/files'
import { canChangeEncoding, encodingId, encodingTarget } from '@shared/fileEncoding'
import type { BufferedOutlineStatus } from '@shared/bufferedOutline'
import { outlineItemForDisplay, VIRTUAL_OUTLINE_MIN_ITEMS } from '@/util/virtualOutline'
import type { SaveDocumentResult } from '@shared/types/ipc'
import type { StartupReleaseNoticePayload } from '@shared/releaseNotice'
import type { BufferedPdfRequest } from '@shared/types/pdfExport'
import type { PptxExportOptions } from '@shared/types/pptxExport'
import type { EditorSelectionSnapshot } from '@shared/editorSelection'
import { isCodePath, usesSourceView } from '@shared/sourceView'
import { isPdfPath, pdfPage } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isDrawingPath } from '@shared/drawing'
import { drawingDialog, drawingEditorTabs, preserveDrawingFocus } from '@/services/drawingEditors'
import { LARGE_TAB_MARKDOWN_CHARS } from '@/services/tabPrewarm'
import { claimTabHover } from '@/services/tabHover'
import { activatedOnPress, cancelTabPress, claimTabPress, hasTabPress, shouldIgnoreTabClick, startTabPress, tabPressTime } from '@/services/tabPress'
import {
  cancelTabIntent,
  finishTabSwitchSync,
  forgetTabSwitchVisit,
  getActivationTimer,
  markTabSwitchFlush,
  recordTabIntent,
  startTabSwitchTrace
} from '@/services/tabSwitchPerf'

export interface SessionCreatePlacement {
  targetPaneId?: string
  splitSide?: PaneSplitSide
}

export interface SessionActions {
  checkpoint(transactionId?: string): Promise<PersistResult>
  scheduleCheckpoint(): void
  captureView(documentId?: string): void
  save(id: string, saveAs?: boolean, preserveDiskChanges?: boolean, source?: SaveSource, syncId?: string, encodingId?: string): Promise<SaveDocumentResult>
  create(markdown: string, selected: boolean, title?: string, placement?: SessionCreatePlacement): Promise<void>
  close(ids: string[]): Promise<void>
  saveAll(closeTabs: boolean): Promise<void>
  openFileInSplit?(pathname: string, targetPaneId: string, side: PaneSplitSide): void
}
let actions: SessionActions | null = null
export const getSessionActions = (): SessionActions | null => actions
export const setSessionActions = (value: SessionActions | null): void => {
  actions = value
}

interface TocItem extends ListItem {
  slug?: string
  githubSlug?: string
  anchor?: string
  content?: string
  contentHtml?: string
  lvl: number | null
}

type TocTreeNode = TreeNode<TocItem>

interface PushTabNotificationPayload {
  tabId: string
  msg: string
  showConfirm?: boolean
  style?: string
  exclusiveType?: string
  action?: FileNotification['action']
}

interface FormatLinkClickPayload {
  // muya's getLinkInfo yields `href: null` when the rendered link carries no
  // usable href (e.g. an unsupported protocol stripped by sanitizeHyperlink).
  data: { href: string | null; [key: string]: unknown }
  dirname: string
}

interface ExportPayload {
  type: string
  content?: string
  pageOptions?: PageOptions
  pdfTitle?: string
  bufferedPdf?: BufferedPdfRequest
  pptxOptions?: PptxExportOptions
}

interface AutoSavePayload {
  id: string
  pathname: string
}

interface ContentChangePayload {
  id: string
  markdown: string
  cursor?: unknown
  muyaIndexCursor?: unknown
  history?: IFileState['history']
  toc?: TocItem[]
  blocks?: unknown
}

interface AffiliationEntry {
  type: string
  alertType?: string
  canGithubAlerts?: boolean
  functionType?: string
  listType?: string
  listItemType?: string
  isLooseListItem?: boolean
  [key: string]: unknown
}

interface SelectionChange {
  start: {
    key: string
    offset: number
    block?: { text?: string; functionType?: string }
    type?: string
  }
  end: { key: string; offset: number; block?: { functionType?: string }; type?: string }
  affiliation?: AffiliationEntry[]
  hasFrontMatter?: boolean
}

interface SelectionFormat {
  type: string
  [key: string]: unknown
}

export type PrepareTabActivation = (file: IFileState, isPending: () => boolean, signal?: AbortSignal) => Promise<void> | undefined

export interface SplitTabActivation {
  isComposing?: () => boolean
  canActivateImmediately: (file: IFileState) => boolean
  prewarmTab: (file: IFileState, signal: AbortSignal) => void
  prepareTabActivation: PrepareTabActivation
}

const splitTabActivations = new Map<string, SplitTabActivation>()
export const setSplitTabActivation = (
  value: SplitTabActivation | null,
  paneId = DEFAULT_ROOT_PANE_ID
): void => {
  if (value) splitTabActivations.set(paneId, value)
  else {
    if (hasTabPress(paneId)) cancelTabPress()
    splitTabActivations.delete(paneId)
    cancelTabIntent(paneId)
  }
}
const getSplitTabActivation = (paneId: string): SplitTabActivation | undefined =>
  splitTabActivations.get(paneId) ?? splitTabActivations.values().next().value

interface SavedDocumentToc {
  listToc: TocItem[]
  toc: TocTreeNode[]
  tocIsLocal: boolean
  activeHeadingSlug: string | null
  bufferedOutline: BufferedOutlineStatus | undefined
}

const tocByDocument = new Map<string, SavedDocumentToc>()
interface PendingActivation {
  id: string
  controller: AbortController
  frame?: number
}
const pendingActivations = new Map<string, PendingActivation>()
const cancelActivation = (paneId: string): void => {
  const pending = pendingActivations.get(paneId)
  if (!pending) return
  pendingActivations.delete(paneId)
  if (pending.frame !== undefined) cancelAnimationFrame(pending.frame)
  pending.controller.abort()
  cancelTabIntent(paneId, pending.id)
}

export interface PendingEditorFocusRequest {
  paneId: string
  documentId: string
  epoch: number
}

export interface EditorState {
  currentFile: IFileState | null
  lastStudyNote?: string
  studyReturnPath?: string
  themeSampleOpen: boolean
  pendingTabSelection: { id: string } | null
  pendingTabSelections: Record<string, string>
  paneLayout: EditorPaneLayoutState
  focusEpoch: number
  pendingFocusRequest: PendingEditorFocusRequest | null
  tabs: IFileState[]
  listToc: TocItem[]
  toc: TocTreeNode[]
  tocIsLocal: boolean
  bufferedOutline: BufferedOutlineStatus | undefined
  // Heading the cursor is inside, for the TOC highlight; null above the first.
  activeHeadingSlug: string | null
  activeSelection: EditorSelectionSnapshot | null
  selectionRevision: number
  selectionWordCount: FileWordCount | null
}

const diskNotifications = new WeakMap<IFileState, FileChangePayload>()
const autoSaveTimers = new Map<string, ReturnType<typeof setTimeout>>()
const largeFileAutoSaveThreshold = 128 * 1024 ** 2
const largeFileAutoSaveDelay = 60_000

interface OpenIntent {
  focus: boolean
  preview: boolean
}

// A pathname can change from preview to pinned while its file is loading, so
// focus and preview intent must survive until separate consumers read them.
const openIntents = new Map<string, OpenIntent>()
let sidebarRequestSequence = 0
let latestSidebarRequest: { id: number; pathname: string } | null = null

export const useEditorStore = defineStore('editor', {
  state: (): EditorState => ({
    currentFile: null,
    lastStudyNote: undefined,
    studyReturnPath: undefined,
    themeSampleOpen: false,
    pendingTabSelection: null,
    pendingTabSelections: {},
    paneLayout: createSinglePaneLayout(),
    focusEpoch: 0,
    pendingFocusRequest: null,
    tabs: [],
    listToc: [], // Used for equal check and for searching for the correct github-slug to jump to
    toc: [],
    tocIsLocal: false,
    bufferedOutline: undefined,
    activeHeadingSlug: null,
    activeSelection: null,
    selectionRevision: 0,
    selectionWordCount: null
  }),

  getters: {
    tabById(state): Map<string, IFileState> {
      return new Map(state.tabs.map(tab => [tab.id, tab]))
    },

    activePaneId(state): string {
      return state.paneLayout.activePaneId
    },

    paneLeaves(state): EditorPaneLeaf[] {
      return collectPaneLeaves(state.paneLayout.root)
    },

    paneCount(state): number {
      return collectPaneLeaves(state.paneLayout.root).length
    },

    isMultiPane(state): boolean {
      return collectPaneLeaves(state.paneLayout.root).length > 1
    },

    activePane(state): EditorPaneLeaf {
      return (
        findPaneLeaf(state.paneLayout.root, state.paneLayout.activePaneId) ??
        collectPaneLeaves(state.paneLayout.root)[0]!
      )
    },

    selectedTabId(state): string | undefined {
      return state.pendingTabSelection?.id ?? state.currentFile?.id
    },

    /** Title for an exported file: the shallowest of the first few headings. */
    documentTitle(state): string {
      const { listToc } = state
      if (!listToc || listToc.length === 0) return ''

      let headerRef: TocItem | undefined = listToc[0]
      const len = Math.min(listToc.length, 6)
      for (let i = 1; i < len; ++i) {
        if (headerRef?.lvl === 1) break
        const header = listToc[i]
        if (header && headerRef && (headerRef.lvl ?? 0) > (header.lvl ?? 0)) {
          headerRef = header
        }
      }
      return headerRef?.content ?? ''
    }
  },

  actions: {
    SET_ACTIVE_SELECTION(selection: Omit<EditorSelectionSnapshot, 'revision'> | null): void {
      const tab = this.currentFile
      if (selection && selection.documentId !== tab?.id) return
      if (!tab || !selection?.markdown.trim() || isCodePath(tab.pathname) || isDrawingPath(tab.pathname || tab.filename)) {
        this.activeSelection = null
        return
      }
      const previous = this.activeSelection
      if (previous?.documentId === selection.documentId && previous.markdown === selection.markdown &&
        previous.range?.start === selection.range?.start && previous.range?.end === selection.range?.end &&
        previous.viewportOffset === selection.viewportOffset && previous.truncated === selection.truncated) return
      this.selectionRevision++
      this.activeSelection = { ...selection, revision: this.selectionRevision }
    },

    invalidateSelection(id: string, markdown: string): void {
      const selected = this.activeSelection
      if (!selected || selected.documentId !== id) return
      const { range } = selected
      if (!range || markdown.slice(range.start, range.end) !== selected.markdown) this.activeSelection = null
    },

    async SET_READ_ONLY(tabId: string, value: boolean): Promise<void> {
      const tab = this.tabs.find((item) => item.id === tabId)
      if (!tab || tab.isReleaseNotice || tab.isLearningCenter || isPdfPath(tab.pathname) || isImageViewerPath(tab.pathname) || tab.modeChanging || tab.encodingChanging || tab.readOnly === value) return
      tab.modeChanging = true
      const timer = autoSaveTimers.get(tabId)
      if (timer) clearTimeout(timer)
      autoSaveTimers.delete(tabId)
      try {
        const visibleInAnyPane = this.isTabVisibleInAnyPane(tabId)
        if (value && visibleInAnyPane) await prepareReading(tabId)
        await window.electron.ipcRenderer.invoke('mt::set-document-read-only', tabId, value)
        if (!this.tabs.includes(tab)) return
        tab.readOnly = value
        if (visibleInAnyPane) applyReadOnly(value, tabId)
        if (
          !value &&
          !tab.isSaved &&
          !tab.diskConflict &&
          tab.pathname &&
          usePreferencesStore().autoSave
        ) {
          this.HANDLE_AUTO_SAVE(tab)
          this.pushTabNotification({
            tabId,
            msg: t('readingMode.resumed'),
            style: 'info',
            exclusiveType: 'reading_mode'
          })
        }
        if (value && !tab.isSaved) {
          this.pushTabNotification({
            tabId,
            msg: t('readingMode.unsaved'),
            style: 'info',
            exclusiveType: 'reading_mode'
          })
        }
        scheduleWindowCheckpoint()
      } catch (error) {
        if (this.isTabVisibleInAnyPane(tabId)) applyReadOnly(tab.readOnly, tabId)
        await window.electron.ipcRenderer
          .invoke('mt::set-document-read-only', tabId, tab.readOnly)
          .catch(console.error)
        notice.notify({
          title: t('readingMode.failed'),
          message: String(error),
          type: 'error',
          showConfirm: false
        })
      } finally {
        tab.modeChanging = false
      }
    },

    LISTEN_FOR_READING_MODE(): void {
      window.electron.ipcRenderer.on('mt::toggle-read-only', () => {
        if (this.currentFile)
          void this.SET_READ_ONLY(this.currentFile.id, !this.currentFile.readOnly)
      })
      bus.on('toggle-read-only', () => {
        if (this.currentFile)
          void this.SET_READ_ONLY(this.currentFile.id, !this.currentFile.readOnly)
      })
    },

    SET_SELECTION_WORD_COUNT(wordCount: FileWordCount | null): void {
      cancelSelectionCount()
      this.selectionWordCount = wordCount
    },

    getPaneTabs(paneId: string): IFileState[] {
      const leaf = findPaneLeaf(this.paneLayout.root, paneId)
      if (!leaf) return []
      const result: IFileState[] = []
      for (const id of leaf.tabIds) {
        const file = this.tabById.get(id)
        if (file) result.push(file)
      }
      return result
    },

    getPaneActiveFile(paneId: string): IFileState | null {
      const leaf = findPaneLeaf(this.paneLayout.root, paneId)
      if (!leaf?.activeTabId) return null
      return this.tabById.get(leaf.activeTabId) ?? null
    },

    getPaneSelectedTabId(paneId: string): string | undefined {
      return this.pendingTabSelections[paneId] ?? findPaneLeaf(this.paneLayout.root, paneId)?.activeTabId ?? undefined
    },

    getPaneIdForTab(tabId: string): string | null {
      return findPaneForTab(this.paneLayout.root, tabId)?.id ?? null
    },

    isPaneSourceMode(paneId: string): boolean {
      const preferences = usePreferencesStore()
      if (preferences.editorLayout === 'split') return true
      return Boolean(findPaneLeaf(this.paneLayout.root, paneId)?.sourceCode)
    },

    syncActivePaneSourceMode(dispatchMenu = true): void {
      const preferences = usePreferencesStore()
      const activeSource = Boolean(this.activePane?.sourceCode)
      if (preferences.sourceCode !== activeSource) {
        preferences.sourceCode = activeSource
        if (dispatchMenu) {
          preferences.DISPATCH_EDITOR_VIEW_STATE({ sourceCode: preferences.isSourceMode })
        }
      }
    },

    TOGGLE_PANE_SOURCE_CODE(paneId?: string): void {
      const preferences = usePreferencesStore()
      if (preferences.editorLayout === 'split') return
      const targetPaneId = paneId ?? this.paneLayout.activePaneId
      const leaf = findPaneLeaf(this.paneLayout.root, targetPaneId)
      if (!leaf) return
      const file = this.getPaneActiveFile(targetPaneId)
      if (!file?.readOnly && !file?.modeChanging) {
        this.paneLayout = setPaneSourceCode(this.paneLayout, targetPaneId, !leaf.sourceCode)
        scheduleWindowCheckpoint()
      }
      preferences.sourceCode = Boolean(this.activePane?.sourceCode)
      preferences.DISPATCH_EDITOR_VIEW_STATE({ sourceCode: preferences.isSourceMode })
    },

    CLEAR_ALL_PANE_SOURCE_CODE(): void {
      const next = setAllPanesSourceCode(this.paneLayout, false)
      if (next === this.paneLayout) return
      this.paneLayout = next
      scheduleWindowCheckpoint()
    },

    isTabVisibleInAnyPane(tabId: string): boolean {
      return (
        this.currentFile?.id === tabId ||
        collectPaneLeaves(this.paneLayout.root).some((leaf) => leaf.activeTabId === tabId)
      )
    },

    capturePaneLayout(): EditorPaneLayoutState | undefined {
      if (this.paneCount <= 1) return undefined
      return clonePaneLayout(this.paneLayout)
    },

    pinVisiblePreviewTabs(extraTabId?: string): void {
      const visibleIds = new Set<string>(
        collectPaneLeaves(this.paneLayout.root)
          .map((leaf) => leaf.activeTabId)
          .filter((id): id is string => !!id)
      )
      if (extraTabId) visibleIds.add(extraTabId)
      for (const tab of this.tabs) {
        if (tab.isPreview && visibleIds.has(tab.id)) {
          tab.isPreview = false
        }
      }
    },

    syncCurrentFileFromActivePane(dispatchSourceMenu = true): void {
      const activeLeaf = this.activePane
      const nextFile = activeLeaf?.activeTabId
        ? this.tabById.get(activeLeaf.activeTabId) ?? null
        : null
      const pendingId = activeLeaf ? this.pendingTabSelections[activeLeaf.id] : undefined
      this.pendingTabSelection = pendingId ? { id: pendingId } : null
      if (nextFile?.pathname && /\.md$/i.test(nextFile.pathname)) this.lastStudyNote = nextFile.pathname
      this.currentFile = nextFile
      window.DIRNAME = nextFile?.pathname ? window.path.dirname(nextFile.pathname) : ''
      this.syncActivePaneSourceMode(dispatchSourceMenu)
    },

    restoreTocForDocument(documentId: string | null | undefined): void {
      if (!documentId) {
        this.listToc = []
        this.toc = []
        this.activeHeadingSlug = null
        this.tocIsLocal = false
        this.bufferedOutline = undefined
        return
      }
      const saved = tocByDocument.get(documentId)
      if (saved) {
        this.listToc = saved.listToc
        this.toc = saved.toc
        this.activeHeadingSlug = saved.activeHeadingSlug
        this.tocIsLocal = saved.tocIsLocal
        this.bufferedOutline = saved.bufferedOutline
      } else {
        this.listToc = []
        this.toc = []
        this.activeHeadingSlug = null
        this.tocIsLocal = false
        this.bufferedOutline = undefined
      }
    },

    emitFileChangedForPane(paneId: string, file: IFileState, extra: Record<string, unknown> = {}): void {
      const { id, markdown, cursor, history, pathname, scrollTop, blocks, muyaIndexCursor, readOnly } = file
      if (isPdfPath(pathname) || isImageViewerPath(pathname) || isDrawingPath(pathname || file.filename)) {
        applyReadOnly(file.readOnly, id)
        if (this.currentFile?.id === id) this.UPDATE_TOC([], id)
        return
      }
      // The outgoing DOM remains mounted until the viewport binds its new document and read-only state.
      if (usesMarkdownViewport(file)) return
      bus.emit('file-changed', {
        paneId,
        id,
        markdown,
        pathname,
        readOnly,
        cursor,
        muyaIndexCursor,
        renderCursor: true,
        history,
        scrollTop,
        blocks,
        ...extra
      })
    },

    syncTabsOrderFromLayout(): void {
      const orderedIds = collectPaneLeaves(this.paneLayout.root).flatMap((leaf) => leaf.tabIds)
      if (orderedIds.length === 0) return
      const byId = this.tabById
      const nextTabs: IFileState[] = []
      const seen = new Set<string>()
      for (const id of orderedIds) {
        const tab = byId.get(id)
        if (tab && !seen.has(id)) {
          seen.add(id)
          nextTabs.push(tab)
        }
      }
      for (const tab of this.tabs) {
        if (!seen.has(tab.id)) nextTabs.push(tab)
      }
      if (nextTabs.length === this.tabs.length && nextTabs.every((tab, i) => tab === this.tabs[i])) return
      this.tabs = nextTabs
    },

    clearPendingTabSelection(paneId?: string): void {
      if (paneId) {
        cancelActivation(paneId)
        const clearedId = this.pendingTabSelections[paneId]
        delete this.pendingTabSelections[paneId]
        if (this.paneLayout.activePaneId === paneId || (clearedId && this.pendingTabSelection?.id === clearedId)) {
          this.pendingTabSelection = null
        }
        return
      }
      for (const id of pendingActivations.keys()) cancelActivation(id)
      this.pendingTabSelections = {}
      this.pendingTabSelection = null
    },

    REQUEST_PANE_EDITOR_FOCUS(paneId: string, documentId?: string | null): void {
      const leaf = findPaneLeaf(this.paneLayout.root, paneId)
      const resolvedId = documentId ?? leaf?.activeTabId ?? null
      this.focusEpoch++
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null
      if (activeEl instanceof HTMLElement) {
        const activeSlot = activeEl.closest<HTMLElement>('.editor-pane-slot')
        if (activeSlot && activeSlot.dataset.paneId !== paneId) {
          activeEl.blur()
        }
      }
      if (!resolvedId) {
        this.pendingFocusRequest = null
        return
      }
      const request: PendingEditorFocusRequest = {
        paneId,
        documentId: resolvedId,
        epoch: this.focusEpoch
      }
      this.pendingFocusRequest = request
      bus.emit('editor-focus', request)
    },

    CANCEL_PENDING_EDITOR_FOCUS(): void {
      this.focusEpoch++
      this.pendingFocusRequest = null
    },

    CONSUME_PENDING_EDITOR_FOCUS(paneId: string, documentId: string, epoch: number): void {
      if (
        this.pendingFocusRequest?.paneId === paneId &&
        this.pendingFocusRequest.documentId === documentId &&
        this.pendingFocusRequest.epoch === epoch
      ) {
        this.pendingFocusRequest = null
      }
    },

    async copyGithubSlug(key: string): Promise<boolean> {
      const item = this.listToc.find((i) => i.slug === key)

      if (item) {
        try {
          return await window.electron.clipboard.writeText(`#${item.anchor ?? item.githubSlug}`)
        } catch {
          return false
        }
      } else {
        console.warn(t('store.editor.tocItemNotFound', { key }))
        return false
      }
    },

    /**
     * Push a tab specific notification on stack that never disappears.
     */
    pushTabNotification(data: PushTabNotificationPayload): void {
      const defaultAction: FileNotification['action'] = () => {}
      const { tabId, msg } = data
      const action = data.action || defaultAction
      const showConfirm = data.showConfirm || false
      const style = data.style || 'info'
      const exclusiveType = data.exclusiveType || ''

      const tab = this.tabs.find((t) => t.id === tabId)
      if (!tab) {
        console.error(t('store.editor.tabNotFound'))
        return
      }

      const { notifications } = tab

      if (exclusiveType) {
        const index = notifications.findIndex((n) => n.exclusiveType === exclusiveType)
        if (index >= 0) {
          notifications.splice(index, 1)
        }
      }

      notifications.push({
        msg,
        showConfirm,
        style,
        exclusiveType,
        action
      })
    },

    loadChange(change: FileChangePayload): void {
      const { tabs, currentFile } = this
      const { data, pathname } = change
      const {
        isMixedLineEndings,
        lineEnding,
        adjustLineEndingOnSave,
        trimTrailingNewline,
        encoding,
        markdown,
        filename
      } = data
      const tab = tabs.find((t) => window.fileUtils.isSamePathSync(t.pathname, pathname))
      if (!tab) {
        console.error('loadChange: Cannot find tab in tab list.')
        notice.notify({
          title: t('store.editor.errorLoadingTabTitle'),
          message: t('store.editor.errorLoadingTabMessage'),
          type: 'error',
          time: 20000,
          showConfirm: false
        })
        return
      }

      const oldId = tab.id
      const newFileState = createDocumentState({
        markdown, filename, pathname, encoding, lineEnding, adjustLineEndingOnSave, trimTrailingNewline
      }, oldId)
      const oldNotifications = tab.notifications.filter(
        (item) => item.exclusiveType !== 'file_changed'
      )
      const readOnly = tab.readOnly
      // Preserve scroll across external reload so the editor stays put.
      const oldScrollTop = tab.scrollTop
      let oldHistory: IFileState['history'] | null = null
      const histIndex = tab.history.index
      if (histIndex >= 0 && tab.history.stack.length >= 1) {
        const entry = tab.history.stack[histIndex]
        if (entry) {
          oldHistory = {
            stack: [entry],
            index: 0
          }
        }

        tab.history.index--
        tab.history.stack.pop()
      }

      Object.assign(tab, newFileState)
      tab.readOnly = readOnly
      tab.acceptedDiskSha256 = data.rawBaseline?.rawSha256
      tab.diskMissing = false
      tab.diskConflict = false
      tab.id = oldId
      tab.notifications = oldNotifications
      tab.scrollTop = oldScrollTop
      if (oldHistory) {
        tab.history = oldHistory
      }

      if (isMixedLineEndings && typeof lineEnding === 'string') {
        this.pushTabNotification({
          tabId: tab.id,
          msg: t('store.editor.mixedLineEndingsNormalized', {
            name: filename,
            lineEnding: lineEnding.toUpperCase()
          }),
          showConfirm: false,
          style: 'info',
          exclusiveType: ''
        })
      }

      const ownerPane = findPaneForTab(this.paneLayout.root, tab.id)
      const isVisibleInPane = !!ownerPane && ownerPane.activeTabId === tab.id
      if (isVisibleInPane && ownerPane) {
        if (currentFile && tab.id === currentFile.id) {
          this.activeSelection = null
          this.currentFile = tab
        }
        const { id, cursor, history, scrollTop, muyaIndexCursor } = tab // Should not use blocks history as this is loaded from disk
        if (isDrawingPath(pathname || tab.filename)) {
          if (this.currentFile?.id === id) this.UPDATE_TOC([], id)
        } else {
          const isInactivePane = ownerPane.id !== this.paneLayout.activePaneId
          preserveDrawingFocus(() => bus.emit('file-changed', {
            paneId: ownerPane.id,
            id,
            markdown: tab.markdown,
            pathname: tab.pathname,
            readOnly: tab.readOnly,
            muyaIndexCursor,
            cursor,
            renderCursor: !isInactivePane,
            history,
            scrollTop,
            // External disk reload: the engine handler records the new content as a
            // single invertible undo boundary (replaceContent) instead of clearing
            // history (setContent), so the first undo restores the pre-reload doc.
            isReload: true,
            preserveFocus: !!drawingDialog.value || isInactivePane
          }))
        }
      } else {
        // Non-active tab changed on disk: invalidate cached document state without rebuilding on the active frame.
        bus.emit('background-file-reloaded', tab.id)
      }
      scheduleWindowCheckpoint()
    },

    notifyDiskConflict(tab: IFileState, change: FileChangePayload): void {
      tab.diskConflict = true
      diskNotifications.set(tab, change)
      this.pushTabNotification({
        tabId: tab.id,
        msg: t('store.editor.fileChangedOnDisk', { name: tab.filename }),
        showConfirm: true,
        exclusiveType: 'file_changed',
        action: (status) => {
          if (diskNotifications.get(tab) !== change) return
          diskNotifications.delete(tab)
          if (status && tab.diskConflict && !tab.diskMissing && this.tabs.includes(tab)) this.loadChange(change)
        }
      })
      scheduleWindowCheckpoint()
    },

    FORMAT_LINK_CLICK({ data, dirname }: FormatLinkClickPayload): void {
      if (data.href && data.href[0] === '#') {
        this.SCROLL_TO_ANCHOR(data.href.substring(1))
        return
      }

      window.electron.ipcRenderer.send('mt::format-link-click', {
        data,
        dirname,
        ...(this.currentFile?.readOnly ? { readOnly: true } : {})
      })
    },

    SCROLL_TO_ANCHOR(anchor: string): void {
      let anchorSlug = anchor
      try {
        anchorSlug = decodeURIComponent(anchor)
      } catch {
        // Not valid percent-encoding (e.g. `#100%`): match it as written.
      }
      if (!anchorSlug) return
      const file = this.currentFile
      if (file && isPdfPath(file.pathname)) {
        const page = pdfPage(anchorSlug)
        if (page) {
          file.pdfPage = page
          file.pdfRevision = (file.pdfRevision ?? 0) + 1
        }
        return
      }

      const buffered = this.bufferedOutline?.fileId === this.currentFile?.id ? this.bufferedOutline : undefined
      const matches = (item: TocItem) => (item.anchor ?? item.githubSlug) === anchorSlug
      const indexed = buffered?.items.find(matches)
      const complete = buffered && !buffered.updating && !buffered.failed && buffered.scannedPages === buffered.pageCount
      if (!complete && usesMarkdownViewport(this.currentFile) && this.currentFile?.bufferedViewportPartial) {
        bus.emit('scroll-to-buffered-anchor', anchorSlug)
        return
      }
      const heading = indexed ?? (complete ? undefined : this.listToc.find(matches))
      if (heading) {
        bus.emit('scroll-to-header', heading.slug)
        return
      }

      this.REVEAL_CUSTOM_ANCHOR(anchorSlug)
    },

    REVEAL_CUSTOM_ANCHOR(anchorSlug: string): void {
      const pane = document.querySelector('.editor-pane-slot.active')
      const anchorElement = pane?.querySelector(`#${CSS.escape(anchorSlug)}`)
      if (anchorElement) {
        bus.emit('scroll-to-anchor-element', anchorElement)
      }
    },

    LISTEN_SCREEN_SHOT(): void {
      window.electron.ipcRenderer.on('mt::screenshot-captured', (_, filePath) => {
        bus.emit('screenshot-captured', filePath)
      })
    },

    ASK_FOR_IMAGE_AUTO_PATH(src: string): Promise<string[]> {
      if (!this.currentFile) return Promise.resolve([])
      const { pathname } = this.currentFile
      if (pathname) {
        let rs: (value: string[]) => void = () => {}
        const promise = new Promise<string[]>((resolve) => {
          rs = resolve
        })
        const id = getUniqueId()
        // Dynamic IPC channel — not part of the static IpcMainEventChannels contract.
        ;(
          window.electron.ipcRenderer.once as (
            channel: string,
            listener: (event: unknown, files: string[]) => void
          ) => void
        )(`mt::response-of-image-path-${id}`, (_: unknown, files: string[]) => {
          rs(files)
        })
        window.electron.ipcRenderer.send('mt::ask-for-image-auto-path', {
          pathname,
          src,
          id,
          currentFile: deepClone(this.currentFile)
        })
        return promise
      } else {
        return Promise.resolve([])
      }
    },

    SEARCH(value: IFileState['searchMatches'], documentId?: string): void {
      const target = documentId
        ? this.tabs.find((tab) => tab.id === documentId) ?? null
        : this.currentFile
      if (!target) return
      target.searchMatches = {
        ...deepClone(value),
        selectedText: target.searchMatches.selectedText ?? ''
      }
    },

    SHOW_IMAGE_DELETION_URL(deletionUrl: string): void {
      notice
        .notify({
          title: t('store.editor.imageDeletionUrlTitle'),
          message: t('store.editor.imageDeletionUrlMessage', { url: deletionUrl }),
          showConfirm: true,
          time: 20000
        })
        .then(() => {
          window.electron.clipboard.writeText(deletionUrl)
        })
        // Dismissing the notice rejects; declining to copy is not a failure.
        .catch(() => {})
    },

    UPDATE_LINE_ENDING_MENU(): void {
      if (!this.currentFile) return
      const { lineEnding } = this.currentFile
      if (lineEnding) {
        const { windowId } = window.marktext?.env ?? { windowId: -1 }
        window.electron.ipcRenderer.send(
          'mt::update-line-ending-menu',
          windowId,
          lineEnding as LineEnding
        )
      }
    },

    // Flush any edit still queued in the engine's rAF batch into its owning
    // tab before its markdown is read to persist — otherwise an edit made in
    // the same frame as the read is silently dropped (#3803, #2938). When no
    // target is passed, every mounted pane flushes its active document.
    flushActiveEditor(target?: { paneId?: string; documentId?: string }): void {
      bus.emit('flush-active-editor', target)
    },

    UPDATE_DRAWING(id: string, content: string): void {
      const file = this.tabs.find(tab => tab.id === id)
      if (!file || file.readOnly || file.markdown === content || !isDrawingPath(file.pathname || file.filename)) return
      file.markdown = content
      file.isPreview = false
      file.isSaved = false
      if (file.pathname && usePreferencesStore().autoSave) this.HANDLE_AUTO_SAVE(file)
      scheduleWindowCheckpoint()
    },

    UPDATE_LARGE_FILE_PAGE(id: string, page: number): void {
      const file = this.tabs.find(tab => tab.id === id)
      if (file && usesMarkdownViewport(file) && file.largeFilePage !== page) {
        file.largeFilePage = page
        scheduleWindowCheckpoint()
      }
    },

    UPDATE_LARGE_FILE_EDITS(id: string, edits: string): void {
      const file = this.tabs.find(tab => tab.id === id)
      if (file?.largeFileEdits === undefined || file.readOnly || file.largeFileSaving) return
      if (file.largeFileEdits !== edits && this.activeSelection?.documentId === id) this.activeSelection = null
      file.largeFileEdits = edits
      file.isSaved = !edits
      if (edits) file.isPreview = false
      if (edits && file.pathname && !file.diskConflict && !file.modeChanging && usePreferencesStore().autoSave)
        this.HANDLE_AUTO_SAVE(file)
    },

    MARK_MEMORY_BUFFER_DIRTY(id: string): void {
      const file = this.tabs.find(tab => tab.id === id)
      if (!file?.bufferedMemory || file.readOnly) return
      if (this.activeSelection?.documentId === id) this.activeSelection = null
      file.bufferedContentRevision = (file.bufferedContentRevision ?? 0) + 1
      file.isSaved = false
      file.isPreview = false
      scheduleWindowCheckpoint()
    },

    UPDATE_BUFFERED_DOCUMENT_VIEW(id: string, markdown: string | undefined, partial: boolean, sizeBytes: number): void {
      const file = this.tabs.find(tab => tab.id === id)
      if (!file || !usesMarkdownViewport(file)) return
      file.bufferedDocumentComplete = markdown !== undefined
      file.bufferedViewportPartial = partial
      if (file.bufferedMemory) return
      file.largeFileSizeBytes = sizeBytes
      if (markdown !== undefined && file.markdown !== markdown) this.invalidateSelection(file.id, markdown)
      file.markdown = markdown ?? ''
    },

    FILE_SAVE({ waitForResult = false } = {}): Promise<SaveDocumentResult> | void {
      if (!waitForResult && drawingDialog.value) {
        void drawingDialog.value.save?.()
        return
      }
      if (!this.currentFile || this.currentFile.readOnly || this.currentFile.modeChanging) return
      const session = getSessionActions()
      if (!session) return
      this.flushActiveEditor()
      const result = session.save(this.currentFile.id)
      if (waitForResult) return result
      void result.catch(console.error)
    },

    LISTEN_FOR_SAVE(): void {
      window.electron.ipcRenderer.on('mt::editor-ask-file-save', () => {
        this.FILE_SAVE()
      })
      bus.on('mt::editor-ask-file-save', () => {
        this.FILE_SAVE()
      })
    },

    FILE_SAVE_AS(): void {
      if (!this.currentFile || this.currentFile.readOnly || this.currentFile.modeChanging) return
      const session = getSessionActions()
      if (!session) return
      this.flushActiveEditor()
      void session.save(this.currentFile.id, true).catch(console.error)
    },

    LISTEN_FOR_SAVE_AS(): void {
      window.electron.ipcRenderer.on('mt::editor-ask-file-save-as', () => {
        this.FILE_SAVE_AS()
      })
      bus.on('mt::editor-ask-file-save-as', () => {
        this.FILE_SAVE_AS()
      })
    },



    ASK_FOR_SAVE_ALL(closeTabs: boolean): void {
      const session = getSessionActions()
      if (session) void session.saveAll(closeTabs).catch(console.error)
    },

    MOVE_FILE_TO(): void {
      if (this.currentFile?.readOnly && !this.currentFile.pathname) return
      if (!this.currentFile) return
      if (!this.currentFile.pathname) {
        this.FILE_SAVE()
        return
      }
      this.flushActiveEditor()
      const { id, pathname } = this.currentFile
      window.electron.ipcRenderer.send('mt::response-file-move-to', { id, pathname })
    },

    LISTEN_FOR_MOVE_TO(): void {
      window.electron.ipcRenderer.on('mt::editor-move-file', () => {
        this.MOVE_FILE_TO()
      })
      bus.on('mt::editor-move-file', () => {
        this.MOVE_FILE_TO()
      })
    },

    LISTEN_FOR_RENAME(): void {
      window.electron.ipcRenderer.on('mt::editor-rename-file', () => {
        this.RESPONSE_FOR_RENAME()
      })
      bus.on('mt::editor-rename-file', () => {
        this.RESPONSE_FOR_RENAME()
      })
    },

    RESPONSE_FOR_RENAME(): void {
      if (this.currentFile?.readOnly && !this.currentFile.pathname) return
      if (!this.currentFile) return
      if (!this.currentFile.pathname) {
        this.FILE_SAVE()
        return
      }
      this.flushActiveEditor()
      bus.emit('rename')
    },

    RENAME(newFilename: string): void {
      if (!this.currentFile) return
      const { id, pathname, filename } = this.currentFile
      if (typeof filename === 'string' && filename !== newFilename) {
        const newPathname = window.path.join(window.path.dirname(pathname), newFilename)
        window.electron.ipcRenderer.send('mt::rename', {
          id,
          pathname,
          newPathname,
          currentFile: deepClone(this.currentFile)
        })
      }
    },

    RENAME_IF_NEEDED({ src, dest }: { src: string; dest: string }): void {
      this.tabs.forEach((tab) => {
        if (window.fileUtils.isSamePathSync(tab.pathname, src)) {
          tab.pathname = dest
          tab.filename = window.path.basename(dest)
        }
      })
      // Keep DIRNAME in sync when the active tab is the one being renamed,
      // so link resolution / dirname-based lookups don't keep using the old
      // folder until the user switches tabs.
      if (this.currentFile != null && window.fileUtils.isSamePathSync(this.currentFile.pathname, dest)) {
        window.DIRNAME = window.path.dirname(dest)
      }
      scheduleWindowCheckpoint()
    },

    FOCUS_PANE(paneId: string): void {
      const leaf = findPaneLeaf(this.paneLayout.root, paneId)
      if (!leaf) return
      const alreadyActive = this.paneLayout.activePaneId === paneId
      const nextFile = leaf.activeTabId
        ? this.tabs.find((tab) => tab.id === leaf.activeTabId) ?? null
        : null
      if (alreadyActive && this.currentFile?.id === nextFile?.id) return

      this.paneLayout = {
        ...this.paneLayout,
        activePaneId: paneId
      }
      const pendingId = this.pendingTabSelections[paneId]
      this.pendingTabSelection = pendingId ? { id: pendingId } : null

      if (this.currentFile?.id !== nextFile?.id) {
        this.currentFile = nextFile
        window.DIRNAME = nextFile?.pathname ? window.path.dirname(nextFile.pathname) : ''
        this.activeSelection = null
        this.SET_SELECTION_WORD_COUNT(null)
        this.restoreTocForDocument(nextFile?.id)
        queueMicrotask(() => this.UPDATE_LINE_ENDING_MENU())
      }

      this.syncActivePaneSourceMode()
      // Focusing an already-visible pane must never broadcast `file-changed` or steal DOM caret.
      bus.emit('active-pane-changed', { paneId, documentId: nextFile?.id ?? null })
      scheduleWindowCheckpoint()
    },

    RESTORE_PANE_LAYOUT(
      files: IFileState[],
      persistedLayout: EditorPaneLayoutState | undefined,
      preferredActiveId: string | null
    ): void {
      tocByDocument.clear()
      for (const id of pendingActivations.keys()) cancelActivation(id)
      this.$patch((state) => {
        state.tabs = files
        state.currentFile = null
        state.pendingTabSelection = null
        state.pendingTabSelections = {}
        state.pendingFocusRequest = null
        state.listToc = []
        state.toc = []
        state.activeHeadingSlug = null
        state.tocIsLocal = false
        state.bufferedOutline = undefined
        state.activeSelection = null
        cancelSelectionCount()
        state.selectionWordCount = null
      })
      const reconciled = reconcileEditorPaneLayout(
        persistedLayout,
        files.map((file) => file.id),
        preferredActiveId
      )
      const preferences = usePreferencesStore()
      const hasExplicitSource = collectPaneLeaves(reconciled.root).some((leaf) => leaf.sourceCode)
      this.paneLayout = preferences.sourceCode && !hasExplicitSource
        ? setAllPanesSourceCode(reconciled, true)
        : reconciled
      this.syncTabsOrderFromLayout()
      if (this.paneCount > 1) {
        this.pinVisiblePreviewTabs()
      }
      this.syncCurrentFileFromActivePane(false)
      for (const leaf of collectPaneLeaves(this.paneLayout.root)) {
        if (!leaf.activeTabId) continue
        const file = this.tabs.find((tab) => tab.id === leaf.activeTabId)
        if (!file) continue
        const isInactive = leaf.id !== this.paneLayout.activePaneId
        this.emitFileChangedForPane(leaf.id, file, {
          renderCursor: !isInactive,
          preserveFocus: isInactive
        })
      }
      queueMicrotask(() => this.UPDATE_LINE_ENDING_MENU())
    },

    ADD_BACKGROUND_TAB(file: IFileState, paneId?: string): void {
      if (!this.tabs.some((tab) => tab.id === file.id)) {
        this.tabs.push(file)
      }
      const targetPaneId = paneId ?? this.paneLayout.activePaneId
      this.paneLayout = addTabToPane(this.paneLayout, targetPaneId, file.id, false)
      scheduleWindowCheckpoint()
    },

    PRESS_TAB(event: PointerEvent, file: IFileState): void {
      const paneId = this.getPaneIdForTab(file.id)
      if (!paneId) return
      startTabPress(event, paneId, file.id, signal => {
        const view = splitTabActivations.get(paneId)
        if (usePreferencesStore().switchTabOnPress && !event.altKey && !event.ctrlKey && !event.metaKey &&
          !event.shiftKey && !view?.isComposing?.() && !splitTabActivations.get(this.activePaneId)?.isComposing?.()) {
          claimTabPress(true)
          this.CANCEL_PENDING_EDITOR_FOCUS()
          this.ACTIVATE_TAB(file, paneId, 'press', event.timeStamp, event.timeStamp)
          return
        }
        if (this.pendingTabSelections[paneId] || this.getPaneSelectedTabId(paneId) === file.id) return
        claimTabHover(paneId, file.id, signal)
        view?.prewarmTab(file, signal)
      })
    },

    CLICK_TAB(event: MouseEvent, file: IFileState): void {
      const paneId = this.getPaneIdForTab(file.id)
      if (!paneId || shouldIgnoreTabClick(event, file.id) || (event.detail > 0 && activatedOnPress(file.id))) return
      const pressed = hasTabPress(paneId, file.id)
      const down = pressed ? tabPressTime() : undefined
      if (pressed) {
        claimTabPress()
        this.CANCEL_PENDING_EDITOR_FOCUS()
      }
      this.ACTIVATE_TAB(file, paneId, 'click', event.timeStamp, down)
    },

    ACTIVATE_TAB(file: IFileState, paneId: string, trigger: 'press' | 'click', time: number, down?: number): void {
      claimTabHover(paneId, file.id)
      if (this.getPaneSelectedTabId(paneId) === file.id) {
        if (this.activePaneId !== paneId) this.FOCUS_PANE(paneId)
        return
      }
      recordTabIntent(paneId, file.id, trigger, time, down)
      const view = splitTabActivations.get(paneId)
      if (!view || view.canActivateImmediately(file)) {
        this.UPDATE_CURRENT_FILE(file, { paneId })
      } else {
        this.SELECT_PENDING_TAB(file.id, view.prepareTabActivation, paneId, down !== undefined)
      }
    },

    SELECT_TAB_AFTER_PAINT(id: string, prepare?: PrepareTabActivation, paneId?: string): void {
      this.SELECT_PENDING_TAB(id, prepare, paneId, false)
    },

    SELECT_PENDING_TAB(id: string, prepare: PrepareTabActivation | undefined, paneId: string | undefined, startNow: boolean): void {
      const ownerPane = (paneId ? findPaneLeaf(this.paneLayout.root, paneId) : null) ??
        findPaneForTab(this.paneLayout.root, id) ??
        this.activePane
      const targetPaneId = ownerPane.id
      if (id === ownerPane.activeTabId) {
        this.clearPendingTabSelection(targetPaneId)
        if (targetPaneId !== this.paneLayout.activePaneId) {
          this.FOCUS_PANE(targetPaneId)
        }
        return
      }

      if (targetPaneId !== this.paneLayout.activePaneId) {
        this.paneLayout = { ...this.paneLayout, activePaneId: targetPaneId }
      }
      this.pendingTabSelection = { id }
      if (pendingActivations.get(targetPaneId)?.id === id && this.pendingTabSelections[targetPaneId] === id) return
      cancelActivation(targetPaneId)
      const pending: PendingActivation = { id, controller: new AbortController() }
      pendingActivations.set(targetPaneId, pending)
      this.pendingTabSelections[targetPaneId] = id
      const isPending = () =>
        pendingActivations.get(targetPaneId) === pending &&
        this.pendingTabSelections[targetPaneId] === id &&
        !!findPaneLeaf(this.paneLayout.root, targetPaneId)
      const activate = () => {
        if (!isPending()) return
        pendingActivations.delete(targetPaneId)
        delete this.pendingTabSelections[targetPaneId]
        const file = this.tabById.get(id)
        if (!file) {
          if (this.paneLayout.activePaneId === targetPaneId) this.pendingTabSelection = null
          return
        }
        if (this.paneLayout.activePaneId !== targetPaneId) {
          // Focus moved to another pane while this tab prepared; finish switching only the target pane silently.
          const targetLeaf = findPaneLeaf(this.paneLayout.root, targetPaneId)
          if (!targetLeaf || !targetLeaf.tabIds.includes(file.id) || targetLeaf.activeTabId === file.id) return
          const outgoingFile = targetLeaf.activeTabId
            ? this.tabById.get(targetLeaf.activeTabId) ?? null
            : null
          if (outgoingFile) {
            this.flushActiveEditor({ paneId: targetPaneId, documentId: outgoingFile.id })
            getSessionActions()?.captureView(outgoingFile.id)
          }
          this.paneLayout = activatePaneTab(this.paneLayout, targetLeaf, file.id, false)
          this.emitFileChangedForPane(targetPaneId, file, {
            renderCursor: false,
            preserveFocus: true
          })
          scheduleWindowCheckpoint()
          return
        }
        this.UPDATE_CURRENT_FILE(file, { paneId: targetPaneId })
      }
      const start = () => {
        pending.frame = undefined
        if (!isPending()) return
        const file = this.tabById.get(id)
        const preparation = file ? prepare?.(file, isPending, pending.controller.signal) : undefined
        if (preparation) {
          void preparation.then(activate, (error) => {
            if (isPending() && this.tabById.has(id)) {
              reportRendererError(error, 'tab-prepare', true)
            }
            activate()
          })
        } else {
          activate()
        }
      }
      if (startNow) {
        start()
        return
      }
      // Without a preceding press, let the selection paint before cold preparation.
      pending.frame = requestAnimationFrame(() => {
        if (!isPending()) return
        pending.frame = requestAnimationFrame(start)
      })
    },

    SELECT_TAB_BY_SHORTCUT(file: IFileState, paneId?: string): void {
      const targetPaneId = paneId ?? findPaneForTab(this.paneLayout.root, file.id)?.id ?? this.paneLayout.activePaneId
      claimTabHover(targetPaneId, file.id)
      recordTabIntent(targetPaneId, file.id, 'shortcut')
      const splitTabActivation = getSplitTabActivation(targetPaneId)
      const prepare = usesMarkdownViewport(file) ||
        usePreferencesStore().editorLayout === 'split' && file.markdown.length >= LARGE_TAB_MARKDOWN_CHARS
      if (splitTabActivation && prepare && !file.readOnly &&
        !isPdfPath(file.pathname) && !isImageViewerPath(file.pathname) && !isDrawingPath(file.pathname || file.filename) && !splitTabActivation.canActivateImmediately(file)) {
        this.SELECT_PENDING_TAB(file.id, splitTabActivation.prepareTabActivation, targetPaneId, true)
      } else {
        this.UPDATE_CURRENT_FILE(file, { paneId: targetPaneId })
      }
    },

    UPDATE_CURRENT_FILE(currentFile: IFileState, options?: { paneId?: string; splitSide?: PaneSplitSide }): void {
      const existingOwner = findPaneForTab(this.paneLayout.root, currentFile.id)
      const isNewTab = !this.tabById.has(currentFile.id)

      // Focusing a tab that is already the active visible tab of some pane must NOT reload its editor.
      if (!isNewTab && existingOwner && existingOwner.activeTabId === currentFile.id && !options?.splitSide) {
        this.clearPendingTabSelection(existingOwner.id)
        if (existingOwner.id !== this.paneLayout.activePaneId || this.currentFile?.id !== currentFile.id) {
          this.FOCUS_PANE(existingOwner.id)
        } else {
          this.UPDATE_LINE_ENDING_MENU()
        }
        return
      }

      if (isNewTab) {
        this.tabs.push(currentFile)
      }

      // New file opened directly into a freshly created split pane.
      if (options?.splitSide) {
        const targetPaneId = options.paneId ?? this.paneLayout.activePaneId
        this.flushActiveEditor()
        this.pinVisiblePreviewTabs(currentFile.id)
        const nextLayout = splitPaneWithNewTab(this.paneLayout, targetPaneId, options.splitSide, currentFile.id)
        if (nextLayout) {
          this.paneLayout = nextLayout
          this.syncTabsOrderFromLayout()
          this.pendingTabSelection = null
          this.syncCurrentFileFromActivePane()
          this.activeSelection = null
          this.SET_SELECTION_WORD_COUNT(null)
          this.restoreTocForDocument(currentFile.id)
          this.emitFileChangedForPane(nextLayout.activePaneId, currentFile)
          bus.emit('active-pane-changed', { paneId: nextLayout.activePaneId, documentId: currentFile.id })
          this.REQUEST_PANE_EDITOR_FOCUS(nextLayout.activePaneId, currentFile.id)
          queueMicrotask(() => this.UPDATE_LINE_ENDING_MENU())
          scheduleWindowCheckpoint()
          return
        }
      }

      const targetPaneId = existingOwner?.id ?? options?.paneId ?? this.paneLayout.activePaneId
      const targetLeaf = existingOwner ?? findPaneLeaf(this.paneLayout.root, targetPaneId) ?? this.activePane
      const oldPaneFile = targetLeaf.activeTabId
        ? this.tabById.get(targetLeaf.activeTabId) ?? null
        : null

      this.clearPendingTabSelection(targetLeaf.id)

      const didChangePaneFile = oldPaneFile == null || oldPaneFile.id !== currentFile.id
      if (didChangePaneFile) {
        const { id, markdown, pathname } = currentFile
        const nextIsDrawing = isDrawingPath(pathname || currentFile.filename)
        const prevIsDrawing = !!oldPaneFile && isDrawingPath(oldPaneFile.pathname || oldPaneFile.filename)
        const sourceCodeActive = usesSourceView(currentFile, this.isPaneSourceMode(targetLeaf.id))
        startTabSwitchTrace({
          paneId: targetLeaf.id,
          buffered: usesMarkdownViewport(currentFile),
          toId: id,
          fromId: oldPaneFile?.id ?? null,
          chars: typeof markdown === 'string' ? markdown.length : 0,
          mode: nextIsDrawing ? 'drawing' : sourceCodeActive ? 'source' : 'wysiwyg',
          crossedDrawing: nextIsDrawing !== prevIsDrawing
        })
        // Flush the outgoing tab of this pane while it is still bound to its editor.
        if (oldPaneFile) {
          this.flushActiveEditor({ paneId: targetLeaf.id, documentId: oldPaneFile.id })
          const timer = getActivationTimer()
          const start = timer ? performance.now() : 0
          getSessionActions()?.captureView(oldPaneFile.id)
          timer?.('viewCapture', start)
        }
        markTabSwitchFlush()
      }

      this.paneLayout = existingOwner
        ? activatePaneTab(this.paneLayout, existingOwner, currentFile.id)
        : addTabToPane(this.paneLayout, targetLeaf.id, currentFile.id, true)
      if (this.paneCount > 1) {
        this.pinVisiblePreviewTabs()
      }

      const previousGlobalId = this.currentFile?.id ?? null
      this.syncCurrentFileFromActivePane()
      if (previousGlobalId !== currentFile.id) {
        this.activeSelection = null
        this.SET_SELECTION_WORD_COUNT(null)
        this.restoreTocForDocument(currentFile.id)
        bus.emit('active-pane-changed', { paneId: this.paneLayout.activePaneId, documentId: currentFile.id })
      }

      if (didChangePaneFile) {
        this.emitFileChangedForPane(this.paneLayout.activePaneId, currentFile)
        finishTabSwitchSync()
      }

      if (didChangePaneFile || previousGlobalId !== currentFile.id) {
        queueMicrotask(() => this.UPDATE_LINE_ENDING_MENU())
        scheduleWindowCheckpoint()
      } else {
        this.UPDATE_LINE_ENDING_MENU()
      }
    },

    SPLIT_PANE_WITH_TAB({
      tabId,
      targetPaneId,
      side
    }: {
      tabId: string
      targetPaneId?: string
      side: PaneSplitSide
    }): void {
      const sourcePane = findPaneForTab(this.paneLayout.root, tabId)
      if (!sourcePane) return
      const resolvedTarget = targetPaneId ?? sourcePane.id
      const previousSourceActiveId = sourcePane.activeTabId
      this.flushActiveEditor()
      if (previousSourceActiveId) getSessionActions()?.captureView(previousSourceActiveId)
      if (tabId !== previousSourceActiveId) getSessionActions()?.captureView(tabId)
      this.pinVisiblePreviewTabs(tabId)

      const nextLayout = splitPaneWithTab(this.paneLayout, sourcePane.id, tabId, resolvedTarget, side)
      if (!nextLayout) return

      this.clearPendingTabSelection(sourcePane.id)
      this.paneLayout = nextLayout
      this.syncTabsOrderFromLayout()
      this.pinVisiblePreviewTabs()
      this.syncCurrentFileFromActivePane()
      this.activeSelection = null
      this.SET_SELECTION_WORD_COUNT(null)
      this.restoreTocForDocument(this.currentFile?.id)

      // Refresh surviving source pane if moving its active tab exposed a neighbor tab.
      const survivingSource = findPaneLeaf(this.paneLayout.root, sourcePane.id)
      if (survivingSource?.activeTabId && survivingSource.activeTabId !== previousSourceActiveId) {
        const nextSourceFile = this.tabs.find((tab) => tab.id === survivingSource.activeTabId)
        if (nextSourceFile) {
          this.emitFileChangedForPane(survivingSource.id, nextSourceFile, {
            renderCursor: false,
            preserveFocus: true
          })
        }
      }

      bus.emit('active-pane-changed', {
        paneId: this.paneLayout.activePaneId,
        documentId: this.currentFile?.id ?? null
      })
      this.REQUEST_PANE_EDITOR_FOCUS(this.paneLayout.activePaneId, this.currentFile?.id)
      queueMicrotask(() => this.UPDATE_LINE_ENDING_MENU())
      scheduleWindowCheckpoint()
    },

    SPLIT_PANE_NEW_TAB({ targetPaneId, side }: { targetPaneId?: string; side: PaneSplitSide }): void {
      const session = getSessionActions()
      if (!session) return
      const resolvedTarget = targetPaneId ?? this.paneLayout.activePaneId
      this.pinVisiblePreviewTabs()
      void session.create('', true, '', { targetPaneId: resolvedTarget, splitSide: side }).catch(console.error)
    },

    MOVE_TAB_TO_PANE({
      tabId,
      targetPaneId,
      insertIndex
    }: {
      tabId: string
      targetPaneId: string
      insertIndex?: number
    }): void {
      const sourcePane = findPaneForTab(this.paneLayout.root, tabId)
      const targetPane = findPaneLeaf(this.paneLayout.root, targetPaneId)
      if (!sourcePane || !targetPane) return

      if (sourcePane.id === targetPane.id) {
        this.paneLayout = moveTabToPane(this.paneLayout, tabId, targetPaneId, insertIndex)
        this.syncTabsOrderFromLayout()
        scheduleWindowCheckpoint()
        return
      }

      const previousSourceActiveId = sourcePane.activeTabId
      const previousTargetActiveId = targetPane.activeTabId
      this.flushActiveEditor()
      if (previousSourceActiveId) getSessionActions()?.captureView(previousSourceActiveId)
      if (previousTargetActiveId) getSessionActions()?.captureView(previousTargetActiveId)
      this.pinVisiblePreviewTabs(tabId)

      this.paneLayout = moveTabToPane(this.paneLayout, tabId, targetPaneId, insertIndex)
      this.clearPendingTabSelection(sourcePane.id)
      this.clearPendingTabSelection(targetPaneId)
      this.syncTabsOrderFromLayout()
      this.pinVisiblePreviewTabs()
      this.syncCurrentFileFromActivePane()
      this.activeSelection = null
      this.SET_SELECTION_WORD_COUNT(null)
      this.restoreTocForDocument(this.currentFile?.id)

      const movedFile = this.tabs.find((tab) => tab.id === tabId)
      if (movedFile) {
        this.emitFileChangedForPane(targetPaneId, movedFile)
      }
      const survivingSource = findPaneLeaf(this.paneLayout.root, sourcePane.id)
      if (survivingSource?.activeTabId && survivingSource.activeTabId !== previousSourceActiveId) {
        const nextSourceFile = this.tabs.find((tab) => tab.id === survivingSource.activeTabId)
        if (nextSourceFile) {
          this.emitFileChangedForPane(survivingSource.id, nextSourceFile, {
            renderCursor: false,
            preserveFocus: true
          })
        }
      }

      bus.emit('active-pane-changed', {
        paneId: this.paneLayout.activePaneId,
        documentId: this.currentFile?.id ?? null
      })
      this.REQUEST_PANE_EDITOR_FOCUS(this.paneLayout.activePaneId, this.currentFile?.id)
      queueMicrotask(() => this.UPDATE_LINE_ENDING_MENU())
      scheduleWindowCheckpoint()
    },

    MOVE_TAB_TO_OTHER_PANE(tabId?: string): void {
      const targetTabId = tabId ?? this.currentFile?.id
      if (!targetTabId) return
      const owner = findPaneForTab(this.paneLayout.root, targetTabId)
      if (!owner) return
      const leaves = collectPaneLeaves(this.paneLayout.root)
      if (leaves.length <= 1) {
        if (owner.tabIds.length > 1) {
          this.SPLIT_PANE_WITH_TAB({ tabId: targetTabId, targetPaneId: owner.id, side: 'right' })
        }
        return
      }
      const otherId = findAdjacentPane(this.paneLayout.root, owner.id, 'next')
      if (!otherId || otherId === owner.id) return
      this.MOVE_TAB_TO_PANE({ tabId: targetTabId, targetPaneId: otherId })
    },

    CLOSE_PANE(paneId?: string): void {
      const targetId = paneId ?? this.paneLayout.activePaneId
      const leaf = findPaneLeaf(this.paneLayout.root, targetId)
      const session = getSessionActions()
      if (!leaf || !session || leaf.tabIds.length === 0) return
      void session.close([...leaf.tabIds]).catch(console.error)
    },

    MERGE_ALL_PANES(): void {
      if (this.paneCount <= 1) return
      this.flushActiveEditor()
      for (const leaf of this.paneLeaves) {
        if (leaf.activeTabId) getSessionActions()?.captureView(leaf.activeTabId)
      }
      this.paneLayout = mergeAllPanes(this.paneLayout)
      this.syncTabsOrderFromLayout()
      this.clearPendingTabSelection()
      this.syncCurrentFileFromActivePane()
      bus.emit('active-pane-changed', {
        paneId: this.paneLayout.activePaneId,
        documentId: this.currentFile?.id ?? null
      })
      scheduleWindowCheckpoint()
    },

    RESIZE_SPLIT(
      splitId: string,
      dividerIndex: number,
      nextLeadingRatio: number,
      minLeadingRatio?: number,
      minTrailingRatio?: number,
      baseSizes?: number[]
    ): void {
      this.paneLayout = resizeSplitBoundary(
        this.paneLayout,
        splitId,
        dividerIndex,
        nextLeadingRatio,
        minLeadingRatio,
        minTrailingRatio,
        baseSizes
      )
      scheduleWindowCheckpoint()
    },

    EQUALIZE_SPLIT(splitId: string): void {
      this.paneLayout = equalizeSplit(this.paneLayout, splitId)
      scheduleWindowCheckpoint()
    },

    FOCUS_ADJACENT_PANE(direction: PaneFocusDirection): void {
      const nextPaneId = findAdjacentPane(this.paneLayout.root, this.paneLayout.activePaneId, direction)
      if (!nextPaneId) return
      this.FOCUS_PANE(nextPaneId)
      this.REQUEST_PANE_EDITOR_FOCUS(nextPaneId, this.currentFile?.id)
    },

    REGISTER_EDITOR_COMMANDS(): void {
      const preferencesStore = usePreferencesStore()
      const projectStore = useProjectStore()

      setTimeout(() => {
        bus.emit('cmd::register-command', new FileEncodingCommand(this))
        bus.emit(
          'cmd::register-command',
          new QuickOpenCommand({
            editor: this,
            preferences: preferencesStore,
            project: projectStore
          })
        )
        bus.emit('cmd::register-command', new QuickOpenRecentCommand())
        bus.emit('cmd::register-command', new LineEndingCommand(this))
        bus.emit('cmd::register-command', new TrailingNewlineCommand(this))

        setTimeout(() => {
          window.electron.ipcRenderer.send('mt::request-keybindings')
          bus.emit('cmd::sort-commands')
        }, 100)
      }, 400)
    },

    LISTEN_FOR_NEW_TAB(): void {

      window.electron.ipcRenderer.on(
        'mt::new-untitled-tab',
        (_, selected = true, markdown = '') => {
          this.NEW_UNTITLED_TAB({ markdown, selected })
        }
      )
      bus.on('mt::new-untitled-tab', (payload) => {
        const { selected = true, markdown = '' } =
          (payload as { selected?: boolean; markdown?: string } | undefined) ?? {}
        this.NEW_UNTITLED_TAB({ markdown, selected })
      })
    },

    CLOSE_TAB(file: IFileState | null = null): void {
      if (!file && this.themeSampleOpen) {
        this.themeSampleOpen = false
        return
      }
      const target = file ?? this.tabs.find((tab) => tab.id === this.selectedTabId) ?? this.currentFile
      const session = getSessionActions()
      if (target && session) void session.close([target.id]).catch(console.error)
    },

    LISTEN_FOR_CLOSE_TAB(): void {
      window.electron.ipcRenderer.on('mt::editor-close-tab', () => {
        this.CLOSE_TAB()
      })
      bus.on('mt::editor-close-tab', () => {
        this.CLOSE_TAB()
      })
    },

    LISTEN_FOR_TAB_CYCLE(): void {
      window.electron.ipcRenderer.on('mt::tabs-cycle-left', () => {
        this.CYCLE_TABS(false)
      })
      window.electron.ipcRenderer.on('mt::tabs-cycle-right', () => {
        this.CYCLE_TABS(true)
      })
      bus.on('mt::tabs-cycle-left', () => {
        this.CYCLE_TABS(false)
      })
      bus.on('mt::tabs-cycle-right', () => {
        this.CYCLE_TABS(true)
      })
    },

    LISTEN_FOR_SWITCH_TABS(): void {
      window.electron.ipcRenderer.on('mt::switch-tab-by-index', (_, index) => {
        this.SWITCH_TAB_BY_INDEX(index)
      })
      window.electron.ipcRenderer.on('mt::switch-tab-by-file_path', (_, filePath, options) => {
        this.SWITCH_TAB_BY_FILEPATH(filePath, options)
      })
    },

    FORCE_CLOSE_TAB(file: IFileState): void {
      forgetTabSwitchVisit(file.id)
      forgetDocumentEditorCaches(file.id)
      tocByDocument.delete(file.id)
      releaseDocumentVideos(file.id)
      window.electron.ipcRenderer.send('mt::forget-document', file.id)

      const { tabs, currentFile } = this
      const ownerPaneBefore = findPaneForTab(this.paneLayout.root, file.id)
      if (ownerPaneBefore && hasTabPress(ownerPaneBefore.id, file.id)) cancelTabPress()
      const previousPaneActiveId = ownerPaneBefore?.activeTabId ?? null
      const wasActiveGlobal = !!currentFile && file.id === currentFile.id

      if (ownerPaneBefore && this.pendingTabSelections[ownerPaneBefore.id] === file.id) {
        this.clearPendingTabSelection(ownerPaneBefore.id)
      }
      if (file.id === this.pendingTabSelection?.id || wasActiveGlobal) {
        this.pendingTabSelection = null
      }

      this.tabs = tabs.filter(tab => tab.id !== file.id)

      if (file.id && autoSaveTimers.has(file.id)) {
        const timer = autoSaveTimers.get(file.id)
        if (timer) clearTimeout(timer)
        autoSaveTimers.delete(file.id)
      }

      this.paneLayout = removeTabFromLayout(this.paneLayout, file.id)
      this.syncTabsOrderFromLayout()

      const survivingOwner = ownerPaneBefore ? findPaneLeaf(this.paneLayout.root, ownerPaneBefore.id) : null
      if (ownerPaneBefore && !survivingOwner) {
        this.clearPendingTabSelection(ownerPaneBefore.id)
      }
      if (survivingOwner && previousPaneActiveId === file.id && survivingOwner.activeTabId) {
        const nextPaneFile = this.tabs.find((tab) => tab.id === survivingOwner.activeTabId)
        if (nextPaneFile) {
          const isInactivePane = survivingOwner.id !== this.paneLayout.activePaneId
          this.emitFileChangedForPane(survivingOwner.id, nextPaneFile, {
            renderCursor: !isInactivePane,
            preserveFocus: isInactivePane
          })
        }
      }

      const previousCurrentId = this.currentFile?.id ?? null
      this.syncCurrentFileFromActivePane()
      if (wasActiveGlobal || previousCurrentId !== (this.currentFile?.id ?? null)) {
        this.activeSelection = null
        this.SET_SELECTION_WORD_COUNT(null)
        this.restoreTocForDocument(this.currentFile?.id)
        bus.emit('active-pane-changed', {
          paneId: this.paneLayout.activePaneId,
          documentId: this.currentFile?.id ?? null
        })
        if (ownerPaneBefore && !survivingOwner && this.currentFile) {
          this.REQUEST_PANE_EDITOR_FOCUS(this.paneLayout.activePaneId, this.currentFile.id)
        }
      }

      if (this.tabs.length === 0) {
        this.listToc = []
        this.toc = []
        this.activeHeadingSlug = null
        this.tocIsLocal = false
        this.bufferedOutline = undefined
        tocByDocument.clear()
      }

      const { pathname } = file
      if (pathname) {
        window.electron.ipcRenderer.send('mt::window-tab-closed', pathname)
      }
      scheduleWindowCheckpoint()
    },

    CLOSE_OTHER_TABS(file: IFileState, paneId?: string): void {
      const session = getSessionActions()
      if (!session) return
      const scopeTabs = paneId ? this.getPaneTabs(paneId) : this.tabs
      void session.close(scopeTabs.filter(tab => tab.id !== file.id).map(tab => tab.id)).catch(console.error)
    },

    CLOSE_SAVED_TABS(paneId?: string): void {
      const session = getSessionActions()
      if (!session) return
      const scopeTabs = paneId ? this.getPaneTabs(paneId) : this.tabs
      void session.close(scopeTabs.filter(tab => tab.isSaved).map(tab => tab.id)).catch(console.error)
    },

    CLOSE_ALL_TABS_IN_PANE(paneId: string): void {
      const session = getSessionActions()
      if (!session) return
      const scopeTabs = this.getPaneTabs(paneId)
      void session.close(scopeTabs.map(tab => tab.id)).catch(console.error)
    },

    CLOSE_ALL_TABS(): void {
      const session = getSessionActions()
      if (session) void session.close(this.tabs.map(tab => tab.id)).catch(console.error)
    },

    CLOSE_TABS(tabIdList: string[]): void {
      const session = getSessionActions()
      if (session) void session.close(tabIdList).catch(console.error)
    },

    EXCHANGE_TABS_BY_ID(tabIDs: { fromId: string; toId: string | null; targetPaneId?: string }): void {
      const { fromId, toId, targetPaneId } = tabIDs
      if (targetPaneId) {
        const targetLeaf = findPaneLeaf(this.paneLayout.root, targetPaneId)
        if (targetLeaf) {
          const insertIndex = toId ? targetLeaf.tabIds.indexOf(toId) : targetLeaf.tabIds.length
          this.MOVE_TAB_TO_PANE({
            tabId: fromId,
            targetPaneId: targetLeaf.id,
            insertIndex: insertIndex >= 0 ? insertIndex : targetLeaf.tabIds.length
          })
        }
        return
      }

      const fromIndex = this.tabs.findIndex(tab => tab.id === fromId)
      const toIndex = toId ? this.tabs.findIndex(tab => tab.id === toId) : this.tabs.length
      if (fromIndex < 0 || toIndex < 0) return
      const destination = fromIndex < toIndex ? toIndex - 1 : toIndex
      if (fromIndex !== destination) {
        // Synchronous pane watchers must never see the active document missing during a move.
        const nextTabs = [...this.tabs]
        const moved = nextTabs.splice(fromIndex, 1)
        nextTabs.splice(destination, 0, ...moved)
        this.tabs = nextTabs
      }

      // Sidebar vertical reorder only syncs intra-pane tab order; never move tabs across panes or change focus.
      const fromOwner = findPaneForTab(this.paneLayout.root, fromId)
      const toOwner = toId ? findPaneForTab(this.paneLayout.root, toId) : null
      if (fromOwner && ((toOwner && toOwner.id === fromOwner.id) || (!toId && this.paneCount === 1))) {
        const insertIndex = toId ? fromOwner.tabIds.indexOf(toId) : fromOwner.tabIds.length
        this.paneLayout = moveTabToPane(
          this.paneLayout,
          fromId,
          fromOwner.id,
          insertIndex >= 0 ? insertIndex : fromOwner.tabIds.length
        )
      }
      scheduleWindowCheckpoint()
    },

    RENAME_FILE(file: IFileState): void {
      this.UPDATE_CURRENT_FILE(file)
      bus.emit('rename')
    },

    // Direction is a boolean where false is left and true right.
    CYCLE_TABS(direction: boolean, paneId?: string): void {
      const targetPaneId = paneId ?? this.paneLayout.activePaneId
      const scopeTabs = this.paneCount > 1 ? this.getPaneTabs(targetPaneId) : this.tabs
      const currentTabId = this.paneCount > 1 ? this.getPaneSelectedTabId(targetPaneId) : this.selectedTabId
      if (scopeTabs.length <= 1) {
        return
      }

      const currentIndex = scopeTabs.findIndex((t) => t.id === currentTabId)
      if (currentIndex === -1) {
        console.error('CYCLE_TABS: Cannot find current tab index.')
        return
      }

      let nextTabIndex: number
      if (!direction) {
        nextTabIndex = currentIndex === 0 ? scopeTabs.length - 1 : currentIndex - 1
      } else {
        nextTabIndex = (currentIndex + 1) % scopeTabs.length
      }

      const nextTab = scopeTabs[nextTabIndex]
      if (!nextTab || !nextTab.id) {
        console.error(`CYCLE_TABS: Cannot find next tab (index="${nextTabIndex}").`)
        return
      }

      this.SELECT_TAB_BY_SHORTCUT(nextTab, targetPaneId)
    },

    SET_OPEN_INTENT(pathname: string, focus: boolean, preview = false): void {
      openIntents.set(pathname, { focus, preview })
    },

    PEEK_OPEN_INTENT(pathname: string | null | undefined): OpenIntent | null {
      if (!pathname) return null
      for (const [key, intent] of openIntents) {
        if (window.fileUtils.isSamePathSync(key, pathname)) return intent
      }
      return null
    },

    TAKE_OPEN_INTENT(pathname: string | null | undefined): boolean | null {
      if (!pathname) return null
      for (const [key, intent] of openIntents) {
        if (window.fileUtils.isSamePathSync(key, pathname)) {
          openIntents.delete(key)
          return intent.focus
        }
      }
      return null
    },

    DISCARD_OPEN_INTENT(pathname: string | null | undefined): void {
      if (!pathname) return
      for (const key of openIntents.keys()) {
        if (window.fileUtils.isSamePathSync(key, pathname)) openIntents.delete(key)
      }
    },

    BEGIN_SIDEBAR_OPEN(pathname: string, preview: boolean): number | null {
      if (
        latestSidebarRequest &&
        window.fileUtils.isSamePathSync(latestSidebarRequest.pathname, pathname)
      ) {
        return null
      }

      const requestId = ++sidebarRequestSequence
      latestSidebarRequest = { id: requestId, pathname }
      this.SET_OPEN_INTENT(pathname, false, preview)
      return requestId
    },

    PROMOTE_SIDEBAR_OPEN(pathname: string): void {
      const intent = this.PEEK_OPEN_INTENT(pathname)
      if (!intent) {
        this.SET_OPEN_INTENT(pathname, true)
        return
      }

      intent.focus = true
      intent.preview = false
    },

    CANCEL_PENDING_SIDEBAR_OPEN(): void {
      if (!latestSidebarRequest) return
      const { id, pathname } = latestSidebarRequest
      latestSidebarRequest = null
      this.DISCARD_OPEN_INTENT(pathname)
      window.electron.ipcRenderer.send('mt::cancel-pending-preview', id)
    },

    IS_LATEST_SIDEBAR_OPEN(requestId: number, pathname: string): boolean {
      return (
        latestSidebarRequest?.id === requestId &&
        window.fileUtils.isSamePathSync(latestSidebarRequest.pathname, pathname)
      )
    },

    SETTLE_SIDEBAR_OPEN(requestId: number, pathname: string): void {
      if (this.IS_LATEST_SIDEBAR_OPEN(requestId, pathname)) {
        latestSidebarRequest = null
      }
    },

    SWITCH_TAB_BY_FILEPATH(filePath: string, options: TabOptions = {}): void {
      const { tabs } = this

      if (!filePath) {
        console.warn('Invalid file path:', filePath)
        return
      }

      const nextTabIndex = tabs.findIndex((t) => window.fileUtils.isSamePathSync(t.pathname, filePath))
      if (nextTabIndex === -1) {
        console.error('Cannot find tab with pathname:', filePath)
        return
      }
      const next = tabs[nextTabIndex]
      if (!next) return
      this.UPDATE_CURRENT_FILE(next)
      if (options.readOnly === true && !next.readOnly) {
        void this.SET_READ_ONLY(next.id, true)
      }
      const focus = this.TAKE_OPEN_INTENT(filePath)
      if (focus === true) bus.emit('editor-focus')
      else if (focus === false) bus.emit('SIDEBAR::focus-tree')
      if (options.anchor) this.SCROLL_TO_ANCHOR(options.anchor)
    },

    FOCUS_FILE(pathname: string): void {
      const existing = this.tabs.find((t) => window.fileUtils.isSamePathSync(t.pathname, pathname))
      if (existing) {
        existing.isPreview = false
        this.UPDATE_CURRENT_FILE(existing)
        bus.emit('editor-focus')
        return
      }
      this.PROMOTE_SIDEBAR_OPEN(pathname)
    },

    SWITCH_TAB_BY_INDEX(nextTabIndex: number, paneId?: string): void {
      const targetPaneId = paneId ?? this.paneLayout.activePaneId
      const scopeTabs = this.paneCount > 1 ? this.getPaneTabs(targetPaneId) : this.tabs
      const activeId = this.paneCount > 1 ? this.getPaneActiveFile(targetPaneId)?.id : this.currentFile?.id
      if (nextTabIndex < 0 || nextTabIndex >= scopeTabs.length) {
        console.warn('Invalid tab index:', nextTabIndex)
        return
      }

      const currentIndex = scopeTabs.findIndex((t) => t.id === activeId)
      if (currentIndex === -1) {
        console.error('Cannot find current tab index.')
        return
      }

      const nextTab = scopeTabs[nextTabIndex]
      if (!nextTab || !nextTab.id) {
        console.error(`Cannot find tab by index="${nextTabIndex}".`)
        return
      }
      this.SELECT_TAB_BY_SHORTCUT(nextTab, targetPaneId)
    },

    NEW_UNTITLED_TAB({
      markdown = '',
      selected = true,
      paneId,
      splitSide
    }: {
      markdown?: string
      selected?: boolean
      paneId?: string
      splitSide?: PaneSplitSide
    }): void {
      const session = getSessionActions()
      if (session) {
        void session
          .create(markdown, selected, '', paneId || splitSide ? { targetPaneId: paneId, splitSide } : undefined)
          .catch(console.error)
      }
    },

    OPEN_STUDY(): void {
      if (this.currentFile?.pathname && /\.md$/i.test(this.currentFile.pathname)) this.lastStudyNote = this.currentFile.pathname
      const existing = this.tabs.find(tab => tab.isLearningCenter)
      const file = existing ?? createDocumentState({
        filename: t('study.center'), pathname: '', markdown: '', readOnly: true, isSaved: true, isLearningCenter: true
      }, 'learning-center')
      this.UPDATE_CURRENT_FILE(file)
    },

    OPEN_RELEASE_NOTICE_TAB(payload: StartupReleaseNoticePayload): void {
      const existing = this.tabs.find((tab) => tab.isReleaseNotice)
      if (existing) {
        existing.filename = payload.title
        existing.markdown = payload.markdown
        if (payload.selected !== false && this.currentFile?.id !== existing.id) {
          this.UPDATE_CURRENT_FILE(existing)
        }
        return
      }
      const file = createDocumentState(
        {
          filename: payload.title,
          pathname: '',
          markdown: payload.markdown,
          readOnly: true,
          isSaved: true,
          isReleaseNotice: true
        },
        `release-notice-${payload.version}`
      )
      if (payload.selected !== false) {
        this.UPDATE_CURRENT_FILE(file)
      } else {
        this.ADD_BACKGROUND_TAB(file)
      }
    },

    SET_SAVE_STATUS_WHEN_REMOVE({ pathname }: { pathname: string }): void {
      let didUpdateSaveStatus = false
      this.tabs.forEach((f) => {
        if (window.fileUtils.isSamePathSync(f.pathname, pathname)) {
          f.isSaved = false
          didUpdateSaveStatus = true
        }
      })
      if (didUpdateSaveStatus) {
        scheduleWindowCheckpoint()
      }
    },

    // Opening or switching documents can produce identical headings with a different view state.
    UPDATE_TOC(toc: TocItem[], documentId?: string): void {
      const targetId = documentId ?? this.currentFile?.id
      this.SYNC_TOC(toc ?? [], true, targetId)
      this.SET_ACTIVE_HEADING(null, targetId)
    },

    SYNC_TOC(toc: TocItem[], replace = false, documentId?: string): void {
      const targetId = documentId ?? this.currentFile?.id
      const isCurrent = !targetId || targetId === this.currentFile?.id
      const saved = targetId ? tocByDocument.get(targetId) : undefined
      const previous = isCurrent ? toRaw(this.listToc) : (saved?.listToc ?? [])
      const needsTree = toc.length > 0 && toc.length < VIRTUAL_OUTLINE_MIN_ITEMS
      const hasTree = isCurrent ? this.toc.length > 0 : (saved?.toc.length ?? 0) > 0
      const same = !replace && isEqual(toc, previous)
      const wasLocal = isCurrent ? this.tocIsLocal : saved?.tocIsLocal
      if (same && needsTree === hasTree && !wasLocal) return

      const nextListToc = same ? previous : toc
      let nextActiveSlug = isCurrent ? this.activeHeadingSlug : (saved?.activeHeadingSlug ?? null)
      if (!replace && nextActiveSlug && !toc.some(item => item.slug === nextActiveSlug)) {
        const anchor = previous.find(item => item.slug === nextActiveSlug)?.anchor
        nextActiveSlug = (anchor && toc.find(item => item.anchor === anchor)?.slug) || null
      }

      let nextTree = isCurrent ? this.toc : (saved?.toc ?? [])
      if (needsTree) {
        // Muya can reassign slugs when undo remounts the viewport. The sidebar identifies headings by anchor.
        const headings = toc.map(outlineItemForDisplay)
        if (replace || !hasTree || !isEqual(headings, previous.map(outlineItemForDisplay))) {
          nextTree = listToTree<TocItem>(headings)
        }
      } else if (hasTree) {
        nextTree = []
      }

      if (targetId) {
        tocByDocument.set(targetId, {
          listToc: nextListToc,
          toc: nextTree,
          tocIsLocal: false,
          activeHeadingSlug: nextActiveSlug,
          bufferedOutline: saved?.bufferedOutline ?? (isCurrent ? this.bufferedOutline : undefined)
        })
      }
      if (isCurrent) {
        if (!same) this.listToc = nextListToc
        this.SET_ACTIVE_HEADING(nextActiveSlug, targetId)
        this.tocIsLocal = false
        this.toc = nextTree
      }
    },

    // Render preferences can recreate every block outside `json-change`.
    // Heading order identifies the highlighted entry across the re-render.
    REFRESH_TOC(toc: TocItem[], documentId?: string): void {
      const targetId = documentId ?? this.currentFile?.id
      const isCurrent = !targetId || targetId === this.currentFile?.id
      const saved = targetId ? tocByDocument.get(targetId) : undefined
      const activeSlug = isCurrent ? this.activeHeadingSlug : (saved?.activeHeadingSlug ?? null)
      const previousList = isCurrent ? this.listToc : (saved?.listToc ?? [])
      const activeIndex = activeSlug
        ? previousList.findIndex((item) => item.slug === activeSlug)
        : -1
      this.SYNC_TOC(toc ?? [], false, targetId)
      const nextList = isCurrent ? this.listToc : (tocByDocument.get(targetId ?? '')?.listToc ?? [])
      this.SET_ACTIVE_HEADING(activeIndex >= 0 ? (nextList[activeIndex]?.slug ?? null) : null, targetId)
    },

    SET_ACTIVE_HEADING(slug: string | null, documentId?: string): void {
      const targetId = documentId ?? this.currentFile?.id
      if (targetId) {
        const saved = tocByDocument.get(targetId)
        if (saved) saved.activeHeadingSlug = slug
      }
      if (!targetId || targetId === this.currentFile?.id) {
        if (this.activeHeadingSlug !== slug) {
          this.activeHeadingSlug = slug
        }
      }
    },

    SET_BUFFERED_OUTLINE(outline?: BufferedOutlineStatus, documentId?: string): void {
      const targetId = outline?.fileId ?? documentId ?? this.currentFile?.id
      const rawOutline = outline ? markRaw(outline) : undefined
      if (targetId) {
        const saved = tocByDocument.get(targetId)
        if (saved) saved.bufferedOutline = rawOutline
        else if (rawOutline) {
          tocByDocument.set(targetId, {
            listToc: [],
            toc: [],
            activeHeadingSlug: null,
            tocIsLocal: true,
            bufferedOutline: rawOutline
          })
        }
      }
      if (targetId === this.currentFile?.id) {
        this.bufferedOutline = rawOutline
      }
    },

    UPDATE_BUFFERED_LOCAL_TOC(toc: TocItem[], documentId?: string): void {
      const targetId = documentId ?? this.currentFile?.id
      const isCurrent = !targetId || targetId === this.currentFile?.id
      if (targetId) {
        const saved = tocByDocument.get(targetId)
        const nextList = isEqual(toc, saved?.listToc ?? []) ? (saved?.listToc ?? []) : toc
        tocByDocument.set(targetId, {
          listToc: nextList,
          toc: [],
          tocIsLocal: true,
          activeHeadingSlug: saved?.activeHeadingSlug ?? null,
          bufferedOutline: saved?.bufferedOutline
        })
      }
      if (isCurrent) {
        this.tocIsLocal = true
        if (this.toc.length) this.toc = []
        if (!isEqual(toc, toRaw(this.listToc))) this.listToc = toc
      }
    },

    // Content change from realtime preview editor and source code editor
    // There is a chance that this event is fired AFTER the tab is switched.
    LISTEN_FOR_CONTENT_CHANGE({
      id,
      markdown,
      cursor,
      muyaIndexCursor,
      history,
      toc,
      blocks
    }: ContentChangePayload): void {
      const preferencesStore = usePreferencesStore()
      const { autoSave } = preferencesStore
      if (!id) {
        throw new Error('Listen for document change but id was not set!')
      }

      const tab = this.tabById.get(id)
      if (!tab || tab.readOnly) return

      const { pathname, markdown: oldMarkdown, trimTrailingNewline } = tab

      markdown = adjustTrailingNewlines(markdown, trimTrailingNewline)
      if (tab.markdown !== markdown) this.invalidateSelection(tab.id, markdown)
      tab.markdown = markdown

      if (cursor) tab.cursor = cursor
      if (muyaIndexCursor) tab.muyaIndexCursor = muyaIndexCursor
      if (history) tab.history = history
      if (blocks) tab.blocks = blocks

      if (toc) this.SYNC_TOC(toc, false, id)

      if (markdown !== oldMarkdown) {
        tab.isPreview = false
        tab.isSaved = false
        if (pathname && autoSave && !tab.modeChanging) this.HANDLE_AUTO_SAVE(tab)
      }
      scheduleWindowCheckpoint()
    },

    HANDLE_AUTO_SAVE({ id, pathname }: AutoSavePayload): void {
      if (!id || !pathname) {
        throw new Error('HANDLE_AUTO_SAVE: Invalid tab.')
      }

      const preferencesStore = usePreferencesStore()
      const { autoSaveDelay } = preferencesStore
      const sizeBytes = this.tabs.find(tab => tab.id === id)?.largeFileSizeBytes ?? 0
      const delay = sizeBytes >= largeFileAutoSaveThreshold ? Math.max(autoSaveDelay, largeFileAutoSaveDelay) : autoSaveDelay

      if (autoSaveTimers.has(id)) {
        const timer = autoSaveTimers.get(id)
        clearTimeout(timer)
        autoSaveTimers.delete(id)
      }

      const timer = setTimeout(() => {
        autoSaveTimers.delete(id)

        const tab = this.tabs.find((t) => t.id === id)
        if (tab && !tab.isSaved && !tab.readOnly && !tab.modeChanging && !tab.diskConflict) {
          const session = getSessionActions()
          const drawings = [drawingDialog.value, ...drawingEditorTabs.values()]
          const editingDrawing = drawings.some(drawing => drawing?.embedded && drawing.noteId === id && !drawing.draft)
          if (session) void session.save(id, false, editingDrawing, 'auto').then(result => {
            if (result.status === 'disk-changed' && this.tabs.includes(tab) && result.change && window.fileUtils.isSamePathSync(result.change.pathname, tab.pathname) &&
                result.change.data.rawBaseline?.rawSha256 !== tab.acceptedDiskSha256)
              this.notifyDiskConflict(tab, result.change)
          }).catch(console.error)
        }
      }, delay)
      autoSaveTimers.set(id, timer)
    },

    SELECTION_CHANGE(changes: SelectionChange): void {
      const { start, end } = changes
      if (this.currentFile && start.key === end.key && start.block?.text) {
        const value = start.block.text.substring(start.offset, end.offset)
        this.currentFile.searchMatches.selectedText = value
      } else if (this.currentFile) {
        this.currentFile.searchMatches.selectedText = ''
      }

      const { windowId } = window.marktext?.env ?? { windowId: -1 }
      window.electron.ipcRenderer.send(
        'mt::editor-selection-changed',
        windowId,
        createApplicationMenuState(changes)
      )
    },

    // Persist the caret for a tab without the heavy content-change pipeline. A
    // pure caret move (click / arrow key) fires `selection-change` but NOT
    // `json-change`, so `tab.cursor` — the position replayed when the tab is
    // re-activated — would otherwise only ever track the last EDIT, losing a
    // click-moved caret across an in-session tab switch. Lightweight by design:
    // it only stores the serialized caret, skipping markdown/blocks/TOC re-derivation
    // and the save/dirty bookkeeping LISTEN_FOR_CONTENT_CHANGE performs.
    PERSIST_CURSOR(id: string, cursor: unknown): void {
      if (!id || !cursor) return
      const tab = this.tabById.get(id)
      if (tab) tab.cursor = cursor
    },

    SELECTION_FORMATS(formats: SelectionFormat[]): void {
      const { windowId } = window.marktext?.env ?? { windowId: -1 }
      window.electron.ipcRenderer.send(
        'mt::update-format-menu',
        windowId,
        createSelectionFormatState(formats)
      )
    },

    EXPORT({ type, content, pageOptions, pdfTitle, bufferedPdf, pptxOptions }: ExportPayload): void {
      if (this.currentFile === null) return

      const { filename, pathname } = this.currentFile
      window.electron.ipcRenderer.send('mt::response-export', {
        type: type as ExportPayload['type'] as never,
        title: this.documentTitle,
        content: content ?? '',
        filename,
        pathname,
        pageOptions: pageOptions ?? {},
        ...(pdfTitle !== undefined ? { pdfTitle } : {}),
        bufferedPdf,
        ...(pptxOptions !== undefined ? { pptxOptions } : {})
      })
    },

    // CodeMirror can have edits that the rendered engine has never seen (#5379).
    async EXPORT_PANDOC(target: string): Promise<void> {
      if (this.currentFile === null) return

      this.flushActiveEditor()
      const file = this.currentFile
      const { pathname, largeFileEdits } = file
      let markdown = noteBody(file.markdown)
      if (largeFileEdits !== undefined && !file.bufferedDocumentComplete) {
        try {
          const snapshot = await window.electron.ipcRenderer.invoke('mt::large-file::export-snapshot', file.id, largeFileEdits)
          if (this.currentFile !== file || file.largeFileEdits !== largeFileEdits) return
          if (snapshot === null) {
            showDocumentWarning(t('editor.export.error'), t('largeFile.exportLimit'))
            return
          }
          markdown = snapshot
        } catch (error) {
          if (this.currentFile === file)
            void notice.notify({ title: t('editor.export.error'), message: String(error), type: 'error' })
          return
        }
      }
      if (markdown.includes(';am-compact=')) {
        try {
          markdown = await materializeCompactImages(markdown)
          if (this.currentFile !== file || file.largeFileEdits !== largeFileEdits) return
        } catch (error) {
          void notice.notify({ title: t('editor.export.error'), message: String(error), type: 'error' })
          return
        }
      }
      if (this.currentFile !== file || file.pathname !== pathname || file.largeFileEdits !== largeFileEdits) return
      const preferencesStore = usePreferencesStore()
      window.electron.ipcRenderer.send('mt::response-pandoc-export', {
        target,
        markdown: documentVideos(file.id).externalText(markdown),
        superSubScript: preferencesStore.superSubScript === true,
        githubAlerts: preferencesStore.githubAlerts === true,
        footnote: preferencesStore.footnote === true,
        texMathDollars: preferencesStore.texMathDollars === true,
        texMathGfm: preferencesStore.texMathGfm === true,
        texMathSingleBackslash: preferencesStore.texMathSingleBackslash === true,
        texMathDoubleBackslash: preferencesStore.texMathDoubleBackslash === true,
        fancyLists: preferencesStore.fancyLists === true,
        title: this.documentTitle,
        pathname
      })
    },

    LISTEN_FOR_EXPORT_SUCCESS(): void {
      window.electron.ipcRenderer.on('mt::export-success', (_, payload) => {
        const filePath = payload?.filePath ?? ''
        const name = window.path.basename(filePath)
        notice
          .notify({
            title: t('store.editor.exportSuccessTitle'),
            // The plain-text formats leave images as links, which look broken once shared.
            message: payload?.linksMedia
              ? t('store.editor.exportLinkedMediaMessage', { name })
              : t('store.editor.exportSuccessMessage', { name }),
            showConfirm: true
          })
          .then(() => {
            window.electron.shell.showItemInFolder(filePath)
          })
          // Dismissing the notice rejects; declining to reveal is not a failure.
          .catch(() => {})
      })
    },

    PRINT_RESPONSE(): void {
      window.electron.ipcRenderer.send('mt::response-print')
    },

    LISTEN_FOR_PRINT_SERVICE_CLEARUP(): void {
      window.electron.ipcRenderer.on('mt::print-service-clearup', () => {
        bus.emit('print-service-clearup')
      })
    },

    MARK_SAVE_FORMAT_CHANGED(): void {
      const file = this.currentFile
      if (!file) return
      file.isSaved = false
      file.isPreview = false
      scheduleWindowCheckpoint()
      if (file.id && file.pathname && !file.diskConflict && usePreferencesStore().autoSave) {
        this.HANDLE_AUTO_SAVE(file)
      }
    },

    SET_LINE_ENDING(lineEnding: LineEnding | string): void {
      if (this.currentFile?.readOnly || this.currentFile?.modeChanging) return
      if (!this.currentFile) return
      const { lineEnding: oldLineEnding } = this.currentFile
      if (lineEnding !== oldLineEnding) {
        this.currentFile.lineEnding = lineEnding
        this.currentFile.adjustLineEndingOnSave = this.currentFile.largeFileEdits !== undefined || lineEnding !== 'lf'
        this.MARK_SAVE_FORMAT_CHANGED()
        this.UPDATE_LINE_ENDING_MENU()
      }
    },

    LISTEN_FOR_SET_LINE_ENDING(): void {
      window.electron.ipcRenderer.on('mt::set-line-ending', (_, lineEnding) => {
        this.SET_LINE_ENDING(lineEnding)
      })
      bus.on('mt::set-line-ending', (lineEnding) => {
        this.SET_LINE_ENDING(lineEnding as LineEnding)
      })
    },

    async CONVERT_ENCODING({ id, target }: { id: string; target: string }): Promise<void> {
      const file = this.tabs.find(tab => tab.id === id)
      if (!file || !canChangeEncoding(file) || encodingId(file.encoding) === target) return
      const encoding = encodingTarget(target, file.largeFileEdits !== undefined)
      if (!encoding) return
      this.flushActiveEditor()
      const timer = autoSaveTimers.get(id)
      if (timer) clearTimeout(timer)
      autoSaveTimers.delete(id)
      if (!file.pathname || file.isPendingCreation) {
        file.encoding = encoding
        file.isSaved = false
        file.isPreview = false
        scheduleWindowCheckpoint()
        return
      }

      file.encodingChanging = true
      const reportFailure = (message?: string) => {
        if (!this.tabs.includes(file)) return
        this.pushTabNotification({
          tabId: id, style: 'crit', exclusiveType: 'encoding',
          msg: message || t('titleBar.documentStatistics.conversionFailed')
        })
      }
      try {
        const session = getSessionActions()
        const result = await session?.save(id, false, true, 'manual', undefined, target)
        if (!this.tabs.includes(file)) return
        if (result?.status === 'saved') {
          file.isPreview = false
          file.notifications = file.notifications.filter(item => item.exclusiveType !== 'encoding')
        } else if (result?.status === 'disk-changed' && result.change) {
          this.notifyDiskConflict(file, result.change)
        } else if (result?.status !== 'canceled') {
          reportFailure(result?.status === 'failed' ? result.message : undefined)
        }
      } catch (error) {
        console.error(error)
        reportFailure()
      } finally {
        file.encodingChanging = false
      }
    },

    LISTEN_FOR_SET_ENCODING(): void {
      bus.on('mt::set-file-encoding', (encodingName) => {
        if (this.currentFile?.readOnly || this.currentFile?.modeChanging || this.currentFile?.encodingChanging) return
        if (!this.currentFile) return
        const { encoding, isBom } = this.currentFile.encoding
        if (encoding !== encodingName || isBom) {
          this.currentFile.encoding.encoding = encodingName as string
          this.currentFile.encoding.isBom = false
          this.MARK_SAVE_FORMAT_CHANGED()
        }
      })
    },

    LISTEN_FOR_SET_FINAL_NEWLINE(): void {
      bus.on('mt::set-final-newline', (value) => {
        if (this.currentFile?.readOnly || this.currentFile?.modeChanging) return
        if (!this.currentFile) return
        const { trimTrailingNewline } = this.currentFile
        if (trimTrailingNewline !== value) {
          this.currentFile.trimTrailingNewline = value as number
          this.MARK_SAVE_FORMAT_CHANGED()
        }
      })
    },

    LISTEN_FOR_FILE_CHANGE(): void {
      window.electron.ipcRenderer.on('mt::update-file', (_, payload) => {
        const { type, change } = payload
        const { tabs } = this
        const { pathname } = change
        const tab = tabs.find((t) => window.fileUtils.isSamePathSync(t.pathname, pathname))
        if (tab) {
          if (isPdfPath(tab.pathname) || isImageViewerPath(tab.pathname) || (tab.largeFileEdits !== undefined && type !== 'unlink')) return
          const { id, isSaved, filename } = tab
          switch (type) {
            case 'unlink': {
              diskNotifications.delete(tab)
              tab.diskMissing = true
              if (!tab.readOnly) tab.isSaved = false
              this.pushTabNotification({
                tabId: id,
                msg: t('store.editor.fileRemovedOnDisk', { name: filename }),
                style: 'warn',
                showConfirm: false,
                exclusiveType: 'file_changed'
              })
              scheduleWindowCheckpoint()
              break
            }
            case 'add':
            case 'change': {
              const wasMissing = tab.diskMissing
              tab.diskMissing = false
              // Only the file's metadata changed on disk (e.g. a git checkout
              // that left the content byte-identical) — there is nothing to
              // reload and no reason to warn the user (#1861).
              const fileChange = change as unknown as FileChangePayload
              if (!fileChange.data) {
                diskNotifications.delete(tab)
                this.pushTabNotification({
                  tabId: id, msg: t('largeFile.reopen'), style: 'warn', showConfirm: false, exclusiveType: 'file_changed'
                })
                return
              }
              const sha = fileChange.data?.rawBaseline?.rawSha256
              const newMarkdown = fileChange.data.markdown
              if ((sha && sha === tab.acceptedDiskSha256 && !wasMissing) ||
                (typeof newMarkdown === 'string' && newMarkdown === documentVideos(id).expand(tab.markdown))) {
                if (wasMissing || tab.diskConflict) {
                  diskNotifications.delete(tab)
                  tab.notifications = tab.notifications.filter(item => item.exclusiveType !== 'file_changed')
                  tab.diskConflict = false
                  scheduleWindowCheckpoint()
                }
                break
              }

              // The tab holds no local edits, so reloading discards nothing and
              // needs no confirmation (#3652). Deliberately independent of
              // autoSave: that writes our buffer back to disk and would
              // overwrite whichever editor produced this change.
              if (isSaved) {
                if (autoSaveTimers.has(id)) {
                  const timer = autoSaveTimers.get(id)
                  if (timer) clearTimeout(timer)
                  autoSaveTimers.delete(id)
                }

                this.loadChange(fileChange)
                return
              }

              this.notifyDiskConflict(tab, fileChange)
              break
            }
            default:
              console.error(`LISTEN_FOR_FILE_CHANGE: Invalid type "${type}"`)
          }
        } else {
          console.error(`LISTEN_FOR_FILE_CHANGE: Cannot find tab for path "${pathname}".`)
        }
      })
    },

    ASK_FOR_IMAGE_PATH(): Promise<string> {
      return window.electron.ipcRenderer.invoke('mt::ask-for-image-path')
    },

    LISTEN_FOR_RELOAD_IMAGES(): void {
      window.electron.ipcRenderer.on('mt::invalidate-image-cache', () => {
        bus.emit('invalidate-image-cache')
      })
    },

    LISTEN_FOR_CONTEXT_MENU(): void {
      window.electron.ipcRenderer.on('mt::cm-copy-alternate-newlines', () => {
        bus.emit('copyAlternateNewlines', 'copyAlternateNewlines')
      })
      window.electron.ipcRenderer.on('mt::cm-copy-as-rich', () => {
        bus.emit('copyAsRich', 'copyAsRich')
      })
      window.electron.ipcRenderer.on('mt::cm-copy-as-html', () => {
        bus.emit('copyAsHtml', 'copyAsHtml')
      })
      window.electron.ipcRenderer.on('mt::cm-copy-for-ai', () => {
        bus.emit('copyForAi', 'copyForAi')
      })
      window.electron.ipcRenderer.on('mt::cm-paste-as-plain-text', () => {
        bus.emit('pasteAsPlainText', 'pasteAsPlainText')
      })
      window.electron.ipcRenderer.on('mt::cm-insert-paragraph', (_, location) => {
        bus.emit('insertParagraph', location)
      })

      window.electron.ipcRenderer.on('mt::spelling-replace-misspelling', (_, info) => {
        bus.emit('replace-misspelling', info)
      })
      window.electron.ipcRenderer.on('mt::spelling-show-switch-language', () => {
        bus.emit('open-command-spellchecker-switch-language')
      })
    },
  }
})


interface ApplicationMenuState {
  alertType?: string
  canGithubAlerts?: boolean
  isDisabled: boolean
  isMultiline: boolean
  isLooseListItem: boolean
  isTaskList: boolean
  isCodeFences: boolean
  isCodeContent: boolean
  isTable: boolean
  hasFrontMatter: boolean
  affiliation: Record<string, boolean>
}

const createApplicationMenuState = ({
  start,
  end,
  affiliation,
  hasFrontMatter
}: SelectionChange): ApplicationMenuState => {
  const state: ApplicationMenuState = {
    isDisabled: false,
    isMultiline: start.key !== end.key,
    isLooseListItem: false,
    isTaskList: false,
    isCodeFences: false,
    isCodeContent: false,
    isTable: false,
    hasFrontMatter: !!hasFrontMatter,
    // Contains keys about the selection type(s) (string, boolean) like "ul: true".
    affiliation: {}
  }
  const { isMultiline } = state
  const aff: AffiliationEntry[] = affiliation ?? []
  state.alertType = aff[0]?.alertType
  state.canGithubAlerts = aff[0]?.canGithubAlerts === true
  const startBlock: { text?: string; functionType?: string } = start.block ?? {}
  const endBlock: { functionType?: string } = end.block ?? {}

  if (
    (startBlock.functionType === 'cellContent' && endBlock.functionType === 'cellContent') ||
    (start.type === 'span' && startBlock.functionType === 'codeContent') ||
    (end.type === 'span' && endBlock.functionType === 'codeContent')
  ) {
    state.isCodeFences = true

    if (startBlock.functionType === 'codeContent' || endBlock.functionType === 'codeContent') {
      state.isCodeContent = true
    }
  }

  // Check every list level in the affiliation chain — nested lists show all
  // levels (e.g. a ul wrapping an ol checks both). Scanning the full chain (not
  // just the depth-3 loop below) keeps a deeply nested inner list checked. The
  // loose/task flags come from the INNERMOST list (the one the cursor is in);
  // the chain is outermost-first, so that is the last ul/ol entry.
  const listEntries = aff.filter((b) => b.type === 'ul' || b.type === 'ol')
  for (const entry of listEntries) {
    // Task and bullet lists are both `type: 'ul'`; distinguish by listType so a
    // chain with several kinds (e.g. ol > task > ul) checks each list menu item.
    const kind = entry.type === 'ol' ? 'ol' : entry.listType === 'task' ? 'task' : 'ul'
    state.affiliation[kind] = true
  }
  const innerList = listEntries[listEntries.length - 1]
  if (innerList) {
    // The engine's affiliation entry carries the loose flag on the list block
    // itself (derived from `meta.loose`), not via a `children` chain.
    state.isLooseListItem = !!innerList.isLooseListItem
    state.isTaskList = innerList.listType === 'task'
  }

  for (const b of aff.slice(0, 3)) {
    if (b.type === 'pre' && b.functionType) {
      if (/frontmatter|html|multiplemath|code$/.test(b.functionType)) {
        state.isCodeFences = true
        state.affiliation[b.functionType] = true
      }
      break
    } else if (b.type === 'figure' && b.functionType) {
      if (b.functionType === 'table') {
        state.isTable = true
        state.isDisabled = true
        state.affiliation[b.type] = true
      } else if (b.functionType === 'diagram') {
        // Diagrams are atomic, non-formattable blocks: disable the whole
        // paragraph + format menus like a code fence, but they are not tables.
        state.isCodeFences = true
        state.affiliation[b.functionType] = true
      }
      break
    } else if (isMultiline && /^h{1,6}$/.test(b.type)) {
      state.affiliation = {}
      break
    } else if (b.type !== 'ul' && b.type !== 'ol') {
      if (!state.affiliation[b.type]) {
        state.affiliation[b.type] = true
      }
    }
  }

  if (Object.getOwnPropertyNames(state.affiliation).length >= 2 && state.affiliation.p) {
    delete state.affiliation.p
  }
  if ((state.affiliation.ul || state.affiliation.ol) && state.affiliation.li) {
    delete state.affiliation.li
  }
  return state
}

export const createSelectionFormatState = (formats: SelectionFormat[]): Record<string, boolean> => {
  const state: Record<string, boolean> = {}
  for (const item of formats) {
    // Underline/superscript/subscript/highlight are carried as `html_tag`
    // tokens whose `tag` (u/sup/sub/mark) is the real format key the menu
    // map keys off — the bare `type` would only ever yield `html_tag`.
    const key = item.type === 'html_tag' ? (item.tag as string) : item.type
    if (key) state[key] = true
  }
  return state
}
