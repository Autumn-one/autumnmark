import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

test('Itachi keeps static covers and interactive effects separate from Markdown', async() => {
  test.setTimeout(75000)
  const theme = 'itachi'
  const options = { ...defaults(theme), level: 'full' as const, dwell: false }
  const markdown = [
    '# 月下鸦影', '## 南贺川的约定', '那年夏天，哥哥在河边教我投**手里剑**。',
    '> “下次吧，佐助。”', '- [x] 捡回树后的手里剑\n- [ ] 明天，再和哥哥来这里练习',
    '# 血月下的忍鸦和回家的路，河堤上只剩下两行长长的影子'
  ].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(markdown, {
    preferences: {
      theme, themeExperiences: [options], followSystemTheme: false, themeMotion: 'full',
      themeMotionReduce: true, autoSave: false
    }
  })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const headings = host.locator('.mu-container > h1')
    await expect(headings).toHaveCount(2)
    await expect(headings.first()).toHaveCSS('background-image', /data:image\/webp/, { timeout: 15000 })
    const covers = await headings.evaluateAll(nodes => nodes.map(node => {
      const style = getComputedStyle(node)
      return {
        portrait: style.getPropertyValue('--moon-picture') === style.getPropertyValue('--itachi-portrait'),
        overflow: node.scrollWidth - node.clientWidth
      }
    }))
    expect(covers.map(item => item.portrait)).toEqual([true, false])
    expect(covers.every(item => item.overflow < 2)).toBe(true)
    await expect(host.locator('.theme-motion-scene .am-feather').first()).toBeAttached()
    await page.evaluate(() => document.fonts.ready)
    await host.hover()
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor bounds')
    const x = Math.round(box.x + box.width * 0.33)
    const y = Math.round(box.y + box.height * 0.58)
    const mouse = page.mouse
    const response = (name: string) => page.locator('canvas.theme-response[data-response="' + name + '"]')
    async function painted(name: string) {
      const layer = response(name).last()
      await expect(layer).toHaveCSS('pointer-events', 'none', { timeout: 2200 })
      await expect.poll(() => layer.evaluate((canvas: HTMLCanvasElement) => {
        const pen = canvas.getContext('2d')
        if (!pen) return false
        const pixels = pen.getImageData(0, 0, canvas.width, canvas.height).data
        return pixels.some((value, index) => index % 4 === 3 && value > 15)
      }, undefined, { timeout: 800 }), { intervals: [35, 65, 110], timeout: 1800 }).toBe(true)
    }
    const edge = (event: 'pointerenter' | 'pointerleave') => host.dispatchEvent(event, {
      pointerType: 'mouse', clientX: x, clientY: box.y, bubbles: false, buttons: 0
    })
    await edge('pointerleave')
    await painted('departure')
    await edge('pointerenter')
    await painted('arrival')
    await mouse.move(x, y, { steps: 12 })
    await painted('hover')
    await mouse.click(x, y)
    await painted('click')
    await mouse.move(x + 56, y)
    await mouse.down()
    await painted('charge')
    await mouse.up()
    await painted('release')
    await expect(response('click')).toHaveCount(0)
    await mouse.click(x, y, { button: 'middle' })
    await painted('middle')
    await page.keyboard.press('Escape')
    await mouse.click(x, y, { button: 'right' })
    await painted('context')
    await page.keyboard.press('Escape')
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * Math.PI * 2
      await mouse.move(x + 80 * Math.cos(a), y + 80 * Math.sin(a))
    }
    await painted('circle')
    await expect(response('circle')).toHaveAttribute('data-design', 'crowMoon')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await expect(host.locator('.theme-motion-scene')).toHaveCount(0)
    await expect(headings.first()).toHaveCSS('background-image', /data:image\/webp/)
    expect(readFileSync(filePath, 'utf8')).toBe(markdown)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
