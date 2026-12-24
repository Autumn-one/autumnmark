import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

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
