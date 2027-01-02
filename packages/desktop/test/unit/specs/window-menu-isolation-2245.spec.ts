import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ipcMain } from 'electron'

// Electron attaches the application menu to existing and newly created windows.
// Track that attachment separately from the menus used by the renderer.

interface FakeMenu {
  template: unknown
  getMenuItemById: () => { checked: boolean; enabled: boolean }
  items: Array<{
    label: string
    visible: boolean
    enabled: boolean
    submenu?: { items: unknown[] }
  }>
}

const {
  buildFromTemplate,
  setApplicationMenu,
  getApplicationMenu,
  getAllWindows,
  configureMenu,
  configSettingMenu,
  createWindow,
  reset
} = vi.hoisted(() => {
  let applicationMenu: unknown = null
  const windows = new Map<number, { id: number; menu: unknown; isDestroyed: () => boolean }>()

  const createWindow = (id: number) => {
    const win = {
      id,
      hookWindowMessage: vi.fn(),
      once: vi.fn(),
      removeListener: vi.fn(),
      menu: applicationMenu,
      setMenu: vi.fn(function(this: { menu: unknown }, menu: unknown) {
        this.menu = menu
      }),
      removeMenu: vi.fn(function(this: { menu: unknown }) {
        this.menu = null
      }),
      isDestroyed: () => false
    }
    windows.set(id, win)
    return win
  }

  return {
    windows,
    createWindow,
    reset: () => {
      applicationMenu = null
      windows.clear()
    },
    buildFromTemplate: vi.fn(
      (template: unknown): FakeMenu => ({
        template,
        items: [],
        getMenuItemById: () => ({ checked: false, enabled: true })
      })
    ),
    setApplicationMenu: vi.fn((menu: unknown) => {
      applicationMenu = menu
      for (const win of windows.values()) {
        ;(win as unknown as { setMenu: (m: unknown) => void }).setMenu(menu)
      }
    }),
    getApplicationMenu: vi.fn(() => applicationMenu),
    getAllWindows: vi.fn(() => [...windows.values()]),
    configureMenu: vi.fn(() => ['EDITOR_TEMPLATE']),
    configSettingMenu: vi.fn(() => ['SETTINGS_TEMPLATE'])
  }
})

vi.mock('electron', () => ({
  app: { addRecentDocument: vi.fn(), clearRecentDocuments: vi.fn() },
  ipcMain: { on: vi.fn(), handle: vi.fn(), emit: vi.fn() },
  Menu: { buildFromTemplate, setApplicationMenu, getApplicationMenu },
  BrowserWindow: { getAllWindows, fromWebContents: (sender: { window: unknown }) => sender.window }
}))

vi.mock('common/filesystem', () => ({
  ensureDirSync: vi.fn(),
  isDirectory2: () => false,
  isFile2: () => false
}))

const platform = vi.hoisted(() => ({ isLinux: true, isOsx: false, isWindows: false }))
vi.mock('main_renderer/config', () => platform)

vi.mock('main_renderer/menu/actions/edit', () => ({ updateSidebarMenu: vi.fn() }))
vi.mock('main_renderer/menu/actions/format', () => ({ updateFormatMenu: vi.fn() }))
vi.mock('main_renderer/menu/actions/paragraph', () => ({ updateSelectionMenus: vi.fn() }))
vi.mock('main_renderer/menu/actions/view', () => ({ viewLayoutChanged: vi.fn() }))
vi.mock('main_renderer/utils/internalIpc', () => ({ onInternalChannel: vi.fn() }))
vi.mock('main_renderer/i18n.js', () => ({ setLanguage: vi.fn() }))
vi.mock('main_renderer/menu/templates', () => ({
  default: configureMenu,
  configSettingMenu
}))

import AppMenu from 'main_renderer/menu'
import type Preference from 'main_renderer/preferences'
import type Keybindings from 'main_renderer/keyboard/shortcutHandler'

const makeAppMenu = () => {
  const preferences = { getItem: () => 'en' } as unknown as Preference
  const keybindings = { registerEditorKeyHandlers: vi.fn(), registerAccelerator: vi.fn() } as unknown as Keybindings
  return new AppMenu(preferences, keybindings, '/tmp/mt-test')
}

