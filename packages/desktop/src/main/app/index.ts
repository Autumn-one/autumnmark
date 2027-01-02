import path from 'path'
import fsPromises from 'fs/promises'
import { exec } from 'child_process'
import dayjs from 'dayjs'
import log from 'electron-log'
import { app, BrowserWindow, clipboard, nativeTheme, ipcMain } from 'electron'
import type { BrowserWindowConstructorOptions } from 'electron'
import { isChildOfDirectory } from 'common/filesystem/paths'
import { isLinux, isOsx, isWindows } from '../config'
import parseArgs, { userArguments } from '../cli/parser'
import { normalizeAndResolvePath } from '../filesystem'
import { normalizeCliMarkdownPath, normalizeExplorerPath, normalizeMarkdownPath } from '../filesystem/markdown'
import { confirmAndTrashItem } from '../filesystem/trash'
import { registerKeyboardListeners } from '../keyboard'
import { startAutomaticUpdateChecks } from '../menu/actions/marktext'
import { dockMenu } from '../menu/templates'
import registerSpellcheckerListeners from '../spellchecker'
import { closeImagePathWatchers } from '../utils/imagePathAutoComplement'
import { onInternalChannel } from '../utils/internalIpc'
import { WindowType } from '../windows/base'
import { resolveExistingPath } from '../windows/projectRoots'
import EditorWindow, { type FileOpenOptions } from '../windows/editor'
import SettingWindow from '../windows/setting'
import { PreparedWindow } from '../windows/preparedWindow'
import { setLanguage } from '../i18n'
import { matchSupportedLanguage } from 'common/i18n'
import { getNativeThemeSource } from './nativeTheme'
import { consumeStartupReleaseNotice, sendLatestReleaseNotice } from '../releaseNotice'
import { registerSystemIntegration } from '../ipc/systemIntegration'
import { ExplorerQueue, explorerTargets, isExplorerRequest } from './explorer'
import type Accessor from './accessor'
import type WindowManager from './windowManager'
import type { PreparedSessionWindow } from '@shared/types/applicationState'

interface CliArgs {
  _: string[]
  [flag: string]: unknown
}

interface PathInfo extends FileOpenOptions {
  isDir: boolean
  path: string
}

class App {
  private _accessor: Accessor
  private _args: CliArgs
  private _openFilesCache: PathInfo[]
  private _openFilesTimer: ReturnType<typeof setTimeout> | null
  private _windowManager: WindowManager
  private _themeListenerRegistered: boolean
  private readonly _explorer = new ExplorerQueue(
    target => this._accessor.sessionHost.openFromExplorer(
      target, this._windowManager.getActiveEditorId(), () => this._createEditorWindow()
    ),
    error => this._accessor.sessionHost.report(error)
  )
  private _initialArgumentsConsumed = false
  private _releaseNoticeConsumed = false
  private _hasExplicitStartupTargets = false
  private readonly _preparedSettings = new PreparedWindow<SettingWindow>()

  constructor(accessor: Accessor, args: Partial<CliArgs>) {
    this._accessor = accessor
    this._args = (args as CliArgs) || ({ _: [] } as CliArgs)
    this._openFilesCache = []
    this._openFilesTimer = null
    this._windowManager = this._accessor.windowManager

    this._listenForIpcMain()
    this._themeListenerRegistered = false
  }

