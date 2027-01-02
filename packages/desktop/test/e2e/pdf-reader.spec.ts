import { test, expect } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expectNoRendererErrors, launchElectron, launchWithMarkdown, openProjectFolder, sendIpcToRenderer } from './helpers'

async function samplePdf(app: ElectronApplication, file: string) {
  const data = await app.evaluate(async({ BrowserWindow }) => {
    const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
    try {
      const html = `<!doctype html><meta charset="utf-8"><title>Field notes</title>
        <style>@page{size:A5;margin:18mm} body{font:15pt sans-serif;color:#314b56} h1{color:#186557;border-bottom:2px solid #b79356;padding-bottom:10px}</style>
        <h1>Field notes</h1><p>山间笔记 · Trailmarker</p><a href="https://example.invalid/">Reference</a>
        <h1 style="break-before:page">Autumn trail</h1><p>Silvermaple · Trailmarker</p>`
      await window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      const bytes = await window.webContents.printToPDF({ preferCSSPageSize: true })
      return bytes.toString('base64')
    } finally {
      window.destroy()
    }
  })
  const bytes = Buffer.from(data, 'base64')
  writeFileSync(file, bytes)
  return bytes
}

async function expectReader(page: Page) {
  await expect(page.locator('.pdf-reader iframe.ready:visible')).toHaveCount(1, { timeout: 12000 })
  await expect.poll(() => page.frames().some(frame =>
    frame.url().startsWith('chrome-extension://') && frame.parentFrame()?.url().startsWith('am-pdf://')
  ), { timeout: 12000 }).toBe(true)
}

