import { BrowserWindow, ipcMain, nativeTheme } from 'electron'
import log from 'electron-log'
import { isWindows } from '../config'
import { onInternalChannel } from '../utils/internalIpc'
import { TypedEmitter } from '@shared/types/typedEmitter'
import { ThemeAccess } from './themeAccess'
import { PreferenceFile } from './preferenceFile'
import type { PreferenceUpdateResult, UserPreferences } from '@shared/types/preferences'

type PreferenceEvents = Record<string, unknown[]>

interface AppPaths {
  readonly preferencesPath: string
}

class Preference extends TypedEmitter<PreferenceEvents> {
  public readonly preferencesPath: string
  public readonly hasPreferencesFile: boolean
  private readonly file: PreferenceFile
  private restriction?: ThemeAccess

  constructor(paths: AppPaths, private readonly isSettings: (sender: Electron.WebContents) => boolean = () => false) {
    super()
    this.preferencesPath = paths.preferencesPath
    this.file = new PreferenceFile(paths.preferencesPath, { dark: nativeTheme.shouldUseDarkColors })
    this.hasPreferencesFile = this.file.exists
    if (this.file.readOnly) log.warn('Preferences are unavailable; using read-only defaults')
    this._listenForIpcMain()
  }

  getAll(): UserPreferences & Record<string, unknown> {
    const prefs = this.file.get()
    return this.restriction ? this.restriction.visible(prefs) : prefs
  }

  setThemeAccess(plugins: ReadonlyMap<string, boolean> | undefined, restoring = false): void {
    const raw = this.file.get()
    this.restriction = plugins ? new ThemeAccess(plugins, raw.localThemes ?? []) : undefined
    if (restoring) return
    if (this.restriction) {
      const patch = this.restriction.fallback(raw)
      if (Object.keys(patch).length) {
        const result = this.file.update(patch)
        if (result.status === 'failed') log.warn('Could not persist the default theme')
      }
    }
    const { theme, lightModeTheme, darkModeTheme, localThemes } = this.getAll()
    ipcMain.emit('broadcast-preferences-changed', { theme, lightModeTheme, darkModeTheme, localThemes })
  }

  update(patch: unknown): PreferenceUpdateResult {
    const prepared = this.restriction && patch && typeof patch === 'object' && !Array.isArray(patch)
      ? this.restriction.prepare(patch)
      : patch
    const result = this.file.update(prepared)
    if (result.status === 'persisted') {
      if (this.restriction) result.preferences = this.restriction.visible(result.preferences)
      ipcMain.emit('broadcast-preferences-changed', { ...(patch as Record<string, unknown>) })
    }
    return result
  }

  setItem(key: string, value: unknown): void {
    this.setItems({ [key]: value })
  }

  getItem<T = unknown>(key: string): T {
    if (this.restriction && ['theme', 'lightModeTheme', 'darkModeTheme', 'localThemes'].includes(key)) {
      return this.getAll()[key] as T
    }
    return this.file.getItem(key) as T
  }

  setItems(settings: Record<string, unknown> | null | undefined): void {
    const result = this.update(settings)
    if (result.status === 'failed') log.warn(`Cannot persist preferences: ${result.reason}`)
  }

  getPreferredEol(): 'lf' | 'crlf' {
    const endOfLine = this.getItem<string>('endOfLine')
    if (endOfLine === 'lf') {
      return 'lf'
    }
    return endOfLine === 'crlf' || isWindows ? 'crlf' : 'lf'
  }

  exportJSON(): void {
    // todo
  }

  importJSON(): void {
    // todo
  }

  _listenForIpcMain(): void {
    ipcMain.on('mt::ask-for-user-preference', (e) => {
      const win = BrowserWindow.fromWebContents(e.sender)
      if (win) {
        win.webContents.send('mt::user-preference', this.getAll())
      }
    })
    ipcMain.on('mt::set-user-preference', (event, settings: Record<string, unknown>) => {
      // These preferences define where an editor may create media assets outside its project.
      if (!settings || typeof settings !== 'object') return
      if ('imageRelativeDirectoryName' in settings || 'imageRelativeDirectoryBase' in settings) {
        if (event.senderFrame !== event.sender.mainFrame || !this.isSettings(event.sender)) return
      }
      this.setItems(settings)
    })
    ipcMain.on('mt::cmd-toggle-autosave', () => {
      this.setItem('autoSave', !this.getItem('autoSave'))
    })

    onInternalChannel('set-user-preference', (settings: Record<string, unknown>) => {
      this.setItems(settings)
    })
  }
}

export default Preference
