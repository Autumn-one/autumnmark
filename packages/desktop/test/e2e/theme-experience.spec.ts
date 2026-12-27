import path from 'node:path'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'
import { featuredThemes } from '../../src/common/theme'
import { scenes } from '../../src/renderer/src/themeExperience/registry'
import { defaults, isAnimeTheme } from '../../src/shared/themeExperience'

test('theme interactions respect editing, reduced motion and independent audio controls', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown('# River\n\nKeep writing.', {
    preferences: { language: 'zh-CN', theme: 'valley-rift', followSystemTheme: false,
      themeExperiences: [{ ...defaults('valley-rift'), trigger: 'story' }] }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const mute = page.locator('.sound-toggle')
    await expect(mute).toHaveAttribute('aria-pressed', 'false')
    await page.evaluate(() => {
      const sources: HTMLMediaElement[] = []
      const meters: AnalyserNode[] = []
      const create = AudioContext.prototype.createMediaElementSource
      AudioContext.prototype.createMediaElementSource = function(element) {
        const source = create.call(this, element)
        const meter = this.createAnalyser()
        source.connect(meter)
        meters.push(meter)
        return source
      }
      const original = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function() {
        sources.push(this)
        return original.call(this)
      }
      const samples = new Float32Array(2048)
      Object.assign(window, {
        activeThemes: () => sources.filter(item => !item.paused && item.currentTime > 0).length,
        audibleThemes: () => meters.filter(meter => {
          meter.getFloatTimeDomainData(samples)
          return samples.some(value => Math.abs(value) > 0.0001)
        }).length
      })
    })
    const playing = () => page.evaluate(() => (window as unknown as { activeThemes: () => number }).activeThemes())
    const text = page.locator('.editor-wrapper .mu-container p').first()
    await text.click()
    await expect(page.locator('canvas.theme-response')).toHaveCount(1)
    await expect(page.locator('.mu-container canvas.theme-response')).toHaveCount(0)
    await expect.poll(playing).toBe(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await text.click()
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await mute.click()
    await expect(mute).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(playing).toBe(2)
    await expect.poll(() => page.evaluate(() =>
      (window as unknown as { audibleThemes: () => number }).audibleThemes())).toBe(2)
    await page.locator('.mix-toggle').click()
    const popup = page.locator('.mix-popover')
    await expect(popup).toBeVisible()
    await expect(popup.locator('input[type=range]')).toHaveCount(3)
    await expect(popup.getByText('试听原声')).toHaveCount(0)
    await page.keyboard.press('Escape')
    const title = page.locator('.editor-wrapper .mu-container h1').first()
    const box = await title.boundingBox()
    if (!box) throw new Error('Missing cover')
    for (let i = 0; i < 3; i++) {
      await title.click({ position: { x: box.width * 0.75, y: box.height * 0.7 }, delay: 190 })
    }
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('autumnmark.valley.crossing'))).toBe('landed')
    await expect(page.locator('.theme-caption')).toHaveCount(0)
    await expect.poll(playing).toBe(2)
    await mute.click()
    await expect.poll(playing).toBe(0)
    await expect(page.locator('.theme-caption')).toHaveCount(0)
    await expect(text).toContainText('Keep writing.')
    await clickMenuById(app, 'previewThemes')
    const sample = page.frameLocator('.theme-sample iframe')
    await sample.locator('.mu-container h1').first().click()
    await expect(sample.locator('canvas.theme-response')).toHaveCount(1)
    await expect.poll(() => sample.locator('main').evaluate(() => sessionStorage.getItem('autumnmark.valley.crossing'))).toBe('landed')
    await page.locator('.theme-picker [data-theme-id="valley-reunion"]').click()
    await expect(sample.locator('main')).toHaveAttribute('data-motion-theme', 'valley-reunion')
    const cover = sample.locator('.mu-container h1').first()
    const bounds = await cover.boundingBox()
    if (!bounds) throw new Error('Missing second cover')
    for (const x of [0.15, 0.83]) {
      await cover.click({ position: { x: bounds.width * x, y: bounds.height * 0.7 }, delay: 190 })
    }
    await expect.poll(() => sample.locator('main').evaluate(() => sessionStorage.getItem('autumnmark.valley.crossing'))).toBeNull()
  } finally {
    await app.close()
  }
})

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
    await studio.locator('.experience-select select').selectOption('valley-reunion')
    await studio.locator('.audition').click()
    await expect(studio.locator('.audition')).toHaveAttribute('aria-pressed', 'true')
    await expect(studio.locator('.theme-caption')).toHaveCount(0)
    await studio.locator('.audition').click()
    await expect(studio.locator('.theme-caption')).toHaveCount(0)
    await studio.locator('.save-theme').click()
    await expect.poll(async() => {
      const updated = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
      return updated.localThemes?.at(-1)?.experience
    }).toBe('valley-reunion')
  } finally {
    await app.close()
  }
})

test('featured themes paint their own responses on the cover and in the text', async() => {
  test.setTimeout(150000)
  // These themes have separate gesture suites for their custom pointer handling.
  const gestures = new Set(['hinata', 'kimimaro', 'jujutsu', 'fujihana'])
  const themes = featuredThemes.filter(({ id }) => !gestures.has(id) && !isAnimeTheme(id))
  const { app, page } = await launchWithMarkdown('# A chapter\n\nA paragraph.', {
    preferences: {
      theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: true,
      themeExperiences: themes.map(({ id }) => ({ ...defaults(id), hover: true, writing: true, level: 'full' }))
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const editor = page.locator('.editor-wrapper')
    for (const { id } of themes) {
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

test('a pinned summer cover keeps its own scene, task reward and save response', async() => {
  const options = { ...defaults('shonan-summer'), writing: true }
  const { app, page, filePath } = await launchWithMarkdown('# Along the coast\n\n- [ ] Visit the station', {
    preferences: { theme: options.id, followSystemTheme: false, autoSave: false, titleBarStyle: 'custom', themeExperiences: [options] }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const editor = page.locator('.editor-wrapper')
    const title = editor.locator('.mu-container h1').first()
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await menu.locator('[data-cover="4"]').click()
    await menu.locator('.done').click()
    await expect(title).toHaveCSS('--am-slot', '4')
    const box = await title.boundingBox()
    if (!box) throw new Error('Missing pinned cover')
    await title.click({ position: { x: box.width * 0.75, y: box.height * 0.6 } })
    const response = (kind: string) => page.locator(`canvas[data-arc="coastLine"][data-response="${kind}"]`)
    await expect(response('scene')).toHaveAttribute('data-slot', '4')
    await editor.locator('.mu-task-list-checkbox').click({ delay: 180 })
    await expect(response('reward')).toBeVisible()
    await expect(editor.locator('.mu-task-list-checkbox')).toBeChecked()
    await expect(page.locator('.title-bar .title .save-dot')).toHaveClass(/show/)
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect(response('save')).toBeVisible()
    await expect.poll(() => readFileSync(filePath, 'utf8')).toMatch(/\[x\] Visit the station/i)
    await expect(editor.locator('.mu-container canvas')).toHaveCount(0)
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
    for (const theme of featuredThemes) {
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
