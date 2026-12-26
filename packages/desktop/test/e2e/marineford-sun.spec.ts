import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

test('顶上余烬 fills the traced circle with fire and lets the impact finish before dwell', async() => {
  const theme = 'marineford-embers'
  const { app, page } = await launchWithMarkdown('# Ashes\n\n' + 'A quiet shore.\n\n'.repeat(25), {
    preferences: {
      theme,
      themeExperiences: [{ ...defaults(theme), level: 'full' }],
      themeMotion: 'full',
      themeMotionReduce: true,
      followSystemTheme: false
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const pane = page.locator('.editor-wrapper')
    await expect(pane).toHaveAttribute('data-motion-theme', theme)
    const editor = pane.locator('.mu-container')
    const before = await editor.innerText()
    const box = await pane.boundingBox()
    if (!box) throw new Error('Missing document pane')
    const loop = async(spin: number) => {
      for (let i = 0; i <= 24; i++) {
        const a = spin * i * Math.PI / 12
        await page.mouse.move(box.x + box.width / 2 + 78 * Math.cos(a), box.y + box.height / 2 + 78 * Math.sin(a))
      }
    }
    await loop(1)
    const circle = page.locator('canvas[data-response="circle"][data-design="fireOath"]')
    await expect(circle).toHaveCSS('pointer-events', 'none')
    const result = await circle.evaluate(async(canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Missing fire layer')
      const start = performance.now()
      let hot = false
      let impact = false
      while (canvas.isConnected && performance.now() - start < 4000) {
        await new Promise(requestAnimationFrame)
        const { width, height } = canvas
        const [r, g, , alpha] = ctx.getImageData(width / 2, height * 0.44, 1, 1).data
        if (r > 235 && g > 130 && alpha > 200) hot = true
        // The idle timer starts with the final pointer sample, 2.4 s before it can replace a gesture.
        if (performance.now() - start > 2450 && canvas.isConnected && r > 200) impact = true
      }
      return { hot, impact, finished: !canvas.isConnected }
    })
    expect(result).toMatchObject({ hot: true, impact: true, finished: true })
    await loop(-1)
    await expect(circle).toBeVisible()
    expect(await circle.evaluate(el => el.clientWidth)).toBeGreaterThanOrEqual(Math.floor(box.width) - 1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(circle).toHaveCount(0)
    expect(await editor.innerText()).toEqual(before)
  } finally {
    await app.close()
  }
})
