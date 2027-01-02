import { mockStargazer, stargazerEnv } from './stargazer'
import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { ElectronApplication, Locator } from 'playwright'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

function releases(revision: number) {
  const files: Record<string, string> = {}
  const file = (path: string, data: string) => {
    files[path] = data
    const bytes = Buffer.from(data, path.endsWith('.png') ? 'base64' : 'utf8')
    return { path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
  }
  const preview = file('art.png', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
  const plugin = (id: string, name: string, minAppVersion = '0.1.0') => {
    const prefix = `plugins/${id}/${revision}/`
    const script = file(prefix + 'main.js', `document.body.dataset.revision = '${revision}'`)
    const samples = {
      zh: `# 星夜来信\n\n第 ${revision} 封信来自山顶。`,
      en: `# Letters at Night\n\nLetter ${revision} from the summit.`
    }
    const manifest = file(prefix + 'manifest.json', JSON.stringify({
      id, revision, api: 1, options: { samples }, styles: [`:root{--star:${revision}}`],
      files: { 'main.js': script, 'preview.png': preview }
    }))
    return { id, revision, api: 1, minAppVersion, donationOnly: id === 'star-field', name, author: 'North', keywords: 'night sky',
      dark: true, background: '#0a1020', manifest, preview }
  }
  const paper = file('paper.theme.json', JSON.stringify({
    version: 1, base: 'light', id: 'local:light:12345678-1234-4567-8234-123456789012', name: 'Paper',
    values: { accent: revision === 1 ? '#aa1100' : '#aa2200' }
  }))
  files['plugins.json'] = JSON.stringify({ version: 1, plugins: [
    plugin('star-field', 'Star Field'), plugin('blue-moon', 'Blue Moon'), plugin('next-season', 'Future', '99.0.0')
  ] })
  files['catalog.json'] = JSON.stringify({ version: 1, themes: [
    { id: 'test/paper', name: 'Paper', author: 'South', donationOnly: true, revision, base: 'light', path: paper.path, sha256: paper.sha256 }
  ] })
  return files
}

async function serveThemes(app: ElectronApplication) {
  return app.evaluateHandle(({ net }, files) => {
    const fetch = net.fetch.bind(net)
    const server = { files, requests: [] as string[], unavailable: '', hold: '', resume: () => {} }
    net.fetch = async(url, options) => {
      const path = String(url).split('/autumnmark-theme/main/')[1]
      if (!path) return fetch(url, options)
      server.requests.push(path)
      if (path === server.hold) await new Promise<void>(resolve => { server.resume = resolve })
      const data = server.files[path]
      if (!data || path === server.unavailable) return new Response(null, { status: 503 })
      return new Response(path.endsWith('.png') ? Buffer.from(data, 'base64') : data)
    }
    return server
  }, releases(1))
}

async function expectWholeRowHover(row: Locator) {
  const option = row.locator('.theme-option')
  await option.hover()
  await expect(option).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(row).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const highlight = await row.evaluate(el => getComputedStyle(el).backgroundColor)
  await row.locator('.download-theme').hover()
  await expect(row).toHaveCSS('background-color', highlight)
}

test('a missing active plugin keeps local stories available and restores its own story on install', async() => {
  const { app, page } = await launchWithMarkdown('# Draft', {
    env: stargazerEnv,
    preferences: { language: 'zh-CN', theme: 'star-field', followSystemTheme: false }
  })
  try {
    await mockStargazer(app, page)
    const server = await serveThemes(app)
    const picker = page.locator('.theme-picker')
    const sample = page.locator('.theme-sample')
    const document = sample.frameLocator('iframe').locator('.mu-container')
    await clickMenuById(app, 'previewThemes')
    await expect(sample).toBeVisible()
    await expect(document.locator('h1').first()).toContainText('秋岭观星志')
    await picker.locator('[data-theme-id="pine-ink"]').click()
    await expect(document.locator('h1').first()).toContainText('松间借宿')
    await picker.locator('.theme-sources button').last().click()
    const plugin = picker.locator('[data-theme-key="plugin:star-field"]')
    await plugin.locator('.download-theme').click()
    await expect(sample.locator('.sample-tab')).toContainText('星夜来信.md')
    await expect(document).toContainText('第 1 封信来自山顶')
    await server.evaluate((state, files) => { state.files = files }, releases(2))
    await picker.locator('.refresh-themes').click()
    await plugin.locator('.update-theme').click()
    await expect(document).toContainText('第 2 封信来自山顶')
    await picker.locator('.theme-sources button').first().click()
    await expect(picker.locator('[data-theme-id="star-field"]')).toHaveCount(0)
    await picker.locator('[data-theme-id="airmail"]').click()
    await expect(document.locator('h1').first()).toContainText('风从海上来')
    await picker.locator('.theme-sources button').last().click()
    await plugin.locator('[data-theme-id="star-field"]').click()
    await expect(document).toContainText('第 2 封信来自山顶')
  } finally {
    await app.close()
  }
})

test('downloaded plugins and catalog themes appear and update only in the online picker', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Draft', {
    env: stargazerEnv,
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false }
  })
  try {
    const github = await mockStargazer(app, page)
    const server = await serveThemes(app)
    const picker = page.locator('.theme-picker')
    const local = picker.locator('.theme-sources button').first()
    const online = picker.locator('.theme-sources button').last()
    const star = picker.locator('[data-theme-key="plugin:star-field"]')
    const paper = picker.locator('[data-theme-key="online:test/paper"]')
    const prefs = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    const plugins = () => page.evaluate(() => window.electron.ipcRenderer.sendSync('mt::theme::plugins').installed)
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220, rightColumn: 'outline' })
    await clickMenuById(app, 'previewThemes')
    await expect(local).toHaveAttribute('aria-pressed', 'true')
    await expect(picker).toHaveCSS('width', '220px')
    expect(await server.evaluate(state => state.requests)).toEqual([])
    await picker.locator('[data-theme-id="nord"]').click()
    await online.click()
    await expect(picker.locator('.download-all')).toContainText('(3)')
    await expect(picker.locator('.apply-theme')).toHaveCount(0)
    await expect(star.locator('img.is-loaded')).toBeVisible()
    await expect(picker.locator('[data-theme-key="plugin:next-season"] .download-theme')).toHaveCount(0)
    const catalogChecks = () => server.evaluate(state => state.requests.filter(path => path === 'catalog.json').length)
    await local.click()
    await online.click()
    await expect(picker.locator('.download-all')).toBeEnabled()
    expect(await catalogChecks()).toBe(1)
    await picker.locator('.close-picker').click()
    await clickMenuById(app, 'previewThemes')
    await online.click()
    await expect.poll(catalogChecks).toBe(2)
    await expect(picker.locator('.download-all')).toBeEnabled()
    await expectWholeRowHover(star)
    await star.locator('.theme-option').click()
    await page.keyboard.press('ArrowDown')
    await expect(picker.locator('[data-theme-key="plugin:blue-moon"] .theme-option')).toBeFocused()
    expect(await plugins()).toHaveLength(0)
    await expect(picker.locator('.apply-theme')).toHaveCount(0)
    await star.locator('.download-theme').click()
    await expect(star.locator('[data-theme-id="star-field"]')).toBeVisible()
    await star.locator('.theme-option').click()
    await expect(page.locator('html')).toHaveCSS('--star', '1')
    await expect(page.frameLocator('.theme-sample iframe').locator('h1')).toContainText('星夜来信')
    await page.keyboard.press('ArrowDown')
    await expect(star.locator('.apply-theme')).toBeVisible()
    await expect(page.locator('html')).toHaveCSS('--star', '1')

    const search = picker.getByRole('searchbox')
    await search.fill('night sky')
    await expect(paper).toHaveCount(0)
    await picker.locator('.filters button').last().click()
    await expect(picker.locator('.download-all')).toContainText('(2)')
    await picker.locator('.download-all').click()
    await expect(picker.locator('.result')).toContainText('已完成 2 个')
    expect((await prefs()).theme).toBe('light')
    const paperId = (await prefs()).localThemes?.[0]?.id
    expect(paperId).toMatch(/^local:light:/)
    expect((await plugins()).map(entry => entry.id)).toEqual(['star-field', 'blue-moon'])
    await server.evaluate((state, files) => { state.files = files }, releases(2))
    await picker.locator('.refresh-themes').click()
    await expect(picker.locator('.update-all')).toContainText('(3)')
    await local.click()
    const installed = picker.locator('[data-theme-id="star-field"]')
    const installedPaper = picker.locator(`[data-theme-id="${paperId}"]`)
    await expect(installed).toHaveCount(0)
    await expect(installedPaper).toHaveCount(0)
    await expect(picker.locator('[data-theme-id="pine-ink"]')).toBeVisible()
    await online.click()
    await expect(picker.locator('[data-theme-id="pine-ink"]')).toHaveCount(0)
    const downloaded = picker.locator('.themes section').first()
    await expect(downloaded.locator('h3')).toHaveText('已安装')
    await expect(downloaded.locator('.theme-option')).toHaveCount(3)
    await expect(installed).toHaveCount(1)
    await expect(installedPaper).toHaveCount(1)
    await installed.scrollIntoViewIfNeeded()
    await expect(installed.locator('img.is-loaded')).toBeVisible()
    await expect(installed.locator('..').locator('.update-theme')).toBeVisible()
    await expect(installedPaper.locator('..').locator('.update-theme')).toBeVisible()
    await installed.click()
    await picker.locator('.update-banner .update-theme').click()
    await expect.poll(async() => (await plugins())[0].revision).toBe(2)
    await expect(picker.locator('.update-all')).toContainText('(2)')
    await expect(picker.locator('.themes')).toBeVisible()
    expect(await picker.locator('.themes').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    await server.evaluate(state => { state.hold = 'plugins/blue-moon/2/manifest.json' })
    await picker.locator('.update-all').click()
    await expect(picker.locator('.update-all')).toHaveCount(0)
    const updating = picker.locator('[data-theme-key="plugin:blue-moon"]')
    await expect(updating.getByRole('status')).toHaveText('更新中…')
    await expect(updating.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    await expect(paper.getByRole('status')).toHaveText('排队中')
    await expect(paper.locator('.update-theme')).toHaveCount(0)
    await expect(paper.locator('.theme-option')).toBeEnabled()
    await expect.poll(() => server.evaluate(state => state.requests.includes(state.hold))).toBe(true)
    await server.evaluate(state => { state.resume() })
    await expect(picker.locator('.result')).toContainText('已完成 2 个')
    await expect(paper.getByRole('status')).toHaveCount(0)
    expect((await prefs()).localThemes).toMatchObject([{ id: paperId, catalog: { revision: 2, donationOnly: true } }])
    expect((await plugins()).find(item => item.id === 'star-field')?.donationOnly).toBe(true)
    expect((await plugins()).map(entry => entry.revision)).toEqual([2, 2])
    expect((await prefs()).theme).toBe('light')
    await paper.locator('.theme-option').click()
    await paper.locator('.apply-theme').click()
    await expect.poll(async() => (await prefs()).theme).toBe(paperId)
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::install', 'test/paper', 2, true))).rejects.toThrow()
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::plugin-remove', 'star-field'))).rejects.toThrow()

    await local.click()
    await expect(installedPaper).toHaveCount(0)
    await picker.locator('[data-theme-id="nord"]').click()
    await expect(picker.locator('.compare')).toBeEnabled()
    await online.click()
    await installed.click()
    await expect(picker.locator('.exit-preview')).toBeVisible()
    await github.evaluate(state => { state.status = 404 })
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::verify'))
    await expect.poll(async() => (await prefs()).theme).toBe('pine-ink')
    await expect(picker.locator('.exit-preview')).toHaveCount(0)
    expect(await plugins()).toEqual([])
    expect((await prefs()).localThemes).toEqual([])
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'star-field'))).rejects.toThrow('ONLINE_THEME_ACCESS_DENIED')
    await github.evaluate(state => { state.status = 204 })
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::verify'))
    expect(await plugins()).toHaveLength(2)
    expect((await prefs()).localThemes).toMatchObject([{ id: paperId }])
    expect((await prefs()).theme).toBe('pine-ink')
  } finally {
    await app.close()
  }
})

