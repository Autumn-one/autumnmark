import { noteBody } from '@shared/flashcards/trailer'
import type { SaveSource } from '@shared/documentVersions'
import { requestWindowCheckpoint } from '@/store/checkpoint'
import { nextTick, watch, type WatchStopHandle } from 'vue'
import debounce from 'lodash/debounce'
import type {
  DocumentSnapshot,
  ManagedDocumentPayload,
  ManagedSaveResult,
  PersistResult,
  RuntimeWindowContext,
  WindowCheckpointRequest,
  WindowInitialization
} from '@shared/types/applicationState'
import type { IFileState } from '@shared/types/files'
import { LARGE_FILE_PREPARE_SAVE_BYTES } from '@shared/largeFile'
import type { SaveDocumentResult } from '@shared/types/ipc'
import type { StartupReleaseNoticePayload } from '@shared/releaseNotice'
import { setSessionActions, useEditorStore, type SessionCreatePlacement } from '@/store/editor'
import { observeSyncFolders } from '@pro/sync'
import { donorAccessGranted } from './license'
import type { PaneSplitSide } from '@shared/editorPanes'
import { drawingDialog, drawingEditorTabs } from './drawingEditors'
import { usesSourceView } from '@shared/sourceView'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isDrawingPath } from '@/util/drawingPaths'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { useProjectStore } from '@/store/project'
import { useMainStore } from '@/store'
import { createDocumentState, getOptionsFromState } from '@/store/help'
import { deepClone } from '@/util'
import { documentVideos } from '@/util/videoAttachments'
import {
  captureDocumentView,
  evictDocumentViewHash,
  restoreDocumentView,
  isDocumentViewReady,
  onDocumentViewChange
} from './documentViewState'
import notice from './notification'
import bus from '../bus'
import { t } from '@/i18n'

/** Last locally captured content and its revision, retained until native persistence acknowledges it. */
interface ObservedContent {
  base: { markdown: string; revision: number } | null
  markdown: string
  format: string
  revision: number
  pending: boolean
}

const sessionText = (file: IFileState): string => file.largeFileEdits ?? file.markdown

class WindowSession {
  private _lastManagedDocumentId: string | null = null
  private readonly _editor = useEditorStore()
  private readonly _layout = useLayoutStore()
  private readonly _preferences = usePreferencesStore()
  private readonly _project = useProjectStore()
  private readonly _main = useMainStore()
  private _context: RuntimeWindowContext | null = null
  private _workspace: WindowInitialization['snapshot']['workspace'] = null
  private _sequence = 0
  private _initializing = true
  private readonly _saves = new Map<Promise<SaveDocumentResult>, string>()
  private _composing?: EventTarget | null
  private _interactionEpoch = 0
  private _deferredSelection: string | null = null
  private _queue: Promise<unknown> = Promise.resolve()
  private readonly _observed = new Map<string, ObservedContent>()
  // Late save/checkpoint replies must not undo newer native resource updates.
  private readonly _serverRevision = new Map<string, number>()
  private readonly _stops: Array<WatchStopHandle | (() => void)> = []
  private readonly _pendingRestores = new Map<string, { id: string; capture: Promise<void> | null }>()
  // Tabs hydrated from a persisted session snapshot still need one initial view restore;
  // subsequent in-session tab switches restore scroll/caret directly via the editor.
  private readonly _needsInitialViewRestore = new Set<string>()
  private readonly _pendingOpens: ManagedDocumentPayload[] = []
  private _placementSequence = 0
  private readonly _pendingCreatePlacements = new Map<string, SessionCreatePlacement>()
  private readonly _pendingOpenSplits = new Map<string, {
    pathname: string
    targetPaneId: string
    side: PaneSplitSide
    timer: ReturnType<typeof setTimeout>
  }>()
  private _pendingReleaseNotice: StartupReleaseNoticePayload | null = null
  private readonly _schedule = debounce(() => {
    void this._flush().catch((error) => this._failure(error))
  }, 250, { maxWait: 1000 })

