import { EventEmitter } from 'node:events'
import { app, ipcMain, type BrowserWindow } from 'electron'
import log from 'electron-log'
import type { UserPreferences, UserPreferencesPatch } from '@shared/types/preferences'
import type * as DesktopUpdates from '../../../src/main/updates'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { updater, portable, isUpdatable, quit, handle } = vi.hoisted(() => ({
  isUpdatable: vi.fn(),
  quit: vi.fn(),
  handle: vi.fn(),
  portable: {
    dmg: vi.fn(),
    canInstall: vi.fn(),
    prepareMac: vi.fn(),
    cleanupMac: vi.fn(),
    open: vi.fn(),
    invalidArchive: class PortableArchiveInvalidError extends Error {},
    isUpdatable: vi.fn(),
    check: vi.fn(),
    download: vi.fn(),
    prepare: vi.fn(),
    discard: vi.fn()
  },
  updater: {
    allowPrerelease: true,
    autoDownload: true,
    autoInstallOnAppQuit: true,
    on: vi.fn(),
    checkForUpdates: vi.fn(),
    downloadUpdate: vi.fn(),
    quitAndInstall: vi.fn()
  }
}))
vi.mock('../../../src/main/utils/loadUpdater', () => ({ loadUpdater: () => updater }))
vi.mock('../../../src/main/updateAdvertisement', () => ({ startUpdateAdvertisements: vi.fn() }))
vi.mock('electron', async() => {
  const { EventEmitter } = await import('node:events')
  return { app: Object.assign(new EventEmitter(), { quit }), ipcMain: Object.assign(new EventEmitter(), { handle }), BrowserWindow: {} }
})
vi.mock('electron-log', () => ({ default: { info: vi.fn(), warn: vi.fn() } }))
vi.mock('../../../src/main/utils/isUpdatable', () => ({
  isUpdatable,
  isMacDmgUpdatable: portable.dmg,
  isPortableUpdatable: portable.isUpdatable
}))
vi.mock('../../../src/main/macUpdate', () => ({
  canInstallMacUpdate: portable.canInstall,
  prepareMacInstall: portable.prepareMac
}))
vi.mock('../../../src/main/portableUpdates', () => ({
  PortableArchiveInvalidError: portable.invalidArchive,
  checkPortableUpdate: portable.check,
  cleanupExpiredMacUpdates: portable.cleanupMac,
  downloadPortableUpdate: portable.download,
  openMacUpdate: portable.open,
  preparePortableInstall: portable.prepare,
  discardPortableFiles: portable.discard
}))

const interval = 20 * 60 * 1000
const send = vi.fn()
const sender = Object.assign(new EventEmitter(), { send })
const win = { isDestroyed: () => false, webContents: sender } as unknown as BrowserWindow
const available = (version: string) => ({ isUpdateAvailable: true, updateInfo: { version } })
const listen = (): void => { ipcMain.emit('mt::update-listen', { sender }) }
let updates: typeof DesktopUpdates
const updaterEvents = new EventEmitter()
const savedPreferences = { automaticUpdates: true, ignoredUpdateVersion: '' }
const preferences = {
  getItem: <T>(key: string): T => savedPreferences[key as keyof typeof savedPreferences] as T,
  update: vi.fn<Parameters<typeof DesktopUpdates.startAutomaticUpdateChecks>[1]['update']>()
}
const startAutomatic = (getWindow = (): BrowserWindow | null => win): void => {
  updates.startAutomaticUpdateChecks(getWindow, preferences)
  ipcMain.emit('mt::window-initialized')
}
const updatePreferences = (patch: UserPreferencesPatch): void => {
  Object.assign(savedPreferences, patch)
  ipcMain.emit('broadcast-preferences-changed', patch)
}
const invokeIgnore = (version: string): unknown => {
  const call = handle.mock.calls.find(([channel]) => channel === 'mt::update-ignore')
  return call?.[1]({ sender }, version)
}

