import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
    await expect(rows).toHaveCount(15)
    await expect(rows.first()).toContainText('Bold')
    await dialog.getByText('Technical writing', { exact: true }).click()
    const extensions = dialog.getByLabel('Extensions', { exact: true })
    await expect(extensions).toBeChecked()
    await extensions.uncheck()
    await expect(dialog.locator('fieldset').filter({ hasText: 'Insert' }).getByLabel('Extensions', { exact: true })).toBeVisible()
    const draw = dialog.getByLabel('Draw', { exact: true })
    await expect(draw).toBeChecked()
    await draw.uncheck()
    await expect(dialog.locator('fieldset').filter({ hasText: 'Insert' }).getByLabel('Draw', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel('Superscript', { exact: true })).toBeChecked()
    await expect(dialog.getByLabel('Subscript', { exact: true })).toBeChecked()
    await dialog.getByLabel('Subscript', { exact: true }).uncheck()
    await expect(dialog.locator('fieldset').filter({ hasText: 'Inline formatting' }).getByLabel('Subscript', { exact: true })).toBeVisible()
  } finally {
    await app.close()
  }
})

test('adjusts toolbar size live from both entry points, keeps it across resets/themes/restarts', async() => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'mt-toolbar-size-'))
  try {
    const first = await launchWithMarkdown('Note', { userDataDir, preferences })
    try {
      const { app, page } = first
      const root = page.locator('.top-format-toolbar')
      const controls = page.locator('.top-format-controls')
      const measureToolbar = () => page.evaluate(() => {
        const toolbar = document.querySelector('.top-format-toolbar') as HTMLElement
        const bar = document.querySelector('.top-format-controls') as HTMLElement
        const bold = bar.querySelector('.mark-strong') as HTMLElement
        const family = bar.querySelector('.toolbar-font-family .el-select__wrapper') as HTMLElement
        const actions = Array.from(bar.querySelectorAll<HTMLElement>('.top-format-actions > button'))
          .map(btn => Math.round(btn.getBoundingClientRect().height))
        return {
          size: toolbar.dataset.size,
          barHeight: Math.round(bar.getBoundingClientRect().height),
          buttonHeight: Math.round(bold.getBoundingClientRect().height),
          familyHeight: Math.round(family.getBoundingClientRect().height),
          fontSize: parseFloat(getComputedStyle(bar).fontSize),
          actions
        }
      })

      await expect(root).toHaveAttribute('data-size', 'standard')
      const standard = await measureToolbar()
      expect(standard.actions).toEqual([26, 26, 26])
      expect(standard.buttonHeight).toBe(27)
      expect(standard.familyHeight).toBe(27)

      const opened = app.waitForEvent('window')
      await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
      const settings = await opened
      await settings.locator('.pref-sidebar input').fill('topFormatToolbarSize')
      await settings.getByRole('option', { name: /Toolbar size/ }).click()
      const sizeRow = settings.locator('#setting-topFormatToolbarSize')
      await expect(sizeRow).toBeVisible()

      await sizeRow.locator('.el-select__wrapper').click()
      await settings.locator('.el-select-dropdown__item:visible').getByText('Compact', { exact: true }).click()
      await expect(root).toHaveAttribute('data-size', 'compact')
      const compact = await measureToolbar()
      expect(compact.actions).toEqual([22, 22, 22])
      expect(compact.barHeight).toBeLessThan(standard.barHeight)
      expect(compact.fontSize).toBeLessThan(standard.fontSize)
      expect(compact.familyHeight).toBe(23)

      // Open the customizer dialog in the editor window and switch sizes via radio & keyboard.
      await page.locator('.customize-toolbar').click()
      const dialog = page.locator('.toolbar-settings')
      await expect(dialog.getByRole('radio', { name: 'Compact', exact: true })).toBeChecked()
      expect(parseFloat(await dialog.evaluate(el => getComputedStyle(el).fontSize))).toBe(14)

      const largeRadio = dialog.getByRole('radio', { name: 'Large', exact: true })
      await largeRadio.check()
      await expect(root).toHaveAttribute('data-size', 'large')
      await expect(sizeRow).toContainText('Large')
      const large = await measureToolbar()
      expect(large.actions).toEqual([32, 32, 32])
      expect(large.barHeight).toBeGreaterThan(standard.barHeight)
      expect(large.familyHeight).toBe(33)

      await largeRadio.focus()
      await page.keyboard.press('ArrowRight')
      await expect(dialog.getByRole('radio', { name: 'Extra large', exact: true })).toBeChecked()
      await expect(root).toHaveAttribute('data-size', 'extraLarge')
      await expect(sizeRow).toContainText('Extra large')
      const extraLarge = await measureToolbar()
      expect(extraLarge.actions).toEqual([38, 38, 38])
      expect(extraLarge.barHeight).toBeGreaterThan(large.barHeight)
      expect(extraLarge.fontSize).toBeGreaterThan(large.fontSize)
      expect(extraLarge.familyHeight).toBe(39)
      expect(parseFloat(await dialog.evaluate(el => getComputedStyle(el).fontSize))).toBe(14)

      // Presets, undo preset, and restore defaults must not overwrite the user's toolbar size.
      await dialog.getByText('Minimal', { exact: true }).click()
      await dialog.getByText('Undo preset', { exact: true }).click()
      await dialog.getByRole('button', { name: 'Restore defaults' }).click()
      await expect(root).toHaveAttribute('data-size', 'extraLarge')
      await expect(dialog.getByRole('radio', { name: 'Extra large', exact: true })).toBeChecked()
      await dialog.getByRole('button', { name: 'Close' }).click()

      // Switching themes keeps the chosen toolbar size intact.
      await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', {
        followSystemTheme: false,
        theme: 'nord'
      }))
      await expect(root).toHaveAttribute('data-size', 'extraLarge')
      await expect(controls).toBeVisible()
      const saved = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
      expect(saved.topFormatToolbarSize).toBe('extraLarge')
    } finally {
      await first.app.close()
    }

    const second = await launchWithMarkdown('Note', { userDataDir })
    try {
      const { page } = second
      await expect(page.locator('.top-format-toolbar')).toHaveAttribute('data-size', 'extraLarge')
      const height = await page.locator('.top-format-controls .mark-strong').evaluate(el => Math.round(el.getBoundingClientRect().height))
      expect(height).toBe(39)
    } finally {
      await second.app.close()
    }
  } finally {
    rmSync(userDataDir, { recursive: true, force: true })
  }
})
