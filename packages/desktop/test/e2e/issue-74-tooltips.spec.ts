import { expect, test } from '@playwright/test'
import type { Locator } from 'playwright'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown } from './helpers'

async function expectHint(target: Locator, text?: string | RegExp) {
  const page = target.page()
  const hint = page.locator('.mt-icon-tooltip:visible')
  await expect(target.locator('xpath=ancestor-or-self::*[@title]')).toHaveCount(0)
  await expect(target.locator('[title]')).toHaveCount(0)
  await target.hover()
  const expected = text ?? await target.getAttribute('aria-label')
  if (!expected) throw new Error('Missing tooltip label')
  await expect(hint).toHaveText(expected)
  await expect(hint).toBeInViewport({ ratio: 1 })
}

test('font controls switch between one disabled reason and individual hints', async() => {
  const { app, page } = await launchWithMarkdown('Example\n', {
    preferences: { language: 'en', topFormatToolbarItems: ['font'] },
    suppressErrorDialog: true
  })
  try {
    await page.bringToFront()
    const paragraph = page.locator('.mu-paragraph-content').first()
    await paragraph.click()
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.press('Enter')
    const fold = page.locator('.top-format-fold')
    await expectHint(fold)
    await fold.click()
    const font = page.locator('[data-command="font"]')
    await expect(font).toHaveAccessibleDescription('Unavailable here')
    await expectHint(font.locator('.command-trigger'), 'Font size and family · Unavailable here')
    await paragraph.click()
    const size = font.getByRole('textbox', { name: 'Font size' })
    await expect(size).toBeEnabled()
    await expectHint(size, /^Enter a positive size/)
    await expectHint(font.locator('.toolbar-size-presets'))
    await expectHint(font.locator('.toolbar-font-family'), 'Font family')
    await page.keyboard.press('ArrowDown')
    await expect(font).toHaveAccessibleDescription('Unavailable here')
    await expect(page.locator('.mt-icon-tooltip:visible')).toHaveText('Font size and family · Unavailable here')
    await page.keyboard.press('Escape')
    await expect(page.locator('.mt-icon-tooltip')).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('toolbar, announcements and split pane actions share one themed hint', async() => {
  const { app, page } = await launchWithMarkdown('Example\n', {
    preferences: { language: 'en', topFormatToolbarExpanded: true, editorBottomBarStyle: 'corner' },
    windowLayout: { showTabBar: true },
    suppressErrorDialog: true
  })
  try {
    await page.bringToFront()
    await expectHint(page.locator('.announcement-trigger'))
    await expectHint(page.locator('.customize-toolbar'))
    await expectHint(page.getByRole('button', { name: 'Close formatting toolbar' }))
    const collapse = page.getByRole('button', { name: 'Collapse formatting toolbar' })
    await expectHint(collapse)
    await expect(collapse).toHaveAttribute('aria-expanded', 'true')
    await collapse.click()
    const split = page.locator('.pane-menu-btn')
    await expectHint(split)
    await expect(split).toHaveAttribute('aria-haspopup', 'menu')
    await split.click()
    await expect(page.locator('.mt-icon-tooltip')).toHaveCount(0)
    await page.locator('.split-right-btn').click()
    await expect(page.locator('.editor-pane-slot')).toHaveCount(2)
    await expectHint(page.locator('.format-toolbar-trigger'))
    await expectHint(page.locator('.bottom-controls .sidebar-toggle').first())
    await expectHint(page.locator('.bottom-controls .source-toggle').first())
    const theme = page.locator('.theme-picker-trigger').first()
    await expectHint(theme, await theme.locator('span').innerText())
    const stats = page.locator('.document-statistics-trigger').last()
    await expectHint(stats)
    await stats.click()
    await expect(page.locator('.document-statistics-popover:visible')).toHaveCount(1)
    await expect(page.locator('.mt-icon-tooltip')).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('preferences and the standalone theme editor use the same hints', async() => {
  const { app, page } = await launchWithMarkdown('Example\n', { preferences: { language: 'en' }, suppressErrorDialog: true })
  try {
    const openedSettings = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await openedSettings
    await settings.locator('.pref-sidebar').getByRole('button', { name: 'Editing', exact: true }).click()
    await expectHint(settings.locator('.customize-toolbar'))
    const settingsWindow = await app.browserWindow(settings)
    await settingsWindow.evaluate(win => win.close())
    await page.bringToFront()
    const openedStudio = app.waitForEvent('window')
    await clickMenuById(app, 'createThemeFromCurrent')
    const studio = await openedStudio
    await studio.bringToFront()
    await expectHint(studio.locator('.library-trigger'))
    await expectHint(studio.locator('.theme-name'))
    const base = studio.locator('.base-control select')
    await expectHint(base)
    await base.click()
    await expect(studio.locator('.mt-icon-tooltip')).toHaveCount(0)
    await studio.keyboard.press('Escape')
    await expectHint(studio.locator('.tool-icon:visible'))
    await studio.getByRole('button', { name: 'CSS source', exact: true }).click()
    await expectHint(studio.getByRole('button', { name: 'Inspect element' }))
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
