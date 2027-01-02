import { app, ipcMain, BrowserWindow, type WebContents } from 'electron'
import { loadUpdater } from './utils/loadUpdater'
import log from 'electron-log'
import type { UpdateActivity, UpdateAdvertisement, UpdateReleaseNotes, UpdateState } from '@shared/types/ipc'
import { startUpdateAdvertisements } from './updateAdvertisement'
import { fetchUpdateReleaseNotes } from './updateReleaseNotes'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import type Preference from './preferences'
import { isMacDmgUpdatable, isPortableUpdatable, isUpdatable } from './utils/isUpdatable'
import { canInstallMacUpdate, prepareMacInstall } from './macUpdate'
import { onInternalChannel } from './utils/internalIpc'
import {
  checkPortableUpdate,
  cleanupExpiredMacUpdates,
  discardPortableFiles,
  downloadPortableUpdate,
  openMacUpdate,
  PortableArchiveInvalidError,
  preparePortableInstall,
  type PortableDownload,
  type PortableRelease
} from './portableUpdates'

const CHECK_INTERVAL_MS = 20 * 60 * 1000
const WINDOW_READY_TIMEOUT_MS = 30_000
const stableVersion = /^v?(\d+\.\d+\.\d+)(?:\+.+)?$/
const versionOrder = new Intl.Collator('en', { numeric: true })
type GetWindow = () => BrowserWindow | null
type UpdatePreferences = Pick<Preference, 'getItem' | 'update'>

interface UpdateCheck {
  automatic: boolean
  announce: boolean
  controller: AbortController
  installVersion?: string
}

const listeners = new Set<WebContents>()
let advertisement: UpdateAdvertisement | null = null
let releaseNotes: UpdateReleaseNotes | null = null
let releaseNotesVersion: string | undefined
let releaseNotesController: AbortController | undefined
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
let automaticMacInstall = false
let openedMacVersion: string | undefined
let portableDownload: PortableDownload | undefined
// Protect macOS DMGs from quit/replacement deletion once OS handoff has started.
const macDownloadHandoff = new Map<string, 'opening' | 'opened'>()
// A canceled helper can still be closing its files when the user retries.
const preparations = new Map<AbortController, ReturnType<typeof preparePortableInstall>>()
let pendingPortableInstall: Awaited<ReturnType<typeof preparePortableInstall>> | undefined

let updater: ReturnType<typeof loadUpdater> | undefined
let cancelInitialCheck: (() => void) | undefined

const publish = (next: UpdateState, automatic = stateWasAutomatic): void => {
  if ((next.phase === 'ready' || next.phase === 'error') && isPortableUpdatable()) {
    state = { ...next, installer: 'portable' }
  } else if (isMacDmgUpdatable() && ((next.phase === 'error' && next.stage === 'check') ||
    (!automaticMacInstall && (next.phase === 'ready' || next.phase === 'installing' || next.phase === 'error')))) {
    state = { ...next, installer: 'dmg' }
  } else {
    state = next
  }
  stateWasAutomatic = automatic
  for (const listener of listeners) listener.send('mt::update-state', state)
}

const publishReleaseNotes = (next: UpdateReleaseNotes | null): void => {
  releaseNotes = next
  for (const listener of listeners) listener.send('mt::update-release-notes', next)
}

const loadReleaseNotes = (version: string, updaterReleaseNotes?: unknown): void => {
  const normalized = version.trim().replace(/^v/i, '')
  if (!normalized) return
  if (releaseNotesVersion === normalized && (releaseNotes?.version === normalized || releaseNotesController)) return

  releaseNotesController?.abort()
  if (releaseNotes && releaseNotes.version !== normalized) publishReleaseNotes(null)

  const controller = new AbortController()
  releaseNotesVersion = normalized
  releaseNotesController = controller
  void fetchUpdateReleaseNotes(normalized, { updaterReleaseNotes, signal: controller.signal }).then(notes => {
    if (controller.signal.aborted || releaseNotesVersion !== normalized) return
    releaseNotesController = undefined
    if (notes) publishReleaseNotes(notes)
  }).catch(() => {
    if (releaseNotesController === controller) releaseNotesController = undefined
  })
}

const isIgnoredVersion = (version: string): boolean => {
  if (!ignoredVersion) return false
  const candidate = stableVersion.exec(version)?.[1]
  const skipped = stableVersion.exec(ignoredVersion)?.[1]
  return candidate && skipped ? versionOrder.compare(candidate, skipped) <= 0 : version === ignoredVersion
}

