import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import { clickMenuById, enterSourceMode, exitSourceMode, expectNoRendererErrors, focusEditor, getMarkdownContent, launchWithMarkdown, sendIpcToRenderer, toggleReadingMode } from './helpers'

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
    const selectedText = () => page.evaluate(() => document.getSelection()?.toString())
    const translate = async() => {
      await clickMenuById(app, 'translateSelectionMenuItem')
      await expect(card.locator('.result')).toHaveText('Bonjour')
      expect(prompts.at(-1)).toBe('Hello')
      await card.click({ position: { x: 9, y: 60 } })
      expect(await selectedText()).toBe('Hello')
      await card.locator('.result').click()
      expect(await selectedText()).toBe('Hello')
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
    await card.getByRole('button', { name: 'Pin', exact: true }).click()
    expect(await selectedText()).toBe('Hello')
    await page.locator('.source-code .cm-content').click()
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type('!')
    await card.locator('.result').click()
    expect(await selectedText()).toBe('')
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
    await card.locator('.definition').click()
    expect(await selectedText()).toBe('Hello')
    const language = card.locator('header select').last()
    const before = await language.inputValue()
    await language.click()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(language).not.toHaveValue(before, { timeout: 1500 })
    await expect(card.locator('.result')).toHaveText('Bonjour')
    expect(await selectedText()).toBe('Hello')
    const word = await card.locator('.result').evaluate(element => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const { left, top, height, width } = range.getBoundingClientRect()
      return { left, y: top + height / 2, width }
    })
    await page.mouse.dblclick(word.left + word.width / 2, word.y)
    expect(await selectedText()).toBe('Bonjour')
    await card.locator('.result').click()
    await page.mouse.move(word.left, word.y)
    await page.mouse.down()
    await page.mouse.move(word.left + word.width / 2, word.y, { steps: 8 })
    await page.mouse.up()
    const partial = await selectedText()
    expect(partial).toBeTruthy()
    expect(partial).not.toBe('Bonjour')
    expect('Bonjour').toContain(partial)
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
  } finally {
    server.closeAllConnections()
    server.close()
    await app.close()
  }
})

