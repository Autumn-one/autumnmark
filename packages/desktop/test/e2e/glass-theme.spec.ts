import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import {
  clickMenuById, expectNoRendererErrors, isolateGestureInput, launchElectron, launchWithDoc,
  launchWithMarkdown, selectEditorTheme, sendIpcToRenderer
} from './helpers'
import { mockStargazer, stargazerEnv } from './stargazer'

test.beforeAll(() => {
  // Cold Rust builds can take several minutes on hosted runners. Keep them outside the UI timeout.
  if (process.platform !== 'win32' || process.arch !== 'x64' || process.env.GITHUB_ACTIONS !== 'true') return
  if (existsSync('out/autumnmark_glass.dll')) return
  test.setTimeout(600000)
  execFileSync(process.execPath, ['build/windows/buildGlass.cjs'], { stdio: 'inherit', windowsHide: true })
})

test('local glass follows the applied theme across windows and preserves solid text', async() => {
  const { app, page } = await launchWithMarkdown('# Glass\n\nAn opaque line.', {
    verifiedStar: true,
    preferences: { language: 'en', theme: 'dark', titleBarStyle: 'custom', followSystemTheme: false },
    suppressErrorDialog: true
  })
  try {
    const root = page.locator('html')
    const editor = await app.browserWindow(page)
    const supportsMaterial = await page.evaluate(() => !!window.marktext?.env?.micaTitleBar)
    const transparent = await app.evaluate(({ nativeTheme }) =>
      !nativeTheme.prefersReducedTransparency && !nativeTheme.shouldUseHighContrastColors && !nativeTheme.inForcedColorsMode)
    const live = supportsMaterial && transparent
    await page.locator('.theme-picker-trigger').click()
    const picker = page.locator('.theme-picker')
    const dark = picker.locator('.featured [data-theme-id="liquid-glass"]')
    const light = picker.locator('.featured [data-theme-id="liquid-glass-light"]')
    await expect(light).toHaveCount(1)
    await expect(dark.locator('.experience-icons')).toHaveCount(0)
    await expect(dark).toContainText('Liquid Glass · Dark')
    await dark.click()
    const sample = page.locator('.theme-sample')
    const inner = sample.frameLocator('iframe').locator('body')
    await expect(sample).toBeVisible()
    await expect(inner.locator('h1').first()).toContainText('Morning at Ginkgo Lake')
    await expect(dark.locator('.thumbnail')).toHaveCSS('background-image', /data:image\/webp/)
    await expect(picker.locator('.theme-row.previewing .apply-theme')).toBeVisible()
    await expect(picker.locator('.theme-row.previewing')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(dark).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(inner).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(sample).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(page.locator('.editor-workspace-root')).toHaveCSS('content-visibility', 'hidden')
    if (live) await expect(root).toHaveAttribute('data-glass-surface', /^(host|acrylic)$/)
    const previewPrefs = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(previewPrefs.theme).toBe('dark')
    await picker.locator('[data-theme-id="dark"]').click()
    await expect(root).not.toHaveAttribute('data-glass-surface')
    await expect(inner).toHaveCSS('background-color', 'rgb(40, 40, 40)')
    await dark.click()
    await picker.locator('.apply-theme').click()
    await expect(dark.locator('.current')).toBeVisible()
    await expect(dark).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(inner).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(sample).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await picker.locator('.close-picker').click()
    await expect(page.locator('.mu-container .mu-paragraph').first()).toHaveCSS('color', 'rgb(243, 248, 255)')
    await expect(page.locator('.editor-workspace-root')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    if (live) await expect(root).toHaveAttribute('data-glass-surface', /^(host|acrylic)$/)
    else await expect(root).not.toHaveAttribute('data-glass-surface')
    expect(await editor.evaluate(win => win.getOpacity())).toBe(1)
    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::glass::refraction', true))).rejects.toThrow('invalidRequest')
    const bypass = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { glassRefractionEnabled: true }))
    expect(bypass).toMatchObject({ status: 'failed', reason: 'invalid-data' })
    await sendIpcToRenderer(app, 'mt::show-command-palette')
    const command = page.locator('.command-palette .search-wrapper')
    await expect(command).toBeVisible()
    await expect(page.locator('.command-palette .el-dialog')).toHaveCSS('backdrop-filter', 'none')
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)
    const mask = page.locator('.command-palette .el-overlay')
    await expect(mask).toHaveCSS('background-color', reduced ? 'rgba(20, 42, 66, 0.52)' : 'rgba(20, 42, 66, 0.26)')
    await expect(mask).toHaveCSS('backdrop-filter', reduced ? 'none' : /blur\(/)
    if (live) await expect(command).toHaveCSS('backdrop-filter', /blur/)
    await page.keyboard.press('Escape')

    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    const controls = settings.locator('.glass-settings')
    await expect(controls).toBeVisible()
    await expect(settings.locator('#setting-themeMotion')).toHaveCSS('background-color', 'rgba(14, 29, 48, 0.26)')
    if (live) {
      await expect(settings.locator('html')).toHaveAttribute('data-glass-surface', /^(host|acrylic)$/)
      const density = controls.getByRole('slider', { name: 'Background opacity' })
      const densityOutput = controls.locator('#setting-glassDensity output')
      await density.press('Home')
      await expect(densityOutput).toHaveText('0%')
      await expect(root).toHaveCSS('--glass-density', '0%')
      await expect(settings.locator('html')).toHaveCSS('--glass-density', '0%')
      await density.press('End')
      await expect(root).toHaveCSS('--glass-density', '88%')
      await expect(densityOutput).toHaveText('88%')
      if (await controls.locator('.glass-header button').isVisible()) {
        await app.evaluate(({ dialog }) => {
          dialog.showMessageBox = async() => ({ response: 0, checkboxChecked: false })
        })
        await controls.getByRole('button', { name: 'Enable live refraction' }).click()
        await expect(controls.locator('.glass-header button')).toBeEnabled()
        await expect(controls.locator('h5')).toHaveText(/^System glass/)
        const prefs = await settings.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
        expect(prefs.glassRefractionEnabled).toBe(false)
      }
    }
    await settings.getByRole('button', { name: 'AI models', exact: true }).click()
    await settings.getByRole('button', { name: 'Add model' }).click()
    const modal = settings.locator('.ai-model-dialog')
    await expect(modal.locator('.el-dialog__title')).toHaveCSS('color', 'rgb(243, 248, 255)')
    if (live) await expect(modal).toHaveCSS('backdrop-filter', /blur/)
    await settings.keyboard.press('Escape')
    await settings.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'liquid-glass-light' }))
    await expect(page.locator('.mu-container .mu-paragraph').first()).toHaveCSS('color', 'rgb(16, 36, 56)')
    await editor.evaluate(win => win.focus())
    await selectEditorTheme(page, 'light')
    await expect(root).not.toHaveAttribute('data-glass-surface')
    await expect(settings.locator('html')).not.toHaveAttribute('data-glass-surface')
    await expect(page.locator('.editor-workspace-root')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    const prefs = await app.browserWindow(settings)
    await expect.poll(() => prefs.evaluate(win => win.getBackgroundColor().toLowerCase())).toBe('#ffffff')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('glass remains an opaque theme with the native title bar', async() => {
  const { app, page } = await launchWithMarkdown('Fallback', {
    verifiedStar: true,
    preferences: { language: 'zh-CN', theme: 'liquid-glass', titleBarStyle: 'native', followSystemTheme: false }
  })
  try {
    await expect(page.locator('html')).not.toHaveAttribute('data-glass-surface')
    await expect(page.locator('.editor-container')).toHaveCSS('background-color', 'rgb(18, 28, 42)')
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    await expect(settings.locator('.glass-settings')).toContainText('静态玻璃')
    await expect(settings.locator('#setting-glassFrost')).toHaveCount(0)
    await expect(settings.locator('.glass-header button')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('remembers refraction across themes and allows opting out even when the backdrop is unavailable', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Saved glass settings', {
    verifiedStar: true,
    preferences: {
      language: 'zh-CN', titleBarStyle: 'native', theme: 'light', followSystemTheme: false,
      glassRefractionEnabled: true, glassRefraction: 37
    }
  })
  const userDataDir = await app.evaluate(({ app }) => app.getPath('userData'))
  const restart = async() => {
    const next = await launchWithDoc(filePath, { userDataDir, env: stargazerEnv })
    if (sessionOnly) {
      await mockStargazer(next.app, next.page)
      await next.page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'liquid-glass-light' }))
    }
    return next
  }
  let sessionOnly = false
  try {
    const snapshot = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::stargazer::verify'))
    sessionOnly = snapshot.persistenceUnavailable
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'liquid-glass-light' }))
  } finally {
    await app.close()
  }
  const restarted = await restart()
  try {
    const opening = restarted.app.waitForEvent('window')
    await clickMenuById(restarted.app, 'openThemeSettings')
    const settings = await opening
    await expect(settings.locator('.glass-settings')).toContainText('静态玻璃')
    const disable = settings.getByRole('button', { name: '关闭实时折射' })
    await disable.click()
    await expect(disable).toHaveCount(0)
  } finally {
    await restarted.app.close()
  }
  const disabled = await restart()
  try {
    const saved = await disabled.page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(saved).toMatchObject({ theme: 'liquid-glass-light', glassRefractionEnabled: false, glassRefraction: 37 })
  } finally {
    await disabled.app.close()
  }
})