  async start(): Promise<void> {
    const ipc = window.electron.ipcRenderer
    this._stops.push(watch(donorAccessGranted, (enabled, _, cleanup) => {
      if (enabled) cleanup(observeSyncFolders())
    }, { immediate: true, flush: 'sync' }))
    const interacted = (): void => {
      this._interactionEpoch++
      // An unready editor must not apply its old view after the user starts interacting.
      this._pendingRestores.clear()
    }
    for (const name of ['pointerdown', 'keydown', 'beforeinput', 'wheel']) {
      document.addEventListener(name, interacted, { capture: true, passive: true })
      this._stops.push(() => document.removeEventListener(name, interacted, true))
    }
    const composition = (event: Event) => {
      if (event.type === 'compositionstart') this._composing = event.target
      else if (this._composing === event.target) this._composing = null
    }
    for (const name of ['compositionstart', 'compositionend', 'focusout']) {
      document.addEventListener(name, composition, true)
      this._stops.push(() => document.removeEventListener(name, composition, true))
    }
    const finishRename = (): void => {
      void nextTick().then(() => {
        if (this._project.renameCache) return
        const file = this._editor.tabs.find((file) => file.id === this._deferredSelection)
        this._deferredSelection = null
        if (file && this._project.activeItem?.pathname === file.pathname) {
          this._editor.SET_OPEN_INTENT(file.pathname, false, file.isPreview)
          this._editor.UPDATE_CURRENT_FILE(file)
          void nextTick().then(() => {
            this._editor.DISCARD_OPEN_INTENT(file.pathname)
            if (!document.activeElement?.closest('.editor-component'))
              bus.emit('SIDEBAR::focus-tree')
          })
        }
      })
    }
    this._stops.push(watch(() => this._project.renameCache, (pathname) => {
      if (!pathname) finishRename()
    }))
    this._stops.push(
      ipc.on('mt::state::document-opened', (_event, payload) => this._openDocument(payload))
    )
    this._stops.push(
      ipc.on('mt::state::documents-ended', (_event, ids) => {
        for (const id of ids) {
          const file = this._editor.tabs.find((file) => file.id === id)
          if (file) this._editor.FORCE_CLOSE_TAB(file)
          this._observed.delete(id)
          this._needsInitialViewRestore.delete(id)
          evictDocumentViewHash(id)
        }
      })
    )
    this._stops.push(ipc.on('mt::state::document-saved', (_event, result) => this._saved(result)))
    this._stops.push(ipc.on('mt::pdf::changed', (_event, id) => {
      const file = this._editor.tabById.get(id)
      if (file && isPdfPath(file.pathname)) file.pdfRevision = (file.pdfRevision ?? 0) + 1
    }))
    this._stops.push(ipc.on('mt::image::changed', (_event, id) => {
      const file = this._editor.tabById.get(id)
      if (file && isImageViewerPath(file.pathname)) file.imageRevision = (file.imageRevision ?? 0) + 1
    }))
    this._stops.push(ipc.on('mt::study::updated', (_event, document, trailer) => {
      const file = this._editor.tabById.get(document.id)
      if (!file || document.content.kind !== 'disk' || !document.content.baseline.exists) return
      if (document.largeFile) {
        const previousVersion = file.largeFileVersion
        const view = file.viewState
        this._applyBufferReload(file, document)
        file.viewState = view
        if (previousVersion) file.bufferedSaveProjection = { previousVersion, savedDraft: '', pageShifts: [] }
      } else {
        file.markdown = noteBody(file.markdown) + trailer
        file.cardTrailer = trailer
        bus.emit('study-tail-updated', { id: file.id, trailer })
        const observed = this._observed.get(file.id)
        if (observed) {
          observed.markdown = file.markdown
          observed.base = { markdown: file.markdown, revision: observed.revision }
        }
      }
    }))
    this._stops.push(ipc.on('mt::state::buffer-reloaded', (_event, document) => {
      const file = this._editor.tabs.find(tab => tab.id === document.id)
      if (!file) return
      if (file.largeFileEdits) {
        if (document.content.kind === 'disk' && document.content.baseline.exists)
          this._confirmBufferReload(file, document.content.baseline.fileVersion)
        return
      }
      this._applyBufferReload(file, document)
    }))
    this._stops.push(ipc.on('mt::state::buffer-conflict', (_event, id, version) => {
      const file = this._editor.tabs.find(tab => tab.id === id)
      if (file) this._confirmBufferReload(file, version)
    }))
    this._stops.push(ipc.on('mt::large-file::saving', (_event, id, saving) => {
      const file = this._editor.tabs.find(tab => tab.id === id)
      if (file && (!saving || file.largeFileEdits !== undefined)) file.largeFileSaving = saving
    }))
    this._stops.push(ipc.on('mt::tab-save-failure', (_event, id, message) => {
      this._editor.pushTabNotification({
        tabId: id,
        msg: t('store.editor.errorWhileSaving', { msg: message }),
        style: 'crit'
      })
    }))
    this._stops.push(
      ipc.on('mt::state::document-relocated', (_event, document, revision) => {
        const file = this._editor.tabs.find((file) => file.id === document.id)
        if (!file || (this._serverRevision.get(document.id) ?? -1) > revision) return
        this._serverRevision.set(document.id, revision)
        this._applyResource(file, document)
      })
    )
    this._stops.push(
      ipc.on('mt::state::context-changed', (_event, initialized) => {
        void this._applyInitialization(initialized, true).catch((error) => this._failure(error))
      })
    )
    this._stops.push(
      ipc.on('mt::open-release-notice', (_event, payload) => {
        if (this._initializing) {
          this._pendingReleaseNotice = payload
          return
        }
        this._openReleaseNotice(payload)
      })
    )
    this._stops.push(
      ipc.on('mt::state::prepare-close', (_event, request) => {
        if (request.contextToken !== this._context?.contextToken) return
        if (!request.closingWindow) {
          void requestWindowCheckpoint(request.transactionId).catch((error) => this._failure(error))
          return
        }
        void this._prepareWindowClose(request.transactionId).catch(error => this._failure(error))
      })
    )
    setSessionActions({
      checkpoint: transactionId => this._flush(transactionId),
      scheduleCheckpoint: () => { this._schedule() },
      captureView: (documentId?: string) => {
        void this._captureDocumentView(documentId ?? this._editor.currentFile?.id).catch((error) => this._failure(error))
      },
      save: (id, saveAs = false, preserveDiskChanges = false, source, syncId, encodingId) =>
        this._save(id, saveAs, preserveDiskChanges, source, syncId, encodingId),
      create: async(markdown, selected, title = '', placement) => {
        if (!this._context) return
        const placementToken = placement ? `split-create-${++this._placementSequence}` : undefined
        if (placement && placementToken) {
          this._pendingCreatePlacements.set(placementToken, placement)
        }
        try {
          const result = await ipc.invoke('mt::state::register-untitled', {
            contextToken: this._context.contextToken,
            title,
            markdown,
            selected,
            ...(placementToken ? { placementToken } : {})
          })
          if (result.status !== 'registered') {
            if (placementToken) this._pendingCreatePlacements.delete(placementToken)
            throw new Error('New document was not registered')
          }
        } catch (error) {
          if (placementToken) this._pendingCreatePlacements.delete(placementToken)
          throw error
        }
      },
      close: (ids) => this._close(ids),
      saveAll: async(closeTabs) => {
        if (closeTabs) await this._close(this._editor.tabs.map((file) => file.id))
        else
          for (const file of this._editor.tabs.filter((file) => !file.readOnly && !file.isSaved))
            await this._save(file.id)
      },
      openFileInSplit: (pathname, targetPaneId, side) => {
        const existing = this._editor.tabs.find(
          (tab) => tab.pathname && window.fileUtils.isSamePathSync(tab.pathname, pathname)
        )
        if (existing) {
          const ownerPaneId = this._editor.getPaneIdForTab(existing.id)
          if (ownerPaneId && ownerPaneId === targetPaneId) {
            if (this._editor.getPaneTabs(ownerPaneId).length > 1) {
              this._editor.SPLIT_PANE_WITH_TAB({ tabId: existing.id, targetPaneId, side })
            } else {
              this._editor.FOCUS_PANE(ownerPaneId)
            }
          } else {
            this._editor.SPLIT_PANE_WITH_TAB({ tabId: existing.id, targetPaneId, side })
          }
          return
        }
        this._editor.pinVisiblePreviewTabs()
        for (const [key, entry] of this._pendingOpenSplits) {
          if (window.fileUtils.isSamePathSync(entry.pathname, pathname)) {
            clearTimeout(entry.timer)
            this._pendingOpenSplits.delete(key)
          }
        }
        const timer = setTimeout(() => {
          this._pendingOpenSplits.delete(pathname)
        }, 15_000)
        this._pendingOpenSplits.set(pathname, { pathname, targetPaneId, side, timer })
        ipc.send('mt::open-file', pathname, { preview: false })
      }
    })
    onDocumentViewChange((documentId) => {
      if (!this._initializing) {
        if (documentId ? this._pendingRestores.has(documentId) : this._pendingRestores.size > 0) {
          void this._restorePendingViews(documentId).catch((error) => this._failure(error))
        }
        this._schedule()
      }
    })
    const initialized = await ipc.invoke('mt::state::get-window-initialization')
    await this._applyInitialization(initialized)
    for (const payload of this._pendingOpens.splice(0)) this._openDocument(payload)
    this._stops.push(
      watch(
        () =>
          this._editor.tabs.map((file) => [
            file.id,
            sessionText(file),
            JSON.stringify(getOptionsFromState(file)),
            file.readOnly
          ]),
        () => this._schedule()
      )
    )
    this._stops.push(
      watch(
        () => this._editor.paneLeaves.map((leaf) => `${leaf.id}:${leaf.activeTabId ?? ''}`).join('|'),
        () => {
          if (!this._initializing) this._project.restoringSession = false
          for (const leaf of this._editor.paneLeaves) {
            if (leaf.activeTabId && this._needsInitialViewRestore.has(leaf.activeTabId)) {
              this._prepareViewRestore(leaf.activeTabId)
            }
          }
          this._syncAutoTabBar()
        },
        // Disk reload briefly assigns a temporary id before restoring the original in the same update.
        { flush: 'post' }
      )
    )
    this._stops.push(
      watch(
        () =>
          this._editor.paneLeaves.map((leaf) => ({
            id: leaf.id,
            activeTabId: leaf.activeTabId,
            source: this._editor.isPaneSourceMode(leaf.id)
          })),
        (next, previous) => {
          if (this._initializing || !previous) return
          const previousByPane = new Map(previous.map((entry) => [entry.id, entry.source]))
          // Capture each pane whose source mode flipped before Vue unmounts its editor binding.
          for (const entry of next) {
            if (!entry.activeTabId) continue
            const prior = previousByPane.get(entry.id)
            if (prior === undefined || prior === entry.source) continue
            this._prepareViewRestore(entry.activeTabId, this._captureDocumentView(entry.activeTabId))
          }
        },
        { flush: 'sync' }
      )
    )
    this._stops.push(watch(() => this._preferences.editorLayout, (layout) => {
      this._editor.CLEAR_ALL_PANE_SOURCE_CODE()
      this._preferences.DISPATCH_EDITOR_VIEW_STATE({
        sourceCode: this._preferences.isSourceMode,
        splitEditor: layout === 'split'
      })
    }, { flush: 'sync' }))
    await this._flush()
    if (this._pendingReleaseNotice) {
      const pendingNotice = this._pendingReleaseNotice
      this._pendingReleaseNotice = null
      this._openReleaseNotice(pendingNotice)
    } else {
      const startupNotice = await ipc.invoke('mt::release-notice::consume-startup')
      if (startupNotice) {
        const selectNotice =
          startupNotice.selected && !(this._layout.tabBarMode === 'hidden' && this._editor.tabs.length > 0)
        this._openReleaseNotice({ ...startupNotice, selected: selectNotice })
      }
    }
  }

