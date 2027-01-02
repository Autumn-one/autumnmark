import { expect, test } from '@playwright/test'
import type { Page } from 'playwright'
import { themeBases } from '../../src/shared/localTheme'
import { expectNoRendererErrors, launchWithMarkdown } from './helpers'

const launch = () => launchWithMarkdown('# Original document\n', {
  preferences: { language: 'zh-CN', theme: 'nord', followSystemTheme: false },
  windowLayout: { showSideBar: true },
  suppressErrorDialog: true
})

async function openThemeMenu(page: Page) {
  await page.getByRole('menubar').getByRole('menuitem', { name: '主题', exact: true }).click()
  return page.getByRole('menu', { name: '主题', exact: true })
}

test('approaching the gear from the sidebar prepares settings before reaching its footer', async() => {
  const { app, page } = await launch()
  try {
    const editor = await app.browserWindow(page)
    await editor.evaluate(win => win.focus())
    const gear = page.locator('.settings-button')
    const box = await gear.boundingBox()
    if (!box) throw new Error('Missing sidebar gear')
    const prepared = app.waitForEvent('window', { timeout: 5000 })
    const x = box.x + box.width / 2
    await page.mouse.move(x, box.y - 125)
    await page.mouse.move(x, box.y - 42, { steps: 7 })
    const settings = await prepared
    const native = await app.browserWindow(settings)
    expect(await gear.evaluate(el => el.matches(':hover'))).toBe(false)
    expect(await native.evaluate(win => win.isVisible())).toBe(false)
    await gear.click()
    await expect.poll(() => native.evaluate(win => win.isVisible())).toBe(true)
    const tabs = settings.locator('.pref-sidebar .category button')
    await expect(tabs).toHaveCount(13)
    for (const tab of await tabs.all()) await tab.hover()
    await expect(settings.locator('.pref-category.pref-general')).toBeVisible()
    await expect(settings.locator('.pref-sidebar [aria-current]')).toHaveText('通用')
    expect(app.windows()).toHaveLength(2)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('theme preview reuses hidden local rows without opening the sample or changing the editor on hover', async() => {
  test.skip(process.platform === 'darwin', 'System menu bar')
  const { app, page } = await launch()
  try {
    const menu = await openThemeMenu(page)
    const preview = menu.getByRole('menuitem', { name: '预览与切换主题…', exact: true })
    const picker = page.locator('.theme-picker')
    const width = await page.locator('.editor-middle').evaluate(el => el.clientWidth)
    await preview.hover()
    const row = picker.locator('[data-theme-id="nord"]')
    await expect(row).toBeAttached()
    await expect(row).toBeHidden()
    await expect(picker).toHaveAttribute('inert', '')
    await expect(page.locator('.theme-sample')).toHaveCount(0)
    expect(await page.locator('.editor-middle').evaluate(el => el.clientWidth)).toBe(width)
    const node = await row.elementHandle()
    await preview.click()
    await expect(row).toBeVisible()
    expect(await node.evaluate(el => el.isConnected)).toBe(true)
    await node.dispose()
    await expect(page.locator('.theme-sample')).toHaveCount(1)
    await picker.locator('.close-picker').click()
    await expect(picker).toHaveCount(0)
    await page.locator('.theme-picker-trigger').hover()
    await expect(row).toBeAttached()
    await expect(row).toBeHidden()
    await expect(picker).toHaveCount(0, { timeout: 5000 })
    expect((await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))).theme).toBe('nord')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('theme settings and studio hand over their own renderer without creating a draft on hover', async() => {
  test.skip(process.platform === 'darwin', 'System menu bar')
  const { app, page } = await launch()
  try {
    const editor = await app.browserWindow(page)
    await editor.evaluate(win => win.focus())
    const menu = await openThemeMenu(page)
    const settingsItem = menu.getByRole('menuitem', { name: '主题设置…', exact: true })
    const prepared = app.waitForEvent('window', { timeout: 5000 })
    await settingsItem.hover()
    const settings = await prepared
    const native = await app.browserWindow(settings)
    await expect(settings.locator('.pref-category.pref-general')).toBeAttached()
    expect(await native.evaluate(win => win.isVisible())).toBe(false)
    await expect(settings.locator('.pref-theme')).toHaveCount(0)
    await settingsItem.click()
    const create = settings.getByRole('button', { name: '基于当前主题创建', exact: true })
    await expect(create).toBeVisible()
    await expect.poll(() => native.evaluate(win => win.isVisible())).toBe(true)
    const waiting = app.waitForEvent('window', { timeout: 5000 })
    await create.hover()
    const studio = await waiting
    const window = await app.browserWindow(studio)
    await studio.waitForLoadState('domcontentloaded')
    expect(await window.evaluate(win => win.isVisible())).toBe(false)
    await expect(studio.locator('.theme-studio')).toHaveCount(0)
    expect(await studio.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('autumnmark.theme-draft.')))).toEqual([])
    await create.click()
    await expect(studio.locator('.theme-studio')).toBeVisible()
    await expect.poll(() => window.evaluate(win => win.isVisible())).toBe(true)
    await expect(studio.locator('.theme-studio header').getByRole('combobox')).toHaveValue('nord')
    expect(app.windows()).toHaveLength(3)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the theme menu drops a missed studio prediction and claims a new one on the next visit', async() => {
  test.skip(process.platform === 'darwin', 'System menu bar')
  const { app, page } = await launch()
  try {
    const editor = await app.browserWindow(page)
    await editor.evaluate(win => win.focus())
    for (const cancel of [true, false]) {
      const menu = await openThemeMenu(page)
      const create = menu.getByRole('menuitem', { name: '基于当前主题创建', exact: true })
      const waiting = app.waitForEvent('window', { timeout: 5000 })
      await create.hover()
      const studio = await waiting
      const native = await app.browserWindow(studio)
      await studio.waitForLoadState('domcontentloaded')
      expect(studio.url()).toContain('theme-studio.html')
      expect(await native.evaluate(win => win.isVisible())).toBe(false)
      expect(await editor.evaluate(win => win.isFocused())).toBe(true)
      if (cancel) {
        const closed = studio.waitForEvent('close', { timeout: 2500 })
        await page.keyboard.press('Escape')
        await closed
        expect(app.windows()).toHaveLength(1)
        expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('autumnmark.theme-draft.')))).toEqual([])
      } else {
        await create.click()
        await expect(studio.locator('.theme-studio')).toBeVisible()
        await expect.poll(() => native.evaluate(win => win.isVisible())).toBe(true)
        expect(app.windows()).toHaveLength(2)
      }
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('approaching the Theme tab prewarms top thumbnails and reuses them across revisits', async() => {
  const { app, page } = await launch()
  try {
    const opening = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await opening
    await expect(settings.locator('.pref-general h4')).toBeVisible()
    const win = await app.browserWindow(settings)
    await win.evaluate(w => w.setSize(1060, 900))

    const themeTab = settings.locator('.pref-sidebar .category button').filter({ hasText: '主题' })
    const generalTab = settings.locator('.pref-sidebar .category button').filter({ hasText: '通用' })
    await themeTab.hover()
    await expect.poll(() => settings.locator('[data-thumbnail-cache] iframe').count()).toBeGreaterThanOrEqual(4)
    await expect(settings.locator('.pref-theme')).toHaveCount(0)

    const prewarmedFrame = await settings.locator('[data-thumbnail-cache] iframe').first().elementHandle()
    if (!prewarmedFrame) throw new Error('Expected a prewarmed thumbnail frame')

    await themeTab.click()
    const firstCardFrame = settings.locator('.theme-card').first().locator('.theme-preview iframe')
    await expect(firstCardFrame).toBeAttached()
    expect(await firstCardFrame.evaluate((el, cached) => el === cached, prewarmedFrame)).toBe(true)
    await expect(settings.locator('.theme-card')).toHaveCount(themeBases.length)

    await generalTab.click()
    await expect(settings.locator('.pref-general h4')).toBeVisible()
    await expect(settings.locator('.pref-theme')).toHaveCount(0)
    await expect(settings.locator('#setting-theme')).toHaveCount(0)
    await expect.poll(() => settings.locator('[data-thumbnail-cache] iframe').count()).toBeGreaterThanOrEqual(4)

    await themeTab.click()
    await expect(firstCardFrame).toBeAttached()
    expect(await firstCardFrame.evaluate((el, cached) => el === cached, prewarmedFrame)).toBe(true)
    await prewarmedFrame.dispose()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
