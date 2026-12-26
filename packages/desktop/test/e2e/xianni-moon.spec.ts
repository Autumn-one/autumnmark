import { readFileSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

const theme = 'xianni-moon'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionPauseBackground: false, themeMotionReduce: true, themeMotionPauseTyping: true,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

const source = '# 二战天道\n\n月星再战\n---\n\n月星上空裂开一道缝。\n\n### 雨之仙剑\n\n剑锋掠过，寂静的月星上落起了雨。'

async function litPixels(canvas: Locator) {
  return canvas.evaluate((el: HTMLCanvasElement) => {
    const context = el.getContext('2d')
    if (!context) return 0
    const pixels = context.getImageData(0, 0, el.width, el.height).data
    let bright = 0
    for (let i = 0; i < pixels.length; i += 16) {
      if (pixels[i + 3] > 50 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 180) bright++
    }
    return bright
  })
}

test('二战天道 plays all five techniques in the gallery without changing the document', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.locator('.covers-trigger').click()
    await page.locator('.covers-menu:popover-open .effects-trigger').click()
    const dialog = page.locator('dialog.xianni-moon-gallery')
    const buttons = dialog.locator('.effects button')
    await expect(buttons).toHaveText(['天道现身', '古神合体', '雨之仙剑', '生死轮回', '天逆藏魂'])
    const slider = dialog.locator('input')
    const seek = (t: number) => slider.evaluate((el: HTMLInputElement, value) => {
      el.valueAsNumber = value
      el.dispatchEvent(new Event('input'))
    }, t)
    const canvas = dialog.locator('canvas')
    await expect.poll(() => litPixels(canvas)).toBeGreaterThan(500)
    for (const button of await buttons.all()) {
      await button.click()
      await seek(0)
      const baseline = await litPixels(canvas)
      await seek(0.54)
      await expect.poll(() => litPixels(canvas)).toBeGreaterThan(baseline + 350)
    }
    await dialog.locator('.play-all').click()
    await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true')
    await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})

test('二战天道 maps mouse gestures to the battle and clears the overlay when writing or reducing motion', async() => {
  test.setTimeout(45000)
  const { app, page } = await launchWithMarkdown(source, { preferences })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const editor = host.locator('.mu-container')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await expect(host.locator('.am-title-fx .am-meteor').first()).toBeAttached()
    const title = editor.locator('h1').first()
    const before = await editor.innerText()
    const area = await host.boundingBox()
    const box = await title.boundingBox()
    if (!area || !box) throw new Error('Missing moon cover')
    const x = box.x + box.width * .71
    const y = box.y + box.height * .53
    const { mouse } = page
    async function cast(kind: string) {
      const surface = page.locator('canvas[data-design="soulPearl"][data-response="' + kind + '"]')
      await expect(surface).toHaveCSS('pointer-events', 'none', { timeout: 2300 })
      await expect.poll(() => litPixels(surface), { message: kind, timeout: 2200 }).toBeGreaterThan(30)
    }
    const cx = area.x + area.width / 2
    const cy = area.y + area.height / 2
    await mouse.move(cx - 130, cy)
    // Deliver both ends of the flick inside the 85 ms recognition window even on a busy runner.
    await host.evaluate((el, { cx, cy }) => {
      for (const dx of [-130, 0, 130]) {
        el.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'mouse', isPrimary: true, clientX: cx + dx, clientY: cy
        }))
      }
    }, { cx, cy })
    await cast('flick')
    for (let i = 0; i <= 32; i++) {
      const a = i * Math.PI / 16
      await mouse.move(cx + Math.cos(a) * 73, cy + Math.sin(a) * 73)
    }
    await cast('circle')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(host.locator('.am-title-fx .am-meteor').first()).toBeAttached()
    await title.click({ position: { x: box.width * .71, y: box.height * .53 } })
    await expect(page.locator('canvas[data-arc="soulPearl"][data-response="scene"]')).toHaveAttribute('data-slot', '1')
    await mouse.down()
    await cast('charge')
    await mouse.up()
    await cast('release')
    await expect(page.locator('[data-response="click"], [data-response="scene"]')).toHaveCount(0)
    await mouse.click(x, y, { clickCount: 3, delay: 20 })
    await cast('combo')
    await mouse.click(x, y, { button: 'middle' })
    await cast('middle')
    await page.keyboard.press('Escape')
    await host.dispatchEvent('beforeinput')
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await mouse.click(x, y, { button: 'middle' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(editor.locator('canvas')).toHaveCount(0)
    expect(await editor.innerText()).toBe(before)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
