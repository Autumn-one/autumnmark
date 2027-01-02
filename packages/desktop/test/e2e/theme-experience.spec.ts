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
    await expect(panel.getByRole('heading', { name: '仅对「松风明月」生效' })).toBeVisible()
    const pronounced = panel.getByRole('radio', { name: '明显' })
    await pronounced.check()
    await expect(pronounced).toBeChecked()
    const sound = panel.getByRole('switch', { name: '音乐与音效' })
    await expect(panel.locator('.mix')).toHaveCount(0)
    await panel.getByRole('button', { name: '调整声音' }).click()
    await expect(sound).toHaveAttribute('aria-checked', 'false')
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
    await expect(sound).toHaveAttribute('aria-checked', 'false')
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

test('the settings preview separates document animation, per-theme effects and sound', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Chapter', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false, themeMotionReduce: false }
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    const preview = settings.locator('.preview-art')
    const panel = settings.locator('#setting-themeExperiences')
    const interaction = panel.getByRole('switch', { name: '互动特效' })
    const sound = panel.getByRole('switch', { name: '音乐与音效' })
    const off = settings.locator('#setting-themeMotion').getByRole('button', { name: '关闭', exact: true })
    await expect(preview.locator('.am-title-fx')).toBeVisible()
    await settings.getByRole('button', { name: '暂停预览动画' }).click()
    await expect(preview).toHaveAttribute('data-motion-paused', '')
    await settings.getByRole('button', { name: '播放预览动画' }).click()
    await expect(preview).not.toHaveAttribute('data-motion-paused')
    await off.click()
    await expect(preview.locator('.theme-motion-scene')).toHaveCount(0)
    await expect(interaction).toHaveAttribute('aria-checked', 'true')
    const box = await preview.boundingBox()
    if (!box) throw new Error('Missing preview')
    await preview.click({ position: { x: box.width * 0.75, y: box.height * 0.5 } })
    await expect(settings.locator('canvas[data-response=scene]')).toBeAttached()

    const pronounced = panel.getByRole('radio', { name: '明显' })
    await pronounced.check()
    const selection = panel.getByRole('checkbox', { name: '文字选中特效' })
    await expect(selection).toBeChecked()
    await panel.getByRole('button', { name: '全部关闭' }).click()
    await expect(panel.locator('.pointer-gestures :checked')).toHaveCount(0)
    await expect(selection).toBeChecked()
    await interaction.click()
    await expect(interaction).toHaveAttribute('aria-checked', 'false')
    await expect(pronounced).toBeChecked()
    await selection.uncheck()
    await expect(interaction).toHaveAttribute('aria-checked', 'false')
    await panel.getByRole('button', { name: '试听', exact: true }).click()
    await expect(sound).toHaveAttribute('aria-checked', 'false')
    await panel.getByRole('button', { name: '停止试听' }).click()
    await sound.click()
    const volume = panel.locator('input[type=range]').first()
    await volume.fill('42')
    await sound.click()
    await expect(volume).toBeHidden()
    await sound.click()
    await expect(volume).toHaveValue('42')
    const switchTheme = async(theme: string) => {
      await page.evaluate(id => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: id }), theme)
    }
    await switchTheme('airmail')
    await expect(panel.getByRole('heading')).toContainText('晴空航邮')
    await expect(off).toHaveAttribute('aria-pressed', 'true')
    await expect(interaction).toHaveAttribute('aria-checked', 'true')
    await expect(sound).toHaveAttribute('aria-checked', 'false')
    await switchTheme('pine-ink')
    await expect(panel.getByRole('heading')).toContainText('松风明月')
    await expect(interaction).toHaveAttribute('aria-checked', 'false')
    await expect(selection).not.toBeChecked()
    await interaction.click()
    await expect(pronounced).toBeChecked()
    await expect(panel.locator('.pointer-gestures :checked')).toHaveCount(0)
    await panel.locator('.reset').click()
    await panel.getByRole('button', { name: '取消' }).click()
    await expect(sound).toHaveAttribute('aria-checked', 'true')
    await panel.locator('.reset').click()
    await panel.locator('.effects-row.effects-card').getByRole('button', { name: '恢复默认' }).click()
    await expect(sound).toHaveAttribute('aria-checked', 'false')
    await expect(off).toHaveAttribute('aria-pressed', 'true')
    await expect(panel.getByRole('radio', { name: '轻微' })).toBeChecked()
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