test('downloads can stop across close, retry a new revision and keep an unrelated local preview intact', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Draft', {
    verifiedStar: true,
    preferences: { language: 'en', theme: 'liquid-glass-light', glassLightColor: '#db78e8', followSystemTheme: false }
  })
  try {
    const server = await serveThemes(app)
    const picker = page.locator('.theme-picker')
    const open = page.locator('.theme-picker-trigger')
    const online = picker.locator('.theme-sources button').last()
    const paper = picker.locator('[data-theme-key="online:test/paper"]')
    await open.click()
    const toggle = picker.locator('.sample-toggle')
    const track = toggle.locator('.switch-track')
    await expect(track).toHaveCSS('background-image', /linear-gradient/)
    const on = await track.evaluate(el => getComputedStyle(el).backgroundColor)
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    await expect(track).not.toHaveCSS('background-color', on)
    expect(await track.evaluate(el => getComputedStyle(el, '::before').backgroundImage)).toContain('radial-gradient')
    for (const button of [online, picker.locator('.filters button').last()]) {
      await button.hover()
      await expect(button).toHaveCSS('background-image', /linear-gradient/)
    }
    await online.click()
    await expect(paper.locator('.download-theme')).toBeEnabled()
    await expect(paper).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expectWholeRowHover(paper)
    await server.evaluate(state => { state.hold = 'plugins/star-field/1/manifest.json' })
    await picker.locator('.download-all').click()
    await expect(paper.getByRole('status')).toHaveText('Queued')
    const panel = 'rgba(249, 253, 255, 0.25)'
    await expect(picker.locator('.transfer:has(progress)')).toHaveCSS('background-color', panel)
    await expect(paper.locator('.download-theme')).toHaveCount(0)
    await expect(paper).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(paper.locator('.theme-option')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect.poll(() => server.evaluate(state => state.requests.includes(state.hold))).toBe(true)
    await picker.locator('.close-picker').click()
    await open.click()
    await picker.locator('.stop-downloads').click()
    await server.evaluate(state => { state.resume() })
    await expect(picker.locator('.result')).toContainText('Stopped · 1 completed')
    await expect(picker.locator('.result')).toHaveCSS('background-color', panel)
    await server.evaluate(state => {
      state.unavailable = 'plugins/blue-moon/1/manifest.json'
      state.hold = 'paper.theme.json'
    })
    await online.click()
    await picker.locator('.download-all').click()
    await expect.poll(() => server.evaluate(state => state.requests.includes(state.hold))).toBe(true)
    await picker.locator('.theme-sources button').first().click()
    const other = picker.locator('[data-theme-id="nord"]')
    await other.click()
    await server.evaluate(state => { state.resume() })
    await expect(picker.locator('.result')).toContainText('Failed · 1')
    await expect(other.locator('.preview-label')).toBeVisible()
    await server.evaluate((state, files) => {
      state.files = files
      state.unavailable = 'catalog.json'
      state.hold = ''
    }, releases(2))
    await picker.locator('.retry-downloads').click()
    await expect(picker.locator('.result')).toContainText('Completed · 1')
    await expect(picker.locator('.retry-downloads')).toHaveCount(0)
    await expect(other.locator('.preview-label')).toBeVisible()
    await online.click()
    await expect(picker.locator('.update-all')).toContainText('(1)')
    await expect(paper.locator('.update-theme')).toHaveCount(0)
    await expect(paper.locator('.theme-option')).toBeEnabled()
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::install', 'test/paper', 1, false))).rejects.toThrow()
    expect(await server.evaluate(state => state.requests.includes('plugins/blue-moon/2/manifest.json'))).toBe(true)
    await server.evaluate(state => { state.unavailable = 'plugins.json' })
    await picker.locator('.refresh-themes').click()
    await expect(paper.locator('.update-theme')).toBeEnabled()
    const star = picker.locator('[data-theme-key="plugin:star-field"]')
    await expect(star.locator('.update-theme')).toHaveCount(0)
    await expect(star.locator('[data-theme-id="star-field"]')).toBeEnabled()
    await star.scrollIntoViewIfNeeded()
    await expect(star.locator('img.is-loaded')).toBeVisible()
  } finally {
    await app.close()
  }
})

