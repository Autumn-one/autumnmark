import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BrowserWindow, WebContents } from 'electron'
import { app, dialog, ipcMain, nativeTheme, powerMonitor, screen } from 'electron'
import type { UserPreferences } from '@shared/types/preferences'
import { glassThemes, hasFeaturedPack, isFeaturedTheme } from 'common/theme'
import { themeBases, themeSelectionPatch } from '@shared/localTheme'
import { GlassWindows } from 'main_renderer/windows/glass'

const engine = vi.hoisted(() => ({
  attach: vi.fn((_handle: bigint, _dark: boolean) => 0),
  refresh: vi.fn((_handle: bigint, _dark: boolean) => 0),
  detach: vi.fn((_handle: bigint) => 0),
  state: vi.fn((_handle: bigint) => 1),
  adjustableFrost: true,
  look: vi.fn((_strength: number, _frost: number) => 0)
}))

const host = vi.hoisted(() => ({
  frost: vi.fn((_handle: bigint, _frost: number) => 0),
  attach: vi.fn((_handle: bigint) => 0), detach: vi.fn((_handle: bigint) => 0), reset: vi.fn(() => 0)
}))
const loadHost = vi.hoisted(() => vi.fn(async() => host))
const loadEngine = vi.hoisted(() => vi.fn(async() => engine))

vi.mock('../../../src/main/windows/glassEngine', () => ({
  hasGlassEngine: () => true, loadGlassEngine: loadEngine, loadHostBackdrop: loadHost
}))
vi.mock('../../../src/main/i18n', () => ({ t: (key: string) => key }))
vi.mock('electron-log', () => ({ default: { warn: vi.fn() } }))
vi.mock('electron', async() => {
  const { EventEmitter } = await import('node:events')
  return {
    app: new EventEmitter(), powerMonitor: new EventEmitter(),
    screen: Object.assign(new EventEmitter(), {
      getDisplayMatching: (bounds: { x: number; scale: number }) => ({
        id: bounds.x >= 1000 ? 2 : 1, scaleFactor: bounds.scale, rotation: 0,
        bounds: { x: bounds.x >= 1000 ? 1000 : 0, y: 0, width: 1000, height: 900 }
      })
    }),
    nativeTheme: new EventEmitter(), ipcMain: { handle: vi.fn() },
    dialog: { showMessageBox: vi.fn() },
    BrowserWindow: { fromWebContents: (sender: { win: unknown }) => sender.win }
  }
})

const prefs = (theme: string, glassRefractionEnabled = false) =>
  ({ theme, glassDensity: 62, glassFrost: 32, glassRefraction: 82, glassRefractionEnabled, localThemes: [] }) as unknown as UserPreferences

function testWindow(id: number, visible = true) {
  const webContents = Object.assign(new EventEmitter(), {
    mainFrame: {}, ipc: new EventEmitter(), send: vi.fn(), isDestroyed: () => false
  })
  const handle = Buffer.alloc(8)
  handle.writeBigUInt64LE(BigInt(id))
  const win = Object.assign(new EventEmitter(), {
    getBounds: vi.fn(() => ({ x: 0, scale: 1 })),
    id, webContents, isVisible: vi.fn(() => visible), isFocused: vi.fn(() => true), isFullScreen: vi.fn(() => false),
    isMinimized: vi.fn(() => false), isDestroyed: () => false, getNativeWindowHandle: () => handle,
    setBackgroundMaterial: vi.fn(), setBackgroundColor: vi.fn()
  })
  Object.assign(webContents, { win })
  return win
}

