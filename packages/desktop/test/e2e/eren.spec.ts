import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const preferences = {
  theme: 'eren', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: true,
  themeMotionPauseTyping: false, autoSave: false,
  themeExperiences: [{ ...defaults('eren'), level: 'full' as const }]
}

async function painted(page: Page, kind: string) {
  const canvas = page.locator(`canvas:is([data-arc="paths"],[data-design="paths"])[data-response="${kind}"]`).last()
  await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2200 })
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height)
    return pixels?.data.some((v, i) => i % 4 === 3 && v > 0)
  }, undefined, { timeout: 1000 }), { message: kind, intervals: [35, 60, 100] }).toBe(true)
}

test('Eren paints five chapter scenes and document changes without modifying Markdown', async() => {
  test.setTimeout(60000)
  const markdown = ['# 向前', '## 地下室的钥匙', '钥匙挂在胸口。', '> 树下的记忆', '## 墙外的世界', '风从海上吹来。'].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const title = host.locator('.mu-container > h1')
    await expect(host).toHaveAttribute('data-motion-theme', 'eren')
    await expect(title).toHaveCSS('color', 'rgb(255, 243, 220)')
    const series = await title.locator('.mu-content').evaluate(el => getComputedStyle(el, '::before').color)
    expect(series).toBe('rgb(244, 203, 149)')
    await expect(host.locator('.mu-block-quote')).toHaveCSS('background-image', /data:image\/webp/)
    for (let slot = 1; slot <= 5; slot++) {
      if (slot > 1) {
        await page.locator('.covers-trigger').click()
        const menu = page.locator('.covers-menu:popover-open')
        await menu.locator('select').selectOption({ index: 1 })
        await menu.locator(`[data-cover="${slot}"]`).click()
        await menu.locator('.done').click()
      }
      await expect(title).toHaveCSS('--am-slot', String(slot))
      await expect(host.locator(`canvas.am-eren[data-slot="${slot}"]`)).toBeVisible()
      const box = await title.boundingBox()
      if (!box) throw new Error('Missing chapter artwork')
      await title.click({ position: { x: box.width * 0.74, y: box.height * 0.52 } })
      await painted(page, 'scene')
      await expect(page.locator('[data-arc="paths"][data-response="scene"]').last()).toHaveAttribute('data-slot', String(slot))
    }
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# The shore')
    await painted(page, 'leave')
    await painted(page, 'open')
    await expect(title).toContainText('The shore')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.am-eren, canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(markdown)
  } finally {
    await app.close()
  }
})

test('Eren keeps pointer effects outside the editor and honours reduced motion', async() => {
  const { app, page } = await launchWithMarkdown('The sea beyond the wall.\n\n- [ ] Map the coast', { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', 'eren')
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor pane')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height * 0.65)
    const edge = (event: 'pointerenter' | 'pointerleave') => host.dispatchEvent(event, {
      pointerType: 'mouse', clientX: x, clientY: box.y, bubbles: false, buttons: 0
    })
    await edge('pointerleave')
    await painted(page, 'departure')
    await edge('pointerenter')
    await painted(page, 'arrival')
    const mouse = page.mouse
    await mouse.move(x, y)
    await mouse.move(x + 70, y, { steps: 7 })
    await painted(page, 'hover')
    await mouse.click(x, y)
    await painted(page, 'click')
    await mouse.down()
    await painted(page, 'charge')
    await mouse.up()
    await painted(page, 'release')
    await mouse.click(x, y, { button: 'middle' })
    await painted(page, 'middle')
    await page.keyboard.press('Escape')
    for (let i = 0; i <= 24; i++) {
      const a = i * Math.PI / 12
      await mouse.move(x + 76 * Math.cos(a), y + 76 * Math.sin(a))
    }
    await painted(page, 'circle')
    await expect(page.locator('canvas[data-response="dwell"]')).toBeVisible({ timeout: 4200 })
    await painted(page, 'dwell')
    await mouse.move(x, y)
    await mouse.wheel(0, 100)
    await painted(page, 'wheel')
    await mouse.down()
    await mouse.move(x + 100, y - 23, { steps: 7 })
    await painted(page, 'stroke')
    await mouse.up()
    await mouse.dblclick(x, y)
    await painted(page, 'double')
    await mouse.click(x + 50, y, { clickCount: 3 })
    await painted(page, 'combo')
    await mouse.click(x, y, { button: 'right' })
    await painted(page, 'context')
    await page.keyboard.press('Escape')
    await host.locator('.mu-paragraph').first().click()
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+End')
    await painted(page, 'selection')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await painted(page, 'type')
    await host.locator('.mu-task-list-checkbox').click({ delay: 180 })
    await painted(page, 'reward')
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await edge('pointerleave')
    await mouse.click(x, y)
    await expect(page.locator('.theme-response')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
