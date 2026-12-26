import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

const theme = 'tianya-dance'

function launch(text: string, full = false) {
  const options = defaults(theme)
  if (full) options.level = 'full'
  return launchWithMarkdown(text, {
    preferences: {
      theme, themeExperiences: [options], followSystemTheme: false, themeMotionReduce: true, autoSave: false
    }
  })
}

function response(page: Page, kind: string) {
  return page.locator(`canvas[data-design="moonBlade"][data-response="${kind}"]`)
}

async function painted(page: Page, kind: string) {
  const canvas = response(page, kind)
  await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 1800 })
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    const pen = el.getContext('2d')
    if (!pen) throw new Error('Missing Tianya canvas context')
    const data = pen.getImageData(0, 0, el.width, el.height).data
    let gold = 0
    let blue = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 130) continue
      if (data[i] > 190 && data[i + 1] > 128 && data[i + 2] < 190) gold++
      if (data[i] < 65 && data[i + 1] < 110 && data[i + 2] > 65) blue++
    }
    return gold > 12 && blue > 400
  }, undefined, { timeout: 600 }), { message: kind, timeout: 1700, intervals: [40, 80, 90] }).toBe(true)
}

async function focusPane(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.bringToFront()
  const host = page.locator('.editor-wrapper')
  await expect(host).toHaveAttribute('data-motion-theme', theme)
  await host.hover()
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
  const box = await host.boundingBox()
  if (!box) throw new Error('Missing editor bounds')
  return { host, x: box.x + box.width * 0.55, y: box.y + box.height * 0.55, box }
}

test('Tianya draws both circle gestures and casts thunder without editing the page', async() => {
  const original = '天水寨月夜'
  const { app, page, filePath } = await launch(original, true)
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const { host, x, y, box } = await focusPane(page)
    const mouse = page.mouse
    const radius = Math.min(112, box.height * 0.2, box.width * 0.2)
    for (const spin of [-1, 1]) {
      await mouse.move(x + radius, y)
      if (spin < 0) await mouse.down()
      for (let i = 1; i <= 32; i++) {
        const angle = spin * Math.PI * i / 16
        await mouse.move(x + radius * Math.cos(angle), y + radius * Math.sin(angle))
      }
      if (spin < 0) await mouse.up()
      await painted(page, 'circle')
      await expect(response(page, 'stroke')).toHaveCount(0)
      await expect(response(page, 'circle')).toHaveCount(0, { timeout: 3500 })
    }
    await mouse.click(x, y, { button: 'middle' })
    await painted(page, 'middle')
    await expect(host.locator('canvas.theme-response')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await expect(host.locator('.mu-paragraph').first()).toHaveText(original)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('Tianya responds at the pane boundary and keeps one flight during native scrolling', async() => {
  const original = '天琊留痕\n\n'.repeat(50)
  const { app, page, filePath } = await launch(original)
  try {
    const { host, x, y, box } = await focusPane(page)
    const boundary = (event: 'pointerenter' | 'pointerleave') => host.dispatchEvent(event, {
      pointerType: 'mouse', clientX: box.x, clientY: y, bubbles: false, buttons: 0
    })
    await boundary('pointerleave')
    await painted(page, 'departure')
    await boundary('pointerenter')
    await painted(page, 'arrival')
    await expect(response(page, 'departure')).toHaveCount(0)
    await page.mouse.move(x, y)
    const scroll = host.locator('.editor-component')
    await page.mouse.wheel(0, 140)
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await painted(page, 'wheel')
    const wheel = response(page, 'wheel')
    const surface = await wheel.elementHandle()
    if (!surface) throw new Error('Missing Tianya flight')
    await page.mouse.wheel(0, 40)
    await page.mouse.wheel(0, -70)
    await expect(wheel).toHaveCount(1)
    expect(await surface.evaluate(el => el.isConnected)).toBe(true)
    await expect(wheel).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await boundary('pointerleave')
    await page.mouse.wheel(0, 70)
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})