  private _isManagedTab(file: IFileState): boolean {
    return !drawingEditorTabs.has(file.id) && !file.isReleaseNotice && !file.isLearningCenter
  }

  private _openReleaseNotice(payload: StartupReleaseNoticePayload): void {
    this._editor.OPEN_RELEASE_NOTICE_TAB(payload)
    this._syncAutoTabBar()
  }

  private _syncAutoTabBar(): void {
    const active = this._editor.currentFile
    const isDrawing = !!active && isDrawingPath(active.pathname || active.filename)
    this._layout.SET_AUTO_TAB_BAR_VISIBLE(this._editor.tabs.length > 1 || this._editor.paneCount > 1 || isDrawing || isPdfPath(active?.pathname) || isImageViewerPath(active?.pathname))
  }

  private _file(payload: ManagedDocumentPayload): IFileState {
    const { document, markdown } = payload
    const file = createDocumentState(
      {
        filename: document.title,
        pathname: document.resource.kind === 'file' ? document.resource.location.path : '',
        markdown: document.largeFile ? '' : markdown,
        readOnly: document.readOnly,
        isPendingCreation: document.resource.kind === 'file' && document.resource.pendingCreation,
        isSaved: document.content.kind !== 'recovery',
        ...document.saveFormat,
        cursor: deepClone(document.view?.muyaSelection ?? null),
        muyaIndexCursor: deepClone(document.view?.sourceSelection ?? null),
        scrollTop: document.view?.renderedScrollTopPx ?? 0
      },
      document.id
    )
    if (document.largeFile) {
      documentVideos(document.id).pageBacked = true
      file.largeFileEdits = markdown
      if (document.content.kind === 'disk' && document.content.baseline.exists) {
        file.largeFileVersion = document.content.baseline.fileVersion
        file.largeFileSizeBytes = document.content.baseline.sizeBytes
      } else if (document.bufferedBase) {
        file.largeFileVersion = document.bufferedBase.baseline.fileVersion
        file.largeFileSizeBytes = document.bufferedBase.baseline.sizeBytes
      } else if (markdown && document.content.kind === 'recovery') {
        try {
          const draft = JSON.parse(markdown) as { version?: unknown } | null
          if (typeof draft?.version === 'string') file.largeFileVersion = draft.version
        } catch {
          // The viewport reports malformed recovery data when it opens the document.
        }
      }
    } else if (!isDrawingPath(document.title) && !isPdfPath(file.pathname) && !isImageViewerPath(file.pathname)) {
      file.bufferedMemory = true
    }
    file.viewState = deepClone(document.view)
    if (this._preferences.rememberDocumentScrollPosition && document.scrollPosition) {
      file.scrollPosition = { ...document.scrollPosition }
    }
    file.tocCollapsedKeys = [...(document.view?.collapsedOutlineKeys ?? [])]
    this._observed.set(document.id, {
      base: { markdown: sessionText(file), revision: payload.contentRevision },
      markdown: sessionText(file),
      format: JSON.stringify(getOptionsFromState(file)),
      revision: payload.contentRevision,
      pending: false
    })
    return file
  }

