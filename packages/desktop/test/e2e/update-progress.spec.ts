import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { createServer, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import type * as ElectronUpdater from 'electron-updater'
import type { ElectronApplication } from 'playwright'
import { expectNoRendererErrors, getElectronPath, launchElectron, sendIpcToRenderer } from './helpers'

test('checks and discards a physical app.asar under Electron', () => {
  const electron = getElectronPath()
  const resources = process.platform === 'darwin' ? '../Resources' : 'resources'
  const directory = realpathSync(mkdtempSync(join(tmpdir(), 'autumnmark-archive-')))
  const archive = join(directory, 'app.asar')
  const updateFiles = pathToFileURL(resolve(__dirname, '../../src/main/updateFiles.ts')).href
  try {
    copyFileSync(join(dirname(electron), resources, 'default_app.asar'), archive)
    const script = `
      import { checkAppArchive, discardPortableFiles } from ${JSON.stringify(updateFiles)}
      await checkAppArchive(process.argv[1])
      discardPortableFiles(process.argv[2])
    `
    execFileSync(electron, ['--input-type=module', '-e', script, archive, directory], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, timeout: 15_000
    })
    expect(existsSync(directory)).toBe(false)
  } finally {
    rmSync(directory, { recursive: true, force: true, maxRetries: 3 })
  }
})

