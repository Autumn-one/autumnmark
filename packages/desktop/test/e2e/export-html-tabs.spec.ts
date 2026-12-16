import { expect, test } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('standalone HTML follows the editor width and reveals nested tabs on screen and paper', async() => {
  test.setTimeout(90000)
  const markdown = [
    '# Guide', '[TOC]', '<!-- tabs -->', 'Introduction', '## | Windows', 'First panel',
    '## | Linux', '<!-- tabs -->', '### | Install', 'Install tools', '### | Setup', 'Configure tools',
    '<!-- /tabs -->', '## | ' + 'Long title '.repeat(20), 'Third panel', '<!-- /tabs -->', 'Outside'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { editorLineWidth: '640px' } })
  try {
    const file = test.info().outputPath('tabs.html')
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async() => ({ canceled: false, filePath })
    }, file)
    await page.evaluate(() => {
      window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
        Reflect.set(window, 'lastExport', result.filePath)
      })
    })
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'styledHtml')
    await page.locator('.print-settings-dialog .button-primary').click()
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'lastExport'))).toBe(file)

    const opening = app.waitForEvent('window')
    await app.evaluate(({ BrowserWindow }) => {
      const win = new BrowserWindow({ show: false })
      return win.loadURL('about:blank')
    })
    const reader = await opening
    const url = pathToFileURL(file).href
    await reader.setViewportSize({ width: 1440, height: 900 })
    await reader.goto(url)
    const width = () => reader.locator('article > p').first().evaluate(p => p.clientWidth)
    expect(await width()).toBe(640)
    await expect(reader.getByText('First panel')).toBeVisible()
    await expect(reader.getByText('Install tools')).toBeHidden()
    await reader.getByRole('tab', { name: 'Linux' }).click()
    await expect(reader.getByText('Install tools')).toBeVisible()
    await reader.getByRole('tab', { name: 'Install' }).press('ArrowRight')
    await expect(reader.getByText('Configure tools')).toBeVisible()
    await reader.getByRole('tab', { name: 'Linux' }).press('Home')
    await expect(reader.getByText('First panel')).toBeVisible()
    await reader.locator('.toc-list a[href="#setup"]').click()
    await expect(reader.getByText('Configure tools')).toBeVisible()
    await reader.reload()
    await expect(reader.getByText('Configure tools')).toBeVisible()

    await reader.setViewportSize({ width: 360, height: 700 })
    const viewport = await reader.evaluate(() => document.documentElement.clientWidth)
    expect(await width()).toBe(viewport - 30)
    expect(await reader.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport)
    await reader.emulateMedia({ media: 'print' })
    await expect(reader.getByRole('tablist')).toHaveCount(0)
    for (const text of ['First panel', 'Install tools', 'Configure tools', 'Third panel']) {
      await expect(reader.getByText(text)).toBeVisible()
    }
    await expect(reader.locator('h3#setup')).toBeVisible()
  } finally {
    await app.close()
  }
})
