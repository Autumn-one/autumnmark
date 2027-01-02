import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('community builds preserve card data and never request payment or issue donor operations', async() => {
  const trailer = '<!-- autumnmark:cards v1\n{"documentId":"11111111-1111-4111-8111-111111111111","cards":[]}\n-->'
  const { app, page, filePath } = await launchWithMarkdown('# Note\n\nBody text.\n\n' + trailer, {
    preferences: { language: 'en' }
  })
  try {
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::study', { op: 'load', paths: [] })))
      .rejects.toThrow('LICENSE_ACCESS_DENIED')
    expect(await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::sync::request', { op: 'list' })))
      .toMatchObject({ error: 'licenseRequired' })
    const editor = page.locator('.mu-editor:visible').first()
    await editor.click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' edited')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(async() => readFile(filePath, 'utf8')).toContain('edited')
    expect(await readFile(filePath, 'utf8')).toContain(trailer)
    await sendIpcToRenderer(app, 'mt::execute-command-by-id', 'view.study')
    await expect(page.getByTestId('official-build-required').first()).toBeVisible()
    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window', 'license'))
    const settings = await opened
    await expect(settings.getByTestId('official-build-required')).toBeVisible()
    await expect(settings.getByTestId('license-activation')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
