import { expect, test } from '@playwright/test'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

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
    await expect(page.locator('.theme-picker-trigger')).toContainText('海棠花笺')
    await expect(picker).toBeVisible()
    await page.locator('.theme-picker-notice button').first().click()
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
    await picker.locator('aside header button').click()
    await expect(picker).toBeHidden()
  } finally {
    await app.close()
  }
})

test('editing and toggling a resized sidebar keep the preview and editor column in place', async() => {
  const { app, page } = await launchWithMarkdown('Autumn', {
    preferences: { theme: 'pine-ink', followSystemTheme: false, autoSave: false },
    windowLayout: { showSideBar: false }
  })
  try {
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 330 })
    await page.locator('.theme-picker-trigger').click()
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="night-orbit"]').hover()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    const paragraphs = page.locator('.mu-container .mu-paragraph')
    await paragraphs.first().click()
    await page.keyboard.press('End')
    await page.keyboard.type(' sky')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Blue')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await page.keyboard.press('Escape')
    await expect(paragraphs).toHaveText(['Autumn sky!', 'Blue'])
    await expect(picker).toBeVisible()
    const column = () => page.locator('.editor-middle').evaluate(el => {
      const { x, width } = el.getBoundingClientRect()
      return { x, width }
    })
    const before = await column()
    const sidebar = page.locator('.side-bar-left')
    const toggle = page.locator('.sidebar-toggle')
    await toggle.click()
    await expect(sidebar).toBeVisible()
    await expect(picker).toHaveCSS('width', '330px')
    expect(await column()).toEqual(before)
    const win = await app.browserWindow(page)
    await win.evaluate(window => window.setContentSize(720, 470))
    await page.waitForFunction(() => window.innerWidth <= 720)
    await expect(page.locator('#sidebar-opened-files-list')).toBeInViewport()
    const compact = await column()
    const pickerBottom = await picker.evaluate(el => el.getBoundingClientRect().bottom)
    const sidebarTop = await sidebar.evaluate(el => el.getBoundingClientRect().top)
    expect(sidebarTop).toBeCloseTo(pickerBottom, 0)
    await page.locator('#sidebar-tab-outline').click()
    await expect(page.locator('#sidebar-panel-outline')).toBeVisible()
    await toggle.click()
    await expect(sidebar).toBeHidden()
    expect(await column()).toEqual(compact)
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await picker.locator('aside header button').click()
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(paragraphs).toHaveText(['Autumn sky!', 'Blue'])
  } finally {
    await app.close()
  }
})

test('command palette preview stays open across documents and leaves other windows unchanged', async() => {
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
    await expect(page.locator('.mu-container h1')).toContainText('Another note')
    await expect(picker).toBeVisible()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await picker.locator('aside header button').click()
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
    await expect(picker.locator('.decision')).toBeHidden()
    await expect(picker).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: other })
    const label = await app.evaluate(({ Menu }, id) => Menu.getApplicationMenu()?.getMenuItemById(id)?.label, menu)
    expect(label).toContain(dark ? '晴空航邮' : '星轨夜航')
    await clickMenuById(app, 'previewThemes')
    await picker.locator(`[data-theme-id="${current}"]`).click()
    await expect(picker.locator(`[data-theme-id="${current}"] .current`)).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: current, followSystemTheme: true, [slot]: other })
    await clickMenuById(app, menu)
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await expect(picker.locator('.assign')).toBeDisabled()
    await picker.locator('.fix').click()
    await expect(picker.locator(`[data-theme-id="${other}"] .current`)).toBeVisible()
    await picker.locator('aside header button').click()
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
