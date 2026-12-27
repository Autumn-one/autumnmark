import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'six-paths'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseBackground: false, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

async function painted(page: Page, kind: string, elapsed = 0) {
  const layer = page.locator('canvas[data-response="' + kind + '"]').last()
  if (elapsed) await page.clock.fastForward(elapsed)
  await expect(layer).toHaveCSS('pointer-events', 'none', { timeout: 3400 })
  await expect.poll(() => layer.evaluate((c: HTMLCanvasElement) => {
    const pixels = c.getContext('2d')?.getImageData(0, 0, c.width, c.height)
    return pixels?.data.some((value, i) => i % 4 === 3 && value > 8)
  }, undefined, { timeout: 1000 }), { message: kind, intervals: [32, 50], timeout: 1600 }).toBe(true)
}

test('Six Paths keeps both chapter covers editable and replays all fifteen techniques', async() => {
  test.setTimeout(100000)
  const source = '# 佩恩六道\n\n雨从高塔的管道间落下。\n\n> 六双眼睛，看见同一场雨。\n\n## 视野共享\n\n黑棒传递查克拉，轮回眼将六处视野连在一起。\n\n# 六道档案'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const titles = host.locator('.mu-container > h1')
    await expect(titles).toHaveCount(2)
    await expect(host.locator('.am-bell-rain').first()).toBeAttached()
    await host.locator('.mu-container > p').first().click()
    await expect.poll(() => titles.evaluateAll(els => els.map(el => {
      const style = getComputedStyle(el, '::before')
      return [Number(style.getPropertyValue('--am-slot')), style.backgroundImage.includes('data:image/webp')]
    }))).toEqual([[1, true], [2, true]])
    await titles.first().click({ delay: 170 })
    await painted(page, 'scene')
    await expect(titles.first().locator('.mu-content')).toContainText('佩恩六道')
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await expect(menu.locator('[data-cover]')).toHaveCount(2)
    await menu.locator('.effects-trigger').click()
    const gallery = page.locator('dialog.six-paths-gallery')
    const effects = gallery.locator('.effects button')
    await expect(effects).toHaveCount(15)
    await expect(effects.nth(2)).toContainText('地爆天星')
    await expect(effects.nth(4)).toContainText('通灵之术')
    for (const effect of await effects.all()) {
      await effect.click()
      await gallery.locator('input').evaluate((el: HTMLInputElement) => {
        el.value = '0.48'
        el.dispatchEvent(new Event('input'))
      })
      const visible = await gallery.locator('canvas').evaluate((el: HTMLCanvasElement) =>
        el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data.some(value => value !== 0))
      expect(visible, await effect.textContent() ?? '').toBe(true)
    }
    await gallery.locator('.play-all').click()
    await expect(effects.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(gallery).toBeHidden()
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})

test('Six Paths routes mouse gestures and document transitions without modifying Markdown', async() => {
  test.setTimeout(100000)
  const source = 'Six eyes on the rain.'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    // Drive activity and pointer events explicitly so native autoscroll and focus changes cannot cancel a timed cast.
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0]
      win.setIgnoreMouseEvents(true)
      win.webContents.setBackgroundThrottling(false)
      win.blur()
    })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    const bounds = await host.boundingBox()
    if (!bounds) throw new Error('Missing editor')
    const x = Math.round(bounds.x + bounds.width / 2)
    const y = Math.round(bounds.y + bounds.height / 2)
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
    await page.clock.fastForward(3000)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    const pointer = (type: string, button = 0) => host.dispatchEvent(type, {
      clientX: x, clientY: y, pointerType: 'mouse', isPrimary: true, pointerId: 1,
      button, buttons: type === 'pointerdown' ? (button === 1 ? 4 : 1) : 0
    })
    for (const [event, kind] of [['pointerleave', 'departure'], ['pointerenter', 'arrival']]) {
      await host.dispatchEvent(event, { pointerType: 'mouse', clientX: x, clientY: bounds.y, bubbles: false })
      await painted(page, kind, 770)
    }
    await pointer('pointermove')
    await page.clock.fastForward(30)
    await painted(page, 'hover', 155)
    await page.clock.fastForward(1700)
    await page.clock.fastForward(750)
    await painted(page, 'dwell', 1200)
    await host.evaluate((el, { x, y }) => {
      for (const dx of [-100, -50, 0, 50, 100]) {
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse', clientX: x + dx, clientY: y
        }))
      }
    }, { x, y })
    await page.clock.fastForward(75)
    await painted(page, 'flick', 365)
    await pointer('pointerdown')
    await host.dispatchEvent('pointermove', {
      clientX: x + 100, clientY: y + 25, pointerType: 'mouse', pointerId: 1, isPrimary: true, buttons: 1
    })
    await painted(page, 'stroke', 300)
    await pointer('pointerup')
    await pointer('pointerdown')
    await pointer('pointerup')
    await host.dispatchEvent('click', { clientX: x, clientY: y, detail: 1 })
    await painted(page, 'click', 325)
    await pointer('pointerdown')
    await page.clock.fastForward(435)
    await painted(page, 'charge', 670)
    await pointer('pointerup')
    await painted(page, 'release', 1570)
    await pointer('pointerdown', 1)
    await pointer('pointerup', 1)
    await painted(page, 'middle', 810)
    await host.dispatchEvent('wheel', { clientX: x, clientY: y, deltaY: 150 })
    await painted(page, 'wheel', 840)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 36; i++) {
        const a = Math.PI * i / 18
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse',
          clientX: x + 90 * Math.cos(a), clientY: y + 78 * Math.sin(a)
        }))
      }
    }, { x, y })
    await painted(page, 'circle', 1120)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i < 3; i++) {
        for (const event of ['pointerdown', 'pointerup']) {
          el.dispatchEvent(new PointerEvent(event, {
            clientX: x, clientY: y, pointerType: 'mouse', isPrimary: true, pointerId: 1, button: 0,
            buttons: event === 'pointerdown' ? 1 : 0
          }))
        }
      }
    }, { x, y })
    await painted(page, 'combo', 1220)
    await host.locator('.mu-container > p').first().evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    })
    await pointer('pointerup')
    await painted(page, 'memory', 600)
    await host.locator('.mu-container > p').first().evaluate(el => {
      const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()
      if (!text) throw new Error('Missing text for caret placement')
      window.getSelection()?.collapse(text, 1)
    })
    await host.dispatchEvent('input', { inputType: 'insertText', data: '雨' })
    await page.clock.fastForward(32)
    await painted(page, 'type', 260)
    await host.evaluate((el, { x, y }) => {
      el.dispatchEvent(new MouseEvent('contextmenu', { clientX: x, clientY: y, button: 2, bubbles: true }))
    }, { x, y })
    await painted(page, 'context', 650)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: false })
    await expect(page.locator('.theme-response')).toHaveCount(0)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 六道档案')
    await expect(host.locator('.mu-container h1')).toContainText('六道档案')
    await page.clock.fastForward(75)
    await painted(page, 'leave', 900)
    await page.clock.fastForward(1340)
    await painted(page, 'open', 1050)
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.resume()
    await pointer('pointerdown')
    await pointer('pointerup')
    await host.dispatchEvent('click', { clientX: x, clientY: y, detail: 1 })
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})
