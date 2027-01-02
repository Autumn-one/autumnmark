import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type Accessor from 'main_renderer/app/accessor'

vi.mock('electron', async() => {
  const { EventEmitter } = await import('node:events')
  class BrowserWindow extends EventEmitter {
    static getFocusedWindow = vi.fn(() => null)
    id = 7
    webContents = Object.assign(new EventEmitter(), {
      ipc: new EventEmitter(),
      send: vi.fn(),
      setIgnoreMenuShortcuts: vi.fn(),
      toggleDevTools: vi.fn()
    })

    loadURL = vi.fn().mockResolvedValue(undefined)
    isFullScreen = vi.fn().mockReturnValue(false)
    show = vi.fn()
    showInactive = vi.fn()
    removeMenu = vi.fn()
    setSheetOffset = vi.fn()
    destroy = (): void => { this.emit('closed') }
  }
  return { BrowserWindow, ipcMain: { emit: vi.fn() } }
})
vi.mock('electron-log', () => ({ default: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }))
vi.mock('common/localShortcut', () => ({ electronLocalshortcut: { register: vi.fn() } }))
vi.mock('main_renderer/config', () => ({
  TITLE_BAR_HEIGHT: 24,
  editorWinOptions: {},
  preferencesWinOptions: { width: 800, height: 600 },
  isLinux: false,
  isWindows: false,
  isOsx: false
}))
vi.mock('main_renderer/windows/utils', () => ({
  centerWindowOptions: vi.fn(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn()
}))
vi.mock('main_renderer/contextMenu/editor', () => ({ showEditorContextMenu: vi.fn() }))
vi.mock('main_renderer/spellchecker', () => ({ switchLanguage: vi.fn() }))

import { BrowserWindow, ipcMain } from 'electron'
import log from 'electron-log'
import EditorWindow from 'main_renderer/windows/editor'
import SettingWindow from 'main_renderer/windows/setting'

const makeAccessor = () => ({
  glass: { track: vi.fn(), release: vi.fn() },
  env: { debug: false, paths: { userDataPath: '/tmp/marktext-test' } },
  preferences: {
    getAll: () => ({}),
    getPreferredEol: () => 'lf'
  },
  keybindings: { getAccelerator: () => null },
  windowManager: { add: vi.fn() },
  menu: {
    addEditorMenu: vi.fn(),
    addSettingMenu: vi.fn(),
    updateLineEndingMenu: vi.fn()
  },
  sessionHost: {
    registerEditor: vi.fn(),
    prepareNewWindow: vi.fn(async() => ({ snapshot: { id: 'prepared' } })),
    bindEditor: vi.fn(),
    isRendererInitialized: () => false,
    rendererGone: vi.fn(),
    report: vi.fn()
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
})
afterEach(() => vi.unstubAllEnvs())

describe('editor window file bookkeeping', () => {
  it('releases the native backdrop before destroying the HWND', () => {
    const accessor = makeAccessor()
    const editor = new EditorWindow(accessor as unknown as Accessor)
    const native = editor.createWindow()
    const destroy = vi.spyOn(native, 'destroy')
    editor.destroy()
    expect(accessor.glass.release).toHaveBeenCalledWith(native.id)
    expect(accessor.glass.release.mock.invocationCallOrder[0]).toBeLessThan(destroy.mock.invocationCallOrder[0])
  })

  it('keeps additions unique and reconciles renamed and removed files', () => {
    const editor = new EditorWindow(makeAccessor() as unknown as Accessor)
    editor.addToOpenedFiles('/project/old.md')
    editor.addToOpenedFiles('/project/old.md')
    editor.changeOpenedFilePath('/project/new.md', '/project/old.md')

    expect(editor.getCandidateScores(['/project/old.md', '/project/new.md']))
      .toEqual([{ id: null, score: 1 }, { id: null, score: -1 }])

    editor.removeFromOpenedFiles('/project/new.md')
    expect(editor.getCandidateScores(['/project/old.md', '/project/new.md']))
      .toEqual([{ id: null, score: 0 }, { id: null, score: 0 }])
  })

  it('scores files in a folder whose name starts with two dots', () => {
    const editor = new EditorWindow(makeAccessor() as unknown as Accessor)
    editor.addToOpenedFiles('/project/note.md')

    expect(editor.getCandidateScores(['/project/..drafts/todo.md', '/other/todo.md']))
      .toEqual([{ id: null, score: 1 }, { id: null, score: 0 }])
  })

  it('clears file ownership on destruction', () => {
    const editor = new EditorWindow(makeAccessor() as unknown as Accessor)
    editor.addToOpenedFiles('/project/note.md')

    editor.destroy()

    expect(editor.getCandidateScores(['/project/note.md'])).toEqual([{ id: null, score: 0 }])
  })

  it('records editor stalls, preload errors, and abnormal renderer exits with exitCode', () => {
    const editor = new EditorWindow(makeAccessor() as unknown as Accessor)
    const native = editor.createWindow()
    const error = new Error('preload failed')
    native.emit('unresponsive')
    native.emit('responsive')
    native.webContents.emit('preload-error', {}, 'preload.js', error)
    native.webContents.emit('render-process-gone', {}, { reason: 'abnormal-exit', exitCode: 11 })
    expect(log.warn).toHaveBeenCalledWith('[editor 7] unresponsive')
    expect(log.info).toHaveBeenCalledWith('[editor 7] responsive again')
    expect(log.error).toHaveBeenCalledWith('[editor 7] preload failed', error)
    expect(log.error).toHaveBeenCalledWith('The renderer process has crashed unexpected or is killed (abnormal-exit, exitCode=11).')
    editor.destroy()
  })

  it('uses the created native window for menu initialization', async() => {
    const accessor = makeAccessor()
    const editor = new EditorWindow(accessor as unknown as Accessor)
    const native = editor.createWindow()
    await editor.sessionReady

    native.webContents.emit('did-finish-load')

    expect(accessor.menu.updateLineEndingMenu).toHaveBeenCalledExactlyOnceWith(native.id, 'lf')
    editor.destroy()
  })
})

describe('settings window lifetime', () => {
  it('routes active status and close requests through its native window', () => {
    const settings = new SettingWindow(makeAccessor() as unknown as Accessor)
    const native = settings.createWindow()
    const preventDefault = vi.fn()

    settings.open()
    native.emit('focus')
    native.emit('blur')
    native.emit('close', { preventDefault })

    expect(native.webContents.send).toHaveBeenNthCalledWith(1, 'mt::window-active-status', { status: true })
    expect(native.webContents.send).toHaveBeenNthCalledWith(2, 'mt::window-active-status', { status: false })
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(ipcMain.emit).toHaveBeenCalledWith('window-close-by-id', native.id)
    settings.destroy()
  })

  it('keeps the prepared window hidden and delivers the latest category when the sidebar mounts', () => {
    const accessor = makeAccessor()
    const settings = new SettingWindow(accessor as unknown as Accessor)
    const native = settings.createWindow()
    expect(native.show).not.toHaveBeenCalled()
    expect(accessor.windowManager.add).not.toHaveBeenCalled()
    expect(new URL(vi.mocked(native.loadURL).mock.calls[0][0]).pathname).toMatch(/\/settings\.html$/)
    settings.selectCategory('markdown')
    settings.selectCategory('editor')
    settings.open()
    expect(accessor.windowManager.add).toHaveBeenCalledExactlyOnceWith(settings)
    expect(native.webContents.send).not.toHaveBeenCalled()
    native.webContents.ipc.emit('mt::settings-ready')
    expect(native.webContents.send).toHaveBeenCalledWith('settings::activated')
    expect(native.webContents.send).toHaveBeenCalledWith('settings::change-tab', 'editor')
    expect(native.show).toHaveBeenCalledOnce()
    settings.destroy()
  })

  it('warms theme code without changing the selected category or activating the window', () => {
    const settings = new SettingWindow(makeAccessor() as unknown as Accessor)
    const win = settings.createWindow(null, true)
    const url = new URL(vi.mocked(win.loadURL).mock.calls[0][0])
    expect(url.searchParams.get('preloadTheme')).toBe('1')
    expect(url.searchParams.get('type')).toBe('settings')
    settings.preloadTheme()
    expect(win.webContents.send).not.toHaveBeenCalled()
    win.webContents.ipc.emit('mt::settings-ready')
    expect(win.webContents.send).toHaveBeenCalledExactlyOnceWith('settings::preload-theme')
    expect(win.show).not.toHaveBeenCalled()
    settings.destroy()
  })

  it('activates an already prepared renderer once and never registers a hidden prediction', () => {
    const accessor = makeAccessor()
    const settings = new SettingWindow(accessor as unknown as Accessor)
    const win = settings.createWindow()
    win.webContents.ipc.emit('mt::settings-ready')
    expect(win.webContents.send).not.toHaveBeenCalled()
    expect(win.show).not.toHaveBeenCalled()
    settings.open()
    settings.open()
    win.webContents.ipc.emit('mt::settings-ready')
    expect(accessor.windowManager.add).toHaveBeenCalledOnce()
    expect(win.webContents.send).toHaveBeenCalledExactlyOnceWith('settings::activated')
    expect(win.show).toHaveBeenCalledOnce()
    settings.destroy()
  })

  it('falls back without stealing focus and still activates when the renderer arrives late', () => {
    vi.useFakeTimers()
    const settings = new SettingWindow(makeAccessor() as unknown as Accessor)
    const win = settings.createWindow()
    try {
      const owner = { isFocused: () => false, isDestroyed: () => false } as BrowserWindow
      vi.mocked(BrowserWindow.getFocusedWindow).mockReturnValueOnce(owner).mockReturnValueOnce(owner)
      settings.open()
      settings.bringToFront()
      expect(win.show).not.toHaveBeenCalled()
      vi.advanceTimersByTime(500)
      expect(win.showInactive).toHaveBeenCalledOnce()
      expect(win.webContents.send).not.toHaveBeenCalled()
      win.webContents.ipc.emit('mt::settings-ready')
      expect(win.webContents.send).toHaveBeenCalledExactlyOnceWith('settings::activated')
      expect(win.show).not.toHaveBeenCalled()
    } finally {
      settings.destroy()
      vi.useRealTimers()
    }
  })

  it('records settings window stalls, preload errors, and abnormal renderer exits', () => {
    const settings = new SettingWindow(makeAccessor() as unknown as Accessor)
    const native = settings.createWindow()
    const error = new Error('settings preload failed')

    native.emit('unresponsive')
    native.emit('responsive')
    native.webContents.emit('preload-error', {}, '/secret/preload.js', error)
    native.webContents.emit('did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', 'file:///secret/settings.html?udp=/secret')
    native.webContents.emit('render-process-gone', {}, { reason: 'clean-exit', exitCode: 0 })
    native.webContents.emit('render-process-gone', {}, { reason: 'crashed', exitCode: 9 })

    expect(log.warn).toHaveBeenCalledWith('[settings 7] unresponsive')
    expect(log.info).toHaveBeenCalledWith('[settings 7] responsive again')
    expect(log.error).toHaveBeenCalledWith('[settings 7] preload failed', error)
    expect(log.error).toHaveBeenCalledWith('[settings 7] did-fail-load -105 ERR_NAME_NOT_RESOLVED')
    expect(log.error).toHaveBeenCalledWith('[settings 7] render-process-gone: crashed (exitCode=9)')
    settings.destroy()
  })

  it('releases the window and ignores late focus events after closing', () => {
    const settings = new SettingWindow(makeAccessor() as unknown as Accessor)
    const native = settings.createWindow()

    native.emit('closed')
    native.emit('focus')
    native.emit('blur')

    expect(settings.browserWindow).toBeNull()
    expect(native.webContents.send).not.toHaveBeenCalled()
  })
})
