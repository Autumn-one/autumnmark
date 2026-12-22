import { applyReadingMenu } from './readingMode'
import path from 'path'
import { app, Menu, ipcMain, BrowserWindow, screen } from 'electron'
import log from 'electron-log'
import { isOsx, isWindows } from '../config'
import { updateSidebarMenu } from '../menu/actions/edit'
import { updateFormatMenu } from '../menu/actions/format'
import { updateSelectionMenus, type SelectionState } from '../menu/actions/paragraph'
import { onInternalChannel } from '../utils/internalIpc'
import { viewLayoutChanged } from '../menu/actions/view'
import configureMenu, { configSettingMenu } from '../menu/templates'
import { setLanguage } from '../i18n.js'
import type Preference from '../preferences'
import type Keybindings from '../keyboard/shortcutHandler'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import { RecentDocumentsStore, type RecentDocument } from './recentDocuments'
import type { ResourceMove } from 'common/filesystem/resourceMove'
import type { ApplicationMenuCategory, CategoryPopupPosition } from '@shared/types/menu'

const RECENTLY_USED_DOCUMENTS_FILE_NAME = 'recently-used-documents.json'

export const MenuType = {
  DEFAULT: 0,
  EDITOR: 1,
  SETTINGS: 2
} as const

export type MenuTypeValue = (typeof MenuType)[keyof typeof MenuType]

interface WindowMenuEntry {
  menu: Menu | null
  type: MenuTypeValue
}

interface EditorMenuEntry extends WindowMenuEntry {
  menu: Menu
  type: typeof MenuType.EDITOR
}

interface AddEditorMenuOptions {
  sourceCodeModeEnabled?: boolean
}

interface ThemeMenuChange {
  theme?: string
  followSystemTheme?: boolean
}

// Source mode handles heading/paragraph conversions and video insertion directly;
// other formatting commands target the hidden Muya view.
const SOURCE_MODE_ENABLED_MENU_ITEMS: ReadonlySet<string> = new Set([
  'heading1MenuItem',
  'heading2MenuItem',
  'heading3MenuItem',
  'heading4MenuItem',
  'heading5MenuItem',
  'heading6MenuItem',
  'upgradeHeadingMenuItem',
  'degradeHeadingMenuItem',
  'paragraphMenuItem',
  'videoMenuItem'
])

class AppMenu {
  private _documentModes = new Map<number, boolean>()
  private _documentPresence = new Map<number, boolean>()

  private _applyDocumentMode(windowId: number, update?: (menu: Menu) => void): void {
    const menu = this.windowMenus.get(windowId)?.menu
    if (!menu) return
    if (update) {
      // Updates must see the underlying availability, not the reading-mode override.
      applyReadingMenu(menu, false)
      update(menu)
    }
    applyReadingMenu(
      menu,
      this._documentModes.get(windowId) ?? false,
      this._documentPresence.get(windowId) ?? true
    )
  }

  private readonly _preferences: Preference
  private readonly _keybindings: Keybindings
  private _recentPaths: string[] = []
  private _recentRead?: Promise<RecentDocument[]>
  private readonly _recentDocuments: RecentDocumentsStore
  public readonly RECENTS_PATH: string
  public readonly isOsxOrWindows: boolean
  public activeWindowId: number
  public windowMenus: Map<number, WindowMenuEntry>

  constructor(preferences: Preference, keybindings: Keybindings, userDataPath: string) {
    this._preferences = preferences
    this._keybindings = keybindings

    this.RECENTS_PATH = path.join(userDataPath, RECENTLY_USED_DOCUMENTS_FILE_NAME)
    this._recentDocuments = new RecentDocumentsStore(this.RECENTS_PATH)
    this.isOsxOrWindows = isOsx || isWindows
    this.activeWindowId = -1
    this.windowMenus = new Map()

    this._refreshRecents()
    this._initializeLanguage()

    this._listenForIpcMain()
  }

  addRecentlyUsedDocument(filePath: string, { buffered = false }: { buffered?: boolean } = {}): void {
    // Windows Shell can change the NTFS timestamp used to verify an open buffer's disk version.
    if (this.isOsxOrWindows && !(isWindows && buffered)) app.addRecentDocument(filePath)

    this._recentDocuments.record(filePath)
    this._refreshRecents()
  }

  relocateRecentlyUsedDocuments(move: ResourceMove): void {
    const documents = this._recentDocuments.relocate(move)
    this.updateAppMenu(documents.map(document => document.pathname))
  }

