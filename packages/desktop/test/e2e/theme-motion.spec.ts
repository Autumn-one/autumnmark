import { expect, test } from '@playwright/test'
import { bundledThemes } from '../../src/common/theme'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('keeps the same background scene when switching between eligible documents', async() => {
  const { app, page } = await launchWithMarkdown('# First', {
    preferences: { followSystemTheme: false, theme: 'zodiac-cosmos', themeMotion: 'full' }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const scene = page.locator('.editor-wrapper .theme-motion-scene')
    await expect(scene).toBeVisible()
    await scene.evaluate(el => el.setAttribute('data-retained', 'true'))
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Second')
    await expect(page.locator('.editor-component h1')).toContainText('Second')
    await expect(scene).toHaveAttribute('data-retained', 'true')
    await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 0)
    await expect(page.locator('.editor-component h1')).toContainText('First')
    await expect(scene).toHaveAttribute('data-retained', 'true')
  } finally {
    await app.close()
  }
})

test('featured themes animate independently of editable content and honor motion preferences', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown('# Sky\n\nField notes\n\n## Evening', {
    preferences: { language: 'en', followSystemTheme: false, theme: 'zodiac-cosmos' },
    windowLayout: { showSideBar: true }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const scene = host.locator('.theme-motion-scene')
    const title = host.locator('.mu-container h1')
    const air = scene.locator('.am-air')
    await expect(scene).toHaveCount(1)
    await expect(air).toHaveCount(0)
    await expect(scene.locator('.am-title-fx')).toBeVisible()
    await expect(host.locator('.mu-container .theme-motion-scene')).toHaveCount(0)
    await expect.poll(() => title.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('am-dial')

    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    const controls = settings.locator('#setting-themeMotion')
    await expect(controls.getByRole('button', { name: 'Headings only' })).toHaveAttribute('aria-pressed', 'true')
    const both = controls.getByRole('button', { name: 'Headings and background' })
    await both.click()
    await expect(air).toBeVisible()
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: false })
    await expect(host).toHaveAttribute('data-motion-paused', '')
    await expect(controls.getByRole('checkbox')).toHaveCount(4)
    await controls.getByText('Pause in background windows').click()
    await expect(host).not.toHaveAttribute('data-motion-paused')
    await controls.getByRole('button', { name: 'Off' }).click()
    await expect(scene).toHaveCount(0)
    await expect.poll(() => title.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none')
    await both.click()
    await expect(air).toBeVisible()
    await settings.close()

    await page.emulateMedia({ media: 'print' })
    await expect(air).toBeHidden()
    await expect.poll(() => title.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none')
    await page.emulateMedia({ media: 'screen' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(scene).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(air).toBeVisible()

    await host.locator('.mu-paragraph').first().click()
    await page.keyboard.type('Typing')
    await expect(host).toHaveAttribute('data-motion-paused', '')
    await expect.poll(() => scene.evaluate(el => el.getAnimations({ subtree: true }).every(a => a.playState === 'paused'))).toBe(true)
    await expect(host).not.toHaveAttribute('data-motion-paused')

    for (const { id } of bundledThemes) {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), id)
      await expect(host).toHaveAttribute('data-motion-theme', id)
      await expect(air).toBeVisible()
      await expect.poll(() => air.evaluate(el => el.getAnimations({ subtree: true }).length), { message: id }).toBeGreaterThan(0)
      await expect.poll(() => host.evaluate(el => {
        // Canvas cover effects paint their own frames outside the Web Animations timeline.
        const layer = el.querySelector('.am-cover-layer')
        if (layer) {
          const canvas = layer.querySelector('canvas')
          const ctx = canvas?.getContext('2d')
          return !!(canvas?.width && canvas.height && ctx?.getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0))
        }
        return [...el.querySelectorAll('h1,.am-title-fx')].some(node => node.getAnimations({ subtree: true }).length > 0)
      }), { message: id }).toBe(true)
    }
    const preferences = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(preferences).toMatchObject({ themeMotion: 'full', themeMotionPauseBackground: false })
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'nord' }))
    await expect(scene).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('large documents can opt back in and split mode only decorates the preview', async() => {
  const { app, page } = await launchWithMarkdown('# Sky\n\n' + 'Field notes.\n\n'.repeat(5000), {
    preferences: { theme: 'sakura-breeze', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: false }
  })
  try {
    await expect(page.locator('.editor-wrapper h1').first()).toBeVisible()
    const air = page.locator('.am-air')
    await expect(air).toHaveCount(0)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotionDisableLargeFiles: false }))
    await expect(air).toBeVisible()
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { editorLayout: 'split' }))
    await expect(page.locator('.split-preview-pane .am-air')).toBeVisible()
    await expect(page.locator('.editor-wrapper .theme-motion-scene')).toHaveCount(0)
    await expect(air).toHaveCount(1)
  } finally {
    await app.close()
  }
})

test('the sample follows motion settings without running the covered editor effects', async() => {
  const { app, page } = await launchWithMarkdown('# Theme preview', {
    preferences: { theme: 'violet-diary', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: false, themeMotionPauseBackground: false }
  })
  try {
    await page.bringToFront()
    const editor = page.locator('.editor-wrapper')
    await expect(editor.locator('.am-air')).toBeVisible()
    await clickMenuById(app, 'previewThemes')
    const toggle = page.locator('.theme-picker .sample-toggle')
    await expect(toggle).toBeChecked()
    const sample = page.frameLocator('.theme-sample iframe')
    const heading = sample.locator('.mu-container > h1').first()
    const effect = sample.locator('.am-title-fx')
    // The fixed background can paint before the title has a visible CSS anchor.
    await expect(heading).toBeInViewport()
    await expect(effect).toBeVisible()
    await expect(sample.locator('.am-air')).toBeVisible()
    await expect(editor.locator('.theme-motion-scene')).toHaveCount(0)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotion: 'gentle' }))
    await expect(sample.locator('.am-air.am-gentle')).toBeVisible()
    await expect(heading).toBeInViewport()
    await expect(effect).toBeVisible()
    await toggle.click()
    await expect(editor.locator('.am-title-fx')).toBeVisible()
    await expect(editor.locator('.am-air')).toHaveCount(0)
    const main = sample.locator('main')
    await expect(main).toHaveAttribute('data-motion-paused', '')
    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'))
      window.dispatchEvent(new Event('focus'))
    })
    await page.locator('.theme-picker [data-theme-id="pine-ink"]').click()
    await expect(editor).toHaveAttribute('data-motion-theme', 'pine-ink')
    await expect(main).toHaveAttribute('data-motion-paused', '')
    await expect(main).toHaveAttribute('data-motion-theme', 'violet-diary')
    await toggle.click()
    await expect(main).toHaveAttribute('data-motion-theme', 'pine-ink')
    await expect(main).not.toHaveAttribute('data-motion-paused')
  } finally {
    await app.close()
  }
})
