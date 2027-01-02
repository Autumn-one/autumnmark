import { projectedNote } from '../flashcards/projection'
import { splitFlashcardsTrailer } from '@shared/flashcards/trailer'
import { app, BrowserWindow, clipboard, dialog, ipcMain, screen, shell, utilityProcess, type WebContents } from 'electron'
import { appendFile, mkdir, stat, rename, readdir, rm, rmdir, writeFile } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fail as syncFailure, isChild, type SyncAccess } from './syncAccess'
import log from 'electron-log'
import debounce from 'lodash/debounce'
import type Preference from '../preferences'
import type AppMenu from '../menu'
import { explorerDestination, explorerFolderAction, explorerStartup } from '../app/explorer'
import type EditorWindow from '../windows/editor'
import type WindowManager from '../app/windowManager'
import type { FileOpenOptions } from '../windows/editor'
import { asMarkdownDocument, imageSourceFormat, loadMarkdownFile, loadCliMarkdownFile, loadProjectedMarkdownFile, normalizeStream, planImageSave, writeEmbeddedImages, writeMarkdownFile } from '../filesystem/markdown'
import { compactImageSource, copyCompactImage } from '../ipc/diskImage'
import { DocumentFileError } from '../filesystem'
import { EncodingLossError } from '../filesystem/encoding'
import { encodingLabel, encodingTarget, isBufferedMarkdownEncoding } from '@shared/fileEncoding'
import type { BufferedPdfSource } from '../filesystem/pdfExport'
import {
  BufferedMarkdownSyntax, captureOriginalBytes, bufferedFileIdentity, findInLargeFile, matchesLargeFileBaseline, probeLargeMarkdown, readBufferedExportSnapshot,
  readLargeFilePages, readLargeFileWindow, writeCompactText, writeLargeFile, prepareLargeFileEdit, copyLargeFileRange, streamBufferedMarkdown, bufferedOffset,
  archiveBufferedRangeEdit, archiveBufferedSourceEdits, archiveMayContainMedia, bufferedDraftSnapshot, parseDraft, readArchivedBuffer, largeFileBaseline, type PagedMedia
} from '../filesystem/largeFile'
import { WordCountHost } from '../statistics/host'
import { prepareCompactTextSave } from '../filesystem/compactTextSave'
import { CompactSavePreparation } from '../filesystem/compactSavePreparation'
import { imageFileVersion, matchesImageWrite, maxProjectedUnits } from '../filesystem/imageStream'
import type { FileWatchChange } from '../filesystem/watcher'
import { t } from '../i18n'
import { documentWrites } from '../filesystem/documentWrites'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath, type ImageNavigateResult } from '@shared/imageViewer'
import { pdfBaseline } from '../filesystem/pdfReader'
import { imageBaseline, resolveSiblingImagePath } from '../filesystem/imageReader'
import { PdfViewer } from '../ipc/pdfViewer'
import { ImageViewer } from '../ipc/imageViewer'
import { isCodePath } from '@shared/sourceView'
import { drawingFilename, isDrawingPath } from '@shared/drawing'
import { ImageSourceChanged, inspectImageStorage, prepareImageConversion, type ImageConversion } from '../filesystem/imageConversion'
import type { ImageStorage } from '../filesystem/imageTransform'
import { VideoDocumentTextLimit } from '../filesystem/diskVideo'
import type { BufferedEditRequest, BufferedReferenceLookup, BufferedSaveProjection, BufferedTextRange } from '@shared/largeFile'
import { isBufferedSnapshotId, isLargeFileChange } from '@shared/largeFile'
import type { DocumentChatProjectionOptions } from '@shared/documentChat'
import { collectChatSnapshot, maxDocumentChatMarkdownBytes } from '@shared/documentChatContext'
import type { MarkdownEdit } from '@shared/markdownEdits'
import { createDefaultLayout, emptyDocumentBody } from '@shared/applicationState/defaults'
import { RecoveryStatus, SessionLifecycle } from '@shared/types/applicationState'
import { imageInsertStorage, StartupAction, type UserPreferences } from '@shared/types/preferences'
import { activateSessionWindow } from '@shared/applicationState/session'
import {
  buildWorkspacePlan,
  buildStartupPlan,
  unsavedDocuments,
  type StartupWindowPlan,
  type ExplicitTarget
} from '@shared/applicationState/startupPlan'
import type {
  ApplicationState,
  DocumentSnapshot,
  FileLocation,
  RecoveryRecord,
  WindowSnapshot,
  WindowInitialization,
  RuntimeWindowContext,
  WindowCheckpointRequest,
  PersistResult,
  ManagedSaveResult,
  ManagedDocumentPayload,
  RegisteredDocumentContent,
  PreparedSessionWindow
} from '@shared/types/applicationState'
import type { DiskBaseline, SaveFormatState } from '@shared/types/files'
import { ApplicationStateStore, RecoveryStore } from './storage'
import { readStartupItems } from './startupReads'
import { WindowType } from '../windows/base'
import { onInternalChannel } from '../utils/internalIpc'
import { BaselineCapture, DocumentVersions, encodedBaseline } from './documentVersions'
import { versionByteLimit, type SaveSource, type VersionTarget } from '@shared/documentVersions'
import { CheckpointService } from './checkpointService'
import { CloseCoordinator, WindowCloseCanceled } from './closeCoordinator'
import { createStateId, createFileLocation, createWorkspaceDescriptor, findFileTab, isDocumentOpen, sameFileLocation } from './identity'
import { applyWindowGeometry, captureWindowGeometry } from './windowGeometry'
import type { SidebarMoveRequest, SidebarMoveResult } from '@shared/types/project'
import { confirmAndMoveSidebarItem } from '../filesystem/sidebarMove'
import { containsPath } from 'common/filesystem/paths'
import { relocateResourcePath, type ResourceMove } from 'common/filesystem/resourceMove'

export interface StartupPath extends FileOpenOptions {
  path: string
  isDir: boolean
}
/** One native request awaiting a renderer checkpoint with the same transaction identity. */
interface PendingCheckpoint {
  transactionId: string
  closingWindow: boolean
  resolve(snapshot: WindowSnapshot): void
  reject(error: Error): void
  timeout: ReturnType<typeof setTimeout>
}

const displays = () =>
  screen.getAllDisplays().map((display) => ({ id: String(display.id), workArea: display.workArea }))
const primary = () => String(screen.getPrimaryDisplay().id)

const isBlankMarkdownTab = (document: DocumentSnapshot): boolean =>
  document.resource.kind === 'untitled' &&
  document.content.kind === 'empty' &&
  !isDrawingPath(document.title)

/** Owns native editor lifetimes and checkpoints within the current application session. */
export class SessionHost {
  private readonly _pdf = new PdfViewer()
  private readonly _image = new ImageViewer()
  private readonly _versions: DocumentVersions
  private readonly _metadata: ApplicationStateStore
  private readonly _recovery: RecoveryStore
  private readonly _loaded: Promise<ApplicationState>
  private _service: CheckpointService | null = null
  private readonly _editors = new Map<string, EditorWindow>()
  private readonly _contexts = new Map<string, RuntimeWindowContext>()
  private readonly _statuses = new Map<string, PreparedSessionWindow['statuses']>()
  private readonly _waiting = new Map<string, PendingCheckpoint>()
  // A renderer becomes ready only after applying initialization; reloads and crashes clear it.
  private readonly _readyRenderers = new Set<string>()
  private readonly _geometryWriters = new Map<string, ReturnType<typeof debounce<() => void>>>()
  private readonly _coordinator: CloseCoordinator
  folderSync?: SyncAccess
  private readonly _saving = new Map<Promise<ManagedSaveResult>, { windowId: string; documentId: string }>()
  private readonly _saveCloseNotices = new Set<string>()
  private _quitAllowed = false
  private _quitting = false
  private _startupWarning: string | undefined
  private _startupActiveId: string | null = null
  private readonly _startupWindowIds = new Set<string>()
  private _tabClosePending = false
  private _startQueue: Promise<void> = Promise.resolve()
  private readonly _windowOperations = new Map<string, Promise<unknown>>()
  private readonly _checkpointQueues = new Map<string, Promise<WindowSnapshot>>()
  private readonly _previewRequests = new Map<string, number>()
  private readonly _previews = new Map<string, string>()
  private readonly _untitledNumbers = new Map<string, number>()
  private readonly _largeSearches = new Map<string, { owner: number; controller: AbortController }>()
  private readonly _pagedMedia = new Map<string, { version: string; media: PagedMedia }>()
  private readonly _savePreparation = new CompactSavePreparation()
  private readonly _imageSources = new Map<string, { owner: number; id: string; controller: AbortController }>()
  private readonly _wordCounts = new WordCountHost(async() => {
    const { default: entry } = await import('../statistics/process?modulePath')
    return utilityProcess.fork(entry, [], {
      serviceName: 'AutumnMark Word Count', execArgv: ['--max-old-space-size=128']
    })
  })
  private readonly _searchProjectionRequests = new Map<string, {
    owner: number; documentId: string; id: string; controller: AbortController
  }>()
  private readonly _bufferEdits = new Map<string, { owner: number; controller: AbortController }>()
  private readonly _markdownContexts = new Map<string, {
    owner: number
    syntax: BufferedMarkdownSyntax
  }>()
  private readonly _markdownContextRequests = new Map<string, {
    owner: number
    id: number
    prewarm: boolean
    controller: AbortController
  }>()

  constructor(private readonly _accessor: {
    preferences: Preference
    menu: Pick<AppMenu, 'removeWindowMenu' | 'addRecentlyUsedDocument' | 'relocateRecentlyUsedDocuments'>
    windowManager: Pick<WindowManager, 'withIgnoredFileDeletions' | 'getWindowsByType'>
  }) {
    this._versions = new DocumentVersions(path.join(app.getPath('userData'), 'document-history'),
      () => this._accessor.preferences.getItem<number>('documentHistoryMaxSizeMb') * 1024 * 1024)
    const maintain = () => this._versions.maintain().catch(error => log.warn('Document history unavailable', error))
    const maintenance = setTimeout(() => {
      if (!this._quitting) void maintain()
    }, 3000)
    maintenance.unref()
    app.once('will-quit', () => {
      clearTimeout(maintenance)
      this._wordCounts.cancel(() => true)
    })
    onInternalChannel('broadcast-preferences-changed', (patch: Partial<UserPreferences>) => {
      if (patch.documentHistoryMaxSizeMb !== undefined) void maintain()
    })
    this._metadata = new ApplicationStateStore(app.getPath('userData'))
    this._recovery = new RecoveryStore(app.getPath('userData'))
    this._loaded = this._metadata.load().then((result) => result.value)
    this._coordinator = new CloseCoordinator({
      getSession: () => this._owner().getState().session,
      waitForSaves: ids => this._waitForSaves(ids),
      checkpoint: (id, transactionId) => this._requestCheckpoint(id, transactionId, true),
      commit: (snapshots, windowId) => this._owner().closeWindows(snapshots, windowId),
      destroy: async(id) => {
        await this._savePreparation.cancel(id)
        const editor = this._editors.get(id)
        if (!editor) return
        if (editor.id !== null) this._accessor.menu.removeWindowMenu(editor.id)
        editor.destroy()
        this._editors.delete(id)
        this._contexts.delete(id)
        this._readyRenderers.delete(id)
        this._statuses.delete(id)
        this._geometryWriters.get(id)?.cancel()
        this._geometryWriters.delete(id)
        this._windowOperations.delete(id)
        this._checkpointQueues.delete(id)
        this._previews.delete(id)
        this._previewRequests.delete(id)
        this._untitledNumbers.delete(id)
      }
    })
    this._registerIpc()
    app.on('before-quit', (event) => {
      if (this._quitAllowed || !this._service) return
      event.preventDefault()
      if (this._quitting) return
      this._quitting = true
      void this._coordinator
        .quit()
        .then(() => this._versions.flush())
        .then(() => {
          if (this._owner().getState().session.lifecycle === SessionLifecycle.CLOSED && this._editors.size === 0) {
            this._quitAllowed = true
            app.quit()
          }
        })
        .catch((error) => this.report(error))
        .finally(() => {
          this._quitting = false
          this._saveCloseNotices.clear()
          if (!this._quitAllowed) ipcMain.emit('app-quit-canceled')
        })
    })
  }

  private _owner(): CheckpointService {
    if (!this._service) throw new Error('Session is not initialized')
    return this._service
  }

  private _defaultFormat(): SaveFormatState {
    const preferences = this._accessor.preferences.getAll()
    const lineEnding = this._accessor.preferences.getPreferredEol()
    return {
      encoding: { encoding: preferences.defaultEncoding, isBom: false },
      lineEnding,
      adjustLineEndingOnSave: lineEnding === 'crlf',
      trimTrailingNewline: preferences.trimTrailingNewline
    }
  }

  private _blankDocument(markdown = '', title = 'Untitled-1'): DocumentSnapshot {
    const resource = { kind: 'untitled' } as const
    return {
      id: createStateId(),
      title,
      resource,
      content: markdown === emptyDocumentBody({ resource, title })
        ? { kind: 'empty' }
        : { kind: 'recovery', contentRevision: 1 },
      readOnly: false,
      saveFormat: isDrawingPath(title)
        ? { encoding: { encoding: 'utf8', isBom: false }, lineEnding: 'lf', adjustLineEndingOnSave: false, trimTrailingNewline: 0 }
        : this._defaultFormat(),
      view: null
    }
  }

  private _blankWindow(): WindowSnapshot {
    const now = Date.now()
    return {
      id: createStateId(),
      updatedAtMs: now,
      lastActivatedAtMs: now,
      workspace: null,
      geometry: {
        normalBounds: { x: 0, y: 0, width: 1200, height: 800 },
        maximized: false,
        displayId: null
      },
      layout: createDefaultLayout(this._accessor.preferences.getAll()),
      projectView: { roots: [] },
      documents: [],
      activeDocumentId: null
    }
  }

  private async _openMedia(pathname: string, file: NonNullable<Awaited<ReturnType<typeof probeLargeMarkdown>>>, force: boolean) {
    const preferences = this._accessor.preferences
    const { autoGuessEncoding, trimTrailingNewline, autoNormalizeLineEndings } = preferences.getAll()
    let media: PagedMedia | undefined
    const document = await loadProjectedMarkdownFile(pathname, file, preferences.getPreferredEol(),
      autoGuessEncoding, trimTrailingNewline, autoNormalizeLineEndings, true, {
        force,
        accept: index => { media = index }
      })
    return { document, media }
  }

  private _setPagedMedia(id: string, version: string, media?: PagedMedia) {
    void this._savePreparation.cancel(undefined, id)
    if (media) this._pagedMedia.set(id, { version, media })
    else this._pagedMedia.delete(id)
  }