  init(): void {
    // Enable these features to use `backdrop-filter` css rules!
    if (isOsx) {
      app.commandLine.appendSwitch('enable-experimental-web-platform-features', 'true')
    }

    app.on('second-instance', (_event, argv, workingDirectory, additionalData) => {
      const { _openFilesCache, _windowManager } = this
      // `argv` lists switches before the other arguments and adds switches of its
      // own, which separates `--user-data-dir <dir>` from its value (#3020), so
      // parse the unchanged copy a second instance sends as additional data.
      // A second instance of a version that doesn't send it falls back to `argv`.
      const sent = additionalData as { argv?: unknown } | null | undefined
      const secondArgv = Array.isArray(sent?.argv) ? (sent.argv as string[]) : argv
      const args = parseArgs(userArguments(secondArgv, !!process.defaultApp, app.getAppPath())) as CliArgs
      if (isExplorerRequest(args)) {
        const targets = explorerTargets(args, workingDirectory, normalizeExplorerPath)
        this._explorer.enqueue(targets)
        return
      }
      const readOnly = args['--read-only'] === true

      const buf: PathInfo[] = []
      for (const pathname of args._) {
        if (pathname.startsWith('--')) {
          continue
        }

        const info = normalizeCliMarkdownPath(path.resolve(workingDirectory, pathname))
        if (info) {
          buf.push({ ...info, ...(readOnly ? { readOnly } : {}) } as PathInfo)
        }
      }

      if (args['--new-window']) {
        this._openPathList(buf, true)
        return
      }

      _openFilesCache.push(...buf)
      if (_openFilesCache.length) {
        this._openFilesToOpen()
      } else {
        const activeWindow = _windowManager.getActiveWindow()
        if (activeWindow) {
          activeWindow.bringToFront()
        }
      }
    })

    app.on('open-file', this.openFile) // macOS only

    app.on('ready', this.ready)

    app.on('window-all-closed', () => {
      closeImagePathWatchers()
      this._windowManager.closeWatcher()
      if (!isOsx) {
        app.quit()
      }
    })

    app.on('activate', () => {
      // macOS only
      // On OS X it's common to re-create a window in the app when the
      // dock icon is clicked and there are no other windows open.
      if (this._windowManager.windowCount === 0) {
        this._startEditorWindows([])
      }
    })

    // Prevent to load webview and opening links or new windows via HTML/JS.
    app.on('web-contents-created', (_event, contents) => {
      contents.on('will-attach-webview', (event) => {
        event.preventDefault()
      })
      contents.on('will-navigate', (event) => {
        event.preventDefault()
      })
      contents.setWindowOpenHandler(() => {
        return { action: 'deny' }
      })
    })
  }

  /**
   * Initialize the main process language from preferences, detecting the
   * system language on first start. Must run after the app is ready —
   * `app.getLocale()` returns an empty string before the ready event — and
   * before the first window is created so menus and the renderer start in
   * the right language.
   */
  private _initializeLanguage(): void {
    try {
      let currentLanguage = this._accessor.preferences.getItem<string>('language')

      if (!currentLanguage) {
        const systemLocale = app.getLocale()
        currentLanguage = matchSupportedLanguage(systemLocale) ?? 'en'
        this._accessor.preferences.setItem('language', currentLanguage)
        log.info(
          `Auto-detected and set language to: ${currentLanguage} (system locale: ${systemLocale})`
        )
      }

      setLanguage(currentLanguage)
      log.info(`Main process language initialized to: ${currentLanguage}`)
    } catch (error) {
      log.error('Failed to initialize main process language:', error)
      setLanguage('en')
    }
  }

  async getScreenshotFileName(): Promise<string> {
    const screenshotFolderPath = (await this._accessor.dataCenter.getItem(
      'screenshotFolderPath'
    )) as string
    const fileName = `${dayjs().format('YYYY-MM-DD-HH-mm-ss')}-screenshot.png`
    return path.join(screenshotFolderPath, fileName)
  }