function setup(initial = prefs('liquid-glass'), canUseGlass = () => true) {
  const editor = testWindow(1)
  const settings = testWindow(2)
  const prepared = testWindow(3, false)
  const save = vi.fn<(enabled: boolean) => void>()
  const isSettings = (sender: WebContents) => sender === (settings.webContents as unknown as WebContents)
  const service = new GlassWindows(isSettings, save, canUseGlass)
  service.start(initial)
  for (const win of [editor, settings, prepared]) {
    service.track(win as unknown as BrowserWindow, win === editor ? 'editor' : 'settings', true)
    win.webContents.emit('did-finish-load')
  }
  const handler = vi.mocked(ipcMain.handle).mock.calls[0][1]
  const toggle = (enabled: unknown, sender = settings.webContents, senderFrame = sender.mainFrame) =>
    Promise.resolve(handler({ sender, senderFrame } as unknown as Electron.IpcMainInvokeEvent, enabled))
  const confirm = vi.mocked(dialog.showMessageBox)
  confirm.mockResolvedValue({ response: 1, checkboxChecked: false })
  return { editor, settings, prepared, service, toggle, confirm, save }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
})
afterEach(() => {
  for (const bus of [app, nativeTheme, powerMonitor, screen]) bus.removeAllListeners()
  vi.useRealTimers()
})

it.each(glassThemes)('includes $id offline and assigns the matching system slot', ({ id, dark }) => {
  expect(themeBases.filter(base => base === id)).toEqual([id])
  expect(isFeaturedTheme(id)).toBe(true)
  expect(hasFeaturedPack(id)).toBe(false)
  expect(themeSelectionPatch({ followSystemTheme: true }, id, dark)).toEqual({
    theme: id, [dark ? 'darkModeTheme' : 'lightModeTheme']: id
  })
})

it('never loads capture through a preview, subframe, non-settings window or cancelled prompt', async() => {
  const { editor, toggle, confirm, service, save } = setup()
  await expect(toggle(true, editor.webContents)).rejects.toThrow()
  await expect(toggle(true, undefined, {})).rejects.toThrow()
  await expect(toggle(1)).rejects.toThrow()
  expect(confirm).not.toHaveBeenCalled()
  confirm.mockResolvedValueOnce({ response: 0, checkboxChecked: false })
  await toggle(true)
  const pending = toggle(true)
  service.refresh(prefs('dark'))
  await pending
  await expect(toggle(true)).rejects.toThrow()
  expect(save).not.toHaveBeenCalled()
  expect(loadEngine).not.toHaveBeenCalled()
  expect(engine.attach).not.toHaveBeenCalled()
})

it.each(glassThemes)('restores $id with the saved strength and no new prompt on startup', async({ id, dark }) => {
  const { confirm, save, toggle } = setup({ ...prefs(id, true), glassRefraction: 47, glassFrost: 0 })
  await vi.advanceTimersByTimeAsync(0)
  expect(loadEngine).toHaveBeenCalledTimes(1)
  expect(engine.look).toHaveBeenCalledExactlyOnceWith(47, 0)
  expect(engine.attach.mock.calls).toEqual([[1n, dark], [2n, dark]])
  expect(confirm).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
  await toggle(false)
  expect(save).toHaveBeenCalledExactlyOnceWith(false)
  expect(engine.detach).toHaveBeenCalledTimes(2)
})

it('requires a Star for native previews and drops the backdrop even if the applied theme stays the same', async() => {
  let verified = false
  const { service, editor } = setup(prefs('light'), () => verified)
  const { ipc, mainFrame, send } = editor.webContents
  ipc.emit('mt::glass::preview', { senderFrame: mainFrame }, true)
  expect(loadHost).not.toHaveBeenCalled()
  expect(send).not.toHaveBeenCalled()
  verified = true
  ipc.emit('mt::glass::preview', { senderFrame: mainFrame }, true)
  await vi.advanceTimersByTimeAsync(0)
  expect(send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'host' }))
  verified = false
  service.refresh(prefs('light'))
  expect(host.detach).toHaveBeenCalledWith(1n)
  expect(send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'solid' }))
  verified = true
  service.refresh(prefs('light'))
  expect(host.attach).toHaveBeenCalledTimes(1)
})

