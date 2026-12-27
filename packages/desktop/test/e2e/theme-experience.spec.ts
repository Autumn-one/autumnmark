import path from 'node:path'
import { expect, test } from '@playwright/test'
import { clickMenuById, isolateGestureInput, launchWithMarkdown } from './helpers'
import { bundledThemes } from '../../src/common/theme'
import { scenes } from '../../src/renderer/src/themeExperience/registry'
import { defaults } from '../../src/shared/themeExperience'

test('local voice imports, studio audition and theme-specific settings stay separate', async() => {
  test.setTimeout(80000)
  const { app, page } = await launchWithMarkdown('# Lamp', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false }
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    const panel = settings.locator('#setting-themeExperiences')
    await panel.locator('.levels button').last().click()
    await expect(panel.locator('.levels button').last()).toHaveAttribute('aria-pressed', 'true')
    await expect(panel.getByText('试听原声')).toHaveCount(0)
    const choose = settings.waitForEvent('filechooser')
    await panel.getByRole('button', { name: '导入录音 原声录音' }).click()
    await (await choose).setFiles(path.resolve(__dirname, '../../src/renderer/src/themeAudio/sounds/chime.ogg'))
    await expect(panel.locator('.file')).toContainText('chime.ogg')
    await expect(panel.locator('input[type=range]')).toHaveCount(4)
    await panel.getByText('试听原声').click()
    await expect(settings.locator('.theme-caption')).toHaveText('chime.ogg')
    await expect(panel.locator('[role=alert]')).toHaveCount(0)
    await panel.locator('.file').click()
    await expect(panel.locator('.file')).toHaveCount(0)
    await expect(panel.getByText('试听原声')).toHaveCount(0)
    await expect(settings.locator('.theme-caption')).toHaveCount(0)
    await settings.close()
    await page.bringToFront()
    const prefs = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(prefs.themeExperiences).toMatchObject([{ id: 'pine-ink', sound: false, level: 'full', tracks: {} }])
    const created = app.waitForEvent('window')
    await clickMenuById(app, 'createThemeFromCurrent')
    const studio = await created
    await studio.locator('.experience-select select').selectOption('night-orbit')
    await studio.locator('.audition').click()
    await expect(studio.locator('.audition')).toHaveAttribute('aria-pressed', 'true')
    await expect(studio.locator('.theme-caption')).toHaveCount(0)
    await studio.locator('.audition').click()
    await expect(studio.locator('.theme-caption')).toHaveCount(0)
    await studio.locator('.save-theme').click()
    await expect.poll(async() => {
      const updated = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
      return updated.localThemes?.at(-1)?.experience
    }).toBe('night-orbit')
  } finally {
    await app.close()
  }
})

test('featured themes paint their own responses on the cover and in the text', async() => {
  test.setTimeout(150000)
  const { app, page } = await launchWithMarkdown('# A chapter\n\nA paragraph.', {
    preferences: {
      theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: true,
      themeExperiences: bundledThemes.map(({ id }) => ({ ...defaults(id), hover: true, writing: true, level: 'full' }))
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await isolateGestureInput(app, page)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const editor = page.locator('.editor-wrapper')
    for (const { id } of bundledThemes) {
      const effect = scenes[id].effect
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), id)
      await expect(editor).toHaveAttribute('data-motion-theme', id)
      const response = (kind: string) => page.locator(`canvas[data-arc="${effect}"][data-response="${kind}"]`).last()
      const title = editor.locator('.mu-container h1').first()
      const box = await title.boundingBox()
      if (!box) throw new Error('Missing cover')
      await title.click({ position: { x: box.width * 0.78, y: box.height * 0.54 }, delay: 170 })
      const scene = response('scene')
      await expect(scene).toHaveAttribute('data-slot', '1')
      const painted = (kind: string) => expect.poll(() => response(kind).evaluate((el: HTMLCanvasElement) => {
        const c = el.getContext('2d')
        return c?.getImageData(0, 0, el.width, el.height).data.some(value => value > 0)
      }), { message: id + ' ' + kind, timeout: 2500 }).toBe(true)
      await painted('scene')
      const paragraph = editor.locator('.mu-paragraph').first()
      // Continuous trails need multiple pointer samples before they have a segment to paint.
      await paragraph.hover({ position: { x: 12, y: 8 } })
      const row = await paragraph.boundingBox()
      if (!row) throw new Error('Missing paragraph')
      await page.mouse.move(row.x + 96, row.y + 8, { steps: 6 })
      await expect(response('hover')).toHaveCSS('pointer-events', 'none')
      await expect(response('hover')).toHaveCSS('mask-image', /^radial-gradient/)
      await painted('hover')
      await paragraph.click({ delay: 170 })
      await expect(response('click')).toHaveCSS('pointer-events', 'none')
      await painted('click')
      await expect(editor.locator('.mu-container .theme-response')).toHaveCount(0)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('each illustrated theme responds without changing the document or intercepting a drag', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown('# The long road home\n\nA quiet line.', {
    preferences: { language: 'en', theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    await page.bringToFront()
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const editor = page.locator('.editor-wrapper')
    const response = page.locator('canvas.theme-response')
    for (const theme of bundledThemes) {
      await page.evaluate(id => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: id }), theme.id)
      await expect(editor).toHaveAttribute('data-motion-theme', theme.id)
      await expect(response).toHaveCount(0)
      const cover = editor.locator('.mu-container h1').first()
      await expect(cover).toBeInViewport()
      await page.evaluate(() => document.fonts.ready)
      const box = await cover.boundingBox()
      if (!box) throw new Error('Missing illustrated heading')
      await cover.click({ position: { x: box.width * 0.8, y: box.height * 0.66 } })
      await expect(response, `Cover reaction for ${theme.id}`).toHaveCount(1)
      await expect(response).toHaveCSS('pointer-events', 'none')
      await expect(cover).toContainText('The long road home')
    }
    await expect(response).toHaveCount(0)
    const p = editor.locator('.mu-container p').first()
    const rect = await p.boundingBox()
    if (!rect) throw new Error('Missing paragraph')
    await page.mouse.move(rect.x + 4, rect.y + 10)
    await page.mouse.down()
    await page.mouse.move(rect.x + 64, rect.y + 10, { steps: 5 })
    await page.mouse.up()
    await expect(response).toHaveCount(1)
    await expect(response).toHaveAttribute('data-response', 'selection')
    await expect(p).toContainText('A quiet line.')
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