test('without a model the user can choose online translation without sending the selection', async() => {
  const { app, page } = await launchWithMarkdown('中文', {
    verifiedStar: true,
    preferences: {
      language: 'en', translationButton: true, theme: 'liquid-glass-light', glassLightColor: '#db78e8',
      titleBarStyle: 'custom', followSystemTheme: false
    }
  })
  try {
    await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'refraction', enabled: true, density: 0 })
    await expect(page.locator('html')).toHaveCSS('--editorBgColor', '#db78e8')
    const stats = page.locator('.document-statistics-trigger')
    await stats.click()
    const floatingColor = await page.locator('.document-statistics-popover').evaluate(el => getComputedStyle(el).backgroundColor)
    await stats.click()
    await focusEditor(page)
    await page.locator('.mu-paragraph-content').first().dispatchEvent('pointerup', { button: 0, bubbles: true }, { timeout: 2500 })
    const button = page.locator('.translation-button')
    await expect(button).toHaveCSS('background-color', floatingColor)
    await expect(button).toHaveCSS('backdrop-filter', /blur/)
    await expect.poll(() => button.evaluate(el => {
      const toolbar = document.querySelector('.mu-format-picker-container')?.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      return !toolbar || rect.left >= toolbar.right || rect.right <= toolbar.left ||
        rect.top >= toolbar.bottom || rect.bottom <= toolbar.top
    })).toBe(true)
    await button.click()
    const card = page.locator('.translation-card')
    await expect(card).toHaveCSS('background-color', floatingColor)
    await expect(card).toHaveCSS('backdrop-filter', /blur/)
    await expect(card.getByRole('alert')).toContainText('AI')
    await expect(card.locator('header select').last().locator('option:checked')).toContainText('English')
    const systemSupported = await page.evaluate(() => 'Translator' in window)
    if (!systemSupported) {
      await card.locator('.tools select').first().selectOption('system')
      await expect(card.getByRole('alert')).toContainText('unavailable')
    }
    await card.locator('.tools select').first().selectOption('memory')
    await expect(card.locator('.confirm')).toContainText('MyMemory')
    await card.getByRole('button', { name: 'Pin', exact: true }).click()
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
    await expect(settings.locator('#translation-language-note')).toContainText('interface language')
    await settings.locator('#setting-translationLanguage .el-select').click()
    await settings.getByRole('option', { name: '日本語' }).click()
    await expect(settings.locator('#translation-language-note')).toContainText('Japanese')
    const service = settings.getByRole('radiogroup', { name: 'Service' })
    await service.getByRole('radio', { name: 'AI model' }).check()
    await expect(settings.locator('#setting-translationModel')).toBeVisible()
    await expect(settings.locator('#setting-translationPrompt')).toBeVisible()
    await expect(settings.locator('#setting-translationModel .el-select')).toContainText('First available model')
    const prompt = settings.locator('#translation-prompt')
    await prompt.fill('Keep names')
    await expect(settings.locator('#setting-translationPrompt output')).toHaveText('10 / 1000')
    await service.getByRole('radio', { name: 'On device' }).check()
    await expect(settings.locator('.service-notice')).toBeVisible()
    await expect(settings.getByRole('link', { name: 'Manage models' })).toHaveCount(0)
    await service.getByRole('radio', { name: 'AI model' }).check()
    await expect(prompt).toHaveValue('Keep names')
    await service.getByRole('radio', { name: 'MyMemory' }).check()
    await expect(settings.locator('.service-notice')).toContainText('MyMemory')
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
    await expect(settings.locator('#translation-button')).toBeDisabled()
    await expect(card).toHaveCount(0)
    await page.bringToFront()
    await focusEditor(page)
    await page.keyboard.press(process.platform === 'darwin' ? 'Control+Shift+t' : 'Alt+Shift+t')
    await expect(card).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('translation settings record shortcuts, protect conflicting bindings and navigate on narrow windows', async() => {
  const { app, page } = await launchWithMarkdown('Hello', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', translationService: 'ai' }, suppressErrorDialog: true
  })
  try {
    const opening = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await opening
    const sidebar = settings.locator('.pref-sidebar')
    await sidebar.getByRole('button', { name: '翻译', exact: true }).click()
    const binding = settings.locator('.edit-binding')
    await expect(binding.locator('kbd').last()).toHaveText('T')
    await settings.locator('#setting-translationLanguage .el-select').click()
    await settings.getByRole('option', { name: 'English' }).click()
    await expect(settings.locator('#translation-language-note')).toContainText('英语')
    await binding.click()
    const dialog = settings.getByRole('dialog', { name: '翻译选中内容' })
    const record = dialog.locator('.record-binding')
    await record.press(process.platform === 'darwin' ? 'Meta+O' : 'Control+O')
    await dialog.getByRole('button', { name: '确定' }).click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(binding.locator('kbd').last()).toHaveText('T')
    await record.press('Alt+Shift+9')
    await dialog.getByRole('button', { name: '确定' }).click()
    await expect(dialog).toBeHidden()
    await expect(binding.locator('kbd').last()).toHaveText('9')
    const shortcut = await settings.evaluate(async() => {
      const bindings = await window.electron.ipcRenderer.invoke('mt::keybinding-get-pref-keybindings')
      return bindings.userKeybindings.get('edit.translate-selection')
    })
    expect(shortcut).toMatch(/\+9$/)
    await settings.getByRole('link', { name: '管理模型' }).click()
    await expect(settings.locator('#setting-aiModels')).toBeVisible()
    const win = await app.browserWindow(settings)
    await win.evaluate(target => target.setContentSize(450, 560))
    await settings.locator('.preference-menu').click()
    await sidebar.getByRole('button', { name: '翻译', exact: true }).click()
    await expect(sidebar).toBeHidden()
    await expect(binding.locator('kbd').last()).toHaveText('9')
    const panel = settings.locator('.pref-translation')
    expect(await panel.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    await settings.getByRole('link', { name: '快捷键', exact: true }).click()
    await expect(settings.locator('[id="setting-keybinding-edit.translate-selection"]')).toBeFocused()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