  removeRecentlyUsedDocument(filePath: string): void {
    const documents = this._recentDocuments.remove(filePath)
    this.updateAppMenu(documents.map((document) => document.pathname))
  }

  private _refreshRecents(): void {
    if (this._recentRead) return
    this._recentRead = this._recentDocuments.readAsync()
    void this._recentRead.then(documents => {
      this._recentRead = undefined
      this.updateAppMenu(documents.map(document => document.pathname))
    }).catch(error => {
      this._recentRead = undefined
      log.warn('Unable to refresh recent documents', error)
    })
  }

  getRecentDocuments(): Promise<RecentDocument[]> {
    return this._recentRead ?? this._recentDocuments.readAsync()
  }

  getRecentlyUsedDocuments(): string[] {
    return this._recentPaths
  }

  clearRecentlyUsedDocuments(): void {
    if (this.isOsxOrWindows) app.clearRecentDocuments()

    this._recentDocuments.clear()
    this.updateAppMenu([])
  }

  addDefaultMenu(windowId: number): void {
    const { windowMenus } = this
    const menu = this._buildSettingMenu() // Setting menu is also the fallback menu.
    windowMenus.set(windowId, menu)
  }

  addSettingMenu(window: BrowserWindow): void {
    const { windowMenus } = this
    const menu = this._buildSettingMenu()
    windowMenus.set(window.id, menu)
    if (!isOsx) window.removeMenu()
  }

  addEditorMenu(window: BrowserWindow, options: AddEditorMenuOptions = {}): void {
    const isSourceMode = !!options.sourceCodeModeEnabled || this._preferences.getItem('editorLayout') === 'split'
    const { windowMenus } = this
    const entry = this._buildEditorMenu()
    windowMenus.set(window.id, entry)
    const { menu } = entry

    const sourceCodeModeMenuItem = menu.getMenuItemById('sourceCodeModeMenuItem')
    if (sourceCodeModeMenuItem) {
      sourceCodeModeMenuItem.checked = isSourceMode
    }

    if (isSourceMode) {
      const typewriterModeMenuItem = menu.getMenuItemById('typewriterModeMenuItem')
      const focusModeMenuItem = menu.getMenuItemById('focusModeMenuItem')
      if (typewriterModeMenuItem) typewriterModeMenuItem.enabled = false
      if (focusModeMenuItem) focusModeMenuItem.enabled = false
    }

    if (!isOsx) window.removeMenu()

    const { _keybindings } = this
    _keybindings.registerEditorKeyHandlers(window)

    if (isWindows) {
      // WORKAROUND: Window close event isn't triggered on Windows if `setIgnoreMenuShortcuts(true)` is used (Electron#32674).
      // NB: Remove this immediately if upstream is fixed because the event may be emitted twice.
      _keybindings.registerAccelerator(window, 'Alt+F4', (win: BrowserWindow | null) => {
        if (win && !win.isDestroyed()) {
          win.close()
        }
      })
    }
  }

  removeWindowMenu(windowId: number): void {
    this._documentModes.delete(windowId)
    this._documentPresence.delete(windowId)
    // NOTE: Shortcut handler is automatically unregistered when window is closed.
    const { activeWindowId } = this
    this.windowMenus.delete(windowId)
    if (activeWindowId === windowId) {
      this.activeWindowId = -1
    }
  }

  getWindowMenuById(windowId: number): Menu | null {
    const menu = this.windowMenus.get(windowId)
    if (!menu) {
      log.error(`getWindowMenuById: Cannot find window menu for window id ${windowId}.`)
      throw new Error(`Cannot find window menu for id ${windowId}.`)
    }
    return menu.menu
  }

  has(windowId: number): boolean {
    return this.windowMenus.has(windowId)
  }

  setActiveWindow(windowId: number): void {
    this._applyDocumentMode(windowId)
    if (this.activeWindowId !== windowId) {
      // Off macOS, keep the last editor's application menu while Preferences is focused.
      const menu = this.getWindowMenuById(windowId)
      if (menu) {
        this._setApplicationMenu(menu)
      } else {
        this._removeNativeWindowMenus()
      }
      this.activeWindowId = windowId
    }
  }

  updateAppMenu(recentUsedDocuments?: string[]): void {
    if (!recentUsedDocuments) {
      recentUsedDocuments = this.getRecentlyUsedDocuments()
    }

    this._recentPaths = recentUsedDocuments

    // Electron does not support mutating menu objects after setMenu; rebuild them instead.

    this.windowMenus.forEach((value) => {
      const { menu: oldMenu, type } = value
      if (type !== MenuType.EDITOR || !oldMenu) return

      value.menu = this._buildEditorMenu(recentUsedDocuments, oldMenu).menu
    })

    this._reapplyMenus()
  }

