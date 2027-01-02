import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { defaults, gestureKeys } from '../../src/shared/themeExperience'
import { clickMenuById, isolateGestureInput, launchWithMarkdown } from './helpers'

const options = { ...defaults('pine-ink'), hover: false }
const preferences = {
  theme: options.id, themeExperiences: [options], followSystemTheme: false, language: 'zh-CN',
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: true, autoSave: false
}
const original = '# The grove\n\nWillow branches in the rain.\n\n' + 'A path through the woods.\n\n'.repeat(30)

async function painted(page: Page, kind: string) {
  const canvas = page.locator('canvas[data-response="' + kind + '"]')
  await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2200 })
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    const pen = el.getContext('2d')
    const data = pen?.getImageData(0, 0, el.width, el.height).data
    return data?.some((value, i) => i % 4 === 3 && value > 50)
  }), { message: kind, timeout: 1500 }).toBe(true)
  return canvas
}

test('dwell keeps animating on the same canvas until text is selected', async() => {
  const theme = 'violet-diary'
  const { app, page } = await launchWithMarkdown(original, {
    preferences: { ...preferences, theme, themeExperiences: [{ ...options, id: theme }] }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const paragraph = page.locator('.editor-wrapper .mu-paragraph').first()
    await paragraph.hover({ position: { x: 60, y: 8 } })
    await expect(page.locator('[data-response="dwell"]')).toBeVisible({ timeout: 4000 })
    const dwell = await painted(page, 'dwell')
    const moving = await dwell.evaluate(async(canvas: HTMLCanvasElement) => {
      // The quill has no motion of its own once the 2.32 s entrance finishes.
      await new Promise(resolve => setTimeout(resolve, 2600))
      const settled = canvas.toDataURL()
      await new Promise(resolve => setTimeout(resolve, 200))
      return canvas.isConnected && canvas.toDataURL() !== settled
    })
    expect(moving).toBe(true)
    await paragraph.evaluate(el => document.getSelection()?.selectAllChildren(el))
    await expect(dwell).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('hover follows the latest pointer on one surface without replacing a click', async() => {
  const { app, page } = await launchWithMarkdown(original, {
    preferences: { ...preferences, themeExperiences: [{ ...options, hover: true, level: 'full' }] }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const paragraph = page.locator('.editor-wrapper .mu-container p').first()
    await paragraph.click()
    const result = await paragraph.evaluate(async el => {
      const box = el.getBoundingClientRect()
      const move = (offset: number) => el.dispatchEvent(new PointerEvent('pointermove', {
        pointerType: 'mouse', isPrimary: true, clientX: box.left + offset, clientY: box.top + 8
      }))
      const hover = () => document.querySelector('canvas[data-response="hover"]')
      const click = document.querySelector('canvas[data-response="click"]')
      move(18)
      await new Promise(requestAnimationFrame)
      const first = hover()
      for (let i = 0; i < 12; i++) {
        move(20 + i * 12)
        move(24 + i * 12)
        await new Promise(requestAnimationFrame)
      }
      const canvas = hover()
      if (!canvas) throw new Error('Missing hover trail')
      const bounds = canvas.getBoundingClientRect()
      return {
        same: first === canvas,
        count: document.querySelectorAll('canvas[data-response="hover"]').length,
        offset: bounds.left + bounds.width / 2 - box.left,
        click: click?.isConnected
      }
    })
    expect(result).toMatchObject({ same: true, count: 1, click: true })
    expect(result.offset).toBeCloseTo(156, 0)
    const trail = page.locator('canvas[data-response="hover"]')
    await expect(trail).toHaveCount(0)
    await paragraph.hover({ position: { x: 45, y: 8 } })
    await expect(trail).toHaveCount(1)
    await page.mouse.down()
    await expect(trail).toHaveCount(0)
    await page.mouse.up()
    const landing = await paragraph.evaluate(async el => {
      const box = el.getBoundingClientRect()
      const sweep = () => {
        for (const dx of [35, 210]) {
          el.dispatchEvent(new PointerEvent('pointermove', {
            pointerType: 'mouse', isPrimary: true, clientX: box.left + dx, clientY: box.top + 8
          }))
        }
      }
      const flick = () => document.querySelector('canvas[data-response="flick"]')
      sweep()
      await new Promise(resolve => setTimeout(resolve, 130))
      const both = !!flick() && !!document.querySelector('canvas[data-response="hover"]')
      sweep()
      el.dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'mouse' }))
      await new Promise(resolve => setTimeout(resolve, 130))
      return { both, cancelled: !flick() }
    })
    expect(landing).toEqual({ both: true, cancelled: true })
  } finally {
    await app.close()
  }
})

test('returning focus waits for actual pointer movement before painting a trail', async() => {
  const { app, page } = await launchWithMarkdown(original, {
    preferences: { ...preferences, themeExperiences: [{ ...options, hover: true }] }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', options.id)
    const result = await editor.evaluate(async host => {
      const box = host.getBoundingClientRect()
      const mouse = { pointerType: 'mouse', isPrimary: true, clientX: box.left + 120, clientY: box.top + 180 }
      const body = host.closest('.document-body')!
      window.dispatchEvent(new Event('blur'))
      for (const clientX of [1, 2]) {
        body.dispatchEvent(new PointerEvent('pointermove', { ...mouse, clientX }))
      }
      window.dispatchEvent(new Event('focus'))
      document.documentElement.dispatchEvent(new PointerEvent('pointerenter', mouse))
      host.dispatchEvent(new PointerEvent('pointermove', { ...mouse, movementX: 340, movementY: 210 }))
      host.dispatchEvent(new PointerEvent('pointermove', mouse))
      await new Promise(requestAnimationFrame)
      const stationary = document.querySelectorAll('canvas.theme-response').length
      host.dispatchEvent(new PointerEvent('pointermove', { ...mouse, clientX: mouse.clientX + 4 }))
      await new Promise(requestAnimationFrame)
      return { stationary, moving: !!document.querySelector('canvas[data-response="hover"]') }
    })
    expect(result).toEqual({ stationary: 0, moving: true })
    const initial = await editor.evaluate(host => {
      const box = host.getBoundingClientRect()
      const mouse = { pointerType: 'mouse', isPrimary: true, clientX: box.left + 120, clientY: box.top + 180 }
      document.documentElement.dispatchEvent(new PointerEvent('pointerenter', mouse))
      const canvas = document.querySelector('canvas[data-response="arrival"]')
      return canvas && getComputedStyle(canvas).visibility
    })
    expect(initial).toBe('hidden')
    await painted(page, 'arrival')
  } finally {
    await app.close()
  }
})

test('a context menu keeps its own effect without playing an exit and re-entry', async() => {
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', options.id)
    await expect(page.locator('[data-response="arrival"], [data-response="departure"]')).toHaveCount(0)
    const result = await editor.locator('.mu-paragraph').first().evaluate(line => {
      const box = line.getBoundingClientRect()
      const mouse = { pointerType: 'mouse', isPrimary: true, clientX: box.left + 40, clientY: box.top + 8 }
      const boundary = document.documentElement
      const response = (kind: string) => document.querySelector(`canvas[data-response="${kind}"]`)
      // Reproduce the native menu's pointer handoff without opening an OS popup on the test runner.
      function openMenu() {
        line.addEventListener('contextmenu', event => event.preventDefault(), { once: true })
        line.dispatchEvent(new MouseEvent('contextmenu', { ...mouse, button: 2, bubbles: true, cancelable: true }))
      }
      openMenu()
      line.dispatchEvent(new PointerEvent('pointermove', mouse))
      boundary.dispatchEvent(new PointerEvent('pointerleave', mouse))
      const menuExit = !!response('departure')
      boundary.dispatchEvent(new PointerEvent('pointerenter', mouse))
      const menuEntry = !!response('arrival')
      const context = !!response('context')
      // Dismissing a menu without hovering it can leave the next event as a real window exit.
      openMenu()
      boundary.dispatchEvent(new PointerEvent('pointerleave', { ...mouse, clientX: -1 }))
      const exit = !!response('departure')
      boundary.dispatchEvent(new PointerEvent('pointerenter', mouse))
      return { context, menuExit, menuEntry, exit, entry: !!response('arrival') }
    })
    expect(result).toEqual({ context: true, menuExit: false, menuEntry: false, exit: true, entry: true })
  } finally {
    await app.close()
  }
})

test('a fast crossing keeps the entrance playing and cancels a pending flick on exit', async() => {
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', options.id)
    const result = await editor.evaluate(async el => {
      const box = el.getBoundingClientRect()
      const mouse = { pointerType: 'mouse', isPrimary: true, clientY: box.top + box.height / 2 }
      function move(dx: number) {
        el.dispatchEvent(new PointerEvent('pointermove', { ...mouse, clientX: box.left + dx }))
      }
      const boundary = document.documentElement
      const response = (kind: string) => document.querySelector(`canvas[data-response="${kind}"]`)
      boundary.dispatchEvent(new PointerEvent('pointerenter', { ...mouse, clientX: box.left }))
      const entrance = response('arrival')
      move(8)
      move(210)
      await new Promise(resolve => setTimeout(resolve, 150))
      const together = !!entrance?.isConnected && !!response('flick')
      move(240)
      move(10)
      boundary.dispatchEvent(new PointerEvent('pointerleave', { ...mouse, clientX: box.left - 1 }))
      const exit = response('departure')
      await new Promise(resolve => setTimeout(resolve, 150))
      return {
        together,
        reversed: !!exit?.isConnected && !entrance?.isConnected,
        lateFlick: !!response('flick')
      }
    })
    expect(result).toEqual({ together: true, reversed: true, lateFlick: false })
    await painted(page, 'departure')
    await expect(page.locator('[data-response="departure"]')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('a fast flick plays once at the landing point and gathers its tail along the final approach', async() => {
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', options.id)
    await editor.locator('.mu-paragraph').first().click()
    const result = await editor.evaluate(async el => {
      await new Promise(requestAnimationFrame)
      const box = el.getBoundingClientRect()
      const x = Math.round(box.left + box.width / 2)
      const y = Math.round(box.top + box.height / 2)
      const move = (dx: number, dy: number) => el.dispatchEvent(new PointerEvent('pointermove', {
        pointerType: 'mouse', isPrimary: true, clientX: x + dx, clientY: y + dy
      }))
      const flick = () => document.querySelector<HTMLCanvasElement>('canvas[data-response="flick"]')
      move(-200, -60)
      move(-80, -60)
      move(130, -60)
      move(130, 60)
      move(132, 61)
      const premature = !!flick()
      let extended = false
      let gathered = false
      const surfaces = new Set<HTMLCanvasElement>()
      const until = performance.now() + 1200
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame)
        const canvas = flick()
        if (!canvas) {
          if (surfaces.size) break
          continue
        }
        surfaces.add(canvas)
        const rect = canvas.getBoundingClientRect()
        const ratio = canvas.width / rect.width
        const px = Math.round((x + 132 - rect.left) * ratio)
        const py = Math.round((y + 61 - rect.top) * ratio)
        const pixels = canvas.getContext('2d')?.getImageData(px - 16, py - 140 * ratio, 32, 150 * ratio)
        if (!pixels) continue
        let reach = 0
        let atTip = false
        for (let i = 3; i < pixels.data.length; i += 4) {
          if (pixels.data[i] < 55) continue
          const offset = 140 - Math.floor(i / (4 * pixels.width)) / ratio
          reach = Math.max(reach, offset)
          if (Math.abs(offset) < 8) atTip = true
        }
        if (atTip && reach > 75) extended = true
        if (extended && atTip && reach < 35) gathered = true
      }
      return { premature, extended, gathered, count: surfaces.size }
    })
    expect(result).toEqual({ premature: false, extended: true, gathered: true, count: 1 })
    await expect(page.locator('[data-response="flick"]')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('a fast mouse circle triggers the circle effect without restarting during continuous spins', async() => {
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', options.id)
    const result = await editor.evaluate(async el => {
      const box = el.getBoundingClientRect()
      const cx = Math.round(box.left + box.width / 2)
      const cy = Math.round(box.top + box.height / 2)
      const circle = () => document.querySelector<HTMLCanvasElement>('canvas[data-response="circle"]')
      const flick = () => document.querySelector<HTMLCanvasElement>('canvas[data-response="flick"]')
      // Simulate a 120 ms circle at 60 Hz (only 7-8 frames per turn) drawn for two continuous turns.
      let firstSurface: HTMLCanvasElement | null = null
      let sameSurface = true
      for (let i = 0; i <= 15; i++) {
        const a = i * (2 * Math.PI / 7.2)
        el.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'mouse',
          isPrimary: true,
          clientX: cx + Math.cos(a) * 84,
          clientY: cy + Math.sin(a) * 76
        }))
        const current = circle()
        if (current) {
          if (!firstSurface) firstSurface = current
          else if (current !== firstSurface) sameSurface = false
        }
        await new Promise(resolve => setTimeout(resolve, 16))
      }
      await new Promise(resolve => setTimeout(resolve, 90))
      return {
        triggered: !!firstSurface,
        sameSurface,
        stillPlaying: !!circle() && circle() === firstSurface,
        hijackedByFlick: !!flick()
      }
    })
    expect(result).toEqual({
      triggered: true,
      sameSurface: true,
      stillPlaying: true,
      hijackedByFlick: false
    })
    await painted(page, 'circle')
    // A second fast circle delivered via coalesced samples in a new region should also trigger cleanly.
    const coalescedTriggered = await editor.evaluate(async el => {
      const box = el.getBoundingClientRect()
      const cx = Math.round(box.left + box.width * 0.25)
      const cy = Math.round(box.top + box.height * 0.35)
      const previous = document.querySelector<HTMLCanvasElement>('canvas[data-response="circle"]')
      const total = 12
      for (let frame = 0; frame < 3; frame++) {
        const batch: PointerEvent[] = []
        for (let sub = 0; sub < 4; sub++) {
          const i = frame * 4 + sub
          const a = i * (2 * Math.PI / (total - 1))
          batch.push(new PointerEvent('pointermove', {
            pointerType: 'mouse',
            isPrimary: true,
            clientX: cx + Math.cos(a) * 68,
            clientY: cy + Math.sin(a) * 64
          }))
        }
        const last = batch[batch.length - 1]
        el.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'mouse',
          isPrimary: true,
          clientX: last.clientX,
          clientY: last.clientY,
          coalescedEvents: batch
        }))
        await new Promise(resolve => setTimeout(resolve, 16))
      }
      const next = document.querySelector<HTMLCanvasElement>('canvas[data-response="circle"]')
      return !!next && next !== previous
    })
    expect(coalescedTriggered).toBe(true)
    const forest = await painted(page, 'circle')
    await expect(forest).toHaveAttribute('data-design', 'pineMoon')
    // Sample the upper half away from the river. The old orbit also painted green below the sun.
    await expect.poll(() => forest.evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas
      const pen = canvas.getContext('2d')
      if (!pen) throw new Error('Missing forest surface')
      const pixels = pen.getImageData(0, 0, width, Math.floor(height / 2)).data
      let sunrise = 0
      let left = 0
      let right = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 140) continue
        const x = (i / 4 % width) / width
        const red = pixels[i]
        const green = pixels[i + 1]
        const blue = pixels[i + 2]
        if (x > 0.45 && x < 0.62 && red > 225 && green > 100 && blue < 105) sunrise++
        if (green > red + 15 && green < 125) {
          if (x < 0.45) left++
          if (x > 0.62) right++
        }
      }
      return Math.min(sunrise, left, right) / (width * height)
    }), { timeout: 1450, intervals: [100, 150] }).toBeGreaterThan(0.002)
    await expect(forest).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('mouse gestures paint outside the document and preserve native scrolling and selection', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await isolateGestureInput(app, page)
    const editor = page.locator('.editor-wrapper')
    await expect(editor).toHaveAttribute('data-motion-theme', options.id)
    const heading = editor.locator('.mu-container > h1').first()
    const box = await heading.boundingBox()
    if (!box) throw new Error('Missing chapter cover')
    const x = Math.floor(box.x + box.width * 0.68)
    const y = Math.floor(box.y + box.height * 0.62)
    const mouse = page.mouse
    await mouse.move(x, y)
    await mouse.down()
    await painted(page, 'charge')
    await mouse.up()
    await painted(page, 'release')
    await expect(page.locator('[data-response="scene"], [data-response="click"]')).toHaveCount(0)

    await mouse.down()
    await mouse.move(x + 66, y - 8, { steps: 8 })
    await painted(page, 'stroke')
    await mouse.up()
    await expect(page.locator('[data-response="stroke"]')).toHaveCount(0)

    await mouse.click(x, y, { button: 'middle' })
    await painted(page, 'middle')
    await page.keyboard.press('Escape')
    await mouse.click(x, y, { clickCount: 3 })
    const third = await painted(page, 'combo')
    const width = await third.evaluate(el => el.clientWidth)
    // Start a separate sequence outside the 32 px combo radius. Reading pixels can outlast the first combo.
    await mouse.click(x - 40, y, { clickCount: 5 })
    const fifth = await painted(page, 'combo')
    expect(await fifth.evaluate(el => el.clientWidth)).toBeGreaterThan(width)
    await page.keyboard.press('ArrowRight')

    const center = await editor.evaluate(el => {
      const rect = el.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    })
    await mouse.move(center.x - 110, center.y)
    await mouse.move(center.x + 110, center.y)
    await painted(page, 'flick')
    for (let i = 0; i <= 32; i++) {
      const a = i * Math.PI / 16
      await mouse.move(center.x + Math.cos(a) * 72, center.y + Math.sin(a) * 72)
    }
    await painted(page, 'circle')
    await expect(page.locator('[data-response="dwell"]')).toBeVisible({ timeout: 4000 })
    await painted(page, 'dwell')
    await mouse.move(center.x, center.y)
    await expect(page.locator('[data-response="dwell"]')).toHaveCount(0)

    await mouse.move(-8, center.y)
    await painted(page, 'departure')
    await mouse.move(center.x, center.y)
    await painted(page, 'arrival')
    const scroll = editor.locator('.editor-component')
    const initial = await scroll.evaluate(el => el.scrollTop)
    await mouse.wheel(0, 155)
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(initial)
    const wind = await painted(page, 'wheel')
    const margin = editor.locator('.am-air .am-dot').first()
    await expect.poll(() => margin.evaluate(el =>
      el.getAnimations().some(animation => !(animation instanceof CSSAnimation)))).toBe(true)
    const surface = await wind.elementHandle()
    await mouse.wheel(0, -140)
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeLessThan(initial + 100)
    expect(await surface?.evaluate(el => el.isConnected)).toBe(true)
    await expect(wind).toHaveCount(0)

    const paragraph = editor.locator('.mu-container > .mu-paragraph').first()
    await paragraph.scrollIntoViewIfNeeded()
    const text = await paragraph.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el.querySelector('.mu-plain-text') ?? el)
      const rect = range.getBoundingClientRect()
      return { x: rect.left + 3, y: rect.top + rect.height / 2 }
    })
    await mouse.move(text.x, text.y)
    await mouse.down()
    await mouse.move(text.x + 86, text.y, { steps: 6 })
    await mouse.up()
    expect(await page.evaluate(() => document.getSelection()?.toString())).toContain('illow')
    await expect(page.locator('[data-response="stroke"], [data-response="charge"]')).toHaveCount(0)
    await expect(editor.locator('[data-response="selection"]')).toHaveCount(1)
    await expect(editor.locator('.mu-container .theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('middle-click survives autoscroll and works with partial mouse event sequences', async() => {
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const target = page.locator('.editor-wrapper .mu-paragraph').first()
    const result = await target.evaluate(el => {
      const box = el.getBoundingClientRect()
      const init = { button: 1, bubbles: true, cancelable: true, clientX: box.left + 32,
        clientY: box.top + box.height / 2 }
      const events = [
        new PointerEvent('pointerdown', { ...init, pointerType: 'mouse', isPrimary: true, buttons: 4 }),
        new MouseEvent('mousedown', { ...init, buttons: 4 }),
        new PointerEvent('pointercancel', { pointerType: 'mouse', bubbles: true }),
        new PointerEvent('pointerleave', { pointerType: 'mouse', clientX: init.clientX, clientY: init.clientY }),
        new Event('scroll'),
        new MouseEvent('mouseup', init),
        new MouseEvent('auxclick', init)
      ]
      let canvas: Element | null = null
      const frames = []
      for (const event of events) {
        const target = event.type === 'pointerleave' ? document.documentElement : el
        target.dispatchEvent(event)
        const current = document.querySelector('[data-response="middle"]')
        if (!canvas) canvas = current
        frames.push(current !== null && current === canvas && !event.defaultPrevented)
      }
      return frames
    })
    expect(result).toEqual([true, true, true, true, true, true, true])
    const surface = await painted(page, 'middle')
    await expect(surface).toHaveCount(0)
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('mt::window-active-status', { status: false })
    })
    await expect.poll(() => page.locator('.editor-wrapper').evaluate(el => el.hasAttribute('data-motion-paused'))).toBe(true)
    await target.click({ button: 'middle' })
    await painted(page, 'middle')
    await page.keyboard.press('Escape')
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('mt::window-active-status', { status: true })
    })
    for (const event of ['auxclick', 'mouseup', 'mousedown']) {
      await expect(surface).toHaveCount(0)
      await target.evaluate((el, type) => {
        const { x, y } = el.getBoundingClientRect()
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 1, clientX: x + 20, clientY: y + 10 }))
      }, event)
      await painted(page, 'middle')
    }
    await expect(surface).toHaveCount(0)
    await target.dispatchEvent('auxclick', { button: 1, ctrlKey: true })
    await expect(surface).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('gesture preferences persist independently and motion guards cancel pending effects', async() => {
  test.setTimeout(50000)
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    const group = settings.locator('#setting-themeExperiences .pointer-gestures')
    await expect(group.getByRole('checkbox')).toHaveCount(gestureKeys.filter(key => key !== 'selection').length)
    await group.locator('summary').click()
    await settings.locator('.pref-sidebar input').fill('中键绽放')
    await settings.locator('.pref-autocomplete').getByText('点击中键', { exact: true }).click()
    const toggle = group.getByRole('checkbox', { name: '点击中键' })
    await toggle.uncheck()
    await expect.poll(async() => {
      const prefs = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
      return prefs.themeExperiences[0]?.middle
    }).toBe(false)
    await settings.close()
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const paragraph = page.locator('.editor-wrapper .mu-paragraph').first()
    await paragraph.click({ button: 'middle' })
    await expect(page.locator('[data-response="middle"]')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await paragraph.hover()
    await page.mouse.down()
    await painted(page, 'charge')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.mouse.up()
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await paragraph.dispatchEvent('compositionstart')
    await paragraph.hover()
    await page.mouse.wheel(0, 40)
    await expect(page.locator('[data-response="wheel"]')).toHaveCount(0)
    await paragraph.dispatchEvent('compositionend')
    await paragraph.click()
    await page.keyboard.type('A')
    await page.mouse.down()
    await page.waitForTimeout(600)
    await expect(page.locator('[data-response="charge"]')).toHaveCount(0)
    await page.mouse.up()
    await page.evaluate(value => window.electron.ipcRenderer.invoke('mt::preferences::update', {
      themeExperiences: [{ ...value, level: 'off' }]
    }), options)
    await paragraph.click({ button: 'middle' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('switching themes replaces gesture artwork and the preview observes the current settings', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const host = page.locator('.editor-wrapper')
    const paragraph = host.locator('.mu-paragraph').first()
    for (const theme of ['airmail', 'pine-ink', 'violet-diary']) {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), theme)
      await expect(host).toHaveAttribute('data-motion-theme', theme)
      await expect(page.locator('[data-response="middle"]')).toHaveCount(0)
      await paragraph.click({ button: 'middle' })
      await painted(page, 'middle')
      await page.keyboard.press('Escape')
    }
    await clickMenuById(app, 'previewThemes')
    const preview = page.frameLocator('.theme-sample iframe')
    await preview.locator('main').click({ button: 'middle', position: { x: 48, y: 112 } })
    await expect(preview.locator('[data-response="middle"]')).toBeVisible()
    await expect(preview.locator('.mu-container canvas.theme-response')).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