// Exercise each window's renderer without capturing the test machine's desktop.
async function simulateRefraction(app: ElectronApplication, page: Page) {
  const win = await app.browserWindow(page)
  await win.evaluate(win => win.webContents.send('mt::glass::status', {
    surface: 'refraction', enabled: true, density: 0
  }))
  await expect(page.locator('html')).toHaveAttribute('data-glass-surface', 'refraction')
}

test('glass keeps the toolbar, document statistics and drawing controls neutral above a custom tint', async() => {
  const { app, page } = await launchWithMarkdown('A paragraph underneath the menu.', {
    verifiedStar: true,
    preferences: {
      titleBarStyle: 'custom', theme: 'liquid-glass-light', followSystemTheme: false,
      topFormatToolbarExpanded: true, topFormatToolbarItems: ['blockType', 'diagrams', 'font'],
      embedDrawings: true, newDrawingView: 'dialog'
    }
  })
  try {
    await simulateRefraction(app, page)
    const toolbar = page.locator('.top-format-toolbar')
    const popupColor = await toolbar.locator('.top-format-type').evaluate(el =>
      getComputedStyle(el, '::picker(select)').backgroundColor)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { glassLightColor: '#db78e8' }))
    await expect(page.locator('html')).toHaveCSS('--editorBgColor', '#db78e8')
    await simulateRefraction(app, page)
    await toolbar.locator('.customize-toolbar').click()
    const customizer = page.locator('dialog.toolbar-settings[open]')
    await expect(customizer).toHaveCSS('background-color', popupColor)
    await expect(customizer).toHaveCSS('backdrop-filter', /blur/)
    const mask = await customizer.evaluate(el => {
      const css = getComputedStyle(el, '::backdrop')
      return { color: css.backgroundColor, filter: css.backdropFilter }
    })
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)
    expect(mask.color).toBe(reduced ? 'rgba(222, 237, 250, 0.46)' : 'rgba(222, 237, 250, 0.2)')
    if (reduced) expect(mask.filter).toBe('none')
    else expect(mask.filter).toMatch(/#mt-glass-surface.*blur\(/)
    const viewer = page.locator('.image-viewer')
    await expect(viewer).toHaveCSS('background-color', mask.color)
    await expect(viewer).toHaveCSS('backdrop-filter', mask.filter)
    await page.keyboard.press('Escape')
    await expect(customizer).toBeHidden()

    const trigger = page.locator('.document-statistics-trigger')
    await trigger.click()
    const stats = page.locator('.document-statistics-popover')
    await expect(stats).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.34)')
    await expect(page.locator('filter#mt-glass-surface')).toHaveCount(1)
    await expect(stats).toHaveCSS('backdrop-filter', /#mt-glass-surface.*blur\(/)
    await expect(stats.locator('.el-switch__core')).toHaveCSS('background-image', /linear-gradient/)
    await expect(stats.locator('.el-switch__action')).toHaveCSS('background-image', /radial-gradient/)
    expect(await stats.locator('select').evaluate(el => getComputedStyle(el, '::picker(select)').backgroundColor)).toBe(popupColor)
    await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'refraction', enabled: true, density: 88 })
    await expect(stats).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.45)')
    await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'solid', enabled: false, density: 88 })
    await expect(stats).toHaveCSS('backdrop-filter', 'none')
    await simulateRefraction(app, page)
    await trigger.click()

    await page.locator('.mu-paragraph-content').first().click()
    await toolbar.locator('.mark-diagrams').click()
    const menu = page.locator('.diagram-palette')
    await expect(menu).toHaveCSS('background-color', popupColor)
    await expect(menu).toHaveCSS('backdrop-filter', /blur/)
    await menu.getByRole('menuitem', { name: /Excalidraw/ }).click()
    const overlay = page.locator('.el-overlay:has(.drawing-dialog-canvas)')
    await expect(overlay).toHaveCSS('background-color', mask.color)
    await expect(overlay).toHaveCSS('backdrop-filter', mask.filter)
    await expect(overlay.locator('.el-dialog')).toHaveCSS('background-color', popupColor)
    await expect(overlay.locator('.drawing-workspace')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(overlay.locator('canvas.interactive')).toBeVisible()
  } finally {
    await app.close()
  }
})

