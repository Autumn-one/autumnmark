import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'eight-gates'
const original = '# 八门遁甲\n\n> 守护重要的人。\n\n## 夕象\n\n从壹足到伍足。\n\n### 夜凯\n\n红色蒸汽。\n'

test('Eight Gates paints the selected gesture inside its pane without modifying the document', async() => {
  test.setTimeout(90000)
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      theme, followSystemTheme: false, themeMotion: 'full', themeMotionReduce: true, autoSave: false,
      themeExperiences: [{ ...defaults(theme), level: 'full' }]
    }
  })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const editor = host.locator('.mu-container')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await expect(editor.locator('h1')).toHaveCSS('background-image', /data:image\/webp/)
    await expect(host.locator('.am-title-fx .am-ember').first()).toBeAttached()
    await page.evaluate(async() => { await document.fonts.ready })
    const before = await editor.innerText()
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor pane')
    const x = Math.floor(box.x + box.width * 0.52)
    const y = Math.floor(box.y + box.height * 0.68)
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
    // Let the initial tab finish restoring its scroll offset before measuring a hold.
    await page.clock.fastForward(3500)
    await page.bringToFront()
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    const painted = async(kind: string, ms: number) => {
      const canvas = page.locator(`canvas[data-response="${kind}"]:is([data-design="eightGates"], [data-arc="eightGates"])`).last()
      await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
      await page.clock.fastForward(ms)
      const hasInk = await canvas.evaluate((el: HTMLCanvasElement) => {
        const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data
        return pixels?.some((channel, i) => i % 4 === 3 && channel > 50)
      })
      expect(hasInk, kind).toBe(true)
    }

    // Dispatch on the pane so native wheel-button autoscroll cannot swallow the next gesture.
    const pointer = async(type: string, button = 0) => {
      await host.dispatchEvent(type, {
        clientX: x, clientY: y, button, pointerId: 1, isPrimary: true, pointerType: 'mouse',
        buttons: type === 'pointerdown' ? (button === 1 ? 4 : 1) : 0
      })
    }
    await pointer('pointerenter')
    await painted('arrival', 800)
    await pointer('pointerdown')
    await page.clock.fastForward(430)
    await painted('charge', 620)
    await pointer('pointerup')
    await painted('release', 480)
    await page.clock.fastForward(1450)
    await pointer('pointerdown', 1)
    await pointer('pointerup', 1)
    await painted('middle', 790)
    await page.clock.fastForward(1200)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 28; i++) {
        const a = Math.PI * i / 14
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse',
          clientX: x + 65 * Math.cos(a), clientY: y + 65 * Math.sin(a)
        }))
      }
    }, { x, y })
    await painted('circle', 1230)
    await pointer('pointerleave')
    await painted('departure', 620)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await expect(editor.locator('canvas.theme-response')).toHaveCount(0)
    expect(await editor.innerText()).toBe(before)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
