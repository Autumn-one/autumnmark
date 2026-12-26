import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('Kimimaro sends bone spurs across the document boundary and through charged and fast gestures', async() => {
  const theme = 'kimimaro'
  const options = { ...defaults(theme), level: 'full' as const, hover: false }
  const { app, page } = await launchWithMarkdown('Willow branches in the rain.', {
    preferences: { theme, themeExperiences: [options], followSystemTheme: false, themeMotionReduce: true }
  })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await expect(host.locator('.mu-paragraph').first()).toHaveText('Willow branches in the rain.')
    await host.hover()
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor bounds')
    const x = Math.round(box.x + box.width * 0.38)
    const y = Math.round(box.y + box.height / 2)
    const mouse = page.mouse
    const response = (name: string) => page.locator(`canvas[data-design="ivoryDance"][data-response="${name}"]`)
    async function painted(name: string) {
      const layer = response(name)
      await expect(layer).toHaveCSS('pointer-events', 'none', { timeout: 2200 })
      await expect.poll(() => layer.evaluate((canvas: HTMLCanvasElement) => {
        const c = canvas.getContext('2d')
        if (!c) throw new Error('Missing bone effect canvas context')
        const pixels = c.getImageData(0, 0, canvas.width, canvas.height).data
        let light = 0
        let dark = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 80) continue
          if (pixels[i] > 190 && pixels[i + 1] > 160 && pixels[i + 2] > 115) light++
          if (pixels[i] < 100 && pixels[i + 1] < 125) dark++
        }
        return light > 15 && dark > 15
      }, undefined, { timeout: 900 }), { message: name, timeout: 1600, intervals: [40, 60, 90] }).toBe(true)
    }
    // The native title bar can intercept mouse moves just above the pane on Windows.
    const edge = (event: 'pointerenter' | 'pointerleave') => host.dispatchEvent(event, {
      pointerType: 'mouse', clientX: x, clientY: box.y, bubbles: false, buttons: 0
    })
    await edge('pointerleave')
    await painted('departure')
    await edge('pointerenter')
    await painted('arrival')
    await expect(response('departure')).toHaveCount(0)
    await mouse.move(x, y)
    await mouse.down()
    await painted('charge')
    await mouse.up()
    await painted('release')
    await mouse.click(x, y, { button: 'middle' })
    await painted('middle')
    await page.keyboard.press('Escape')
    await mouse.move(x - 92, y)
    await mouse.move(x + 92, y)
    await painted('flick')
    await expect(host.locator('canvas.theme-response')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await edge('pointerleave')
    await edge('pointerenter')
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('Kimimaro scrolls through a growing wave and replaces its trailing bones with a fern grove', async() => {
  test.setTimeout(60000)
  const theme = 'kimimaro'
  const options = { ...defaults(theme), level: 'full' as const, dwell: false }
  const original = 'Willow branches in the rain.\n\n'.repeat(50)
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      theme, themeExperiences: [options], followSystemTheme: false,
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
    await host.hover()
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor bounds')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    const response = (kind: string) => page.locator(`canvas[data-response="${kind}"]`)
    const scroll = host.locator('.editor-component')
    const mouse = page.mouse
    await mouse.move(x - 126, y - 35, { steps: 22 })
    const spine = response('spine')
    await expect(spine).toBeVisible()
    await expect(spine).toHaveCount(0)
    await mouse.move(x, y, { steps: 22 })
    const wheel = response('wheel')
    await mouse.wheel(0, 143)
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await expect(wheel).toHaveAttribute('data-design', 'ivoryDance')
    const surface = await wheel.elementHandle()
    if (!surface) throw new Error('Missing wheel surface')
    // Measure bone pixels relative to the pointer, independent of DPI and display scaling.
    const displacement = async() => surface.evaluate((el, y) => {
      const canvas = el as HTMLCanvasElement
      if (!canvas.isConnected) return 0
      const g = canvas.getContext('2d')
      if (!g) throw new Error('Missing wheel context')
      const box = canvas.getBoundingClientRect()
      const pixels = g.getImageData(0, 0, canvas.width, canvas.height).data
      let sum = 0
      let count = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 128 || pixels[i] < 185 || pixels[i + 1] < 155 || pixels[i + 2] < 115) continue
        sum += Math.floor(i / 4 / canvas.width)
        count++
      }
      return count < 70 ? 0 : box.top - y + sum / count * box.height / canvas.height
    }, y)
    await expect.poll(displacement, { intervals: [50, 75, 100] }).toBeGreaterThan(18)
    await mouse.wheel(0, -83)
    await expect.poll(displacement, { intervals: [50, 75, 100] }).toBeLessThan(-18)
    await expect(wheel).toHaveCount(1)
    expect(await surface.evaluate(el => el.isConnected)).toBe(true)
    await expect(wheel).toHaveCount(0)
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI * i / 16
      await mouse.move(x + 112 * Math.cos(a), y + 112 * Math.sin(a))
    }
    const forest = response('circle')
    await expect(forest).toHaveCSS('pointer-events', 'none')
    await expect(spine).toHaveCount(0)
    await expect.poll(() => forest.evaluate((canvas: HTMLCanvasElement) => {
      const g = canvas.getContext('2d')
      if (!g) throw new Error('Missing circle context')
      const image = g.getImageData(0, 0, canvas.width, canvas.height / 2)
      let sunset = 0
      let bone = 0
      for (let i = 0; i < image.data.length; i += 16) {
        const pixels = image.data
        if (pixels[i + 3] < 150) continue
        if (pixels[i] > 140 && pixels[i + 1] < 106 && pixels[i + 2] < 100) sunset++
        if (pixels[i] > 195 && pixels[i + 1] > 175 && pixels[i + 2] > 140) bone++
      }
      return sunset > 100 && bone > 100
    }, undefined, { timeout: 750 }), { intervals: [80, 100, 135], timeout: 2300 }).toBe(true)
    await expect(host.locator('canvas.theme-response')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('Kimimaro responds to clicks, motion and saves without changing word selection or document content', async() => {
  test.setTimeout(60000)
  const original = 'Notes\n\nWillow branches in the rain.'
  const options = { ...defaults('kimimaro'), hover: true, writing: true }
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      autoSave: false, theme: options.id, followSystemTheme: false, themeMotionReduce: true,
      themeExperiences: [options]
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const text = host.locator('.mu-container .mu-paragraph').last()
    const effects = page.locator('canvas.theme-response')
    const response = (name: string) => page.locator(`canvas[data-response="${name}"]`)
    const point = await text.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el.querySelector('.mu-plain-text') ?? el)
      const box = range.getBoundingClientRect()
      return { x: box.left + 12, y: box.top + box.height / 2 }
    })
    const { x, y } = point
    await page.mouse.move(x, y)
    await page.mouse.move(x + 180, y, { steps: 14 })
    await expect(response('spine')).toHaveCount(1)
    await expect(response('spine')).toHaveCSS('pointer-events', 'none')
    await expect(host.locator('canvas.theme-response')).toHaveCount(0)
    await page.mouse.down()
    await page.mouse.move(x, y, { steps: 6 })
    await page.mouse.up()
    await expect(effects).toHaveCount(1)
    await expect(effects).toHaveAttribute('data-response', 'selection')
    expect(await page.evaluate(() => document.getSelection()?.isCollapsed)).toBe(false)
    await page.keyboard.press('ArrowLeft')

    await page.mouse.click(x, y)
    await expect(response('spikes')).toHaveCount(1)
    await page.mouse.dblclick(x, y)
    await expect(response('forest')).toHaveCount(1)
    await expect(response('spikes')).toHaveCount(0)
    expect(await page.evaluate(() => document.getSelection()?.toString().trim())).toBe('Willow')
    await expect(text).toHaveText('Willow branches in the rain.')
    expect(readFileSync(filePath, 'utf8')).toBe(original)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(effects).toHaveCount(0)
    await page.mouse.dblclick(x, y)
    await expect(effects).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    await page.keyboard.press('End')
    await page.keyboard.type(' More')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect(response('seal')).toHaveCount(1)
    await expect.poll(() => readFileSync(filePath, 'utf8').trim()).toBe(original + ' More')
    await expect(effects).toHaveCount(0)

    await page.evaluate(value => window.electron.ipcRenderer.invoke('mt::preferences::update', {
      themeExperiences: [{ ...value, level: 'full' }], themeMotionPauseTyping: false
    }), options)
    await page.mouse.move(x + 80, y, { steps: 12 })
    await expect(response('spine')).toHaveCount(1)
    await page.evaluate(value => window.electron.ipcRenderer.invoke('mt::preferences::update', {
      themeExperiences: [{ ...value, click: false, hover: false, writing: false, selection: false }]
    }), options)
    await expect(effects).toHaveCount(0)
    await page.mouse.move(x + 120, y, { steps: 8 })
    await page.mouse.dblclick(x, y)
    await expect(effects).toHaveCount(0)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'valley-rift' }))
    await expect(host).toHaveAttribute('data-motion-theme', 'valley-rift')
    await page.keyboard.press('ArrowRight')
    await page.mouse.click(x + 145, y)
    await expect(response('click')).toHaveCount(1)
    await expect(response('spikes')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