test('PDF links open a read-only reader, preserve the note and support native text search', async() => {
  const info = test.info()
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown('# Field notes\n\nA walk in autumn.\n', {
    suppressErrorDialog: true, preferences: { language: 'en', showTopFormatToolbar: true },
    windowLayout: { showTabBar: true }
  })
  const name = '山间 笔记 #1.PDF'
  const target = join(dirname(filePath), name)
  try {
    const bytes = await samplePdf(app, target)
    await page.evaluate(({ folder, link }) => window.electron.ipcRenderer.send('mt::format-link-click', {
      data: { href: link }, dirname: folder
    }), { folder: dirname(filePath), link: encodeURIComponent(name) + '#page=2' })
    await expectReader(page)
    const reader = page.locator('.pdf-reader iframe')
    await expect(reader).toHaveAttribute('src', /#page=2$/)
    const address = await reader.getAttribute('src')
    const tab = page.locator('.tabs-container li.active')
    await expect(tab).toContainText(name)
    await expect(tab.locator('.pdf-icon')).toBeVisible()
    await expect(tab.locator('.reading-lock')).toHaveCount(0)
    await expect(page.locator('.document-statistics-trigger')).toHaveCount(0)
    const id = await tab.getAttribute('data-id')
    if (!id || !address) throw new Error('Missing PDF identity')
    const locked = await page.evaluate(async documentId => {
      try {
        await window.electron.ipcRenderer.invoke('mt::set-document-read-only', documentId, false)
        return false
      } catch {
        return true
      }
    }, id)
    expect(locked).toBe(true)
    const menu = await app.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu()
      if (!menu) throw new Error('Missing application menu')
      return ['fileSaveMenuItem', 'fileSaveAsMenuItem', 'fileExportMenuItem', 'file.export-file-png',
        'file.export-file-window-png', 'file.export-file-pdf', 'filePrintMenuItem', 'readOnlyModeMenuItem']
        .map(item => menu.getMenuItemById(item)?.enabled)
    })
    expect(menu).toEqual([false, false, true, false, true, false, false, false])
    await sendIpcToRenderer(app, 'mt::toggle-read-only')
    const viewer = page.frames().find(frame => frame.url().startsWith('chrome-extension://'))
    if (!viewer) throw new Error('Missing Chromium PDF viewer')
    await expect(viewer.locator('viewer-page-selector input')).toHaveValue('2')
    await reader.click({ position: { x: 220, y: 155 } })
    const editorWindow = await app.browserWindow(page)
    await editorWindow.evaluate(win => {
      win.focus()
      const modifiers: Array<'control' | 'meta'> = [process.platform === 'darwin' ? 'meta' : 'control']
      for (const keyCode of ['S', 'F']) {
        win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
        win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
      }
    })
    const search = page.locator('.pdf-find input')
    await expect(search).toBeVisible()
    await search.fill('Silvermaple')
    await expect(page.locator('.pdf-find span')).toHaveText('1 / 1')
    await expect(search).toBeFocused()
    await editorWindow.evaluate(win => {
      const modifiers: Array<'control' | 'meta'> = [process.platform === 'darwin' ? 'meta' : 'control']
      win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers })
      win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers })
    })
    await expect.poll(() => search.evaluate((el: HTMLInputElement) => el.selectionEnd === el.value.length && el.selectionStart === 0)).toBe(true)
    await search.press('Backspace')
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await search.evaluate(async(el: HTMLInputElement) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      el.value = 'shan'
      el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
      await new Promise(resolve => setTimeout(resolve, 250))
      if (document.body.inert || document.activeElement !== el) throw new Error('Interrupted composition')
      el.value = '山间笔记'
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    })
    await expect(page.locator('.pdf-find span')).toHaveText('1 / 1')
    await search.fill('Trailmarker')
    const count = page.locator('.pdf-find span')
    await expect(count).toHaveText(/[12] \/ 2/)
    const first = await count.innerText()
    await search.press('Enter')
    await expect(count).toHaveText(first === '1 / 2' ? '2 / 2' : '1 / 2')
    await search.press('Shift+Enter')
    await expect(count).toHaveText(first)
    await search.fill('Unmatched text')
    await expect(page.locator('.pdf-find span')).toHaveText('0 / 0')
    await search.fill('Autumn trail')
    await expect(page.locator('.pdf-find span')).toHaveText('1 / 1')
    await search.press('Escape')
    await expect(search).toBeHidden()
    await info.attach('PDF reader', { body: await page.screenshot({ scale: 'css' }), contentType: 'image/png' })
    const pdfFrame = page.frames().find(frame => frame.parentFrame() === page.mainFrame() && frame.url() === address)
    if (!pdfFrame) throw new Error('Missing PDF frame')
    await pdfFrame.evaluate(() => { location.href = 'https://example.invalid/blocked' })
    await expect.poll(() => page.frames().some(frame => frame.url().startsWith('https://example.invalid'))).toBe(false)
    await page.locator('.tabs-container li').filter({ hasText: '.md' }).click()
    await expect(page.locator('.mu-editor h1')).toContainText('Field notes')
    await page.evaluate(path => window.electron.ipcRenderer.send('mt::window::drop', [path]), target)
    await expectReader(page)
    await expect(reader).toHaveAttribute('src', address)
    await expect(page.locator('.tabs-container li')).toHaveCount(2)
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save-as')
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
    await expect(page.locator('.print-settings-dialog .el-dialog:visible')).toHaveCount(0)
    expect(readFileSync(target)).toEqual(bytes)
    await sendIpcToRenderer(app, 'mt::editor-close-tab')
    await expect(page.locator('.pdf-reader')).toHaveCount(0)
    await expect(page.locator('.document-statistics-trigger')).toBeVisible()
    await expect(page.locator('.mu-editor h1')).toContainText('Field notes')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('a PDF preview can be pinned, moved into a split and recovered after replacement or deletion', async() => {
  const info = test.info()
  test.setTimeout(65000)
  const folder = info.outputPath('library')
  const { app, page } = await launchElectron([], {
    verifiedStar: true,
    suppressErrorDialog: true, preferences: { language: 'en', openFilesInPreviewMode: true, theme: 'liquid-glass', followSystemTheme: false },
    windowLayout: { showSideBar: true, showTabBar: true }
  })
  const target = join(folder, 'Reader.pdf')
  try {
    mkdirSync(folder, { recursive: true })
    const note = join(folder, 'Notes.md')
    writeFileSync(note, '# Notes\n\nSilvermaple in a second pane.')
    const bytes = await samplePdf(app, target)
    await openProjectFolder(app, page, folder, note)
    const file = page.locator('.tree-wrapper').getByTitle(target, { exact: true })
    await file.click()
    await expectReader(page)
    const tab = page.locator('.tabs-container li').filter({ hasText: 'Reader.pdf' })
    await expect(tab).toHaveClass(/preview/)
    await file.dblclick()
    await expect(tab).not.toHaveClass(/preview/)
    await page.locator('.tree-wrapper').getByTitle(note, { exact: true }).click()
    await expect(page.locator('.mu-editor h1')).toContainText('Notes')
    const id = await tab.getAttribute('data-id')
    if (!id) throw new Error('Missing tab')
    await page.evaluate(tabId => {
      const root = document.querySelector('#app') as Element & {
        __vue_app__: { config: { globalProperties: { $pinia: { _s: Map<string, {
          activePaneId: string
          SPLIT_PANE_WITH_TAB: (options: { tabId: string; targetPaneId: string; side: string }) => void
        }> } } } }
      }
      const editor = root.__vue_app__.config.globalProperties.$pinia._s.get('editor')
      if (!editor) throw new Error('Missing editor')
      editor.SPLIT_PANE_WITH_TAB({ tabId, targetPaneId: editor.activePaneId, side: 'right' })
    }, id)
    await expectReader(page)
    await page.locator('.mu-editor:visible h1').click()
    await expect(page.locator('.editor-pane-slot.inactive .pdf-reader')).toBeVisible()
    await page.locator('.pdf-reader').click({ position: { x: 28, y: 80 } })
    await expect(page.locator('.editor-pane-slot.active .pdf-reader')).toBeVisible()
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'find')
    const input = page.locator('.pdf-find input')
    await input.fill('Silvermaple')
    await expect(page.locator('.pdf-find span')).toHaveText('1 / 1')
    await input.press('Escape')
    await page.evaluate(() => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File(['# Notes'], 'unknown.md', { type: '' }))
      window.dispatchEvent(new DragEvent('dragover', { dataTransfer, cancelable: true }))
    })
    const frame = page.locator('.pdf-reader iframe')
    await expect(frame).toHaveCSS('pointer-events', 'none')
    await expect(frame).toHaveCSS('pointer-events', 'auto')
    const divider = page.locator('.pane-split-divider')
    const bounds = await divider.boundingBox()
    if (!bounds) throw new Error('Missing divider')
    const x = bounds.x + bounds.width / 2
    const y = bounds.y + bounds.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 62, y, { steps: 5 })
    await page.mouse.up()
    await expect.poll(async() => (await divider.boundingBox())?.x).toBeGreaterThan(bounds.x + 20)
    await info.attach('Split reader', { body: await page.screenshot({ scale: 'css' }), contentType: 'image/png' })
    writeFileSync(target, '<html>not a PDF</html>')
    await expect(page.locator('.pdf-message')).toContainText('Check the file', { timeout: 10000 })
    await expect(page.locator('.pdf-reader iframe')).toHaveCount(0)
    unlinkSync(target)
    await expect(page.locator('.pdf-message')).toContainText('deleted', { timeout: 10000 })
    await expect(page.locator('.editor-notifications')).toHaveCount(0)
    writeFileSync(target, bytes)
    await page.locator('.pdf-actions button').first().click()
    await expectReader(page)
    await expect(page.locator('.editor-notifications')).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('closed PDF tabs no longer take space in the reading position cache', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown('# Notes', { windowLayout: { showTabBar: true } })
  try {
    const file = (name: string) => join(dirname(filePath), name + '.pdf')
    const data = await samplePdf(app, file('A'))
    const open = async(name: string) => {
      await page.evaluate(path => window.electron.ipcRenderer.send('mt::open-file', path, {}), file(name))
      await expect(page.locator('.tabs-container li.active')).toHaveText(name + '.pdf')
      await expect(page.locator('.pdf-reader iframe.ready:visible')).toHaveCount(1)
    }
    await open('A')
    const address = await page.locator('.pdf-reader iframe:visible').getAttribute('src')
    if (!address) throw new Error('Missing initial reader')
    for (const name of ['B', 'C']) {
      writeFileSync(file(name), data)
      await open(name)
    }
    await page.locator('.tabs-container li').filter({ hasText: '.md' }).click()
    for (const name of ['B', 'C']) {
      const tab = page.locator('.tabs-container li').filter({ hasText: name + '.pdf' })
      await tab.hover()
      await tab.locator('.close-icon').click()
      await expect(tab).toHaveCount(0)
    }
    writeFileSync(file('D'), data)
    await open('D')
    await open('A')
    await expect(page.locator('.pdf-reader iframe:visible')).toHaveAttribute('src', address)
  } finally {
    await app.close()
  }
})

