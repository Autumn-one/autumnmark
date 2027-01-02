import log from 'electron-log'
import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { integrationGroups, type IntegrationGroup } from '@shared/types/systemIntegration'
import type WindowManager from '../app/windowManager'
import { t } from '../i18n'
import { WindowType } from '../windows/base'
import type DataCenter from '../dataCenter'
import { developmentStatus, explorerMenus, migrateExplorerFiles } from '../windows/explorerMenus'

export function registerSystemIntegration(windows: WindowManager, store?: Pick<DataCenter, 'getItem' | 'setItem' | 'isWritable'>): void {
  if (process.platform !== 'win32') return
  const requireSettings = (event: IpcMainInvokeEvent) => {
    const native = BrowserWindow.fromWebContents(event.sender)
    if (!native || windows.get(native.id)?.type !== WindowType.SETTINGS ||
        native.webContents !== event.sender || event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Only the settings window can manage Explorer menus')
    }
  }

  let pending = Promise.resolve()
  if (app.isPackaged && store?.isWritable()) {
    pending = pending.then(async() => {
      const migrated = await store.getItem('explorerFilesMigrated')
      if (migrated === true) return
      await migrateExplorerFiles(process.execPath, t('integration.open'))
      await store.setItem('explorerFilesMigrated', true)
    }).catch(error => {
      log.warn('Could not migrate Explorer file menus', error)
    })
  }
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
