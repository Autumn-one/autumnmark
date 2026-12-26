import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

test('Hinata lifts three petals, blooms on five clicks and guards the middle click without blue palms', async() => {
  const options = defaults('hinata')
  const original = 'The wind lifts three petals.'
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      theme: options.id, followSystemTheme: false, autoSave: false, themeMotion: 'off',
      themeMotionReduce: true, themeExperiences: [options]
    }
  })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const paragraph = page.locator('.editor-wrapper .mu-paragraph').first()
    const box = await paragraph.boundingBox()
    if (!box) throw new Error('Missing text')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const burst = page.locator('canvas[data-design="lionGuard"]:is([data-response="combo"],[data-response="middle"])')
    // Sample each gesture near its peak, including the part of the fifth tap that used to draw release.
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1500)
    const inspect = async(kind: 'combo' | 'middle', peak: number) => {
      await page.clock.fastForward(peak)
      await expect(burst).toHaveAttribute('data-response', kind)
      await expect(burst).toHaveCSS('pointer-events', 'none')
      const pixels = await burst.evaluate((canvas: HTMLCanvasElement, point) => {
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Missing canvas context')
        const { left, top, width, height } = canvas.getBoundingClientRect()
        const cx = (point.x - left) * canvas.width / width
        const cy = (point.y - top) * canvas.height / height
        const center = ctx.getImageData(cx - 3, cy - 3, 6, 6).data.some(value => value !== 0)
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        let amber = 0
        let blue = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 80) continue
          if (data[i] > data[i + 2] + 55) amber++
          if (data[i + 2] > data[i] + 85) blue++
        }
        return { center, amber, blue }
      }, { x, y })
      expect(pixels.center).toBe(false)
      expect(pixels.blue).toBe(0)
      expect(pixels.amber).toBeGreaterThan(80)
      return pixels.amber
    }
    await page.mouse.click(x, y, { clickCount: 3 })
    const petals = await inspect('combo', 260)
    await page.mouse.click(x, y, { clickCount: 2 })
    const flower = await inspect('combo', 420)
    expect(flower).toBeGreaterThan(petals * 2)
    await page.clock.fastForward(520)
    await expect(burst).toHaveCount(0)
    await page.mouse.click(x, y, { button: 'middle' })
    await inspect('middle', 570)
    await page.clock.fastForward(700)
    await expect(burst).toHaveCount(0)
    await expect(paragraph).toHaveText(original)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})

test('Hinata guards clicks and pinned covers without intercepting selection or typing', async() => {
  test.setTimeout(60000)
  const original = '# Facing the Sun\n\nStanding in the dust.'
  const options = defaults('hinata')
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      theme: options.id, followSystemTheme: false, autoSave: false, themeMotion: 'off',
      themeMotionReduce: true, themeMotionPauseTyping: true, themeExperiences: [options]
    }
  })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const title = host.locator('h1').first()
    const text = host.locator('.mu-paragraph').first()
    const guard = page.locator('canvas[data-response="twin-lions"]')
    const effects = page.locator('canvas.theme-response')
    const update = (changes: Partial<typeof options>) => page.evaluate(value =>
      window.electron.ipcRenderer.invoke('mt::preferences::update', { themeExperiences: [value] }),
    { ...options, ...changes })
    const { x, y } = await text.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el.querySelector('.mu-plain-text') ?? el)
      const box = range.getBoundingClientRect()
      return { x: box.left + 12, y: box.top + box.height / 2 }
    })
    await page.mouse.click(x, y)
    await expect(guard).toBeVisible()
    await expect(guard).toHaveCSS('pointer-events', 'none')
    await expect(host.locator('canvas.theme-response')).toHaveCount(0)
    const small = await guard.evaluate(canvas => canvas.clientWidth)
    await page.mouse.dblclick(x, y)
    await expect(guard).toHaveCount(0)
    await expect(page.locator('canvas[data-response="double"]')).toBeVisible()
    expect(await page.evaluate(() => document.getSelection()?.toString().trim())).toBe('Standing')
    await page.keyboard.press('ArrowRight')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 96, y, { steps: 6 })
    await page.mouse.up()
    expect(await page.evaluate(() => document.getSelection()?.isCollapsed)).toBe(false)
    await expect(effects).toHaveCount(1)
    await expect(effects).toHaveAttribute('data-response', 'selection')
    await page.keyboard.press('ArrowRight')

    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await menu.locator('[data-cover="4"]').click()
    await menu.locator('.done').click()
    await expect.poll(() => title.evaluate(el => getComputedStyle(el).getPropertyValue('--am-slot').trim())).toBe('4')
    const box = await title.boundingBox()
    if (!box) throw new Error('Missing cover')
    const clickCover = () => title.click({ position: { x: box.width * 0.8, y: box.height * 0.5 } })
    await update({ level: 'full', click: false })
    await page.mouse.click(x, y)
    await expect(effects).toHaveCount(0)
    await clickCover()
    await expect(guard).toBeVisible()
    const large = await guard.evaluate(canvas => canvas.clientWidth)
    expect(large).toBeGreaterThan(small)
    const pixels = () => guard.evaluate((canvas: HTMLCanvasElement) => {
      const pen = canvas.getContext('2d')
      if (!pen) throw new Error('Missing interaction canvas')
      const data = pen.getImageData(0, 0, canvas.width, canvas.height).data
      let painted = 0
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 64) painted++
      }
      return painted
    })
    await expect.poll(pixels).toBeGreaterThan(500)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(effects).toHaveCount(0)
    await clickCover()
    await expect(effects).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await update({ scene: false })
    await clickCover()
    await expect(effects).toHaveCount(0)
    await page.mouse.click(x, y)
    await expect(guard).toBeVisible()
    await expect(guard).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    await expect(text).toHaveText('Standing in the dust.')
    await page.mouse.click(x, y)
    await expect(guard).toBeVisible()
    await page.keyboard.type('A')
    await expect(effects).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(text).toHaveText('Standing in the dust.')
    await update({ level: 'off' })
    await clickCover()
    await expect(effects).toHaveCount(0)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'pine-ink' }))
    await expect(title).not.toHaveCSS('background-image', /data:image\/webp/)
    await text.click()
    await expect(page.locator('canvas[data-response="click"]')).toBeVisible()
    await expect(guard).toHaveCount(0)
  } finally {
    await app.close()
  }
})
