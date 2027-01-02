import { mockStargazer, stargazerEnv } from './stargazer'
import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { clickMenuById, launchWithMarkdown, placeCaretInEditor } from './helpers'

test('an independent theme installs from the online tab and handles gestures without editor access', async() => {
  test.setTimeout(60000)
  const id = 'comet-station'
  const name = 'Comet Station'
  const source: Record<string, string> = {}
  const file = (path: string, value: string) => {
    source[path] = value
    return { path, bytes: Buffer.byteLength(value), sha256: createHash('sha256').update(value).digest('hex') }
  }
  const preview = file('test/preview.png', 'image')
  const script = file('test/main.js', `
    document.body.dataset.layer = window.themePlugin.layer
    document.body.dataset.selectionEnabled = String(window.themePlugin.settings.selection)
    if (window.themePlugin.layer === 'interaction') {
      location.href = 'am-theme://effects/comet-station/999'
      setTimeout(() => { document.body.dataset.stayed = 'yes' }, 200)
    }
    window.themePlugin.listen(({type,value}) => {
      if (type === 'selection' && !value.collapsed) document.body.dataset.range = 'true'
      if (type === 'event' && value.name === 'click') document.body.dataset.triggered = 'true'
      if (type === 'event' && value.name === 'autumnmark:document-selected') {
        document.body.dataset.selected = JSON.stringify(value)
        document.body.dataset.count = String(Number(document.body.dataset.count || 0) + 1)
      }
      if (type === 'blur') delete document.body.dataset.selected
      if (type === 'layout') document.body.dataset.cover = value.headings[0]?.slot
    })
  `)
  const slots = [1, 2].map(slot => ({
    item: `.mu-container > h1:nth-child(1n+1 of h1){--am-slot:${slot}}`, first: '', after: ''
  }))
  const manifest = file('plugins/' + id + '/1/manifest.json', JSON.stringify({
    id, revision: 1, api: 1, options: { cover: { slots } }, styles: [':root{--comet-light:visible}'],
    files: { 'main.js': script, 'preview.png': preview }
  }))
  source['plugins.json'] = JSON.stringify({ version: 1, plugins: [
    { id, name, author: 'Studio', dark: true, background: '#182032', revision: 1, api: 1, minAppVersion: '0.1.0', manifest, preview }
  ] })
  source['catalog.json'] = JSON.stringify({ version: 1, themes: [] })
  const { app, page, filePath } = await launchWithMarkdown('# Private heading\n\nA private paragraph', {
    env: stargazerEnv,
    preferences: {
      language: 'en', theme: id, followSystemTheme: false, themeMotionReduce: false, themeMotion: 'full',
      selectAllBehavior: 'progressive'
    }
  })
  try {
    await mockStargazer(app, page)
    await app.evaluate(({ net }, files) => {
      const fetch = net.fetch.bind(net)
      net.fetch = (url, options) => {
        const path = String(url).split('/autumnmark-theme/main/')[1]
        if (path) return Promise.resolve(new Response(files[path], { status: files[path] ? 200 : 404 }))
        return fetch(url, options)
      }
    }, source)
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    await settings.locator('.theme-sources button').last().click()
    const card = settings.locator('.theme-card').filter({ hasText: name })
    await expect(card).toBeVisible()
    await expect(settings.locator('[data-plugin-layer]')).toHaveCount(0)
    await expect(settings.getByText(/base plugin is missing/i)).toBeVisible()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await card.locator('.theme-button:not(.is-primary)').last().click()
    await expect(settings.getByText(/base plugin is missing/i)).toHaveCount(0)
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    expect(await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('dark')
    await expect(page.locator('[data-plugin-layer=background]')).toHaveCSS('z-index','-1')
    const frame = page.frameLocator('iframe[data-plugin-layer="interaction"]')
    await expect(frame.locator('body')).toHaveAttribute('data-layer', 'interaction')
    await expect(frame.locator('body')).toHaveAttribute('data-stayed', 'yes')
    await expect(page.locator('html')).toHaveCSS('--comet-light', 'visible')
    const boundary = await frame.locator('body').evaluate(node => ({
      bridge: !!window.electron, origin: window.origin, text: node.textContent
    }))
    expect(boundary).toMatchObject({ bridge: false, origin: 'null' })
    expect(boundary.text).not.toContain('Private heading')
    await page.bringToFront()
    await page.locator('.mu-container p').first().click()
    await expect(frame.locator('body')).toHaveAttribute('data-triggered', 'true')
    const motion = page.frameLocator('iframe[data-plugin-layer="motion"]').locator('body')
    await expect(motion).toHaveAttribute('data-cover', '1')

    const interaction = frame.locator('body')
    const editor = await app.browserWindow(page)
    const selectAll = () => editor.evaluate(win => win.webContents.send('mt::editor-edit-action', 'selectAll'))
    const selection = () => page.evaluate(() => document.getSelection()?.toString())
    await placeCaretInEditor(page)
    await selectAll()
    await expect.poll(selection).toBe('A private paragraph')
    await expect(interaction).not.toHaveAttribute('data-count')
    await selectAll()
    await expect.poll(selection).toContain('Private heading')
    await expect(interaction).toHaveAttribute('data-count', '1')
    expect(JSON.parse(await interaction.getAttribute('data-selected') ?? 'null')).toEqual({
      name: 'autumnmark:document-selected', active: true
    })
    await expect(motion).not.toHaveAttribute('data-count')
    await page.keyboard.press('Escape')
    await expect(interaction).not.toHaveAttribute('data-selected')
    await page.locator('.mu-container p').first().click()
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
    await expect.poll(selection).toContain('Private heading')
    await expect(interaction).toHaveAttribute('data-count', '2')
    await expect(interaction).toHaveAttribute('data-range', 'true')

    await settings.bringToFront()
    const panel = settings.locator('#setting-themeExperiences')
    await expect(panel.locator('.audio-row')).toHaveCount(0)
    await panel.getByRole('checkbox', { name: 'Text selection effects' }).uncheck()
    await expect(interaction).toHaveAttribute('data-selection-enabled', 'false')
    await page.bringToFront()
    await page.locator('.mu-container p').first().click()
    await selectAll()
    await selectAll()
    await expect.poll(selection).toContain('Private heading')
    await expect(interaction).toHaveAttribute('data-triggered', 'true')
    await expect(interaction).not.toHaveAttribute('data-range')
    await expect(interaction).not.toHaveAttribute('data-count')
    await page.keyboard.press('Escape')

    await page.locator('.covers-trigger').click()
    const picker = page.locator('.covers-menu')
    await picker.locator('select').selectOption({ index: 1 })
    await picker.locator('[data-cover="2"]').click()
    await expect(page.locator('.mu-container > h1')).toHaveCSS('--am-slot', '2')
    await expect(motion).toHaveAttribute('data-cover', '2')
    await expect(frame.locator('body')).toHaveAttribute('data-cover', '2')
    await picker.locator('.done').click()

    const chapters = join(dirname(filePath), 'chapters.md')
    await writeFile(chapters, '# First\n\n[TOC]\n\n' + 'More text\n\n'.repeat(100) + '# Second\n\nEnd\n')
    const windowId = await editor.evaluate(win => win.id)
    await app.evaluate(({ ipcMain }, { windowId, chapters }) => {
      ipcMain.emit('app-open-file-by-id', windowId, chapters)
    }, { windowId, chapters })
    await page.locator('.toc-row [role="link"]').filter({ hasText: 'Second' }).click()
    const chapter = page.locator('.editor-wrapper .mu-container > h1')
    await expect(chapter).toHaveCount(1)
    await expect(chapter).toContainText('Second')
    await expect(chapter).toHaveCSS('--am-slot', '2')
    await expect(motion).toHaveAttribute('data-cover', '2')
    await page.locator('.covers-trigger').click()
    await picker.locator('select').selectOption({ index: 1 })
    await expect(picker.locator('[data-cover="2"]')).toHaveAttribute('aria-pressed', 'true')
    await picker.locator('.done').click()
    await settings.bringToFront()
    await settings.locator('.theme-sources button').first().click()
    await card.getByRole('button', { name: /Uninstall/i }).click()
    await settings.locator('.el-dialog .is-primary').click()
    await expect(page.locator('[data-plugin-layer]')).toHaveCount(0)
    await expect(settings.getByText(/base plugin is missing/i)).toBeVisible()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    expect(await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('dark')
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'light' }))
    await expect(settings.getByText(/base plugin is missing/i)).toHaveCount(0)
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
  } finally {
    await app.close()
  }
})
