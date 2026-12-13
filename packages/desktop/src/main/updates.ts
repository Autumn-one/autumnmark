import { app, ipcMain, BrowserWindow, type WebContents } from 'electron'
import { autoUpdater } from 'electron-updater'
import log from 'electron-log'
import type { UpdateActivity, UpdateState } from '@shared/types/ipc'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import type Preference from './preferences'
import { isPortableUpdatable, isUpdatable } from './utils/isUpdatable'
import { onInternalChannel } from './utils/internalIpc'
import {
  checkPortableUpdate,
  discardPortableFiles,
  downloadPortableUpdate,
  PortableArchiveInvalidError,
  preparePortableInstall,
  type PortableDownload
} from './portableUpdates'

const CHECK_INTERVAL_MS = 20 * 60 * 1000
const stableVersion = /^v?(\d+\.\d+\.\d+)(?:\+.+)?$/
const versionOrder = new Intl.Collator('en', { numeric: true })
type GetWindow = () => BrowserWindow | null
type UpdatePreferences = Pick<Preference, 'getItem' | 'update'>

interface UpdateCheck {
  automatic: boolean
  announce: boolean
  controller: AbortController
}

const listeners = new Set<WebContents>()
let state: UpdateState = { phase: 'idle' }
let stateWasAutomatic = false
let automaticUpdates = true
let ignoredVersion = ''
let initialized = false
let activeCheck: UpdateCheck | undefined
let queuedManualCheck: GetWindow | undefined
let pendingDialog: WebContents | 'any' | undefined
let timer: ReturnType<typeof setInterval> | undefined
let readyVersion: string | undefined
let portableDownload: PortableDownload | undefined
// A canceled helper can still be closing its files when the user retries.
const preparations = new Map<AbortController, ReturnType<typeof preparePortableInstall>>()
let pendingPortableInstall: Awaited<ReturnType<typeof preparePortableInstall>> | undefined

autoUpdater.allowPrerelease = false
autoUpdater.autoDownload = false
// Prefetching a package must not turn a normal exit into consent to install it.
autoUpdater.autoInstallOnAppQuit = false

const publish = (next: UpdateState, automatic = stateWasAutomatic): void => {
  state = next
  stateWasAutomatic = automatic
  for (const listener of listeners) listener.send('mt::update-state', state)
}

const isIgnoredVersion = (version: string): boolean => {
  if (!ignoredVersion) return false
  const candidate = stableVersion.exec(version)?.[1]
  const skipped = stableVersion.exec(ignoredVersion)?.[1]
  return candidate && skipped ? versionOrder.compare(candidate, skipped) <= 0 : version === ignoredVersion
}

const readyState = (version: string): UpdateState => isIgnoredVersion(version)
  ? { phase: 'ready', version, ignored: true }
  : { phase: 'ready', version }

const clearUpdatePresentation = (): void => {
  pendingDialog = undefined
  publish({ phase: 'idle' }, false)
}

const showDialog = (win: BrowserWindow | null): void => {
  const target = win && !win.isDestroyed() ? win.webContents : listeners.values().next().value
  if (target && listeners.has(target)) {
    target.send('mt::update-state', state, true)
  } else {
    pendingDialog = target ?? 'any'
  }
}

ipcMain.on('mt::update-listen', ({ sender }) => {
  if (!listeners.has(sender)) {
    listeners.add(sender)
    sender.once('destroyed', () => {
      listeners.delete(sender)
      if (pendingDialog === sender) pendingDialog = 'any'
    })
  }
  const show = pendingDialog === 'any' || pendingDialog === sender
  if (show) pendingDialog = undefined
  sender.send('mt::update-state', state, show)
})

autoUpdater.on('download-progress', ({ transferred, total, bytesPerSecond }) => {
  if (state.phase === 'downloading') {
    publish({ ...state, progress: { transferred, total, bytesPerSecond } })
  }
})

const reportInstallError = (error: unknown): void => {
  if (state.phase === 'installing') {
    log.warn('Update installation failed:', error)
    publish({ phase: 'error', stage: 'install', version: state.version })
  }
}
// Platform installers can report launch errors after quitAndInstall returns.
autoUpdater.on('error', reportInstallError)

