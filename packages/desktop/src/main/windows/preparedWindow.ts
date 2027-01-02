import { app, ipcMain, type BrowserWindow } from 'electron'
import type BaseWindow from './base'

/** A hidden renderer belongs to its opener until the real command claims it. */
export class PreparedWindow<T extends BaseWindow> {
  private entry?: { window: T; detach: () => void }

  get current() {
    return this.entry?.window
  }

  take(): T | undefined {
    const entry = this.entry
    entry?.detach()
    return entry?.window
  }

  hold(owner: BrowserWindow, window: T, native: BrowserWindow, menu?: AbortSignal): void {
    const contents = native.webContents
    let detached = false
    const discard = (): void => {
      if (detached) return
      detach()
      window.destroy()
    }
    // A pointer passing over the button should not retain a renderer or keep the app alive.
    const timer = setTimeout(discard, 10_000)
    const detach = (): void => {
      if (detached) return
      detached = true
      clearTimeout(timer)
      menu?.removeEventListener('abort', discard)
      owner.off('blur', discard)
      owner.off('closed', discard)
      app.off('before-quit', discard)
      ipcMain.off('broadcast-preferences-changed', discard)
      ipcMain.off('broadcast-experiments-changed', discard)
      ipcMain.off('broadcast-user-data-changed', discard)
      native.off('closed', detach)
      contents.off('render-process-gone', discard)
      contents.off('did-fail-load', discard)
      this.entry = undefined
    }
    owner.once('blur', discard)
    owner.once('closed', discard)
    app.once('before-quit', discard)
    ipcMain.once('broadcast-preferences-changed', discard)
    ipcMain.once('broadcast-experiments-changed', discard)
    ipcMain.once('broadcast-user-data-changed', discard)
    native.once('closed', detach)
    contents.once('render-process-gone', discard)
    contents.once('did-fail-load', discard)
    this.entry = { window, detach }
    if (menu?.aborted) discard()
    else menu?.addEventListener('abort', discard, { once: true })
  }
}
