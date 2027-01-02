import { expect, test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { clickMenuById, expectDisabledFormatToolbar, getMarkdownContent, launchElectron, launchWithMarkdown } from './helpers'

const script = '# comment\n\ndef run():\n    return 42\n'

test('opens Python in source view and preserves indentation across tab switches and save', async() => {
  const path = test.info().outputPath('demo.PY')
  writeFileSync(path, script)
  const { app, page } = await launchWithMarkdown('Hello', { windowLayout: { showTabBar: true } })
  try {
    await page.evaluate(file => window.electron.ipcRenderer.send('mt::window::drop', [file]), path)
    const source = page.locator('.source-code .CodeMirror')
    await expect(source).toBeVisible()
    expect(await getMarkdownContent(page, app)).toContain('    return 42')
    await source.locator('.cm-content').click()
    await page.keyboard.press('ControlOrMeta+Home')
    await page.keyboard.insertText('# added\n')
    await page.locator('.tabs-container > li', { hasText: 'note.md' }).click()
    await expect(source).toHaveCount(0)
    await expect(page.locator('.editor-component')).toContainText('Hello')
    await page.locator('.tabs-container > li', { hasText: 'demo.PY' }).click()
    await expect(source).toBeVisible()
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')).toBe('# added\n' + script)
  } finally {
    await app.close()
  }
})

test('starts a read-only Python file in source view with disabled formatting', async() => {
  const path = test.info().outputPath('demo.py')
  writeFileSync(path, script)
  const { app, page } = await launchElectron(['--read-only', path], { preferences: { topFormatToolbarExpanded: true } })
  try {
    const source = page.locator('.source-code .cm-content')
    await expect(source).toBeVisible()
    await expectDisabledFormatToolbar(page)
    await source.click()
    await page.keyboard.type('changed')
    expect(await getMarkdownContent(page, app)).not.toContain('changed')
  } finally {
    await app.close()
  }
})
