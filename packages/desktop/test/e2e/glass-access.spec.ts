import { expect, test } from '@playwright/test'
import { clickMenuById, launchWithMarkdown } from './helpers'
import { mockStargazer, stargazerEnv } from './stargazer'
import type { LocalTheme } from '../../src/shared/localTheme'

const copy: LocalTheme = {
  version: 1, id: 'local:liquid-glass:89e54dd6-77a4-41ec-abd8-4fde0496a040',
  name: 'Night glass', base: 'liquid-glass', values: {}
}
const denied = 'ONLINE_THEME_ACCESS_DENIED'

test('both glass presets require a verified Star even with the personal badge hidden', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Glass', {
    env: stargazerEnv,
    preferences: {
      language: 'zh-CN', titleBarStyle: 'custom', followSystemTheme: false, showStargazerBadge: false,
      theme: 'liquid-glass', lightModeTheme: 'liquid-glass-light', darkModeTheme: 'liquid-glass',
      localThemes: [copy], glassLightColor: '#ffccdd'
    }
  })
  try {
    const prefs = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    const fallback = { theme: 'violet-diary', lightModeTheme: 'pine-ink', darkModeTheme: 'violet-diary',
      localThemes: [], glassLightColor: '#ffccdd' }
    expect(await prefs()).toMatchObject(fallback)
    for (const theme of ['liquid-glass', 'liquid-glass-light', copy.id]) {
      const result = await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), theme)
      expect(result.status).toBe('failed')
    }
    await expect(page.evaluate(theme =>
      window.electron.ipcRenderer.invoke('mt::theme::apply-in-editor', theme, 'liquid-glass', null), copy
    )).rejects.toThrow(denied)
    const picker = page.locator('.theme-picker')
    const light = picker.locator('[data-theme-id="liquid-glass-light"]')
    const dark = picker.locator('[data-theme-id="liquid-glass"]')
    await page.locator('.theme-picker-trigger').click()
    await expect(picker.locator('.theme-star.is-locked')).toHaveText(['星友', '星友'])
    await light.focus()
    await page.keyboard.press('ArrowDown')
    await expect(dark).toBeFocused()
    await expect(picker.locator('.apply-theme')).toHaveCount(0)
    await page.keyboard.press('Enter')
    const dialog = page.locator('.stargazer-dialog')
    await expect(dialog).toBeVisible()
    await dialog.locator('.el-dialog__headerbtn').click()
    await expect(dialog).toBeHidden()
    await light.click()
    await expect(dialog).toBeVisible()
    await dialog.locator('.el-dialog__headerbtn').click()
    await expect(dialog).toBeHidden()
    expect(await prefs()).toMatchObject(fallback)
    const github = await mockStargazer(app, page)
    await expect(light.locator('.theme-star')).toHaveText('星友')
    await expect(picker.locator('.theme-star.is-locked')).toHaveCount(0)
    expect((await prefs()).localThemes).toEqual([copy])
    await light.click()
    await picker.locator('.apply-theme').click()
    await expect.poll(async() => (await prefs()).theme).toBe('liquid-glass-light')
    await picker.locator('.close-picker').click()
    await page.locator('.theme-picker-trigger').click()
    await dark.click()
    await expect(picker.locator('.compare')).toBeEnabled()
    await github.evaluate(state => { state.status = 404 })
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::verify'))
    await expect(picker.locator('.theme-star.is-locked')).toHaveCount(2)
    await expect(picker.locator('.apply-theme')).toHaveCount(0)
    await expect(picker.locator('.compare')).toBeDisabled()
    await expect(page.locator('html')).not.toHaveAttribute('data-glass-surface')
    expect(await prefs()).toMatchObject({ ...fallback, theme: 'pine-ink' })
    await github.evaluate(state => { state.status = 204 })
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::verify'))
    await expect(picker.locator('.theme-star.is-locked')).toHaveCount(0)
    expect(await prefs()).toMatchObject({ theme: 'pine-ink', localThemes: [copy] })
  } finally {
    await app.close()
  }
})