  private async _applyInitialization(
    initialized: WindowInitialization,
    preserve = false
  ): Promise<void> {
    this._initializing = true
    this._schedule.cancel()
    this._workspace = initialized.snapshot.workspace
    this._context = initialized.context
    this._sequence = 0
    this._preferences.SET_USER_PREFERENCE({ ...initialized.preferences })
    // Preference watchers can rebuild Muya blocks; load the document after those updates.
    await nextTick()
    if (preserve) {
      const restoring = this._project.restoringSession
      if (initialized.projectRoots) this._project.APPLY_ROOTS(initialized.projectRoots)
      this._project.restoringSession = restoring
      this._initializing = false
      window.electron.ipcRenderer.send('mt::window-initialized')
      window.electron.ipcRenderer.send('mt::project-renderer-ready')
      for (const payload of this._pendingOpens.splice(0)) this._openDocument(payload)
      this._schedule()
      return
    }
    const files = initialized.snapshot.documents.flatMap((document) => {
      const body = initialized.documentContents.find((body) => body.documentId === document.id)
      if (!body) return []
      const file = this._file({
        document,
        markdown: body.markdown,
        contentRevision: body.contentRevision,
        selected: false
      })
      if (file.viewState) this._needsInitialViewRestore.add(file.id)
      const status = initialized.documentStatuses?.find(
        (status) => status.documentId === document.id
      )
      if (status) {
        file.diskMissing = status.diskMissing
        file.diskConflict = status.diskConflict
      }
      return [file]
    })
    this._layout.INITIALIZE_WINDOW_LAYOUT(initialized.snapshot.layout, () => this._schedule())
    if (initialized.projectRoots) this._project.APPLY_ROOTS(initialized.projectRoots)
    this._project.RESTORE_PROJECT_VIEW(
      initialized.snapshot.workspace,
      initialized.snapshot.projectView
    )
    const activeId = initialized.snapshot.activeDocumentId
    this._editor.RESTORE_PANE_LAYOUT(files, initialized.snapshot.layout.editorPanes, activeId)
    this._syncAutoTabBar()
    this._main.SET_INITIALIZED()
    window.electron.ipcRenderer.send('mt::window-initialized')
    window.electron.ipcRenderer.send('mt::project-renderer-ready')
    this._layout.DISPATCH_LAYOUT_MENU_ITEMS()
    this._preferences.DISPATCH_EDITOR_VIEW_STATE({
      sourceCode: this._preferences.isSourceMode,
      splitEditor: this._preferences.editorLayout === 'split',
      focus: this._preferences.focus,
      typewriter: this._preferences.typewriter
    })
    this._initializing = false
    this._pendingRestores.clear()
    for (const leaf of this._editor.paneLeaves) {
      if (leaf.activeTabId) {
        this._pendingRestores.set(leaf.activeTabId, { id: leaf.activeTabId, capture: null })
      }
    }
    await nextTick()
    await this._restorePendingViews()
    if (initialized.startupWarning)
      notice.notify({
        title: initialized.startupWarning,
        type: 'warning'
      })
    if (initialized.persistenceAvailable === false)
      this._failure(new Error('Recovery storage unavailable'))
    this._schedule()
  }