it('waits for an applied glass theme after restart and ignores preview requests', async() => {
  const { editor, service, confirm, save } = setup(prefs('light', true))
  const { ipc, mainFrame } = editor.webContents
  ipc.emit('mt::glass::preview', { senderFrame: mainFrame }, true)
  await vi.advanceTimersByTimeAsync(0)
  expect(loadEngine).not.toHaveBeenCalled()
  ipc.emit('mt::glass::preview', { senderFrame: mainFrame }, false)
  service.refresh(prefs('liquid-glass', true))
  await vi.advanceTimersByTimeAsync(0)
  expect(engine.attach.mock.calls).toEqual([[1n, true], [2n, true]])
  expect(confirm).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
})

it('skips a stale startup load and uses the latest palette and strength on return', async() => {
  const { service, save } = setup(prefs('liquid-glass', true))
  service.refresh(prefs('dark', true))
  await vi.advanceTimersByTimeAsync(0)
  expect(engine.attach).not.toHaveBeenCalled()
  service.refresh({ ...prefs('liquid-glass-light', true), glassRefraction: 0 })
  expect(engine.look).toHaveBeenCalledExactlyOnceWith(0, 32)
  expect(engine.attach.mock.calls).toEqual([[1n, false], [2n, false]])
  expect(save).not.toHaveBeenCalled()
})

it('honors an opt-out while the engine is still loading at startup', async() => {
  const { toggle, save } = setup(prefs('liquid-glass', true))
  expect(loadEngine).toHaveBeenCalledTimes(1)
  await toggle(false)
  await vi.advanceTimersByTimeAsync(0)
  expect(save).toHaveBeenCalledExactlyOnceWith(false)
  expect(engine.attach).not.toHaveBeenCalled()
})

it('keeps the saved choice after a startup failure and waits for a manual retry', async() => {
  loadEngine.mockRejectedValueOnce(new Error('engine unavailable'))
  const { settings, toggle, confirm, save } = setup(prefs('liquid-glass', true))
  await vi.advanceTimersByTimeAsync(0)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    enabled: false, reason: 'failed'
  }))
  expect(loadEngine).toHaveBeenCalledTimes(1)
  await toggle(true)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  expect(save).not.toHaveBeenCalled()
  expect(confirm).not.toHaveBeenCalled()
})

it('keeps capture off if the choice cannot be saved', async() => {
  const { toggle, save } = setup()
  save.mockImplementation(() => { throw new Error('storage-unavailable') })
  await expect(toggle(true)).rejects.toThrow('storage-unavailable')
  expect(loadEngine).not.toHaveBeenCalled()
  expect(engine.attach).not.toHaveBeenCalled()
})

