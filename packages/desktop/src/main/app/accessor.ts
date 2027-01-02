import { GlassWindows } from '../windows/glass'
import WindowManager from '../app/windowManager'
import Preference from '../preferences'
import { ExperimentFile } from '../preferences/experiments'
import DataCenter from '../dataCenter'
import Keybindings from '../keyboard/shortcutHandler'
import AppMenu from '../menu'
import { loadMenuCommands } from '../menu/actions'
import { CommandManager, loadDefaultCommands } from '../commands'
import type { AppEnvironment } from './env'
import type AppPaths from './paths'
import { WindowType } from '../windows/base'
import type EditorWindow from '../windows/editor'
import { SessionHost } from '../applicationState/sessionHost'

class Accessor {
  public env: AppEnvironment
  public paths: AppPaths
  public preferences: Preference
  public readonly experiments: ExperimentFile
  public dataCenter: DataCenter
  public commandManager: CommandManager
  public keybindings: Keybindings
  public menu: AppMenu
  public glass: GlassWindows
  public windowManager: WindowManager
  public sessionHost: SessionHost

  constructor(appEnvironment: AppEnvironment) {
    const userDataPath = appEnvironment.paths.userDataPath

    this.env = appEnvironment
    this.paths = appEnvironment.paths

    const isSettings = (sender: Electron.WebContents) =>
      this.windowManager.getWindowsByType(WindowType.SETTINGS).some(({ win }) => win.browserWindow?.webContents === sender)
    this.preferences = new Preference(this.paths, isSettings)
    this.experiments = new ExperimentFile(userDataPath)
    this.glass = new GlassWindows(isSettings, enabled => this.preferences.setGlassRefractionEnabled(enabled),
      () => this.preferences.canUseGlass)
    this.dataCenter = new DataCenter(this.paths, isSettings)

    this.commandManager = CommandManager
    this._loadCommands()

    this.keybindings = new Keybindings(this.commandManager, appEnvironment)
    this.menu = new AppMenu(this.preferences, this.keybindings, userDataPath)
    this.windowManager = new WindowManager(this.menu, this.preferences)
    this.sessionHost = new SessionHost(this)
    this.windowManager.on('fileChanged', (windowId, change, isCurrent) => {
      const editor = this.windowManager.get(windowId) as EditorWindow | undefined
      const host = this.sessionHost
      if (host && editor?.sessionStateId) {
        void host.observeWatchedFile(editor.sessionStateId, change, isCurrent)
          .catch(error => host.report(error, editor.sessionStateId ?? undefined))
      }
    })
  }

  private _loadCommands(): void {
    const { commandManager } = this
    loadDefaultCommands(commandManager)
    loadMenuCommands(commandManager, sender => {
      const editor = this.windowManager.getEditorForWebContents(sender)
      const host = this.sessionHost
      const id = editor?.sessionStateId
      if (!host || !id) return undefined
      return {
        isPdf: documentId => host.isPdfDocument(id, documentId),
        isImage: documentId => host.isImageDocument(id, documentId),
        rename: (documentId, pathname) => host.renameDocument(id, documentId, pathname)
          .catch(error => host.report(error, id)),
        move: documentId => host.moveDocument(id, documentId)
          .catch(error => host.report(error, id)),
        bufferedPdfSource: (documentId, draft) => host.bufferedPdfSource(id, documentId, draft)
      }
    })

    if (this.env.isDevMode) {
      commandManager.__verifyDefaultCommands()
    }
  }
}

export default Accessor