  /** Rebuild menus so accelerator changes appear in every window and the macOS application menu. */
  updateKeybindings(): void {
    const recentUsedDocuments = this.getRecentlyUsedDocuments()
    this.windowMenus.forEach((value) => {
      const { menu: oldMenu, type } = value

      let newMenu: Menu | null
      if (type === MenuType.EDITOR) {
        if (!oldMenu) return
        newMenu = this._buildEditorMenu(recentUsedDocuments, oldMenu).menu
      } else if (type === MenuType.SETTINGS) {
        newMenu = this._buildSettingMenu().menu
        if (!newMenu) return
      } else {
        return
      }

      value.menu = newMenu
    })

    this._reapplyMenus()
  }

  updateLineEndingMenu(windowId: number, lineEnding: string): void {
    const menus = this.getWindowMenuById(windowId)
    if (!menus) return
    const crlfMenu = menus.getMenuItemById('crlfLineEndingMenuEntry')
    const lfMenu = menus.getMenuItemById('lfLineEndingMenuEntry')
    if (lineEnding === 'crlf') {
      if (crlfMenu) crlfMenu.checked = true
    } else {
      if (lfMenu) lfMenu.checked = true
    }
  }

  updateAlwaysOnTopMenu(windowId: number, flag: boolean): void {
    const menus = this.getWindowMenuById(windowId)
    if (!menus) return
    const menu = menus.getMenuItemById('alwaysOnTopMenuItem')
    if (menu) menu.checked = flag
  }

  updateFullScreenMenu(windowId: number, fullScreen: boolean): void {
    const menu = this.windowMenus.get(windowId)?.menu
    if (menu) applyFullScreenMenu(menu, fullScreen)
  }

  updateThemeMenu = ({ theme, followSystemTheme }: ThemeMenuChange = {}): void => {
    this.windowMenus.forEach((value) => {
      const { menu, type } = value
      if (type !== MenuType.EDITOR || !menu) {
        return
      }

      const themeMenus = menu.getMenuItemById('themeMenu')
      if (!themeMenus || !themeMenus.submenu) {
        return
      }

      themeMenus.submenu.items.forEach((item) => {
        if (item.type === 'radio' && typeof followSystemTheme !== 'undefined') {
          item.enabled = !followSystemTheme
        }

        if (item.id === 'follow-system-theme' && typeof followSystemTheme !== 'undefined') {
          item.checked = followSystemTheme
        }

        if (item.type === 'radio' && typeof theme !== 'undefined') {
          item.checked = item.id === theme
        } else if (item.id && item.id === theme) {
          item.checked = true
        }
      })
    })
  }

  updateAutoSaveMenu = (autoSave: boolean): void => {
    this.windowMenus.forEach((value) => {
      const { menu, type } = value
      if (type !== MenuType.EDITOR || !menu) {
        return
      }

      const autoSaveMenu = menu.getMenuItemById('autoSaveMenuItem')
      if (!autoSaveMenu) {
        return
      }
      autoSaveMenu.checked = autoSave
    })
  }

  _buildEditorMenu(recentUsedDocuments: string[] | null = null, previous?: Menu): EditorMenuEntry {
    if (!recentUsedDocuments) {
      recentUsedDocuments = this.getRecentlyUsedDocuments()
    }

    const menuTemplate = configureMenu(this._keybindings, this._preferences, recentUsedDocuments)
    const menu = Menu.buildFromTemplate(menuTemplate)
    if (previous) {
      updateMenuItem(previous, menu, 'sourceCodeModeMenuItem')
      updateMenuItem(previous, menu, 'typewriterModeMenuItem')
      updateMenuItem(previous, menu, 'focusModeMenuItem')
      updateMenuItem(previous, menu, 'sideBarMenuItem', true)
      updateMenuItem(previous, menu, 'rightSideBarMenuItem', true)
      updateMenuItem(previous, menu, 'tocMenuItem')
      updateMenuItem(previous, menu, 'tabBarMenuItem')
      applyFullScreenMenu(menu, !!previous.getMenuItemById('exitFullScreenMenuItem')?.visible)
    }
    return { menu, type: MenuType.EDITOR }
  }

  _buildSettingMenu(): WindowMenuEntry {
    if (isOsx) {
      const menuTemplate = configSettingMenu(this._keybindings)
      const menu = Menu.buildFromTemplate(menuTemplate)
      return { menu, type: MenuType.SETTINGS }
    }
    return { menu: null, type: MenuType.SETTINGS }
  }

