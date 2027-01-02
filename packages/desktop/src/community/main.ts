import { ipcMain } from 'electron'
import { createInitialLicenseSnapshot, LICENSE_ACCESS_DENIED } from '@shared/license'
import type Accessor from '../main/app/accessor'
import type { ChatSettings } from '../main/ipc/openAi'

export function registerDonorFeatures(
  _accessor: Accessor,
  _savedSettings: (id: string) => Promise<ChatSettings>,
  _initialPendingReverify: boolean
): void {
  const snapshot = createInitialLicenseSnapshot(MARKTEXT_VERSION)
  ipcMain.on('mt::license::snapshot', event => {
    event.returnValue = snapshot
  })
  ipcMain.handle('mt::license::state', () => snapshot)
  const deny = (): never => { throw new Error(LICENSE_ACCESS_DENIED) }
  for (const channel of ['mt::license::activate', 'mt::license::verify', 'mt::license::clear', 'mt::study', 'mt::study::cancel']) {
    ipcMain.handle(channel, deny)
  }
  ipcMain.handle('mt::sync::github', () => ({ configured: false, error: 'licenseRequired' }))
  ipcMain.handle('mt::sync::request', () => ({
    summary: { folders: [], defaultId: '', quotaMB: 0, schedule: { onSave: false, periodic: false, intervalMinutes: 5 } },
    error: 'licenseRequired'
  }))
}
