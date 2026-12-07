import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('opens a CodeMirror 6 code block explicitly and keeps its edits in the document', async() => {
  const { app, filePath, page } = await launchWithMarkdown(
    'Before the block\n\n```ts\nconst count = 1\n```\n\nAfter the block\n',
    { preferences: { language: 'en' } }
  )
  try {
    const code = page.locator('.mu-code-block .mu-codeblock-content')
    const input = page.locator('.cm-inline-block .cm-content')
    await code.click()
    await expect(input).toHaveCount(0)
    await page.keyboard.press('F2')
    await expect(input).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' + 1')
    await expect(input).toHaveText('const count = 1 + 1')
    await expect(code).toHaveText('const count = 1')

    await page.keyboard.press('ControlOrMeta+z')
    await expect(input).toHaveText('const count = 1')
    await page.keyboard.press('ControlOrMeta+Shift+z')
    await expect(input).toHaveText('const count = 1 + 1')

    await page.locator('.cm-inline-block-controls').getByRole('button', { name: 'Apply changes' }).click()
    await expect(input).toHaveCount(0)
    await expect(code).toBeVisible()
    await expect(code).toHaveText('const count = 1 + 1')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('```ts\nconst count = 1 + 1\n```')
  } finally {
    await app.close()
  }
})
