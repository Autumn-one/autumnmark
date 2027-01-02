import { readFile, stat } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import {
  clickMenuById, enterSourceMode, expectNoRendererErrors, launchWithMarkdown, placeCaretInEditor, sendIpcToRenderer
} from './helpers'

test('explicit format changes on an existing file survive checkpoint and disk reload', async() => {
  const { app, page, filePath } = await launchWithMarkdown('\uFEFFCafé\n\n', {
    preferences: { autoSave: false, language: 'en' }, suppressErrorDialog: true
  })
  try {
    const choose = async(command: string, option: string) => {
      await sendIpcToRenderer(app, 'mt::execute-command-by-id', command)
      await page.locator('.commands .command-item').getByText(option, { exact: true }).click()
      await expect(page.locator('input.search:visible')).toHaveCount(0)
      await clickMenuById(app, 'fileSaveMenuItem')
    }
    await expect(page.locator('.mu-paragraph-content').first()).toContainText('Café')
    await choose('file.change-encoding', 'UTF-8')
    await expect.poll(async() => (await readFile(filePath)).toString('hex')).toBe('436166c3a90a0a')
    await choose('file.trailing-newline', 'Trim all trailing newlines')
    await expect.poll(() => readFile(filePath, 'utf8')).toBe('Café')
    await choose('file.change-encoding', 'Western (ISO 8859-1)')
    await expect.poll(async() => (await readFile(filePath)).toString('hex')).toBe('436166e9')
    await expect(page.locator('.mu-paragraph-content').first()).toContainText('Café')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const [policy, suffix] of [['Trim all trailing newlines', ''], ['Ensure single newline', '\n']]) {
  test('saving ' + policy + ' allows clean saves and later image edits', async() => {
    const original = 'Start\n\n' + ('paragraph '.repeat(40) + '\n\n').repeat(500) + 'End'
    const { app, page, filePath } = await launchWithMarkdown(original + '\n\n', {
      preferences: { autoSave: false, language: 'en', imageInsertAction: 'embed' },
      windowLayout: { showTabBar: true }, suppressErrorDialog: true
    })
    try {
      const save = async() => {
        await clickMenuById(app, 'fileSaveMenuItem')
        await expect.poll(() => page.evaluate(() => {
          const root = document.querySelector('#app')
          const vue = root && Reflect.get(root, '__vue_app__')
          const file = vue?.config.globalProperties.$pinia._s.get('editor')?.currentFile
          return !!file?.isSaved && !file.largeFileSaving && !file.bufferedViewportStatus
        })).toBe(true)
      }
      await page.locator('.mu-paragraph-content').first().waitFor()
      await sendIpcToRenderer(app, 'mt::execute-command-by-id', 'file.trailing-newline')
      await page.locator('.commands .command-item').getByText(policy, { exact: true }).click()
      await expect(page.locator('input.search:visible')).toHaveCount(0)
      await save()
      await expect.poll(() => readFile(filePath, 'utf8')).toBe(original + suffix)
      const before = await stat(filePath, { bigint: true })
      const response = page.evaluate(() => new Promise<void>(resolve => {
        window.electron.ipcRenderer.on('mt::state::document-saved', () => resolve())
      }))
      await save()
      await response
      const unchanged = await stat(filePath, { bigint: true })
      expect([unchanged.ino, unchanged.mtimeNs]).toEqual([before.ino, before.mtimeNs])

      const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
      const image = '![tiny](data:image/png;base64,' + png + ')'
      await enterSourceMode(page, app)
      await page.locator('.source-code .cm-content').first().click({ position: { x: 5, y: 5 } })
      await page.keyboard.press('ControlOrMeta+Home')
      await page.keyboard.insertText(image + '\n\n')
      await expect(page.locator('.editor-tabs li.unsaved')).toHaveCount(1)
      await save()
      await expect.poll(async() => (await readFile(filePath, 'utf8')).includes(png)).toBe(true)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}

test('copy for AI reads both ends of a paged selection in each view', async() => {
  const body = 'START\n\n' + ('body '.repeat(160) + '\n\n').repeat(1600) + 'END\n'
  const { app, page } = await launchWithMarkdown(body, { suppressErrorDialog: true })
  try {
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('mt::clipboard::write-text')
      ipcMain.handle('mt::clipboard::write-text', (_event, text: string) => {
        const result = [text.length, text.startsWith('START'), text.endsWith('END\n')]
        Reflect.set(globalThis, 'copyResult', result)
        return true
      })
    })
    for (const source of [false, true]) {
      if (source) {
        await enterSourceMode(page, app)
        await page.locator('.source-code .cm-content').first().click({ position: { x: 5, y: 5 } })
      } else {
        await placeCaretInEditor(page)
        await page.keyboard.press('ControlOrMeta+a')
      }
      await page.keyboard.press('ControlOrMeta+a')
      await app.evaluate(() => Reflect.deleteProperty(globalThis, 'copyResult'))
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'copyForAi')
      await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'copyResult'))).toEqual([body.length, true, true])
      await page.keyboard.press('ArrowLeft')
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