  private _openDocument(payload: ManagedDocumentPayload): void {
    if (this._initializing) {
      this._pendingOpens.push(payload)
      return
    }
    if (this._editor.tabs.some((file) => file.id === payload.document.id)) return
    const renaming = !!this._project.renameCache
    const nameInput = document.activeElement instanceof HTMLInputElement &&
      document.activeElement.matches('input.rename') ? document.activeElement : null
    const selection = nameInput ? [nameInput.selectionStart, nameInput.selectionEnd] as const : null
    const file = this._file(payload)
    const options = payload.options ?? {}
    let placement: SessionCreatePlacement | undefined
    if (options.syncSplit) {
      placement = { targetPaneId: this._editor.activePaneId, splitSide: 'right' }
    } else if (!file.pathname && options.placementToken) {
      placement = this._pendingCreatePlacements.get(options.placementToken)
      this._pendingCreatePlacements.delete(options.placementToken)
    } else if (file.pathname && this._pendingOpenSplits.size > 0) {
      for (const [key, entry] of this._pendingOpenSplits) {
        if (window.fileUtils.isSamePathSync(entry.pathname, file.pathname)) {
          clearTimeout(entry.timer)
          this._pendingOpenSplits.delete(key)
          placement = { targetPaneId: entry.targetPaneId, splitSide: entry.side }
          break
        }
      }
    }
    const intent = this._editor.PEEK_OPEN_INTENT(file.pathname)
    file.isPreview =
      !placement?.splitSide &&
      (intent?.preview ?? options.preview ?? false) &&
      this._preferences.openFilesInPreviewMode
    if (typeof options.requestId === 'number')
      this._editor.SETTLE_SIDEBAR_OPEN(options.requestId, file.pathname)
    const select = payload.selected && !renaming
    // Closing the active preview first would render a neighboring tab before switching to this one.
    if (select) {
      this._editor.UPDATE_CURRENT_FILE(
        file,
        placement ? { paneId: placement.targetPaneId, splitSide: placement.splitSide } : undefined
      )
    }
    for (const id of payload.replacedDocumentIds ?? []) {
      const replaced = this._editor.tabs.find((file) => file.id === id)
      if (replaced) this._editor.FORCE_CLOSE_TAB(replaced)
      this._observed.delete(id)
    }
    if (!select) {
      if (payload.selected) this._deferredSelection = file.id
      this._editor.ADD_BACKGROUND_TAB(file, placement?.targetPaneId)
    }
    this._syncAutoTabBar()
    const focus = this._editor.TAKE_OPEN_INTENT(file.pathname)
    if (focus === true && !renaming) bus.emit('editor-focus')
    else if (focus === false && !renaming)
      bus.emit('SIDEBAR::focus-tree')
    // Retiring the previous preview can synchronously restore its editor caret.
    if (nameInput?.isConnected && selection) {
      nameInput.focus({ preventScroll: true })
      nameInput.setSelectionRange(selection[0], selection[1])
    }
    if (options.anchor) this._editor.SCROLL_TO_ANCHOR(options.anchor)
    this._schedule()
  }

  private _prepareViewRestore(id: string | undefined, capture: Promise<void> | null = null): void {
    const pathname = id ? this._editor.tabById.get(id)?.pathname : undefined
    if (!id || isPdfPath(pathname) || isImageViewerPath(pathname)) return
    const shouldRestore = capture !== null || this._needsInitialViewRestore.has(id)
    if (shouldRestore) {
      this._pendingRestores.set(id, { id, capture })
      void nextTick()
        .then(() => this._restorePendingViews(id))
        .catch((error) => this._failure(error))
    } else {
      this._pendingRestores.delete(id)
    }
    this._schedule()
  }

  private async _captureDocumentView(documentId: string | undefined): Promise<void> {
    if (!documentId) return
    const file = this._editor.tabById.get(documentId)
    if (
      !file ||
      isPdfPath(file.pathname) || isImageViewerPath(file.pathname) || this._pendingRestores.has(file.id) ||
      !isDocumentViewReady(file.id, file.markdown, file.trimTrailingNewline)
    )
      return
    const markdown = file.markdown
    const view = await captureDocumentView(file)
    if (this._editor.tabById.get(file.id) === file && file.markdown === markdown)
      file.viewState = view
  }

  private async _captureVisibleViews(): Promise<void> {
    const visibleIds = new Set<string>()
    for (const leaf of this._editor.paneLeaves) {
      if (leaf.activeTabId) visibleIds.add(leaf.activeTabId)
    }
    if (this._editor.currentFile?.id) visibleIds.add(this._editor.currentFile.id)
    await Promise.all([...visibleIds].map((id) => this._captureDocumentView(id)))
  }

  private async _restorePendingViews(targetId?: string): Promise<void> {
    const ids = targetId ? [targetId] : [...this._pendingRestores.keys()]
    for (const id of ids) {
      const pending = this._pendingRestores.get(id)
      if (!pending) continue
      await pending.capture
      const file = this._editor.tabs.find((tab) => tab.id === id)
      if (
        !file ||
        this._pendingRestores.get(id) !== pending ||
        !this._editor.isTabVisibleInAnyPane(id) ||
        !isDocumentViewReady(file.id, file.markdown, file.trimTrailingNewline)
      )
        continue
      if (pending.capture) {
        const ownerPaneId = this._editor.getPaneIdForTab(file.id)
        const sourceMode = ownerPaneId
          ? this._editor.isPaneSourceMode(ownerPaneId)
          : this._preferences.isSourceMode
        const selection = usesSourceView(file, sourceMode)
          ? file.viewState?.sourceSelection
          : file.viewState?.muyaSelection
        if (!selection) {
          // A mode without a previous view keeps the editor's initial caret handoff.
          this._pendingRestores.delete(id)
          continue
        }
      }
      const markdown = file.markdown
      const epoch = this._interactionEpoch
      const isInactivePane = file.id !== this._editor.currentFile?.id
      const isCurrent = (): boolean =>
        this._editor.isTabVisibleInAnyPane(id) &&
        file.markdown === markdown &&
        this._interactionEpoch === epoch
      this._pendingRestores.delete(id)
      this._needsInitialViewRestore.delete(id)
      const keys = await restoreDocumentView(id, markdown, file.viewState ?? null, {
        isCurrent,
        preserveCaret: pending.capture !== null || isInactivePane,
        preserveScroll: pending.capture === null && !!file.scrollPosition
      })
      // Mode handoffs retain live fold edits; only document restoration reapplies saved keys.
      if (isCurrent() && !pending.capture) file.tocCollapsedKeys = keys
    }
  }

  // The native save queue cannot see requests still flushing their editor state.
  private async _waitForSaves(ids?: string[]): Promise<SaveDocumentResult | undefined> {
    for (;;) {
      const saves = [...this._saves].filter(([, id]) => !ids || ids.includes(id))
      if (!saves.length) return
      const results = await Promise.all(saves.map(([operation]) => operation))
      const failure = results.find(result => result.status !== 'saved')
      if (failure) return failure
    }
  }

