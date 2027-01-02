import path from 'path'
import { BrowserWindow, ipcMain } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'
import { electronLocalshortcut } from 'common/localShortcut'
import BaseWindow, { WindowLifecycle, WindowType } from './base'
import type Accessor from '../app/accessor'
import { supportsBackdrop } from './glass'
import { resolveThemeBackground } from '../app/nativeTheme'
import { centerWindowOptions } from './utils'
import { TITLE_BAR_HEIGHT, preferencesWinOptions, isLinux, isOsx } from '../config'
import log from 'electron-log'

class SettingWindow extends BaseWindow {
  private pendingLocation?: [category: string, setting?: string]
  private registered = false
  private revealed = false
  private opener?: BrowserWindow | null
  private revealTimer?: ReturnType<typeof setTimeout>

  constructor(accessor: Accessor) {
    super(accessor)
    this.type = WindowType.SETTINGS
  }

  createWindow(category: string | null = null, preloadTheme = false): BrowserWindow {
    const { env, keybindings, preferences } = this._accessor
    const winOptions: BrowserWindowConstructorOptions = { ...preferencesWinOptions }
    centerWindowOptions(
      winOptions as BrowserWindowConstructorOptions & {
        width: number
        height: number
        x?: number
        y?: number
      }
    )
    if (isLinux) {
      winOptions.icon = path.join(
        (global as unknown as { __static: string }).__static,
        'logo-96px.png'
      )
    }

    // WORKAROUND: Electron has issues with different DPI per monitor when
    // setting a fixed window size.
    winOptions.resizable = true

    const initialPreferences = preferences.getAll()
    const { titleBarStyle, theme } = initialPreferences
    if (!isOsx) {
      winOptions.titleBarStyle = 'default'
      if (titleBarStyle === 'native') {
        winOptions.frame = true
        // Electron can otherwise grow the minimum size when replaying the menu.
        winOptions.autoHideMenuBar = true
      }
    }

    winOptions.backgroundColor = resolveThemeBackground(theme, initialPreferences.localThemes, initialPreferences)
    const win = (this.browserWindow = new BrowserWindow(winOptions))
    this._accessor.glass.track(win, 'settings', supportsBackdrop(titleBarStyle === 'custom' && !winOptions.frame))
    if (!isOsx) win.removeMenu()

    this.id = win.id
    win.on('unresponsive', () => log.warn(`[settings ${win.id}] unresponsive`))
    win.on('responsive', () => log.info(`[settings ${win.id}] responsive again`))
    win.webContents.on('preload-error', (_event, _path, error) => {
      log.error(`[settings ${win.id}] preload failed`, error)
    })
    win.webContents.on('did-fail-load', (_event, code, desc, _url, mainFrame) => {
      log.error(`[settings ${win.id}] did-fail-load ${code} ${desc}`)
      if (mainFrame && this.registered && !this.revealed) this.destroy()
    })
    win.webContents.on('render-process-gone', (_event, details) => {
      if (details.reason === 'clean-exit') return
      log.error(`[settings ${win.id}] render-process-gone: ${details.reason} (exitCode=${details.exitCode})`)
      if (this.registered && !this.revealed) this.destroy()
    })

    win.webContents.on('did-navigate', () => {
      this.lifecycle = WindowLifecycle.LOADING
    })
    win.webContents.ipc.on('mt::settings-ready', () => {
      if (this.lifecycle === WindowLifecycle.READY) return
      this.lifecycle = WindowLifecycle.READY
      this.activate()
      this.emit('window-ready')
    })

    const onFocus = (): void => {
      this.emit('window-focus')
      win.webContents.send('mt::window-active-status', { status: true })
    }

    const onBlur = (): void => {
      this.emit('window-blur')
      win.webContents.send('mt::window-active-status', { status: false })
    }
    win.on('focus', onFocus)
    win.on('blur', onBlur)
    // macOS can deliver focus/blur after closed; these listeners own a live renderer only.
    win.once('closed', () => {
      win.removeListener('focus', onFocus)
      win.removeListener('blur', onBlur)
    })

    win.on('closed', () => {
      clearTimeout(this.revealTimer)
      this.opener = null
      this.emit('window-closed')

      this.browserWindow = null
    })

    this.lifecycle = WindowLifecycle.LOADING
    const url = this._buildUrlWithSettings(this.id, env, initialPreferences)
    if (preloadTheme) url.searchParams.set('preloadTheme', '1')
    if (category) url.searchParams.set('type', `${WindowType.SETTINGS}/${category}`)
    void win.loadURL(url.toString()).catch(error => {
      if (!win.isDestroyed()) log.error(error)
    })
    win.setSheetOffset(TITLE_BAR_HEIGHT)

    const devToolsAccelerator = keybindings.getAccelerator('view.toggle-dev-tools')
    if (env.debug && devToolsAccelerator) {
      electronLocalshortcut.register(win, devToolsAccelerator, () => {
        win.webContents.toggleDevTools()
      })
    }
    return win
  }

  preloadTheme(): void {
    const load = () => this.browserWindow?.webContents.send('settings::preload-theme')
    if (this.lifecycle === WindowLifecycle.READY) load()
    else this.once('window-ready', load)
  }

  open(): void {
    const win = this.browserWindow
    if (!win || this.registered) return
    this.registered = true
    this.opener = BrowserWindow.getFocusedWindow()
    this._accessor.menu.addSettingMenu(win)
    this._accessor.windowManager.add(this)
    win.on('close', event => {
      this.emit('window-close')
      event.preventDefault()
      ipcMain.emit('window-close-by-id', win.id)
    })
    // Claim synchronously, but don't show an empty Chromium surface. A slow
    // renderer must not leave the user with an indefinitely invisible window.
    this.revealTimer = setTimeout(() => this.reveal(), 500)
    this.activate()
  }

  override bringToFront(): void {
    if (this.revealed) super.bringToFront()
    else this.opener = BrowserWindow.getFocusedWindow()
  }

  private activate(): void {
    const win = this.browserWindow
    if (!win || !this.registered || this.lifecycle !== WindowLifecycle.READY) return
    win.webContents.send('settings::activated')
    if (this.pendingLocation) {
      win.webContents.send('settings::change-tab', ...this.pendingLocation)
      this.pendingLocation = undefined
    }
    this.reveal()
  }

  private reveal(): void {
    const win = this.browserWindow
    if (!win || this.revealed) return
    clearTimeout(this.revealTimer)
    this.revealed = true
    if (this.opener && (this.opener.isDestroyed() || !this.opener.isFocused())) win.showInactive()
    else win.show()
    this.opener = null
  }

  selectCategory(category: string, setting?: string): void {
    const location: [category: string, setting?: string] = setting ? [category, setting] : [category]
    if (this.registered && this.lifecycle === WindowLifecycle.READY) {
      this.browserWindow?.webContents.send('settings::change-tab', ...location)
    } else {
      this.pendingLocation = location
    }
  }

}

export default SettingWindow
