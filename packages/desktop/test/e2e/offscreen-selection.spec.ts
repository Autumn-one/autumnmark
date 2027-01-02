import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import type { Muya } from '@muyajs/core'
import type * as CodeMirror from '@/codeMirror'
import { enterSourceMode, launchWithMarkdown, sendIpcToRenderer, toggleReadingMode } from './helpers'

const preferences = { language: 'en', editorLayout: 'wysiwyg', autoSave: false, autoGuessEncoding: false, copyParagraphNewlines: 'single' }
const markdown = 'First alpha\r\n\r\nSecond beta\r\n\r\n' +
  Array.from({ length: 16000 }, (_, index) => 'Paragraph ' + index + ' with some more text.\r\n\r\n').join('')
const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'

async function recordCopies(page: Page, app: ElectronApplication) {
  await app.evaluate(({ Menu, clipboard }) => {
    clipboard.writeText = async text => { Reflect.set(globalThis, 'cutText', text) }
    Menu.prototype.popup = function(options) {
      Reflect.set(globalThis, 'copyEnabled', this.items.some(item =>
        (item.id?.startsWith('copyMenuItem') || item.label === 'Copy') && item.enabled))
      options?.callback?.()
    }
  })
  // Keep Chromium's native event routing, but give the handlers a private transfer.
  await page.evaluate(() => {
    window.addEventListener('copy', event => {
      const transfer = new DataTransfer()
      Object.defineProperty(event, 'clipboardData', { value: transfer })
      event.preventDefault()
      Reflect.set(window, 'lastCopy', transfer)
    }, true)
  })
  return async(action = 'copy') => {
    await page.evaluate(() => Reflect.deleteProperty(window, 'lastCopy'))
    if (action === 'copy') await page.keyboard.press(modifier + '+c')
    else if (action === 'menu') await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.copy())
    else await sendIpcToRenderer(app, 'mt::editor-edit-action', action)
    await page.waitForFunction(() => Reflect.has(window, 'lastCopy'))
    return page.evaluate(() => {
      const data: DataTransfer = Reflect.get(window, 'lastCopy')
      return { text: data.getData('text/plain'), html: data.getData('text/html') }
    })
  }
}

async function dragTo(page: Page, progress: number, steps = 8) {
  const bar = page.locator('.large-file-scroll-control')
  const track = await bar.boundingBox()
  const thumb = await bar.locator('.large-file-scroll-thumb').boundingBox()
  if (!track || !thumb) throw new Error('Missing scrollbar')
  const x = track.x + track.width / 2
  await page.mouse.move(x, thumb.y + thumb.height / 2)
  await page.mouse.down()
  await page.mouse.move(x, track.y + thumb.height / 2 + (track.height - thumb.height) * progress, { steps })
  await page.mouse.up()
  await expect(page.locator('.document-seeking')).toBeHidden()
}

async function selectBackwards(page: Page) {
  const editor = page.locator('.editor-component[data-virtual-document]')
  await editor.locator('p').first().click()
  await editor.evaluate(el => {
    const [first, second] = el.querySelectorAll('p')
    const start = document.createTreeWalker(first, NodeFilter.SHOW_TEXT).nextNode()
    const end = document.createTreeWalker(second, NodeFilter.SHOW_TEXT).nextNode()
    if (!start || !end) throw new Error('Missing paragraphs')
    document.getSelection()?.setBaseAndExtent(end, 6, start, 6)
  })
  await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toContain('alpha')
  return editor
}

test('a backwards ordinary selection preserves local copy formats after wheel eviction and restores both endpoints', async() => {
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const copy = await recordCopies(page, app)
    const editor = await selectBackwards(page)
    const commands = ['copy', 'copyAlternateNewlines', 'copyAsRich', 'copyAsHtml']
    const before = []
    for (const command of commands) before.push(await copy(command))
    expect(before[0].text).toBe('alpha\nSecond\n')
    expect(before[1].text).toBe('alpha\n\nSecond\n')
    expect(before[2].html).toContain('alpha')
    expect(before[3].text).toContain('<p>')
    await editor.hover()
    for (let i = 0; i < 24; i++) await page.mouse.wheel(0, 720)
    await expect(editor.locator('p').filter({ hasText: 'alpha' })).toHaveCount(0)
    await expect(page.locator('.document-body')).toHaveAttribute('data-offscreen-selection')
    await editor.click({ button: 'right' })
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'copyEnabled'))).toBe(true)
    for (const [index, command] of commands.entries()) expect(await copy(command)).toEqual(before[index])
    await dragTo(page, 0.8)
    await expect(editor.locator('p').first()).toContainText(/Paragraph 1\d{4}/)
    expect(await copy('menu')).toEqual(before[0])
    await dragTo(page, 0)
    await expect(editor.locator('p').first()).toContainText('First alpha')
    await expect.poll(() => page.evaluate(() => document.getSelection()?.anchorNode?.textContent)).toContain('Second')
    await expect(page.locator('.document-body')).not.toHaveAttribute('data-offscreen-selection')
    expect(await copy()).toEqual(before[0])
    await dragTo(page, 0.7)
    await expect(page.locator('.document-body')).toHaveAttribute('data-offscreen-selection')
    await page.keyboard.press('Escape')
    await expect(page.locator('.document-body')).not.toHaveAttribute('data-offscreen-selection')
    expect((await copy()).text).not.toContain('alpha')
  } finally {
    await app.close()
  }
})