it('pauses outside glass themes and resumes without another prompt', async() => {
  const { editor, settings, prepared, toggle, service, confirm } = setup()
  expect(editor.setBackgroundMaterial).toHaveBeenCalledWith('acrylic')
  expect(settings.setBackgroundMaterial).toHaveBeenCalledWith('acrylic')
  expect(engine.attach).not.toHaveBeenCalled()
  await toggle(true)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  expect(engine.look).toHaveBeenCalledWith(82, 32)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'starting' }))
  editor.emit('moved')
  expect(engine.refresh).toHaveBeenCalledWith(1n, true)
  if (process.platform === 'win32') {
    screen.emit('display-metrics-changed')
    expect(engine.refresh).toHaveBeenCalledWith(2n, true)
    expect(engine.refresh).not.toHaveBeenCalledWith(3n, true)
  }
  vi.advanceTimersByTime(500)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'refraction' }))
  editor.isMinimized.mockReturnValue(true)
  editor.emit('minimize')
  expect(engine.detach).toHaveBeenCalledWith(1n)
  editor.isMinimized.mockReturnValue(false)
  editor.emit('restore')
  expect(engine.attach).toHaveBeenLastCalledWith(1n, true)
  editor.isFullScreen.mockReturnValue(true)
  editor.emit('enter-full-screen')
  expect(engine.detach).toHaveBeenLastCalledWith(1n)
  editor.isFullScreen.mockReturnValue(false)
  editor.emit('leave-full-screen')
  service.release(settings.id)
  expect(engine.detach).toHaveBeenLastCalledWith(2n)
  engine.detach.mockClear()
  settings.emit('closed')
  expect(engine.detach).not.toHaveBeenCalled()
  prepared.isVisible.mockReturnValue(true)
  prepared.emit('show')
  expect(engine.attach).toHaveBeenLastCalledWith(3n, true)
  service.refresh(prefs('light'))
  expect(editor.setBackgroundMaterial).toHaveBeenLastCalledWith('mica')
  expect(prepared.setBackgroundMaterial).toHaveBeenLastCalledWith('none')
  expect(prepared.setBackgroundColor).toHaveBeenLastCalledWith('#ffffff')
  expect(engine.detach.mock.invocationCallOrder.at(-1)).toBeLessThan(prepared.setBackgroundMaterial.mock.invocationCallOrder.at(-1) ?? 0)
  engine.attach.mockClear()
  vi.advanceTimersByTime(90)
  expect(vi.getTimerCount()).toBe(0)
  service.refresh(prefs('liquid-glass-light'))
  expect(engine.attach.mock.calls).toEqual([[1n, false], [3n, false]])
  expect(confirm).toHaveBeenCalledTimes(1)
  service.refresh(prefs('liquid-glass'))
  expect(engine.refresh).toHaveBeenLastCalledWith(3n, true)
  expect(engine.attach).toHaveBeenCalledTimes(2)
})

it('limits a pending glass preview to the requesting editor and never resumes capture for it', async() => {
  const { editor, settings, toggle, service } = setup()
  await toggle(true)
  service.refresh(prefs('dark'))
  const { ipc, mainFrame } = editor.webContents
  engine.attach.mockClear()
  editor.setBackgroundMaterial.mockClear()
  settings.setBackgroundMaterial.mockClear()
  ipc.emit('mt::glass::preview', { senderFrame: {} }, true)
  expect(editor.setBackgroundMaterial).not.toHaveBeenCalled()
  ipc.emit('mt::glass::preview', { senderFrame: mainFrame }, true)
  expect(editor.setBackgroundMaterial).toHaveBeenLastCalledWith('acrylic')
  expect(settings.setBackgroundMaterial).not.toHaveBeenCalled()
  expect(engine.attach).not.toHaveBeenCalled()
  ipc.emit('mt::glass::preview', { senderFrame: mainFrame }, false)
  expect(editor.setBackgroundMaterial).toHaveBeenLastCalledWith('mica')
  vi.advanceTimersByTime(90)
  expect(vi.getTimerCount()).toBe(0)
})

it('adjusts frost across visible windows without enabling capture or restarting refraction', async() => {
  const { settings, toggle, service } = setup()
  await vi.advanceTimersByTimeAsync(0)
  expect(host.frost.mock.calls).toEqual([[1n, 32], [2n, 32]])
  const clear = { ...prefs('liquid-glass-light'), glassFrost: 0 }
  service.refresh(clear)
  expect(host.frost.mock.calls.slice(2)).toEqual([[1n, 0], [2n, 0]])
  expect(host.attach).toHaveBeenCalledTimes(2)
  expect(engine.attach).not.toHaveBeenCalled()
  expect(engine.look).not.toHaveBeenCalled()
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'host', adjustableFrost: true, density: 62
  }))
  await toggle(true)
  expect(engine.look).toHaveBeenLastCalledWith(82, 0)
  service.refresh({ ...clear, glassFrost: 100 })
  expect(engine.look).toHaveBeenLastCalledWith(82, 100)
  service.refresh({ ...clear, glassFrost: 100, glassRefraction: 12 })
  expect(engine.look).toHaveBeenLastCalledWith(12, 100)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  expect(engine.detach).not.toHaveBeenCalled()
  await toggle(false)
  vi.advanceTimersByTime(100)
  expect(host.frost.mock.calls.slice(4)).toEqual([[1n, 100], [2n, 100]])
})

