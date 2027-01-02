import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import iconv from 'iconv-lite'
import { expectNoRendererErrors, launchWithMarkdown, placeCaretInEditor, sendIpcToRenderer } from './helpers'

test('remembers the format of an untitled draft and converts the saved file without changing tabs', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Original', {
    preferences: { language: 'en', autoSave: false, trimTrailingNewline: 2 }
  })
  try {
    const path = join(dirname(filePath), 'new.md')
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async() => ({ canceled: false, filePath })
    }, path)
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, 'Hello 世界')
    await expect(page.locator('p.mu-paragraph:visible').first()).toHaveText('Hello 世界')
    const trigger = page.locator('.document-statistics-trigger')
    await trigger.click()
    const panel = page.locator('.document-statistics-popover')
    const selector = panel.getByRole('combobox')
    await panel.locator('input[value="encoding"]').check()
    await selector.selectOption('utf8-bom')
    await expect(trigger).toContainText('UTF-8 BOM')
    expect(existsSync(path)).toBe(false)
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect(panel).toContainText('Selection saves changes')
    expect(await readFile(path, 'utf8')).toBe('\uFEFFHello 世界')
    await selector.selectOption('ascii')
    await expect(page.locator('.editor-notifications')).toContainText(/ASCII.*世.*original encoding/)
    await expect(selector).toHaveValue('utf8-bom')
    expect(await readFile(path, 'utf8')).toBe('\uFEFFHello 世界')
    await selector.selectOption('utf8')
    await expect(selector).toHaveValue('utf8')
    await expect(trigger.locator('.encoding-name')).toHaveText('UTF-8')
    expect(await readFile(path, 'utf8')).toBe('Hello 世界')
    expect(await readFile(filePath, 'utf8')).toBe('Original')
  } finally {
    await app.close()
  }
})

test('converts current edits immediately and keeps both the disk and the panel intact on loss', async() => {
  const { app, page, filePath } = await launchWithMarkdown('中文', {
    preferences: { language: 'zh-CN', autoSave: false, trimTrailingNewline: 2 },
    suppressErrorDialog: true
  })
  try {
    const paragraph = page.locator('p.mu-paragraph').first()
    await page.bringToFront()
    await expect(paragraph).toHaveText('中文')
    await placeCaretInEditor(page)
    await page.keyboard.insertText('示例')
    await expect(paragraph).toHaveText('中文示例')
    const trigger = page.locator('.document-statistics-trigger')
    await trigger.click()
    const panel = page.locator('.document-statistics-popover')
    const selector = panel.getByRole('combobox', { name: '文件编码' })
    await expect(selector).toHaveValue('utf8')
    await panel.getByRole('checkbox', { name: '文件编码' }).check()
    await expect(trigger.locator('.encoding-name')).toHaveText('UTF-8')
    await panel.locator('input[value="word"]').uncheck()
    await expect(trigger).toHaveText('UTF-8')
    for (const [value, encoding, addBOM, label] of [
      ['utf16be-bom', 'utf16be', true, 'UTF-16 BE BOM'],
      ['utf8-bom', 'utf8', true, 'UTF-8 BOM'],
      ['gbk', 'gbk', false, 'GBK']
    ] as const) {
      await selector.selectOption(value)
      await expect(trigger).toHaveText(label)
      await expect(selector).toBeEnabled()
      expect(await readFile(filePath)).toEqual(iconv.encode('中文示例', encoding, { addBOM }))
    }
    await selector.selectOption('cp1252')
    await expect(page.locator('.editor-notifications')).toContainText(/Windows 1252.*中.*已保留原编码/)
    await expect(selector).toHaveValue('gbk')
    await expect(trigger).toHaveText('GBK')
    expect(await readFile(filePath)).toEqual(iconv.encode('中文示例', 'gbk'))
    await selector.selectOption('utf8')
    await expect(trigger).toHaveText('UTF-8')
    await expect(page.locator('.editor-notifications')).toHaveCount(0)
    expect(await readFile(filePath, 'utf8')).toBe('中文示例')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('converts all pages when full counts are unavailable', async() => {
  const text = '# Beginning\n\n' + 'A paragraph on the way to the end.\n\n'.repeat(23000) + '# Last\n'
  const { app, page, filePath } = await launchWithMarkdown(text, {
    preferences: { language: 'en', autoSave: false, trimTrailingNewline: 2 }
  })
  try {
    const trigger = page.locator('.document-statistics-trigger')
    await expect(trigger).toHaveAttribute('aria-label', /Full document statistics unavailable/)
    await trigger.click()
    const panel = page.locator('.document-statistics-popover')
    await panel.locator('input[value="encoding"]').check()
    const selector = panel.getByRole('combobox')
    await expect(selector.locator('option[value="ascii"]')).toHaveCount(0)
    await selector.selectOption('utf16le-bom')
    await expect(trigger).toHaveText('UTF-16 LE BOM')
    expect((await readFile(filePath, 'utf16le')) === '\uFEFF' + text).toBe(true)
    await expect(selector).toBeEnabled()
    await selector.selectOption('utf8')
    await expect(trigger).toHaveText('UTF-8')
    expect((await readFile(filePath, 'utf8')) === text).toBe(true)
  } finally {
    await app.close()
  }
})