const abortPreparations = (): void => {
  for (const controller of preparations.keys()) controller.abort()
}

const installPortableUpdate = async(version: string): Promise<void> => {
  const controller = new AbortController()
  try {
    if (!portableDownload) throw new Error('No portable update has been downloaded')
    const preparation = preparePortableInstall(portableDownload, controller.signal)
    preparations.set(controller, preparation)
    const install = await preparation
    if (controller.signal.aborted) {
      install.cancel()
      return
    }
    pendingPortableInstall = install
  } catch (error) {
    if (controller.signal.aborted) return
    if (error instanceof PortableArchiveInvalidError && portableDownload) {
      discardPortableFiles(portableDownload.directory)
      portableDownload = undefined
      readyVersion = undefined
      publish({ phase: 'error', stage: 'download', version }, false)
    } else {
      reportInstallError(error)
    }
    return
  } finally {
    preparations.delete(controller)
  }
  try {
    app.quit()
  } catch (error) {
    pendingPortableInstall?.cancel()
    pendingPortableInstall = undefined
    reportInstallError(error)
  }
}

ipcMain.on('app-quit-canceled', () => {
  if (state.phase !== 'installing' || (!pendingPortableInstall && !preparations.size)) return
  abortPreparations()
  pendingPortableInstall?.cancel()
  pendingPortableInstall = undefined
  publish(readyState(state.version))
})

ipcMain.on('mt::update-install', (_event, version: string) => {
  if (state.phase !== 'ready' && !(state.phase === 'error' && state.stage === 'install')) return
  if (!version || state.version !== version) return
  publish({ phase: 'installing', version }, false)
  if (isPortableUpdatable()) {
    queuedManualCheck = undefined
    activeCheck?.controller.abort()
    void installPortableUpdate(version)
    return
  }
  try {
    autoUpdater.quitAndInstall()
  } catch (error) {
    reportInstallError(error)
  }
})

ipcMain.on('mt::update-background', () => {
  if (activeCheck) activeCheck.announce = false
  pendingDialog = undefined
})

const showCachedUpdate = (version: string): void => {
  const installFailed = state.phase === 'error' && state.stage === 'install' && state.version === version
  publish(installFailed ? state : readyState(version), false)
}

const runCheck = async(automatic: boolean, getWindow: GetWindow, openDialog = true): Promise<void> => {
  if (automatic && (!automaticUpdates || activeCheck || state.phase === 'installing')) return

  if (!automatic) {
    if (state.phase === 'installing') {
      if (openDialog) showDialog(getWindow())
      return
    }
    if (readyVersion) {
      showCachedUpdate(readyVersion)
    } else {
      publish(state.phase === 'downloading' ? state : { phase: 'checking' }, false)
    }
    if (openDialog) showDialog(getWindow())

    // Without automatic checks, the cached installer may be the only version the user has seen.
    if (readyVersion && automaticUpdates && !isIgnoredVersion(readyVersion)) {
      activeCheck?.controller.abort()
      return
    }
    if (activeCheck) {
      activeCheck.announce = false
      if (activeCheck.controller.signal.aborted) {
        queuedManualCheck = getWindow
      } else {
        activeCheck.automatic = false
      }
      return
    }
  }

  const check: UpdateCheck = { automatic, announce: automatic, controller: new AbortController() }
  activeCheck = check
  const { signal } = check.controller
  let version: string | undefined
  try {
    const portable = isPortableUpdatable()
    const release = portable
      ? await checkPortableUpdate(candidate => autoUpdater.currentVersion.compare(candidate) < 0, signal)
      : undefined
    const result = portable ? undefined : await autoUpdater.checkForUpdates()
    // electron-updater can cancel a download, but its metadata check has no cancellation API.
    if (signal.aborted || state.phase === 'installing') return
    if (!portable && !result) {
      if (!readyVersion) publish({ phase: 'error', stage: 'check' }, check.automatic)
      return
    }
    version = release?.version ?? (result?.isUpdateAvailable ? result.updateInfo.version : undefined)
    if (!version) {
      if (!readyVersion) publish({ phase: 'current' }, check.automatic)
      return
    }
    if (check.automatic && isIgnoredVersion(version)) return
    if (readyVersion === version) {
      if (check.announce && state.phase === 'idle') {
        publish(readyState(version), true)
        showDialog(getWindow())
      }
      return
    }

    readyVersion = undefined
    publish({ phase: 'downloading', version, progress: null }, check.automatic)
    if (release) {
      const download = await downloadPortableUpdate(release, progress => {
        if (state.phase === 'downloading') publish({ ...state, progress })
      }, signal)
      if (portableDownload) discardPortableFiles(portableDownload.directory)
      portableDownload = download
    } else {
      const cancellation = result?.cancellationToken
      signal.addEventListener('abort', () => cancellation?.cancel(), { once: true })
      await autoUpdater.downloadUpdate(cancellation)
    }
    readyVersion = version
    if (signal.aborted) return
    publish(readyState(version), check.automatic)
    if (check.announce) showDialog(getWindow())
  } catch (error) {
    if (signal.aborted) return
    log.warn('Software update failed:', error)
    if (version) publish({ phase: 'error', stage: 'download', version }, check.automatic)
    else if (!readyVersion) publish({ phase: 'error', stage: 'check' }, check.automatic)
  } finally {
    activeCheck = undefined
    const manual = queuedManualCheck
    queuedManualCheck = undefined
    if (manual) void runCheck(false, manual, false)
  }
}

