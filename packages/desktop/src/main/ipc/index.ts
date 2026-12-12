import { app, BrowserWindow, ipcMain, net, protocol } from 'electron'
import { pathToFileURL } from 'node:url'
import { compactPreviewSource, diskImageInfo } from '@shared/diskImage'
import { imagePreviewPath } from '../filesystem/diskImage'
import { registerBootInfo } from './bootInfo'
import { registerFsHandlers, type FileOperations } from './fs'
import { registerPathHandlers } from './paths'
import { registerRipgrepHandlers } from './ripgrep'
import { registerUploaderHandlers } from './uploader'
import { registerFontsHandlers } from './fonts'
import { registerShellHandlers } from './shell'
import { registerWindowHandlers } from './window'
import { registerCmdHandlers } from './cmd'
import { registerI18nHandlers } from './i18n'
import { registerDialogHandlers } from './dialog'
import { registerDiagramHandlers } from './diagram'
import { registerLinkHtmlHandler } from './linkHtml'
import { registerImageClipboardHandlers } from './clipboardImage'
import { RemoteContentCache } from './remoteContent'
import { registerEmbeddedImageDrag } from './embeddedImageDrag'

export const registerSandboxIpcHandlers = (fileOperations?: FileOperations): void => {
  registerBootInfo()
  registerFsHandlers(fileOperations)
  registerPathHandlers()
  registerRipgrepHandlers()
  registerUploaderHandlers()
  registerFontsHandlers()
  registerShellHandlers()
  registerWindowHandlers()
  registerCmdHandlers()
  registerI18nHandlers()
  registerDialogHandlers()
  registerDiagramHandlers()
  registerLinkHtmlHandler()
  registerImageClipboardHandlers()
  registerEmbeddedImageDrag()
  const remoteContent = new RemoteContentCache(net.fetch, snapshot => {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('mt::announcement-changed', snapshot)
    }
  })
  ipcMain.handle('mt::remote-content::fetch', (_event, kind: unknown, refresh: unknown) =>
    remoteContent.load(kind, refresh === true)
  )
  void app.whenReady().then(() => {
    protocol.handle('am-image', async request => {
      const source = compactPreviewSource(request.url)
      const info = source && diskImageInfo(source)
      if (!source || !info || request.method !== 'GET') return new Response(null, { status: 404 })
      try {
        const path = await imagePreviewPath(source)
        const result = await net.fetch(pathToFileURL(path).href)
        return new Response(result.body, { headers: {
          'Content-Type': info.mime,
          'Content-Security-Policy': "default-src 'none'",
          'X-Content-Type-Options': 'nosniff'
        } })
      } catch {
        return new Response(null, { status: 422 })
      }
    })
    void remoteContent.load('announcement')
    void remoteContent.load('about')
    const timer = setInterval(() => { void remoteContent.load('announcement', true) }, 15 * 60_000)
    app.once('will-quit', () => clearInterval(timer))
  })
}
