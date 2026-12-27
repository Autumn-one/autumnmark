import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const preferences = {
  language: 'zh-CN', theme: 'youji', followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false,
  themeMotionPauseBackground: false, themeExperiences: [{ ...defaults('youji'), level: 'full', pause: false }]
}

async function painted(page: Page, kind: string, elapsed: number) {
  await page.clock.fastForward(elapsed)
  const layer = page.locator('canvas[data-response="' + kind + '"]').last()
  await expect(layer, kind).toHaveCSS('pointer-events', 'none', { timeout: 2500 })
  expect(await layer.evaluate((canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height)
    return pixels?.data.some((v, i) => i % 4 === 3 && v > 10)
  }), kind).toBe(true)
}

test('You Ji rotates the three covers independently of the editable heading and replays all gestures', async() => {
  test.setTimeout(90000)
  const source = '# 狐岐夜话\n\n月光照进石室。\n\n> 一片朱羽\n\n## 朱雀印\n\n# 狐岐月下\n\n银光\n\n# 银芒破咒'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences, suppressErrorDialog: true })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', 'youji')
    const headings = host.locator('.mu-container > h1')
    await expect(headings).toHaveCount(3)
    await expect(host.locator('.am-title-fx .am-ember').first()).toBeAttached()
    await host.locator('.mu-container > p').first().click()
    await expect.poll(() => headings.evaluateAll(items => items.map(h => {
      const frame = getComputedStyle(h, '::before')
      return [
        Number(frame.getPropertyValue('--am-slot')),
        frame.backgroundImage.includes('data:image/webp'),
        parseFloat(frame.height) < h.clientHeight && parseFloat(frame.width) <= h.clientWidth + 1
      ]
    }))).toEqual([[1, true, true], [2, true, true], [3, true, true]])
    await headings.first().click({ delay: 100 })
    await expect(page.locator('canvas[data-arc="youji"][data-response="scene"]')).toBeAttached()
    await expect(headings.first().locator('.mu-content')).toContainText('狐岐夜话')
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await expect(menu.locator('[data-cover]')).toHaveCount(3)
    await menu.locator('.effects-trigger').click()
    const gallery = page.locator('dialog.youji-gallery')
    const effects = gallery.locator('.effects button')
    await expect(effects).toHaveCount(16)
    await expect(effects.nth(3)).toContainText('银芒破咒')
    await expect(effects.nth(5)).toContainText('朱雀封阵')
    for (const button of await effects.all()) {
      await button.click()
      await gallery.locator('input').evaluate((slider: HTMLInputElement) => {
        slider.value = '0.44'
        slider.dispatchEvent(new Event('input'))
      })
      const visible = await gallery.locator('canvas').evaluate((c: HTMLCanvasElement) =>
        c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data.some(v => v !== 0))
      expect(visible, await button.innerText()).toBe(true)
    }
    await gallery.locator('.play-all').click()
    await expect(effects.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(gallery).toBeHidden()
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('Vermilion Bird gestures respect the pointer, document boundaries and reduced motion', async() => {
  test.setTimeout(90000)
  const source = 'A single feather.'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences, suppressErrorDialog: true })
  try {
    await app.evaluate(({ BrowserWindow }) => {
      const window = BrowserWindow.getAllWindows()[0]
      window.setIgnoreMouseEvents(true)
      window.webContents.setBackgroundThrottling(false)
      window.blur()
    })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', 'youji')
    const bounds = await host.boundingBox()
    if (!bounds) throw new Error('Missing editor')
    const x = Math.round(bounds.x + bounds.width / 2)
    const y = Math.round(bounds.y + bounds.height / 2)
    const point = { clientX: x, clientY: y, pointerType: 'mouse', isPrimary: true, pointerId: 1 }
    const down = (button = 0) => host.dispatchEvent('pointerdown', { ...point, button, buttons: button === 1 ? 4 : 1 })
    const up = (button = 0) => host.dispatchEvent('pointerup', { ...point, button })
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
    await page.clock.fastForward(3400)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    await host.dispatchEvent('pointerleave', { ...point, bubbles: false })
    await painted(page, 'departure', 495)
    await host.dispatchEvent('pointerenter', { ...point, bubbles: false })
    await painted(page, 'arrival', 720)
    await host.dispatchEvent('pointermove', point)
    await painted(page, 'hover', 55)
    // Let the arrival frame retire before the idle timer inspects the active gesture.
    await page.clock.fastForward(1200)
    await page.clock.fastForward(1200)
    await painted(page, 'dwell', 550)
    await down()
    await up()
    await host.dispatchEvent('click', { ...point, detail: 1 })
    await painted(page, 'click', 175)
    await host.evaluate((element, position) => {
      element.dispatchEvent(new MouseEvent('contextmenu', { ...position, button: 2, bubbles: true }))
    }, point)
    await painted(page, 'context', 365)
    await down()
    await page.clock.fastForward(425)
    await painted(page, 'charge', 1160)
    await up()
    await painted(page, 'release', 440)
    await down(1)
    await up(1)
    await painted(page, 'middle', 850)
    await host.dispatchEvent('wheel', { ...point, deltaY: -150 })
    await painted(page, 'wheel', 580)
    for (const direction of [1, -1]) {
      const drag = direction < 0
      if (drag) await down()
      await host.evaluate((element, { point, direction, drag }) => {
        for (let i = 0; i <= 42; i++) {
          const angle = direction * Math.PI * i / 21
          element.dispatchEvent(new PointerEvent('pointermove', {
            ...point, buttons: drag ? 1 : 0, clientX: point.clientX + 94 * Math.cos(angle), clientY: point.clientY + 84 * Math.sin(angle)
          }))
        }
      }, { point, direction, drag })
      if (drag) await up()
      await painted(page, 'circle', 930)
      await page.clock.fastForward(1800)
    }
    for (let i = 0; i < 3; i++) {
      await down()
      await up()
    }
    await painted(page, 'combo', 610)
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# New chapter')
    await expect(host.locator('.mu-container h1')).toContainText('New chapter')
    await page.clock.fastForward(65)
    await painted(page, 'leave', 560)
    await page.clock.fastForward(900)
    await painted(page, 'open', 580)
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.resume()
    await down(1)
    await up(1)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
