import { readFileSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'twin-shi'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionPauseBackground: false, themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

async function hasInk(target: Locator) {
  return target.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    return ctx?.getImageData(0, 0, canvas.width, canvas.height).data.some((value, i) => i % 4 === 3 && value > 0)
  }, undefined, { timeout: 1300 })
}

test('Twin Shi replays all eighteen techniques and keeps the cover outside the document', async() => {
  test.setTimeout(90000)
  const source = '# 双石大战\n\n天空战场\n---\n\n战戟压下，石昊横过断剑。\n\n> 这一战，他要亲手给年少时的自己一个交代。'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    await expect(host.locator('.am-twin-shi[data-slot="1"]')).toBeVisible({ timeout: 15000 })
    const title = host.locator('.mu-container > h1')
    const box = await title.boundingBox()
    if (!box) throw new Error('Missing duel cover')
    await title.click({ position: { x: box.width * 0.72, y: box.height * 0.41 } })
    await expect(page.locator('canvas[data-arc="twinShi"][data-response="scene"]')).toHaveAttribute('data-slot', '1')
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await expect(menu.locator('[data-cover]')).toHaveText([/交锋/, /对峙/, /重瞳/])
    await menu.locator('.effects-trigger').click()
    const dialog = page.locator('dialog.twin-shi-gallery')
    const effects = dialog.locator('.effects button')
    await expect(effects).toHaveCount(18)
    for (const button of await effects.all()) {
      await button.click()
      await dialog.locator('input').evaluate((slider: HTMLInputElement) => {
        slider.value = '0.45'
        slider.dispatchEvent(new Event('input'))
      })
      expect(await hasInk(dialog.locator('canvas')), await button.textContent() ?? '').toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})

test('Twin Shi distinguishes hold, release, middle click, circle, right click and tab transitions', async() => {
  test.setTimeout(90000)
  const source = '虚神界的天空战场'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const painted = async(kind: string) => {
      const layer = page.locator(`canvas:is([data-design="twinShi"],[data-arc="twinShi"])[data-response="${kind}"]`).last()
      await expect(layer).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
      await expect.poll(() => hasInk(layer), { message: kind, timeout: 1800, intervals: [30, 60] }).toBe(true)
    }
    await page.mouse.move(x, y)
    await page.mouse.down()
    await painted('charge')
    await page.mouse.up()
    await painted('release')
    await page.mouse.click(x, y, { button: 'middle' })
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
    await page.mouse.click(x, y, { button: 'right' })
    await painted('context')
    await page.keyboard.press('Escape')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 新卷')
    await painted('leave')
    await painted('open')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.theme-response')).toHaveCount(0)
    await page.mouse.click(x, y)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})
