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
    await expect(card.locator('.confirm')).toContainText('127.0.0.1')
    expect(prompts).toHaveLength(0)
    await card.locator('.confirm button').click()
    await expect.poll(() => prompts.length).toBe(1)
    await expect(card.locator('.result')).toHaveText('Bonjour')
    await editor.dispatchEvent('scroll')
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    await expect(card.locator('.result')).toBeVisible()
    await expect(card.locator('header select').last().locator('option:checked')).toContainText('简体中文')
    await card.locator('header select').last().selectOption('fr')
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
    await page.keyboard.press('ControlOrMeta+Home')
    await page.keyboard.press('Shift+End')
    await translate()
    await card.getByTitle('Pin').click()
    await page.locator('.source-code .cm-content').click()
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type('!')
    await expect(card).toBeVisible()
    await card.locator('header select').last().selectOption('ja')
    await expect(card.locator('.result')).toHaveText('Bonjour')
    await card.getByText('Replace selection').click()
    await expect(card.getByRole('alert')).toContainText('selection changed')
    await expect.poll(() => getMarkdownContent(page, app)).toContain('Private!')
    await page.keyboard.press('Escape')
    await exitSourceMode(page, app)
    await toggleReadingMode(page)
    await focusEditor(page)
    await translate()
    await expect(card.getByText('Replace selection')).toHaveCount(0)
    await expect(card.getByText('Insert below')).toHaveCount(0)
    await expect(card.getByText('Copy', { exact: true })).toBeVisible()
    await card.getByText('Look up word').click()
    await expect(card.locator('.definition')).toHaveText('Bonjour')
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
  } finally {
    server.closeAllConnections()
    server.close()
    await app.close()
  }
})

test('without a model the user can choose online translation without sending the selection', async() => {
  const { app, page } = await launchWithMarkdown('中文', { preferences: { language: 'en', translationButton: true } })
  try {
    await focusEditor(page)
    await page.locator('.mu-paragraph-content').first().dispatchEvent('pointerup', { button: 0, bubbles: true }, { timeout: 2500 })
    await expect(page.locator('.translation-button')).toBeVisible()
    await page.locator('.translation-button').click()
    const card = page.locator('.translation-card')
    await expect(card.getByRole('alert')).toContainText('AI')
    await expect(card.locator('header select').last().locator('option:checked')).toContainText('English')
    const systemSupported = await page.evaluate(() => 'Translator' in window)
    if (!systemSupported) {
      await card.locator('.tools select').first().selectOption('system')
      await expect(card.getByRole('alert')).toContainText('unavailable')
    }
    await card.locator('.tools select').first().selectOption('memory')
    await expect(card.locator('.confirm')).toContainText('MyMemory')
    await card.getByTitle('Pin').click()
    await page.mouse.click(18, 80)
    await expect(card).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('translation preferences change the default language and disable translation across windows', async() => {
  const { app, page } = await launchWithMarkdown('Hello', { preferences: { language: 'en' } })
  try {
    const opening = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await opening
    await settings.locator('.pref-sidebar').getByRole('button', { name: 'Translation', exact: true }).click()
    await settings.locator('#setting-translationLanguage select').selectOption('ja')
    const service = settings.locator('#setting-translationService select')
    await service.selectOption('ai')
    await expect(settings.locator('#setting-translationModel')).toBeVisible()
    await expect(settings.locator('#setting-translationPrompt')).toBeVisible()
    await service.selectOption('memory')
    await expect(settings.locator('#setting-translationModel')).toHaveCount(0)
    await expect(settings.locator('#setting-translationPrompt')).toHaveCount(0)
    await page.bringToFront()
    await focusEditor(page)
    await clickMenuById(app, 'translateSelectionMenuItem')
    const card = page.locator('.translation-card')
    await expect(card.locator('header select').last()).toHaveValue('ja')
    await expect(card.locator('.confirm')).toContainText('MyMemory')
    await settings.bringToFront()
    await settings.locator('#setting-translationEnabled .el-switch').click()
    await expect(card).toHaveCount(0)
    await page.bringToFront()
    await focusEditor(page)
    await page.keyboard.press(process.platform === 'darwin' ? 'Control+Shift+t' : 'Alt+Shift+t')
    await expect(card).toHaveCount(0)
  } finally {
    await app.close()
  }
})
