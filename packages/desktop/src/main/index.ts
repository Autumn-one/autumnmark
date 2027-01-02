import './globalSetting'
import path from 'path'
import { app, dialog, ipcMain, protocol } from 'electron'
import log from 'electron-log'
import { electronApp, optimizer } from '@electron-toolkit/utils'

import cli from './cli'
import { confirmMacUpdate } from './macUpdate'
import { finishWindowsUpdate } from './windowsUpdate'
import { isPortableUpdatable } from './utils/isUpdatable'
import setupExceptionHandler, { initExceptionLogger } from './exceptionHandler'
import setupEnvironment from './app/env'
import type { AppEnvironment } from './app/env'
import { getLogLevel } from './utils'
import Accessor from './app/accessor'
import App from './app'
import { t } from './i18n'
import { registerSandboxIpcHandlers } from './ipc'
import { registerExperiments } from './ipc/experiments'
import { registerDonorFeatures } from '@pro/main'
import { setPlantumlServerSource } from './ipc/diagram'
import { registerUploaderHandlers, setPiclistSecretSource } from './ipc/uploader'
import { registerThemeStudio } from './ipc/themeStudio'
import { registerThemeCatalog } from './ipc/themeCatalog'
import { WindowType } from './windows/base'
import { registerAiModels, requireModelWindow } from './ipc/aiModels'
import { registerSelectionTranslation } from './ipc/selectionTranslation'
import { registerDocumentChat } from './ipc/documentChat'
import { registerAutumnMarkSkill } from './ipc/autumnmarkSkill'
import { registerGitHubStargazer } from './ipc/githubStargazer'
import { APP_ID, APP_NAME } from '@shared/brand'

process.env.MARKTEXT_VERSION = MARKTEXT_VERSION
process.env.MARKTEXT_VERSION_STRING = MARKTEXT_VERSION_STRING

setupExceptionHandler()
const args = cli()
const appEnvironment = setupEnvironment(args as Record<string, unknown>)

const initializeLogger = (env: AppEnvironment): void => {
  log.initialize() // allows listening for logs from the renderer process
  log.transports.console.level = import.meta.env.DEV ? 'info' : 'error'
  log.transports.file.resolvePathFn = () => path.join(env.paths.logPath, 'main.log')
  log.transports.file.level = getLogLevel()
  log.transports.file.sync = true
  initExceptionLogger()
  log.info(`[startup] ${APP_NAME} ${MARKTEXT_VERSION_STRING} ${process.platform} ${process.arch} OS ${process.getSystemVersion()} Electron ${process.versions.electron}`)
}

initializeLogger(appEnvironment)

if (args['--disable-gpu']) {
  app.disableHardwareAcceleration()
}

if (!process.mas && !import.meta.env.DEV) {
  // The running instance reads the files to open from this copy of the command
  // line; see its `second-instance` handler.
  const gotLock = app.requestSingleInstanceLock({ argv: process.argv })
  if (!gotLock) {
    process.stdout.write(t('error.otherInstanceDetected'))
    process.exit(0)
  }
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'am-theme', privileges: { standard: true, secure: true } },
  { scheme: 'am-pdf', privileges: { standard: true, secure: true, stream: true } },
  { scheme: 'am-photo', privileges: { standard: true, secure: true, stream: true } }
])