  private async _readDocument(
    pathname: string,
    options: FileOpenOptions = {},
    id = createStateId(),
    forceLarge = false
  ): Promise<{ document: DocumentSnapshot; content: RegisteredDocumentContent }> {
    const preferences = this._accessor.preferences.getAll()
    if (isPdfPath(pathname)) {
      const location = createFileLocation(pathname)
      const baseline = await pdfBaseline(location.canonicalPath)
      return {
        document: {
          id,
          title: path.basename(pathname),
          resource: { kind: 'file', location, pendingCreation: false },
          content: { kind: 'disk', baseline },
          readOnly: true,
          saveFormat: this._defaultFormat(),
          view: null
        },
        content: { documentId: id, markdown: '' }
      }
    }
    if (isImageViewerPath(pathname)) {
      const location = createFileLocation(pathname)
      const baseline = await imageBaseline(location.canonicalPath)
      return {
        document: {
          id,
          title: path.basename(pathname),
          resource: { kind: 'file', location, pendingCreation: false },
          content: { kind: 'disk', baseline },
          readOnly: true,
          saveFormat: this._defaultFormat(),
          view: null
        },
        content: { documentId: id, markdown: '' }
      }
    }
    const drawing = isDrawingPath(pathname)
    let large: Awaited<ReturnType<typeof probeLargeMarkdown>> = null
    let mediaDocument: Awaited<ReturnType<typeof loadMarkdownFile>> | undefined
    for (let attempt = 0; !drawing && attempt < 2; attempt++) {
      large = await probeLargeMarkdown(pathname, forceLarge, preferences.autoGuessEncoding)
      if (!large) break
      try {
        const opened = await this._openMedia(pathname, large, forceLarge)
        mediaDocument = opened.document
        this._setPagedMedia(id, large.baseline.fileVersion, opened.media)
      } catch (error) {
        // A change between the probe and the scan leaves no usable version for the first page.
        if (isLargeFileChange(error)) {
          if (attempt === 0) continue
          throw error
        }
        log.warn('Opening Markdown in pages because its media projection is unavailable', error)
      }
      break
    }
    if (large && !mediaDocument) {
      return {
        document: {
          id,
          title: path.basename(pathname),
          resource: { kind: 'file', location: createFileLocation(pathname), pendingCreation: false },
          content: { kind: 'disk', baseline: encodedBaseline(large.baseline, { encoding: large.encoding, isBom: large.bom }) },
          readOnly: options.readOnly ?? preferences.defaultOpenMode === 'read',
          saveFormat: {
            encoding: { encoding: large.encoding, isBom: large.bom },
            lineEnding: large.lineEnding ?? this._accessor.preferences.getPreferredEol(),
            adjustLineEndingOnSave: false,
            trimTrailingNewline: 3
          },
          view: null,
          largeFile: true
        },
        content: { documentId: id, markdown: '' }
      }
    }
    const raw = mediaDocument ?? (
      options.allowMissing && !options.readOnly
        ? await loadCliMarkdownFile(
          pathname,
          preferences.defaultEncoding,
          this._accessor.preferences.getPreferredEol(),
          !drawing && preferences.autoGuessEncoding,
          preferences.trimTrailingNewline,
          preferences.autoNormalizeLineEndings
        )
        : await loadMarkdownFile(
          pathname,
          this._accessor.preferences.getPreferredEol(),
          !drawing && preferences.autoGuessEncoding,
          preferences.trimTrailingNewline,
          preferences.autoNormalizeLineEndings
        )
    )
    const document: DocumentSnapshot = {
      id,
      title: raw.filename,
      resource: {
        kind: 'file',
        location: createFileLocation(raw.pathname),
        pendingCreation: !!raw.isPendingCreation
      },
      content: raw.isPendingCreation
        ? { kind: 'empty' }
        : { kind: 'disk', baseline: encodedBaseline(raw.rawBaseline, raw.encoding) },
      readOnly:
        options.readOnly ?? (!drawing && !raw.isPendingCreation && preferences.defaultOpenMode === 'read'),
      saveFormat: {
        encoding: { encoding: raw.encoding.encoding, isBom: !!raw.encoding.isBom },
        lineEnding: raw.lineEnding,
        adjustLineEndingOnSave: raw.adjustLineEndingOnSave,
        trimTrailingNewline: raw.trimTrailingNewline as SaveFormatState['trimTrailingNewline']
      },
      view: null
    }
    return { document, content: { documentId: id, markdown: raw.markdown } }
  }

  start(paths: StartupPath[], create: (prepared: PreparedSessionWindow) => void, forceNewWindow = false, fromExplorer = false): Promise<void> {
    const result = this._startQueue.then(() => this._startNow(paths, create, forceNewWindow, fromExplorer))
    this._startQueue = result.catch(() => {})
    return result
  }

  recoverDrafts(create: (prepared: PreparedSessionWindow) => void, sender?: BrowserWindow): Promise<void> {
    const result = this._startQueue.then(async() => {
      if (!this._service || this._quitting) return
      const windowIds = await this._recovery.listWindowIds()
      let opened = false
      for (const id of windowIds) {
        if (this._quitting) return
        if (this._editors.has(id)) continue
        const records = await this._recovery.readWindow(id, true)
        const drafts = records.filter(record => record.status === RecoveryStatus.DIRTY)
        if (!drafts.length) continue
        const snapshot = {
          ...this._blankWindow(),
          id,
          documents: drafts.map(record => record.document)
        }
        const prepared = await this._preparePlan({ kind: 'restore', snapshot, restoreGeometry: false }, [], drafts)
        if (this._quitting) return
        if (!prepared.openable) continue
        create(prepared)
        opened = true
      }
      if (!opened && sender && !sender.isDestroyed())
        sender.webContents.send('mt::show-notification', {
          title: t('menu.file.noDraftsToRecover'),
          message: '',
          type: 'info'
        })
    })
    this._startQueue = result.catch(() => {})
    return result
  }

  private async _startNow(
    paths: StartupPath[],
    create: (prepared: PreparedSessionWindow) => void,
    forceNewWindow: boolean,
    fromExplorer: boolean
  ): Promise<void> {
    // macOS can activate during launch or after the last window closed with the app still running.
    if (this._service && this._editors.size > 0) return
    const previous = this._service?.getState() ?? await this._loaded
    const saved = this._accessor.preferences.getAll()
    const preferences = fromExplorer ? { ...saved, startUpAction: explorerStartup(saved.startUpAction) } : saved
    this._startupWarning = undefined
    let configuredWorkspace: WindowSnapshot['workspace'] = null
    try {
      if (
        preferences.startUpAction === StartupAction.FOLDER &&
        preferences.defaultDirectoryToOpen &&
        (await stat(preferences.defaultDirectoryToOpen)).isDirectory()
      ) {
        await readdir(preferences.defaultDirectoryToOpen)
        configuredWorkspace = createWorkspaceDescriptor([preferences.defaultDirectoryToOpen])
      }
    } catch (error) {
      log.warn(error)
    }
    if (!paths.length && preferences.startUpAction === StartupAction.FOLDER && !configuredWorkspace)
      this._startupWarning = `${t('sideBar.tree.unavailableFolder')}: ${preferences.defaultDirectoryToOpen}`
    const targets: ExplicitTarget[] = paths.flatMap((item): ExplicitTarget[] => {
      if (!item.isDir) return [{ kind: 'file', pathname: item.path, readOnly: !!item.readOnly }]
      const workspace = createWorkspaceDescriptor([item.path])
      return workspace ? [{ kind: 'folder', workspace }] : []
    })
    const input = {
      state: previous,
      preferences,
      configuredWorkspace,
      request: targets.length ? { kind: 'explicit' as const, targets, forceNewWindow } : undefined
    }
    const records = new Map<string, RecoveryRecord[]>()
    const selected = buildStartupPlan(input)
    for (const plan of selected) {
      if (plan.kind === 'restore') {
        try {
          records.set(plan.snapshot.id, await this._recovery.readWindow(plan.snapshot.id, true))
        } catch (error) {
          log.warn('Recovery directory unavailable', error)
          records.set(plan.snapshot.id, [])
        }
      }
    }
    const plans = buildStartupPlan({ ...input, recoveryRecords: records })
    const prepared: PreparedSessionWindow[] = []
    let activeId = previous.session.activeWindowId
    for (const plan of plans) {
      if (plan.kind === 'explicit' && prepared.length > 0 && !forceNewWindow && !preferences.openFilesInNewWindow) {
        const active = prepared.find(window => window.snapshot.id === activeId) ?? prepared[0]
        const candidates = [active, ...prepared.filter(window => window !== active)]
        for (const file of paths) {
          const location = createFileLocation(file.path)
          const destination = candidates.find(({ snapshot }) => findFileTab(snapshot, location)) ??
            candidates.find(({ snapshot }) => snapshot.workspace?.roots.some(
              root => containsPath(root.location.canonicalPath, location.canonicalPath)
            )) ?? active
          await this._openPreparedFile(destination, location, file)
          activeId = destination.snapshot.id
        }
        continue
      }
      const window = await this._preparePlan(plan, paths, plan.kind === 'restore' ? records.get(plan.snapshot.id) : undefined)
      if (window.openable) {
        prepared.push(window)
        if (plan.kind === 'explicit') activeId = window.snapshot.id
      }
    }
    if (!prepared.length) prepared.push(await this.prepareNewWindow(null, [], []))
    const runtime: ApplicationState = {
      ...previous,
      session: {
        id: createStateId(),
        lifecycle: SessionLifecycle.RUNNING,
        windows: [],
        activeWindowId: null,
        lastWindow: null
      }
    }
    this._service = new CheckpointService(
      runtime, this._metadata, this._recovery, Date.now,
      error => log.warn('Recovery cleanup will be retried', error),
      () => this._accessor.preferences.getItem<boolean>('rememberDocumentScrollPosition')
    )
    for (const window of prepared) await this._attachPrepared(window)
    for (const window of prepared) this._startupWindowIds.add(window.snapshot.id)
    this._startupActiveId = prepared.some(window => window.snapshot.id === activeId) ? activeId : null
    for (const window of prepared) create(window)
  }

  isRendererInitialized(windowId: string): boolean {
    return this._readyRenderers.has(windowId)
  }

  private async _preparePlan(
    plan: StartupWindowPlan,
    paths: StartupPath[],
    records: readonly RecoveryRecord[] = []
  ): Promise<PreparedSessionWindow> {
    if (plan.kind === 'explicit') {
      const folders = plan.targets.flatMap((target) =>
        target.kind === 'folder' ? target.workspace.roots.map((root) => root.location.path) : []
      )
      const files = plan.targets.flatMap((target) =>
        target.kind === 'file' ? [target.pathname] : []
      )
      const options = Object.fromEntries(paths.map((item) => [item.path, item]))
      const workspace = createWorkspaceDescriptor(folders)
      const prepared = workspace
        ? await this._prepareExplicitWorkspace(workspace, files, options)
        : await this.prepareNewWindow(null, files, [], options)
      prepared.rememberPaths = [...folders, ...files]
      return prepared
    }
    if (plan.kind === 'empty') {
      const prepared = await this.prepareNewWindow(null, [], [])
      prepared.snapshot.layout = plan.layout
      return prepared
    }
    if (plan.kind === 'workspace') {
      const prepared = await this.prepareNewWindow(
        null,
        plan.files.map((file) => file.location.path),
        [],
        Object.fromEntries(
          plan.files.map((file) => [file.location.path, { readOnly: file.readOnly }])
        )
      )
      prepared.rememberPaths = []
      prepared.snapshot.workspace = plan.workspace
      prepared.snapshot.layout = plan.layout
      prepared.snapshot.projectView = plan.projectView
      for (const document of prepared.snapshot.documents) {
        const file = plan.files.find(
          (file) =>
            document.resource.kind === 'file' &&
            sameFileLocation(file.location, document.resource.location)
        )
        if (file) document.view = file.view
        if (
          document.resource.kind === 'file' &&
          file && file.location.key === plan.activeFileKey
        )
          prepared.snapshot.activeDocumentId = document.id
      }
      return prepared
    }
    const snapshot = structuredClone(plan.snapshot)
    const contents: RegisteredDocumentContent[] = []
    const documents: DocumentSnapshot[] = []
    const statuses: PreparedSessionWindow['statuses'] = []
    const restored = await readStartupItems(snapshot.documents, async document => {
      if (document.content.kind === 'recovery') {
        const revision = document.content.contentRevision
        const record = records.find(
          (record) =>
            record.status === RecoveryStatus.DIRTY &&
              record.documentId === document.id &&
              record.contentRevision === revision
        )
        if (!record || record.status !== RecoveryStatus.DIRTY) {
          log.warn('Recovery content unavailable', document.id)
          return
        }
        if (record.document.bufferedBase) {
          document.bufferedBase = record.document.bufferedBase
          document.largeFile = true
        }
        if (document.largeFile) {
          try {
            await this._clearArchive(document.id, bufferedDraftSnapshot(record.markdown), document.bufferedBase?.snapshot)
          } catch (error) {
            log.warn('Could not identify the buffered recovery snapshot', error)
          }
        }
        const content: RegisteredDocumentContent = {
          documentId: document.id,
          markdown: record.markdown,
          baseline: record.baseline
        }
        let diskMissing = false
        let diskConflict = false
        if (document.resource.kind === 'file') {
          try {
            const disk = await this._readDocument(
              document.resource.location.path,
              { readOnly: document.readOnly },
              document.id,
              document.largeFile
            )
            const baseline =
              disk.document.content.kind === 'disk' ? disk.document.content.baseline : null
            const recorded = record.baseline
            const diskVersion = recorded?.exists && recorded.fileVersion !== undefined &&
              (recorded.savedContent || recorded.diskVersion) && baseline?.exists ? baseline.diskVersion : undefined
            diskConflict = record.baseline?.exists
              ? !baseline?.exists || (record.baseline.diskVersion ?? record.baseline.fileVersion ?? record.baseline.rawSha256) !==
                (diskVersion ?? baseline.fileVersion ?? baseline.rawSha256)
              : !!baseline?.exists
            if (diskConflict && baseline?.exists && record.baseline?.exists &&
              record.baseline.fileVersion !== undefined && record.baseline.savedContent) {
              const matches = await matchesLargeFileBaseline(document.resource.location.path, record.baseline)
              diskConflict = !matches
            }
            if (!document.resource.pendingCreation && disk.document.largeFile === document.largeFile)
              content.saved = { snapshot: disk.document, markdown: disk.content.markdown }
          } catch {
            diskMissing = true
          }
        }
        return { document, content, status: { documentId: document.id, diskMissing, diskConflict } }
      } else if (document.content.kind === 'empty') {
        return { document, content: { documentId: document.id, markdown: emptyDocumentBody(document) } }
      } else if (document.resource.kind === 'file') {
        try {
          const loaded = await this._readDocument(
            document.resource.location.path,
            { readOnly: document.readOnly },
            document.id,
            document.largeFile
          )
          loaded.document.view = document.view
          loaded.document.scrollPosition = document.scrollPosition
          if (document.largeFile) await this._clearArchive(document.id)
          return loaded
        } catch (error) {
          log.warn('Ordinary file unavailable during restoration', error)
        }
      }
    })
    for (const item of restored) {
      if (!item) continue
      documents.push(item.document)
      contents.push(item.content)
      if ('status' in item && item.status) statuses.push(item.status)
    }
    const openable = documents.length > 0 || snapshot.workspace !== null
    if (documents.length === 0) {
      const document = this._blankDocument()
      documents.push(document)
      contents.push({ documentId: document.id, markdown: '' })
    }
    snapshot.documents = documents
    if (!documents.some((document) => document.id === snapshot.activeDocumentId))
      snapshot.activeDocumentId = documents[0].id
    return { snapshot, contents, restoreGeometry: plan.restoreGeometry, statuses, openable }
  }

  async prepareNewWindow(
    root: string | null,
    files: string[],
    markdown: string[],
    options: Record<string, FileOpenOptions> = {}
  ): Promise<PreparedSessionWindow> {
    if (root) {
      const workspace = createWorkspaceDescriptor([root])
      if (workspace) return this._prepareExplicitWorkspace(workspace, files, options)
    }
    const snapshot = this._blankWindow()
    const contents: RegisteredDocumentContent[] = []
    const opened = await readStartupItems(files, async pathname => {
      try {
        return await this._readDocument(pathname, options[pathname])
      } catch (error) {
        return { error }
      }
    })
    for (const loaded of opened) {
      if ('error' in loaded) {
        const { error } = loaded
        if (error instanceof DocumentFileError) this._startupWarning ??= error.message
        log.warn(error)
        continue
      }
      const { resource } = loaded.document
      if (resource.kind === 'file' && snapshot.documents.some(document =>
        document.resource.kind === 'file' && sameFileLocation(document.resource.location, resource.location)
      )) continue
      snapshot.documents.push(loaded.document)
      contents.push(loaded.content)
    }
    for (const text of markdown) {
      const document = this._blankDocument(text, `Untitled-${snapshot.documents.length + 1}`)
      snapshot.documents.push(document)
      contents.push({ documentId: document.id, markdown: text })
    }
    if (snapshot.documents.length === 0) {
      const document = this._blankDocument()
      snapshot.documents.push(document)
      contents.push({ documentId: document.id, markdown: '' })
    }
    snapshot.activeDocumentId = snapshot.documents[0].id
    return {
      snapshot,
      contents,
      restoreGeometry: false,
      statuses: [],
      openable: true,
      rememberPaths: files
    }
  }

  private async _prepareExplicitWorkspace(
    workspace: NonNullable<WindowSnapshot['workspace']>,
    files: string[],
    options: Record<string, FileOpenOptions>
  ): Promise<PreparedSessionWindow> {
    const plan = buildWorkspacePlan(
      workspace,
      this._service?.getState() ?? (await this._loaded),
      this._accessor.preferences.getAll()
    )
    const prepared = await this._preparePlan(plan, [])
    const readOnlyOverrides = new Map<string, boolean>()
    for (const [pathname, optionsForFile] of Object.entries(options)) {
      if (optionsForFile.readOnly !== undefined)
        readOnlyOverrides.set(createFileLocation(pathname).key, optionsForFile.readOnly)
    }
    for (const document of prepared.snapshot.documents) {
      if (document.resource.kind !== 'file') continue
      const readOnly = readOnlyOverrides.get(document.resource.location.key)
      if (readOnly !== undefined && !isPdfPath(document.resource.location.path) && !isImageViewerPath(document.resource.location.path)) document.readOnly = readOnly
    }
    prepared.rememberPaths = workspace.roots.map(root => root.location.path)
    for (const pathname of files) await this._openPreparedFile(prepared, createFileLocation(pathname), options[pathname])
    return prepared
  }

