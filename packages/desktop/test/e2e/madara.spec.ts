import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'madara'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionPauseBackground: false, themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

test('Madara keeps live titles editable and offers nine replayable techniques', async() => {
  test.setTimeout(150000)
  const source = '# 宇智波斑\n\n终结之谷\n---\n\n少年时，斑和柱间常在南贺川边打水漂。\n\n> 后来，人们把他们刻在了石头上。\n\n# 另一个标题'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const editor = page.locator('.editor-wrapper')
    const titles = editor.locator('.mu-container > h1')
    await expect(titles).toHaveCount(2)
    await editor.locator('.mu-container > p').first().click()
    await expect(titles.first().locator('.mu-content')).toHaveCSS('background-image', /data:image\/webp/)
    await expect.poll(() => titles.first().evaluate(el => getComputedStyle(el, '::before').backgroundImage.includes('data:image/webp'))).toBe(true)
    await expect(titles.last().locator('.mu-content')).not.toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
    // The preceding paragraph click starts a 150 ms cooldown for single-tap effects.
    await titles.first().click({ delay: 170 })
    await expect(page.locator('[data-arc="madara"][data-response="scene"]')).toBeVisible()
    await expect(titles.first().locator('.mu-content')).not.toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await expect(menu.locator('[data-cover]')).toHaveCount(3)
    await menu.locator('.effects-trigger').click()
    const gallery = page.locator('dialog.madara-gallery')
    const effects = gallery.locator('.effects button')
    await expect(effects).toHaveCount(9)
    await expect(effects.nth(2)).toContainText('天碍震星')
    for (const button of await effects.all()) {
      await button.click()
      await gallery.locator('input').evaluate((input: HTMLInputElement) => {
        input.value = '0.45'
        input.dispatchEvent(new Event('input'))
      })
      const painted = await gallery.locator('canvas').evaluate((el: HTMLCanvasElement) =>
        el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data.some(value => value !== 0))
      expect(painted).toBe(true)
    }
    await gallery.locator('.play-all').click()
    await expect(effects.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(gallery).toBeHidden()
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})

test('Madara paints gestures outside the text and clears them for reduced motion', async() => {
  test.setTimeout(150000)
  const original = 'Two stones crossed the river.'
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const bounds = await host.boundingBox()
    if (!bounds) throw new Error('Missing Madara editor')
    const x = Math.round(bounds.x + bounds.width / 2)
    const y = Math.round(bounds.y + bounds.height / 2)
    const mouse = page.mouse
    const painted = async(kind: string) => {
      const canvas = page.locator(`canvas:is([data-design="madara"],[data-arc="madara"])[data-response="${kind}"]`).last()
      await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2100 })
      const pane = ['release', 'middle', 'circle'].includes(kind)
      const band = ['double', 'open', 'leave'].includes(kind)
      await expect(canvas).toHaveCSS('mask-image', pane ? 'none' : band ? /^linear-gradient/ : /^radial-gradient/)
      await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
        const data = el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data
        return data?.some((v, i) => i % 4 === 3 && v > 0)
      }, undefined, { timeout: 900 }), { message: kind, timeout: 1800, intervals: [30, 60] }).toBe(true)
    }
    for (const [event, kind] of [['pointerleave', 'departure'], ['pointerenter', 'arrival']]) {
      await host.dispatchEvent(event, { pointerType: 'mouse', clientX: x, clientY: bounds.y, bubbles: false })
      await painted(kind)
    }
    await mouse.move(x, y)
    await mouse.move(x + 36, y + 6, { steps: 5 })
    await painted('hover')
    await mouse.click(x, y)
    await painted('click')
    await mouse.dblclick(x, y)
    await painted('double')
    await mouse.down()
    await painted('charge')
    await mouse.up()
    await painted('release')
    await mouse.click(x, y, { button: 'middle' })
    await painted('middle')
    await page.keyboard.press('Escape')
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 30; i++) {
        const angle = i * Math.PI / 15
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse', clientX: x + 68 * Math.cos(angle), clientY: y + 68 * Math.sin(angle)
        }))
      }
    }, { x, y })
    await painted('circle')
    await mouse.click(x, y, { button: 'right' })
    await painted('context')
    await page.keyboard.press('Escape')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 月之眼计划')
    await painted('leave')
    await painted('open')
    await expect(host.locator('.mu-container > h1')).toContainText('月之眼计划')
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.theme-response')).toHaveCount(0)
    await mouse.click(x, y)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})