it('previews a settings drag without saving, starting capture or losing the saved value on cancellation', async() => {
  const { editor, settings, service, toggle } = setup()
  await vi.advanceTimersByTimeAsync(0)
  const { ipc, mainFrame } = settings.webContents
  const channel = 'mt::glass::preview-frost'
  host.frost.mockClear()
  editor.webContents.ipc.emit(channel, { senderFrame: editor.webContents.mainFrame }, 90)
  ipc.emit(channel, { senderFrame: {} }, 90)
  for (const invalid of [-1, 101, '50', 0.5]) ipc.emit(channel, { senderFrame: mainFrame }, invalid)
  expect(host.frost).not.toHaveBeenCalled()
  ipc.emit(channel, { senderFrame: mainFrame }, 75)
  expect(host.frost.mock.calls).toEqual([[1n, 75], [2n, 75]])
  ipc.emit(channel, { senderFrame: mainFrame }, null)
  expect(host.frost.mock.calls.slice(2)).toEqual([[1n, 32], [2n, 32]])
  expect(loadEngine).not.toHaveBeenCalled()
  await toggle(true)
  ipc.emit(channel, { senderFrame: mainFrame }, 0)
  expect(engine.look).toHaveBeenLastCalledWith(82, 0)
  service.refresh({ ...prefs('liquid-glass', true), glassFrost: 0 })
  ipc.emit(channel, { senderFrame: mainFrame }, null)
  expect(engine.look).toHaveBeenLastCalledWith(82, 0)
  ipc.emit(channel, { senderFrame: mainFrame }, 90)
  expect(engine.look).toHaveBeenLastCalledWith(82, 90)
  settings.emit('closed')
  expect(engine.look).toHaveBeenLastCalledWith(82, 0)
})

it('keeps system glass when the additional blur is unavailable', async() => {
  host.frost.mockReturnValue(-1)
  const { settings, service } = setup()
  await vi.advanceTimersByTimeAsync(0)
  service.refresh({ ...prefs('liquid-glass'), glassFrost: 0 })
  expect(host.frost).toHaveBeenCalledTimes(2)
  expect(host.detach).not.toHaveBeenCalled()
  expect(engine.attach).not.toHaveBeenCalled()
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'host', adjustableFrost: false
  }))
})

it('refreshes the native tint only when the applied color changes tone', async() => {
  const { toggle, service } = setup()
  const current = prefs('liquid-glass')
  await toggle(true)
  engine.look.mockClear()
  service.refresh({ ...current, glassLightColor: '#150103' })
  expect(engine.look).not.toHaveBeenCalled()
  expect(engine.refresh).not.toHaveBeenCalled()
  service.refresh({ ...current, glassDarkColor: '#ffebee' })
  expect(engine.refresh.mock.calls).toEqual([[1n, false], [2n, false]])
  expect(engine.attach).toHaveBeenCalledTimes(2)
  expect(engine.detach).not.toHaveBeenCalled()
})

it('does not resume if refraction was explicitly turned off', async() => {
  const { toggle, service, save } = setup()
  await toggle(true)
  await toggle(false)
  expect(save.mock.calls).toEqual([[true], [false]])
  engine.attach.mockClear()
  service.refresh(prefs('light'))
  service.refresh(prefs('liquid-glass-light'))
  expect(engine.attach).not.toHaveBeenCalled()
  vi.advanceTimersByTime(90)
  expect(vi.getTimerCount()).toBe(0)
})

it('falls back on a lost device and allows a manual retry without changing consent', async() => {
  const { settings, toggle, service, confirm, save } = setup()
  await toggle(true)
  engine.state.mockReturnValueOnce(-4)
  vi.advanceTimersByTime(500)
  expect(settings.setBackgroundMaterial).toHaveBeenLastCalledWith('acrylic')
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'acrylic', enabled: false, reason: 'failed'
  }))
  expect(engine.detach).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(90)
  expect(vi.getTimerCount()).toBe(0)
  engine.attach.mockClear()
  service.refresh(prefs('light'))
  service.refresh(prefs('liquid-glass'))
  expect(engine.attach).not.toHaveBeenCalled()
  await toggle(true)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  expect(save).toHaveBeenCalledExactlyOnceWith(true)
  expect(confirm).toHaveBeenCalledTimes(1)
})