export const checkUpdates = (win: BrowserWindow | null): void => {
  void runCheck(false, () => win)
}

ipcMain.on('mt::check-for-update', ({ sender }) => {
  void runCheck(false, () => BrowserWindow.fromWebContents(sender))
})

const getUpdateActivity = (): UpdateActivity => {
  if (activeCheck?.automatic && state.phase === 'downloading') return 'downloading'
  if (readyVersion) return 'ready'
  return activeCheck?.automatic && !activeCheck.controller.signal.aborted ? 'checking' : null
}

export const startAutomaticUpdateChecks = (getWindow: GetWindow, preferences: UpdatePreferences): void => {
  if (initialized) return
  initialized = true
  automaticUpdates = preferences.getItem<boolean>('automaticUpdates')
  ignoredVersion = preferences.getItem<string>('ignoredUpdateVersion')

  const check = (): void => { void runCheck(true, getWindow) }
  const startTimer = (): void => {
    if (!isUpdatable()) return
    timer = setInterval(check, CHECK_INTERVAL_MS)
    check()
  }
  const onPreferencesChanged = (patch: UserPreferencesPatch): void => {
    if (patch.ignoredUpdateVersion !== undefined) ignoredVersion = patch.ignoredUpdateVersion
    if (patch.automaticUpdates === undefined || patch.automaticUpdates === automaticUpdates) return

    automaticUpdates = patch.automaticUpdates
    if (automaticUpdates) {
      startTimer()
    } else {
      clearInterval(timer)
      timer = undefined
      if (activeCheck?.automatic) activeCheck.controller.abort()
      if (stateWasAutomatic) clearUpdatePresentation()
    }
  }

  const stopListening = onInternalChannel('broadcast-preferences-changed', onPreferencesChanged)
  ipcMain.handle('mt::update-activity', getUpdateActivity)
  ipcMain.handle('mt::update-ignore', (_event, version: string) => {
    if (state.phase !== 'ready' || state.version !== version || state.ignored) return 'stale'
    const result = preferences.update({ ignoredUpdateVersion: version })
    if (result.status !== 'persisted') return 'failed'
    clearUpdatePresentation()
    return 'ignored'
  })

  app.once('will-quit', () => {
    stopListening()
    clearInterval(timer)
    timer = undefined
    queuedManualCheck = undefined
    activeCheck?.controller.abort()
  })
  if (isPortableUpdatable()) {
    let waitingForCleanup = false
    const waitForPreparations = (event: Electron.Event): void => {
      if (!preparations.size) return
      event.preventDefault()
      if (waitingForCleanup) return
      waitingForCleanup = true
      abortPreparations()
      void Promise.allSettled(preparations.values()).then(() => app.quit())
    }
    app.on('will-quit', waitForPreparations)
    app.once('quit', () => {
      app.off('will-quit', waitForPreparations)
      pendingPortableInstall?.apply()
      if (portableDownload) discardPortableFiles(portableDownload.directory)
    })
  }
  if (automaticUpdates) startTimer()
}
