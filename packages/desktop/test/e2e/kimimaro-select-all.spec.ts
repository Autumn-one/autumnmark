import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { backupClipboard, restoreClipboard } from './clipboardHelpers'
import { launchWithMarkdown, placeCaretInEditor, sendIpcToRenderer } from './helpers'

const original = 'Camellia petals.\n\nA forest of bones.'
const theme = 'kimimaro'
const overlay = 'body > canvas.theme-response[data-response="select-all"][data-design="ivoryDance"]'

test('Kimimaro plays the full-window scene without consuming Select All or Copy', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: { theme, followSystemTheme: false, autoSave: false, themeMotionReduce: true }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    await placeCaretInEditor(page)
    const selection = () => page.evaluate(() => document.getSelection()?.toString())
    const effect = page.locator(overlay)
    const win = await app.browserWindow(page)
    await win.evaluate(
      (window, modifiers) => {
        window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers })
        window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers })
      },
      [process.platform === 'darwin' ? 'meta' : 'control']
    )
    await expect.poll(selection).toMatch(/Camellia petals\.[\s\S]*A forest of bones\./)
    await expect(effect).toHaveCSS('pointer-events', 'none')
    expect(
      await effect.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return [r.x, r.y, r.width - innerWidth, r.height - innerHeight]
      })
    ).toEqual([0, 0, 0, 0])
    await expect
      .poll(() =>
        effect.evaluate((el: HTMLCanvasElement) => {
          const c = el.getContext('2d')
          if (!c) return false
          const [r, g, b, a] = c.getImageData(el.width * 0.55, el.height * 0.2, 1, 1).data
          return a > 220 && r > 155 && r > g && g > b
        })
      )
      .toBe(true)
    await expect(effect).toHaveCount(0, { timeout: 12000 })
    await expect.poll(selection).toMatch(/Camellia petals\.[\s\S]*A forest of bones\./)
    await placeCaretInEditor(page)
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
    await expect(effect).toHaveCount(1)
    await backupClipboard(app)
    try {
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+c' : 'Control+c')
      await expect(effect).toHaveCount(0, { timeout: 1500 })
      await expect
        .poll(async() =>
          (await app.evaluate(({ clipboard }) => clipboard.readText()))
            .replace(/\r\n/g, '\n')
            .trim()
        )
        .toBe(original)
    } finally {
      await restoreClipboard(app)
    }
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'selectAll')
    await expect(effect).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(effect).toHaveCount(0, { timeout: 1500 })
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'selectAll')
    await expect(effect).toHaveCount(1)
    await page.locator('.mu-paragraph').first().click()
    await expect(effect).toHaveCount(0, { timeout: 1500 })
    await expect.poll(() => page.evaluate(() => document.getSelection()?.isCollapsed)).toBe(true)
    await page.keyboard.type('abc')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
    await expect(effect).toHaveCount(1)
    await page.keyboard.type('x')
    await expect(effect).toHaveCount(0, { timeout: 1500 })
    await expect(page.locator('.mu-paragraph')).toHaveText('x')
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})

test('Kimimaro only plays for the document step and respects selection and motion preferences', async() => {
  test.setTimeout(60000)
  const options = { ...defaults(theme), level: 'full' as const }
  const { app, page } = await launchWithMarkdown(original, {
    preferences: {
      theme,
      followSystemTheme: false,
      selectAllBehavior: 'progressive',
      themeExperiences: [options],
      themeMotionReduce: true
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    await placeCaretInEditor(page)
    const effect = page.locator(overlay)
    const selectAll = () => sendIpcToRenderer(app, 'mt::editor-edit-action', 'selectAll')
    await selectAll()
    await expect
      .poll(() => page.evaluate(() => document.getSelection()?.toString()))
      .toBe('Camellia petals.')
    await expect(page.locator('canvas[data-response="selection"]')).toBeVisible()
    await expect(effect).toHaveCount(0)
    await selectAll()
    await expect(effect).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(effect).toHaveCount(0)
    await selectAll()
    await page.waitForTimeout(250)
    await expect(effect).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'find')
    const search = page.locator('.search-bar .find-query')
    await search.fill('forest')
    await selectAll()
    await expect
      .poll(() =>
        search.evaluate((input: HTMLTextAreaElement) =>
          input.value.slice(input.selectionStart, input.selectionEnd)
        )
      )
      .toBe('forest')
    await expect(effect).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.locator('.search-bar')).toBeHidden()
    await page.evaluate(
      (value) =>
        window.electron.ipcRenderer.invoke('mt::preferences::update', {
          themeExperiences: [{ ...value, selection: false }]
        }),
      options
    )
    await expect(page.locator('canvas[data-response="selection"]')).toHaveCount(0)
    await placeCaretInEditor(page)
    await selectAll()
    await selectAll()
    await expect
      .poll(() => page.evaluate(() => document.getSelection()?.toString()))
      .toContain('A forest of bones.')
    await page.waitForTimeout(250)
    await expect(effect).toHaveCount(0)
  } finally {
    await app.close()
  }
})
