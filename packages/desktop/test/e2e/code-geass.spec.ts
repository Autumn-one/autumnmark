import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'code-geass'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

async function painted(page: Page, kind: string) {
  // Check both the pixels and hit testing in one frame, before the short-lived trail disappears.
  await page.waitForFunction(name => {
    const el = document.querySelectorAll<HTMLCanvasElement>(`canvas[data-response="${name}"]`)
    const canvas = el.item(el.length - 1)
    if (!canvas || getComputedStyle(canvas).pointerEvents !== 'none') return false
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height)
    return pixels?.data.some((value, i) => i % 4 === 3 && value > 0)
  }, kind, { timeout: 5500 })
}

test('Code Geass preserves the four chapter drawings, native selection and reduced motion', async() => {
  const original = ['# 反叛的鲁路修', '魔神诞生之日\n---', 'Black knights move first.', '> 王若不先行，部下又怎会跟上？',
    '## 黑色骑士团', '## 孤独的王座', '零之镇魂曲\n---', '## 下一局'].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host.locator('.am-code-geass[data-slot="1"]')).toBeVisible()
    const chapters = host.locator('.mu-container > h2')
    const drawings = () => chapters.evaluateAll(rows => {
      const images = rows.map(el => getComputedStyle(el, '::after').backgroundImage)
      return images.map(src => src.includes('data:image/webp') ? images.indexOf(src) : -1)
    })
    await expect.poll(drawings).toEqual([0, 1, 2, 3, 0])
    const cover = host.locator('.mu-container > h1')
    const rect = await cover.boundingBox()
    if (!rect) throw new Error('Missing cover')
    await cover.click({ position: { x: rect.width * 0.78, y: rect.height / 2 } })
    await painted(page, 'scene')
    const paragraph = host.locator('.mu-container > .mu-paragraph').first()
    await paragraph.dblclick({ position: { x: 14, y: 14 } })
    await painted(page, 'double')
    await painted(page, 'selection')
    expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe('Black')
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await painted(page, 'type')
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# The next move')
    await painted(page, 'leave')
    await painted(page, 'open')
    await expect(cover).toContainText('The next move')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.theme-response, .am-code-geass')).toHaveCount(0)
    await expect(cover).toHaveCSS('--am-slot', '1')
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})

test('Code Geass draws the iris, shield, charged command, chess and circle gestures in the editor', async() => {
  test.setTimeout(60000)
  const original = 'Checkmate.'
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const mouse = page.mouse
    for (const kind of ['departure', 'arrival']) {
      await host.dispatchEvent(kind === 'arrival' ? 'pointerenter' : 'pointerleave', {
        pointerType: 'mouse', clientX: x, clientY: box.y, bubbles: false, buttons: 0
      })
      await painted(page, kind)
    }
    await mouse.move(x, y)
    await mouse.move(x + 75, y, { steps: 8 })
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
    await mouse.move(x - 100, y)
    await mouse.move(x + 100, y)
    await painted(page, 'flick')
    await mouse.wheel(0, 80)
    await painted(page, 'wheel')
    for (const drag of [false, true]) {
      await mouse.move(x + 72, y)
      if (drag) await mouse.down()
      for (let i = 1; i <= 32; i++) {
        const a = (drag ? -1 : 1) * Math.PI * i / 16
        await mouse.move(x + Math.cos(a) * 72, y + Math.sin(a) * 72)
        if (drag && i === 5) await painted(page, 'stroke')
      }
      if (drag) await mouse.up()
      await painted(page, 'circle')
    }
    await mouse.click(x, y, { clickCount: 3 })
    await painted(page, 'combo')
    await mouse.move(x + 16, y)
    await painted(page, 'dwell')
    await mouse.click(x, y, { button: 'right' })
    await painted(page, 'context')
    await page.keyboard.press('Escape')
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})