  private async _prepareWindowClose(transactionId: string): Promise<void> {
    try {
      const failure = await this._waitForSaves()
      if (failure) {
        await this._flush(transactionId, true)
        return
      }
      const drawings = [...drawingEditorTabs.values(), drawingDialog.value]
      for (const drawing of drawings) await drawing?.checkpointOnWindowClose?.()
    } catch (error) {
      await this._flush(transactionId, true)
      throw error
    }
    await this._flush(transactionId)
  }

  private _flush(transactionId: string | null = null, cancelClose = false): Promise<PersistResult> {
    this._schedule.cancel()
    const result = this._queue.catch(() => {}).then(() => this._checkpoint(transactionId, cancelClose))
    this._queue = result
    return result
  }

  private async _checkpoint(transactionId: string | null, cancelClose: boolean): Promise<PersistResult> {
    if (this._initializing || !this._context) return { status: 'failed', reason: 'stale-context' }
    this._editor.flushActiveEditor()
    await this._captureVisibleViews()
    const contents: WindowCheckpointRequest['dirtyContents'] = []
    const captured = new Map<string, { markdown: string; format: string; revision: number }>()
    const managedTabs = this._editor.tabs.filter(file => this._isManagedTab(file))
    const activeId = this._editor.currentFile?.id
    if (managedTabs.some(file => file.id === activeId)) this._lastManagedDocumentId = activeId ?? null
    const documents = managedTabs.map((file) => {
      const saveFormat = getOptionsFromState(file)
      const formatKey = JSON.stringify(saveFormat)
      const observed = this._observed.get(file.id)
      if (!observed) throw new Error('Unknown document identity')
      const markdown = sessionText(file)
      if (markdown !== observed.markdown || formatKey !== observed.format) {
        observed.revision++
        observed.markdown = markdown
        observed.format = formatKey
        observed.pending = true
      }
      if (observed.pending) {
        contents.push({
          documentId: file.id,
          contentRevision: observed.revision,
          ...(file.largeFileEdits === undefined ? documentVideos(file.id).checkpoint(markdown, observed.base) : { markdown })
        })
        // A failed write or lost reply can still advance native memory. Retry with a complete body.
        observed.base = null
      }
      captured.set(file.id, {
        markdown,
        format: formatKey,
        revision: observed.revision
      })
      return {
        id: file.id,
        acceptedDiskSha256: file.acceptedDiskSha256,
        content: { kind: 'recovery' as const, contentRevision: observed.revision },
        saveFormat,
        readOnly: file.readOnly,
        scrollPosition: this._preferences.rememberDocumentScrollPosition && file.scrollPosition
          ? { ...file.scrollPosition } : undefined,
        view: deepClone(file.viewState ?? null)
      }
    })
    const request: WindowCheckpointRequest = {
      contextToken: this._context.contextToken,
      sequence: ++this._sequence,
      closeTransactionId: transactionId,
      ...(cancelClose ? { cancelClose } : {}),
      layout: this._layout.CAPTURE_WINDOW_LAYOUT(),
      projectView: this._project.CAPTURE_PROJECT_VIEW(
        this._workspace
      ),
      documents,
      activeDocumentId: managedTabs.find(file => file.id === this._lastManagedDocumentId)?.id ?? managedTabs[0]?.id ?? null,
      dirtyContents: contents,
      previewDocumentId:
        this._editor.paneCount > 1
          ? this._editor.getPaneTabs(this._editor.activePaneId).find((file) => file.isPreview)?.id ?? null
          : this._editor.tabs.find((file) => file.isPreview)?.id ?? null
    }
    const result = await window.electron.ipcRenderer.invoke('mt::state::checkpoint', request)
    if (result.status !== 'persisted') {
      const sameDocuments =
        documents.length === this._editor.tabs.filter(file => this._isManagedTab(file)).length &&
        documents.every((document) => this._editor.tabs.some((file) => file.id === document.id))
      if (
        sameDocuments &&
        (result.reason !== 'stale-context' || request.contextToken === this._context.contextToken)
      )
        this._failure(new Error(result.reason))
      return result
    }
    for (const document of result.receipt.documents ?? []) {
      const file = this._editor.tabs.find((file) => file.id === document.id)
      const sent = captured.get(document.id)
      const observed = this._observed.get(document.id)
      if (!file || !sent || !observed) continue
      if (observed.revision === sent.revision) {
        observed.pending = false
        observed.base = { markdown: sent.markdown, revision: sent.revision }
      }
      if ((this._serverRevision.get(document.id) ?? -1) > result.receipt.metadataRevision) continue
      this._serverRevision.set(document.id, result.receipt.metadataRevision)
      this._applyResource(file, document)
      if (sessionText(file) === sent.markdown && JSON.stringify(getOptionsFromState(file)) === sent.format) {
        file.isSaved = document.content.kind !== 'recovery'
      }
    }
    return result
  }

  private _applyResource(file: IFileState, document: DocumentSnapshot): void {
    file.pathname = document.resource.kind === 'file' ? document.resource.location.path : ''
    file.filename = document.title
    file.isPendingCreation = document.resource.kind === 'file' && document.resource.pendingCreation
    if (this._editor.currentFile?.id === file.id)
      window.DIRNAME = file.pathname ? window.path.dirname(file.pathname) : ''
  }

  private _confirmBufferReload(file: IFileState, version?: string): void {
    file.diskMissing = false
    file.diskConflict = true
    if (!version) return
    this._editor.pushTabNotification({
      tabId: file.id,
      msg: t('largeFile.confirmReload', { name: file.filename }),
      showConfirm: true,
      exclusiveType: 'file_changed',
      action: accepted => {
        if (accepted && file.diskConflict && !file.largeFileSaving)
          void this._reloadBuffer(file, version).catch(error => this._failure(error))
      }
    })
  }