  ready = (): void => {
    const { _args: args, _openFilesCache } = this
    const { preferences } = this._accessor

    this._initializeLanguage()

    const fromExplorer = !this._initialArgumentsConsumed && isExplorerRequest(args)
    const initial = fromExplorer ? explorerTargets(args, process.cwd(), normalizeExplorerPath) : []
    if (!fromExplorer && !this._initialArgumentsConsumed && args._.length) {
      const readOnly = args['--read-only'] === true
      for (const pathname of args._) {
        if (pathname.startsWith('--')) {
          continue
        }

        const info = normalizeCliMarkdownPath(pathname)
        if (info) {
          _openFilesCache.push({ ...info, ...(readOnly ? { readOnly } : {}) } as PathInfo)
        }
      }
    }

    this._initialArgumentsConsumed = true

    const syncSystemTheme = (): void => {
      const { followSystemTheme, theme, lightModeTheme, darkModeTheme } = preferences.getAll()
      if (!followSystemTheme) return
      const expected = nativeTheme.shouldUseDarkColors ? darkModeTheme : lightModeTheme
      if (theme !== expected) preferences.setItem('theme', expected)
    }

    nativeTheme.themeSource = getNativeThemeSource(preferences.getAll())
    syncSystemTheme()

    if (!this._themeListenerRegistered) {
      this._accessor.glass.start(preferences.getAll())
      onInternalChannel('broadcast-preferences-changed', (change: Record<string, unknown>) => {
        const backgroundChanged = 'theme' in change || 'localThemes' in change
        const glassChanged = 'glassDensity' in change || 'glassFrost' in change || 'glassRefraction' in change ||
          'glassLightColor' in change || 'glassDarkColor' in change
        if ('followSystemTheme' in change || glassChanged || backgroundChanged) {
          const current = preferences.getAll()
          const source = getNativeThemeSource(current)
          if (nativeTheme.themeSource !== source) nativeTheme.themeSource = source
          this._accessor.glass.refresh(current)
        }
        if ('followSystemTheme' in change || 'lightModeTheme' in change || 'darkModeTheme' in change) syncSystemTheme()
      })
      nativeTheme.on('updated', syncSystemTheme)
      this._themeListenerRegistered = true
    }

    if (isOsx) {
      app.dock?.setMenu(dockMenu)
    } else if (isWindows) {
      app.setJumpList([
        {
          type: 'recent'
        },
        {
          type: 'tasks',
          items: [
            {
              type: 'task',
              title: 'New Window',
              description: 'Opens a new window',
              program: process.execPath,
              args: '--new-window',
              iconPath: process.execPath,
              iconIndex: 0
            }
          ]
        }
      ])
    }

    const createWindow = (): void => {
      this._startEditorWindows(_openFilesCache.splice(0), args['--new-window'] === true, initial)
    }

    if (isLinux) {
      let windowCreated = false

      const createWindowOnce = (): void => {
        if (windowCreated) return
        windowCreated = true
        createWindow()
      }

      // Wait for theme to settle (Linux-specific issue?)
      nativeTheme.once('updated', createWindowOnce)
      // Fallback timeout in case 'updated' never fires (no theme change)
      setTimeout(createWindowOnce, 150)
    } else {
      createWindow()
    }

    startAutomaticUpdateChecks(() => this._windowManager.getActiveEditor()?.browserWindow ?? null, preferences)

    //   try {
    //     // write screenshot image into screenshot folder.
    //     await fse.writeFile(screenshotFileName, bufferImage)
    //   } catch (err) {
    //     log.error(err)
    //   }
    // })
  }

  openFile = (event: Electron.Event, pathname: string): void => {
    event.preventDefault()
    const info = normalizeMarkdownPath(pathname)
    if (info) {
      this._openFilesCache.push(info as PathInfo)

      if (app.isReady()) {
        // It might come more files
        if (this._openFilesTimer) {
          clearTimeout(this._openFilesTimer)
        }
        this._openFilesTimer = setTimeout(() => {
          this._openFilesTimer = null
          this._openFilesToOpen()
        }, 100)
      }
    }
  }

