import { expect, test } from '@playwright/test'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown } from './helpers'

const markdown = Array.from({ length: 10 }, (_, i) => `# Heading ${i}\n\nParagraph ${i} about autumn.`).join('\n\n')

test('theme picker previews only in the editor, keeps the reading position and groups each filter', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', followSystemTheme: false, theme: 'pine-ink' }
  })
  try {
    const picker = page.locator('.theme-picker')
    const anchor = page.locator('.mu-container .mu-paragraph').filter({ hasText: 'Paragraph 5 about' }).first()
    await anchor.evaluate(el => {
      el.scrollIntoView({ block: 'center' })
      const range = document.createRange()
      range.selectNodeContents(el)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
    })
    const y = () => anchor.evaluate(el => el.getBoundingClientRect().top)
    const text = () => page.evaluate(() => window.getSelection()?.toString())
    const before = await y()
    const selection = await text()
    expect(selection).toContain('Paragraph 5')
    await clickMenuById(app, 'previewThemes')
    await expect(picker).toBeVisible()
    const filters = picker.locator('.filters button')
    await expect(filters).toHaveText(['全部', '浅色', '深色'])
    const featured = picker.locator('.featured .theme-option')
    await expect(featured.locator('.ginkgo-leaf')).toHaveCount(6)
    await expect(picker.locator('section:not(.featured) .theme-option .ginkgo-leaf')).toHaveCount(0)
    await filters.nth(1).click()
    await expect(featured.locator('.name')).toHaveText(['松风明月', '海棠花笺', '晴空航邮'])
    await expect(picker.locator('[data-theme-id="nord"]')).toHaveCount(0)
    await filters.nth(2).click()
    await expect(featured.locator('.name')).toHaveText(['暮紫日记', '星轨夜航', '鎏金剧场'])
    await expect(picker.locator('[data-theme-id="graphite"]')).toHaveCount(0)
    await featured.first().hover()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect.poll(async() => Math.abs(await y() - before)).toBeLessThan(4)
    expect(await text()).toBe(selection)
    const saved = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(saved.theme).toBe('pine-ink')
    await page.keyboard.down('Space')
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await page.keyboard.up('Space')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await page.keyboard.press('Escape')
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    expect(await text()).toBe(selection)
    await expect.poll(async() => Math.abs(await y() - before)).toBeLessThan(4)
    await page.locator('.theme-picker-trigger').click()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(picker).toBeHidden()
    await expect(page.locator('.theme-picker-trigger')).toContainText('海棠花笺')
    await page.locator('.theme-picker-notice button').first().click()
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
  } finally {
    await app.close()
  }
})

test('command palette preview ends when switching documents and leaves other windows unchanged', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'en', theme: 'pine-ink', followSystemTheme: false },
    suppressErrorDialog: true
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    await expect(settings.locator('.theme-slot strong')).toHaveText('松风明月')
    const editor = await app.browserWindow(page)
    await editor.evaluate(win => {
      win.focus()
      win.webContents.send('mt::show-command-palette')
    })
    const input = page.locator('.command-palette input.search')
    await expect(input).toBeVisible()
    await input.fill('Change Theme')
    await page.locator('.command-palette .command-item').filter({ hasText: 'Change Theme' }).first().click()
    await expect(input).toBeHidden()
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="night-orbit"]').hover()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(settings.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(settings.locator('.theme-slot strong')).toHaveText('松风明月')
    await editor.evaluate(win => win.webContents.send('mt::new-untitled-tab', true, '# Another note'))
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('following the system distinguishes assigning a theme from switching now', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'en', followSystemTheme: true, lightModeTheme: 'pine-ink', darkModeTheme: 'violet-diary' }
  })
  try {
    const prefs = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    const before = await prefs()
    const dark = before.theme === 'violet-diary'
    const picker = page.locator('.theme-picker')
    const menu = dark ? 'previewLightThemes' : 'previewDarkThemes'
    const other = dark ? 'airmail' : 'night-orbit'
    const slot = dark ? 'lightModeTheme' : 'darkModeTheme'
    const current = dark ? 'grand-theatre' : 'begonia-letter'
    await clickMenuById(app, menu)
    await expect(picker.locator('.filters [aria-pressed="true"]')).toHaveText(dark ? 'Light' : 'Dark')
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await expect(picker.locator('.decision')).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: before[slot] })
    await picker.locator('.assign').click()
    await expect(picker).toBeHidden()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: other })
    const label = await app.evaluate(({ Menu }, id) => Menu.getApplicationMenu()?.getMenuItemById(id)?.label, menu)
    expect(label).toContain(dark ? '晴空航邮' : '星轨夜航')
    await clickMenuById(app, 'previewThemes')
    await picker.locator(`[data-theme-id="${current}"]`).click()
    await expect(picker).toBeHidden()
    expect(await prefs()).toMatchObject({ theme: current, followSystemTheme: true, [slot]: other })
    await clickMenuById(app, menu)
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await expect(picker.locator('.assign')).toBeDisabled()
    await picker.locator('.fix').click()
    await expect(picker).toBeHidden()
    expect(await prefs()).toMatchObject({ theme: other, followSystemTheme: false })
    await clickMenuById(app, 'follow-system-theme')
    await expect.poll(prefs).toMatchObject({ theme: current, followSystemTheme: true })
    await clickMenuById(app, 'fixed-theme')
    await expect.poll(prefs).toMatchObject({ theme: current, followSystemTheme: false })
  } finally {
    await app.close()
  }
})