  private _applyBufferReload(file: IFileState, document: DocumentSnapshot): void {
    if (document.content.kind !== 'disk' || !document.content.baseline.exists) return
    const observed = this._observed.get(file.id)
    if (observed) {
      observed.markdown = ''
      observed.base = { markdown: '', revision: observed.revision }
      observed.pending = false
    }
    file.encoding = document.saveFormat.encoding
    file.viewState = null
    file.diskMissing = false
    file.diskConflict = false
    file.notifications = file.notifications.filter(item => item.exclusiveType !== 'file_changed')
    file.isSaved = true
    file.largeFileEdits = ''
    file.bufferedSaveProjection = undefined
    if (file.largeFileVersion !== document.content.baseline.fileVersion) file.bufferedViewportStatus = 'loading'
    file.largeFileVersion = document.content.baseline.fileVersion
    file.largeFileSizeBytes = document.content.baseline.sizeBytes
  }

  private async _reloadBuffer(file: IFileState, version: string): Promise<void> {
    this._editor.flushActiveEditor()
    file.largeFileSaving = true
    try {
      const checkpoint = await this._flush()
      if (checkpoint.status !== 'persisted') throw new Error('Could not checkpoint the document before reloading')
      const document = await window.electron.ipcRenderer.invoke('mt::large-file::reload', file.id, version)
      if (document) this._applyBufferReload(file, document)
      else void notice.notify({ title: t('largeFile.reloadChanged'), type: 'warning' })
    } finally {
      file.largeFileSaving = false
    }
  }

  private _saved(result: Extract<ManagedSaveResult, { status: 'saved' }>): void {
    const file = this._editor.tabs.find((file) => file.id === result.document.id)
    if (!file || result.document.resource.kind !== 'file') return
    if ((this._serverRevision.get(file.id) ?? -1) > result.metadataRevision) return
    this._serverRevision.set(file.id, result.metadataRevision)
    file.pathname = result.document.resource.location.path
    file.filename = result.document.title
    file.isPendingCreation = false
    file.diskConflict = false
    file.diskMissing = false
    const disk = result.document.content
    const observed = this._observed.get(file.id)
    const projected = result.projectedRevision !== undefined && observed && observed.revision === result.projectedRevision
    if (projected || (result.document.largeFile && observed)) {
      file.encoding = result.savedFormat.encoding
      observed.format = JSON.stringify(getOptionsFromState(file))
    }
    const buffered = file.largeFileEdits !== undefined
    if (projected && observed.markdown === sessionText(file) && disk.kind === 'disk' &&
        (buffered || result.savedMarkdown !== documentVideos(file.id).expand(observed.markdown))) {
      const keepPages = buffered && result.bufferProjection?.memoryPageEnds !== undefined
      if (buffered) {
        // The synchronous mount watcher makes the editor inert if both buffer flags are absent, even briefly.
        file.bufferedMemory = true
        file.bufferedViewportStatus = undefined
        documentVideos(file.id).pageBacked = false
        file.largeFileEdits = undefined
        if (keepPages) {
          // The version change synchronously switches the active viewport to this memory buffer.
          file.markdown = result.savedMarkdown
          Object.assign(file, result.savedFormat)
          file.bufferedSaveProjection = result.bufferProjection
        } else {
          file.bufferedDocumentComplete = undefined
          file.bufferedViewportPartial = undefined
        }
        file.largeFileVersion = undefined
        file.largeFileSizeBytes = undefined
      }
      if (!keepPages) {
        // Explicit conversions can change the lengths of attachment references.
        this._editor.loadChange({ pathname: file.pathname, data: {
          markdown: result.savedMarkdown, filename: file.filename,
          ...result.savedFormat, isMixedLineEndings: false, rawBaseline: disk.baseline
        } })
      }
      observed.markdown = result.savedMarkdown
      observed.base = { markdown: result.savedMarkdown, revision: observed.revision }
      observed.pending = false
    }
    if (result.document.largeFile && disk.kind === 'disk' && disk.baseline.exists) {
      file.largeFileSizeBytes = disk.baseline.sizeBytes
      const changedVersion = file.largeFileVersion !== disk.baseline.fileVersion
      if (!changedVersion && file.largeFileEdits) return
      file.largeFileEdits = ''
      if (changedVersion) {
        file.bufferedSaveProjection = result.bufferProjection
        // A background tab has no mounted viewport until it is selected again.
        file.bufferedViewportStatus = 'loading'
        file.largeFileVersion = disk.baseline.fileVersion
        bus.emit('buffered-file-saved', file)
      }
      file.isSaved = true
      const observed = this._observed.get(file.id)
      if (observed) {
        observed.markdown = ''
        observed.base = { markdown: '', revision: observed.revision }
        observed.pending = false
      }
      if (this._editor.currentFile?.id === file.id) window.DIRNAME = window.path.dirname(file.pathname)
      this._schedule()
      return
    }
    if (disk.kind === 'disk' && disk.baseline.exists) file.acceptedDiskSha256 = disk.baseline.rawSha256
    const baseline = { markdown: result.savedMarkdown, format: JSON.stringify(result.savedFormat) }
    file.isSaved =
      documentVideos(file.id).expand(file.markdown) === baseline.markdown && JSON.stringify(getOptionsFromState(file)) === baseline.format
    if (this._editor.currentFile?.id === file.id) window.DIRNAME = window.path.dirname(file.pathname)
    this._schedule()
  }

