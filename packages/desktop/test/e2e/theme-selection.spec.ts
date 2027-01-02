import { expect, test, type Page } from '@playwright/test'
import { bundledThemes, getThemeBackgroundColor } from '../../src/common/theme'
import { bundledBases } from '../../src/shared/localTheme'
import { defaults } from '../../src/shared/themeExperience'
import { scenes } from '../../src/renderer/src/themeExperience/registry'
import { clickMenuById, launchWithMarkdown } from './helpers'

const text = '风穿过山谷，雪落在枝头。静静翻过这一页，远处又传来了钟声。'
const markdown = text + '\n\n' + '这是另一段，包含 **加粗文字** 和普通文字。'
const canvas = 'canvas[data-response="selection"]'
const transparent = 'rgba(0, 0, 0, 0)'

function highlight(page: Page) {
  return page.locator('.editor-wrapper .mu-container .mu-plain-text').first()
    .evaluate(el => getComputedStyle(el, '::selection').backgroundColor)
}

async function coverage(page: Page) {
  return page.locator(canvas).evaluate((el: HTMLCanvasElement) => {
    const c = el.getContext('2d')
    if (!c) throw new Error('Missing selection surface')
    const pixels = c.getImageData(0, 0, el.width, el.height).data
    const bounds = el.getBoundingClientRect()
    const selection = document.getSelection()
    if (!selection?.rangeCount) throw new Error('Missing selection')
    const rects = Array.from(selection.getRangeAt(0).getClientRects())
    let overlaps = false
    let left = el.width
    let right = 0
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 12) continue
      const x = (i >> 2) % el.width
      left = Math.min(left, x)
      right = Math.max(right, x)
      const y = Math.floor((i >> 2) / el.width)
      const px = bounds.left + (x + 0.5) * bounds.width / el.width
      const py = bounds.top + (y + 0.5) * bounds.height / el.height
      if (rects.some(r => px > r.left && px < r.right && py > r.top && py < r.bottom)) overlaps = true
    }
    return { width: right - left, overlaps, lines: rects.length }
  }, undefined, { timeout: 1600 })
}

test('the text selection switch preserves the native highlight and other effects', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    const panel = settings.locator('#setting-themeExperiences')
    const selection = panel.getByRole('checkbox', { name: '文字选中特效', exact: true })
    await expect(selection).toBeVisible()
    await expect(selection).toBeChecked()
    await expect(panel.getByRole('checkbox')).toHaveCount(15)
    await settings.locator('.pref-sidebar input').fill('选中样式')
    await settings.locator('.pref-autocomplete').getByText('文字选中特效', { exact: true }).click()
    await expect(settings.locator('#setting-themeEffect-selection')).toBeFocused()
    await selection.uncheck()
    const saved = () => page.evaluate(async() => {
      const prefs = await window.electron.ipcRenderer.invoke('mt::preferences::get')
      return prefs.themeExperiences.find(item => item.id === 'pine-ink')
    })
    await expect.poll(saved).toMatchObject({ selection: false, hover: true, click: true, level: 'gentle' })
    const selectLine = async() => {
      await page.bringToFront()
      await page.locator('.editor-wrapper .mu-paragraph').first().click()
      await page.keyboard.press('Home')
      await page.keyboard.press('Shift+End')
      await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toBe(text)
    }
    await selectLine()
    await expect(page.locator(canvas)).toHaveCount(0)
    const background = await highlight(page)
    expect(background).not.toBe(transparent)
    await settings.bringToFront()
    await selection.check()
    await expect.poll(saved).toMatchObject({ selection: true })
    await selectLine()
    await expect(page.locator(canvas)).toBeAttached()
    await expect.poll(() => highlight(page)).toBe(background)

    await page.locator('.editor-wrapper .mu-paragraph').first().evaluate(p => {
      p.style.width = '9em'
      p.style.lineHeight = '1.35'
      const node = p.querySelector('.mu-plain-text')?.firstChild
      if (!node) throw new Error('Missing paragraph text')
      document.getSelection()?.setBaseAndExtent(node, node.textContent?.length ?? 0, node, 0)
    })
    await expect(page.locator(canvas)).toHaveAttribute('data-direction', 'backward')
    const wrapped = await coverage(page)
    expect(wrapped.lines).toBeGreaterThan(1)
    expect(wrapped.width).toBeGreaterThan(20)
    expect(wrapped.overlaps).toBe(false)
  } finally {
    await app.close()
  }
})

test('every featured theme paints a keyboard selection with an independent opt-out', async() => {
  test.setTimeout(110000)
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    await page.bringToFront()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const editor = page.locator('.editor-wrapper')
    const run = editor.locator('.mu-container .mu-paragraph').first()
    for (const { id } of bundledThemes) {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), id)
      await expect(editor).toHaveAttribute('data-motion-theme', id)
      await run.click()
      await page.keyboard.press('Home')
      await page.keyboard.press('Shift+End')
      await expect(page.locator(canvas), id).toHaveAttribute('data-design', scenes[id].effect)
      await expect.poll(async() => (await coverage(page)).width, { message: id }).toBeGreaterThan(20)
      expect(await highlight(page), id).not.toBe(transparent)
      expect((await coverage(page)).overlaps, id).toBe(false)
      await page.keyboard.press('ArrowLeft')
      await expect(page.locator(canvas)).toHaveCount(0)
    }
    await page.evaluate(value => window.electron.ipcRenderer.invoke('mt::preferences::update', {
      theme: value.id,
      themeExperiences: [{ ...value, selection: false }]
    }), defaults('airmail'))
    await run.click()
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+End')
    await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toBe(text)
    await page.waitForTimeout(150)
    await expect(page.locator(canvas)).toHaveCount(0)
    expect(await highlight(page)).not.toBe(transparent)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('selected body text stays legible in every built-in palette', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown(markdown, {
    verifiedStar: true,
    preferences: { theme: 'light', followSystemTheme: false }
  })
  try {
    const run = page.locator('.editor-wrapper .mu-container .mu-plain-text').first()
    for (const theme of bundledBases) {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), theme)
      const contrast = () => run.evaluate((el, paper) => {
        // Composite translucent colors in paint order, including themes with translucent text.
        const c = document.createElement('canvas').getContext('2d')
        if (!c) throw new Error('Missing color sampler')
        const paint = (color: string) => {
          c.fillStyle = color
          c.fillRect(0, 0, 1, 1)
          const [r, g, b] = c.getImageData(0, 0, 1, 1).data
          const linear = (v: number) => v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4
          return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) + 0.05
        }
        c.fillStyle = paper
        const expected = c.fillStyle
        paint(getComputedStyle(el).getPropertyValue('--editorBgColor'))
        if (c.fillStyle !== expected) return 0
        const selected = getComputedStyle(el, '::selection')
        const background = paint(selected.backgroundColor)
        const foreground = paint(selected.color)
        return Math.max(background, foreground) / Math.min(background, foreground)
      }, getThemeBackgroundColor(theme))
      await expect.poll(contrast, { message: theme }).toBeGreaterThanOrEqual(4.5)
    }
  } finally {
    await app.close()
  }
})