test('glass keeps the bookplate, About and announcement panels neutral with a custom tint', async() => {
  const { app, page } = await launchWithMarkdown('# A heading behind the dialog', {
    verifiedStar: true,
    preferences: {
      titleBarStyle: 'custom', theme: 'liquid-glass-light', glassLightColor: '#db78e8', followSystemTheme: false
    }
  })
  try {
    const neutral = 'rgba(255, 255, 255, 0.34)'
    await simulateRefraction(app, page)
    const checkDialog = async(selector: string) => {
      const dialog = page.locator(selector)
      await expect(dialog).toHaveCSS('background-color', neutral)
      await expect(dialog).toHaveCSS('backdrop-filter', 'blur(22px)')
      await expect(dialog.locator('.stargazer-entry.is-lit')).toHaveCSS('background-image', /rgba\(249, 253, 255, 0\.25\)/)
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
    }
    await sendIpcToRenderer(app, 'mt::about-dialog')
    await checkDialog('.about-dialog .el-dialog')
    await page.locator('.announcement-trigger').click()
    await checkDialog('.announcement-dialog')
    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await opened
    const badge = settings.locator('.pref-sidebar .stargazer-entry.is-lit')
    await expect(badge).toBeVisible()
    await simulateRefraction(app, settings)
    await expect(badge).toHaveCSS('background-image', /rgba\(255, 255, 255, 0\.34\)/)
    await badge.click()
    await expect(settings.locator('.stargazer-dialog')).toHaveCSS('background-color', neutral)
    await expect(settings.locator('.bookplate-card')).toHaveCSS('background-image', /linear-gradient/)
  } finally {
    await app.close()
  }
})

