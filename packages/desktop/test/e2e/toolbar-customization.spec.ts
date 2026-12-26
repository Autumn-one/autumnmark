import { expect, test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { clickMenuById, getMarkdownContent, launchWithMarkdown } from './helpers'

const preferences = { topFormatToolbarExpanded: true, language: 'en' }

test('adds and reorders an image command, opens the image tool and restores defaults', async() => {
  const { app, page } = await launchWithMarkdown('', { preferences })
  try {
    const settings = page.getByRole('button', { name: 'Customize toolbar' })
    const image = page.locator('.mark-image')
    await expect(image).toHaveCount(0)
    await settings.click()
    const dialog = page.locator('.toolbar-settings')
    await dialog.getByLabel('Insert image', { exact: true }).check()
    await dialog.getByRole('button', { name: 'Move up Insert image' }).click()
    await dialog.getByRole('button', { name: 'Close' }).click()
    const saved = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(saved.topFormatToolbarItems.slice(-2)).toEqual(['image', 'font'])
    await page.locator('.editor-component .mu-paragraph-content').first().click()
    await image.click()
    await expect(page.locator('.mu-image-selector input.src')).toBeFocused()
    await page.keyboard.press('Escape')
    await settings.click()
    await dialog.getByRole('button', { name: 'Restore defaults' }).click()
    await expect(image).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('inserts a local image from the split toolbar and handles a cancelled menu picker', async() => {
  const path = test.info().outputPath('sample.svg')
  writeFileSync(path, '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"></svg>')
  const { app, page } = await launchWithMarkdown('Note', {
    preferences: { ...preferences, editorLayout: 'split', topFormatToolbarItems: ['image'], imageInsertAction: 'path' }
  })
  try {
    await app.evaluate(({ ipcMain }, file) => {
      ipcMain.removeHandler('mt::ask-for-image-path')
      let picked = false
      ipcMain.handle('mt::ask-for-image-path', () => {
        if (picked) return ''
        picked = true
        return file
      })
    }, path)
    await page.locator('.source-code .cm-content').click()
    await page.keyboard.press('ControlOrMeta+End')
    await page.locator('.mark-image').click()
    await expect.poll(() => getMarkdownContent(page, app)).toContain('sample.svg')
    const text = await getMarkdownContent(page, app)
    await clickMenuById(app, 'imageMenuItem')
    expect(await getMarkdownContent(page, app)).toBe(text)
  } finally {
    await app.close()
  }
})

test('changes the toolbar from editor preferences in another window', async() => {
  const { app, page } = await launchWithMarkdown('Note', { preferences })
  try {
    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await opened
    await settings.locator('.pref-sidebar input').fill('topFormatToolbarItems')
    await settings.getByRole('option', { name: /Customize toolbar/ }).click()
    await settings.locator('#setting-topFormatToolbarItems').click()
    await settings.locator('.toolbar-settings').getByLabel('Insert image', { exact: true }).check()
    await expect(page.locator('.mark-image')).toBeVisible()
  } finally {
    await app.close()
  }
})

test('drags commands and restores the order before a preset', async() => {
  const { app, page } = await launchWithMarkdown('Note', { preferences })
  try {
    await page.locator('.customize-toolbar').click()
    const dialog = page.locator('.toolbar-settings')
    const rows = dialog.locator('[draggable=true]')
    await rows.nth(1).dragTo(rows.first())
    await expect(rows.first()).toContainText('Bold')
    await dialog.getByText('Minimal', { exact: true }).click()
    await expect(rows).toHaveCount(3)
    await dialog.getByText('Undo preset').click()
    await expect(rows).toHaveCount(13)
    await expect(rows.first()).toContainText('Bold')
    await dialog.getByText('Technical writing', { exact: true }).click()
    await expect(dialog.getByLabel('Superscript', { exact: true })).toBeChecked()
    await expect(dialog.getByLabel('Subscript', { exact: true })).toBeChecked()
    await dialog.getByLabel('Subscript', { exact: true }).uncheck()
    await expect(dialog.locator('fieldset').filter({ hasText: 'Inline formatting' }).getByLabel('Subscript', { exact: true })).toBeVisible()
  } finally {
    await app.close()
  }
})
