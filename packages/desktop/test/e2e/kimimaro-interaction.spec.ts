import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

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
