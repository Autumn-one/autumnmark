import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { enterSourceMode, getMarkdownContent, launchWithMarkdown, sendIpcToRenderer, setSourceMarkdown } from './helpers'

for (const source of [false, true]) {
  test('restoring protects unsaved edits and is undoable in ' + (source ? 'source mode' : 'Muya'), async() => {
    const { app, page, filePath } = await launchWithMarkdown('Original\r\n', {
      preferences: { language: 'en', autoSave: false },
      windowLayout: { showSideBar: true, showTabBar: true }
    })
    try {
      await setSourceMarkdown(page, app, 'Saved\n')
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      await expect.poll(async() => (await readFile(filePath, 'utf8')).trim()).toBe('Saved')
      await setSourceMarkdown(page, app, 'Unsaved\n')
      if (source) await enterSourceMode(page, app)
      const button = page.locator('.sidebar-footer').getByRole('button', { name: 'History', exact: true })
      const history = page.getByRole('dialog', { name: 'Version history' })
      await button.click()
      await expect(history).toContainText('Before first save')
      await expect(history.locator('.remove .content')).toHaveText('Original')
      await expect(history.locator('.add .content')).toHaveText('Saved')
      await history.getByRole('button', { name: /Before first save/ }).click()
      await expect(history.locator('.remove .content')).toHaveText('Unsaved')
      await history.getByRole('button', { name: 'Version text' }).click()
      await expect(history.locator('pre')).toHaveText('Original')
      await history.getByRole('button', { name: /Compare with current/ }).click()
      await expect(history.locator('.remove .content')).toHaveText('Unsaved')
      await history.getByRole('button', { name: 'Restore', exact: true }).click()
      await history.getByRole('button', { name: 'Confirm restore' }).click()
      await expect(history).toBeHidden()
      const content = page.locator(source ? '.source-code .CodeMirror-code' : '.mu-container .mu-paragraph').first()
      await expect(content).toContainText('Original')
      await content.click()
      await page.keyboard.press('ControlOrMeta+z')
      await expect(content).toContainText('Unsaved')
      await button.click()
      await expect(history.getByRole('button', { name: /Before restore/ })).toHaveAttribute('aria-pressed', 'true')
      await expect(history.getByText('Matches current text')).toBeVisible()
      await expect(history.getByRole('button', { name: 'Restore', exact: true })).toBeDisabled()
      await history.getByRole('button', { name: /Compare with current/ }).click()
      await expect(history.getByText('No differences')).toBeVisible()
      await history.getByRole('button', { name: 'Version text' }).click()
      await expect(history.locator('pre')).toHaveText('Unsaved')
      await history.getByRole('button', { name: 'Open a copy' }).click()
      await expect(history).toBeHidden()
      await expect.poll(() => getMarkdownContent(page, app)).toContain('Unsaved')
      expect((await readFile(filePath, 'utf8')).trim()).toBe('Saved')
    } finally { await app.close() }
  })
}

test('automatic saves are promoted by manual confirmation and disabling history keeps prior versions', async() => {
  const { app, page, filePath } = await launchWithMarkdown('First\n', {
    preferences: { language: 'en', autoSave: true, autoSaveDelay: 1000 },
    windowLayout: { showSideBar: true }
  })
  try {
    const dir = await app.evaluate(({ app }) => app.getPath('userData'))
    const indexPath = join(dir, 'document-history', 'index.json')
    const kinds = async() => {
      const index = JSON.parse(await readFile(indexPath, 'utf8'))
      return Object.values<{ versions: { kind: string }[] }>(index).flatMap(item => item.versions.map(v => v.kind))
    }
    await setSourceMarkdown(page, app, 'Second\n')
    // Startup maintenance can create the index after the first edit.
    await expect.poll(() => existsSync(indexPath)).toBe(true)
    await expect.poll(kinds).toEqual(['baseline', 'auto'])
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(kinds).toEqual(['baseline', 'manual'])
    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await opened
    await settings.getByRole('button', { name: 'Files & saving', exact: true }).click()
    const toggle = settings.locator('#setting-documentHistoryEnabled .el-switch')
    await expect(toggle).toHaveClass(/is-checked/)
    await toggle.click()
    await expect(toggle).not.toHaveClass(/is-checked/)
    await page.bringToFront()
    await page.locator('.mu-container .mu-paragraph').first().click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' edit')
    await expect.poll(async() => (await readFile(filePath, 'utf8')).trim()).toBe('Second edit')
    await page.locator('.sidebar-footer').getByRole('button', { name: 'History', exact: true }).click()
    const history = page.getByRole('dialog', { name: 'Version history' })
    await expect(history.locator('.add .content')).toHaveText('Second')
    await expect(history.getByRole('button', { name: 'Restore', exact: true })).toBeDisabled()
    await history.getByRole('button', { name: 'Close', exact: true }).click()
    expect(await kinds()).toEqual(['baseline', 'manual'])
    await settings.getByRole('button', { name: 'Clear all versions', exact: true }).click()
    expect(await kinds()).toEqual(['baseline', 'manual'])
    await settings.getByRole('dialog').getByRole('button', { name: 'Clear all versions', exact: true }).click()
    await expect.poll(kinds).toEqual([])
  } finally { await app.close() }
})