  private async _openPreparedFile(
    prepared: PreparedSessionWindow,
    location: FileLocation,
    options: FileOpenOptions = {}
  ): Promise<void> {
    const { snapshot } = prepared
    const existing = findFileTab(snapshot, location)
    if (existing) {
      if (options.readOnly !== undefined && !isPdfPath(location.path) && !isImageViewerPath(location.path)) existing.readOnly = options.readOnly
      snapshot.activeDocumentId = existing.id
    } else {
      try {
        const loaded = await this._readDocument(location.path, options)
        const [placeholder] = snapshot.documents
        if (snapshot.documents.length === 1 && isBlankMarkdownTab(placeholder)) {
          snapshot.documents = []
          prepared.contents = []
        }
        snapshot.documents.push(loaded.document)
        prepared.contents.push(loaded.content)
        snapshot.activeDocumentId = loaded.document.id
      } catch (error) {
        if (error instanceof DocumentFileError) this._startupWarning ??= error.message
        log.warn(error)
        return
      }
    }
    prepared.rememberPaths ??= []
    prepared.rememberPaths.push(location.path)
  }

  private async _attachPrepared(prepared: PreparedSessionWindow): Promise<void> {
    const id = prepared.snapshot.id
    const context = await this._owner().attachWindow(prepared.snapshot, prepared.contents)
    this._contexts.set(id, context)
    this._statuses.set(id, prepared.statuses)
  }

  registerEditor(editor: EditorWindow): void {
    const native = editor.browserWindow
    const id = editor.sessionStateId
    if (!native || !id) throw new Error('Missing editor identity')
    this._editors.set(id, editor)
    const ownerId = native.webContents.id
    const cancelRendererJobs = () => {
      this._wordCounts.cancel(job => job.owner === ownerId)
      for (const [id, request] of this._imageSources) {
        if (request.owner === ownerId) this._cancelImageSource(id)
      }
    }
    native.webContents.on('did-start-loading', cancelRendererJobs)
    native.webContents.on('render-process-gone', cancelRendererJobs)
    native.webContents.once('destroyed', () => {
      cancelRendererJobs()
      documentWrites.clearOwner(ownerId)
      for (const [key, request] of this._searchProjectionRequests) {
        if (request.owner === ownerId) {
          request.controller.abort()
          this._searchProjectionRequests.delete(key)
        }
      }
      for (const [documentId, search] of this._largeSearches) {
        if (search.owner === ownerId) this._cancelLargeSearch(documentId)
      }
      for (const [documentId, edit] of this._bufferEdits) {
        if (edit.owner === ownerId) {
          edit.controller.abort()
          this._bufferEdits.delete(documentId)
        }
      }
      for (const [documentId, entry] of this._markdownContexts) {
        if (entry.owner === ownerId) this._discardMarkdownContext(documentId)
      }
      for (const [documentId, request] of this._markdownContextRequests) {
        if (request.owner === ownerId) this._discardMarkdownContext(documentId)
      }
    })
  }

  async bindEditor(editor: EditorWindow, prepared: PreparedSessionWindow): Promise<void> {
    const id = prepared.snapshot.id
    const native = editor.browserWindow
    if (!native) throw new Error('Missing native window')
    if (!this._contexts.has(id)) await this._attachPrepared(prepared)
    if (prepared.restoreGeometry)
      applyWindowGeometry(native, prepared.snapshot.geometry, displays(), primary())
    editor.projectRoots.restore(
      prepared.snapshot.workspace?.roots.map((root) => ({
        pathname: root.location.path
      })) ?? []
    )
    const bufferedLocations = new Set<string>()
    for (const document of prepared.snapshot.documents) {
      if (document.resource.kind !== 'file' || document.resource.pendingCreation) continue
      const { location } = document.resource
      editor.addToOpenedFiles(location.path)
      if (document.largeFile) bufferedLocations.add(location.key)
    }
    for (const pathname of prepared.rememberPaths ?? []) {
      const buffered = bufferedLocations.size > 0 && bufferedLocations.has(createFileLocation(pathname).key)
      this._accessor.menu.addRecentlyUsedDocument(pathname, { buffered })
    }
    let geometry = prepared.restoreGeometry ? prepared.snapshot.geometry : undefined
    const updateGeometry = (): void => {
      if (native.isDestroyed() || native.isFullScreen() || !this._owner().getWindow(id)) return
      const captured = captureWindowGeometry(native, displays(), primary(), geometry)
      geometry = captured
      void this._owner()
        .commitState((state) => ({
          ...state,
          session: {
            ...state.session,
            windows: state.session.windows.map((window) =>
              window.id === id ? { ...window, geometry: captured } : window
            )
          }
        }))
        .catch((error) => this.report(error, id))
    }
    const scheduleGeometry = debounce(updateGeometry, 200)
    this._geometryWriters.set(id, scheduleGeometry)
    native.on('move', scheduleGeometry)
    native.on('resize', scheduleGeometry)
    // A completed manual resize must survive even if native zoom starts before the debounce.
    native.on('resized', updateGeometry)
    native.on('maximize', scheduleGeometry)
    native.on('unmaximize', scheduleGeometry)
    native.on('leave-full-screen', scheduleGeometry)
    native.on('focus', () => {
      if (this._quitting || !this._owner().getWindow(id)) return
      void this._owner()
        .commitState((state) => ({
          ...state,
          session: activateSessionWindow(state.session, id, Date.now())
        }))
        .catch((error) => this.report(error, id))
    })
    updateGeometry()
    const result = await this._owner().flush(id, this._contexts.get(id)!.contextToken)
    if (result.status !== 'persisted')
      log.warn('Window initialized with unavailable recovery storage', id)
  }

  private async _initialization(editor: EditorWindow): Promise<WindowInitialization> {
    await editor.sessionReady
    const id = editor.sessionStateId
    if (!id) throw new Error('Unmanaged window')
    const context = this._contexts.get(id)
    if (!context) throw new Error('Missing renderer context')
    // Keep the published token valid during IO; publish its replacement without another IO gap.
    const result = await this._owner().flush(id, context.contextToken)
    const initialized = await this._owner().initializeRenderer(id)
    this._readyRenderers.delete(id)
    this._contexts.set(id, initialized.context)
    return {
      ...initialized,
      preferences: this._accessor.preferences.getAll(),
      projectRoots: editor.projectRoots.snapshot(),
      documentStatuses: this._statuses.get(id),
      persistenceAvailable: result.status === 'persisted',
      startupWarning: this._startupWarning
    }
  }

  private _contextMatches(windowId: string, token: string): boolean {
    return !!this._owner().getWindow(windowId) && this._contexts.get(windowId)?.contextToken === token
  }

  private _native(windowId: string): BrowserWindow {
    const window = this._editors.get(windowId)?.browserWindow
    if (!window || window.isDestroyed()) throw new Error('Window unavailable')
    return window
  }

  // Root contexts and document membership must reach the renderer before the next operation checkpoints them.
  private _enqueueWindowOperation<T>(id: string, operation: () => Promise<T>): Promise<T> {
    const result = (this._windowOperations.get(id) ?? Promise.resolve())
      .catch(() => {})
      .then(operation)
    this._windowOperations.set(id, result)
    return result
  }