const readyState = (version: string): UpdateState => {
  const next: Extract<UpdateState, { phase: 'ready' }> = { phase: 'ready', version }
  if (isIgnoredVersion(version)) next.ignored = true
  if (isMacDmgUpdatable() && openedMacVersion === version) next.opened = true
  return next
}

const discardUnprotectedDownload = (download: PortableDownload | undefined): void => {
  if (!download) return
  if (isMacDmgUpdatable() && macDownloadHandoff.has(download.directory)) return
  discardPortableFiles(download.directory)
}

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
  if (advertisement && advertisement.expiresAt > Date.now()) sender.send('mt::update-advertisement', advertisement)
  if (releaseNotes && 'version' in state && state.version && state.version.replace(/^v/i, '') === releaseNotes.version) {
    sender.send('mt::update-release-notes', releaseNotes)
  }
  sender.send('mt::update-state', state, show)
})

const describeUpdateError = (error: unknown): string => {
  if (!(error instanceof Error)) return 'UnknownError'
  const code = (error as NodeJS.ErrnoException).code
  return typeof code === 'string' && code ? `${error.name} (${code})` : error.name
}

const reportInstallError = (error: unknown): void => {
  if (state.phase === 'installing') {
    log.warn(`[updates] install failed error=${describeUpdateError(error)}`)
    publish({ phase: 'error', stage: 'install', version: state.version })
  }
}

function getUpdater() {
  if (updater) return updater
  const instance = loadUpdater()
  instance.allowPrerelease = false
  instance.autoDownload = false
  // Prefetching a package must not turn a normal exit into consent to install it.
  instance.autoInstallOnAppQuit = false
  instance.on('download-progress', ({ transferred, total, bytesPerSecond }) => {
    if (state.phase === 'downloading') {
      publish({ ...state, progress: { transferred, total, bytesPerSecond } })
    }
  })
  // Platform installers can report launch errors after quitAndInstall returns.
  instance.on('error', reportInstallError)
  updater = instance
  return instance
}

const abortPreparations = (): void => {
  for (const controller of preparations.keys()) controller.abort()
}

