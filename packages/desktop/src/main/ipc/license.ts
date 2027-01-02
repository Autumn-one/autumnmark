import path from 'node:path'
import { app as electronApp, BrowserWindow, ipcMain, net, powerMonitor, safeStorage, session } from 'electron'
import type { ActivateLicenseInput, LicenseSnapshot } from '@shared/license'
import type Accessor from '../app/accessor'
import { WindowType } from '../windows/base'
import { onInternalChannel } from '../utils/internalIpc'
import { requireModelWindow } from './aiModels'
import type { TokenCipher } from './githubStargazer'
import { EndpointDiscovery } from '../license/discovery'
import { collectDeviceInfo } from '../license/fingerprint'
import { createPinnedHttpsTransport } from '../license/httpsClient'
import { LicenseService } from '../license/service'
import { resolveRuntimeAppVersion, resolveRuntimeBuildId, resolveTrustAnchors } from '../license/trustAnchors'

const electronLicenseCipher: TokenCipher = {
  async canEncrypt(): Promise<boolean> {
    const available = await safeStorage.isAsyncEncryptionAvailable()
    if (!available) return false
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
      return false
    }
    return true
  },
  async encrypt(plainText: string): Promise<string> {
    const encrypted = await safeStorage.encryptStringAsync(plainText)
    return encrypted.toString('base64')
  },
  async decrypt(cipherText: string): Promise<string> {
    const decrypted = await safeStorage.decryptStringAsync(Buffer.from(cipherText, 'base64'))
    return decrypted.result
  }
}

export function registerDonationLicense(
  accessor: Accessor,
  options?: { initialPendingReverify?: boolean }
): LicenseService {
  const anchors = resolveTrustAnchors()
  const storageDir = path.join(accessor.paths.userDataPath, 'license-v1')
  const transport = createPinnedHttpsTransport(
    anchors.rootCaPem,
    url => electronApp.isReady() ? session.defaultSession.resolveProxy(url) : Promise.resolve('DIRECT')
  )
  const discovery = new EndpointDiscovery({
    cachePath: path.join(storageDir, 'endpoint-cache.json'),
    configPublicKeyPem: anchors.configPublicKeyPem,
    allowLoopback: anchors.allowLoopback,
    notifyOverrideUrl: anchors.notifyOverrideUrl,
    fetchSource: (url, init) => net.fetch(url, init),
    transport
  })

  const cipher: TokenCipher = LICENSE_TEST_HOOKS_ENABLED && !electronApp.isPackaged && anchors.useTestKeyring
    ? {
      async canEncrypt(): Promise<boolean> { return true },
      async encrypt(plainText: string): Promise<string> {
        return Buffer.from(plainText, 'utf8').toString('base64')
      },
      async decrypt(cipherText: string): Promise<string> {
        return Buffer.from(cipherText, 'base64').toString('utf8')
      }
    }
    : electronLicenseCipher

  const service = new LicenseService({
    storageDir,
    appVersion: resolveRuntimeAppVersion(),
    buildId: resolveRuntimeBuildId(),
    leasePublicKeyPem: anchors.leasePublicKeyPem,
    discovery,
    transport,
    cipher,
    getDeviceInfo: () => collectDeviceInfo(accessor.paths.userDataPath),
    initialPendingReverify: options?.initialPendingReverify,
    onChanged: (snapshot: LicenseSnapshot) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.webContents.isDestroyed()) {
          win.webContents.send('mt::license::changed', snapshot)
        }
      }
    }
  })

  const stopUpdateNotice = onInternalChannel('license-mark-update-pending', () => {
    service.markUpdatePendingReverify()
  })

  const check = (): void => { void service.checkIfDue() }
  void electronApp.whenReady().then(() => {
    powerMonitor.on('resume', check)
    electronApp.on('browser-window-focus', check)
    check()
  })

  ipcMain.on('mt::license::snapshot', event => {
    event.returnValue = event.senderFrame === event.sender.mainFrame
      ? service.getState()
      : null
  })

  ipcMain.handle('mt::license::state', async(event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    await service.initialize()
    return service.getState()
  })

  ipcMain.handle('mt::license::activate', async(event, input: ActivateLicenseInput) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    if (!input || typeof input.email !== 'string' || typeof input.code !== 'string') {
      await service.initialize()
      return service.getState()
    }
    return service.activate(input)
  })

  ipcMain.handle('mt::license::verify', async(event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    return service.verifyNow(true)
  })

  ipcMain.handle('mt::license::clear', async(event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    await service.initialize()
    return service.clearLocal()
  })

  electronApp.once('will-quit', () => {
    stopUpdateNotice()
    powerMonitor.off('resume', check)
    service.dispose()
  })
  return service
}