registerSandboxIpcHandlers({
  async scope(sender) {
    const editor = accessor.windowManager.getEditorForWebContents(sender)
    const paths = editor?.sessionStateId ? accessor.sessionHost.fileAccessPaths(editor.sessionStateId) : undefined
    const imageFolder = await accessor.dataCenter.getItem('imageFolderPath')
    const cliScript = await accessor.dataCenter.getItem('cliScript')
    return {
      projects: paths?.projects ?? [],
      documents: paths?.documents ?? [],
      editor: !!editor,
      settings: accessor.windowManager.getWindowsByType(WindowType.SETTINGS).some(({ win }) => win.browserWindow?.webContents === sender),
      cliScript: typeof cliScript === 'string' ? cliScript : '',
      imageRelativeDirectoryName: accessor.preferences.getItem<string>('imageRelativeDirectoryName'),
      imageRelativeDirectoryBase: accessor.preferences.getItem<string>('imageRelativeDirectoryBase'),
      imageFolder: typeof imageFolder === 'string' ? imageFolder : '',
      userData: accessor.paths.userDataPath
    }
  },
  isDocumentOpen: async pathname => accessor.sessionHost?.isDocumentOpen(pathname) ?? false,
  moveInProject: (sender, request) => {
    const editor = accessor.windowManager.getEditorForWebContents(sender)
    if (!accessor.sessionHost || !editor?.sessionStateId) {
      throw new Error('Project session unavailable')
    }
    return accessor.sessionHost.moveSidebarItem(editor.sessionStateId, request)
  },
  move: (sender, src, dest, write) => {
    const editor = accessor.windowManager.getEditorForWebContents(sender)
    const host = accessor.sessionHost
    if (host && editor?.sessionStateId)
      return host.moveResource(editor.sessionStateId, src, dest, write)
    return write()
  }
})

electronApp.setAppUserModelId(APP_ID)

app.on('browser-window-created', (_, window) => {
  optimizer.watchWindowShortcuts(window)
})

let accessor: Accessor
try {
  accessor = new Accessor(appEnvironment)
} catch (err) {
  const errorObj = err instanceof Error ? err : new Error(String(err))
  const msgHint = errorObj.message.includes('Config schema violation')
    ? t('error.configSchemaViolation')
    : ''
  log.error(t('error.initializationFailed', { hint: msgHint }), errorObj)

  const EXIT_ON_ERROR = !!process.env.MARKTEXT_EXIT_ON_ERROR
  const SHOW_ERROR_DIALOG = !process.env.MARKTEXT_ERROR_INTERACTION
  if (!EXIT_ON_ERROR && SHOW_ERROR_DIALOG) {
    dialog.showErrorBox(
      t('error.startupError'),
      `${msgHint}${errorObj.message}\n\n${errorObj.stack ?? ''}`
    )
  }
  process.exit(1)
}
// Preferences only exist now; the fetch handler refuses everything until it
// knows which server the user configured.
setPlantumlServerSource(() => accessor.preferences.getItem<string>('plantumlServer') ?? '')
setPiclistSecretSource(() => accessor.dataCenter.getPiclistServerKey())
registerUploaderHandlers(async event => {
  requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
  return accessor.dataCenter.uploadPreferences()
})

registerExperiments(accessor)
const savedModelSettings = registerAiModels(accessor)
registerSelectionTranslation(accessor, savedModelSettings)
registerDocumentChat(accessor, savedModelSettings)
registerDonorFeatures(accessor, savedModelSettings, Boolean(args['--update-confirm']))
const skillTheme = registerThemeStudio(accessor, savedModelSettings)
registerAutumnMarkSkill(accessor, skillTheme)
const stargazer = registerGitHubStargazer(accessor)
registerThemeCatalog(accessor, stargazer)

const appController = new App(accessor, args as unknown as { _: string[] })
if (isPortableUpdatable()) {
  // The editor subscribes after mounting. Electron's ready event alone cannot confirm a usable UI.
  ipcMain.once('mt::update-listen', () => {
    void finishWindowsUpdate(args['--update-confirm']).catch(() => {
      log.warn('[updates] unable to finalize portable update')
    })
  })
}
appController.init()
if (process.platform === 'darwin' && app.isPackaged && args['--update-confirm']) {
  const nonce = args['--update-confirm']
  void app.whenReady().then(() => confirmMacUpdate(nonce)).catch(() => {
    log.warn('[updates] unable to confirm macOS startup')
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