test('both online catalogs require a Star and the status badge opens all four bookplates', async() => {
  const { app, page } = await launchWithMarkdown('# Star', {
    env: { AUTUMNMARK_GITHUB_OAUTH_CLIENT_ID: '' },
    preferences: { language: 'en', theme: 'light', followSystemTheme: false, editorBottomBarStyle: 'bar', titleBarStyle: 'custom' }
  })
  try {
    const server = await serveThemes(app)
    await page.locator('.theme-picker-trigger').click()
    await page.locator('.theme-picker .theme-sources button').last().click()
    const gate = page.locator('.star-gate')
    await expect(gate.getByRole('button', { name: 'Sign in with GitHub' })).toBeEnabled()
    await expect(gate).not.toContainText(/daily|7 days|client id/i)
    expect(await server.evaluate(state => state.requests)).toEqual([])
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::catalog', true))).rejects.toThrow('ONLINE_THEME_ACCESS_DENIED')
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::plugin-list'))).rejects.toThrow('ONLINE_THEME_ACCESS_DENIED')
    await mockStargazer(app, page)
    await expect(page.locator('.online-identity')).toContainText('@reader')
    await expect(page.locator('[data-theme-key="plugin:star-field"]')).toBeVisible()
    await page.locator('.close-picker').click()
    await expect(page.locator('.title-brand .stargazer-trigger')).toHaveCount(0)
    await page.locator('.bottom-controls .stargazer-trigger').hover()
    await expect(page.locator('.star-float')).toBeVisible()
    await page.locator('.bottom-controls .stargazer-trigger').click()
    const choices = page.locator('.edition-swatch')
    await expect(choices).toHaveCount(4)
    await choices.last().click()
    await expect(choices.last()).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Sign Out', exact: true }).click()
    await expect(page.locator('.bottom-controls .stargazer-trigger')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