test('cancelled and failed Save As operations leave history untouched', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Original\n', {
    preferences: { language: 'en', autoSave: false }, windowLayout: { showSideBar: true }
  })
  try {
    await setSourceMarkdown(page, app, 'Changed\n')
    await app.evaluate(({ dialog }, file) => {
      let calls = 0
      dialog.showSaveDialog = async() => {
        calls++
        return { canceled: calls === 1, filePath: file }
      }
    }, join(filePath, 'missing', 'invalid.md'))
    for (let i = 0; i < 2; i++) {
      const idle = page.evaluate(() => new Promise<void>(resolve => {
        const stop = window.electron.ipcRenderer.on('mt::large-file::saving', (_event, _id, saving) => {
          if (saving) return
          stop()
          resolve()
        })
      }))
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save-as')
      await idle
    }
    await page.locator('.sidebar-footer').getByRole('button', { name: 'History', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Version history' })).toContainText('No saved versions')
    const dir = await app.evaluate(({ app }) => app.getPath('userData'))
    const indexPath = join(dir, 'document-history', 'index.json')
    await expect.poll(() => existsSync(indexPath)).toBe(true)
    expect(JSON.parse(await readFile(indexPath, 'utf8'))).toEqual({})
    expect(await readFile(filePath, 'utf8')).toBe('Original\n')
  } finally { await app.close() }
})

test('partial viewports cannot replace a fragment with a full version', async() => {
  const original = 'First\n\n' + 'A paragraph for the next page.\n\n'.repeat(25000)
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: { language: 'en', autoSave: false }, windowLayout: { showSideBar: true }
  })
  try {
    const first = page.locator('.mu-container .mu-paragraph').first()
    await first.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' edit')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(async() => (await readFile(filePath, 'utf8')).startsWith('First edit')).toBe(true)
    await page.locator('.sidebar-footer').getByRole('button', { name: 'History', exact: true }).click()
    const history = page.getByRole('dialog', { name: 'Version history' })
    await expect(history.getByRole('button', { name: 'Restore', exact: true })).toBeDisabled()
    await expect(history.getByRole('button', { name: 'Open a copy' })).toBeEnabled()
    await expect(history.getByRole('button', { name: /Compare with previous/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(history.getByRole('button', { name: /Compare with current/ })).toBeDisabled()
    await expect(history).toContainText('Comparison is too large')
    expect(await history.locator('pre').textContent()).toBe(original.replace('First', 'First edit'))
  } finally { await app.close() }
})

test('version history keeps the empty state and folded changes on one glass surface', async() => {
  const gap = Array.from({ length: 32 }, (_, i) => 'Paragraph ' + i).join('\n\n')
  const original = '开始甲段\n\n' + gap + '\n\nEnd A\n'
  const saved = original.replace('甲', '乙').replace('End A', 'End B')
  const { app, page, filePath } = await launchWithMarkdown(original, {
    verifiedStar: true,
    preferences: {
      language: 'en', autoSave: false, titleBarStyle: 'custom', theme: 'liquid-glass-light',
      glassLightColor: '#db78e8', followSystemTheme: false
    },
    windowLayout: { showSideBar: true }
  })
  try {
    await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'refraction', enabled: true, density: 0 })
    const button = page.locator('.sidebar-footer').getByRole('button', { name: 'History', exact: true })
    const history = page.getByRole('dialog', { name: 'Version history' })
    await button.click()
    await expect(history).toContainText('No saved versions')
    await expect(history).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.34)')
    await expect(history).toHaveCSS('backdrop-filter', /blur\(/)
    const filters = await history.evaluate(el => getComputedStyle(el).backdropFilter)
    expect(filters.match(/drop-shadow/g)?.length ?? 0).toBeLessThan(4)
    await history.getByRole('button', { name: 'Close', exact: true }).click()

    await setSourceMarkdown(page, app, saved)
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(async() => (await readFile(filePath, 'utf8')).trim()).toBe(saved.trim())
    await button.click()
    await expect(history.locator('.add mark')).toHaveText(['乙', 'B'])
    await expect(history.getByRole('navigation')).toHaveCSS('background-color', /\/ 0\.02\)$/)
    await expect(history.locator('.comparison')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await history.getByRole('button', { name: 'Next change' }).click()
    await expect(history.locator('.summary')).toContainText('2 / 2')
    await history.getByRole('button', { name: /unchanged lines/ }).click()
    await expect(history.getByText('Paragraph 16', { exact: true })).toBeVisible()
  } finally { await app.close() }
})
