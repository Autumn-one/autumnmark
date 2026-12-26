import { readFileSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { expectNoRendererErrors, launchWithMarkdown } from './helpers'

function litPixels(layer: Locator) {
  return layer.evaluate((canvas: HTMLCanvasElement) => {
    const c = canvas.getContext('2d')
    if (!c) return 0
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height).data
    let lit = 0
    for (let i = 0; i < pixels.length; i += 16) {
      if (pixels[i + 3] > 80 && Math.max(pixels[i], pixels[i + 1]) > 140) lit++
    }
    return lit
  }, undefined, { timeout: 1200 })
}

test('seven gods replays the three battles and keeps gestures outside the Markdown', async() => {
  test.setTimeout(60000)
  const theme = 'seven-gods'
  const source = '# 独战七神\n\n' + '城门外，天火落下。\n\n'.repeat(48)
  const { app, page, filePath } = await launchWithMarkdown(source, {
    suppressErrorDialog: true,
    preferences: {
      language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
      themeMotion: 'full', themeMotionReduce: true, themeMotionPauseBackground: false,
      themeExperiences: [{ ...defaults(theme), level: 'full', pause: false, sound: true, music: 0, ambient: 0 }]
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await page.locator('.covers-trigger').click()
    await page.locator('.covers-menu:popover-open .effects-trigger').click()
    const dialog = page.locator('dialog.seven-gods-gallery')
    const buttons = dialog.locator('.effects button')
    await expect(buttons).toHaveText([/七火临城/, /西陵绝阵/, /碎骨一击/])
    await dialog.locator('.play-all').click()
    await expect(dialog.locator('.play-all')).toHaveAttribute('aria-pressed', 'true')
    for (const [i, position] of ['0.38', '0.37', '0.485'].entries()) {
      await buttons.nth(i).click()
      await dialog.locator('input').fill(position)
      await expect.poll(() => litPixels(dialog.locator('canvas'))).toBeGreaterThan(2500)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()

    const bounds = await host.boundingBox()
    if (!bounds) throw new Error('Missing editor')
    const x = bounds.x + bounds.width / 2
    const y = bounds.y + bounds.height / 2
    const layer = (kind: string) => page.locator('canvas[data-design="dragonSeal"][data-response="' + kind + '"]')
    const painted = async(kind: string) => {
      await expect(layer(kind)).toHaveCSS('pointer-events', 'none')
      await expect.poll(() => litPixels(layer(kind)), { intervals: [40, 75], timeout: 2300 }).toBeGreaterThan(350)
    }

    await page.evaluate(() => {
      const tracks = new Set<string>()
      const original = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function() {
        if (!this.loop) tracks.add(this.src)
        return original.call(this)
      }
      Object.assign(window, { battleTracks: tracks })
    })
    await page.mouse.move(x, y)
    const title = host.locator('.mu-container > h1')
    const top = () => title.evaluate(el => el.getBoundingClientRect().top)
    const before = await top()
    await page.mouse.wheel(0, 150)
    await painted('wheel')
    await expect.poll(top).toBeLessThan(before)
    await page.mouse.wheel(0, -150)
    await painted('wheel')
    await expect.poll(top).toBeCloseTo(before, 0)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 32; i++) {
        const a = i * Math.PI / 16
        el.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'mouse', isPrimary: true,
          clientX: x + 93 * Math.cos(a), clientY: y - 93 * Math.sin(a)
        }))
      }
    }, { x, y })
    await painted('circle')
    await page.mouse.click(x, y, { button: 'middle' })
    await painted('middle')
    await expect.poll(() => page.evaluate(() =>
      (window as unknown as { battleTracks: Set<string> }).battleTracks.size)).toBe(3)
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas[data-design="dragonSeal"]')).toHaveCount(0)
    await page.mouse.wheel(0, 120)
    await expect(layer('wheel')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