test('shows only the cached advertisement for each update dialog opening', async() => {
  const cached = {
    markdown: '## Cached offer\n- **First**\n- ![local](logo.png) ![missing](https://example.org/missing.png)\n[官网地址](https://example.org/)',
    images: { 'logo.png': 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==' },
    expiresAt: Date.now() + 3_600_000
  }
  const { app, page } = await launchElectron([], {
    preferences: { language: 'zh-CN' },
    userDataFiles: { 'update-advertisement.json': JSON.stringify(cached) },
    suppressErrorDialog: true
  })
  try {
    const requests: string[] = []
    await page.route(/^https?:/, route => {
      requests.push(route.request().url())
      return route.abort()
    })
    const ready = { phase: 'ready', version: '99.0.0' } as const
    const dialog = page.getByRole('dialog', { name: '软件更新' })
    const ad = dialog.getByRole('article', { name: '广告' })
    await sendIpcToRenderer(app, 'mt::update-state', ready, true)
    await expect(ad.getByRole('heading')).toHaveText('Cached offer')
    await expect(ad.locator('strong')).toHaveText('First')
    await expect(ad.locator('img')).toHaveAttribute('src', cached.images['logo.png'])
    await expect(ad.getByRole('link', { name: '官网地址' })).toHaveAttribute('href', 'https://example.org/')
    await ad.getByRole('button', { name: '收起' }).click()
    await expect(ad.locator('strong')).toBeHidden()
    await ad.getByRole('button', { name: '展开' }).click()
    await sendIpcToRenderer(app, 'mt::update-advertisement', { ...cached, markdown: '## Next offer' })
    await sendIpcToRenderer(app, 'mt::update-state', ready)
    await expect(ad.getByRole('heading')).toHaveText('Cached offer')
    await dialog.getByRole('button', { name: '稍后' }).click()
    await expect(dialog).toBeHidden()
    await sendIpcToRenderer(app, 'mt::update-state', { phase: 'downloading', version: '99.0.0', progress: null }, true)
    await expect(ad.getByRole('heading')).toHaveText('Next offer')
    await sendIpcToRenderer(app, 'mt::update-state', { phase: 'error', stage: 'download' })
    await expect(dialog.getByRole('button', { name: '重试' })).toBeVisible()
    await expect(ad).toHaveCount(0)
    await dialog.getByRole('button', { name: '关闭', exact: true }).last().click()
    await expect(dialog).toBeHidden()
    await sendIpcToRenderer(app, 'mt::update-advertisement', { ...cached, expiresAt: Date.now() - 1 })
    await sendIpcToRenderer(app, 'mt::update-state', ready, true)
    await expect(dialog.getByRole('button', { name: '重启并安装' })).toBeVisible()
    await expect(ad).toHaveCount(0)
    if (process.platform === 'win32') {
      const manual = dialog.getByRole('button', { name: '手动下载' })
      await expect(manual).toHaveCount(0)
      await sendIpcToRenderer(app, 'mt::update-state', { ...ready, installer: 'portable' }, true)
      await expect(manual).toBeVisible()
      await sendIpcToRenderer(app, 'mt::update-state', { phase: 'error', stage: 'install', installer: 'portable', version: ready.version }, true)
      await expect(manual).toBeVisible()
    }
    await sendIpcToRenderer(app, 'mt::update-state', { ...ready, installer: 'dmg' }, true)
    await expect(dialog.getByRole('button', { name: '打开安装包' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '重启并安装' })).toHaveCount(0)
    await expect(dialog.getByRole('status')).toContainText('退出 AutumnMark')
    await sendIpcToRenderer(app, 'mt::update-state', { ...ready, installer: 'dmg', opened: true }, true)
    await expect(dialog.getByRole('button', { name: '重新打开安装包' })).toBeVisible()
    await expect(dialog.getByRole('status')).toContainText('退出 AutumnMark，再将安装窗口中的新版拖入应用程序并替换')
    await sendIpcToRenderer(app, 'mt::update-state', { phase: 'error', stage: 'check', installer: 'dmg', cached: true }, true)
    await expect(dialog.getByRole('status')).toContainText('已保留已下载的安装包')
    if (process.platform === 'darwin') {
      await expect(dialog.getByRole('button', { name: 'GitHub Releases' })).toBeVisible()
    }
    await expect(dialog.getByRole('button', { name: '重试' })).toBeVisible()
    expect(requests).toEqual([])
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('keeps a manual download running in the background and can ignore the ready version', async() => {
  test.skip(process.platform !== 'win32', 'Exercises the NSIS download provider')
  const payload = Buffer.alloc(2_000_000, 65)
  const file = { url: 'fixture.exe', size: payload.length, sha512: createHash('sha512').update(payload).digest('base64') }
  let packageRequests = 0
  let transfer: ServerResponse | undefined
  let sent = 0
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/latest.yml')) {
      res.end(JSON.stringify({ version: '99.0.0', files: [file], path: file.url, sha512: file.sha512 }))
      return
    }
    if (req.url?.startsWith('/fixture.exe')) {
      packageRequests++
      transfer = res
      res.writeHead(200, { 'Content-Length': payload.length })
      res.flushHeaders()
      return
    }
    res.writeHead(404).end()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
  // Leave the last half pending until the user has put the download in the background.
  const tick = setInterval(() => {
    if (transfer && !transfer.writableEnded && sent < payload.length / 2) {
      transfer.write(payload.subarray(sent, sent + 25000))
      sent += 25000
    }
  }, 100)
  let app: ElectronApplication | undefined
  try {
    const launched = await launchElectron([], {
      preferences: { language: 'zh-CN', titleBarStyle: 'custom' },
      userDataFiles: { 'feed.yml': `provider: generic\nurl: ${url}\nupdaterCacheDirName: update-test\n` },
      suppressErrorDialog: true
    })
    app = launched.app
    const { page } = launched
    await app.evaluate(({ app }) => {
      const modules = process.getBuiltinModule('module')
      const require = modules.createRequire(`${app.getAppPath()}/package.json`)
      const { autoUpdater } = require('electron-updater') as typeof ElectronUpdater
      process.env.LOCALAPPDATA = app.getPath('userData')
      autoUpdater.updateConfigPath = `${app.getPath('userData')}/feed.yml`
      autoUpdater.forceDevUpdateConfig = true
      autoUpdater.disableDifferentialDownload = true
    })
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::check-for-update'))
    const dialog = page.getByRole('dialog', { name: '软件更新' })
    await expect(dialog).toBeVisible()
    const meter = dialog.getByRole('progressbar')
    await expect.poll(async() => Number(await meter.getAttribute('aria-valuenow'))).toBeGreaterThan(0)
    await expect(dialog.locator('.update-details')).toContainText('MB')
    await dialog.getByRole('button', { name: '在后台继续' }).click()
    await expect(dialog).toBeHidden()
    await page.getByRole('button', { name: '软件更新' }).click()
    await expect(meter).toBeVisible()
    await dialog.getByRole('button', { name: '在后台继续' }).click()
    await expect(dialog).toBeHidden()
    expect(transfer).toBeDefined()
    transfer?.end(payload.subarray(sent))
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::check-for-update'))
    await expect(dialog.getByRole('button', { name: '重启并安装' })).toBeVisible()
    await expect(meter).toHaveAttribute('aria-valuenow', '100')
    await dialog.getByRole('button', { name: '稍后' }).click()
    await expect(dialog).toBeHidden()
    const updateButton = page.getByRole('button', { name: '软件更新' })
    await updateButton.click()
    await dialog.getByRole('button', { name: '忽略此版本' }).click()
    await expect(dialog).toBeHidden()
    await expect(updateButton).toBeHidden()
    await expect(page.getByText('已忽略 99.0.0 版本。', { exact: false })).toBeVisible()
    const preferences = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(preferences.ignoredUpdateVersion).toBe('99.0.0')

    await page.evaluate(() => window.electron.ipcRenderer.send('mt::check-for-update'))
    await expect(dialog.getByText('已忽略此版本的后台更新。你可以在这里手动安装。')).toBeVisible()
    await expect(dialog.getByRole('button', { name: '重启并安装' })).toBeEnabled()
    expect(packageRequests).toBe(1)
    await expectNoRendererErrors(app)
  } finally {
    clearInterval(tick)
    server.closeAllConnections()
    server.close()
    if (app) await app.close()
  }
})

test('opens update settings and persists a confirmed switch change', async() => {
  const { app, page } = await launchElectron([], { preferences: { language: 'zh-CN' } })
  try {
    // Expose the packaged UI in the development build without enabling real update requests.
    const bootInfo = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::boot-info-async'))
    await app.evaluate(({ ipcMain }, info) => {
      ipcMain.removeAllListeners('mt::boot-info')
      ipcMain.on('mt::boot-info', event => { event.returnValue = { ...info, isUpdatable: true } })
    }, bootInfo)

    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window', 'updates'))
    const settings = await opened
    const field = settings.locator('#setting-automaticUpdates')
    const control = field.locator('.el-switch')
    const toggle = field.getByRole('switch', { name: '自动更新' })
    const dialog = settings.getByRole('dialog', { name: '关闭自动更新？' })
    const automaticUpdates = () => page.evaluate(async() => {
      const preferences = await window.electron.ipcRenderer.invoke('mt::preferences::get')
      return preferences.automaticUpdates
    })

    await expect(field).toHaveClass(/is-search-target/)
    await expect(toggle).toBeChecked()
    await control.click()
    await dialog.getByRole('button', { name: '取消' }).click()
    await expect(dialog).toBeHidden()
    expect(await automaticUpdates()).toBe(true)

    await control.click()
    await dialog.getByRole('button', { name: '关闭自动更新', exact: true }).click()
    await expect(toggle).not.toBeChecked()
    await expect(settings.getByRole('button', { name: '检查更新' })).toBeEnabled()
    expect(await automaticUpdates()).toBe(false)

    await control.click()
    await expect(toggle).toBeChecked()
    expect(await automaticUpdates()).toBe(true)
  } finally {
    await app.close()
  }
})
