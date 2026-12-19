import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { integrationGroups, type IntegrationGroup } from '@shared/types/systemIntegration'
import type WindowManager from '../app/windowManager'
import { t } from '../i18n'
import { WindowType } from '../windows/base'
import { developmentStatus, explorerMenus } from '../windows/explorerMenus'

export function registerSystemIntegration(windows: WindowManager): void {
  if (process.platform !== 'win32') return
  const requireSettings = (event: IpcMainInvokeEvent) => {
    const native = BrowserWindow.fromWebContents(event.sender)
    if (!native || windows.get(native.id)?.type !== WindowType.SETTINGS ||
        native.webContents !== event.sender || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Only the settings window can manage Explorer menus')
    }
  }

  let pending = Promise.resolve()
  const query = (group?: IntegrationGroup, enabled?: boolean) => {
    const result = pending.then(() => explorerMenus(process.execPath, t('integration.open'), group, enabled))
    pending = result.then(() => {}, () => {})
    return result
  }

  ipcMain.handle('mt::integration::status', event => {
    requireSettings(event)
    return app.isPackaged ? query() : developmentStatus
  })
  ipcMain.handle('mt::integration::set', (event, group: IntegrationGroup, enabled: boolean) => {
    requireSettings(event)
    if (!app.isPackaged || !integrationGroups.includes(group) || typeof enabled !== 'boolean') {
      throw new Error('Invalid Explorer menu request')
    }
    return query(group, enabled)
  })
}
