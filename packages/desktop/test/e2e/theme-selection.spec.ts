import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { featuredThemes } from '../../src/common/theme'
import { defaults } from '../../src/shared/themeExperience'
import { scenes } from '../../src/renderer/src/themeExperience/registry'
import { launchWithMarkdown } from './helpers'

const text = '风穿过山谷，雪落在枝头。静静翻过这一页，远处又传来了钟声。'
const markdown = text + '\n\n' + '这是另一段，包含 **加粗文字** 和普通文字。'
const canvas = 'canvas[data-response="selection"]'
const transparent = 'rgba(0, 0, 0, 0)'

function highlight(page: Page) {
  return page.locator('.editor-wrapper .mu-container .mu-plain-text').first()
    .evaluate(el => getComputedStyle(el, '::selection').backgroundColor)
}

async function coverage(page: Page) {
  return page.locator(canvas).evaluate((el: HTMLCanvasElement) => {
    const c = el.getContext('2d')
    if (!c) throw new Error('Missing selection surface')
    const pixels = c.getImageData(0, 0, el.width, el.height).data
    const ys = new Set<number>()
    let left = el.width
    let right = 0
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 12) continue
      const x = (i >> 2) % el.width
      left = Math.min(left, x)
      right = Math.max(right, x)
      ys.add(Math.floor((i >> 2) / el.width))
    }
    return { width: right - left, height: ys.size }
  }, undefined, { timeout: 1600 })
}

for (const theme of ['kimimaro', 'haku']) {
  test(theme + ' selection follows the live drag in both directions and across formatting', async() => {
    const { app, page, filePath } = await launchWithMarkdown(markdown, {
      preferences: { theme, language: 'zh-CN', followSystemTheme: false, autoSave: false, themeMotionReduce: true,
        themeExperiences: [{ ...defaults(theme), level: 'full', hover: false, stroke: false }] }
    })
    try {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.bringToFront()
      const editor = page.locator('.editor-wrapper')
      const run = editor.locator('.mu-container .mu-paragraph').first()
      await expect(run).toHaveText(text)
      await page.evaluate(() => document.fonts.ready)
      const rect = await run.evaluate(el => {
        const range = document.createRange()
        range.selectNodeContents(el.querySelector('.mu-plain-text') ?? el)
        const r = range.getBoundingClientRect()
        return { x: r.left, y: r.top + r.height / 2, width: r.width }
      })
      const mouse = page.mouse
      const surface = page.locator(canvas)
      const native = await highlight(page)
      expect(native).not.toBe(transparent)
      const at = (portion: number) => mouse.move(rect.x + rect.width * portion, rect.y, { steps: 5 })
      await at(0.05)
      await mouse.down()
      await at(0.36)
      await expect(surface).toHaveAttribute('data-direction', 'forward')
      await expect(surface).toHaveCSS('pointer-events', 'none')
      await expect.poll(() => highlight(page)).toBe(transparent)
      await expect.poll(async() => (await coverage(page)).width).toBeGreaterThan(30)
      const small = await coverage(page)
      await at(0.94)
      await expect.poll(async() => (await coverage(page)).width).toBeGreaterThan(small.width * 2)
      await page.waitForTimeout(420)
      await at(0.24)
      await expect.poll(async() => (await coverage(page)).width).toBeLessThan(small.width)
      const second = await editor.locator('.mu-container .mu-paragraph').nth(1).boundingBox()
      if (!second) throw new Error('Missing second paragraph')
      await mouse.move(second.x + 280, second.y + second.height / 2, { steps: 6 })
      await expect.poll(async() => (await coverage(page)).height).toBeGreaterThan(small.height * 1.4)
      await mouse.up()
      await page.waitForTimeout(950)
      await expect(surface).toBeVisible()
      expect(await highlight(page)).toBe(transparent)
      expect(await page.evaluate(() => document.getSelection()?.toString())).toContain('加粗文字')
      await page.keyboard.press('ArrowRight')
      await expect(surface).toHaveCount(0)
      expect(await highlight(page)).toBe(native)
      await at(0.9)
      await mouse.down()
      await at(0.14)
      await expect(surface).toHaveAttribute('data-direction', 'backward')
      await expect.poll(async() => (await coverage(page)).width).toBeGreaterThan(small.width)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(surface).toHaveCount(0)
      expect(await highlight(page)).toBe(native)
      await mouse.up()
      await expect(run).toHaveText(text)
      await expect(editor.locator(canvas)).toHaveCount(0)
      expect(readFileSync(filePath, 'utf8')).toBe(markdown)
    } finally {
      await app.close()
    }
  })
}

test('every featured theme paints a keyboard selection with an independent opt-out', async() => {
  test.setTimeout(110000)
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    await page.bringToFront()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const editor = page.locator('.editor-wrapper')
    const run = editor.locator('.mu-container .mu-paragraph').first()
    for (const { id } of featuredThemes) {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), id)
      await expect(editor).toHaveAttribute('data-motion-theme', id)
      await run.click()
      await page.keyboard.press('Home')
      await page.keyboard.press('Shift+End')
      await expect(page.locator(canvas), id).toHaveAttribute('data-design', scenes[id].effect)
      await expect.poll(() => highlight(page), { message: id }).toBe(transparent)
      await expect.poll(async() => (await coverage(page)).width, { message: id }).toBeGreaterThan(20)
      await page.keyboard.press('ArrowLeft')
      await expect(page.locator(canvas)).toHaveCount(0)
    }
    await page.evaluate(value => window.electron.ipcRenderer.invoke('mt::preferences::update', {
      theme: value.id,
      themeExperiences: [{ ...value, selection: false }]
    }), defaults('haku'))
    await run.click()
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+End')
    await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toBe(text)
    await page.waitForTimeout(150)
    await expect(page.locator(canvas)).toHaveCount(0)
    expect(await highlight(page)).not.toBe(transparent)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
