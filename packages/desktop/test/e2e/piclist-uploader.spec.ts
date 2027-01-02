import { expect, test } from '@playwright/test'
import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { MenuTemplate } from '../../src/shared/types/menu'
import { expectNoRendererErrors, getMarkdownContent, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const pngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAAEnQAABJ0Ad5mH3gAAAAdSURBVDhPY5Cb8P8/JZgBXYBUPGrAqAGjBgwWAwAsZKwfgyie3AAAAABJRU5ErkJggg=='
const pngBytes = Buffer.from(pngBase64, 'base64')
const dataUrl = `data:image/png;base64,${pngBase64}`

const readBody = (req: IncomingMessage): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })

test('configures PicList in preferences, encrypts server key, uploads via conversion and source-mode paste', async() => {
  test.setTimeout(90_000)
  const uploads: Array<{ url: string; contentType: string; body: Buffer }> = []
  let serverAlive = true
  const server = createServer(async(req, res) => {
    const body = await readBody(req)
    const [pathname] = (req.url || '').split('?')
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'GET' && pathname === '/heartbeat') {
      if (!serverAlive) {
        res.statusCode = 503
        res.end(JSON.stringify({ success: false }))
        return
      }
      res.end(JSON.stringify({ success: true, result: 'alive' }))
      return
    }
    if (req.method === 'POST' && pathname === '/upload') {
      uploads.push({
        url: req.url || '',
        contentType: String(req.headers['content-type'] || ''),
        body
      })
      res.end(JSON.stringify({
        success: true,
        result: [`https://cdn.invalid/piclist (${uploads.length}).png`]
      }))
      return
    }
    res.statusCode = 404
    res.end(JSON.stringify({ success: false }))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  const piclistUrl = `http://127.0.0.1:${port}/upload`

  const { app, page } = await launchWithMarkdown(`![demo](${dataUrl})\n`, {
    preferences: { language: 'en', imageInsertAction: 'upload', autoSave: false },
    suppressErrorDialog: true,
    extraArgs: process.platform === 'darwin' ? ['--use-mock-keychain'] : []
  })

  try {
    const dataDir = await app.evaluate(({ app }) => app.getPath('userData'))
    const dataCenterFile = join(dataDir, 'dataCenter.json')
    const secretFile = join(dataDir, 'piclist-secret.json')
    const readDataCenter = () => JSON.parse(readFileSync(dataCenterFile, 'utf8'))

    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window', 'imageUploader'))
    const settings = await opened
    await expect(settings.locator('#setting-imageUploader')).toBeVisible()

    await settings.locator('#setting-imageUploader .el-select__wrapper').click()
    await settings.getByRole('option', { name: 'PicList', exact: true }).click()

    const urlInput = settings.locator('#setting-piclistUrl input')
    const picbedInput = settings.locator('#setting-piclistPicbed input')
    const configInput = settings.locator('#setting-piclistConfigName input')
    const keyInput = settings.locator('#setting-piclistServerKey input')
    const detection = settings.locator('.piclist .command-detection')

    await urlInput.fill('ftp://invalid-scheme')
    await urlInput.press('Tab')
    await expect(settings.locator('#setting-piclistUrl [role="alert"]')).toBeVisible()
    await expect(detection).toHaveAttribute('data-state', 'not-found')

    await urlInput.fill(piclistUrl)
    await urlInput.press('Tab')
    await picbedInput.fill('aws-s3')
    await picbedInput.press('Tab')
    await configInput.fill('Docs')
    await configInput.press('Tab')
    await keyInput.fill('e2e-secret-key')
    await keyInput.press('Tab')

    await expect(detection).toHaveAttribute('data-state', 'found')
    await expect(detection.getByRole('status')).toHaveText('PicList server is running')
    await expect.poll(readDataCenter).toMatchObject({
      currentUploader: 'piclist',
      piclistUrl,
      piclistPicbed: 'aws-s3',
      piclistConfigName: 'Docs',
      piclistHasServerKey: true
    })
    expect(readFileSync(dataCenterFile, 'utf8')).not.toContain('e2e-secret-key')
    expect(existsSync(secretFile)).toBe(true)
    expect(readFileSync(secretFile, 'utf8')).not.toContain('e2e-secret-key')
    await expect(settings.locator('#setting-piclistServerKey input')).toHaveValue('')
    await expect(settings.getByRole('button', { name: 'Remove saved key' })).toBeVisible()

    // Close settings and verify search-jumping directly to a PicList field when reopened on General.
    const settingsWin = await app.browserWindow(settings)
    const closed = settings.waitForEvent('close')
    await settingsWin.evaluate(win => win.close())
    await closed

    const reopenedForSearch = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settingsSearch = await reopenedForSearch
    const searchInput = settingsSearch.getByPlaceholder('Search preferences')
    await searchInput.fill('piclistUrl')
    await settingsSearch.locator('.pref-autocomplete li').first().click()
    await expect(settingsSearch.locator('#setting-piclistUrl')).toHaveClass(/is-search-target/)
    const searchWin = await app.browserWindow(settingsSearch)
    const searchClosed = settingsSearch.waitForEvent('close')
    await searchWin.evaluate(win => win.close())
    await searchClosed

    // Test real end-to-end upload via single image conversion.
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: MenuTemplate) => {
        const items = template.flatMap(item => [item, ...(item.submenu ?? [])])
        const match = items.find(item => item.label === 'Convert image' && item.enabled)
        if (match) event.sender.send('mt::menu::click', { id: match.id })
        event.sender.send('mt::menu::closed', {})
      })
    })
    await page.locator('.mu-embedded-picture img').first().click({ button: 'right' })
    const dialog = page.getByRole('dialog', { name: 'Convert image', exact: true })
    await expect(dialog).toBeVisible()
    const hosted = dialog.getByRole('radio', { name: 'Hosted images' })
    await expect(hosted).toBeEnabled()
    await expect(hosted).toHaveAccessibleDescription(/PicList/)
    await hosted.check()
    await dialog.getByRole('button', { name: 'Upload image' }).click()
    await expect(dialog).toBeHidden()

    expect(uploads).toHaveLength(1)
    const uploadUrl = new URL(uploads[0].url, `http://127.0.0.1:${port}`)
    expect(uploadUrl.pathname).toBe('/upload')
    expect(uploadUrl.searchParams.get('picbed')).toBe('aws-s3')
    expect(uploadUrl.searchParams.get('configName')).toBe('Docs')
    expect(uploadUrl.searchParams.get('key')).toBe('e2e-secret-key')
    expect(uploads[0].contentType).toMatch(/^multipart\/form-data; boundary=/)
    expect(uploads[0].body.includes(pngBytes)).toBe(true)
    expect(await getMarkdownContent(page, app)).toContain('![demo](https://cdn.invalid/piclist%20%281%29.png)')

    // Switch to source code mode and paste a clipboard bitmap image; it must upload through PicList.
    await sendIpcToRenderer(app, 'mt::toggle-view-mode-entry', 'sourceCode')
    await expect(page.locator('.source-code .CodeMirror')).toBeVisible()
    await page.evaluate((b64: string) => {
      const target = document.querySelector('.source-code')
      if (!target) throw new Error('Source code editor container not found')
      const raw = atob(b64)
      const bytes = new Uint8Array(raw.length)
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
      const dt = new DataTransfer()
      dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }))
      target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
    }, pngBase64)

    await expect.poll(() => uploads.length).toBe(2)
    await expect.poll(() => getMarkdownContent(page, app)).toContain('![](https://cdn.invalid/piclist%20%282%29.png)')

    // Verify clearing the saved server key and unreachable status without leaking secrets.
    serverAlive = false
    const reopened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window', 'imageUploader'))
    const settingsAgain = await reopened
    const detectionAgain = settingsAgain.locator('.piclist .command-detection')
    await expect(detectionAgain).toHaveAttribute('data-state', 'not-found')
    await settingsAgain.getByRole('button', { name: 'Remove saved key' }).click()
    await expect.poll(readDataCenter).toMatchObject({ piclistHasServerKey: false })
    expect(existsSync(secretFile)).toBe(false)
    await settingsAgain.locator('.piclist .debug-info summary').click()
    const debugText = await settingsAgain.locator('.piclist .debug-info pre').textContent()
    expect(debugText).toContain('/heartbeat')
    expect(debugText).not.toContain('e2e-secret-key')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})