describe('desktop updates', () => {
  beforeEach(async() => {
    vi.useFakeTimers()
    vi.resetModules()
    vi.resetAllMocks()
    vi.stubGlobal('process', Object.create(process, { platform: { value: 'win32' } }))
    ipcMain.removeAllListeners()
    sender.removeAllListeners()
    updaterEvents.removeAllListeners()
    updater.on.mockImplementation((event, callback) => updaterEvents.on(event, callback))
    isUpdatable.mockReturnValue(true)
    portable.isUpdatable.mockReturnValue(false)
    updater.checkForUpdates.mockResolvedValue({ isUpdateAvailable: false })
    updater.downloadUpdate.mockResolvedValue([])
    Object.assign(savedPreferences, { automaticUpdates: true, ignoredUpdateVersion: '' })
    preferences.update.mockImplementation(patch => {
      updatePreferences(patch as UserPreferencesPatch)
      return { status: 'persisted', preferences: savedPreferences as UserPreferences }
    })
    updates = await import('../../../src/main/updates')
    listen()
    send.mockClear()
  })

  afterEach(() => {
    app.emit('will-quit', {} as Electron.Event)
    app.removeAllListeners('will-quit')
    app.removeAllListeners('quit')
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('initializes the updater once after the first editor, without installing on normal exit', async() => {
    updates.startAutomaticUpdateChecks(() => win, preferences)
    expect(updater.on).not.toHaveBeenCalled()
    expect(updater.checkForUpdates).not.toHaveBeenCalled()
    ipcMain.emit('mt::window-initialized')
    ipcMain.emit('mt::window-initialized')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updater.checkForUpdates).toHaveBeenCalledOnce()
    expect(updater.on).toHaveBeenCalledTimes(2)
    expect(updater.allowPrerelease).toBe(false)
    expect(updater.autoInstallOnAppQuit).toBe(false)
    expect(updater.autoDownload).toBe(false)
  })

  it('does not wait for the editor or repeat an early manual check', async() => {
    updates.startAutomaticUpdateChecks(() => win, preferences)
    updates.checkUpdates(win)
    expect(updater.checkForUpdates).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(0)
    ipcMain.emit('mt::window-initialized')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(updater.checkForUpdates).toHaveBeenCalledOnce()
  })

  it.each(['timeout', 'quit', 'disable'])('handles startup without an editor on %s', async reason => {
    updates.startAutomaticUpdateChecks(() => win, preferences)
    if (reason === 'quit') app.emit('will-quit', {} as Electron.Event)
    if (reason === 'disable') updatePreferences({ automaticUpdates: false })
    await vi.advanceTimersByTimeAsync(60_000)
    ipcMain.emit('mt::window-initialized')
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(reason === 'timeout' ? 1 : 0)
  })

  it('retries silent checks on the timer, stopping on quit', async() => {
    updater.checkForUpdates.mockRejectedValueOnce(new Error('offline'))
    startAutomatic()
    startAutomatic()
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
    expect(send.mock.calls.some(call => call[2] === true)).toBe(false)
    app.emit('will-quit', {} as Electron.Event)
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
  })

  it('skips scheduled checks on unsupported installations', async() => {
    isUpdatable.mockReturnValue(false)
    startAutomatic()
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.checkForUpdates).not.toHaveBeenCalled()
  })

  it('shows an ongoing check immediately and allows retry after a network error', async() => {
    updater.checkForUpdates.mockRejectedValueOnce(new Error('offline'))
    startAutomatic()
    updates.checkUpdates(win)
    expect(send).toHaveBeenCalledWith('mt::update-state', { phase: 'checking' }, true)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', stage: 'check' })
    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'current' })
  })

  it('shares live progress with manual checks and newly opened windows', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.1'))
    updater.downloadUpdate.mockImplementation(() => new Promise(resolve => setTimeout(resolve, interval + 1)))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.downloadUpdate).toHaveBeenCalledOnce()
    expect(send.mock.calls.some(call => call[2] === true)).toBe(false)

    const progress = { transferred: 20, total: 100, bytesPerSecond: 7 }
    updaterEvents.emit('download-progress', progress)
    const downloading = { phase: 'downloading', version: '1.1', progress }
    updates.checkUpdates(win)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', downloading, true)
    const second = Object.assign(new EventEmitter(), { send: vi.fn() })
    ipcMain.emit('mt::update-listen', { sender: second })
    expect(second.send).toHaveBeenCalledWith('mt::update-state', downloading, false)
    ipcMain.emit('mt::update-background', { sender })
    await vi.advanceTimersByTimeAsync(interval + 1)
    expect(updater.checkForUpdates).toHaveBeenCalledOnce()
    expect(updater.downloadUpdate).toHaveBeenCalledOnce()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.1' })
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('offers a prefetched version once, even when the renderer starts after the download', async() => {
    sender.emit('destroyed')
    updater.checkForUpdates.mockResolvedValue(available('1.2'))
    startAutomatic(() => null)
    await vi.advanceTimersByTimeAsync(0)
    listen()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.2' }, true)
    send.mockClear()
    await vi.advanceTimersByTimeAsync(interval)
    expect(send).not.toHaveBeenCalled()
    expect(updater.downloadUpdate).toHaveBeenCalledOnce()

    updater.checkForUpdates.mockResolvedValue(available('1.3'))
    await vi.advanceTimersByTimeAsync(interval)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.3' }, true)
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('skips intermediate releases published while the restart prompt stays open', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.0.1'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    updater.checkForUpdates.mockResolvedValue(available('1.0.5'))
    ipcMain.emit('mt::update-install', { sender }, '1.0.1')
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'checking' })
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.0.5' })

    ipcMain.emit('mt::update-install', { sender }, '1.0.1')
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
    ipcMain.emit('mt::update-install', { sender }, '1.0.5')
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.downloadUpdate).toHaveBeenCalledTimes(2)
    expect(updater.quitAndInstall).toHaveBeenCalledOnce()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'installing', version: '1.0.5' })
  })

  it('refreshes a cached installer on manual checks even with automatic updates enabled', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.0.1'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    updater.checkForUpdates.mockResolvedValue(available('1.0.2'))
    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.0.2' })
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('does not restart in the background if the user hides the final check', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.0.1'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    ipcMain.emit('mt::update-install', { sender }, '1.0.1')
    ipcMain.emit('mt::update-background', { sender })
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.0.1' })
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('does not install an unverified or withdrawn release', async() => {
    updater.checkForUpdates.mockResolvedValueOnce(available('1.0.1')).mockRejectedValueOnce(new Error('offline'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    ipcMain.emit('mt::update-install', { sender }, '1.0.1')
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', stage: 'check' })
    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'current' })
    ipcMain.emit('mt::update-install', { sender }, '1.0.1')
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('allows retry after a failed download and installs only the confirmed, ready version', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.4'))
    updater.downloadUpdate.mockRejectedValueOnce(new Error('connection reset'))
    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', stage: 'download', version: '1.4' })
    ipcMain.emit('mt::update-install', { sender }, '1.4')
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    ipcMain.emit('mt::update-install', { sender }, '1.3')
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
    ipcMain.emit('mt::update-install', { sender }, '1.4')
    ipcMain.emit('mt::update-install', { sender }, '1.4')
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.quitAndInstall).toHaveBeenCalledOnce()
    updaterEvents.emit('error', new Error('installer failed'))
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', stage: 'install', version: '1.4' })
    ipcMain.emit('mt::update-install', { sender }, '1.4')
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.quitAndInstall).toHaveBeenCalledTimes(2)
    expect(updater.downloadUpdate).toHaveBeenCalledTimes(2)
  })

  it('opens the confirmed Mac DMG without quitting or handing the update to Squirrel', async() => {
    vi.stubGlobal('process', Object.create(process, { platform: { value: 'darwin' } }))
    portable.dmg.mockReturnValue(true)
    const release = { version: '0.30.25', archive: 'autumnmark-mac-arm64-0.30.25.dmg' }
    const download = { directory: 'download', archivePath: 'download/' + release.archive }
    portable.check.mockResolvedValue(release)
    portable.download.mockResolvedValue(download)
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    expect(portable.check).toHaveBeenCalledWith(expect.any(Function), expect.anything(), 'dmg')
    expect(portable.open).not.toHaveBeenCalled()
    const ready = { phase: 'ready', version: release.version, installer: 'dmg' }
    expect(portable.cleanupMac).toHaveBeenCalledOnce()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', ready, true)
    ipcMain.emit('mt::update-install', { sender }, release.version)
    await vi.advanceTimersByTimeAsync(0)
    expect(portable.open).toHaveBeenCalledWith(download, release)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { ...ready, opened: true })
    // Reopening re-verifies the latest release and opens again.
    ipcMain.emit('mt::update-install', { sender }, release.version)
    await vi.advanceTimersByTimeAsync(0)
    expect(portable.open).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { ...ready, opened: true })
    portable.open.mockRejectedValueOnce(new portable.invalidArchive())
    ipcMain.emit('mt::update-install', { sender }, release.version)
    await vi.advanceTimersByTimeAsync(0)
    expect(portable.discard).toHaveBeenCalledWith(download.directory)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', expect.objectContaining({ phase: 'error', stage: 'download' }))
    expect(updater.checkForUpdates).not.toHaveBeenCalled()
    expect(updater.downloadUpdate).not.toHaveBeenCalled()
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
    expect(quit).not.toHaveBeenCalled()
  })

  describe('macOS in-place installation', () => {
    const version = '0.30.34'
    const release = { version, archive: 'autumnmark-mac-arm64-' + version + '.dmg' }
    const download = { directory: 'download', archivePath: 'download/' + release.archive }
    const install = async(): Promise<void> => {
      ipcMain.emit('mt::update-install', { sender }, version)
      await vi.advanceTimersByTimeAsync(0)
    }

    beforeEach(async() => {
      portable.dmg.mockReturnValue(true)
      portable.canInstall.mockResolvedValue(true)
      portable.check.mockResolvedValue(release)
      portable.download.mockResolvedValue(download)
      startAutomatic()
      await vi.advanceTimersByTimeAsync(0)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version }, true)
    })

    it('prepares only after rechecking, cancels on veto and applies only on confirmed quit', async() => {
      const apply = vi.fn()
      const cancel = vi.fn()
      portable.prepareMac.mockResolvedValue({ apply, cancel })
      portable.check.mockRejectedValueOnce(new Error('offline'))
      await install()
      expect(portable.prepareMac).not.toHaveBeenCalled()
      updates.checkUpdates(win)
      await vi.advanceTimersByTimeAsync(0)
      await install()
      expect(portable.prepareMac).toHaveBeenCalledWith(download, release, expect.any(AbortSignal))
      expect(quit).toHaveBeenCalledOnce()
      ipcMain.emit('app-quit-canceled')
      expect(cancel).toHaveBeenCalledOnce()
      expect(apply).not.toHaveBeenCalled()
      await install()
      app.emit('quit', {} as Electron.Event, 0)
      expect(apply).toHaveBeenCalledOnce()
      expect(portable.discard).toHaveBeenCalledWith(download.directory)
    })

    it('requires a second click to open the verified image after staging fails', async() => {
      portable.prepareMac.mockRejectedValueOnce(new Error('permission denied'))
      await install()
      expect(quit).not.toHaveBeenCalled()
      expect(portable.open).not.toHaveBeenCalled()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version, installer: 'dmg' })
      await install()
      expect(portable.open).toHaveBeenCalledWith(download, release)
      expect(portable.download).toHaveBeenCalledOnce()
    })

    it('discards a changed disk image without offering to open it', async() => {
      portable.prepareMac.mockRejectedValueOnce(new portable.invalidArchive())
      await install()
      expect(portable.discard).toHaveBeenCalledWith(download.directory)
      expect(portable.open).not.toHaveBeenCalled()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', expect.objectContaining({ stage: 'download' }))
    })
  })

  describe('macOS DMG lifecycle and verification invariants', () => {
    const release25 = { version: '0.30.25', archive: 'autumnmark-mac-arm64-0.30.25.dmg', checksum: 'a'.repeat(64) }
    const release26 = { version: '0.30.26', archive: 'autumnmark-mac-arm64-0.30.26.dmg', checksum: 'b'.repeat(64) }
    const download25 = { directory: 'mac-dir-25', archivePath: 'mac-dir-25/' + release25.archive, checksum: release25.checksum }
    const download26 = { directory: 'mac-dir-26', archivePath: 'mac-dir-26/' + release26.archive, checksum: release26.checksum }

    beforeEach(async() => {
      vi.stubGlobal('process', Object.create(process, { platform: { value: 'darwin' } }))
      portable.dmg.mockReturnValue(true)
      portable.check.mockResolvedValue(release25)
      portable.download.mockResolvedValue(download25)
      portable.open.mockResolvedValue(undefined)
      startAutomatic()
      await vi.advanceTimersByTimeAsync(0)
    })

    it('discards an un-handed-off DMG on quit, but protects one once opening starts or succeeds', async() => {
      // Un-handed-off DMG is removed on quit.
      app.emit('quit', {} as Electron.Event, 0)
      expect(portable.discard).toHaveBeenCalledExactlyOnceWith(download25.directory)
    })

    it('protects a DMG from quit while openMacUpdate is still pending and from replacement downloads', async() => {
      let finishOpen!: () => void
      portable.open.mockImplementationOnce(() => new Promise<void>(resolve => { finishOpen = resolve }))

      ipcMain.emit('mt::update-install', { sender }, release25.version)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.open).toHaveBeenCalledOnce()

      // Quitting before openPath resolves must NOT delete the DMG.
      app.emit('quit', {} as Electron.Event, 0)
      expect(portable.discard).not.toHaveBeenCalled()

      finishOpen()
      await vi.advanceTimersByTimeAsync(0)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'ready', version: release25.version, installer: 'dmg', opened: true
      })

      // Downloading a newer version later must NOT delete the previously handed-off DMG.
      portable.check.mockResolvedValueOnce(release26)
      portable.download.mockResolvedValueOnce(download26)
      updates.checkUpdates(win)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.discard).not.toHaveBeenCalled()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'ready', version: release26.version, installer: 'dmg'
      })
    })

    it('keeps the cached DMG on network verification failure, refuses offline open, and reuses it after recovery', async() => {
      portable.check.mockRejectedValueOnce(new Error('offline'))
      ipcMain.emit('mt::update-install', { sender }, release25.version)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.open).not.toHaveBeenCalled()
      expect(portable.discard).not.toHaveBeenCalled()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'error', stage: 'check', installer: 'dmg', cached: true
      })

      // Still offline on retry -> remains in cached verification error, never opens.
      portable.check.mockRejectedValueOnce(new Error('still offline'))
      updates.checkUpdates(win)
      await vi.advanceTimersByTimeAsync(0)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'error', stage: 'check', installer: 'dmg', cached: true
      })
      expect(portable.open).not.toHaveBeenCalled()

      // Network recovers with the same release -> ready without re-downloading, then opens on confirm.
      portable.check.mockResolvedValue(release25)
      updates.checkUpdates(win)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.download).toHaveBeenCalledOnce()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'ready', version: release25.version, installer: 'dmg'
      })

      ipcMain.emit('mt::update-install', { sender }, release25.version)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.download).toHaveBeenCalledOnce()
      expect(portable.open).toHaveBeenCalledExactlyOnceWith(download25, release25)
    })

    it('never opens a withdrawn release, bad manifest, or canceled background check, and requires re-confirmation for a newer version', async() => {
      // Hiding the dialog cancels the install intent.
      portable.check.mockImplementationOnce(() => new Promise(resolve => setTimeout(() => resolve(release25), 50)))
      ipcMain.emit('mt::update-install', { sender }, release25.version)
      ipcMain.emit('mt::update-background', { sender })
      await vi.advanceTimersByTimeAsync(50)
      expect(portable.open).not.toHaveBeenCalled()

      // Clicking install while a background check is in flight reuses it and requires re-confirmation on a newer release.
      let resolveBackgroundCheck!: (value: typeof release26) => void
      portable.check.mockImplementationOnce(() => new Promise(resolve => {
        resolveBackgroundCheck = resolve
      }))
      portable.download.mockResolvedValueOnce(download26)
      await vi.advanceTimersByTimeAsync(interval)
      ipcMain.emit('mt::update-install', { sender }, release25.version)
      resolveBackgroundCheck(release26)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.open).not.toHaveBeenCalled()
      expect(portable.discard).toHaveBeenCalledWith(download25.directory)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'ready', version: release26.version, installer: 'dmg'
      })

      // Withdrawn release clears readiness and never opens.
      portable.check.mockResolvedValueOnce(null)
      ipcMain.emit('mt::update-install', { sender }, release26.version)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.open).not.toHaveBeenCalled()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'current' })
    })

    it('logs updater open/check failures without leaking local file paths or raw error causes', async() => {
      const openError = Object.assign(new Error('Failed to open /Users/alice/private/autumnmark.dmg'), {
        code: 'EACCES',
        cause: new Error('/Users/alice/private/cause')
      })
      portable.open.mockRejectedValueOnce(openError)
      ipcMain.emit('mt::update-install', { sender }, release25.version)
      await vi.advanceTimersByTimeAsync(0)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', {
        phase: 'error', stage: 'install', version: release25.version, installer: 'dmg'
      })
      const warnings = vi.mocked(log.warn).mock.calls.flat().map(String).join('\n')
      expect(warnings).toContain('[updates] install failed error=Error (EACCES)')
      expect(warnings).not.toContain('/Users/alice')
    })
  })

  it('uses the portable archive and only applies it after a confirmed quit', async() => {
    portable.isUpdatable.mockReturnValue(true)
    const release = { version: '0.25.0' }
    const download = { directory: 'download', archivePath: 'download/portable.zip' }
    const cancel = vi.fn()
    const apply = vi.fn()
    const progress = { transferred: 20, total: 100, bytesPerSecond: 7 }
    portable.check.mockResolvedValue(release)
    portable.download.mockImplementation(async(_release, report) => {
      report(progress)
      return download
    })
    portable.prepare.mockResolvedValue({ cancel, apply })

    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenCalledWith('mt::update-state', { phase: 'downloading', version: release.version, progress })
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', installer: 'portable', version: release.version }, true)
    expect(updater.checkForUpdates).not.toHaveBeenCalled()
    expect(updater.downloadUpdate).not.toHaveBeenCalled()

    ipcMain.emit('mt::update-install', { sender }, release.version)
    await vi.advanceTimersByTimeAsync(0)
    expect(portable.prepare).toHaveBeenCalledWith(download, release, expect.any(AbortSignal))
    expect(quit).toHaveBeenCalledOnce()
    expect(apply).not.toHaveBeenCalled()
    ipcMain.emit('app-quit-canceled')
    expect(cancel).toHaveBeenCalledOnce()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', installer: 'portable', version: release.version })

    ipcMain.emit('mt::update-install', { sender }, release.version)
    await vi.advanceTimersByTimeAsync(0)
    app.emit('quit', {} as Electron.Event, 0)
    expect(apply).toHaveBeenCalledOnce()
    expect(portable.discard).toHaveBeenCalledWith(download.directory)
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  describe('portable installation lifecycle', () => {
    const version = '1.4.0'
    const download = { directory: 'download', archivePath: 'download/portable.zip', checksum: 'sha256' }
    const install = (): void => { ipcMain.emit('mt::update-install', { sender }, version) }
    const prepared = { cancel: vi.fn(), apply: vi.fn() }
    const delayedPreparation = () => new Promise(resolve => setTimeout(() => resolve(prepared), 50))

    beforeEach(async() => {
      portable.isUpdatable.mockReturnValue(true)
      portable.check.mockResolvedValue({ version })
      portable.download.mockResolvedValue(download)
      portable.prepare.mockResolvedValue(prepared)
      startAutomatic()
      await vi.advanceTimersByTimeAsync(0)
    })

    it('redownloads the same release after losing the cached ZIP', async() => {
      portable.prepare.mockRejectedValueOnce(new portable.invalidArchive())
      install()
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.discard).toHaveBeenCalledWith(download.directory)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', installer: 'portable', stage: 'download', version })
      expect(quit).not.toHaveBeenCalled()

      const replacement = { ...download, directory: 'new', archivePath: 'new/portable.zip' }
      portable.download.mockResolvedValueOnce(replacement)
      updates.checkUpdates(win)
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.download).toHaveBeenCalledTimes(2)
      install()
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.prepare).toHaveBeenLastCalledWith(replacement, { version }, expect.any(AbortSignal))
      expect(quit).toHaveBeenCalledOnce()
    })

    it('uses a pending background check to replace a stale ZIP before staging', async() => {
      const replacement = { ...download, directory: 'new', archivePath: 'new/portable.zip' }
      portable.download.mockResolvedValueOnce(replacement)
      portable.check.mockImplementationOnce(() => new Promise(resolve => {
        setTimeout(() => resolve({ version: '1.5.0' }), 50)
      }))
      await vi.advanceTimersByTimeAsync(interval)
      install()
      await vi.advanceTimersByTimeAsync(50)
      expect(portable.check).toHaveBeenCalledTimes(2)
      expect(portable.prepare).not.toHaveBeenCalled()
      expect(portable.discard).toHaveBeenCalledWith(download.directory)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', installer: 'portable', version: '1.5.0' })
      portable.check.mockResolvedValue({ version: '1.5.0' })
      ipcMain.emit('mt::update-install', { sender }, '1.5.0')
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.prepare).toHaveBeenCalledWith(replacement, { version: '1.5.0' }, expect.any(AbortSignal))
      expect(quit).toHaveBeenCalledOnce()
    })

    it('keeps the valid ZIP on an installation error', async() => {
      portable.prepare.mockRejectedValueOnce(new Error('No disk space'))
      install()
      await vi.advanceTimersByTimeAsync(0)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', installer: 'portable', stage: 'install', version })
      expect(portable.discard).not.toHaveBeenCalled()
      install()
      await vi.advanceTimersByTimeAsync(0)
      expect(portable.download).toHaveBeenCalledOnce()
      expect(portable.prepare).toHaveBeenCalledTimes(2)
      expect(quit).toHaveBeenCalledOnce()
    })

    it('discards a canceled preparation even when it finishes after a retry', async() => {
      const retry = { cancel: vi.fn(), apply: vi.fn() }
      portable.prepare.mockImplementationOnce(delayedPreparation).mockResolvedValueOnce(retry)
      install()
      await vi.advanceTimersByTimeAsync(0)
      ipcMain.emit('app-quit-canceled')
      expect(portable.prepare.mock.calls[0][2].aborted).toBe(true)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', installer: 'portable', version })
      expect(quit).not.toHaveBeenCalled()
      install()
      await vi.advanceTimersByTimeAsync(50)
      expect(quit).toHaveBeenCalledOnce()
      expect(prepared.cancel).toHaveBeenCalledOnce()
      expect(portable.discard).not.toHaveBeenCalled()
      app.emit('quit', {} as Electron.Event, 0)
      expect(prepared.apply).not.toHaveBeenCalled()
      expect(retry.apply).toHaveBeenCalledOnce()
    })

    it('does not quit or drop a retryable download on a late failure after canceling', async() => {
      portable.prepare.mockImplementationOnce(() => new Promise((_resolve, reject) => {
        setTimeout(() => reject(new portable.invalidArchive()), 50)
      }))
      install()
      await vi.advanceTimersByTimeAsync(0)
      ipcMain.emit('app-quit-canceled')
      await vi.advanceTimersByTimeAsync(50)
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', installer: 'portable', version })
      expect(quit).not.toHaveBeenCalled()
      expect(portable.discard).not.toHaveBeenCalled()
    })

    it('cancels staging and allows retry if Electron cannot initiate quit', async() => {
      quit.mockImplementationOnce(() => { throw new Error('Quit failed') })
      install()
      await vi.advanceTimersByTimeAsync(0)
      expect(prepared.cancel).toHaveBeenCalledOnce()
      expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'error', installer: 'portable', stage: 'install', version })
      app.emit('quit', {} as Electron.Event, 0)
      expect(prepared.apply).not.toHaveBeenCalled()
    })

    it('waits for interrupted staging to finish before continuing a manual quit', async() => {
      portable.prepare.mockImplementationOnce(delayedPreparation)
      install()
      await vi.advanceTimersByTimeAsync(0)
      const preventDefault = vi.fn()
      app.emit('will-quit', { preventDefault } as unknown as Electron.Event)
      expect(preventDefault).toHaveBeenCalledOnce()
      expect(portable.prepare.mock.calls[0][2].aborted).toBe(true)
      expect(quit).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(50)
      expect(prepared.cancel).toHaveBeenCalledOnce()
      expect(quit).toHaveBeenCalledOnce()
      app.emit('quit', {} as Electron.Event, 0)
      expect(prepared.apply).not.toHaveBeenCalled()
      expect(portable.discard).toHaveBeenCalledWith(download.directory)
    })
  })

  it('starts with the persisted automatic update preference and reacts to subsequent changes', async() => {
    savedPreferences.automaticUpdates = false
    startAutomatic()
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.checkForUpdates).not.toHaveBeenCalled()

    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.checkForUpdates).toHaveBeenCalledOnce()
    updatePreferences({ automaticUpdates: true })
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(3)
  })

  it('drops results from a disabled background check and runs a queued manual check', async() => {
    updater.checkForUpdates.mockImplementationOnce(() => new Promise(resolve => {
      setTimeout(() => resolve(available('1.2.0')), 100)
    }))
    startAutomatic()
    updatePreferences({ automaticUpdates: false })
    updates.checkUpdates(win)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'checking' }, true)

    await vi.advanceTimersByTimeAsync(100)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
    expect(updater.downloadUpdate).not.toHaveBeenCalled()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'current' })
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
  })

  it('cancels a background download without a failure prompt when automatic updates are disabled', async() => {
    let rejectDownload: (error: Error) => void
    const cancellationToken = { cancel: vi.fn(() => rejectDownload(new Error('canceled'))) }
    updater.checkForUpdates.mockResolvedValue({ ...available('1.2.0'), cancellationToken })
    updater.downloadUpdate.mockImplementationOnce(() => new Promise((_resolve, reject) => {
      rejectDownload = reject
    }))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.downloadUpdate).toHaveBeenCalledWith(cancellationToken)

    updatePreferences({ automaticUpdates: false })
    await vi.advanceTimersByTimeAsync(0)
    expect(cancellationToken.cancel).toHaveBeenCalledOnce()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'idle' })
    expect(send.mock.calls.some(call => call[2] === true)).toBe(false)
  })

  it('keeps a background download going once the user has checked manually', async() => {
    const cancellationToken = { cancel: vi.fn() }
    updater.checkForUpdates.mockResolvedValue({ ...available('1.2.0'), cancellationToken })
    updater.downloadUpdate.mockImplementationOnce(() => new Promise(resolve => {
      setTimeout(() => resolve([]), 100)
    }))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    updates.checkUpdates(win)
    updatePreferences({ automaticUpdates: false })

    await vi.advanceTimersByTimeAsync(100)
    expect(cancellationToken.cancel).not.toHaveBeenCalled()
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.2.0' })
  })

  it('hides a prefetched installer on disable and reopens it on manual check', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.2.0'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    updatePreferences({ automaticUpdates: false })
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'idle' })

    updates.checkUpdates(win)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.2.0' }, true)
    expect(updater.downloadUpdate).toHaveBeenCalledOnce()
  })

  it('can check for a newer installer manually while automatic updates are disabled', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.2.0'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    updatePreferences({ automaticUpdates: false })
    updater.checkForUpdates.mockResolvedValue(available('1.3.0'))
    updates.checkUpdates(win)
    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.3.0' })
    expect(updater.downloadUpdate).toHaveBeenCalledTimes(2)
  })

  it('offers a prefetched installer again after automatic updates are re-enabled', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.2.0'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    updatePreferences({ automaticUpdates: false })
    updatePreferences({ automaticUpdates: true })

    await vi.advanceTimersByTimeAsync(0)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.2.0' }, true)
    expect(updater.downloadUpdate).toHaveBeenCalledOnce()
  })

  it('saves an ignored version and allows installing it from a manual check', async() => {
    updater.checkForUpdates.mockResolvedValue(available('1.2.0'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    expect(invokeIgnore('1.1.0')).toBe('stale')
    preferences.update.mockReturnValueOnce({ status: 'failed', reason: 'storage-unavailable' })
    expect(invokeIgnore('1.2.0')).toBe('failed')
    expect(invokeIgnore('1.2.0')).toBe('ignored')
    expect(savedPreferences.ignoredUpdateVersion).toBe('1.2.0')
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'idle' })
    send.mockClear()
    await vi.advanceTimersByTimeAsync(interval)
    expect(send).not.toHaveBeenCalled()

    updates.checkUpdates(win)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.2.0', ignored: true }, true)
    ipcMain.emit('mt::update-install', { sender }, '1.2.0')
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.downloadUpdate).toHaveBeenCalledOnce()
    expect(updater.quitAndInstall).toHaveBeenCalledOnce()
  })

  it('skips a previously ignored version on startup and offers later releases', async() => {
    savedPreferences.ignoredUpdateVersion = '1.10.0'
    updater.checkForUpdates.mockResolvedValue(available('1.10.0'))
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)
    expect(updater.downloadUpdate).not.toHaveBeenCalled()

    updater.checkForUpdates.mockResolvedValue(available('1.9.0'))
    await vi.advanceTimersByTimeAsync(interval)
    expect(updater.downloadUpdate).not.toHaveBeenCalled()

    updater.checkForUpdates.mockResolvedValue(available('1.11.0'))
    await vi.advanceTimersByTimeAsync(interval)
    expect(send).toHaveBeenLastCalledWith('mt::update-state', { phase: 'ready', version: '1.11.0' }, true)
  })

  it('publishes bilingual release notes and replays them to newly listening windows', async() => {
    updater.checkForUpdates.mockResolvedValue({
      isUpdateAvailable: true,
      updateInfo: {
        version: '1.12.0',
        releaseNotes: '## 更新内容\n- 中文亮点\n\n## What’s new\n- English highlight'
      }
    })
    startAutomatic()
    await vi.advanceTimersByTimeAsync(0)

    expect(send).toHaveBeenCalledWith('mt::update-release-notes', {
      version: '1.12.0',
      locales: { 'zh-CN': '- 中文亮点', en: '- English highlight' },
      releaseUrl: 'https://github.com/Autumn-one/autumnmark/releases/tag/v1.12.0'
    })

    const second = Object.assign(new EventEmitter(), { send: vi.fn() })
    ipcMain.emit('mt::update-listen', { sender: second })
    expect(second.send).toHaveBeenCalledWith('mt::update-release-notes', {
      version: '1.12.0',
      locales: { 'zh-CN': '- 中文亮点', en: '- English highlight' },
      releaseUrl: 'https://github.com/Autumn-one/autumnmark/releases/tag/v1.12.0'
    })
  })
})
