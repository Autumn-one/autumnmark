import { expect, test } from '@playwright/test'
import type { Locator } from 'playwright'
import type { MenuTemplate } from '../../src/shared/types/menu'
import { enterSourceMode, expectNoRendererErrors, getMarkdownContent, launchWithMarkdown } from './helpers'

async function pasteRange(target: Locator, withText: boolean) {
  await target.evaluate(async(node, withText) => {
    const canvas = document.createElement('canvas')
    const preview = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
    if (!preview) throw new Error('Could not create a clipboard preview')
    const data = new DataTransfer()
    data.items.add(new File([preview], 'image.png', { type: 'image/png' }))
    data.setData('text/html', '<table><colgroup><col><col></colgroup><tr><td>Item</td><td>Qty</td></tr><tr><td>Tea</td><td>5</td></tr></table>')
    if (withText) data.setData('text/plain', 'Item\tQty\r\nTea\t5\r\n')
    node.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }))
  }, withText)
}

for (const imageInsertAction of ['compact', 'path']) {
  test('spreadsheet preview never replaces cells or source text with image action ' + imageInsertAction, async() => {
    const { app, page } = await launchWithMarkdown('before', {
      preferences: { imageInsertAction, autoSave: false }, suppressErrorDialog: true
    })
    try {
      const paragraph = page.locator('.mu-paragraph-content').first()
      await paragraph.click()
      await page.keyboard.press('End')
      await pasteRange(paragraph, true)
      await expect(page.locator('.mu-table-inner tr')).toHaveCount(2)
      await expect(page.locator('.mu-table-inner td')).toHaveText(['Item', 'Qty', 'Tea', '5'])
      await enterSourceMode(page, app)
      const source = page.locator('.source-code .cm-content')
      await source.click()
      for (const withText of [true, false]) {
        await page.keyboard.press('ControlOrMeta+a')
        await pasteRange(source, withText)
        await expect.poll(() => getMarkdownContent(page, app)).toBe(withText ? 'Item\tQty\nTea\t5\n' : 'Item\tQty\nTea\t5')
      }
      await expect(page.locator('.embedded-image-chip')).toHaveCount(0)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}

test('the source context menu pastes a tabular range before reading its preview', async() => {
  const { app, page } = await launchWithMarkdown('replace', { preferences: { imageInsertAction: 'compact' } })
  try {
    await enterSourceMode(page, app)
    const source = page.locator('.source-code .cm-content')
    await source.click()
    await page.keyboard.press('ControlOrMeta+a')
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('mt::clipboard::read-paste-text')
      ipcMain.handle('mt::clipboard::read-paste-text', () => 'Item\tQty\nTea\t5')
      ipcMain.removeHandler('mt::clipboard::image-input')
      ipcMain.handle('mt::clipboard::image-input', () => ({ mime: 'image/png', data: new Uint8Array([1]) }))
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: MenuTemplate) => {
        const item = template.find(item => item.id?.startsWith('pasteMenuItem-'))
        if (item?.enabled) event.sender.send('mt::menu::click', { id: item.id })
        event.sender.send('mt::menu::closed', {})
      })
    })
    await source.dispatchEvent('contextmenu', { bubbles: true, cancelable: true })
    await expect.poll(() => getMarkdownContent(page, app)).toBe('Item\tQty\nTea\t5')
  } finally {
    await app.close()
  }
})
