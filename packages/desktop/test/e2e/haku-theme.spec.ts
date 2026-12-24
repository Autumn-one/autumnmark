import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Locator } from 'playwright'
import { expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'haku'
const preferences = {
  language: 'zh-CN', theme, themeMotion: 'full', themeMotionReduce: true,
  themeMotionPauseBackground: false, followSystemTheme: false, autoSave: false
}

async function windPixels(layer: Locator) {
  return layer.evaluate((el: HTMLCanvasElement) => {
    const ctx = el.getContext('2d')
    if (!ctx) throw new Error('Missing cover canvas')
    const { data } = ctx.getImageData(0, 0, el.width, el.height)
    let ink = 0
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 192) ink += data[i - 2]
    }
    return ink
  })
}

test('Haku keeps both portraits, wind and scene effects aligned with the selected chapter', async() => {
  test.setTimeout(60000)
  const markdown = '序\n\n# 雾中初雪\n\n落雪\n\n桥上同行\n===\n'
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences, suppressErrorDialog: true })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const layers = host.locator('canvas.am-haku')
    const menu = page.locator('.covers-menu:popover-open')
    const open = async() => {
      await page.locator('.covers-trigger').click()
      await menu.locator('select').selectOption({ index: 1 })
    }
    const wind = menu.getByRole('checkbox', { name: '只看风动' })
    await open()
    await expect(menu.locator('[data-cover]')).toHaveText([
      '雪中摘面 · 正面', '林间采药', '魔镜冰晶', '千本破空', '桥上同行', '雪中摘面 · 侧望'
    ])
    await wind.check()
    await menu.locator('[data-cover="6"]').click()
    await menu.locator('.done').click()
    const portrait = host.locator('canvas.am-haku[data-slot="6"]')
    await expect(portrait).toBeVisible()
    await expect(portrait).toHaveCSS('pointer-events', 'none')
    await expect(host.locator('.am-air')).toBeHidden()
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await expect.poll(() => windPixels(portrait)).toBeGreaterThan(0)
    const first = await windPixels(portrait)
    await expect.poll(() => windPixels(portrait)).not.toBe(first)
    await page.reload()
    await expect(portrait).toBeVisible({ timeout: 12000 })
    await open()
    await expect(wind).toBeChecked()
    for (const slot of [1, 2, 3, 4, 5, 6]) {
      await menu.locator('[data-cover="' + slot + '"]').click()
      const canvas = host.locator('canvas.am-haku[data-slot="' + slot + '"]').first()
      await expect.poll(() => windPixels(canvas)).toBeGreaterThan(0)
      const snapshot = await windPixels(canvas)
      await expect.poll(() => windPixels(canvas)).not.toBe(snapshot)
    }
    await wind.uncheck()
    await menu.locator('.done').click()
    await expect(host.locator('.am-air')).toBeVisible()
    for (const slot of [6, 1, 2, 3, 4, 5]) {
      await expect(page.locator('.theme-response[data-arc="frost"]')).toHaveCount(0)
      await open()
      await menu.locator('[data-cover="' + slot + '"]').click()
      await menu.locator('.done').click()
      const layer = host.locator('canvas.am-haku[data-slot="' + slot + '"]').first()
      await expect(layer).toBeVisible()
      await expect.poll(() => windPixels(layer)).toBeGreaterThan(0)
      const box = await layer.boundingBox()
      if (!box) throw new Error('Missing cover')
      await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
      await page.mouse.click(box.x + box.width * 0.74, box.y + box.height * 0.56)
      await expect(page.locator('.theme-response[data-arc="frost"][data-response="scene"][data-slot="' + slot + '"]').first()).toBeVisible()
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(layers).toHaveCount(0)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(markdown)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