  _setApplicationMenu(menu: Menu): void {
    Menu.setApplicationMenu(menu)
    this._removeNativeWindowMenus()
  }

  _reapplyMenus(): void {
    for (const id of this.windowMenus.keys()) this._applyDocumentMode(id)
    const active = this.windowMenus.get(this.activeWindowId)
    if (active?.menu && active.menu !== Menu.getApplicationMenu()) {
      this._setApplicationMenu(active.menu)
    } else {
      this._removeNativeWindowMenus()
    }
  }

  _removeNativeWindowMenus(): void {
    if (isOsx) return

    // Electron attaches the application menu to every window, including preloaded Preferences.
    // Unbinding also unregisters Linux global menus, which hiding the window menu cannot do.
    for (const window of BrowserWindow.getAllWindows()) window.removeMenu()
  }

  async _initializeLanguage(): Promise<void> {
    try {
      const currentLanguage = this._preferences.getItem<string>('language')
      if (currentLanguage) {
        setLanguage(currentLanguage)
      }
    } catch (error) {
      log.error('Failed to initialize main process language:', error)
    }
  }

  _listenForIpcMain(): void {
    ipcMain.handle('mt::menu::application-categories', (event): ApplicationMenuCategory[] => {
      const window = BrowserWindow.fromWebContents(event.sender)
      const menu = window && this.windowMenus.get(window.id)?.menu
      return menu?.items.flatMap((item, index) =>
        item.visible && item.submenu ? [{ index, label: item.label, enabled: item.enabled }] : []
      ) ?? []
    })
    ipcMain.handle(
      'mt::menu::popup-application-category',
      async(event, index: number, position: CategoryPopupPosition): Promise<number | null> => {
        const window = BrowserWindow.fromWebContents(event.sender)
        if (!window || !Number.isInteger(index)) return null
        const menu = this.windowMenus.get(window.id)?.menu
        const item = menu?.items[index]
        if (!menu || !item?.visible || !item.enabled || !item.submenu) return null
        if (!Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return null

        const zoom = event.sender.getZoomFactor()
        const submenu = item.submenu
        const buttons = Array.isArray(position.buttons) ? position.buttons.filter(button => {
          const target = menu.items[button?.index]
          return target?.visible && target.enabled && target.submenu && button.index !== index &&
            [button.left, button.top, button.right, button.bottom].every(Number.isFinite)
        }) : []
        let next: number | null = null
        let timer: ReturnType<typeof setInterval> | undefined
        // Native menus capture pointer events, so DOM hover alone cannot follow the cursor.
        if (buttons.length) {
          // A stationary desktop pointer may be over another button when the menu first opens.
          let initial = position.switching ? null : screen.getCursorScreenPoint()
          timer = setInterval(() => {
            if (next !== null || window.isDestroyed() || !window.isFocused()) return
            const cursor = screen.getCursorScreenPoint()
            if (initial && cursor.x === initial.x && cursor.y === initial.y) return
            initial = null
            if (process.platform === 'linux' && cursor.x === 0 && cursor.y === 0) return
            const origin = window.getContentBounds()
            const x = (cursor.x - origin.x) / zoom
            const y = (cursor.y - origin.y) / zoom
            const hovered = buttons.find(button =>
              x >= button.left && x < button.right && y >= button.top && y < button.bottom)
            if (!hovered) return
            next = hovered.index
            submenu.closePopup(window)
          }, 32)
        }
        try {
          await new Promise<void>((resolve) => {
            submenu.popup({
              window,
              x: Math.round(position.x * zoom),
              y: Math.round(position.y * zoom),
              callback: resolve
            })
          })
          return next !== null && !window.isDestroyed() && window.isFocused() ? next : null
        } finally {
          clearInterval(timer)
        }
      }
    )
    ipcMain.on('mt::update-document-mode', (event, readOnly: boolean, hasDocument = true) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      if (!win) return
      this._documentModes.set(win.id, readOnly)
      this._documentPresence.set(win.id, hasDocument)
      this._applyDocumentMode(win.id)
      event.sender.send('mt::menu::application-categories-changed')
    })
    ipcMain.on('mt::add-recently-used-document', (_e, pathname: string) => {
      this.addRecentlyUsedDocument(pathname)
    })
    ipcMain.handle('mt::get-recently-used-documents', () => this.getRecentDocuments())
    ipcMain.on('mt::remove-recently-used-document', (_e, pathname: string) => {
      this.removeRecentlyUsedDocument(pathname)
    })
    ipcMain.on('mt::update-line-ending-menu', (_e, windowId: number, lineEnding: string) => {
      if (!this.has(windowId)) return
      this._applyDocumentMode(windowId, () => this.updateLineEndingMenu(windowId, lineEnding))
    })
    ipcMain.on(
      'mt::update-format-menu',
      (_e, windowId: number, formats: Record<string, boolean>) => {
        if (!this.has(windowId)) {
          log.error(`UpdateApplicationMenu: Cannot find window menu for window id ${windowId}.`)
          return
        }
        this._applyDocumentMode(windowId, (menu) => updateFormatMenu(menu, formats))
      }
    )
    ipcMain.on('mt::update-sidebar-menu', (_e, windowId: number, value: unknown) => {
      if (!this.has(windowId)) {
        log.error(`UpdateApplicationMenu: Cannot find window menu for window id ${windowId}.`)
        return
      }
      const menu = this.getWindowMenuById(windowId)
      if (menu) updateSidebarMenu(menu, value)
    })
    ipcMain.on(
      'mt::view-layout-changed',
      (_e, windowId: number, viewSettings: Record<string, unknown>) => {
        if (!this.has(windowId)) {
          log.error(`UpdateApplicationMenu: Cannot find window menu for window id ${windowId}.`)
          return
        }
        this._applyDocumentMode(windowId, (menu) => viewLayoutChanged(menu, viewSettings))
      }
    )
    ipcMain.on('mt::editor-selection-changed', (_e, windowId: number, changes: SelectionState) => {
      if (!this.has(windowId)) {
        log.error(`UpdateApplicationMenu: Cannot find window menu for window id ${windowId}.`)
        return
      }
      this._applyDocumentMode(windowId, (menu) => updateSelectionMenus(menu, changes))
    })

    ipcMain.on('mt::set-editor-format-menus-enabled', (_e, windowId: number, enabled: boolean) => {
      if (!this.has(windowId)) return
      this._applyDocumentMode(windowId, (menu) => {
        for (const id of ['paragraphMenuEntry', 'formatMenuItem']) {
          const entry = menu.getMenuItemById(id)
          entry?.submenu?.items.forEach((item) => {
            item.enabled = enabled || (item.id != null && SOURCE_MODE_ENABLED_MENU_ITEMS.has(item.id))
          })
        }
      })
    })

    onInternalChannel('menu-add-recently-used', (pathname: string) => {
      this.addRecentlyUsedDocument(pathname)
    })
    ipcMain.on('menu-clear-recently-used', () => {
      this.clearRecentlyUsedDocuments()
    })

    onInternalChannel('broadcast-preferences-changed', async(prefs: UserPreferencesPatch) => {
      if (prefs.theme !== undefined || prefs.followSystemTheme !== undefined || prefs.localThemes !== undefined ||
        prefs.editorBottomBarStyle !== undefined) {
        this.updateAppMenu()
      }
      if (prefs.autoSave !== undefined) {
        this.updateAutoSaveMenu(prefs.autoSave)
      }
      if (prefs.texMathDollars !== undefined || prefs.githubAlerts !== undefined) {
        this.updateAppMenu()
      }
      if (prefs.showPandocConvert !== undefined) {
        this.updateAppMenu()
      }
      if (prefs.copyParagraphNewlines !== undefined || prefs.translationEnabled !== undefined) {
        this.updateAppMenu()
      }
      if (prefs.language) {
        setLanguage(prefs.language)
        this.updateAppMenu()
      }
    })
  }
}

// Native menu labels are fixed at construction, but visibility can change in place.
const applyFullScreenMenu = (menu: Menu, fullScreen: boolean): void => {
  const enter = menu.getMenuItemById('fullScreenMenuItem')
  const exit = menu.getMenuItemById('exitFullScreenMenuItem')
  if (enter) enter.visible = !fullScreen
  if (exit) exit.visible = fullScreen
}

const updateMenuItem = (oldMenus: Menu, newMenus: Menu, id: string, preserveEnabled = false): void => {
  const oldItem = oldMenus.getMenuItemById(id)
  const newItem = newMenus.getMenuItemById(id)
  if (oldItem && newItem) {
    newItem.checked = oldItem.checked
    if (preserveEnabled) newItem.enabled = oldItem.enabled
  }
}


// Each window owns a menu; switch the application menu when the active window changes.

export const getMenuItemById = (menuId: string): Electron.MenuItem | null => {
  const menus = Menu.getApplicationMenu()
  if (!menus) return null
  return menus.getMenuItemById(menuId)
}

export default AppMenu
