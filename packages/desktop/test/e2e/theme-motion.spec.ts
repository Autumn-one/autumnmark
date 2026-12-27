import { expect, test } from '@playwright/test'
import { featuredThemes } from '../../src/common/theme'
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
    await expect(controls.getByRole('button', { name: 'Gentle' })).toHaveAttribute('aria-pressed', 'true')
    await controls.getByRole('button', { name: 'Full' }).click()
    await expect(air).toBeVisible()
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: false })
    await expect(host).toHaveAttribute('data-motion-paused', '')
    await controls.getByText('Pause in background windows').click()
    await expect(host).not.toHaveAttribute('data-motion-paused')
    await controls.getByRole('button', { name: 'Off' }).click()
    await expect(scene).toHaveCount(0)
    await expect.poll(() => title.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none')
    await controls.getByRole('button', { name: 'Full' }).click()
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

    for (const { id } of featuredThemes) {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), id)
      await expect(host).toHaveAttribute('data-motion-theme', id)
      await expect(air).toBeVisible()
      await expect.poll(() => air.evaluate(el => el.getAnimations({ subtree: true }).length), { message: id }).toBeGreaterThan(0)
      if (id === 'jujutsu' || id === 'valley-scar' || id.startsWith('xianni-')) {
        const sidebar = page.locator('.side-bar-pane.theme-sidebar').first()
        await expect.poll(() => sidebar.evaluate(el => getComputedStyle(el, '::after').animationName),
          { message: id }).not.toBe('none')
      }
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

test('Kimimaro respects the motion level and restores static bone ornaments on reduced motion', async() => {
  const story = [
    '序', '# 骨上生花', '> 雨落在刀背上。', '柳之舞\n---', '### 椿之舞', '#### 唐松之舞',
    '##### 铁线花之舞', '###### 早蕨之舞', '---', '- 松林', '| 舞名 |\n| --- |\n| 柳 |', '```ts\nconst step = 1\n```'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(story, {
    preferences: { theme: 'kimimaro', followSystemTheme: false, themeMotion: 'full', themeMotionPauseBackground: false }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const editor = page.locator('.editor-wrapper .mu-container')
    const headings = editor.locator(':scope > :is(h2, h3, h4, h5, h6)')
    const gestures = () => headings.evaluateAll(nodes => nodes.map(node => getComputedStyle(node, '::before').animationName))
    const ornaments = () => headings.evaluateAll(nodes => new Set(nodes.map(node => getComputedStyle(node, '::before').backgroundImage)).size)
    const quote = () => editor.locator('blockquote').evaluate(el => getComputedStyle(el, '::before').animationName)
    const moving = Array(5).fill('am-bone-gesture')
    const still = Array(5).fill('none')
    await expect.poll(gestures).toEqual(moving)
    await expect.poll(quote).toBe('am-bone-gesture')
    expect(await ornaments()).toBe(5)
    await expect(editor.locator('.mu-table-inner tr').first().locator('td, th').first()).toHaveCSS('background-image', /data:image\/svg/)
    await expect(editor.locator('.mu-code-block')).toHaveCSS('background-image', /data:image\/svg/)

    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotion: 'gentle' }))
    await expect.poll(quote).toBe('none')
    await expect.poll(gestures).toEqual(moving)
    await page.emulateMedia({ media: 'print' })
    await expect.poll(gestures).toEqual(still)
    await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' })
    await expect(page.locator('.editor-wrapper .theme-motion-scene')).toHaveCount(0)
    await expect.poll(gestures).toEqual(still)
    expect(await ornaments()).toBe(5)
  } finally {
    await app.close()
  }
})

test('Akatsuki Night animates only the cover and restores the still illustration on reduced motion', async() => {
  const { app, page } = await launchWithMarkdown('Night watch\n===\n\nNotes\n\n# Dawn', {
    preferences: {
      theme: 'akatsuki-night', followSystemTheme: false, themeMotion: 'gentle', themeMotionPauseBackground: false
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const titles = host.locator('.mu-container > h1')
    const art = host.locator('.am-title-fx .am-night-watch')
    const still = /data:image\/svg\+xml/
    await expect(art).toBeVisible()
    await expect(titles.first()).not.toHaveCSS('background-image', still)
    await expect(titles.nth(1)).toHaveCSS('background-image', still)
    await expect(art).toHaveCSS('pointer-events', 'none')

    const pose = () => art.evaluate(el => {
      const crow = el.querySelector('.am-crow')
      const wings = crow?.querySelector('path')
      const hair = el.querySelector('.am-long-hair')
      if (!crow || !wings || !hair) throw new Error('Missing crow or hair layer')
      return {
        flight: getComputedStyle(crow).offsetDistance,
        wings: getComputedStyle(wings).getPropertyValue('d'),
        hair: getComputedStyle(hair).getPropertyValue('d')
      }
    })
    const initial = await pose()
    await expect.poll(async() => {
      const next = await pose()
      return next.flight !== initial.flight && next.wings !== initial.wings && next.hair !== initial.hair
    }).toBe(true)
    await host.locator('.mu-paragraph').first().click()
    await page.keyboard.type('A')
    await expect.poll(() => art.evaluate(el =>
      el.getAnimations({ subtree: true }).every(animation => animation.playState === 'paused')
    )).toBe(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(art).toHaveCount(0)
    await expect(titles.first()).toHaveCSS('background-image', still)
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
    const editor = page.locator('.editor-wrapper')
    await expect(editor.locator('.am-air')).toBeVisible()
    await clickMenuById(app, 'previewThemes')
    const toggle = page.locator('.theme-picker .sample-toggle')
    await expect(toggle).toBeChecked()
    const sample = page.frameLocator('.theme-sample iframe')
    await expect(sample.locator('.am-air')).toBeVisible()
    await expect(editor.locator('.theme-motion-scene')).toHaveCount(0)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotion: 'gentle' }))
    await expect(sample.locator('.am-air.am-gentle')).toBeVisible()
    await expect(sample.locator('.am-title-fx')).toBeVisible()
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