describe('Editor and Preferences keep their native menu bars detached (#2245)', () => {
  beforeEach(() => {
    reset()
    buildFromTemplate.mockClear()
    setApplicationMenu.mockClear()
  })

  it('keeps the editor menu model while Preferences is focused', () => {
    const appMenu = makeAppMenu()
    const editor = createWindow(1)
    appMenu.addEditorMenu(editor as never)
    appMenu.setActiveWindow(1)

    const editorMenu = appMenu.getWindowMenuById(1)
    expect(getApplicationMenu()).toBe(editorMenu)
    expect(editor.menu).toBeNull()

    const settings = createWindow(2)
    appMenu.addSettingMenu(settings as never)
    appMenu.setActiveWindow(2)

    expect(appMenu.getWindowMenuById(1)).toBe(editorMenu)
    expect(getApplicationMenu()).toBe(editorMenu)
    expect(editor.menu).toBeNull()
    expect(settings.menu).toBeNull()
  })

  it('detaches the native menu from every window when the editor is refocused', () => {
    const appMenu = makeAppMenu()
    const editor = createWindow(1)
    appMenu.addEditorMenu(editor as never)
    appMenu.setActiveWindow(1)

    const settings = createWindow(2)
    appMenu.addSettingMenu(settings as never)
    appMenu.setActiveWindow(2)
    appMenu.setActiveWindow(1)

    expect(settings.menu).toBeNull()
    expect(editor.menu).toBeNull()
  })

  it('detaches a rebuilt menu even from the active editor and a preloaded window', () => {
    const appMenu = makeAppMenu()
    const editor = createWindow(1)
    appMenu.addEditorMenu(editor as never)
    appMenu.setActiveWindow(1)
    const oldMenu = appMenu.getWindowMenuById(1)
    const preloaded = createWindow(2)

    appMenu.updateAppMenu([])

    expect(getApplicationMenu()).toBe(appMenu.getWindowMenuById(1))
    expect(getApplicationMenu()).not.toBe(oldMenu)
    expect(editor.menu).toBeNull()
    expect(preloaded.menu).toBeNull()
  })

  it('gives a Preferences window opened from the editor no menu bar at all', () => {
    const appMenu = makeAppMenu()
    const editor = createWindow(1)
    appMenu.addEditorMenu(editor as never)
    appMenu.setActiveWindow(1)

    // Electron hands the application menu to every window it creates, so the
    // settings window arrives wearing the editor's menu bar.
    const settings = createWindow(2)
    appMenu.addSettingMenu(settings as never)

    expect(settings.menu).toBeNull()
  })

  it('allows updates for a Preferences window without a menu bar', () => {
    const appMenu = makeAppMenu()
    const settings = createWindow(2)
    appMenu.addSettingMenu(settings as never)

    expect(appMenu.getWindowMenuById(2)).toBeNull()
    expect(() => appMenu.updateLineEndingMenu(2, 'lf')).not.toThrow()
    expect(() => appMenu.updateAlwaysOnTopMenu(2, true)).not.toThrow()
    expect(settings.menu).toBeNull()
  })
})