test('startup and session restoration reopen a PDF without creating an editable buffer', async() => {
  test.setTimeout(60000)
  const info = test.info()
  const target = info.outputPath('first.pdf')
  const profile = info.outputPath('reader-profile')
  const options = { userDataDir: profile, suppressErrorDialog: true,
    preferences: { language: 'en', followSystemTheme: false, theme: 'dark', defaultOpenMode: 'edit' } }
  const seed = await launchElectron([], { suppressErrorDialog: true })
  try {
    await samplePdf(seed.app, target)
  } finally {
    await seed.app.close()
  }
  const first = await launchElectron([target], options)
  try {
    await expectReader(first.page)
    await expect(first.page.locator('.mu-editor:visible, .source-code:visible')).toHaveCount(0)
    const closed = first.page.waitForEvent('close')
    const quit = process.platform === 'darwin' ? null : first.app.waitForEvent('close')
    await first.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
    await closed
    if (quit) await quit
  } finally {
    await first.app.close().catch(() => {})
  }
  const restored = await launchElectron([], options)
  try {
    await expectReader(restored.page)
    await expect(restored.page.locator('.tabs-container li.active')).toHaveAttribute('title', target)
    await expectNoRendererErrors(restored.app)
  } finally {
    await restored.app.close()
  }
})
