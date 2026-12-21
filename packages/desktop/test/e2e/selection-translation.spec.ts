import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import { clickMenuById, enterSourceMode, exitSourceMode, focusEditor, getMarkdownContent, launchWithMarkdown, sendIpcToRenderer, toggleReadingMode } from './helpers'

test('translation edits are explicit, undoable and unavailable in reading mode', async() => {
  const prompts: string[] = []
  const server = createServer(async(req, res) => {
    let body = ''
    for await (const part of req) body += part
    prompts.push(JSON.parse(body).messages[1].content)
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    res.end('data: {"choices":[{"delta":{"content":"Bonjour"}}]}\n\ndata: [DONE]\n\n')
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const profile = { id: 'test', model: 'test', baseUrl: 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    requestType: 'chat-completions', reasoningEffort: '', contextSize: null, outputSize: null, encryptedKey: '' }
  const { app, page } = await launchWithMarkdown('Hello\n\nPrivate', {
    preferences: { language: 'en', theme: 'light' },
    userDataFiles: { 'theme-model.json': JSON.stringify([profile]) }
  })
  try {
    const card = page.locator('.translation-card')
    const translate = async() => {
      await clickMenuById(app, 'translateSelectionMenuItem')
      await expect(card.locator('.result')).toHaveText('Bonjour')
      expect(prompts.at(-1)).toBe('Hello')
    }
    const editor = page.locator('.mu-editor').first()
    await focusEditor(page)
    await sendIpcToRenderer(app, 'mt::show-command-palette')
    await page.locator('.command-palette input.search').pressSequentially('Translate selection')
    await expect(page.locator('.command-palette .command-item')).toHaveCount(1)
    await page.locator('.command-palette .command-item').filter({ hasText: 'Translate selection' }).first().click({ timeout: 4000 })
    await expect.poll(() => prompts.length).toBe(1)
    await expect(card.locator('.result')).toHaveText('Bonjour')
    await editor.dispatchEvent('scroll')
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    await expect(card.locator('.result')).toBeVisible()
    await card.locator('header select').selectOption('fr')
    await expect.poll(() => prompts.length).toBe(2)
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
    for (const action of ['Replace selection', 'Insert below']) {
      await focusEditor(page)
      await translate()
      await expect(card).toContainText(action)
      await card.getByText(action).click()
      await expect(editor).toContainText('Bonjour')
      await page.keyboard.press('ControlOrMeta+z')
      await expect(editor).not.toContainText('Bonjour')
      await expect(editor).toContainText('Hello')
    }
    await enterSourceMode(page, app)
    await page.locator('.source-code .cm-content').click()
    await page.keyboard.press('ControlOrMeta+Home')
    await page.keyboard.press('Shift+End')
    await translate()
    await card.getByText('Replace selection').click()
    await expect.poll(() => getMarkdownContent(page, app)).toContain('Bonjour')
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(() => getMarkdownContent(page, app)).toContain('Hello')
    await exitSourceMode(page, app)
    await toggleReadingMode(page)
    await focusEditor(page)
    await translate()
    await expect(card.locator('footer button')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
  } finally {
    server.closeAllConnections()
    server.close()
    await app.close()
  }
})