const installPortableUpdate = async(version: string, release: PortableRelease): Promise<void> => {
  const mac = isMacDmgUpdatable()
  const controller = new AbortController()
  try {
    if (!portableDownload) throw new Error('No portable update has been downloaded')
    const preparation = mac
      ? prepareMacInstall(portableDownload, release, controller.signal)
      : preparePortableInstall(portableDownload, release, controller.signal)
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
    } else if (mac) {
      log.warn(`[updates] switching to manual macOS installation error=${describeUpdateError(error)}`)
      automaticMacInstall = false
      publish(readyState(version), false)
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

const installReadyUpdate = async(version: string, release: PortableRelease | null | undefined): Promise<void> => {
  publish({ phase: 'installing', version }, false)
  if (isMacDmgUpdatable()) {
    if (automaticMacInstall && release) {
      void installPortableUpdate(version, release)
      return
    }
    log.info(`[updates] mac dmg open requested version=${version}`)
    const target = portableDownload
    if (target && macDownloadHandoff.get(target.directory) !== 'opened') {
      macDownloadHandoff.set(target.directory, 'opening')
    }
    try {
      if (!target || !release) throw new PortableArchiveInvalidError('Missing disk image')
      await openMacUpdate(target, release)
      macDownloadHandoff.set(target.directory, 'opened')
      openedMacVersion = version
      log.info(`[updates] mac dmg handoff succeeded version=${version}`)
      publish(readyState(version), false)
    } catch (error) {
      if (error instanceof PortableArchiveInvalidError) {
        if (target) {
          macDownloadHandoff.delete(target.directory)
          discardPortableFiles(target.directory)
        }
        portableDownload = undefined
        readyVersion = undefined
        openedMacVersion = undefined
        log.warn(`[updates] mac dmg invalid archive version=${version}`)
        throw error
      }
      if (target && macDownloadHandoff.get(target.directory) === 'opening') {
        macDownloadHandoff.delete(target.directory)
      }
      reportInstallError(error)
    }
    return
  }
  if (isPortableUpdatable()) {
    log.info(`[updates] portable install started version=${version}`)
    if (!release) {
      reportInstallError(new Error('Missing portable release'))
      return
    }
    void installPortableUpdate(version, release)
    return
  }
  try {
    log.info(`[updates] quitAndInstall requested version=${version}`)
    ipcMain.emit('license-mark-update-pending')
    getUpdater().quitAndInstall()
  } catch (error) {
    reportInstallError(error)
  }
}

ipcMain.on('mt::update-background', () => {
  if (activeCheck) {
    activeCheck.announce = false
    activeCheck.installVersion = undefined
  }
  pendingDialog = undefined
})

const showCachedUpdate = (version: string): void => {
  const installFailed = state.phase === 'error' && state.stage === 'install' && state.version === version
  publish(installFailed ? state : readyState(version), false)
}

interface CheckOptions {
  automatic?: boolean
  openDialog?: boolean
  installVersion?: string
}

const runCheck = async(getWindow: GetWindow, options: CheckOptions = {}): Promise<void> => {
  const { automatic = false, openDialog = !automatic, installVersion } = options
  if (automatic && (!automaticUpdates || activeCheck || state.phase === 'installing')) return

  if (!automatic) {
    cancelInitialCheck?.()
    if (state.phase === 'installing') {
      if (openDialog) showDialog(getWindow())
      return
    }
    const cachedCheckError = state.phase === 'error' && state.stage === 'check' && state.cached
    if (readyVersion && !installVersion && !cachedCheckError && !activeCheck?.installVersion && !activeCheck?.controller.signal.aborted) {
      showCachedUpdate(readyVersion)
    } else {
      publish(state.phase === 'downloading' ? state : { phase: 'checking' }, false)
    }
    if (openDialog) showDialog(getWindow())

    if (activeCheck) {
      activeCheck.announce = false
      if (activeCheck.controller.signal.aborted) {
        queuedManualCheck = getWindow
      } else {
        activeCheck.automatic = false
        if (installVersion) activeCheck.installVersion = installVersion
      }
      return
    }
  }

  const check: UpdateCheck = { automatic, announce: automatic, controller: new AbortController(), installVersion }
  activeCheck = check
  const { signal } = check.controller
  let version: string | undefined
  try {
    // These builds have no Developer ID shared across releases. Squirrel.Mac
    // rejects the next ad-hoc signature even when the download is intact.
    const dmg = isMacDmgUpdatable()
    if (process.platform === 'darwin' && !dmg) throw new Error('Unsupported macOS build')
    const portable = dmg || isPortableUpdatable()
    const autoUpdater = getUpdater()
    const mode = dmg ? 'mac-dmg' : portable ? 'win-portable' : 'auto-updater'
    log.info(`[updates] check started mode=${mode} automatic=${check.automatic} install=${Boolean(check.installVersion)}`)
    const release = portable
      ? await checkPortableUpdate(candidate => autoUpdater.currentVersion.compare(candidate) < 0, signal, dmg ? 'dmg' : 'zip')
      : undefined
    const result = portable ? undefined : await autoUpdater.checkForUpdates()
    // electron-updater can cancel a download, but its metadata check has no cancellation API.
    if (signal.aborted || state.phase === 'installing') return
    if (!portable && !result) throw new Error('Update check returned no result')
    version = release?.version ?? (result?.isUpdateAvailable ? result.updateInfo.version : undefined)
    if (!version) {
      readyVersion = undefined
      openedMacVersion = undefined
      log.info(`[updates] check result mode=${mode} status=current`)
      publish({ phase: 'current' }, check.automatic)
      return
    }
    if (check.automatic && isIgnoredVersion(version)) {
      log.info(`[updates] check result mode=${mode} status=ignored version=${version}`)
      return
    }
    const updaterReleaseNotes = result?.updateInfo?.releaseNotes
    if (readyVersion === version) {
      log.info(`[updates] check result mode=${mode} status=cached version=${version} install=${check.installVersion === version}`)
      // Consent covers only the version shown before the final check.
      if (check.installVersion === version) {
        await installReadyUpdate(version, release)
      } else {
        loadReleaseNotes(version, updaterReleaseNotes)
        if (state.phase === 'checking' || (state.phase === 'error' && state.stage === 'check')) {
          publish(readyState(version), check.automatic)
        } else if (check.announce && state.phase === 'idle') {
          publish(readyState(version), true)
          showDialog(getWindow())
        }
      }
      return
    }

    readyVersion = undefined
    openedMacVersion = undefined
    loadReleaseNotes(version, updaterReleaseNotes)
    log.info(`[updates] download started mode=${mode} version=${version}`)
    publish({ phase: 'downloading', version, progress: null }, check.automatic)
    if (release) {
      const download = await downloadPortableUpdate(release, progress => {
        if (state.phase === 'downloading') publish({ ...state, progress })
      }, signal)
      discardUnprotectedDownload(portableDownload)
      portableDownload = download
      automaticMacInstall = dmg && await canInstallMacUpdate()
    } else {
      const cancellation = result?.cancellationToken
      signal.addEventListener('abort', () => cancellation?.cancel(), { once: true })
      await autoUpdater.downloadUpdate(cancellation)
    }
    readyVersion = version
    log.info(`[updates] download verified mode=${mode} version=${version}`)
    if (signal.aborted) return
    publish(readyState(version), check.automatic)
    if (check.announce) showDialog(getWindow())
  } catch (error) {
    if (signal.aborted) return
    log.warn(`[updates] update failed stage=${version ? 'download' : 'check'} error=${describeUpdateError(error)}`)
    if (version) {
      publish({ phase: 'error', stage: 'download', version }, check.automatic)
    } else if (!readyVersion || state.phase === 'checking') {
      const keepCachedDmg = isMacDmgUpdatable() && Boolean(readyVersion) &&
        (check.installVersion === readyVersion || state.phase === 'checking')
      publish(
        keepCachedDmg ? { phase: 'error', stage: 'check', cached: true } : { phase: 'error', stage: 'check' },
        check.automatic
      )
    }
  } finally {
    activeCheck = undefined
    const manual = queuedManualCheck
    queuedManualCheck = undefined
    if (manual) void runCheck(manual, { openDialog: false })
  }
}

export const checkUpdates = (win: BrowserWindow | null): void => {
  void runCheck(() => win)
}

ipcMain.on('mt::check-for-update', ({ sender }) => {
  void runCheck(() => BrowserWindow.fromWebContents(sender))
})

ipcMain.on('mt::update-install', (_event, version: string) => {
  if (state.phase !== 'ready' && !(state.phase === 'error' && state.stage === 'install')) return
  if (!version || state.version !== version || readyVersion !== version) return
  void runCheck(() => null, { openDialog: false, installVersion: version })
})

const getUpdateActivity = (): UpdateActivity => {
  if (activeCheck?.automatic && state.phase === 'downloading') return 'downloading'
  if (readyVersion) return 'ready'
  return activeCheck?.automatic && !activeCheck.controller.signal.aborted ? 'checking' : null
}

export const startAutomaticUpdateChecks = (getWindow: GetWindow, preferences: UpdatePreferences): void => {
  if (initialized) return
  initialized = true
  startUpdateAdvertisements(next => {
    advertisement = next
    for (const listener of listeners) listener.send('mt::update-advertisement', next)
  })
  automaticUpdates = preferences.getItem<boolean>('automaticUpdates')
  ignoredVersion = preferences.getItem<string>('ignoredUpdateVersion')

  const check = (): void => { void runCheck(getWindow, { automatic: true }) }
  const startTimer = (startup = false): void => {
    if (!isUpdatable()) return
    timer = setInterval(check, CHECK_INTERVAL_MS)
    if (!startup) {
      check()
      return
    }
    if (activeCheck || updater) return
    const ready = () => {
      cancelInitialCheck?.()
      check()
    }
    const fallback = setTimeout(ready, WINDOW_READY_TIMEOUT_MS)
    ipcMain.once('mt::window-initialized', ready)
    cancelInitialCheck = () => {
      clearTimeout(fallback)
      ipcMain.off('mt::window-initialized', ready)
      cancelInitialCheck = undefined
    }
  }
  const onPreferencesChanged = (patch: UserPreferencesPatch): void => {
    if (patch.ignoredUpdateVersion !== undefined) ignoredVersion = patch.ignoredUpdateVersion
    if (patch.automaticUpdates === undefined || patch.automaticUpdates === automaticUpdates) return

    automaticUpdates = patch.automaticUpdates
    if (automaticUpdates) {
      startTimer()
    } else {
      cancelInitialCheck?.()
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
    cancelInitialCheck?.()
    clearInterval(timer)
    timer = undefined
    queuedManualCheck = undefined
    activeCheck?.controller.abort()
    releaseNotesController?.abort()
    releaseNotesController = undefined
  })
  if (isMacDmgUpdatable()) void cleanupExpiredMacUpdates()
  if (isMacDmgUpdatable() || isPortableUpdatable()) {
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
      if (pendingPortableInstall) {
        ipcMain.emit('license-mark-update-pending')
        pendingPortableInstall.apply()
      }
      discardUnprotectedDownload(portableDownload)
    })
  }
  if (automaticUpdates) startTimer(true)
}