it('keeps the foreground window running while a covered window awaits its first frame', async() => {
  const { editor, settings, toggle } = setup()
  editor.isFocused.mockReturnValue(false)
  await toggle(true)
  engine.state.mockImplementation(() => 0)
  vi.advanceTimersByTime(11000)
  engine.state.mockImplementation(handle => handle === 2n ? 1 : 0)
  vi.advanceTimersByTime(500)
  vi.advanceTimersByTime(2000)
  expect(engine.detach).not.toHaveBeenCalled()
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'refraction' }))
  await toggle(false)
  expect(engine.detach).toHaveBeenCalledTimes(2)
  engine.state.mockReturnValue(1)
})

it.runIf(process.platform === 'win32')('waits for both unlock and resume and revokes capture on GPU failure', async() => {
  const { editor, toggle } = setup()
  await toggle(true)
  powerMonitor.emit('lock-screen')
  powerMonitor.emit('suspend')
  expect(engine.detach).toHaveBeenCalledTimes(2)
  powerMonitor.emit('resume')
  expect(engine.attach).toHaveBeenCalledTimes(2)
  powerMonitor.emit('unlock-screen')
  expect(engine.attach).toHaveBeenCalledTimes(4)
  app.emit('child-process-gone', {}, { type: 'GPU', reason: 'crashed' })
  expect(engine.detach).toHaveBeenCalledTimes(4)
  expect(editor.setBackgroundMaterial).toHaveBeenLastCalledWith('acrylic')
  vi.advanceTimersByTime(90)
  expect(vi.getTimerCount()).toBe(0)
})

it('keeps both visible hosts through blur without starting refraction and releases them on exit', async() => {
  const { editor, settings, prepared, service } = setup()
  await vi.advanceTimersByTimeAsync(0)
  expect(host.attach.mock.calls).toEqual([[1n], [2n]])
  editor.emit('blur')
  settings.emit('focus')
  service.refresh(prefs('liquid-glass-light'))
  expect(host.attach).toHaveBeenCalledTimes(2)
  expect(host.detach).not.toHaveBeenCalled()
  expect(engine.look).not.toHaveBeenCalled()
  expect(engine.attach).not.toHaveBeenCalled()
  expect(editor.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'host' }))
  expect(prepared.isVisible()).toBe(false)
  editor.isVisible.mockReturnValue(false)
  editor.emit('hide')
  expect(host.detach.mock.calls).toEqual([[1n]])
  editor.isVisible.mockReturnValue(true)
  editor.emit('show')
  expect(host.attach).toHaveBeenCalledTimes(3)
  service.refresh(prefs('dark'))
  expect(host.detach).toHaveBeenCalledTimes(3)
  expect(editor.setBackgroundMaterial).toHaveBeenLastCalledWith('mica')
  expect(settings.setBackgroundMaterial).toHaveBeenLastCalledWith('none')
  expect(settings.setBackgroundColor).toHaveBeenLastCalledWith('#282828')
})

it('isolates a missing host export and leaves refraction available for explicit opt-in', async() => {
  loadHost.mockRejectedValueOnce(new Error('old DLL'))
  const { settings, toggle } = setup()
  await vi.advanceTimersByTimeAsync(0)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'acrylic' }))
  expect(engine.attach).not.toHaveBeenCalled()
  await toggle(true)
  expect(engine.attach).toHaveBeenCalledTimes(2)
})

it('does not apply a late DLL load to a closed window or a previous theme', async() => {
  const { service, editor } = setup()
  service.release(editor.id)
  service.refresh(prefs('light'))
  await vi.advanceTimersByTimeAsync(0)
  expect(host.attach).not.toHaveBeenCalled()
  expect(engine.attach).not.toHaveBeenCalled()
})