describe('Title bar menus use the requesting window', () => {
  beforeEach(() => {
    reset()
    vi.mocked(ipcMain.handle).mockClear()
  })

  const setup = () => {
    const appMenu = makeAppMenu()
    const editor = createWindow(1)
    appMenu.addEditorMenu(editor as never)
    const menu = appMenu.getWindowMenuById(1) as unknown as FakeMenu
    const click = vi.fn()
    const command = { commandId: 11, label: 'Open', type: 'normal', visible: true, enabled: true, click, accelerator: 'Ctrl+O' }
    const separator = { ...command, commandId: 12, type: 'separator', label: '' }
    const group = {
      ...command, commandId: 10, type: 'submenu', label: 'Recent',
      submenu: { items: [command] }
    }
    const file = {
      label: 'File', visible: true, enabled: true,
      submenu: { items: [
        separator, group, separator,
        { ...command, commandId: 13, visible: false },
        { ...command, commandId: 14, enabled: false },
        { ...command, commandId: 15, type: 'checkbox', checked: true }, separator
      ] }
    }
    menu.items = [
      file,
      { ...file, label: 'Hidden', visible: false },
      { ...file, label: 'Format', enabled: false }
    ]
    const settings = createWindow(2)
    appMenu.addSettingMenu(settings as never)
    appMenu.setActiveWindow(2)
    const sender = { window: editor, mainFrame: {}, send: vi.fn(), isDestroyed: () => false }
    const isFocused = vi.fn(() => true)
    Object.assign(editor, { webContents: sender, isFocused })
    const event = { sender, senderFrame: sender.mainFrame }
    const handler = (channel: string) => {
      const registration = vi.mocked(ipcMain.handle).mock.calls.find(([name]) => name === channel)
      if (!registration) throw new Error('Missing handler: ' + channel)
      return registration[1]
    }
    const open = () => handler('mt::menu::open-application')(event as never)
    const finish = (serial: number, id: number | null) => handler('mt::menu::finish-application')(event as never, serial, id)
    return { editor, event, handler, click, command, group, file, open, finish, appMenu, isFocused }
  }

  it('only exposes prewarm hints for enabled actions with a known stable ID', () => {
    const { command, group, open, click } = setup()
    Object.assign(command, { id: 'file.preferences' })
    const row = () => open().categories[0].items[0].children[0]
    expect(row().prewarm).toBe('settings')
    expect(row().prewarmDistance).toBe(80)
    expect(row()).not.toHaveProperty('id')
    group.enabled = false
    expect(row().prewarm).toBeUndefined()
    expect(row().prewarmDistance).toBeUndefined()
    group.enabled = true
    Object.assign(command, { id: 'openThemeSettings' })
    expect(row()).toMatchObject({ prewarm: 'themeSettings', prewarmDistance: 12 })
    Object.assign(command, { id: 'createThemeFromCurrent' })
    expect(row()).toMatchObject({ prewarm: 'themeStudio', prewarmDistance: 12 })
    for (const id of ['previewThemes', 'previewLightThemes', 'previewDarkThemes']) {
      Object.assign(command, { id })
      expect(row()).toMatchObject({ prewarm: 'themePicker', prewarmDistance: 32 })
    }
    Object.assign(command, { id: 'unregistered' })
    expect(row().prewarm).toBeUndefined()
    expect(click).not.toHaveBeenCalled()
  })

  it('owns one settings prediction per focused menu, releases on replacement and ignores stale serials', () => {
    const { appMenu, editor, open, finish, isFocused } = setup()
    const prepare = (serial: number) => appMenu.beginWindowPreparation(editor as never, serial, 'settings')
    const first = open().serial
    isFocused.mockReturnValue(false)
    expect(prepare(first)).toBeUndefined()
    isFocused.mockReturnValue(true)
    expect(prepare(Number.NaN)).toBeUndefined()
    const signal = prepare(first)
    expect(signal?.aborted).toBe(false)
    expect(prepare(first)).toBeUndefined()
    const second = open().serial
    expect(signal?.aborted).toBe(true)
    expect(prepare(first)).toBeUndefined()
    const active = prepare(second)
    finish(first, null)
    expect(active?.aborted).toBe(false)
    finish(second, null)
    expect(active?.aborted).toBe(true)
    expect(prepare(second)).toBeUndefined()
  })

  it('replaces the menu-owned renderer without cycling between adjacent theme commands', () => {
    const { appMenu, editor, open, finish } = setup()
    const { serial } = open()
    const settings = appMenu.beginWindowPreparation(editor as never, serial, 'settings')
    const studio = appMenu.beginWindowPreparation(editor as never, serial, 'studio')
    expect(settings?.aborted).toBe(true)
    expect(studio?.aborted).toBe(false)
    expect(appMenu.beginWindowPreparation(editor as never, serial, 'settings')).toBeUndefined()
    expect(studio?.aborted).toBe(false)
    finish(serial, null)
    expect(studio?.aborted).toBe(true)
  })

  it('allows the command to claim its window before cleanup, even if another menu opens', () => {
    const { appMenu, editor, open, finish, command, click } = setup()
    Object.assign(command, { id: 'file.preferences' })
    const { serial } = open()
    const signal = appMenu.beginWindowPreparation(editor as never, serial, 'settings')
    const discard = vi.fn()
    signal?.addEventListener('abort', discard)
    click.mockImplementation(() => {
      expect(signal?.aborted).toBe(false)
      signal?.removeEventListener('abort', discard)
      open()
    })
    finish(serial, command.commandId)
    expect(click).toHaveBeenCalledOnce()
    expect(signal?.aborted).toBe(true)
    expect(discard).not.toHaveBeenCalled()
  })

  it('releases unclaimed work even on a failed or invalidated menu action', () => {
    const { appMenu, editor, open, finish, command, click } = setup()
    const { serial } = open()
    const first = appMenu.beginWindowPreparation(editor as never, serial, 'settings')
    click.mockImplementation(() => { throw new Error('failed action') })
    expect(() => finish(serial, command.commandId)).toThrow('failed action')
    expect(first?.aborted).toBe(true)
    const second = appMenu.beginWindowPreparation(editor as never, open().serial, 'settings')
    appMenu.updateAppMenu([])
    expect(second?.aborted).toBe(true)
  })

  it('lists visible categories even when another window is active', () => {
    const { event, handler } = setup()
    const categories = handler('mt::menu::application-categories')(event as never)
    expect(categories).toEqual([
      { index: 0, label: 'File', enabled: true },
      { index: 2, label: 'Format', enabled: false }
    ])
  })

  it('snapshots the requesting editor and executes a nested command once on that window', () => {
    const { editor, event, open, finish, click } = setup()
    const { serial, categories } = open()
    expect(categories).toHaveLength(1)
    expect(categories[0].items.map((entry: { command: number }) => entry.command)).toEqual([10, 12, 14, 15])
    expect(categories[0].items[0].children[0]).toMatchObject({ label: 'Open', accelerator: 'Ctrl+O' })
    expect(categories[0].items[0].children[0]).not.toHaveProperty('click')
    expect(categories[0].items[2].enabled).toBe(false)
    expect(categories[0].items[3]).toMatchObject({ type: 'checkbox', checked: true })
    finish(serial, 11)
    finish(serial, 11)
    expect(click).toHaveBeenCalledExactlyOnceWith(undefined, editor, event.sender)
  })

  describe('Windows title bar presses', () => {
    beforeEach(() => {
      const original = { ...platform }
      Object.assign(platform, { isLinux: false, isWindows: true })
      return () => { Object.assign(platform, original) }
    })

    it('dismisses a menu on a direct caption press even without a move event', () => {
      const { editor, event, open, finish, click } = setup()
      const press = editor.hookWindowMessage.mock.calls.find(([id]) => id === 0x00a1)?.[1]
      const { serial } = open()
      const hit = Buffer.alloc(8)
      hit.writeUInt32LE(2)
      press(hit)
      expect(event.sender.send).toHaveBeenCalledWith('mt::menu::application-categories-changed')
      finish(serial, 11)
      expect(click).not.toHaveBeenCalled()
    })

    it('forwards child window left presses only while the requesting menu is open', () => {
      const { editor, event, open, finish, click } = setup()
      const notify = editor.hookWindowMessage.mock.calls.find(([id]) => id === 0x0210)?.[1]
      const point = Buffer.alloc(8)
      point.writeInt16LE(1250, 0)
      point.writeInt16LE(32, 2)
      const message = Buffer.alloc(8)
      message.writeUInt32LE(0x12340201)
      notify(message, point)
      const { serial } = open()
      message.writeUInt16LE(0x0204)
      notify(message, point)
      message.writeUInt16LE(0x0201)
      notify(message, point)
      finish(serial, 11)
      notify(message, point)
      expect(event.sender.send).toHaveBeenCalledExactlyOnceWith('mt::menu::application-pointer-down', serial, 1250, 32)
      expect(click).toHaveBeenCalledOnce()
    })
  })

  it('rejects subframes, other senders, disabled and stale commands', () => {
    const { event, handler, command, group, file, open, finish, click, appMenu, isFocused } = setup()
    const snapshot = handler('mt::menu::open-application')
    expect(snapshot({ ...event, senderFrame: {} } as never)).toBeNull()
    expect(snapshot({ ...event, sender: { ...event.sender } } as never)).toBeNull()
    for (const id of [null, 10, 12, 13, 14, 42, 11.5]) finish(open().serial, id)
    const older = open()
    const newer = open()
    finish(older.serial, 11)
    group.enabled = false
    finish(newer.serial, 11)
    group.enabled = true
    const hidden = open()
    file.visible = false
    finish(hidden.serial, 11)
    file.visible = true
    const disabled = open()
    command.enabled = false
    finish(disabled.serial, 11)
    command.enabled = true
    const blurred = open()
    isFocused.mockReturnValue(false)
    finish(blurred.serial, 11)
    isFocused.mockReturnValue(true)
    const previous = open()
    appMenu.updateAppMenu([])
    finish(previous.serial, 11)
    expect(click).not.toHaveBeenCalled()
  })
})