test('source copy survives a document swap and a fresh click retires the offscreen range', async() => {
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    await enterSourceMode(page, app)
    const source = page.locator('.source-code .CodeMirror')
    await expect(source).toContainText('First alpha')
    const copy = await recordCopies(page, app)
    await source.evaluate(el => {
      const cm = (el as HTMLElement & { CodeMirror: CodeMirror.Editor }).CodeMirror
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      cm.setSelection(cm.posFromIndex(6), cm.posFromIndex(11))
      if (cm.hasFocus()) throw new Error('The source selection should precede focus')
    })
    await dragTo(page, 0.8)
    await expect.poll(() => source.evaluate(el =>
      (el as HTMLElement & { CodeMirror: CodeMirror.Editor }).CodeMirror.getValue().includes('First alpha'))).toBe(false)
    expect((await copy()).text).toBe('alpha')
    await source.click({ button: 'right' })
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'copyEnabled'))).toBe(true)
    expect((await copy('menu')).text).toBe('alpha')
    await dragTo(page, 0)
    await expect.poll(() => source.evaluate(el =>
      (el as HTMLElement & { CodeMirror: CodeMirror.Editor }).CodeMirror.getSelection())).toBe('alpha')
    await dragTo(page, 0.75)
    await expect(page.locator('.document-body')).toHaveAttribute('data-offscreen-selection')
    await source.click()
    await expect(page.locator('.document-body')).not.toHaveAttribute('data-offscreen-selection')
    expect((await copy()).text).not.toContain('alpha')
  } finally {
    await app.close()
  }
})

test('reading mode keeps the copy command when only the document body has focus', async() => {
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    await toggleReadingMode(page)
    const copy = await recordCopies(page, app)
    const editor = await selectBackwards(page)
    const local = await copy()
    expect(local.text).toContain('alpha')
    await dragTo(page, 0.8)
    await expect(page.locator('.document-body')).toHaveAttribute('data-offscreen-selection')
    await editor.evaluate(el => (el as HTMLElement).blur())
    expect(await copy('menu')).toEqual(local)
    await editor.click({ button: 'right' })
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'copyEnabled'))).toBe(true)
    expect(await copy()).toEqual(local)
  } finally {
    await app.close()
  }
})

test('cutting an offscreen unsaved selection in a memory draft is undoable', async() => {
  const { app, page } = await launchWithMarkdown('Initial tab', { preferences })
  try {
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, markdown.replaceAll('\r\n', '\n'))
    const editor = page.locator('.editor-component[data-virtual-document]')
    const first = editor.locator('p').first()
    await expect(first).toContainText('First alpha')
    await first.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText('unsaved')
    await expect(first).toContainText('alphaunsaved')
    for (let i = 0; i < 7; i++) await page.keyboard.press('Shift+ArrowLeft')
    const copy = await recordCopies(page, app)
    await dragTo(page, 0.8)
    await expect(editor.locator('p').filter({ hasText: 'unsaved' })).toHaveCount(0)
    expect((await copy()).text).toBe('unsaved')
    await page.keyboard.press(modifier + '+x')
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'cutText'))).toBe('unsaved')
    await expect(first).toHaveText('First alpha')
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
    await expect(first).toContainText('alphaunsaved')
  } finally {
    await app.close()
  }
})

test('an unmappable selection is copy-only and never intercepts another input', async() => {
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const copy = await recordCopies(page, app)
    const editor = await selectBackwards(page)
    const original = await copy()
    await editor.locator('.mu-container').evaluate(root => {
      const block = Reflect.get(root, '__MUYA_BLOCK__') as { muya: Muya }
      block.muya.getCursorOffset = () => null
    })
    await dragTo(page, 0.75, 1)
    await expect(page.locator('.document-body')).toHaveAttribute('data-offscreen-selection')
    const first = editor.locator('p').first()
    const before = await first.textContent()
    await page.keyboard.press(modifier + '+x')
    await page.keyboard.press('Delete')
    expect(await copy()).toEqual(original)
    expect(await app.evaluate(() => Reflect.get(globalThis, 'cutText'))).toBeUndefined()
    expect(await first.textContent()).toBe(before)
    const inputCopy = await editor.evaluate(el => {
      const input = el.appendChild(document.createElement('input'))
      input.value = 'a different selection'
      input.select()
      input.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true }))
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/plain', 'nested paste')
      const pasted = input.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
      const typed = input.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', bubbles: true, cancelable: true }))
      input.remove()
      const transfer: DataTransfer = Reflect.get(window, 'lastCopy')
      return { pasted, typed, copied: transfer.getData('text/plain') }
    })
    expect(inputCopy).toEqual({ pasted: true, typed: true, copied: '' })
    await editor.focus()
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('mt::clipboard::read-paste-text')
      ipcMain.handle('mt::clipboard::read-paste-text', () => {
        Reflect.set(globalThis, 'plainPasteRead', true)
        return 'blocked paste'
      })
    })
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'pasteAsPlainText')
    const session = await page.context().newCDPSession(page)
    await session.send('Input.imeSetComposition', { text: '拼音', selectionStart: 2, selectionEnd: 2 })
    await session.send('Input.insertText', { text: '拼音' })
    await session.detach()
    await expect(editor).not.toContainText('拼音')
    expect(await app.evaluate(() => Reflect.get(globalThis, 'plainPasteRead'))).toBeUndefined()
    expect(await copy()).toEqual(original)
    await expect(page.locator('.tabs-container li.unsaved')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('paste as plain text replaces the original offscreen range', async() => {
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('mt::clipboard::read-paste-text')
      ipcMain.handle('mt::clipboard::read-paste-text', () => 'replacement')
    })
    const editor = await selectBackwards(page)
    await dragTo(page, 0.8)
    await expect(page.locator('.document-body')).toHaveAttribute('data-offscreen-selection')
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'pasteAsPlainText')
    await expect(editor.locator('p').first()).toHaveText('First replacement beta')
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
    await expect(editor.locator('p').first()).toHaveText('First alpha')
  } finally {
    await app.close()
  }
})