test('glass spans the empty editor, split tabs and picker while the first frame is pending', async() => {
  const { app, page } = await launchWithMarkdown('A glass pane', {
    verifiedStar: true,
    preferences: { language: 'en', theme: 'liquid-glass', titleBarStyle: 'custom', followSystemTheme: false },
    windowLayout: { showTabBar: true }
  })
  try {
    // Simulate first-frame delivery without starting screen capture on a test runner.
    await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'starting', enabled: true, density: 57 })
    const root = page.locator('html')
    await expect(root).toHaveAttribute('data-glass-surface', 'starting')
    await expect(root).toHaveCSS('--glass-density', '57%')
    const pickerFilter = await page.evaluate(() => {
      const select = document.createElement('select')
      select.className = 'themed-select'
      select.add(new Option('One'))
      document.body.append(select)
      const filter = getComputedStyle(select, '::picker(select)').backdropFilter
      select.remove()
      return filter
    })
    expect(pickerFilter).toContain('blur(')
    await page.locator('.editor-tabs .pane-menu-btn').click({ force: true })
    await expect(page.locator('.pane-actions-menu')).toHaveCSS('backdrop-filter', /blur/)
    await page.locator('.pane-actions-menu .split-right-btn').click()
    const tabs = page.locator('.editor-tabs.is-multi-pane')
    await expect(tabs).toHaveCount(2)
    for (const tab of await tabs.all()) {
      await expect(tab).toHaveCSS('background-color', 'rgba(14, 29, 48, 0.26)')
    }
    const inactive = page.locator('.editor-tabs.is-inactive-pane .tabs-container > li.active')
    await expect.poll(() => inactive.evaluate(el => getComputedStyle(el, '::before').backgroundColor))
      .toBe('rgba(14, 29, 48, 0.26)')
    await sendIpcToRenderer(app, 'mt::editor-close-tab')
    await expect(page.locator('.tabs-container > li')).toHaveCount(1)
    await sendIpcToRenderer(app, 'mt::editor-close-tab')
    await expect(page.locator('.recent-files-projects')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  } finally {
    await app.close()
  }
})