  private _startEditorWindows(paths: PathInfo[], forceNewWindow = false, initial: PathInfo[] = []): void {
    if (!this._releaseNoticeConsumed && (paths.length > 0 || initial.length > 0)) {
      this._hasExplicitStartupTargets = true
    }
    const host = this._accessor.sessionHost
    void host.start(paths, prepared => this._createEditorWindow(null, [], [], {}, {}, prepared), forceNewWindow, initial.length > 0)
      .then(() => this._explorer.start(initial))
      .catch(error => host.report(error))
  }

  private _createEditorWindow(
    rootDirectory: string | null = null,
    fileList: string[] = [],
    markdownList: string[] = [],
    options: Partial<BrowserWindowConstructorOptions> = {},
    fileOptions: Record<string, FileOpenOptions> = {},
    preparedSession?: PreparedSessionWindow
  ): EditorWindow {
    const editor = new EditorWindow(this._accessor, preparedSession)
    const nativeWindow = editor.createWindow(
      rootDirectory,
      fileList,
      markdownList,
      options,
      fileOptions
    )
    this._windowManager.add(editor)
    if (this._windowManager.windowCount === 1) {
      this._accessor.menu.setActiveWindow(nativeWindow.id)
    }
    return editor
  }

  private _prepareSettingsWindow(owner: BrowserWindow, menu?: AbortSignal, theme = false): void {
    const existing = this._preparedSettings.current ??
      (this._windowManager.getWindowsByType(WindowType.SETTINGS)[0]?.win as SettingWindow | undefined)
    if (existing) {
      if (theme) existing.preloadTheme()
      return
    }
    const window = new SettingWindow(this._accessor)
    const native = window.createWindow(null, theme)
    this._preparedSettings.hold(owner, window, native, menu)
  }

  private _openFilesToOpen(): void {
    this._openPathList(this._openFilesCache, false)
  }

  /** CLI --new-window groups the explicit targets in one fresh window. */
  private _openPathList(pathsToOpen: PathInfo[], forceNewWindow: boolean = false): void {
    const { _windowManager } = this
    const openFilesInNewWindow = this._accessor.preferences.getItem<boolean>('openFilesInNewWindow')

    const fileOptions: Record<string, FileOpenOptions> = {}
    const fileSet = new Set<string>()
    const directorySet = new Set<string>()
    for (const { allowMissing, isDir, path: pathname, readOnly } of pathsToOpen) {
      if (isDir) {
        directorySet.add(pathname)
      } else {
        fileSet.add(pathname)
        fileOptions[pathname] = {
          ...fileOptions[pathname],
          ...(allowMissing ? { allowMissing: true } : {}),
          ...(readOnly ? { readOnly: true } : {})
        }
      }
    }

    for (const window of _windowManager.windows.values()) {
      if (!forceNewWindow && window.type === WindowType.EDITOR) {
        for (const root of (window as EditorWindow).projectRoots.roots) {
          for (const directory of directorySet) {
            if (resolveExistingPath(directory) === root.key) {
              window.bringToFront()
              directorySet.delete(directory)
            }
          }
        }
      }
    }

    const directoriesToOpen: { rootDirectory: string | null; fileList: string[] }[] = Array.from(
      directorySet
    ).map((dir) => ({
      rootDirectory: dir,
      fileList: []
    }))
    const filesToOpen = Array.from(fileSet)

    if (forceNewWindow) {
      if (directoriesToOpen.length) {
        directoriesToOpen[0].fileList.push(...filesToOpen)
        directoriesToOpen.length = 1
      } else {
        directoriesToOpen.push({ rootDirectory: null, fileList: [...filesToOpen] })
      }
      filesToOpen.length = 0
    }

    if (!forceNewWindow && !openFilesInNewWindow) {
      const isFirstWindow = _windowManager.getActiveEditorId() === null

      for (let i = 0; i < directoriesToOpen.length; ++i) {
        const { fileList, rootDirectory } = directoriesToOpen[i]

        let breakOuterLoop = false
        for (let j = 0; j < filesToOpen.length; ++j) {
          const pathname = filesToOpen[j]
          if (isChildOfDirectory(rootDirectory ?? '', pathname)) {
            if (isFirstWindow) {
              fileList.push(...filesToOpen)
              filesToOpen.length = 0
              breakOuterLoop = true
              break
            }
            fileList.push(pathname)
            filesToOpen.splice(j, 1)
            --j
          }
        }

        if (breakOuterLoop) {
          break
        }
      }

      if (isFirstWindow && directoriesToOpen.length && filesToOpen.length) {
        const { fileList } = directoriesToOpen[0]
        fileList.push(...filesToOpen)
        filesToOpen.length = 0
      } else {
        const windowList = _windowManager.findBestWindowToOpenIn(filesToOpen)
        for (const item of windowList) {
          const { windowId, fileList } = item

          if (fileList.length === 0) {
            continue
          }

          if (windowId !== null) {
            const window = _windowManager.get(windowId) as EditorWindow | undefined
            if (window) {
              window.openTabsFromPaths(fileList, fileOptions)
              window.bringToFront()
              continue
            }
            // else: fallthrough
          }
          this._createEditorWindow(null, fileList, [], {}, fileOptions)
        }
      }

      for (const item of directoriesToOpen) {
        const { rootDirectory, fileList } = item
        this._createEditorWindow(rootDirectory, fileList, [], {}, fileOptions)
      }
    } else {

      for (const pathname of filesToOpen) {
        this._createEditorWindow(null, [pathname], [], {}, fileOptions)
      }

      for (const item of directoriesToOpen) {
        const { rootDirectory, fileList } = item
        this._createEditorWindow(rootDirectory, fileList, [], {}, fileOptions)
      }
    }

    pathsToOpen.length = 0
  }

