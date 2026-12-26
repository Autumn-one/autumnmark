import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

const theme = 'namek-awakening'
const original = '# Golden Awakening\n\n' + 'The ground shook.\n\n'.repeat(48)

function launch(level: 'gentle' | 'full') {
  return launchWithMarkdown(original, {
    preferences: {
      theme, themeExperiences: [{ ...defaults(theme), level }], followSystemTheme: false,
      themeMotion: level, themeMotionReduce: true, autoSave: false
    }
  })
}

async function focusPane(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.bringToFront()
  const host = page.locator('.editor-wrapper')
  await expect(host).toHaveAttribute('data-motion-theme', theme)
  await expect(host.locator('.am-namek-awakening[data-slot="1"]')).toBeVisible()
  const box = await host.boundingBox()
  if (!box) throw new Error('Missing editor pane')
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
  return { host, box, x: Math.floor(box.x + box.width / 2), y: Math.floor(box.y + box.height / 2) }
}

async function painted(page: Page, kind: string) {
  const canvas = page.locator(`canvas[data-response="${kind}"]:is([data-design="kiSurge"], [data-arc="kiSurge"])`).last()
  await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data
    return pixels?.some((byte, i) => i % 4 === 3 && byte > 64)
  }, undefined, { timeout: 800 }), { message: kind, intervals: [35, 70, 90], timeout: 1800 }).toBe(true)
  return canvas
}

test('金色觉醒 finishes the seven-star impact before dwell and clears it on reduced motion', async() => {
  const { app, page, filePath } = await launch('full')
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const { host, box, x, y } = await focusPane(page)
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
    const editor = host.locator('.mu-container')
    const before = await editor.innerText()
    const loop = async(spin: number) => {
      for (let i = 0; i <= 24; i++) {
        const angle = spin * Math.PI * i / 12
        await page.mouse.move(x + 85 * Math.cos(angle), y + 85 * Math.sin(angle))
      }
    }
    await loop(1)
    const circle = page.locator('canvas[data-design="kiSurge"][data-response="circle"]')
    await expect(circle).toHaveCSS('pointer-events', 'none')
    expect(await circle.evaluate(el => el.clientWidth)).toBeGreaterThanOrEqual(Math.floor(box.width) - 1)
    await page.clock.fastForward(1580)
    // The impact reaches the top of the pane with a bright core, well beyond the traced loop.
    const hot = await circle.evaluate((el: HTMLCanvasElement) => {
      const context = el.getContext('2d')
      if (!context) throw new Error('Missing effect canvas')
      const row = context.getImageData(el.width * 0.45, el.height * 0.08, el.width * 0.1, 1).data
      let count = 0
      for (let i = 0; i < row.length; i += 4) {
        if (row[i] > 220 && row[i + 1] > 150 && row[i + 3] > 175) count++
      }
      return count
    })
    expect(hot).toBeGreaterThan(12)
    await page.clock.fastForward(1100)
    await expect(circle).toBeVisible()
    await expect(page.locator('[data-response="dwell"]')).toHaveCount(0)
    await page.clock.fastForward(850)
    await expect(circle).toHaveCount(0)
    // Start a fresh idle interval independently of pointer samples coalesced during the loop.
    await page.mouse.move(x, y)
    await page.clock.fastForward(2450)
    await page.clock.runFor(150)
    await painted(page, 'dwell')
    await loop(-1)
    await page.clock.fastForward(480)
    await painted(page, 'circle')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(await editor.innerText()).toBe(before)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('金色觉醒 keeps one moving discharge through native scrolling and lights both covers', async() => {
  const { app, page, filePath } = await launch('gentle')
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const { host, x, y } = await focusPane(page)
    const title = host.locator('.mu-container > h1')
    for (const slot of [1, 5]) {
      if (slot === 5) {
        await title.hover()
        await page.locator('.covers-change').click()
        const menu = page.locator('.covers-menu:popover-open')
        await menu.locator('[data-cover="5"]').click()
        await menu.locator('.done').click()
      }
      const cover = host.locator(`.am-namek-awakening[data-slot="${slot}"]`)
      const art = await cover.boundingBox()
      if (!art) throw new Error('Missing Namek illustration')
      await page.mouse.click(art.x + art.width * 0.65, art.y + art.height * 0.62)
      const reaction = await painted(page, 'scene')
      await expect(reaction).toHaveAttribute('data-slot', String(slot))
    }
    const mouse = page.mouse
    await mouse.move(x, y, { steps: 8 })
    await mouse.wheel(0, 165)
    const wheel = await painted(page, 'wheel')
    const surface = await wheel.elementHandle()
    if (!surface) throw new Error('Missing wheel discharge')
    await expect.poll(() => host.locator('.editor-component').evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await mouse.move(x + 48, y)
    await mouse.wheel(0, -90)
    await expect.poll(() => surface.evaluate((el, target) => {
      const bounds = el.getBoundingClientRect()
      return Math.abs(bounds.left + bounds.width / 2 - target)
    }, x + 48), { intervals: [25, 50, 75] }).toBeLessThan(1.5)
    await expect(wheel).toHaveCount(0)
    await expect(host.locator('.mu-container .theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
