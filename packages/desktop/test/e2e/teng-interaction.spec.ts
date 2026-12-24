import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

const original = '# 藤家人头堡\n\n## 结婴归赵\n\n' + '这一步，他走了四百年。\n\n'.repeat(38)

test('Teng spirits surround a resting cursor and let native scrolling and the complete sword strike finish', async() => {
  test.setTimeout(60000)
  const theme = 'xianni-teng'
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      theme, followSystemTheme: false, autoSave: false, themeMotion: 'full',
      themeMotionReduce: true, themeMotionPauseTyping: true,
      themeExperiences: [{ ...defaults(theme), level: 'full' }]
    }
  })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', theme)
    const area = await editor.boundingBox()
    if (!area) throw new Error('No editor pane')
    const x = Math.round(area.x + area.width * 0.62)
    const y = Math.round(area.y + area.height * 0.5)
    const response = (kind: string) => page.locator('canvas[data-response="' + kind + '"]')
    const mouse = page.mouse
    await mouse.move(x - 108, y)
    await mouse.move(x, y, { steps: 9 })
    await expect(response('hover')).toHaveAttribute('data-arc', 'bloodMoon')
    const dwell = response('dwell')
    await expect(dwell).toHaveCSS('pointer-events', 'none')
    await expect.poll(() => dwell.evaluate((el: HTMLCanvasElement) => {
      const pen = el.getContext('2d')
      if (!pen) throw new Error('Missing dwell context')
      const { width, height } = el
      const pixels = pen.getImageData(0, 0, width, height).data
      const sectors = new Set<number>()
      for (let i = 0; i < width * height; i++) {
        if (pixels[i * 4 + 3] < 140) continue
        const dx = i % width - width / 2
        const dy = Math.floor(i / width) - height / 2
        if (Math.hypot(dx, dy) < width * 0.04) return 0
        sectors.add(Math.floor(4 * Math.atan2(dy, dx) / Math.PI))
      }
      return sectors.size
    })).toBeGreaterThanOrEqual(6)

    await mouse.move(x - 35, y)
    await expect(dwell).toHaveCount(0)
    await mouse.down()
    await expect(response('charge')).toHaveAttribute('data-design', 'bloodMoon')
    await mouse.up()
    await expect(response('release')).toBeVisible()
    await expect(response('click')).toHaveCount(0)
    const scroll = editor.locator('.editor-component')
    const top = await scroll.evaluate(el => el.scrollTop)
    await mouse.wheel(0, 170)
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(top)
    await expect(response('wheel')).toHaveAttribute('data-design', 'bloodMoon')
    const surface = await response('wheel').elementHandle()
    await mouse.wheel(0, 70)
    expect(await surface?.evaluate(el => el.isConnected)).toBe(true)
    await mouse.wheel(0, -240)
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeLessThan(top + 100)
    await expect(response('wheel')).toHaveCount(1)
    await mouse.move(-8, y)
    await expect(response('departure')).toBeVisible()
    await mouse.move(x, y)
    await expect(response('arrival')).toBeVisible()
    await mouse.click(x, y, { button: 'middle' })
    const strike = response('middle')
    await expect(strike).toHaveAttribute('data-design', 'bloodMoon')
    expect(await strike.evaluate(el => el.clientWidth)).toBeGreaterThan(area.width * 0.95)
    await mouse.move(x - 160, y, { steps: 3 })
    // The fortress rises after the sword breaks at 1.445 s.
    await page.waitForTimeout(2050)
    await expect(strike).toBeVisible()
    await expect(dwell).toHaveCount(0)
    await expect(strike).toHaveCount(0)
    await page.keyboard.press('Escape')
    await mouse.move(x + 20, y)
    await expect(dwell).toBeVisible()
    await editor.locator('.mu-paragraph').first().evaluate(el => document.getSelection()?.selectAllChildren(el))
    await expect(dwell).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await mouse.move(x - 55, y)
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await expect(editor.locator('.mu-container canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