  private async _save(id: string, saveAs = false, preserveDiskChanges = false, source: SaveSource = 'manual',
    syncId?: string, encodingId?: string): Promise<SaveDocumentResult> {
    const drawing = drawingEditorTabs.get(id)
    if (drawing) {
      const saved = await drawing.save?.()
      return saved
        ? { status: 'saved', pathname: drawing.pathname ?? '', filename: drawing.title, savedMarkdown: drawing.source }
        : { status: 'canceled' }
    }
    const file = this._editor.tabs.find(tab => tab.id === id)
    if (file?.isLearningCenter || file?.isReleaseNotice || isPdfPath(file?.pathname) || isImageViewerPath(file?.pathname)) return { status: 'canceled' }
    const buffered = file?.largeFileEdits !== undefined
    if (buffered && (file.largeFileSaving || file.largeFilePreparing)) return { status: 'canceled' }
    const prepare = buffered && !encodingId && !saveAs && file.encoding.encoding === 'utf16le' && file.largeFileEdits &&
      (file.largeFileSizeBytes ?? 0) >= LARGE_FILE_PREPARE_SAVE_BYTES
    if (buffered) {
      if (prepare) file.largeFilePreparing = true
      else file.largeFileSaving = true
    }
    const operation = prepare ? this._prepareAndSave(file, preserveDiskChanges, source)
      : this._saveManaged(id, saveAs, preserveDiskChanges, source, syncId, encodingId)
    // A checkpoint sent with the previous encoding after the write would undo the format change.
    if (encodingId) this._queue = operation
    this._saves.set(operation, id)
    try {
      return await operation
    } finally {
      this._saves.delete(operation)
      if (buffered) {
        file.largeFilePreparing = false
        file.largeFileSaving = false
      }
    }
  }

  private async _prepareAndSave(file: IFileState, preserveDiskChanges: boolean, source: SaveSource): Promise<SaveDocumentResult> {
    const { id, pathname, largeFileVersion } = file
    // Preparation only copies unchanged ranges. Capture the live draft again under the
    // usual save lock, so typing or undo during that copy cannot be lost on refresh.
    for (let attempt = 0; attempt < 2; attempt++) {
      const draft = file.largeFileEdits
      const checkpoint = await this._flush()
      if (checkpoint.status !== 'persisted' || !this._context) break
      await window.electron.ipcRenderer.invoke('mt::large-file::prepare-save', this._context.contextToken, id)
      while (this._composing instanceof Element && this._composing.isConnected && this._editor.currentFile?.id === id)
        await new Promise(resolve => setTimeout(resolve, 30))
      this._editor.flushActiveEditor()
      if (draft === file.largeFileEdits || !file.largeFileEdits) break
    }
    if (file.readOnly || file.diskConflict || file.pathname !== pathname || file.largeFileVersion !== largeFileVersion ||
      !this._editor.tabs.includes(file)) return { status: 'canceled' }
    file.largeFileSaving = true
    file.largeFilePreparing = false
    return this._saveManaged(id, false, preserveDiskChanges, source)
  }

  private async _saveManaged(id: string, saveAs: boolean, preserveDiskChanges: boolean, source: SaveSource,
    syncId?: string, encodingId?: string): Promise<SaveDocumentResult> {
    const checkpoint = await this._flush()
    if (
      !this._context ||
      (checkpoint.status !== 'persisted' && checkpoint.reason !== 'storage-unavailable')
    )
      return { status: 'failed' }
    const result = await window.electron.ipcRenderer.invoke(
      'mt::state::save-document',
      this._context.contextToken,
      id,
      saveAs,
      preserveDiskChanges,
      source,
      syncId,
      encodingId
    )
    if (result.status !== 'saved') return result
    this._saved(result)
    return {
      status: 'saved',
      pathname:
        result.document.resource.kind === 'file' ? result.document.resource.location.path : '',
      filename: result.document.title,
      savedMarkdown: result.savedMarkdown
    }
  }

  private async _close(ids: string[]): Promise<void> {
    if (!ids.length || !this._context) return
    if (this._main.closingTabs) return
    this._main.closingTabs = true
    try {
      const releaseNoticeIds = new Set(
        ids.filter(id => this._editor.tabs.some(file => file.id === id && (file.isReleaseNotice || file.isLearningCenter)))
      )
      const managed = ids.filter(id => !drawingEditorTabs.has(id) && !releaseNoticeIds.has(id))
      const drawings = [...drawingEditorTabs].filter(([id, drawing]) => ids.includes(id) || (drawing.noteId && managed.includes(drawing.noteId)))
      const popup = drawingDialog.value
      const closesPopup = popup?.noteId && managed.includes(popup.noteId)
      if (closesPopup) {
        const close = await popup.beforeClose?.()
        if (close === false) return
      }
      for (const [, drawing] of drawings) {
        const close = await drawing.beforeClose?.()
        if (close === false) return
      }
      if (managed.length) {
        const failure = await this._waitForSaves(managed)
        if (failure) return
        const result = await window.electron.ipcRenderer.invoke('mt::state::close-documents', this._context.contextToken, managed)
        if (result.status !== 'closed') return
      }
      if (closesPopup && drawingDialog.value === popup) drawingDialog.value = null
      for (const id of releaseNoticeIds) {
        const tab = this._editor.tabs.find(file => file.id === id)
        if (tab) this._editor.FORCE_CLOSE_TAB(tab)
      }
      for (const [id] of drawings) {
        const tab = this._editor.tabs.find(file => file.id === id)
        if (tab) this._editor.FORCE_CLOSE_TAB(tab)
        drawingEditorTabs.delete(id)
      }
      if (releaseNoticeIds.size > 0 || drawings.length > 0) this._syncAutoTabBar()
    } finally {
      this._main.closingTabs = false
    }
  }

  private _failure(error: unknown): void {
    console.error('Recovery operation did not complete', error)
    void notice.notify({
      title: t('sideBar.tree.sessionSaveFailed'),
      type: 'error',
      showConfirm: false
    })
  }

  dispose(): void {
    this._schedule.cancel()
    this._pendingCreatePlacements.clear()
    for (const entry of this._pendingOpenSplits.values()) clearTimeout(entry.timer)
    this._pendingOpenSplits.clear()
    for (const stop of this._stops) stop()
    setSessionActions(null)
    onDocumentViewChange(null)
  }
}

export const startWindowSession = async(): Promise<() => void> => {
  const session = new WindowSession()
  await session.start()
  return () => session.dispose()
}
