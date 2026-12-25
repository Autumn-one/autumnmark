import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'sand-bone'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionPauseBackground: false, themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

test('sand and bone limits illustrated dividers to the sample and responds on the left of a cover', async() => {
  test.setTimeout(150000)
  const source = '# 砂海骨林\n\n砂瀑大葬\n---\n\n风声停了。\n\n> 砂面上，忽然多了一点白。\n\n---\n\n## 守鹤之盾'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const editor = page.locator('.editor-wrapper')
    const title = editor.locator('.mu-container > h1')
    await expect(editor.locator('.mu-container > h2').first()).toHaveCSS('counter-increment', /sand-chapter/)
    await expect(editor.locator('.mu-thematic-break')).not.toHaveCSS('background-image', /webp/)
    await expect(editor.locator('.am-sand-bone[data-slot="1"]')).toBeVisible({ timeout: 15000 })
    const box = await title.boundingBox()
    if (!box) throw new Error('Missing sand cover')
    await title.click({ position: { x: box.width * 0.3, y: box.height * 0.4 } })
    await expect(page.locator('[data-arc="sandBone"][data-response="scene"]')).toBeVisible()
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await expect(menu.locator('[data-cover]')).toHaveCount(5)
    await menu.locator('.effects-trigger').click()
    const gallery = page.locator('dialog.sand-bone-gallery')
    const effects = gallery.locator('.effects button')
    await expect(effects).toHaveCount(16)
    for (const effect of await effects.all()) {
      await effect.click()
      await gallery.locator('input').evaluate((input: HTMLInputElement) => {
        input.value = '0.45'
        input.dispatchEvent(new Event('input'))
      })
      const painted = await gallery.locator('canvas').evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data.some(v => v !== 0))
      expect(painted).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(gallery).not.toBeVisible()
    await page.locator('.theme-picker-trigger').click()
    const sample = page.locator('.theme-sample')
    await expect(sample).toBeVisible({ timeout: 15000 })
    const preview = sample.frameLocator('iframe')
    const plates = preview.locator('.illustrated-sample .mu-container > .mu-thematic-break')
    await expect(plates).toHaveCount(3, { timeout: 15000 })
    await expect.poll(() => plates.evaluateAll(elements => {
      const artwork = elements.map(element => getComputedStyle(element).backgroundImage)
      return new Set(artwork.filter(url => url.includes('data:image/webp'))).size
    })).toBe(3)
    for (const plate of await plates.all()) {
      const bounds = await plate.boundingBox()
      expect(bounds?.height).toBeGreaterThan(65)
    }
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})

test('sand and bone paints gestures outside the text and clears them for reduced motion', async() => {
  test.setTimeout(150000)
  const original = 'Golden sand and ivory bone.'
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const bounds = await host.boundingBox()
    if (!bounds) throw new Error('Missing sand editor')
    const x = Math.round(bounds.x + bounds.width / 2)
    const y = Math.round(bounds.y + bounds.height / 2)
    const mouse = page.mouse
    const painted = async(kind: string) => {
      const canvas = page.locator(`canvas:is([data-design="sandBone"],[data-arc="sandBone"])[data-response="${kind}"]`).last()
      await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2100 })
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
    await mouse.click(x, y)
    await painted('click')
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
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 落日砂海')
    await painted('leave')
    await painted('open')
    await expect(host.locator('.mu-container > h1')).toContainText('落日砂海')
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