it('orders exclusive composition targets and cancels obsolete host retries', async() => {
  const { toggle, service } = setup()
  await vi.advanceTimersByTimeAsync(0)
  await toggle(true)
  for (const i of [0, 1]) {
    expect(host.detach.mock.invocationCallOrder[i]).toBeLessThan(engine.attach.mock.invocationCallOrder[i])
  }
  host.attach.mockClear()
  await toggle(false)
  expect(host.attach).not.toHaveBeenCalled()
  host.attach.mockReturnValueOnce(-1)
  vi.advanceTimersByTime(85)
  expect(host.attach.mock.calls).toEqual([[1n], [2n]])
  vi.advanceTimersByTime(100)
  expect(host.attach.mock.calls).toEqual([[1n], [2n], [1n]])
  await toggle(true)
  await toggle(false)
  service.refresh(prefs('light'))
  vi.advanceTimersByTime(2000)
  expect(host.attach).toHaveBeenCalledTimes(3)
  expect(vi.getTimerCount()).toBe(0)
})

it('drops the old frame on move and coalesces cross-display events for the affected window', async() => {
  const { editor, settings, toggle } = setup()
  await toggle(true)
  vi.advanceTimersByTime(500)
  editor.getBounds.mockReturnValue({ x: 25, scale: 1 })
  editor.emit('move')
  editor.emit('moved')
  expect(engine.detach).not.toHaveBeenCalled()
  editor.getBounds.mockReturnValue({ x: 1030, scale: 1.5 })
  editor.emit('move')
  expect(engine.detach.mock.calls).toEqual([[1n]])
  expect(editor.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'acrylic' }))
  vi.advanceTimersByTime(160)
  editor.emit('move')
  editor.emit('moved')
  vi.advanceTimersByTime(150)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(60)
  expect(engine.attach).toHaveBeenLastCalledWith(1n, true)
  expect(engine.attach).toHaveBeenCalledTimes(3)
  expect(editor.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'starting' }))
  vi.advanceTimersByTime(500)
  for (const w of [editor, settings]) {
    expect(w.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'refraction' }))
  }
})

it('falls back on an incompatible adapter and reattaches only that window when it returns', async() => {
  const { editor, settings, toggle, confirm } = setup()
  await toggle(true)
  vi.advanceTimersByTime(500)
  editor.getBounds.mockReturnValue({ x: 1300, scale: 1 })
  editor.emit('move')
  engine.state.mockReturnValueOnce(-2)
  vi.advanceTimersByTime(1000)
  expect(editor.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'host' }))
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'refraction', enabled: true, recovery: 'displayFallback'
  }))
  engine.attach.mockClear()
  vi.advanceTimersByTime(30000)
  expect(engine.attach).not.toHaveBeenCalled()
  editor.getBounds.mockReturnValue({ x: 80, scale: 1 })
  editor.emit('moved')
  vi.advanceTimersByTime(800)
  expect(engine.attach.mock.calls).toEqual([[1n, true]])
  expect(confirm).toHaveBeenCalledTimes(1)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ recovery: undefined }))
})

it('can retry a failed editor from the healthy settings window after bounded attempts', async() => {
  const { settings, editor, toggle, confirm } = setup()
  engine.attach.mockImplementation(handle => handle === 1n ? -1 : 0)
  await toggle(true)
  vi.advanceTimersByTime(15000)
  expect(engine.attach.mock.calls).toEqual([[1n, true], [2n, true], [1n, true], [1n, true]])
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'refraction', enabled: true, recovery: 'windowFallback'
  }))
  expect(editor.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'host' }))
  engine.attach.mockReturnValue(0)
  await toggle(true)
  vi.advanceTimersByTime(500)
  expect(engine.attach).toHaveBeenCalledTimes(5)
  expect(engine.attach).toHaveBeenLastCalledWith(1n, true)
  expect(confirm).toHaveBeenCalledTimes(1)
  expect(editor.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'refraction' }))
})