  async openFromExplorer(target: StartupPath, activeId: number | null, create: () => EditorWindow): Promise<void> {
    const editors = [...this._editors.values()].filter(editor => editor.browserWindow)
    const active = editors.find(editor => editor.sessionStateId === this._startupActiveId) ??
      editors.find(editor => editor.id === activeId)
    const location = createFileLocation(target.path)
    const editor = explorerDestination(editors, active, location.canonicalPath, target.isDir, candidate => {
      const snapshot = this._owner().getWindow(candidate.sessionStateId)
      return !!snapshot && !!findFileTab(snapshot, location)
    }) ?? create()
    const id = editor.sessionStateId
    await editor.sessionReady
    if (!this.isRendererInitialized(id)) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          editor.off('window-closed', closed)
          editor.off('renderer-initialized', ready)
        }
        const closed = () => {
          cleanup()
          reject(new Error('Editor closed during initialization'))
        }
        const ready = () => {
          cleanup()
          resolve()
        }
        if (!editor.browserWindow) {
          closed()
          return
        }
        editor.once('window-closed', closed)
        editor.once('renderer-initialized', ready)
      })
    }
    if (this._startupWindowIds.size) this._startupActiveId = id
    editor.bringToFront()
    if (target.isDir) {
      await this.changeFolder(editor, target.path, 'explorer')
    } else {
      await this.openFile(editor, target.path, target.readOnly ? { readOnly: true } : {}, true)
    }
  }

  openFile(
    editor: EditorWindow,
    pathname: string,
    options: FileOpenOptions,
    selected: boolean
  ): Promise<string | undefined> {
    const id = editor.sessionStateId
    if (!id) return Promise.resolve(undefined)
    if (typeof options.requestId === 'number') this._previewRequests.set(id, options.requestId)
    return this._enqueueWindowOperation(id, async() => {
      await editor.sessionReady
      const obsolete = () =>
        options.preview &&
          typeof options.requestId === 'number' &&
          this._previewRequests.get(id) !== options.requestId
      if (obsolete()) return
      const location = createFileLocation(pathname)
      const current = this._owner().getWindow(id)
      if (!current) return
      const loaded = findFileTab(current, location) ? null : await this._readDocument(pathname, options)
      if (obsolete()) return
      // Checkpoint after the read so edits made during disk IO can keep the outgoing preview open.
      let snapshot = loaded ? await this._requestCheckpoint(id) : current
      const preview = options.preview && this._accessor.preferences.getAll().openFilesInPreviewMode
      let replacedDocumentIds: string[] = []
      for (let attempt = 0; ; attempt++) {
        if (obsolete()) return
        const existing = findFileTab(snapshot, location)
        if (existing) {
          this._native(id).webContents.send(
            'mt::switch-tab-by-file_path',
            existing.resource.kind === 'file' ? existing.resource.location.path : pathname,
            options
          )
          return existing.id
        }
        if (!loaded) return
        const retire = snapshot.documents.filter(
          (document) =>
            (preview &&
                this._previews.get(id) === document.id &&
                document.content.kind === 'disk') ||
              (selected &&
                document.id === snapshot.activeDocumentId &&
                isBlankMarkdownTab(document))
        )
        if (!retire.length) break
        const ended = await this._endDocuments(id, retire, false, false)
        if (ended.status === 'persisted') {
          replacedDocumentIds = retire.map((document) => document.id)
          break
        }
        if (ended.reason !== 'stale-sequence' || attempt > 0)
          throw new Error('Preview replacement was not committed')
        if (obsolete()) return
        // A background checkpoint can invalidate the close while metadata is being written.
        snapshot = await this._requestCheckpoint(id)
      }
      const result = await this._owner().addDocument(id, loaded.document, loaded.content.markdown)
      if (result.status !== 'persisted')
        this.report(new Error('Recovery storage unavailable'), id)
      if (preview) this._previews.set(id, loaded.document.id)
      if (loaded.document.resource.kind === 'file' && !loaded.document.resource.pendingCreation)
        editor.addToOpenedFiles(pathname)
      this._accessor.menu.addRecentlyUsedDocument(pathname, { buffered: loaded.document.largeFile })
      const payload: ManagedDocumentPayload = {
        document: this._owner().getDocument(loaded.document.id),
        markdown: loaded.content.markdown,
        contentRevision: 0,
        selected,
        options,
        replacedDocumentIds
      }
      this._native(id).webContents.send('mt::state::document-opened', payload)
      return loaded.document.id
    })
  }

  private async createDrawing(editor: EditorWindow, documentId: string, content: string, filename?: string): Promise<string> {
    const id = editor.sessionStateId
    if (!id || typeof content !== 'string') throw new Error(t('drawing.documentUnavailable'))
    return this._enqueueWindowOperation(id, async() => {
      const note = this._owner().getWindow(id)?.documents.find(document => document.id === documentId)
      if (!note || note.readOnly || note.resource.kind !== 'file' || note.resource.pendingCreation || isDrawingPath(note.title))
        throw new Error(t('drawing.documentUnavailable'))

      const directory = path.dirname(note.resource.location.path)
      const stem = t('drawing.untitled')
      const customName = filename === undefined ? undefined : drawingFilename(filename)
      if (filename !== undefined && !customName) throw new Error(t('drawing.invalidName'))
      for (let number = 1; ; number++) {
        const suffix = number === 1 ? '' : ` ${number}`
        const candidate = path.join(directory, customName ?? `${stem}${suffix}.excalidraw`)
        try {
          await writeFile(candidate, content, { flag: 'wx' })
          return candidate
        } catch (error) {
          if (customName || (error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        }
      }
    })
  }

  cancelPreview(windowId: string, requestId: number): void {
    if (this._previewRequests.get(windowId) === requestId) this._previewRequests.delete(windowId)
  }

  newDocument(
    windowId: string,
    title: string,
    markdown = '',
    selected = true,
    placementToken?: string
  ): Promise<DocumentSnapshot> {
    return this._enqueueWindowOperation(windowId, () =>
      this._registerDocument(windowId, title, markdown, selected, placementToken)
    )
  }

  private async _registerDocument(
    windowId: string,
    title: string,
    markdown: string,
    selected: boolean,
    placementToken?: string
  ): Promise<DocumentSnapshot> {
    const snapshot = this._owner().getWindow(windowId)
    if (!snapshot) throw new Error('Unknown window')
    const maximum = snapshot.documents.reduce(
      (maximum, document) => {
        const match = /^Untitled-(\d+)$/.exec(document.title)
        return Math.max(maximum, match ? Number(match[1]) : 0)
      },
      this._untitledNumbers.get(windowId) ?? 0
    )
    this._untitledNumbers.set(windowId, maximum + 1)
    const document = this._blankDocument(markdown, title || `Untitled-${maximum + 1}`)
    const result = await this._owner().addDocument(windowId, document, markdown)
    if (result.status !== 'persisted')
      this.report(new Error('Recovery storage unavailable'), windowId)
    this._native(windowId).webContents.send('mt::state::document-opened', {
      document,
      markdown,
      contentRevision: document.content.kind === 'recovery' ? document.content.contentRevision : 0,
      selected,
      ...(placementToken ? { options: { placementToken } } : {})
    } satisfies ManagedDocumentPayload)
    return document
  }

  async changeFolder(editor: EditorWindow, pathname: string, mode: 'add' | 'replace' | 'explorer'): Promise<void> {
    await editor.sessionReady
    const id = editor.sessionStateId
    if (!id) return
    await this._enqueueWindowOperation(id, async() => {
      await this._requestCheckpoint(id)
      if (mode === 'explorer') {
        const action = explorerFolderAction(editor.projectRoots.roots, createFileLocation(pathname).canonicalPath)
        if (action.kind === 'reveal') {
          editor.projectRoots.add(action.pathname)
          return
        }
        if (action.kind === 'overlap') {
          this._native(id).webContents.send('mt::show-notification', {
            title: t('menu.file.addFolder'), message: t('sideBar.tree.overlappingFolder'), type: 'info'
          })
          return
        }
      }
      editor.projectRoots.add(pathname, mode === 'replace')
      await this._synchronizeRoots(editor)
    })
  }

  async removeRoot(editor: EditorWindow, key: string): Promise<boolean> {
    await editor.sessionReady
    return this._enqueueWindowOperation(editor.sessionStateId!, async() => {
      if (!editor.projectRoots.roots.some((root) => root.key === key)) return false
      await this._requestCheckpoint(editor.sessionStateId!)
      editor.projectRoots.remove(key)
      await this._synchronizeRoots(editor)
      return true
    })
  }

  private async _openContainingFolder(
    editor: EditorWindow,
    documentId: string
  ): Promise<string | null> {
    await editor.sessionReady
    const id = editor.sessionStateId
    return this._enqueueWindowOperation(id, async() => {
      await this._requestCheckpoint(id)
      // Resolve the document after the checkpoint so a queued rename cannot leave a stale path.
      const document = this._owner().getWindow(id)?.documents.find(item => item.id === documentId)
      if (document?.resource.kind !== 'file') return null
      const pathname = document.resource.location.path
      const directory = createFileLocation(path.dirname(pathname))
      let root = editor.projectRoots.roots.find(item => containsPath(item.key, directory.canonicalPath))
      if (!root) {
        if (editor.projectRoots.roots.some(item => containsPath(directory.canonicalPath, item.key))) {
          throw new Error(t('sideBar.tree.overlappingFolder'))
        }
        editor.projectRoots.add(directory.path)
        await this._synchronizeRoots(editor)
        root = editor.projectRoots.roots.find(item => containsPath(item.key, directory.canonicalPath))
      } else if (root.status === 'unavailable') {
        editor.projectRoots.retry(root.key)
      }
      if (!root) return null
      // A root may have been opened through a different directory alias than the document.
      return path.join(
        root.pathname,
        path.relative(root.key, directory.canonicalPath),
        path.basename(pathname)
      )
    })
  }

  private async _synchronizeRoots(editor: EditorWindow): Promise<void> {
    const id = editor.sessionStateId!
    const workspace = createWorkspaceDescriptor(
      editor.projectRoots.roots.map((root) => root.pathname)
    )
    await this._owner().commitState((state) => ({
      ...state,
      session: {
        ...state.session,
        windows: state.session.windows.map((window) =>
          window.id === id
            ? {
              ...window,
              workspace,
              projectView: {
                roots: window.projectView.roots.filter((view) =>
                  workspace?.roots.some((root) => root.id === view.rootId)
                )
              }
            }
            : window
        )
      }
    }))
    const initialized = await this._initialization(editor)
    this._native(id).webContents.send('mt::state::context-changed', initialized)
  }

  private _requestCheckpoint(
    windowId: string,
    transactionId = createStateId(),
    closingWindow = false
  ): Promise<WindowSnapshot> {
    const result = (this._checkpointQueues.get(windowId) ?? Promise.resolve())
      .catch(() => {})
      .then(() => this._checkpointNow(windowId, transactionId, closingWindow))
    this._checkpointQueues.set(windowId, result)
    return result
  }

  private async _checkpointNow(
    windowId: string,
    transactionId: string,
    closingWindow: boolean
  ): Promise<WindowSnapshot> {
    this._geometryWriters.get(windowId)?.flush()
    if (!this.isRendererInitialized(windowId)) {
      const context = this._contexts.get(windowId)
      if (!context) throw new Error('Missing renderer context')
      const result = await this._owner().flush(windowId, context.contextToken)
      const snapshot = this._owner().getWindow(windowId)
      if (result.status !== 'persisted' || !snapshot) throw new Error('Initial checkpoint unavailable')
      return snapshot
    }
    const existing = this._waiting.get(windowId)
    if (existing) throw new Error('Another window checkpoint is pending')
    await this._owner().beginCloseCheckpoint(windowId, transactionId)
    const context = this._contexts.get(windowId)
    if (!context) throw new Error('Missing renderer context')
    return new Promise<WindowSnapshot>((resolve, reject) => {
      const timeout = setTimeout(() => {
        // A renderer can start saving between the native close request and its final checkpoint.
        if (closingWindow && [...this._saving.values()].some(save => save.windowId === windowId)) {
          timeout.refresh()
          return
        }
        this._waiting.delete(windowId)
        void this._owner().cancelCloseCheckpoint(windowId, transactionId)
        reject(closingWindow ? new WindowCloseCanceled() : new Error('The editor did not finish its recovery checkpoint'))
      }, closingWindow ? 60000 : 10000)
      this._waiting.set(windowId, { transactionId, closingWindow, resolve, reject, timeout })
      if (closingWindow && [...this._saving.values()].some(save => save.windowId === windowId))
        this._notifyClosingAfterSave(windowId)
      this._native(windowId).webContents.send('mt::state::prepare-close', {
        contextToken: context.contextToken,
        transactionId,
        closingWindow
      })
    })
  }

  async closeWindow(editor: EditorWindow): Promise<void> {
    await editor.sessionReady
    const windowId = editor.sessionStateId
    if (windowId) {
      try {
        await this._coordinator.closeWindow(windowId)
      } finally {
        if (!this._quitting) this._saveCloseNotices.delete(windowId)
      }
    }
    if (this._editors.size === 0 && process.platform !== 'darwin') app.quit()
  }

  rendererGone(editor: EditorWindow): void {
    const id = editor.sessionStateId
    if (!id) return
    void this._savePreparation.cancel(id)
    this._readyRenderers.delete(id)
    const pending = this._waiting.get(id)
    if (pending) {
      clearTimeout(pending.timeout)
      this._waiting.delete(id)
      pending.reject(new Error('The renderer stopped before completing its checkpoint'))
    }
  }

  private async _choose(snapshot: WindowSnapshot): Promise<'save' | 'discard' | 'cancel'> {
    const documents = unsavedDocuments(snapshot)
    const documentLabels = documents.map((document) =>
      document.resource.kind === 'file' ? document.resource.location.path : document.title
    )
    const { response } = await dialog.showMessageBox(this._native(snapshot.id), {
      type: 'warning',
      buttons: [
        t(
          documents.some((document) => document.readOnly) ? 'readingMode.closeSave' : 'dialog.save'
        ),
        t('dialog.dontSave'),
        t('dialog.cancel')
      ],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
      message: t('dialog.saveChanges'),
      detail: `${documentLabels.join('\n')}\n\n${t('dialog.changesWillBeLost')}`
    })
    if (response === 0) return 'save'
    if (response === 1) return 'discard'
    return 'cancel'
  }

  private async _diskBaseline(pathname: string, capture?: BaselineCapture): Promise<DiskBaseline> {
    try {
      const hash = createHash('sha256')
      let sizeBytes = 0
      for await (const bytes of createReadStream(pathname, { highWaterMark: 1024 * 1024 })) {
        hash.update(bytes)
        capture?.append(bytes)
        sizeBytes += bytes.length
      }
      const info = await stat(pathname)
      return {
        exists: true,
        rawSha256: hash.digest('hex'),
        sizeBytes,
        mtimeMs: info.mtimeMs
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { exists: false }
      throw error
    }
  }

  private _largeFileSource(document: DocumentSnapshot, baseline: DiskBaseline | null) {
    const staged = document.resource.kind === 'untitled' ? document.bufferedBase : undefined
    const source = staged?.baseline ?? baseline
    if (!document.largeFile || !source?.exists || source.fileVersion === undefined)
      throw new Error('The large document is unavailable.')
    const { encoding, isBom } = document.saveFormat.bufferedSourceEncoding ?? document.saveFormat.encoding
    if (!isBufferedMarkdownEncoding(encoding)) throw new Error('The document buffer encoding is unavailable.')
    const pathname = staged ? path.join(this._archiveDirectory(document.id), staged.snapshot + '.md') :
      document.resource.kind === 'file' ? document.resource.location.path : ''
    if (!pathname) throw new Error('The large document is unavailable.')
    const indexed = this._pagedMedia.get(document.id)
    const media = !staged && indexed && (indexed.version === source.fileVersion || indexed.version === source.diskVersion)
      ? indexed.media : undefined
    return { pathname, baseline: source, encoding, bom: isBom, media }
  }

  private _archiveDirectory(documentId: string): string {
    const key = createHash('sha256').update(documentId).digest('hex')
    return path.join(app.getPath('userData'), 'buffered-edit-history', key)
  }

  private _prepareLargeSave(windowId: string, documentId: string) {
    if (!this._pagedMedia.has(documentId)) return
    const owner = this._owner()
    const document = owner.getWindow(windowId)?.documents.find(item => item.id === documentId)
    if (!document?.largeFile || document.readOnly || document.resource.kind !== 'file' ||
      document.saveFormat.adjustLineEndingOnSave || document.saveFormat.bufferedSourceEncoding ||
      document.saveFormat.bufferedTail === 'pending' || document.saveFormat.encoding.encoding !== 'utf16le' ||
      owner.hasPendingSave(documentId)) {
      void this._savePreparation.cancel(windowId, documentId)
      return
    }
    const baseline = owner.getDocumentBaseline(documentId)
    if (!baseline?.exists || !baseline.fileVersion) return
    const source = this._largeFileSource(document, baseline)
    this._savePreparation.schedule(windowId, documentId, source, owner.getDocumentText(documentId))
  }

  private _editJournal(documentId: string, token: string): string {
    if (!isBufferedSnapshotId(token)) throw new Error('Invalid edit journal')
    return path.join(this._archiveDirectory(documentId), token + '.jsonl')
  }

  private async _clearArchive(documentId: string, ...keep: Array<string | undefined>): Promise<void> {
    this._bufferEdits.get(documentId)?.controller.abort()
    const directory = this._archiveDirectory(documentId)
    try {
      for (const name of await readdir(directory)) {
        const extension = path.extname(name)
        if ((extension === '.md' || extension === '.jsonl') && isBufferedSnapshotId(path.basename(name, extension)) &&
          !keep.some(id => id && name === id + '.md'))
          await rm(path.join(directory, name), { force: true })
      }
      await rmdir(directory)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT' && code !== 'ENOTEMPTY') log.warn('Could not clean up document edit history', error)
    }
  }

  private _cancelImageSource(documentId: string): void {
    this._imageSources.get(documentId)?.controller.abort()
    this._imageSources.delete(documentId)
  }

  private _cancelLargeSearch(documentId: string): void {
    this._largeSearches.get(documentId)?.controller.abort()
    this._largeSearches.delete(documentId)
  }

  private _cancelMarkdownRequests(documentId: string): void {
    for (const [key, request] of this._searchProjectionRequests) {
      if (request.documentId === documentId) {
        request.controller.abort()
        this._searchProjectionRequests.delete(key)
      }
    }
    this._markdownContextRequests.get(documentId)?.controller.abort()
    this._markdownContextRequests.delete(documentId)
  }

  private _discardMarkdownContext(documentId: string): void {
    this._cancelMarkdownRequests(documentId)
    this._markdownContexts.get(documentId)?.syntax.dispose()
    this._markdownContexts.delete(documentId)
  }

  private async _convertDocumentImages(windowId: string, pathname: string, format: ImageStorage, hash: string, edits?: MarkdownEdit[]) {
    try {
      const conversion = await prepareImageConversion(pathname, format, hash, edits)
      if (!conversion) return 'unchanged'
      const location = createFileLocation(conversion.target)
      const owner = this._owner()
      const windows = owner.getState().session.windows
      if (windows.some(win => win.id !== windowId && findFileTab(win, location))) return 'changed'
      const window = owner.getWindow(windowId)
      if (!window) return 'changed'
      const tab = findFileTab(window, location)
      if (!tab) {
        const opened = await this.isDocumentOpen(conversion.target)
        if (opened) return 'changed'
        await conversion.write()
        return 'saved'
      }
      const latest = await this._requestCheckpoint(windowId)
      const document = findFileTab(latest, location)
      if (document?.id !== tab.id || document.readOnly || document.content.kind !== 'disk') return 'changed'
      const result = await this.saveDocument(windowId, tab.id, false, false, true, conversion)
      return result.status === 'saved' ? 'saved' : 'changed'
    } catch (error) {
      if (error instanceof ImageSourceChanged) return 'changed'
      throw error
    }
  }

  private _notifyClosingAfterSave(windowId: string): void {
    if (this._saveCloseNotices.has(windowId)) return
    const native = this._editors.get(windowId)?.browserWindow
    if (!native || native.isDestroyed()) return
    this._saveCloseNotices.add(windowId)
    native.webContents.send('mt::show-notification', {
      type: 'info', title: t('largeFile.closingAfterSave'), message: '', showConfirm: false
    })
  }

  private async _waitForSaves(windows: string[], documents?: string[]): Promise<void> {
    for (;;) {
      const pending = [...this._saving].filter(([, save]) =>
        windows.includes(save.windowId) && (!documents || documents.includes(save.documentId)))
      if (!pending.length) return
      if (!documents) {
        for (const [, { windowId }] of pending) this._notifyClosingAfterSave(windowId)
      }
      const results = await Promise.all(pending.map(([save]) => save))
      if (results.some(result => result.status !== 'saved')) throw new WindowCloseCanceled()
    }
  }

  async saveDocument(
    windowId: string,
    documentId: string,
    saveAs = false,
    allowReadOnly = false,
    preserveDiskChanges = false,
    conversion?: ImageConversion | { encodingId: string },
    source: SaveSource = 'manual',
    syncId?: string
  ): Promise<ManagedSaveResult> {
    const operation = this._saveDocument(windowId, documentId, saveAs, allowReadOnly, preserveDiskChanges, conversion, source, syncId)
    this._saving.set(operation, { windowId, documentId })
    try {
      if (this._waiting.get(windowId)?.closingWindow) this._notifyClosingAfterSave(windowId)
      const result = await operation
      if (result.status === 'saved' && result.document.resource.kind === 'file') {
        this.folderSync?.saved(result.document.resource.location.path)
      }
      return result
    } finally {
      this._saving.delete(operation)
    }
  }

  private async _saveDocument(
    windowId: string, documentId: string, saveAs: boolean, allowReadOnly: boolean,
    preserveDiskChanges: boolean, request: ImageConversion | { encodingId: string } | undefined, saveSource: SaveSource, syncId?: string
  ): Promise<ManagedSaveResult> {
    const document = this._owner()
      .getWindow(windowId)
      ?.documents.find((document) => document.id === documentId)
    if (!document || (document.resource.kind === 'file' && (isPdfPath(document.resource.location.path) || isImageViewerPath(document.resource.location.path))) ||
      (document.readOnly && !allowReadOnly)) return { status: 'failed' }
    const conversion = request && 'write' in request ? request : undefined
    const target = request && 'encodingId' in request ? encodingTarget(request.encodingId, !!document.largeFile) : undefined
    if (request && !conversion && !target) return { status: 'failed' }
    let previousPath = ''
    let conflictPath = ''
    let savedMarkdown = ''
    let projectedRevision: number | undefined
    let savedFormat = document.saveFormat
    let bufferProjection: BufferedSaveProjection | undefined
    const sender = this._native(windowId).webContents
    if (allowReadOnly && document.readOnly)
      await documentWrites.setReadOnly(sender.id, documentId, false)
    try {
      if (document.largeFile) {
        this._wordCounts.cancel(job => job.id === documentId)
        sender.send('mt::large-file::saving', documentId, true)
        if (allowReadOnly) await this._requestCheckpoint(windowId)
      }
      const result = await this._owner().saveDocument(windowId, documentId, async(capture) => {
        const epoch = documentWrites.capture(sender.id, documentId)
        if (epoch === null) throw new Error('Document is read-only')
        const native = this._native(windowId)
        const resource = capture.snapshot.resource
        const drawing = isDrawingPath(capture.snapshot.title)
        if (target && (drawing || saveAs || resource.kind !== 'file' || resource.pendingCreation)) return null
        // A preceding queued Save As may have rebound the resource since the request arrived.
        previousPath = resource.kind === 'file' ? resource.location.path : ''
        let destination = resource.kind === 'file' ? resource.location.path : ''
        let output: BaselineCapture | undefined
        let confirmOnly = false
        const record = !drawing && this._accessor.preferences.getItem<boolean>('documentHistoryEnabled')
        let previous: BaselineCapture | undefined
        let verifyImageTarget: (() => Promise<void>) | undefined
        let previousSha256: string | undefined
        if (conversion && (!destination || capture.snapshot.content.kind !== 'disk' ||
            createFileLocation(destination).key !== createFileLocation(conversion.target).key)) return null
        if (saveAs || !destination) {
          const sync = this.folderSync
          const target = syncId ? sync?.summary().folders.find(item => item.enabled && item.id === syncId) : undefined
          if (syncId && !target) return null
          const filename = destination ? path.basename(destination) : drawing ? capture.snapshot.title : `${capture.snapshot.title}.md`
          const folder = target?.root ?? sync?.defaultDirectory() ?? app.getPath('documents')
          const choice = await dialog.showSaveDialog(native, {
            defaultPath: destination && !target ? destination : path.join(folder, filename),
            filters: drawing ? [{ name: 'Excalidraw', extensions: ['excalidraw'] }] : [
              { name: 'All files', extensions: ['*'] },
              { name: 'Markdown', extensions: ['md'] }
            ]
          })
          if (choice.canceled || !choice.filePath) return null
          destination = choice.filePath
          if (target) {
            if (sync !== this.folderSync) return null
            const location = createFileLocation(destination)
            const rel = path.relative(target.root, location.canonicalPath).split(path.sep).join('/')
            if (!isChild(target.root, location.canonicalPath) || !sync?.acceptsDestination(target, rel) ||
                (resource.kind === 'file' && sameFileLocation(resource.location, location))) {
              await dialog.showMessageBox(native, { type: 'warning', message: t('folderSync.chooseInside') })
              return null
            }
          }
          if (isPdfPath(destination) || isImageViewerPath(destination)) throw new Error(t('readingMode.exportSource'))
          if (drawing && !isDrawingPath(destination)) throw new Error(t('drawing.invalidFile'))
        } else if (!capture.snapshot.largeFile) {
          const images = !conversion && /data:image\//i.test(capture.markdown)
          const before = images || target ? await imageFileVersion(destination) : undefined
          if (record && capture.baseline?.exists && resource.kind === 'file' && this._versions.needsOriginal(resource.location.canonicalPath)) previous = new BaselineCapture()
          const current = await this._diskBaseline(destination, previous)
          if (images || target) {
            const after = await imageFileVersion(destination)
            if (before && after && before !== after) throw new ImageSourceChanged('Document changed during save')
            if (current.exists) previousSha256 = current.rawSha256
            verifyImageTarget = async() => {
              const version = await imageFileVersion(destination)
              if (before && before === after && before === version) return
              const latest = await this._diskBaseline(destination)
              if (latest.exists !== current.exists || (latest.exists && current.exists && latest.rawSha256 !== current.rawSha256))
                throw new ImageSourceChanged('Document changed during save')
            }
          }
          const baseline = capture.baseline
          const changed = baseline?.exists
            ? current.exists
              ? current.rawSha256 !== baseline.rawSha256 ||
                (resource.kind === 'file' && !sameFileLocation(createFileLocation(destination), resource.location))
              : preserveDiskChanges
            : current.exists
          if (changed) {
            if (preserveDiskChanges) {
              conflictPath = destination
              return null
            }
            const choice = await dialog.showMessageBox(native, {
              type: 'warning',
              buttons: [t('dialog.replace'), t('dialog.cancel')],
              defaultId: 1,
              cancelId: 1,
              message: t('dialog.fileExists', { filename: destination })
            })
            if (choice.response !== 0) return null
          }
        }
        let bufferBaseline: DiskBaseline | undefined
        let projectedMarkdown: string | undefined
        const imageAction = this._accessor.preferences.getItem<UserPreferences['imageInsertAction']>('imageInsertAction')
        const preferredImageStorage = imageInsertStorage[imageAction]
        // Decode pages with the captured source format until the replacement has committed.
        savedFormat = target ? { ...capture.snapshot.saveFormat, encoding: target } : capture.snapshot.saveFormat
        const applyProjection = (loaded: Awaited<ReturnType<typeof loadMarkdownFile>>) => {
          projectedMarkdown = loaded.markdown
          bufferBaseline = loaded.rawBaseline
          projectedRevision = capture.contentRevision
          savedFormat = {
            ...savedFormat,
            encoding: { encoding: loaded.encoding.encoding, isBom: !!loaded.encoding.isBom },
            lineEnding: loaded.lineEnding,
            adjustLineEndingOnSave: loaded.adjustLineEndingOnSave,
            trimTrailingNewline: loaded.trimTrailingNewline as SaveFormatState['trimTrailingNewline']
          }
        }
        const reloadProjection = async() => {
          if (capture.snapshot.largeFile) {
            const file = await probeLargeMarkdown(destination, true)
            if (file && file.baseline.sizeBytes > maxProjectedUnits) {
              const { media } = await this._openMedia(destination, file, true)
              this._setPagedMedia(documentId, file.baseline.fileVersion, media)
              bufferBaseline = file.baseline
              savedFormat = { ...savedFormat, encoding: { encoding: file.encoding, isBom: file.bom } }
              projectedRevision = undefined
              return
            }
          }
          applyProjection(await loadMarkdownFile(destination, capture.snapshot.saveFormat.lineEnding, true, 2, false, true))
        }
        const written = await documentWrites.write(sender.id, documentId, epoch, async() => {
          if (request || saveAs) await this._savePreparation.cancel(windowId, documentId)
          if (conversion) {
            if (savedFormat.bufferedSourceEncoding || savedFormat.bufferedTail === 'pending')
              throw new Error('Save the document format before converting media.')
            await conversion.write()
            savedFormat = { ...savedFormat, encoding: conversion.encoding }
            projectedRevision = capture.contentRevision
            if (conversion.hasEdits || capture.snapshot.largeFile || capture.markdown.includes(';am-compact=') ||
              capture.markdown.includes(';am-store=') || conversion.encoding.encoding === 'utf16le')
              await reloadProjection()
          } else if (capture.snapshot.largeFile) {
            const source = this._largeFileSource(capture.snapshot, capture.baseline)
            const requestedLineEnding = capture.snapshot.saveFormat.adjustLineEndingOnSave
              ? capture.snapshot.saveFormat.lineEnding : undefined
            const policy = savedFormat.trimTrailingNewline
            const tail = policy === 0 || policy === 1 ? policy : undefined
            const changeFormat = !!target || !!savedFormat.bufferedSourceEncoding || savedFormat.bufferedTail === 'pending'
            if (capture.markdown || destination !== previousPath || requestedLineEnding || changeFormat) {
              const snapshot = bufferedDraftSnapshot(capture.markdown)
              const input = await projectedNote(await readArchivedBuffer(source, this._archiveDirectory(documentId), snapshot))
              if (!changeFormat && input.media && !saveAs && !snapshot && !requestedLineEnding && input.pathname === destination) {
                const plan = await prepareCompactTextSave(input, capture.markdown)
                if (plan) {
                  const prepared = await this._savePreparation.take(documentId, plan)
                  const { baseline, media, projection } = await writeCompactText(plan, prepared)
                  this._setPagedMedia(documentId, baseline.fileVersion, media)
                  const entry = this._markdownContexts.get(documentId)
                  if (entry?.syntax.matches(input)) {
                    this._cancelMarkdownRequests(documentId)
                    const syntax = entry.syntax.afterSave({ ...input, baseline, media }, projection.firstReflowedPage)
                    this._markdownContexts.set(documentId, { owner: entry.owner, syntax })
                  }
                  bufferBaseline = baseline
                  bufferProjection = projection
                  return true
                }
              }
              await this._savePreparation.cancel(windowId, documentId)
              const verifyTarget = snapshot ? async() => {
                const matches = await matchesLargeFileBaseline(source.pathname, source.baseline)
                if (!matches)
                  throw new Error('The file changed on disk. The edited copy was not written.')
              } : undefined
              // A page edit can omit the unchanged data URL prefix when replacing an embedded image.
              const codeFile = isCodePath(previousPath || destination)
              const archivedMedia = !codeFile && snapshot ? await archiveMayContainMedia(input, capture.markdown) : false
              const mediaWrite = !codeFile && (input.media || archivedMedia || /data:image\/|~ami-/i.test(capture.markdown))
              const expandVideos = !codeFile && (archivedMedia || capture.markdown.includes('~amv-'))
              if (changeFormat && (mediaWrite || expandVideos || source.media)) {
                if (target) throw new DocumentFileError(t('titleBar.documentStatistics.mediaConflict'))
                throw new Error('Cannot change encoding or trailing newlines while saving projected media. Restore the original format and try again.')
              }
              if (mediaWrite) {
                const pages = async function* () {
                  yield* streamBufferedMarkdown(input, capture.markdown)
                  if (input.trailer) yield input.trailer
                }
                const sourceText = requestedLineEnding ? () => normalizeStream(pages(), requestedLineEnding) : pages
                const plan = () => planImageSave(previousPath || destination, preferredImageStorage)
                const editorPages: string[] | undefined = input.baseline.sizeBytes > maxProjectedUnits ? undefined : []
                let prepared: { media?: PagedMedia } | undefined
                let pagedBaseline: typeof input.baseline | undefined
                const encoded = await writeEmbeddedImages(destination, sourceText, plan, {
                  editorPages, videos: true,
                  onSaved: (baseline, paged) => {
                    bufferBaseline = baseline
                    pagedBaseline = paged
                  },
                  verify: async temporary => {
                    // A cache failure must leave the original and its page offsets usable.
                    // Windows may retry the rename, but only the conflict check needs repeating.
                    if (!editorPages?.length && !prepared) {
                      const next = await probeLargeMarkdown(temporary, true, true, destination)
                      if (!next) throw new Error('Cannot read the saved image document')
                      prepared = await this._openMedia(temporary, next, true)
                    }
                    const matches = await matchesLargeFileBaseline(source.pathname, source.baseline)
                    if (!matches) throw new ImageSourceChanged('Document changed during save')
                  }
                })
                if (encoded) {
                  if (!editorPages?.length) {
                    const baseline = pagedBaseline ?? await largeFileBaseline(destination)
                    this._setPagedMedia(documentId, baseline.fileVersion, prepared?.media)
                    bufferBaseline = baseline
                    savedFormat = { ...savedFormat, encoding: encoded }
                    return true
                  }
                  const rawBaseline = bufferBaseline ?? await this._diskBaseline(destination)
                  const loaded = asMarkdownDocument(destination, {
                    markdown: editorPages.join(''), encoding: encoded, rawBaseline
                  }, savedFormat.lineEnding, 2, false)
                  applyProjection(loaded)
                  let end = 0
                  const memoryPageEnds = editorPages.map(page => {
                    end += page.replace(/\r\n/g, '\n').length
                    return end
                  })
                  if (end === loaded.markdown.length) {
                    bufferProjection = {
                      previousVersion: source.baseline.fileVersion, savedDraft: capture.markdown, pageShifts: [], memoryPageEnds
                    }
                  }
                  return true
                }
              }
              if (record && !input.media && !archivedMedia && !source.media) {
                output = new BaselineCapture()
                if (!saveAs && resource.kind === 'file' && this._versions.needsOriginal(resource.location.canonicalPath)) {
                  const bytes = await captureOriginalBytes(source, versionByteLimit).catch(() => undefined)
                  previous = BaselineCapture.fromRead(bytes)
                }
              }
              const { encoding, isBom } = savedFormat.encoding
              if (!isBufferedMarkdownEncoding(encoding))
                throw new Error('Unsupported encoding for a paged document: ' + encoding)
              const maintainTail = tail !== undefined && !mediaWrite && !expandVideos && !source.media
              const saved = await writeLargeFile(input, destination, capture.markdown, requestedLineEnding, verifyTarget,
                expandVideos, output?.append.bind(output),
                changeFormat || maintainTail
                  ? { encoding, bom: isBom, tail, ending: savedFormat.lineEnding, onlyEditedTail: !changeFormat }
                  : undefined)
              if (changeFormat) {
                savedFormat = { ...savedFormat }
                delete savedFormat.bufferedSourceEncoding
                if (tail !== undefined) savedFormat.bufferedTail = 'applied'
              }
              bufferProjection = saved.projection
              bufferBaseline = saved.baseline
              if (saved.expandedVideos) {
                output = undefined
                try {
                  await reloadProjection()
                } catch (error) {
                  if (!(error instanceof VideoDocumentTextLimit || error instanceof DocumentFileError)) throw error
                }
              }
            } else {
              const matches = await matchesLargeFileBaseline(source.pathname, source.baseline)
              if (!matches)
                throw new Error('The file changed on disk. Reopen it before continuing.')
              confirmOnly = true
              if (record && !source.media && saveSource === 'manual' && resource.kind === 'file' &&
                this._versions.canConfirm(resource.location.canonicalPath)) {
                const bytes = await captureOriginalBytes(source, versionByteLimit).catch(() => undefined)
                output = BaselineCapture.fromRead(bytes)
              }
              bufferBaseline = source.baseline
            }
          } else {
            const encoding = await writeMarkdownFile(destination, capture.markdown, {
              ...savedFormat, requireEncoding: !!target, previousPath, preferredImageStorage, verifyTarget: verifyImageTarget,
              previousSha256, onImageSaved: baseline => { bufferBaseline = baseline }
            })
            if (target || encoding.encoding !== savedFormat.encoding.encoding || !!encoding.isBom !== savedFormat.encoding.isBom) {
              savedFormat = { ...savedFormat, encoding: { encoding: encoding.encoding, isBom: !!encoding.isBom } }
              projectedRevision = capture.contentRevision
            }
          }
          return true
        })
        if (!written) throw new Error('Document became read-only before the save completed')
        savedMarkdown = projectedMarkdown ?? (capture.snapshot.largeFile ? '' : capture.markdown)
        const disk = bufferBaseline ?? await this._diskBaseline(destination)
        const baseline = encodedBaseline(disk, confirmOnly ? undefined : savedFormat.encoding)
        const location = createFileLocation(destination)
        if (record && !isDrawingPath(destination) && this._accessor.preferences.getItem<boolean>('documentHistoryEnabled')) {
          if (!capture.snapshot.largeFile) {
            this._versions.record(location.canonicalPath, savedMarkdown, saveSource, previous, capture.baseline)
          } else if (output) {
            this._versions.record(location.canonicalPath, output, saveSource, previous, capture.baseline, baseline, confirmOnly)
          } else if (!confirmOnly) {
            this._versions.skip(location.canonicalPath, 'media')
          }
        }
        const snapshot: DocumentSnapshot = {
          ...capture.snapshot,
          saveFormat: savedFormat,
          largeFile: projectedMarkdown === undefined ? capture.snapshot.largeFile : undefined,
          bufferedBase: undefined,
          title: path.basename(destination),
          resource: {
            kind: 'file',
            location,
            pendingCreation: false
          },
          content: { kind: 'disk', baseline }
        }
        return { snapshot, markdown: savedMarkdown, reprojected: projectedMarkdown !== undefined }
      })
      if (result.status === 'cancelled') {
        if (!conflictPath) return { status: 'canceled' }
        const preferences = this._accessor.preferences
        const { autoGuessEncoding, trimTrailingNewline, autoNormalizeLineEndings } = preferences.getAll()
        const data = await loadMarkdownFile(conflictPath, preferences.getPreferredEol(), autoGuessEncoding,
          trimTrailingNewline, autoNormalizeLineEndings, true).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error
        })
        if (!data) return { status: 'disk-changed' }
        await this.observeFile(windowId, { type: 'change', change: { pathname: conflictPath, data } })
        const change = { pathname: conflictPath, data: { ...data, encoding: { ...data.encoding, isBom: !!data.encoding.isBom } } }
        return { status: 'disk-changed', change }
      }
      if (result.status !== 'persisted') {
        this.report(new Error('Recovery metadata unavailable after save'), windowId)
        if (result.reason !== 'storage-unavailable') return { status: 'failed' }
      }
      const saved = this._owner().getDocument(documentId)
      this._statuses.set(
        windowId,
        (this._statuses.get(windowId) ?? []).filter((status) => status.documentId !== documentId)
      )
      if (saved.resource.kind === 'file') {
        const editor = this._editors.get(windowId)
        if (previousPath && previousPath !== saved.resource.location.path)
          editor?.changeOpenedFilePath(saved.resource.location.path, previousPath)
        else editor?.addToOpenedFiles(saved.resource.location.path)
        this._accessor.menu.addRecentlyUsedDocument(saved.resource.location.path, { buffered: saved.largeFile })
      }
      const response: Extract<ManagedSaveResult, { status: 'saved' }> = {
        status: 'saved',
        document: saved,
        savedMarkdown,
        projectedRevision,
        savedFormat,
        bufferProjection,
        metadataRevision: this._owner().getState().revision
      }
      if (!sender.isDestroyed()) sender.send('mt::state::document-saved', response)
      return response
    } catch (error) {
      if (target) {
        if (error instanceof EncodingLossError) {
          const message = t('titleBar.documentStatistics.encodingLoss', {
            encoding: encodingLabel(target), examples: error.examples
          })
          return { status: 'failed', message }
        }
        if (error instanceof DocumentFileError) return { status: 'failed', message: error.message }
        log.error('Encoding conversion failed', error)
        return { status: 'failed' }
      }
      if (!sender.isDestroyed()) sender.send(
        'mt::tab-save-failure',
        documentId,
        error instanceof Error ? error.message : String(error)
      )
      this.report(error, windowId)
      return { status: 'failed' }
    } finally {
      if (document.largeFile && !sender.isDestroyed()) sender.send('mt::large-file::saving', documentId, false)
      if (allowReadOnly && document.readOnly) {
        const current = this._owner()
          .getWindow(windowId)
          ?.documents.find((document) => document.id === documentId)
        if (current?.readOnly) await documentWrites.setReadOnly(sender.id, documentId, true)
      }
    }
  }

  fileAccessPaths(windowId: string) {
    const snapshot = this._owner().getWindow(windowId)
    return {
      projects: snapshot?.workspace?.roots.map(root => root.location.path) ?? [],
      documents: snapshot?.documents.flatMap(({ resource }) => resource.kind === 'file' ? [resource.location.path] : []) ?? []
    }
  }

  async guardSyncFile(pathname: string): Promise<void> {
    const location = createFileLocation(pathname)
    for (const window of this._owner().getState().session.windows) {
      const tab = findFileTab(window, location)
      if (!tab) continue
      const snapshot = await this._requestCheckpoint(window.id)
      const current = findFileTab(snapshot, location)
      if (current && (current.content.kind !== 'disk' || this._owner().hasPendingSave(current.id) ||
          [...this._saving.values()].some(save => save.documentId === current.id))) syncFailure('open')
    }
  }

  async isDocumentOpen(pathname: string): Promise<boolean> {
    return isDocumentOpen(this._owner().getState().session.windows, pathname)
  }

  moveSidebarItem(windowId: string, request: SidebarMoveRequest): Promise<SidebarMoveResult> {
    return this._enqueueWindowOperation(windowId, async() => {
      const root = this._editors.get(windowId)?.projectRoots.roots.find(root => root.key === request.rootKey)
      if (!root || root.status !== 'ready') return { status: 'failed', message: t('sideBar.move.invalidTarget') }
      return confirmAndMoveSidebarItem(this._native(windowId), request, {
        root: root.pathname,
        checkAvailable: (source, destination) => {
          if (root.status !== 'ready' || !this._editors.get(windowId)?.projectRoots.roots.includes(root)) {
            throw new Error(t('sideBar.move.invalidTarget'))
          }
          for (const win of this._owner().getState().session.windows) {
            for (const document of win.documents) {
              if (document.resource.kind !== 'file') continue
              const pathname = document.resource.location.canonicalPath
              if (win.id !== windowId && containsPath(source, pathname)) {
                throw new Error(t('sideBar.move.openElsewhere'))
              }
              if (containsPath(destination, pathname)) throw new Error(t('sideBar.move.destinationOpen'))
            }
          }
        },
        move: (_source, destination, write) => this._moveResourceNow(windowId, {
          source: createFileLocation(request.source),
          destination: createFileLocation(destination)
        }, write)
      })
    })
  }

  moveResource(
    windowId: string,
    source: string,
    target: string,
    move: () => Promise<void>
  ): Promise<void> {
    return this._enqueueWindowOperation(windowId, () =>
      this._moveResourceNow(windowId, {
        source: createFileLocation(source), destination: createFileLocation(target)
      }, move)
    )
  }

  private async _moveResourceNow(
    windowId: string,
    relocation: ResourceMove,
    move: () => Promise<void>
  ): Promise<void> {
    for (const win of this._owner().getState().session.windows) {
      for (const document of win.documents) {
        if (document.resource.kind !== 'file') continue
        const pathname = document.resource.location.canonicalPath
        if (containsPath(relocation.source.canonicalPath, pathname)) {
          if (win.id !== windowId) throw new Error(t('sideBar.move.openElsewhere'))
        } else if (containsPath(relocation.destination.canonicalPath, pathname)) {
          throw new Error(t('sideBar.move.destinationOpen'))
        }
      }
    }
    const affected =
      this._owner()
        .getWindow(windowId)
        ?.documents.flatMap((document) => {
          if (document.resource.kind !== 'file') return []
          const destination = relocateResourcePath(document.resource.location.canonicalPath, relocation)
          if (destination && isPdfPath(destination) !== isPdfPath(document.resource.location.path))
            throw new Error(t('pdfReader.extension'))
          if (destination && isImageViewerPath(destination) !== isImageViewerPath(document.resource.location.path))
            throw new Error(t('imageViewer.extension'))
          return destination === null ? [] : [{ document, destination }]
        }) ?? []
    const migrate = () => this._versions.move(relocation).catch(error => log.warn('Document history move failed', error))
    if (!affected.length) {
      await move()
      void migrate()
      this._accessor.menu.relocateRecentlyUsedDocuments(relocation)
      return
    }
    await this._requestCheckpoint(windowId)
    if (affected.some(({ document }) => this._owner().hasPendingSave(document.id)))
      throw new Error('Cannot move a document while saving')
    const senderId = this._native(windowId).webContents.id
    await documentWrites.withBlockedWrites(
      senderId,
      affected.map(({ document }) => document.id),
      async() => {
        if (affected.some(({ document }) => this._owner().hasPendingSave(document.id)))
          throw new Error('Cannot move a document while saving')
        await this._savePreparation.cancel(windowId)
        const oldPaths = affected.flatMap(({ document }) => document.resource.kind === 'file'
          ? [document.resource.location.path, document.resource.location.canonicalPath]
          : [])
        await this._accessor.windowManager.withIgnoredFileDeletions(this._native(windowId), oldPaths, async() => {
          const movableBuffers = new Map<string, { moveKey: string; hasSavedContent: boolean }>()
          for (const { document } of affected) {
            if (!document.largeFile || document.resource.kind !== 'file') continue
            const baseline = this._owner().getDocumentBaseline(document.id)
            if (!baseline?.exists || !baseline.fileVersion) continue
            const hasSavedContent = !!baseline.savedContent
            const identity = await bufferedFileIdentity(document.resource.location.path, hasSavedContent).catch(() => null)
            if (!identity) continue
            if (identity.diskVersion !== (baseline.diskVersion ?? baseline.fileVersion)) {
              if (!hasSavedContent) continue
              const matches = await matchesLargeFileBaseline(document.resource.location.path, baseline).catch(() => false)
              if (!matches) continue
            }
            movableBuffers.set(document.id, { moveKey: identity.moveKey, hasSavedContent })
          }
          await move()
          void migrate()
          await this._owner().settlePendingSaves(affected.map(({ document }) => document.id))
          for (const { document, destination } of affected) {
            const previous = document.resource.kind === 'file' ? document.resource.location.path : ''
            const before = movableBuffers.get(document.id)
            const identity = before ? await bufferedFileIdentity(destination, before.hasSavedContent).catch(() => null) : null
            const diskVersion = identity && identity.moveKey === before?.moveKey ? identity.diskVersion : undefined
            this._discardMarkdownContext(document.id)
            const result = await this._owner().relocateDocument(
              windowId,
              document.id,
              createFileLocation(destination),
              path.basename(destination),
              diskVersion
            )
            this._pdf.revoke(document.id)
            this._image.revoke(document.id)
            this._editors.get(windowId)?.changeOpenedFilePath(destination, previous)
            this._native(windowId).webContents.send(
              'mt::state::document-relocated',
              this._owner().getDocument(document.id),
              this._owner().getState().revision
            )
            if (result.status !== 'persisted')
              this.report(new Error('Recovery metadata unavailable after move'), windowId)
          }
        })
      }
    )
    this._accessor.menu.relocateRecentlyUsedDocuments(relocation)
  }

  async renameDocument(windowId: string, documentId: string, destination: string): Promise<void> {
    await this._requestCheckpoint(windowId)
    const document = this._owner()
      .getWindow(windowId)
      ?.documents.find((document) => document.id === documentId)
    if (
      !document ||
      document.resource.kind !== 'file' ||
      document.resource.pendingCreation ||
      typeof destination !== 'string'
    )
      return
    const source = document.resource.location.path
    const target = path.resolve(destination)
    if (source === target) return
    if (isPdfPath(target) !== isPdfPath(source)) throw new Error(t('pdfReader.extension'))
    if (isImageViewerPath(target) !== isImageViewerPath(source)) throw new Error(t('imageViewer.extension'))
    const existing = await this._diskBaseline(target)
    if (existing.exists) {
      const choice = await dialog.showMessageBox(this._native(windowId), {
        type: 'warning',
        buttons: [t('dialog.replace'), t('dialog.cancel')],
        defaultId: 1,
        cancelId: 1,
        message: t('dialog.fileExists', { filename: target })
      })
      if (choice.response !== 0) return
    }
    await this.moveResource(windowId, source, target, () => rename(source, target))
    const moved = this._owner().getDocument(documentId)
    if (moved.resource.kind === 'file')
      this._accessor.menu.addRecentlyUsedDocument(moved.resource.location.path, { buffered: moved.largeFile })
  }

  async moveDocument(windowId: string, documentId: string): Promise<void> {
    const document = this._owner()
      .getWindow(windowId)
      ?.documents.find((document) => document.id === documentId)
    if (!document || document.resource.kind !== 'file') return
    const result = await dialog.showSaveDialog(this._native(windowId), {
      buttonLabel: 'Move to',
      defaultPath: document.resource.location.path
    })
    if (!result.canceled && result.filePath)
      await this.renameDocument(windowId, documentId, result.filePath)
  }

  private async _endDocuments(
    windowId: string,
    documents: DocumentSnapshot[],
    discard: boolean,
    notify = true
  ): Promise<PersistResult> {
    const result = await this._owner().endDocuments(windowId, documents, discard)
    if (result.status !== 'persisted') return result
    const ids = new Set(documents.map((document) => document.id))
    this._statuses.set(
      windowId,
      (this._statuses.get(windowId) ?? []).filter((status) => !ids.has(status.documentId))
    )
    for (const document of documents) {
      this._pdf.revoke(document.id)
      this._image.revoke(document.id)
      this._cancelImageSource(document.id)
      await this._savePreparation.cancel(windowId, document.id)
      this._pagedMedia.delete(document.id)
      if (document.largeFile) {
        this._wordCounts.cancel(job => job.id === document.id)
        this._cancelLargeSearch(document.id)
        this._discardMarkdownContext(document.id)
        void this._clearArchive(document.id)
      }
      if (document.resource.kind === 'file')
        this._editors.get(windowId)?.removeFromOpenedFiles(document.resource.location.path)
    }
    if (notify) this._native(windowId).webContents.send('mt::state::documents-ended', [...ids])
    return result
  }

  private readonly _cardWrites = new Map<string, Promise<void>>()

  async writeCards(pathname: string, version: string, write: () => Promise<void>): Promise<void> {
    const owner = this._owner()
    const targets = [...this._editors.keys()].flatMap(windowId => {
      const document = this._watchedDocument(windowId, pathname)
      return document ? [{ windowId, document, sender: this._native(windowId).webContents }] : []
    })
    const commit = async(index: number): Promise<void> => {
      if (index < targets.length) {
        const { windowId, document, sender } = targets[index]
        return documentWrites.withBlockedWrites(sender.id, [document.id], async() => {
          sender.send('mt::large-file::saving', document.id, true)
          const snapshot = await this._requestCheckpoint(windowId)
          const file = snapshot.documents.find(f => f.id === document.id)
          if (!file || file.readOnly || file.content.kind !== 'disk' || owner.hasPendingSave(file.id)) throw new Error('conflict')
          const baseline = owner.getDocumentBaseline(file.id)
          if (!baseline?.exists) throw new Error('conflict')
          const matches = baseline.fileVersion !== undefined
            ? await matchesLargeFileBaseline(pathname, baseline) : baseline.rawSha256 === version
          if (!matches) throw new Error('conflict')
          await commit(index + 1)
        })
      }
      await write()
      for (const { windowId, document, sender } of targets) {
        if (sender.isDestroyed()) continue
        const before = owner.getDocument(document.id)
        const loaded = await this._readDocument(pathname, { readOnly: before.readOnly }, document.id, !!before.largeFile)
        const after = { ...loaded.document, view: before.view }
        const observed = await owner.observeDisk(windowId, document.id, after, loaded.content.markdown)
        if (observed.status !== 'persisted') throw new Error('conflict')
        this._discardMarkdownContext(document.id)
        this._recordBufferStatus(windowId, document.id, 'current')
        sender.send('mt::study::updated', owner.getDocument(document.id),
          splitFlashcardsTrailer(loaded.content.markdown).trailer)
      }
    }
    const operation = commit(0)
    this._cardWrites.set(pathname, operation)
    try {
      await operation
    } finally {
      this._cardWrites.delete(pathname)
      for (const { document, sender } of targets) {
        if (!sender.isDestroyed()) sender.send('mt::large-file::saving', document.id, false)
      }
    }
  }

  private _watchedDocument(windowId: string, pathname: string): DocumentSnapshot | undefined {
    return this._owner().getWindow(windowId)?.documents.find(document =>
      document.resource.kind === 'file' &&
      (path.relative(document.resource.location.path, pathname) === '' ||
        path.relative(document.resource.location.canonicalPath, pathname) === ''))
  }

  async observeWatchedFile(windowId: string, event: FileWatchChange, isCurrent?: () => boolean): Promise<void> {
    const writing = this._cardWrites.get(event.change.pathname)
    if (writing) await writing.catch(() => {})
    if (isPdfPath(event.change.pathname)) {
      const document = this._watchedDocument(windowId, event.change.pathname)
      if (document && (!isCurrent || isCurrent())) {
        this._pdf.revoke(document.id)
        this._native(windowId).webContents.send('mt::pdf::changed', document.id)
      }
      return
    }
    if (isImageViewerPath(event.change.pathname)) {
      const document = this._watchedDocument(windowId, event.change.pathname)
      if (document && (!isCurrent || isCurrent())) {
        this._image.revoke(document.id)
        this._native(windowId).webContents.send('mt::image::changed', document.id)
      }
      return
    }
    if (event.type === 'unlink' || !isCurrent) {
      await this.observeFile(windowId, event)
      return
    }

    const { pathname } = event.change
    const owner = this._owner()
    const document = this._watchedDocument(windowId, pathname)
    if (!document) return

    const preferences = this._accessor.preferences
    const { autoGuessEncoding, trimTrailingNewline, autoNormalizeLineEndings } = preferences.getAll()
    // The write can be visible while the saved revision is still being committed.
    // Read the current file when the save settles, so external changes still reach the tab.
    while (isCurrent()) {
      await owner.settlePendingSaves([document.id])
      if (!isCurrent() || this._watchedDocument(windowId, pathname)?.id !== document.id) return
      const baseline = owner.getDocumentBaseline(document.id)
      const change: FileWatchChange['change'] = { pathname }
      const wasMissing = this._statuses.get(windowId)?.some(status => status.documentId === document.id && status.diskMissing)
      try {
        if (!wasMissing && baseline?.exists) {
          if (document.largeFile && baseline.fileVersion && baseline.savedContent) {
            const identity = await bufferedFileIdentity(pathname, true)
            if (identity.diskVersion === (baseline.diskVersion ?? baseline.fileVersion)) return
          } else if (baseline.rawSha256) {
            const ownWrite = await matchesImageWrite(pathname, baseline.rawSha256)
            if (ownWrite) return
          }
        }
        if (document.largeFile)
          change.buffer = await probeLargeMarkdown(pathname, false, autoGuessEncoding) ?? undefined
        else
          change.data = await loadMarkdownFile(pathname, preferences.getPreferredEol(), autoGuessEncoding,
            trimTrailingNewline, autoNormalizeLineEndings, true)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
        throw error
      }
      if (!isCurrent() || this._watchedDocument(windowId, pathname)?.id !== document.id) return
      if (owner.hasPendingSave(document.id) ||
        JSON.stringify(baseline) !== JSON.stringify(owner.getDocumentBaseline(document.id))) continue

      const raw = change.data?.rawBaseline
      if (!wasMissing && baseline?.exists && raw?.exists && raw.rawSha256 && raw.rawSha256 === baseline.rawSha256) return
      const observed = { type: event.type, change }
      await this.observeFile(windowId, observed, isCurrent)
      if (!document.largeFile && isCurrent()) this._native(windowId).webContents.send('mt::update-file', observed)
      return
    }
  }

  private _recordBufferStatus(windowId: string, documentId: string, state: 'missing' | 'conflict' | 'current'): void {
    const statuses = this._statuses.get(windowId)?.filter(status => status.documentId !== documentId) ?? []
    if (state !== 'current') statuses.push({ documentId, diskMissing: state === 'missing', diskConflict: state === 'conflict' })
    this._statuses.set(windowId, statuses)
  }

  async observeFile(
    windowId: string,
    payload: FileWatchChange,
    isCurrent = () => true
  ): Promise<void> {
    const document = this._watchedDocument(windowId, payload.change.pathname)
    if (!document) return
    if (document.largeFile && payload.type !== 'unlink') {
      const buffer = payload.change.buffer
      const before = this._owner().getDocumentBaseline(document.id)
      if (this._owner().hasPendingSave(document.id)) return
      if (buffer && before?.exists && before.fileVersion !== undefined) {
        if ((before.diskVersion ?? before.fileVersion) === buffer.baseline.fileVersion) return
        if (before.savedContent) {
          const matches = await matchesLargeFileBaseline(payload.change.pathname, before)
          if (matches) return
        }
      }
      if (!isCurrent()) return
      const opened = buffer ? await this._openMedia(payload.change.pathname, buffer, true) : undefined
      if (!isCurrent() || this._owner().hasPendingSave(document.id)) return
      const snapshot = await this._requestCheckpoint(windowId)
      if (!isCurrent() || this._owner().hasPendingSave(document.id)) return
      const current = snapshot.documents.find(file => file.id === document.id)
      if (!current) return
      if (buffer && current.content.kind !== 'disk') {
        this._recordBufferStatus(windowId, current.id, 'conflict')
        this._native(windowId).webContents.send('mt::state::buffer-conflict', current.id, buffer.baseline.fileVersion)
        return
      }
      if (!buffer) {
        this._native(windowId).webContents.send('mt::show-notification', {
          type: 'warning', title: t('largeFile.reopen')
        })
        return
      }
      const next: DocumentSnapshot = {
        ...current,
        content: { kind: 'disk', baseline: encodedBaseline(buffer.baseline, { encoding: buffer.encoding, isBom: buffer.bom }) },
        saveFormat: { ...current.saveFormat, bufferedSourceEncoding: undefined, encoding: { encoding: buffer.encoding, isBom: buffer.bom } },
        view: null
      }
      const result = await this._owner().observeDisk(windowId, current.id, next)
      if (result.status !== 'persisted') {
        this.report(new Error('Could not update the document after a disk change'), windowId)
        return
      }
      this._recordBufferStatus(windowId, current.id, 'current')
      this._setPagedMedia(current.id, buffer.baseline.fileVersion, opened?.media)
      const updated = this._owner().getDocument(current.id)
      if (updated.content.kind === 'disk')
        this._native(windowId).webContents.send('mt::state::buffer-reloaded', updated)
      return
    }
    if (payload.type === 'unlink') {
      this._recordBufferStatus(windowId, document.id, 'missing')
      const result = await this._owner().observeDisk(windowId, document.id, null)
      if (result.status !== 'persisted')
        this.report(new Error('Deleted file recovery was not persisted'), windowId)
    } else if (payload.change.data) {
      const raw = payload.change.data
      const saved: DocumentSnapshot = {
        ...document,
        resource: {
          kind: 'file',
          location: createFileLocation(raw.pathname),
          pendingCreation: false
        },
        content: { kind: 'disk', baseline: encodedBaseline(raw.rawBaseline, raw.encoding) },
        saveFormat: {
          encoding: { encoding: raw.encoding.encoding, isBom: !!raw.encoding.isBom },
          lineEnding: raw.lineEnding,
          adjustLineEndingOnSave: raw.adjustLineEndingOnSave,
          trimTrailingNewline: raw.trimTrailingNewline as SaveFormatState['trimTrailingNewline']
        }
      }
      const result = await this._owner().observeDisk(windowId, document.id, saved, raw.markdown)
      if (result.status !== 'persisted')
        this.report(new Error('External file state was not persisted'), windowId)
    }
  }

  private async _closeDocuments(
    windowId: string,
    ids: string[]
  ): Promise<{ status: 'closed' | 'canceled' | 'failed' }> {
    if (this._tabClosePending) return { status: 'canceled' }
    this._tabClosePending = true
    try {
      await this._waitForSaves([windowId], ids)
      const initial = await this._requestCheckpoint(windowId)
      const selected = initial.documents.filter((document) => ids.includes(document.id))
      if (selected.length !== new Set(ids).size) return { status: 'failed' }
      const snapshot = { ...initial, documents: selected }
      const dirty = unsavedDocuments(snapshot)
      const choice = dirty.length ? await this._choose(snapshot) : 'discard'
      if (choice === 'cancel') return { status: 'canceled' }
      if (choice === 'save') {
        for (const document of dirty) {
          const result = await this.saveDocument(windowId, document.id, false, true)
          if (result.status !== 'saved')
            return { status: result.status === 'canceled' ? 'canceled' : 'failed' }
        }
      }
      const latest = await this._requestCheckpoint(windowId)
      for (const document of latest.documents.filter((document) => ids.includes(document.id))) {
        const before = selected.find((item) => item.id === document.id)
        if (
          document.content.kind === 'recovery' &&
          (choice === 'save' ||
            before?.content.kind !== 'recovery' ||
            before.content.contentRevision !== document.content.contentRevision)
        )
          return { status: 'canceled' }
      }
      const prepared = latest.documents.filter((document) => ids.includes(document.id))
      if (prepared.length !== new Set(ids).size) return { status: 'canceled' }
      const result = await this._endDocuments(windowId, prepared, choice === 'discard')
      if (result.status === 'persisted') return { status: 'closed' }
      if (result.reason === 'stale-sequence') return { status: 'canceled' }
      throw new Error('Document close was not committed')
    } catch (error) {
      if (error instanceof WindowCloseCanceled) return { status: 'canceled' }
      this.report(error, windowId)
      return { status: 'failed' }
    } finally {
      this._tabClosePending = false
    }
  }

  report(error: unknown, windowId?: string): void {
    const native = windowId
      ? this._editors.get(windowId)?.browserWindow
      : [...this._editors.values()][0]?.browserWindow
    if (error instanceof DocumentFileError) {
      log.warn(error)
      if (native && !native.isDestroyed())
        native.webContents.send('mt::show-notification', { title: error.message, type: 'error' })
      return
    }
    log.error('Session recovery operation failed', error)
    if (native && !native.isDestroyed())
      native.webContents.send('mt::show-notification', {
        title: t('sideBar.tree.sessionSaveFailed'),
        type: 'error',
        message: 'Keep this window open and save your documents before quitting.'
      })
  }

  private _findEditor(sender: WebContents): EditorWindow | undefined {
    return [...this._editors.values()].find(editor => editor.browserWindow?.webContents === sender)
  }

  async bufferedPdfSource(windowId: string, documentId: string, draft: string): Promise<BufferedPdfSource | undefined> {
    const document = this._owner().getWindow(windowId)?.documents.find(item => item.id === documentId)
    if (!document?.largeFile) return
    const source = this._largeFileSource(document, this._owner().getDocumentBaseline(documentId))
    const input = await projectedNote(await readArchivedBuffer(source, this._archiveDirectory(documentId), bufferedDraftSnapshot(draft)))
    return {
      pathname: document.resource.kind === 'file' ? document.resource.location.path : '',
      sizeBytes: input.baseline.sizeBytes,
      text: () => streamBufferedMarkdown(input, draft)
    }
  }

  private _pdfLocation(windowId: string, id: string) {
    const document = this._owner().getWindow(windowId)?.documents.find(item => item.id === id)
    if (document?.resource.kind === 'file' && isPdfPath(document.resource.location.path)) return document.resource.location
  }

  private _imageLocation(windowId: string, id: string) {
    const document = this._owner().getWindow(windowId)?.documents.find(item => item.id === id)
    if (document?.resource.kind === 'file' && isImageViewerPath(document.resource.location.path)) return document.resource.location
  }

  isPdfDocument(windowId: string, id: string) {
    return !!this._pdfLocation(windowId, id)
  }

  isImageDocument(windowId: string, id: string) {
    return !!this._imageLocation(windowId, id)
  }

  async navigateImageDocument(
    windowId: string,
    documentId: string,
    targetName: string
  ): Promise<ImageNavigateResult> {
    return this._enqueueWindowOperation(windowId, async() => {
      const initial = this._owner().getWindow(windowId)?.documents.find(item => item.id === documentId)
      if (!initial || initial.resource.kind !== 'file' || !isImageViewerPath(initial.resource.location.path)) {
        return { status: 'invalid' }
      }
      const expectedSourcePath = initial.resource.location.path
      const expectedCanonical = initial.resource.location.canonicalPath
      let targetPath: string | null
      let baseline: Awaited<ReturnType<typeof imageBaseline>>
      try {
        targetPath = await resolveSiblingImagePath(expectedSourcePath, targetName)
        if (!targetPath) return { status: 'invalid' }
        baseline = await imageBaseline(targetPath)
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        return { status: code === 'ENOENT' ? 'missing' : 'invalid' }
      }
      const native = this._editors.get(windowId)?.browserWindow
      const currentWindow = this._owner().getWindow(windowId)
      const current = currentWindow?.documents.find(item => item.id === documentId)
      if (
        !native ||
        native.isDestroyed() ||
        !currentWindow ||
        !current ||
        current.resource.kind !== 'file' ||
        current.resource.location.canonicalPath !== expectedCanonical
      ) {
        return { status: 'invalid' }
      }
      const nextLocation = createFileLocation(targetPath)
      if (sameFileLocation(current.resource.location, nextLocation)) {
        return { status: 'unchanged', id: current.id, pathname: targetPath }
      }
      const existing = findFileTab(currentWindow, nextLocation)
      if (existing && existing.id !== current.id) {
        const existingPath = existing.resource.kind === 'file' ? existing.resource.location.path : targetPath
        native.webContents.send('mt::switch-tab-by-file_path', existingPath, {})
        return { status: 'switched', id: existing.id, pathname: existingPath }
      }
      const result = await this._owner().relocateDocument(
        windowId,
        current.id,
        nextLocation,
        path.basename(targetPath),
        undefined,
        baseline
      )
      this._image.revoke(current.id)
      this._editors.get(windowId)?.changeOpenedFilePath(targetPath, expectedSourcePath)
      this._accessor.menu.addRecentlyUsedDocument(targetPath)
      if (!native.isDestroyed()) {
        native.webContents.send(
          'mt::state::document-relocated',
          this._owner().getDocument(current.id),
          this._owner().getState().revision
        )
      }
      if (result.status !== 'persisted') {
        this.report(new Error('Recovery metadata unavailable after navigation'), windowId)
      }
      return { status: 'relocated', id: current.id, pathname: targetPath }
    })
  }

  private _registerIpc(): void {
    const editorFor = (sender: WebContents): EditorWindow => {
      const editor = this._findEditor(sender)
      if (!editor) throw new Error('Unrecognized editor window')
      return editor
    }
    this._pdf.register((sender, id) => this._pdfLocation(editorFor(sender).sessionStateId, id))
    this._image.register(
      (sender, id) => this._imageLocation(editorFor(sender).sessionStateId, id),
      (sender, id, targetName) => this.navigateImageDocument(editorFor(sender).sessionStateId, id, targetName)
    )
    const versionFile = (sender: WebContents, target: VersionTarget) => {
      const windowId = editorFor(sender).sessionStateId
      const document = this._owner().getWindow(windowId)?.documents.find(item => item.id === target.id)
      if (!document || document.resource.kind !== 'file' || document.resource.pendingCreation ||
        isPdfPath(target.pathname) || isImageViewerPath(target.pathname) || document.resource.location.path !== target.pathname) throw new Error('Document unavailable')
      return { document, pathname: document.resource.location.canonicalPath }
    }
    ipcMain.handle('mt::versions::list', (event, target: VersionTarget) => {
      const { pathname } = versionFile(event.sender, target)
      return this._versions.list(pathname)
    })
    ipcMain.handle('mt::versions::read', (event, target: VersionTarget, hash: string) => {
      const { pathname } = versionFile(event.sender, target)
      return this._versions.read(pathname, hash)
    })
    ipcMain.handle('mt::versions::protect', async(event, target: VersionTarget, text: string) => {
      const { document, pathname } = versionFile(event.sender, target)
      const baseline = this._owner().getDocumentBaseline(target.id)
      if (document.readOnly || isDrawingPath(pathname) ||
        !this._accessor.preferences.getItem('documentHistoryEnabled') || typeof text !== 'string' ||
        text.length > versionByteLimit || !baseline?.exists ||
        this._owner().hasPendingSave(target.id)) throw new Error('Cannot protect this document')
      await this._versions.protect(pathname, text)
      const matches = baseline.fileVersion !== undefined
        ? await matchesLargeFileBaseline(target.pathname, baseline)
        : await this._diskBaseline(target.pathname).then(disk => disk.exists && disk.rawSha256 === baseline.rawSha256)
      const current = versionFile(event.sender, target)
      if (current.pathname !== pathname || current.document.readOnly || !matches ||
        this._owner().hasPendingSave(target.id) ||
        !this._accessor.preferences.getItem('documentHistoryEnabled')) throw new Error('Document changed')
    })
    ipcMain.handle('mt::versions::manage', async(event, operation: string) => {
      const settings = this._accessor.windowManager.getWindowsByType(WindowType.SETTINGS)
      if (!settings.some(({ win }) => win.browserWindow?.webContents === event.sender))
        throw new Error('Unrecognized settings window')
      if (operation === 'clear') await this._versions.clear()
      if (operation === 'open') {
        await mkdir(this._versions.root, { recursive: true, mode: 0o700 })
        const error = await shell.openPath(this._versions.root)
        if (error) throw new Error(error)
      }
      return this._versions.maintain()
    })
    const physicalFileFor = (sender: WebContents, documentId: string) => {
      const windowId = editorFor(sender).sessionStateId
      const document = this._owner().getWindow(windowId)?.documents.find(item => item.id === documentId)
      if (!document?.largeFile) throw new Error('Invalid large document.')
      return this._largeFileSource(document, this._owner().getDocumentBaseline(documentId))
    }
    const largeFileFor = (sender: WebContents, id: string, snapshot?: string) =>
      readArchivedBuffer(physicalFileFor(sender, id), this._archiveDirectory(id), snapshot).then(projectedNote)
    const syntaxFor = (source: Awaited<ReturnType<typeof largeFileFor>>, owner: number, id: string) => {
      let entry = this._markdownContexts.get(id)
      if (!entry?.syntax.matches(source)) {
        entry?.syntax.dispose()
        entry = { owner, syntax: new BufferedMarkdownSyntax(source) }
        this._markdownContexts.set(id, entry)
      }
      return entry
    }
    ipcMain.handle('mt::large-file::word-count', (event, id: string, version: string, edits: string, request: string) => {
      const sender = event.sender
      const owner = sender.id
      if (typeof request !== 'string' || request.length > 128 || typeof edits !== 'string') return null
      const physical = physicalFileFor(sender, id)
      if (physical.baseline.fileVersion !== version) return null
      return this._wordCounts.run({
        owner, id, request,
        prepare: async() => {
          const source = await largeFileFor(sender, id, bufferedDraftSnapshot(edits))
          if (source.baseline.fileVersion !== version) throw new Error('Document version changed')
          return { source, edits: parseDraft(source, edits) }
        },
        progress: percent => {
          if (!sender.isDestroyed()) sender.send('mt::large-file::word-count-progress', request, percent)
        }
      })
    })
    ipcMain.handle('mt::large-file::cancel-word-count', (event, id: string, request: string) => {
      this._wordCounts.cancel(job => job.owner === event.sender.id && job.id === id && job.request === request)
    })
    ipcMain.handle('mt::large-file::pages', async(event, id: string, first: number, count: number, snapshot?: string) =>
      readLargeFilePages(await largeFileFor(event.sender, id, snapshot), first, count))
    ipcMain.handle('mt::large-file::search-projection', async(event, id: string, edits: string, requestId: string) => {
      const physical = physicalFileFor(event.sender, id)
      if (typeof requestId !== 'string' || requestId.length > 128) throw new Error('Invalid search request')
      const key = `${event.sender.id}:${id}`
      this._searchProjectionRequests.get(key)?.controller.abort()
      const request = { owner: event.sender.id, documentId: id, id: requestId, controller: new AbortController() }
      this._searchProjectionRequests.set(key, request)
      const signal = request.controller.signal
      try {
        const source = await projectedNote(await readArchivedBuffer(physical, this._archiveDirectory(id), bufferedDraftSnapshot(edits)))
        signal.throwIfAborted()
        return await syntaxFor(source, request.owner, id).syntax.searchProjection(edits, signal)
      } catch (error) {
        if (signal.aborted) return null
        throw error
      } finally {
        if (this._searchProjectionRequests.get(key) === request) this._searchProjectionRequests.delete(key)
      }
    })
    ipcMain.handle('mt::large-file::cancel-search-projection', (event, id: string, requestId: string) => {
      const request = this._searchProjectionRequests.get(`${event.sender.id}:${id}`)
      if (request?.id === requestId) request.controller.abort()
    })
    ipcMain.handle('mt::large-file::window', async(event, id: string, page: number, snapshot?: string) =>
      readLargeFileWindow(await largeFileFor(event.sender, id, snapshot), page))
    ipcMain.handle('mt::large-file::prepare-save', async(event, token: string, id: string) => {
      const windowId = editorFor(event.sender).sessionStateId
      if (!windowId || !this._contextMatches(windowId, token)) return
      // A previous idle copy may have expired or yielded its disk space to another tab.
      this._prepareLargeSave(windowId, id)
      await this._savePreparation.prepareNow(windowId, id)
    })
    ipcMain.handle('mt::large-file::context', async(event, id: string, edits: string, first: number, last: number, labels: string[],
      requestId: number, prewarm = false, references?: BufferedReferenceLookup) => {
      const physical = physicalFileFor(event.sender, id)
      const previous = this._markdownContextRequests.get(id)
      if (prewarm && previous && !previous.prewarm && !previous.controller.signal.aborted) return null
      previous?.controller.abort()
      const request = { owner: event.sender.id, id: requestId, prewarm, controller: new AbortController() }
      this._markdownContextRequests.set(id, request)
      const signal = request.controller.signal
      try {
        const source = await projectedNote(await readArchivedBuffer(physical, this._archiveDirectory(id), bufferedDraftSnapshot(edits)))
        signal.throwIfAborted()
        const entry = syntaxFor(source, request.owner, id)
        return await entry.syntax.context(first, last, labels, edits, signal, references, prewarm)
      } catch (error) {
        if (signal.aborted) return null
        if (this._markdownContextRequests.get(id) === request) this._discardMarkdownContext(id)
        throw error
      } finally {
        if (this._markdownContextRequests.get(id) === request) this._markdownContextRequests.delete(id)
      }
    })
    ipcMain.handle('mt::large-file::cancel-context', (event, id: string, requestId: number) => {
      const request = this._markdownContextRequests.get(id)
      if (request?.owner === event.sender.id && request.id === requestId)
        request.controller.abort()
    })
    ipcMain.handle('mt::large-file::footnote', async(event, id: string, edits: string, identifier: string) => {
      const source = await largeFileFor(event.sender, id, bufferedDraftSnapshot(edits))
      const entry = syntaxFor(source, event.sender.id, id)
      try {
        return await entry.syntax.footnote(identifier, edits)
      } catch (error) {
        if (this._markdownContexts.get(id) === entry) this._discardMarkdownContext(id)
        throw error
      }
    })
    ipcMain.handle('mt::large-file::prepare-edit', async(event, id: string, edits: string, command: BufferedEditRequest,
      extents: Array<{ index: number; start: number; end: number }>) => {
      this._bufferEdits.get(id)?.controller.abort()
      const operation = { owner: event.sender.id, controller: new AbortController() }
      this._bufferEdits.set(id, operation)
      try {
        const source = await readArchivedBuffer(physicalFileFor(event.sender, id), this._archiveDirectory(id), bufferedDraftSnapshot(edits))
        const signal = operation.controller.signal
        const archive = this._archiveDirectory(id)
        if (command.kind === 'journal') {
          const journal = this._editJournal(id, command.token)
          async function* changes(): AsyncGenerator<MarkdownEdit> {
            // Readline starts draining immediately. The archive copies the undo snapshot before it pulls edits.
            const input = createReadStream(journal)
            const closed = new Promise<void>(resolve => input.once('close', resolve))
            const lines = createInterface({ input, crlfDelay: Infinity })
            try {
              for await (const line of lines) {
                signal.throwIfAborted()
                yield JSON.parse(line) as MarkdownEdit
              }
            } finally {
              lines.close()
              input.destroy()
              await closed
            }
          }
          try {
            return await archiveBufferedSourceEdits(source, archive, edits, changes(), signal)
          } finally {
            await rm(journal, { force: true })
          }
        }
        const prepared = await prepareLargeFileEdit(source, edits, command, extents, signal)
        if (prepared.status === 'limit' && command.kind === 'range')
          return await archiveBufferedRangeEdit(source, archive, edits, command.range, command.replacement, signal)
        if (prepared.status === 'limit' && command.kind === 'source-edits') {
          const replacements = command.edits
          async function* changes() { yield* replacements }
          return await archiveBufferedSourceEdits(source, archive, edits, changes(), signal)
        }
        return prepared
      } catch (error) {
        if (!operation.controller.signal.aborted) throw error
        return { status: 'canceled' }
      } finally {
        if (this._bufferEdits.get(id) === operation) this._bufferEdits.delete(id)
      }
    })
    ipcMain.handle('mt::large-file::append-edit-journal', async(event, id: string, token: string, edits: MarkdownEdit[]) => {
      physicalFileFor(event.sender, id)
      const pathname = this._editJournal(id, token)
      await mkdir(path.dirname(pathname), { recursive: true })
      await appendFile(pathname, edits.map(edit => JSON.stringify(edit)).join('\n') + '\n', { mode: 0o600 })
    })
    ipcMain.handle('mt::large-file::discard-edit-journal', async(event, id: string, token: string) => {
      physicalFileFor(event.sender, id)
      await rm(this._editJournal(id, token), { force: true })
    })
    ipcMain.handle('mt::large-file::cancel-edit', (event, id: string) => {
      const active = this._bufferEdits.get(id)
      if (active?.owner === event.sender.id) active.controller.abort()
    })
    ipcMain.handle('mt::large-file::copy-range', async(event, id: string, edits: string, range: BufferedTextRange) => {
      const source = await largeFileFor(event.sender, id, bufferedDraftSnapshot(edits))
      const text = await copyLargeFileRange(source, edits, range)
      if (text === null || event.sender.isDestroyed()) return false
      await clipboard.writeText(text)
      return true
    })
    ipcMain.handle('mt::large-file::measure-offset', (event, id: string, text: string, byteOffset?: number) =>
      bufferedOffset(physicalFileFor(event.sender, id), text, byteOffset))
    ipcMain.handle('mt::large-file::export-snapshot', async(event, id: string, edits: string) =>
      readBufferedExportSnapshot(await largeFileFor(event.sender, id, bufferedDraftSnapshot(edits)), edits))
    ipcMain.handle('mt::media::inspect-images', (event, pathname: string) => {
      editorFor(event.sender)
      return inspectImageStorage(pathname)
    })
    ipcMain.handle('mt::media::compact-image-source', async(event, id: string, src: string, occurrence: number, requestId: string) => {
      const windowId = editorFor(event.sender).sessionStateId
      const document = this._owner().getWindow(windowId)?.documents.find(item => item.id === id)
      if (!document || typeof src !== 'string' || !/^data:image\//i.test(src) || !Number.isSafeInteger(occurrence) || occurrence < 0 ||
        typeof requestId !== 'string' || requestId.length > 128)
        throw new Error('Invalid image source request')
      const pathname = document.resource.kind === 'file' ? document.resource.location.path : undefined
      const action = this._accessor.preferences.getItem<UserPreferences['imageInsertAction']>('imageInsertAction')
      this._cancelImageSource(id)
      const request = { owner: event.sender.id, id: requestId, controller: new AbortController() }
      this._imageSources.set(id, request)
      const { signal } = request.controller
      try {
        const format = await imageSourceFormat(pathname, imageInsertStorage[action], src, occurrence, signal)
        signal.throwIfAborted()
        if (format === 'compact') return await compactImageSource(src, signal)
        return null
      } catch (error) {
        if (signal.aborted) return null
        throw error
      } finally {
        if (this._imageSources.get(id) === request) this._imageSources.delete(id)
      }
    })
    ipcMain.handle('mt::media::cancel-image-source', (event, id: string, requestId: string) => {
      const request = this._imageSources.get(id)
      if (request?.owner === event.sender.id && request.id === requestId) this._cancelImageSource(id)
    })
    ipcMain.handle('mt::media::copy-compact-image', (event, src: string) => {
      editorFor(event.sender)
      return copyCompactImage(src)
    })
    ipcMain.handle('mt::media::convert-images', (event, pathname: string, format: ImageStorage, hash: string, edits?: MarkdownEdit[]) =>
      this._convertDocumentImages(editorFor(event.sender).sessionStateId, pathname, format, hash, edits))
    ipcMain.handle('mt::large-file::chat-snapshot', async(event, id: string, edits: string, maxBytes: number, options?: DocumentChatProjectionOptions) => {
      if (!Number.isSafeInteger(maxBytes) || maxBytes < 0 || maxBytes > maxDocumentChatMarkdownBytes) throw new Error('Invalid context budget')
      const source = await largeFileFor(event.sender, id, bufferedDraftSnapshot(edits))
      return collectChatSnapshot(streamBufferedMarkdown(source, edits), maxBytes, options)
    })
    ipcMain.handle('mt::large-file::chat-range', async(event, id: string, edits: string, range: BufferedTextRange, maxUnits: number) => {
      if (!Number.isSafeInteger(maxUnits) || maxUnits < 0 || maxUnits > maxDocumentChatMarkdownBytes) throw new Error('Invalid context range limit')
      const source = await largeFileFor(event.sender, id, bufferedDraftSnapshot(edits))
      return copyLargeFileRange(source, edits, range, maxUnits)
    })
    ipcMain.handle('mt::large-file::refresh', async(event, id: string, rendererVersion?: string) => {
      const windowId = editorFor(event.sender).sessionStateId
      const { pathname, baseline } = physicalFileFor(event.sender, id)
      let matches: boolean
      try {
        matches = await matchesLargeFileBaseline(pathname, baseline)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        this._recordBufferStatus(windowId, id, 'missing')
        return { missing: true }
      }
      if (matches) {
        // The renderer may have received a clean reload after local edits had already started.
        if (rendererVersion && rendererVersion !== baseline.fileVersion) {
          this._recordBufferStatus(windowId, id, 'conflict')
          event.sender.send('mt::state::buffer-conflict', id, baseline.fileVersion)
          return null
        }
        this._recordBufferStatus(windowId, id, 'current')
        return baseline.fileVersion
      }
      // A drawing autosave can beat the file watcher's stability delay. Reuse its clean-reload and conflict rules.
      const current = () => this._watchedDocument(windowId, pathname)?.id === id
      await this.observeWatchedFile(windowId, { type: 'change', change: { pathname } }, current)
      const updated = physicalFileFor(event.sender, id)
      return updated.baseline.fileVersion === baseline.fileVersion ? null : updated.baseline.fileVersion
    })
    ipcMain.handle('mt::large-file::reload', async(event, id: string, version: string) => {
      const windowId = editorFor(event.sender).sessionStateId
      const current = this._owner().getWindow(windowId)?.documents.find(file => file.id === id)
      if (!current?.largeFile || current.resource.kind !== 'file') return null
      this._wordCounts.cancel(job => job.id === id)
      const buffer = await probeLargeMarkdown(current.resource.location.path)
      if (!buffer || buffer.baseline.fileVersion !== version) return null
      const opened = await this._openMedia(current.resource.location.path, buffer, true)
      const next: DocumentSnapshot = {
        ...current,
        content: { kind: 'disk', baseline: encodedBaseline(buffer.baseline, { encoding: buffer.encoding, isBom: buffer.bom }) },
        saveFormat: { ...current.saveFormat, bufferedSourceEncoding: undefined, encoding: { encoding: buffer.encoding, isBom: buffer.bom } },
        view: null
      }
      const result = await this._owner().observeDisk(windowId, id, next, '', true)
      if (result.status === 'persisted') {
        this._recordBufferStatus(windowId, id, 'current')
        this._setPagedMedia(id, buffer.baseline.fileVersion, opened.media)
      }
      return result.status === 'persisted' ? this._owner().getDocument(id) : null
    })
    ipcMain.handle('mt::large-file::find', async(event, id: string, edits: string, query: string, page: number, offset: number, caseSensitive = true) => {
      const source = await largeFileFor(event.sender, id, bufferedDraftSnapshot(edits))
      this._cancelLargeSearch(id)
      const request = { owner: event.sender.id, controller: new AbortController() }
      this._largeSearches.set(id, request)
      try {
        return await findInLargeFile(source, edits, query, page, offset, request.controller.signal, caseSensitive)
      } catch (error) {
        if (!request.controller.signal.aborted) throw error
        return null
      } finally {
        if (this._largeSearches.get(id) === request) this._largeSearches.delete(id)
      }
    })
    ipcMain.handle('mt::large-file::cancel-find', (event, id: string) => {
      physicalFileFor(event.sender, id)
      this._cancelLargeSearch(id)
    })
    ipcMain.on('mt::window-initialized', (event) => {
      const editor = this._findEditor(event.sender)
      if (editor?.sessionStateId) {
        this._readyRenderers.add(editor.sessionStateId)
        if (editor?.browserWindow && !editor.browserWindow.isVisible()) editor.bringToFront()
        if (
          this._startupWindowIds.size &&
          [...this._startupWindowIds].every((id) => this.isRendererInitialized(id))
        ) {
          if (this._startupActiveId) this._editors.get(this._startupActiveId)?.bringToFront()
          this._startupWindowIds.clear()
          this._startupActiveId = null
        }
        editor.emit('renderer-initialized')
      }
    })
    ipcMain.handle('mt::state::get-window-initialization', (event) => {
      const editor = editorFor(event.sender)
      if (this.isRendererInitialized(editor.sessionStateId)) {
        // A replacement renderer needs the initial directory scan, not only future changes.
        editor.projectRoots.restore(editor.projectRoots.roots.map(({ pathname }) => ({ pathname })))
      }
      return this._initialization(editor)
    })
    ipcMain.handle('mt::project-open-containing-folder', (event, documentId: string) => {
      return this._openContainingFolder(editorFor(event.sender), documentId)
    })
    ipcMain.handle('mt::drawing::create', (event, documentId: string, content: string, filename?: string) => {
      return this.createDrawing(editorFor(event.sender), documentId, content, filename)
    })
    ipcMain.handle('mt::preferences::get', () => this._accessor.preferences.getAll())
    ipcMain.handle('mt::preferences::update', (_event, patch) => {
      const result = this._accessor.preferences.update(patch)
      if (result.status === 'persisted')
        for (const window of BrowserWindow.getAllWindows())
          window.webContents.send('mt::preferences::changed', result.preferences)
      return result
    })
    ipcMain.handle('mt::preferences::choose-directory', async(event) => {
      const window = BrowserWindow.fromWebContents(event.sender)
      if (!window) return null
      const result = await dialog.showOpenDialog(window, { properties: ['openDirectory'] })
      return result.canceled ? null : (result.filePaths[0] ?? null)
    })
    ipcMain.handle(
      'mt::state::register-untitled',
      async(
        event,
        request: { contextToken: string; title: string; markdown?: string; selected?: boolean; placementToken?: string }
      ) => {
        const editor = editorFor(event.sender)
        const id = editor.sessionStateId!
        if (!this._contextMatches(id, request.contextToken))
          return { status: 'failed', reason: 'stale-context' }
        if (
          typeof request.title !== 'string' ||
          (request.markdown !== undefined && typeof request.markdown !== 'string') ||
          (request.placementToken !== undefined && typeof request.placementToken !== 'string')
        )
          return { status: 'failed', reason: 'invalid-data' }
        const document = await this.newDocument(
          id,
          request.title,
          request.markdown ?? '',
          request.selected ?? true,
          request.placementToken
        )
        return { status: 'registered', document }
      }
    )
    ipcMain.handle(
      'mt::state::checkpoint',
      async(event, request: WindowCheckpointRequest): Promise<PersistResult> => {
        const editor = editorFor(event.sender)
        const id = editor.sessionStateId!
        const result = await this._owner().checkpoint(id, request)
        if (result.status === 'persisted') {
          if (!request.closeTransactionId) {
            for (const { documentId } of request.dirtyContents) {
              if (documentId === request.activeDocumentId) this._prepareLargeSave(id, documentId)
              else void this._savePreparation.cancel(id, documentId)
            }
          }
          if (
            request.previewDocumentId &&
            this._owner()
              .getWindow(id)
              ?.documents.some((document) => document.id === request.previewDocumentId)
          )
            this._previews.set(id, request.previewDocumentId)
          else this._previews.delete(id)
        }
        const pending = this._waiting.get(id)
        if (pending && request?.closeTransactionId === pending.transactionId) {
          clearTimeout(pending.timeout)
          this._waiting.delete(id)
          await this._owner().cancelCloseCheckpoint(id, pending.transactionId)
          const snapshot = this._owner().getWindow(id)
          if (pending.closingWindow && request.cancelClose) pending.reject(new WindowCloseCanceled())
          else if (result.status === 'persisted' && snapshot) pending.resolve(snapshot)
          else pending.reject(new Error('Final checkpoint was not persisted'))
        }
        return result
      }
    )
    ipcMain.handle(
      'mt::state::save-document',
      async(event, token: string, id: string, saveAs: boolean, preserveDiskChanges?: boolean, source?: SaveSource,
        syncId?: string, encodingId?: string) => {
        const windowId = editorFor(event.sender).sessionStateId
        if (!windowId || !this._contextMatches(windowId, token)) return { status: 'failed' }
        if (encodingId !== undefined) return this.saveDocument(windowId, id, false, false, true, { encodingId })
        return this.saveDocument(windowId, id, saveAs, false, preserveDiskChanges === true, undefined, source === 'auto' ? 'auto' : 'manual', syncId)
      }
    )
    ipcMain.handle('mt::state::close-documents', (event, token: string, ids: string[]) => {
      const editor = editorFor(event.sender)
      if (
        !this._contextMatches(editor.sessionStateId!, token) ||
        !Array.isArray(ids) ||
        ids.some((id) => typeof id !== 'string')
      )
        return { status: 'failed' }
      return this._closeDocuments(editor.sessionStateId!, ids)
    })
  }
}