test('settings and Studio exclude locked glass previews and preserve the draft on sign-out', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Notes', {
    env: stargazerEnv, preferences: { language: 'en', theme: 'light', followSystemTheme: false }
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    const search = settings.locator('.theme-search input')
    const cards = settings.locator('.theme-card')
    await search.fill('Stargazer')
    await expect(cards).toHaveCount(2)
    await expect(cards.locator('button')).toHaveCount(2)
    await cards.first().getByRole('button', { name: /Verify GitHub Star/ }).click()
    const dialog = settings.locator('.stargazer-dialog')
    await expect(dialog).toBeVisible()
    await dialog.locator('.el-dialog__headerbtn').click()
    await search.fill('Nord')
    await cards.first().getByRole('button', { name: /Preview/ }).click()
    const preview = settings.locator('.catalog-theme-preview')
    await preview.locator('.preview-picker').click()
    await expect(settings.getByRole('option', { name: /Nord/ })).toBeVisible()
    await expect(settings.getByRole('option', { name: /Liquid Glass/ })).toHaveCount(0)
    await settings.keyboard.press('Escape')
    await preview.locator('.el-dialog__headerbtn').click()
    await expect(settings.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::open', 'liquid-glass', false)))
      .rejects.toThrow(denied)
    const openingStudio = app.waitForEvent('window')
    await settings.getByRole('button', { name: 'Create from current theme' }).click()
    const studio = await openingStudio
    const base = studio.locator('.base-control select')
    await expect(base).toHaveValue('light')
    await expect(base.locator('option[value^="liquid-glass"]')).toHaveCount(0)
    await studio.locator('.library-trigger').click()
    const library = studio.locator('.library-menu')
    const glass = library.locator('.featured-group li').filter({ hasText: 'Liquid Glass · Dark' })
    await expect(glass.locator('.theme-row')).toBeDisabled()
    await expect(glass.locator('.copy-theme')).toBeDisabled()
    await studio.keyboard.press('Escape')
    await expect(studio.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::start-sign-in')))
      .rejects.toThrow('invalidRequest')
    await expect(studio.evaluate(theme => window.electron.ipcRenderer.invoke('mt::theme::save', theme, true), copy))
      .rejects.toThrow(denied)
    await expect(studio.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::generate', {
      id: 'glass', profileId: 'none', base: 'liquid-glass', css: '', baseCss: '', messages: []
    }))).rejects.toThrow(denied)
    await studio.locator('input[accept=".json"]').setInputFiles({
      name: 'glass.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy))
    })
    await expect(studio.locator('.theme-studio')).toContainText('Star AutumnMark on GitHub')
    await mockStargazer(app, page)
    await expect(base.locator('option[value^="liquid-glass"]')).toHaveCount(2)
    await base.selectOption('liquid-glass')
    await search.fill('Stargazer')
    await cards.first().getByRole('button', { name: /Preview/ }).click()
    await expect(preview).toBeVisible()
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::sign-out'))
    await expect(preview).toBeHidden()
    await expect(base).toHaveValue('light')
    await studio.locator('.library-trigger').click()
    const draft = library.locator('.library-group:not(.featured-group) .theme-row').filter({ has: studio.locator('.theme-star') })
    await expect(draft).toBeDisabled()
    await mockStargazer(app, page)
    await expect(draft).toBeEnabled()
    await draft.click()
    await expect(base).toHaveValue('liquid-glass')
    await base.selectOption('light')
    await studio.locator('.version-history-trigger').click()
    const history = studio.locator('.theme-history-dialog')
    await history.locator('.history-entry').nth(1).click()
    await history.locator('.detail-switch button').last().click()
    await expect(history.locator('.version-preview')).toBeVisible()
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::sign-out'))
    await expect(history.locator('.version-preview')).toHaveCount(0)
    await expect(history.locator('.theme-star.is-locked')).toBeVisible()
    await expect(history.locator('.confirm-action')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