  private _openSettingsWindow(category?: string | null, setting?: string): void {
    const settingWins = this._windowManager.getWindowsByType(WindowType.SETTINGS)
    if (settingWins.length >= 1) {
      const settings = settingWins[0].win as SettingWindow
      if (category) settings.selectCategory(category, setting)
      settings.bringToFront()
      return
    }
    const prepared = this._preparedSettings.take()
    if (prepared) {
      if (category) prepared.selectCategory(category, setting)
      prepared.open()
      return
    }
    const settings = new SettingWindow(this._accessor)
    settings.createWindow(category)
    if (category && setting) settings.selectCategory(category, setting)
    settings.open()
  }

  private _listenForIpcMain(): void {
    registerKeyboardListeners()
    registerSpellcheckerListeners()
    registerSystemIntegration(this._windowManager, this._accessor.dataCenter)

    ipcMain.on('mt::get-current-language', (event) => {
      const { language } = this._accessor.preferences.getAll()
      event.reply('mt::current-language', language || 'en')
    })

    ipcMain.handle('mt::release-notice::consume-startup', async() => {
      if (this._releaseNoticeConsumed) return null
      this._releaseNoticeConsumed = true
      const language = this._accessor.preferences.getItem<string>('language')
      return consumeStartupReleaseNotice({
        dataCenter: this._accessor.dataCenter,
        currentVersion: app.getVersion(),
        language,
        hasExplicitTargets: this._hasExplicitStartupTargets,
        safeMode: this._accessor.env.safeMode
      })
    })

    onInternalChannel('app-open-release-notice', (win?: BrowserWindow) => {
      const language = this._accessor.preferences.getItem<string>('language')
      const target =
        (win && !win.isDestroyed() ? win : null) ??
        this._windowManager.getActiveEditor()?.browserWindow ??
        null
      if (target) {
        sendLatestReleaseNotice(target, app.getVersion(), language)
        return
      }
      const editor = this._createEditorWindow()
      const nativeWindow = editor.browserWindow
      if (nativeWindow) {
        nativeWindow.webContents.once('did-finish-load', () => {
          sendLatestReleaseNotice(nativeWindow, app.getVersion(), language)
        })
      }
    })

    ipcMain.on('app-create-editor-window', () => {
      this._createEditorWindow()
    })

    onInternalChannel('app-recover-drafts', (sender?: BrowserWindow) => {
      const host = this._accessor.sessionHost
      void host.recoverDrafts(
        prepared => this._createEditorWindow(null, [], [], {}, {}, prepared),
        sender
      ).catch(error => host.report(error))
    })

    onInternalChannel('screen-capture', async(win: BrowserWindow) => {
      if (isOsx) {
        const screenshotFileName = await this.getScreenshotFileName()
        exec('screencapture -i -c', async(err) => {
          if (err) {
            log.error(err)
            return
          }
          // Persist screenshot bitmaps and pass a file path: Chromium no longer supports programmatic paste.
          let savedPath = ''
          try {
            const items = await clipboard.read()
            const item = items.find((entry) => entry.types.includes('image/png'))
            // `screencapture` leaves the clipboard untouched when the user
            // cancels (Esc); skip so we don't insert a stale/empty image.
            if (item) {
              const blob = await item.getType('image/png')
              const bufferImage = Buffer.from(await blob.arrayBuffer())
              await fsPromises.writeFile(screenshotFileName, bufferImage)
              savedPath = screenshotFileName
            }
          } catch (writeErr) {
            log.error(writeErr)
          }
          win.webContents.send('mt::screenshot-captured', savedPath)
        })
      } else {
        // TODO: Do nothing, maybe we'll add screenCapture later on Linux and Windows.
        // if (this.shortcutCapture) {
        //   this.launchScreenshotWin = win
        //   this.shortcutCapture.shortcutCapture()
        // }
      }
    })

    onInternalChannel('app-create-settings-window', (category?: string, setting?: string) => {
      this._openSettingsWindow(category, setting)
    })

    onInternalChannel(
      'app-open-file-by-id',
      (windowId: number, filePath: string, options: Record<string, unknown> = {}) => {
        const openFilesInNewWindow =
          this._accessor.preferences.getItem<boolean>('openFilesInNewWindow')
        if (openFilesInNewWindow) {
          this._createEditorWindow(null, [filePath], [], {}, {
            [filePath]: options as FileOpenOptions
          })
        } else {
          const editor = this._windowManager.get(windowId) as EditorWindow | undefined
          if (editor) {
            editor.openTab(filePath, options, true)
          }
        }
      }
    )
    onInternalChannel('app-open-files-by-id', (windowId: number, fileList: string[]) => {
      const paths = fileList.map(p => normalizeMarkdownPath(p))
        .filter((i): i is PathInfo => i !== null && !i.isDir)
        .map(i => i.path)
      if (!paths.length) return
      if (this._accessor.preferences.getItem<boolean>('openFilesInNewWindow')) {
        this._createEditorWindow(null, paths)
      } else {
        const editor = this._windowManager.get(windowId) as EditorWindow | undefined
        editor?.openTabsFromPaths(paths)
      }
    })

    onInternalChannel('app-open-markdown-by-id', (windowId: number, data: string) => {
      const openFilesInNewWindow = this._accessor.preferences.getItem<boolean>('openFilesInNewWindow')
      if (openFilesInNewWindow) {
        this._createEditorWindow(null, [], [data])
      } else {
        const editor = this._windowManager.get(windowId) as EditorWindow | undefined
        if (editor) {
          editor.openUntitledTab(true, data)
        }
      }
    })

    onInternalChannel(
      'app-open-directory-by-id',
      (windowId: number, pathname: string, openInSameWindow: boolean) => {
        const { openFolderInNewWindow } = this._accessor.preferences.getAll()
        if (openInSameWindow || !openFolderInNewWindow) {
          const editor = this._windowManager.get(windowId) as EditorWindow | undefined
          if (editor) {
            editor.openFolder(pathname)
            return
          }
        }
        this._createEditorWindow(pathname)
      }
    )

    ipcMain.on('mt::app-try-quit', () => {
      app.quit()
    })

    ipcMain.on('mt::open-file-by-window-id', (_e, windowId: number, filePath: string) => {
      const resolvedPath = normalizeAndResolvePath(filePath)
      const openFilesInNewWindow = this._accessor.preferences.getItem<boolean>('openFilesInNewWindow')
      if (openFilesInNewWindow) {
        this._createEditorWindow(null, [resolvedPath])
      } else {
        const editor = this._windowManager.get(windowId) as EditorWindow | undefined
        if (editor) {
          editor.openTab(resolvedPath, {}, true)
        }
      }
    })

    ipcMain.on('mt::open-directory-by-window-id', (_e, windowId: number, dirPath: string) => {
      ipcMain.emit('app-open-directory-by-id', windowId, dirPath)
    })

    ipcMain.on('mt::prepare-setting-window', (event, ...args: unknown[]) => {
      if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return
      const owner = this._windowManager.getEditorForWebContents(event.sender)?.browserWindow
      if (!owner?.isFocused()) return
      // Only a genuinely argument-free request belongs to a standalone button.
      if (!args.length) return this._prepareSettingsWindow(owner)
      const theme = args.length === 2 && args[1] === 'theme'
      if (typeof args[0] !== 'number' || (args.length !== 1 && !theme)) return
      const signal = this._accessor.menu.beginWindowPreparation(owner, args[0], 'settings')
      if (signal) this._prepareSettingsWindow(owner, signal, theme)
    })
    ipcMain.on('mt::open-setting-window', (_event, category?: string) => {
      if (category === 'integration' && isWindows) this._openSettingsWindow('general', 'integration-folders')
      else if (category === 'updates') this._openSettingsWindow('general', 'automaticUpdates')
      else if (category === 'imageUploader') this._openSettingsWindow('images', 'imageUploader')
      else if (category === 'hiddenBottomRightButtons') this._openSettingsWindow('editor', category)
      else this._openSettingsWindow(
        category === 'ai' || category === 'theme' || category === 'sync' || category === 'study' || category === 'license'
          ? category
          : undefined
      )
    })

    ipcMain.on('mt::make-screenshot', (e) => {
      const win = BrowserWindow.fromWebContents(e.sender)
      ipcMain.emit('screen-capture', win)
    })

    ipcMain.on('mt::request-keybindings', (e) => {
      const win = BrowserWindow.fromWebContents(e.sender)
      if (!win) return
      const { keybindings } = this._accessor
      win.webContents.send('mt::keybindings-response', Object.fromEntries(keybindings.keys))
    })

    ipcMain.on('mt::open-keybindings-config', () => {
      const { keybindings } = this._accessor
      keybindings.openConfigInFileManager()
    })

    ipcMain.handle('mt::keybinding-get-pref-keybindings', () => {
      const { keybindings } = this._accessor
      const defaultKeybindings = keybindings.getDefaultKeybindings()
      const userKeybindings = keybindings.getUserKeybindings()
      return { defaultKeybindings, userKeybindings }
    })

    ipcMain.handle('mt::keybinding-save-user-keybindings', async(_event, userKeybindings) => {
      const { keybindings, menu } = this._accessor
      const editorWindows = this._windowManager
        .getWindowsByType(WindowType.EDITOR)
        .map(({ win }) => win.browserWindow)
        .filter((win): win is BrowserWindow => win != null)
      const saved = await keybindings.setUserKeybindings(userKeybindings, editorWindows)
      if (!saved) return false

      menu.updateKeybindings()
      const keybindingMap = Object.fromEntries(keybindings.keys)
      for (const win of editorWindows) {
        win.webContents.send('mt::keybindings-response', keybindingMap)
      }

      return saved
    })

    ipcMain.handle('mt::fs-trash-item', async(event, fullPath: string) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      return confirmAndTrashItem(win, fullPath)
    })
  }
}

export default App