test('each glass tint stays in its own slot and is shared with the sample and thumbnails', async() => {
  const { app, page } = await launchWithMarkdown('Do not paint this text behind the sample.', {
    verifiedStar: true,
    preferences: { language: 'en', theme: 'liquid-glass-light', followSystemTheme: false, titleBarStyle: 'custom' },
    suppressErrorDialog: true
  })
  try {
    const editor = await app.browserWindow(page)
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    const light = settings.locator('#glassLightColor')
    const dark = settings.locator('#glassDarkColor')
    const backdrop = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--editorBgColor').trim())
    const swatch = settings.frameLocator('.theme-slot-swatch').locator('body')
    await expect(light).toHaveValue('#e8f1fa')
    await expect(dark).toHaveValue('#121c2a')
    await light.fill('#db78e8')
    await light.press('Enter')
    await expect.poll(backdrop).toBe('#db78e8')
    await expect(settings.locator('#setting-themeMotion')).toHaveCSS('background-color', 'rgba(249, 253, 255, 0.25)')
    await settings.locator('#setting-glassLightColor button').click()
    await expect(light).toHaveValue('#e8f1fa')
    await light.fill('#zzzzzz')
    await light.press('Enter')
    await expect(light).toHaveValue('#e8f1fa')
    await light.fill('#241438')
    await light.press('Enter')
    await expect.poll(backdrop).toBe('#241438')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(swatch).toHaveCSS('background-color', 'rgb(36, 20, 56)')
    await expect(settings.locator('.pref-container')).toHaveCSS('color', 'rgb(255, 255, 255)')
    await settings.locator('#setting-glassDarkColor input[type=color]').evaluate(input => {
      const picker = input as HTMLInputElement
      picker.value = '#fff5dd'
      picker.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await expect(dark).toHaveValue('#fff5dd')
    await expect.poll(backdrop).toBe('#241438')
    await editor.evaluate(win => win.focus())
    await page.locator('.theme-picker-trigger').click()
    const sample = page.locator('.theme-sample')
    const frame = sample.frameLocator('iframe')
    const header = page.locator('.theme-picker .theme-sidebar > header')
    await expect(sample).toBeVisible()
    await expect(frame.locator('body')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(frame.locator('html')).toHaveCSS('color-scheme', 'dark')
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
    await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const choice = page.locator('[data-theme-id="liquid-glass"]')
    await expect(choice.locator('.thumbnail')).toHaveCSS('--editorBgColor', '#fff5dd')
    await choice.click()
    await expect(frame.locator('html')).toHaveCSS('color-scheme', 'light')
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
    await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(frame.locator('body')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const compare = page.locator('.theme-picker .compare')
    await compare.hover()
    await expect(compare).toHaveCSS('background-image', /linear-gradient/)
    await page.mouse.down()
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
    await page.mouse.up()
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
    await page.locator('.theme-picker .apply-theme').click()
    await expect(choice.locator('.current')).toBeVisible()
    await page.locator('.theme-picker .close-picker').click()
    await expect.poll(backdrop).toBe('#fff5dd')
    await expect(page.locator('.mu-container .mu-paragraph').first()).toHaveCSS('color', 'rgb(0, 0, 0)')
    await settings.bringToFront()
    await settings.locator('#setting-glassDarkColor button').click()
    await expect.poll(backdrop).toBe('#121c2a')
    await expect(dark).toHaveValue('#121c2a')
    await expect(light).toHaveValue('#241438')
    const prefs = await settings.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(prefs).toMatchObject({ theme: 'liquid-glass', glassLightColor: '#241438', glassDarkColor: '' })
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('HTML and PDF paint the chosen glass tints on solid paper', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Title\n\nText on glass.', {
    verifiedStar: true,
    preferences: {
      language: 'en', theme: 'liquid-glass-light', followSystemTheme: false,
      glassLightColor: '#241438', glassDarkColor: '#fff5dd', glassDensity: 0
    }
  })
  try {
    const editor = await app.browserWindow(page)
    await page.evaluate(() => {
      window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
        Reflect.set(window, 'glassExport', result.filePath)
      })
    })
    const open = app.waitForEvent('window')
    await app.evaluate(({ BrowserWindow }) => {
      const reader = new BrowserWindow({ show: false })
      return reader.loadURL('about:blank')
    })
    const reader = await open
    await app.evaluate(({ app }) => {
      app.on('browser-window-created', (_event, window) => {
        const contents = window.webContents
        const print = contents.printToPDF.bind(contents)
        contents.printToPDF = async options => {
          const palette = await contents.executeJavaScript(`[
            getComputedStyle(document.body).backgroundColor,
            getComputedStyle(document.querySelector('article > p')).color
          ]`)
          Reflect.set(globalThis, 'glassPaper', palette)
          return print(options)
        }
      })
    })
    for (const [theme, paper, ink] of [
      ['liquid-glass-light', 'rgb(36, 20, 56)', 'rgb(255, 255, 255)'],
      ['liquid-glass', 'rgb(255, 245, 221)', 'rgb(0, 0, 0)']
    ]) {
      await selectEditorTheme(page, theme)
      for (const type of ['styledHtml', 'pdf'] as const) {
        const file = test.info().outputPath(theme + (type === 'pdf' ? '.pdf' : '.html'))
        await app.evaluate(({ dialog }, filePath) => {
          dialog.showSaveDialog = async() => ({ canceled: false, filePath })
        }, file)
        await editor.evaluate((win, type) => win.webContents.send('mt::show-export-dialog', type), type)
        await page.locator('.print-settings-dialog .button-primary').click()
        await expect.poll(() => page.evaluate(() => Reflect.get(window, 'glassExport')), { timeout: 10000 }).toBe(file)
        if (type === 'pdf') {
          expect(await app.evaluate(() => Reflect.get(globalThis, 'glassPaper'))).toEqual([paper, ink])
        } else {
          await reader.goto(pathToFileURL(file).href)
          await expect(reader.locator('body')).toHaveCSS('background-color', paper)
          await expect(reader.locator('article > p').first()).toHaveCSS('color', ink)
          const cover = reader.locator('article > h1').first()
          expect(await cover.evaluate(el => getComputedStyle(el, '::after').backgroundImage.includes('data:image/webp'))).toBe(true)
        }
      }
    }
  } finally {
    await app.close()
  }
})

test('the native system backdrop keeps its tint while another window has focus', async() => {
  test.skip(process.platform !== 'win32' || !existsSync('out/autumnmark_glass.dll'), 'Requires the Windows glass module')
  const { app, page } = await launchWithMarkdown('Native backdrop', {
    verifiedStar: true,
    preferences: {
      language: 'en', theme: 'liquid-glass-light', glassDensity: 0,
      titleBarStyle: 'custom', followSystemTheme: false
    },
    suppressErrorDialog: true
  })
  try {
    const supported = await page.evaluate(() => window.marktext?.env?.micaTitleBar)
    const reduced = await app.evaluate(({ nativeTheme }) => nativeTheme.prefersReducedTransparency ||
      nativeTheme.shouldUseHighContrastColors || nativeTheme.inForcedColorsMode)
    test.skip(!supported || reduced, 'The OS has disabled backdrops')
    const root = page.locator('html')
    await expect(root).toHaveAttribute('data-glass-surface', 'host')
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    const editor = await app.browserWindow(page)
    await expect(settings.locator('html')).toHaveAttribute('data-glass-surface', 'host')
    await expect(settings.locator('.glass-header h5')).toHaveText('System glass · Stays visible in the background')
    await expect(settings.getByRole('button', { name: 'Enable live refraction' })).toBeEnabled()
    const frost = settings.getByRole('slider', { name: 'Frost strength' })
    const output = settings.locator('#setting-glassFrost output')
    const preferences = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    await expect(frost).toHaveValue('32')
    await frost.evaluate(input => {
      (input as HTMLInputElement).value = '61'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await expect(output).toHaveText('61%')
    expect((await preferences()).glassFrost).toBe(32)
    for (const [key, value] of [['Home', 0], ['End', 100]] as const) {
      await frost.press(key)
      await expect(output).toHaveText(value + '%')
      await expect.poll(preferences).toMatchObject({
        glassFrost: value, glassDensity: 0, glassRefraction: 82, glassRefractionEnabled: false
      })
      await expect(root).toHaveAttribute('data-glass-surface', 'host')
    }
    await expect.poll(() => editor.evaluate(win => win.isFocused())).toBe(false)
    // DevTools can emulate renderer focus even while the native window is inactive.
    await root.evaluate(el => el.toggleAttribute('data-glass-inactive', true))
    await expect(root).toHaveAttribute('data-glass-surface', 'host')
    await expect(page.locator('.editor-container')).toHaveCSS('background-color', /\/ 0\)$/)
    await editor.evaluate(win => win.hide())
    await expect(root).not.toHaveAttribute('data-glass-surface', 'host')
    await editor.evaluate(win => {
      win.setSize(780, 520)
      win.show()
    })
    await expect(root).toHaveAttribute('data-glass-surface', 'host')
    await expect(settings.locator('html')).toHaveAttribute('data-glass-surface', 'host')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