it('retries a foreground first-frame timeout without dropping another window', async() => {
  const { settings, toggle } = setup()
  engine.state.mockImplementation(handle => handle === 1n ? 0 : 1)
  await toggle(true)
  vi.advanceTimersByTime(12600)
  expect(engine.detach.mock.calls).toEqual([[1n]])
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'refraction', enabled: true, recovery: 'reconnecting'
  }))
  engine.state.mockReturnValue(1)
  vi.advanceTimersByTime(1100)
  expect(engine.attach).toHaveBeenCalledTimes(3)
  expect(engine.detach).toHaveBeenCalledTimes(1)
})

it('cancels move and refresh retries on user opt-out, closure or a non-glass theme', async() => {
  const { editor, toggle, service } = setup()
  await toggle(true)
  editor.getBounds.mockReturnValue({ x: 1500, scale: 1.25 })
  editor.emit('move')
  await toggle(false)
  vi.advanceTimersByTime(1000)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  await toggle(true)
  engine.refresh.mockReturnValueOnce(-1)
  editor.emit('moved')
  service.release(editor.id)
  service.refresh(prefs('light'))
  vi.advanceTimersByTime(3000)
  expect(engine.attach).toHaveBeenCalledTimes(4)
  expect(vi.getTimerCount()).toBe(0)
})

it.runIf(process.platform === 'win32')('rebinds on DPI changes, ignores stale timers after shutdown and releases the compositor', async() => {
  const { editor, toggle, save } = setup()
  await toggle(true)
  editor.getBounds.mockReturnValue({ x: 10, scale: 1.75 })
  screen.emit('display-metrics-changed')
  screen.emit('display-added')
  screen.emit('display-removed')
  expect(engine.detach.mock.calls).toEqual([[1n]])
  vi.advanceTimersByTime(210)
  expect(engine.attach).toHaveBeenCalledTimes(3)
  editor.getBounds.mockReturnValue({ x: 1200, scale: 2 })
  editor.emit('move')
  app.emit('before-quit', { defaultPrevented: false })
  app.emit('will-quit')
  vi.advanceTimersByTime(1000)
  expect(save).toHaveBeenCalledExactlyOnceWith(true)
  expect(host.reset).toHaveBeenCalledWith(true)
  expect(engine.attach).toHaveBeenCalledTimes(3)
  expect(vi.getTimerCount()).toBe(0)
})

it('leaves Acrylic stable after the host retry budget and skips stale callbacks on hide', async() => {
  host.attach.mockReturnValue(-1)
  const { editor, settings } = setup()
  await vi.advanceTimersByTimeAsync(0)
  editor.isVisible.mockReturnValue(false)
  editor.emit('hide')
  vi.advanceTimersByTime(4000)
  expect(host.attach.mock.calls.filter(([handle]) => handle === 1n)).toHaveLength(1)
  expect(host.attach.mock.calls.filter(([handle]) => handle === 2n)).toHaveLength(15)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({ surface: 'acrylic' }))
  expect(engine.attach).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})

it('revokes capture on access denial and cancels pending retries in other windows', async() => {
  const { editor, settings, toggle, service } = setup()
  await toggle(true)
  vi.advanceTimersByTime(450)
  editor.getBounds.mockReturnValue({ x: 1150, scale: 1.25 })
  editor.emit('move')
  engine.state.mockReturnValueOnce(-6)
  vi.advanceTimersByTime(2000)
  expect(engine.attach).toHaveBeenCalledTimes(2)
  expect(settings.webContents.send).toHaveBeenLastCalledWith('mt::glass::status', expect.objectContaining({
    surface: 'host', enabled: false, reason: 'failed'
  }))
  engine.attach.mockClear()
  service.refresh(prefs('dark'))
  service.refresh(prefs('liquid-glass'))
  expect(engine.attach).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})
