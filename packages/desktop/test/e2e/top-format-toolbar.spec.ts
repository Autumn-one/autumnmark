import { expect, test } from '@playwright/test'
import type { Muya } from '@muyajs/core'
import type * as CodeMirror from '@/codeMirror'
import type { ElectronApplication, Locator, Page } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  clickMenuById, enterSourceMode, expectDisabledFormatToolbar, expectNoRendererErrors, getMarkdownContent, launchElectron,
  launchWithDoc, launchWithMarkdown, sendIpcToRenderer, type LaunchOptions
} from './helpers'

const foldButton = (page: Page) => page.locator('.top-format-fold')
const toolbar = (page: Page) => page.getByRole('group', { name: 'Top formatting toolbar' })
const fontList = (page: Page) => page.getByRole('listbox', { name: 'Font family' })
const collapseButton = (page: Page) => toolbar(page).getByRole('button', { name: 'Collapse formatting toolbar' })

type ContentElement = HTMLElement & {
  __MUYA_BLOCK__: { muya: Muya; text: string; setCursor: (start: number, end: number, update: boolean) => void }
}

async function selectWysiwygText(content: Locator, text: string, length = text.length) {
  await content.click()
  await content.evaluate((element, { text, length }) => {
    const block = (element as ContentElement).__MUYA_BLOCK__
    const offset = block.text.indexOf(text)
    if (offset < 0) throw new Error('Text is outside the content block')
    block.setCursor(offset, offset + length, true)
  }, { text, length })
}

async function selectSourceText(page: Page, text: string, range = { start: 0, end: text.length }) {
  const source = page.locator('.source-code .CodeMirror')
  await expect.poll(() => source.evaluate(element =>
    (element as Element & { CodeMirror?: CodeMirror.Editor }).CodeMirror?.getValue()
  )).toContain(text)
  await source.evaluate((element, { text, range }) => {
    const cm = (element as Element & { CodeMirror?: CodeMirror.Editor }).CodeMirror
    if (!cm) throw new Error('Source editor not initialized')
    const offset = cm.getValue().indexOf(text)
    if (offset < 0) throw new Error('Selected text is outside the source window')
    cm.focus()
    cm.setSelection(cm.posFromIndex(offset + range.start), cm.posFromIndex(offset + range.end))
  }, { text, range })
}

async function launchDraft(markdown: string, preferences: LaunchOptions['preferences'] = {}) {
  const launched = await launchElectron([], { preferences: { language: 'en', ...preferences }, suppressErrorDialog: true })
  const { app, page } = launched
  try {
    // The editor DOM is reused while the main process registers the new tab.
    // An empty paragraph and an enabled toolbar can still belong to the previous tab.
    const previous = await page.evaluate(() => document.querySelector('.document-body')?.getAttribute('data-document-id'))
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, markdown)
    await page.waitForFunction(id => {
      const body = document.querySelector('.document-body:not(.awaiting-mount)')
      const current = body?.getAttribute('data-document-id')
      return !!current && current !== id && current === document.querySelector('.tabs-container > li.active')?.getAttribute('data-id')
    }, previous)
    return launched
  } catch (error) {
    await app.close()
    throw error
  }
}

async function openToolbarSetting(app: ElectronApplication, editor: Page) {
  const opened = app.waitForEvent('window')
  await editor.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
  const settings = await opened
  await settings.locator('.pref-sidebar input').fill('showTopFormatToolbar')
  const option = settings.getByRole('option', { name: /Top formatting toolbar/ })
  await expect(option).toBeVisible()
  await option.click()
  return settings.locator('#setting-showTopFormatToolbar')
}

for (const editorLayout of ['wysiwyg', 'split']) {
  test('cancels slash emoji in an empty paragraph in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('', { editorLayout, language: 'zh-CN' })
    try {
      const editor = page.locator(editorLayout === 'split' ? '.source-code .cm-content' : '.editor-component .mu-paragraph-content')
      await editor.first().click()
      await page.keyboard.type('/')
      await page.keyboard.insertText('表情')
      const search = page.locator('.emoji-picker input')
      await expect(search).toBeFocused()
      await search.fill('点赞')
      await expect(page.locator('.emoji-picker button').first()).toHaveText('👍')
      await search.press('Escape')
      await expect(search).toBeHidden()
      await page.keyboard.type('!')
      await expect.poll(() => getMarkdownContent(page, app)).toContain('/表情!')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('searches slash emoji at the caret in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('Before after\n', { editorLayout, showTopFormatToolbar: false })
    try {
      if (editorLayout === 'split') {
        await selectSourceText(page, 'after', { start: 0, end: 0 })
      } else {
        await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'after', 0)
      }
      const picker = page.locator('.emoji-picker')
      const search = picker.locator('input')
      await page.keyboard.type('/')
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.imeSetComposition', { text: '表情', selectionStart: 2, selectionEnd: 2 })
      await expect(picker).toBeHidden()
      await cdp.send('Input.insertText', { text: '表情' })
      await cdp.detach()
      await expect(search).toBeFocused()
      await search.fill('xyzxyzxyz')
      await expect(picker.getByRole('status')).toHaveText('No matching results')
      await search.fill('火箭')
      await expect(picker.getByRole('option').first()).toHaveText('🚀')
      await search.press('Enter')
      await expect(picker).toBeHidden()
      await page.keyboard.type(' /emoji')
      await expect(search).toBeFocused()
      await search.fill('rocket')
      await picker.getByRole('option').first().click()
      await page.keyboard.type('!')
      await expect.poll(() => getMarkdownContent(page, app)).toContain('Before 🚀 🚀!after')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('inserts emoji and symbols in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('A target B\n', { editorLayout, topFormatToolbarExpanded: true, isHtmlEnabled: false })
    try {
      if (editorLayout === 'split') {
        await selectSourceText(page, 'target')
      } else {
        await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'target')
      }
      const button = toolbar(page).getByRole('button', { name: 'Emoji and symbols' })
      const face = await button.locator('svg').boundingBox()
      const grid = await toolbar(page).locator('.mark-table svg').boundingBox()
      if (!face || !grid) throw new Error('Expected visible emoji and table icons')
      expect(face.width).toBe(grid.width)
      expect(face.height).toBe(grid.height)
      expect(Math.abs(face.y - grid.y)).toBeLessThan(1)
      const panel = page.locator('.symbol-palette')
      const readMarkdown = () => editorLayout === 'split'
        ? getMarkdownContent(page, app)
        : page.locator('.editor-component .mu-content').first().evaluate(element =>
          (element as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
      await button.hover()
      const staged = panel.locator('input')
      await expect(staged).toBeAttached()
      await expect(staged).toBeHidden()
      await expect(staged).not.toBeFocused()
      const inputNode = await staged.elementHandle()
      await button.click()
      await expect(staged).toBeFocused()
      expect(await inputNode.evaluate(input => input === document.activeElement)).toBe(true)
      await inputNode.dispose()
      await panel.getByText('🚀', { exact: true }).click()
      await expect(panel).toBeHidden()
      await expect.poll(readMarkdown).toContain('A 🚀 B')
      await button.click()
      await expect(panel.locator('> div').first()).toContainText('Recently used')
      await expect(panel.locator('> div').first()).toContainText('🚀')
      await panel.getByText('→', { exact: true }).click()
      await expect.poll(readMarkdown).toContain('A 🚀→ B')
      await page.keyboard.press('ControlOrMeta+z')
      await expect.poll(readMarkdown).toContain('A 🚀 B')
      await page.keyboard.type('!')
      await expect.poll(readMarkdown).toContain('A 🚀! B')
      await button.click()
      const search = panel.locator('input')
      await expect(search).toBeFocused()
      await search.fill('👩🏽‍💻')
      await search.press('Enter')
      await expect.poll(readMarkdown).toContain('A 🚀!👩🏽‍💻 B')
      await button.click()
      await expect(panel.locator('section').first().getByText('👩🏽‍💻', { exact: true })).toBeVisible()
      await panel.getByRole('button', { name: 'Arrows', exact: true }).click()
      await expect(panel.getByText('⟹', { exact: true })).toBeVisible()
      await search.fill('无穷大')
      await search.press('Enter')
      await expect.poll(readMarkdown).toContain('A 🚀!👩🏽‍💻∞ B')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('opens a freehand drawing at the caret from the drawing menu in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('LeftRight\n', {
      editorLayout, language: 'zh-CN', topFormatToolbarExpanded: true, embedDrawings: true, newDrawingView: 'dialog'
    })
    try {
      if (editorLayout === 'split') await selectSourceText(page, 'Right', { start: 0, end: 0 })
      else await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'Right', 0)
      const draw = page.locator('.top-format-toolbar').getByRole('button', { name: '绘图', exact: true })
      await draw.click()
      const menu = page.getByRole('menu', { name: '绘图' })
      await expect(menu.getByRole('menuitem', { name: '流程图' })).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(menu.getByRole('menuitem', { name: /手绘图.*Excalidraw/ })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(menu).toBeHidden()
      const popup = page.getByRole('dialog', { name: '内嵌绘图' })
      await expect(popup.locator('canvas.interactive')).toBeVisible()
      await popup.locator('.el-dialog__headerbtn').click()
      await expect(popup).toBeHidden()
      const markdown = await getMarkdownContent(page, app)
      expect(markdown.trim()).toMatch(/^Left!\[内嵌绘图\]\(data:application\/x-excalidraw;.*\)Right$/)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('inserts a custom table from the top toolbar in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('Weekly plan\n\nTail\n', { editorLayout, topFormatToolbarExpanded: true })
    try {
      if (editorLayout === 'split') {
        await selectSourceText(page, 'Weekly')
      } else {
        await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content', { hasText: 'Weekly plan' }), 'Weekly')
      }
      const button = toolbar(page).getByRole('button', { name: 'Table', exact: true })
      const dialog = page.locator('.ag-insert-table-dialog')
      await expect(toolbar(page).getByRole('button', { name: 'Footnote', exact: true })).toBeVisible()
      await button.click()
      await page.locator('.table-palette').getByText('Custom rows and columns…').click()
      await expect(dialog).toBeVisible()
      const inputs = dialog.locator('.el-input-number input')
      await expect(inputs.first()).toHaveValue('4')
      await expect(inputs.last()).toHaveValue('3')
      await inputs.first().fill('3')
      await inputs.last().fill('2')
      await inputs.last().blur()
      await dialog.locator('.el-button--primary').click()
      await expect(dialog).toBeHidden()
      const view = editorLayout === 'split'
        ? page.getByRole('region', { name: 'Markdown preview' })
        : page.locator('.editor-component')
      await expect(view.locator('table tr')).toHaveCount(3)
      await expect(view.locator('table td')).toHaveCount(6)
      await expect(view).toContainText('Weekly plan')
      await expect(view).toContainText('Tail')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('keeps the footnote button visible for older profiles in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('Weekly plan\n', { editorLayout, footnote: false, language: 'zh-CN' })
    try {
      if (editorLayout === 'split') {
        await selectSourceText(page, 'Weekly')
      } else {
        await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content', { hasText: 'Weekly plan' }), 'Weekly')
      }
      await foldButton(page).click()
      const button = page.locator('.top-format-toolbar').getByRole('button', { name: '脚注', exact: true })
      await expect(button).toContainText('脚注')
      await expect(button).toHaveAccessibleDescription('启用并插入脚注')
      await button.click()
      await expect(button).toHaveAccessibleDescription(/^插入脚注( · 当前位置不可用)?$/)
      await page.keyboard.type('Note')
      const readMarkdown = () => editorLayout === 'split'
        ? getMarkdownContent(page, app)
        : page.locator('.editor-component .mu-content').first().evaluate(element =>
          (element as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
      await expect.poll(readMarkdown).toContain('Weekly[^1] plan\n\n[^1]: Note')
      const saved = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
      expect(saved.footnote).toBe(true)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('inserts a footnote after selected text in ' + editorLayout, async() => {
    const { app, page } = await launchDraft('Weekly plan\n\nExisting[^1]\n\n[^1]: First\n', { editorLayout })
    try {
      if (editorLayout === 'split') {
        await selectSourceText(page, 'Weekly')
      } else {
        await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content', { hasText: 'Weekly plan' }), 'Weekly')
      }
      await foldButton(page).click()
      await toolbar(page).getByRole('button', { name: 'Footnote' }).click()
      await page.keyboard.type('Second')
      const readMarkdown = () => editorLayout === 'split'
        ? getMarkdownContent(page, app)
        : page.locator('.editor-component .mu-content').first().evaluate(element =>
          (element as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
      if (editorLayout === 'wysiwyg') {
        await expect(page.locator('.editor-component .mu-footnote')).toHaveCount(2)
        await expect(page.locator('.editor-component .mu-footnote').first()).toContainText('Second')
      }
      await expect.poll(readMarkdown).toContain('Weekly[^2] plan\n\n[^2]: Second')
      await expect.poll(readMarkdown).toContain('[^1]: First')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}

test('remembers both toolbar positions after restarting with the same profile', async() => {
  const first = await launchWithMarkdown('Toolbar\n', { preferences: { language: 'en' } })
  const userDataDir = await first.app.evaluate(({ app }) => app.getPath('userData'))
  try {
    await foldButton(first.page).click()
    await expect(toolbar(first.page)).toBeVisible()
  } finally {
    await first.app.close()
  }
  const second = await launchWithDoc(first.filePath, { userDataDir })
  try {
    await expect(toolbar(second.page)).toBeVisible()
    await collapseButton(second.page).click()
    await expect(foldButton(second.page)).toBeVisible()
  } finally {
    await second.app.close()
  }
  const third = await launchWithDoc(first.filePath, { userDataDir })
  try {
    await expect(foldButton(third.page)).toBeVisible()
    await expect(toolbar(third.page)).toBeHidden()
  } finally {
    await third.app.close()
  }
})

test('the toolbar starts collapsed and its settings switch hides both the controls and arrow', async() => {
  const { app, page } = await launchDraft('Weekly plan\n')
  try {
    await page.locator('.editor-component .mu-paragraph-content', { hasText: 'Weekly plan' }).click()
    const fold = foldButton(page)
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expect(toolbar(page)).toBeHidden()
    await fold.focus()
    await expect(fold).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(toolbar(page)).toBeVisible()
    await expect(fold).toHaveCount(0)
    await expect(collapseButton(page)).toBeFocused()
    await collapseButton(page).press('Enter')
    await expect(toolbar(page)).toBeHidden()
    await expect(fold).toBeFocused()
    await fold.click()

    const preference = await openToolbarSetting(app, page)
    await expect(preference.getByRole('switch')).toBeChecked()
    await preference.locator('.el-switch__core').click()
    await expect(fold).toHaveCount(0)
    await expect(toolbar(page)).toHaveCount(0)
    await preference.locator('.el-switch__core').click()
    await expect(toolbar(page)).toBeVisible()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

const expandedToolbar = { language: 'en', showTopFormatToolbar: true, topFormatToolbarExpanded: true }

async function openPythonTab(page: Page) {
  const path = test.info().outputPath('demo.py')
  await writeFile(path, 'print(42)\n')
  await page.evaluate(file => window.electron.ipcRenderer.send('mt::window::drop', [file]), path)
  await expect(page.locator('.source-code .cm-content')).toBeVisible()
}

async function toolbarLayout(page: Page) {
  return {
    height: await toolbar(page).evaluate(el => el.getBoundingClientRect().height),
    top: await page.locator('.document-body').first().evaluate(el => el.getBoundingClientRect().top)
  }
}

test('keeps the editor in place when switching between Markdown and Python', async() => {
  const { app, page } = await launchWithMarkdown('Hello', {
    preferences: expandedToolbar, windowLayout: { showTabBar: true }
  })
  try {
    const bold = toolbar(page).getByRole('button', { name: 'Bold' })
    await page.locator('.mu-paragraph-content').first().click()
    await expect(bold).toBeEnabled()
    const layout = await toolbarLayout(page)
    await openPythonTab(page)
    await expectDisabledFormatToolbar(page)
    expect(await toolbarLayout(page)).toEqual(layout)
    await collapseButton(page).click()
    await foldButton(page).click()
    await expectDisabledFormatToolbar(page)
    await page.locator('.tabs-container > li', { hasText: 'note.md' }).click()
    await expect(page.locator('.source-code')).toHaveCount(0)
    expect(await toolbarLayout(page)).toEqual(layout)
    await page.locator('.mu-paragraph-content').first().click()
    await expect(bold).toBeEnabled()
  } finally {
    await app.close()
  }
})

test('keeps the toolbar visible with disabled commands on a drawing tab', async() => {
  const { app, page } = await launchWithMarkdown('Hello', {
    preferences: { ...expandedToolbar, newDrawingView: 'tab' }
  })
  try {
    await clickMenuById(app, 'newDrawingMenuItem')
    await expect(page.locator('.drawing-workspace:visible')).toBeVisible()
    await expectDisabledFormatToolbar(page)
  } finally {
    await app.close()
  }
})

test('keeps formatting disabled on read-only Markdown', async() => {
  const path = test.info().outputPath('readonly.md')
  await writeFile(path, 'Hello')
  const { app, page } = await launchElectron(['--read-only', path], { preferences: expandedToolbar })
  try {
    await expect(page.locator('.editor-component')).toContainText('Hello')
    await expectDisabledFormatToolbar(page)
  } finally {
    await app.close()
  }
})

test('keeps the shared toolbar in place across Markdown and Python panes', async() => {
  const { app, page } = await launchWithMarkdown('Hello', {
    preferences: expandedToolbar, windowLayout: { showTabBar: true }
  })
  try {
    await page.locator('.editor-tabs .pane-menu-btn').click({ force: true })
    await page.locator('.pane-actions-menu .split-right-btn').click()
    await expect(page.locator('.editor-pane-slot')).toHaveCount(2)
    await openPythonTab(page)
    await expectDisabledFormatToolbar(page)
    const layout = await toolbarLayout(page)
    await collapseButton(page).click()
    await page.locator('.title-bar .format-toolbar-trigger').click()
    await expectDisabledFormatToolbar(page)
    await page.locator('.mu-paragraph-content:visible').first().click()
    await expect(toolbar(page).getByRole('button', { name: 'Bold' })).toBeEnabled()
    expect(await toolbarLayout(page)).toEqual(layout)
    await page.locator('.top-format-toolbar').evaluate(element => element.setAttribute('data-shared-toolbar', 'yes'))
    await page.locator('.source-code .cm-content').click()
    await expect(page.locator('.top-format-toolbar')).toHaveAttribute('data-shared-toolbar', 'yes')
    await expectDisabledFormatToolbar(page)
    expect(await toolbarLayout(page)).toEqual(layout)
  } finally {
    await app.close()
  }
})

test('reopens the split workspace toolbar from beside the announcements bell', async() => {
  const { app, page } = await launchWithMarkdown('Toolbar in a split workspace\n', {
    preferences: { language: 'en', showTopFormatToolbar: true, topFormatToolbarExpanded: false },
    windowLayout: { showTabBar: true }
  })
  try {
    await page.locator('.editor-tabs .pane-menu-btn').click({ force: true })
    await page.locator('.pane-actions-menu .split-right-btn').click()
    await expect(page.locator('.editor-pane-slot')).toHaveCount(2)
    await expect(toolbar(page)).toBeHidden()
    await expect(foldButton(page)).toHaveCount(0)

    const expand = page.locator('.title-bar').getByRole('button', { name: 'Expand formatting toolbar' })
    await expect(expand).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('.title-bar .format-toolbar-trigger + .announcement-trigger')).toBeVisible()
    await expand.click()
    await expect(toolbar(page)).toBeVisible()
    await expect(expand).toHaveCount(0)

    await collapseButton(page).click()
    await expect(toolbar(page)).toBeHidden()
    await expand.press('Enter')
    await expect(toolbar(page)).toBeVisible()
  } finally {
    await app.close()
  }
})

test('the right-side close button saves the setting and Undo restores the expanded toolbar', async() => {
  const { app, page } = await launchDraft('Weekly plan\n')
  try {
    const directory = await app.evaluate(({ app }) => app.getPath('userData'))
    const toolbarPreference = async() => {
      const saved = JSON.parse(await readFile(join(directory, 'preferences.json'), 'utf8'))
      return saved.showTopFormatToolbar
    }
    const close = toolbar(page).getByRole('button', { name: 'Close formatting toolbar' })
    const undo = page.locator('.format-toolbar-feedback').getByRole('button', { name: 'Undo' })
    await foldButton(page).click()
    await close.press('Enter')
    await expect(page.locator('.top-format-toolbar')).toHaveCount(0)
    await expect(page.getByRole('status').filter({ hasText: 'Top formatting toolbar closed' })).toBeVisible()
    await expect(undo).toBeFocused()
    await expect.poll(toolbarPreference).toBe(false)

    await undo.press('Space')
    await expect(toolbar(page)).toBeVisible()
    await expect(close).toBeFocused()
    await expect(undo).toHaveCount(0)
    await expect(foldButton(page)).toHaveCount(0)
    await expect.poll(toolbarPreference).toBe(true)

    await close.click()
    const preference = await openToolbarSetting(app, page)
    await expect(preference.getByRole('switch')).not.toBeChecked()
    await preference.locator('.el-switch__core').click()
    await expect(toolbar(page)).toBeVisible()
    await expect(undo).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('formats the original WYSIWYG selection when toolbar controls take focus', async() => {
  const { app, page } = await launchDraft('Weekly plan\n')
  try {
    const content = page.locator('.editor-component .mu-paragraph-content', { hasText: 'Weekly plan' })
    await content.click()
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+End')
    await foldButton(page).click()
    const controls = toolbar(page)
    const size = controls.getByRole('textbox', { name: 'Font size' })
    await expect(size).toBeEnabled()
    await size.fill('23.5')
    await size.press('Enter')
    await controls.getByRole('button', { name: 'Colors' }).click()
    await page.getByRole('button', { name: 'Red (#e64340)' }).click()
    await controls.getByRole('combobox', { name: 'Font family' }).click()
    await fontList(page).getByRole('option', { name: 'Serif', exact: true }).click()

    const blockType = controls.getByRole('combobox', { name: 'Block type' })
    await expect(blockType.locator('option[value="pre"]')).toBeDisabled()
    await expect(blockType).toHaveCSS('appearance', 'base-select')
    await blockType.click()
    await blockType.locator('option[value="heading 2"]').click()
    await expect(page.locator('.editor-component h2')).toContainText('Weekly plan')
    await enterSourceMode(page, app)
    await expect.poll(() => getMarkdownContent(page, app)).toContain(
      '## <span style="color:#e64340;font-size:23.5px;font-family:serif">Weekly plan</span>'
    )
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('keeps a mouse selection visible while choosing a font and restores it on Escape or selection', async() => {
  const original = 'Before chosen after\n'
  const { app, page } = await launchDraft(original)
  try {
    await foldButton(page).click()
    const content = page.locator('.editor-component .mu-paragraph-content', { hasText: 'chosen' })
    const family = toolbar(page).getByRole('combobox', { name: 'Font family' })
    const arrow = toolbar(page).locator('.toolbar-font-family .el-select__suffix')
    const nativeSelection = () => page.evaluate(() => {
      const selection = document.getSelection()
      return [selection?.toString(), selection?.direction]
    })
    const highlightedText = () => page.evaluate(() =>
      Array.from(CSS.highlights.get('format-toolbar-selection') ?? [], range => range.toString()))
    const bounds = await content.evaluate(element => {
      const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()
      if (!text?.textContent) throw new Error('Missing paragraph text')
      const start = text.textContent.indexOf('chosen')
      const range = document.createRange()
      range.setStart(text, start)
      range.setEnd(text, start + 'chosen'.length)
      const { left, right, top, bottom } = range.getBoundingClientRect()
      return { left, right, y: (top + bottom) / 2 }
    })
    await page.mouse.move(bounds.right - 0.1, bounds.y)
    await page.mouse.down()
    await page.mouse.move(bounds.left + 0.1, bounds.y, { steps: 10 })
    await page.mouse.up()
    const selected = ['chosen', 'backward']
    await expect.poll(nativeSelection).toEqual(selected)

    await arrow.click()
    await expect(family).toBeFocused()
    await expect(fontList(page)).toBeVisible()
    await expect.poll(highlightedText).toEqual(['chosen'])
    const colors = await content.evaluate(element => [
      getComputedStyle(element, '::selection').backgroundColor,
      getComputedStyle(element, '::highlight(format-toolbar-selection)').backgroundColor
    ])
    expect(colors[1]).toBe(colors[0])
    await family.press('Escape')
    await expect(fontList(page)).toBeHidden()
    await expect(page.locator('.editor-component')).toBeFocused()
    await expect.poll(nativeSelection).toEqual(selected)
    await expect.poll(highlightedText).toEqual([])

    await family.focus()
    await family.press('ArrowDown')
    await family.fill('Mono')
    await expect.poll(highlightedText).toEqual(['chosen'])
    const option = fontList(page).getByRole('option', { name: 'Monospace', exact: true })
    await option.click()
    const styled = content.locator('span[style]')
    await expect(styled).toHaveText('chosen')
    await expect(styled).toHaveCSS('font-family', 'monospace')
    await expect.poll(nativeSelection).toEqual(selected)
    await arrow.click()
    await option.click()
    await expect(page.locator('.editor-component')).toBeFocused()
    await expect.poll(nativeSelection).toEqual(selected)
    await arrow.click()
    await expect(fontList(page)).toBeVisible()
    await content.click({ position: { x: 2, y: 8 } })
    await expect(fontList(page)).toBeHidden()
    await expect.poll(highlightedText).toEqual([])
    await expect.poll(async() => (await nativeSelection())[0]).toBe('')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect(styled).toHaveCount(0)
    await expect(content).toHaveText(original.trimEnd())
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('saves a custom size and a searchable installed font on just the selected text', async() => {
  const original = 'Before chosen after\n'
  const options = { preferences: { language: 'en' }, suppressErrorDialog: true }
  const { app, page, filePath } = await launchWithMarkdown(original, options)
  let font: string
  try {
    font = await page.evaluate(async() => {
      const fonts = (await window.fonts.list()).map(name => name.replace(/^"(.*)"$/, '$1'))
      return fonts.find(name => name.includes(' ')) ?? fonts[0]
    })
    expect(font).toBeTruthy()
    const content = page.locator('.editor-component .mu-paragraph-content', { hasText: 'chosen' })
    await selectWysiwygText(content, 'chosen')
    await foldButton(page).click()
    const family = toolbar(page).getByRole('combobox', { name: 'Font family' })
    await family.fill(font)
    await fontList(page).getByRole('option', { name: font, exact: true }).click()
    const styled = content.locator('span[style]')
    await expect(styled).toHaveText('chosen')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect(styled).toHaveCount(0)
    await selectWysiwygText(content, 'chosen')
    await family.fill(font)
    await fontList(page).getByRole('option', { name: font, exact: true }).click()
    const size = toolbar(page).getByRole('textbox', { name: 'Font size' })
    await size.fill('63.75')
    await size.press('Enter')
    await expect(styled).toHaveText('chosen')
    await expect(styled).toHaveCSS('font-size', '63.75px')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFile(filePath, 'utf8')).toMatch(/Before <span style="font-size:63\.75px;font-family:[^"]+">chosen<\/span> after/)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }

  const reopened = await launchWithDoc(filePath, options)
  try {
    const { page } = reopened
    const content = page.locator('.editor-component .mu-paragraph-content', { hasText: 'chosen' })
    const styled = content.locator('span[style]')
    await expect(styled).toHaveCSS('font-size', '63.75px')
    const familyCss = await page.evaluate(name => {
      const { style } = document.createElement('span')
      style.fontFamily = JSON.stringify(name)
      return style.fontFamily
    }, font)
    await expect(styled).toHaveCSS('font-family', familyCss)
    await selectWysiwygText(content, 'chosen')
    await foldButton(page).click()
    const controls = toolbar(page)
    const size = controls.getByRole('textbox', { name: 'Font size' })
    await expect(size).toHaveValue('63.75px')
    await expect(controls.locator('.toolbar-font-size')).toHaveCSS('opacity', '1')
    await expect(controls.getByText(font, { exact: true })).toBeVisible()
    await size.fill('-3px')
    await size.press('Enter')
    await expect.poll(() => size.evaluate(input => (input as HTMLInputElement).validity.valid)).toBe(false)
    await expect(styled).toHaveCSS('font-size', '63.75px')
    await size.press('Escape')
    await expect(size).toHaveValue('63.75px')
    await size.fill('')
    await size.press('Enter')
    await expect(styled).toHaveText('chosen')
    await expect(styled).toHaveCSS('font-family', familyCss)
    await expect(styled).not.toHaveAttribute('style', /font-size/)

    await selectWysiwygText(content, 'Before', 0)
    await expect(controls.getByText('Font family · Mixed')).toBeVisible()
    await controls.getByRole('combobox', { name: 'Font family' }).click()
    await fontList(page).getByRole('option', { name: 'Default', exact: true }).click()
    await expect(styled).toHaveCount(0)
    await expect(content).toHaveText(original.trimEnd())
    await expectNoRendererErrors(reopened.app)
  } finally {
    await reopened.app.close()
  }
})

test('uses the heading body for inline commands at a WYSIWYG caret', async() => {
  const original = 'Intro\n\n## Weekly plan ##\n\nTail\n'
  const { app, page } = await launchDraft(original)
  try {
    const content = page.locator('.editor-component h2 .mu-atxheading-content')
    const readMarkdown = () => content.evaluate(element => (element as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
    const undo = process.platform === 'darwin' ? 'Meta+z' : 'Control+z'
    await selectWysiwygText(content, 'plan', 0)
    await foldButton(page).click()

    const controls = toolbar(page)
    const bold = controls.getByRole('button', { name: 'Bold' })
    await bold.click()
    await expect.poll(readMarkdown).toBe(original.replace('Weekly plan', '**Weekly plan**'))
    await expect(bold).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press(undo)
    await expect.poll(readMarkdown).toBe(original)

    await selectWysiwygText(content, 'plan', 0)
    const presets = controls.getByRole('button', { name: 'Font size presets' })
    const panel = controls.getByRole('group', { name: 'Font size presets' })
    await presets.click()
    await expect(panel.getByRole('button')).toHaveCount(15)
    await panel.getByRole('button', { name: '18px' }).click()
    await expect(panel).toBeHidden()
    await expect.poll(readMarkdown).toBe(original.replace('Weekly plan', '<span style="font-size:18px">Weekly plan</span>'))
    await presets.click()
    await expect(panel.getByRole('button', { name: '18px' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await presets.click()
    await panel.getByRole('button', { name: 'Default' }).click()
    await expect.poll(readMarkdown).toBe(original)

    await selectWysiwygText(content, 'plan', 0)
    await presets.press('Enter')
    await panel.getByRole('button', { name: 'Large' }).press('Enter')
    await expect.poll(readMarkdown).toBe(original.replace('Weekly plan', '<span style="font-size:1.125em">Weekly plan</span>'))
    await page.keyboard.press(undo)
    await expect.poll(readMarkdown).toBe(original)

    await selectWysiwygText(content, 'plan', 0)
    await controls.getByRole('button', { name: 'Hyperlink' }).click()
    await page.keyboard.insertText('https://example.com')
    await expect.poll(readMarkdown).toBe(original.replace('Weekly plan', '[Weekly plan](https://example.com)'))
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('turns only the selected text into a heading and preserves surrounding bold text', async() => {
  const original = '开头 **甲乙丙丁戊** 结尾\n'
  const { app, page } = await launchDraft(original)
  try {
    const content = page.locator('.editor-component .mu-paragraph-content', { hasText: '甲乙丙丁戊' })
    await content.click()
    await content.evaluate(element => {
      const block = (element as ContentElement).__MUYA_BLOCK__
      const start = block.text.indexOf('丙丁')
      block.setCursor(start + 2, start, true)
    })

    const editor = page.locator('.editor-component')
    const readMarkdown = () => editor.locator('.mu-content').first().evaluate(element =>
      (element as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
    await foldButton(page).click()
    await toolbar(page).getByRole('combobox', { name: 'Block type' }).selectOption('heading 2')
    await expect(editor.locator('h2')).toContainText('丙丁')
    await expect.poll(readMarkdown).toBe('开头 **甲乙**\n\n## **丙丁**\n\n**戊** 结尾\n')

    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect.poll(readMarkdown).toBe(original)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('centers the split-view toolbar arrow and applies commands to the source', async() => {
  const initial = '# Intro\n\n\nFormat me\n\nTail\n'
  const { app, page } = await launchDraft(initial, { editorLayout: 'split', splitSourcePosition: 'left' })
  try {
    const fold = foldButton(page)
    const editor = page.locator('.editor-with-tabs')
    const source = page.locator('.source-code')
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    const divider = page.getByRole('separator', { name: 'Resize split panes' })
    const arrowDistanceFromEditorCenter = async() => {
      const arrowBounds = await fold.boundingBox()
      const editorBounds = await editor.boundingBox()
      if (!arrowBounds || !editorBounds) throw new Error('Split editor or toolbar arrow not visible')
      return Math.abs(arrowBounds.x + arrowBounds.width / 2 - editorBounds.x - editorBounds.width / 2)
    }
    await expect(preview.getByText('Format me', { exact: true })).toBeVisible()
    await expect.poll(arrowDistanceFromEditorCenter).toBeLessThan(2)
    await selectSourceText(page, 'Format me')
    await fold.click()
    await toolbar(page).getByRole('button', { name: 'Bold' }).click()
    await expect(preview.locator('strong', { hasText: 'Format me' })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replace('Format me', '**Format me**'))

    await collapseButton(page).click()
    await sendIpcToRenderer(app, 'mt::user-preference', { splitSourcePosition: 'right' })
    await expect(page.locator('.document-body')).toHaveClass(/source-right/)
    const previousRatio = await divider.getAttribute('aria-valuenow')
    await divider.press('ArrowLeft')
    await expect(divider).not.toHaveAttribute('aria-valuenow', previousRatio ?? '')
    await expect.poll(arrowDistanceFromEditorCenter).toBeLessThan(2)
    await fold.click()

    const size = toolbar(page).getByRole('textbox', { name: 'Font size' })
    await size.fill('17.75pt')
    await size.press('Tab')
    await expect(preview.locator('span[style="font-size:17.75pt"]', { hasText: 'Format me' })).toBeVisible()
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replace('Format me', '**Format me**'))
    await expect(preview.locator('strong', { hasText: 'Format me' })).toBeVisible()

    await selectSourceText(page, 'Format me')
    const family = toolbar(page).getByRole('combobox', { name: 'Font family' })
    await family.click()
    await expect(fontList(page)).toBeVisible()
    await expect(source.locator('.CodeMirror-selected')).toBeVisible()
    await family.press('Escape')
    await expect(source.locator('.CodeMirror .cm-content')).toBeFocused()
    await expect(source.locator('.CodeMirror-selected')).toBeVisible()
    const blockType = toolbar(page).getByRole('combobox', { name: 'Block type' })
    await blockType.selectOption('heading 2')
    await expect(preview.locator('h2', { hasText: 'Format me' })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replace('Format me', '## **Format me**'))
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('formats a source caret’s cell and an explicit substring in split view', async() => {
  const original = '| Full cell | Another cell |\n| --- | --- |\n| First | Second |\n'
  const { app, page } = await launchDraft(original, { editorLayout: 'split' })
  try {
    const readMarkdown = () => getMarkdownContent(page, app)
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    const cell = preview.locator('.mu-table-cell-content', { hasText: 'Full cell' })
    await expect(cell).toBeVisible()
    await selectSourceText(page, 'Full cell', { start: 5, end: 5 })
    await foldButton(page).click()
    const italic = toolbar(page).getByRole('button', { name: 'Italic' })
    await italic.click()
    await expect(cell.locator('em')).toHaveText('Full cell')
    await expect.poll(readMarkdown).toMatch(/^\| \*Full cell\* *\| Another cell \|/)
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect.poll(readMarkdown).toBe(original)

    await selectSourceText(page, 'Full cell', { start: 5, end: 9 })
    await italic.click()
    await expect.poll(readMarkdown).toMatch(/^\| Full \*cell\* *\| Another cell \|/)
    await expect(preview.locator('.mu-table-cell-content').first().locator('em')).toHaveText('cell')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('formats a complete source block inside a partially loaded split document', async() => {
  const markdown = '# First section\n\nLocal target\n\n' + 'Long document paragraph.\n\n'.repeat(6000)
  const { app, page } = await launchDraft(markdown, { editorLayout: 'split' })
  try {
    await expect(page.locator('.document-body')).toHaveClass(/large-file-document/)
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    await expect(preview.getByText('Local target', { exact: true })).toBeVisible()
    await selectSourceText(page, 'Local target')
    await foldButton(page).click()
    await toolbar(page).getByRole('button', { name: 'Italic' }).click()
    await expect(preview.locator('em', { hasText: 'Local target' })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toContain('*Local target*')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('applies headings to the selected range in split view and undoes the source edit together', async() => {
  const original = 'Intro\n\n\nBefore [red blue green](/target) after.\n\nRelated [warm center cool][palette] details.\n\n' +
    'Tail alpha\n\nMiddle\n\nomega end.\n\n[palette]: /reference\n'
  const { app, page } = await launchDraft(original, { editorLayout: 'split' })
  try {
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    const headingType = toolbar(page).getByRole('combobox', { name: 'Block type' })
    const undo = process.platform === 'darwin' ? 'Meta+z' : 'Control+z'
    await expect(preview.getByText('Before', { exact: false }).first()).toBeVisible()
    await selectSourceText(page, 'blue')
    await foldButton(page).click()
    await headingType.selectOption('heading 2')
    await expect(preview.locator('h2').getByRole('link', { name: 'blue', exact: true })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(original.replace(
      'Before [red blue green](/target) after.',
      'Before [red](/target)\n\n## [blue](/target)\n\n[green](/target) after.'
    ))
    await page.keyboard.press(undo)
    await expect.poll(() => getMarkdownContent(page, app)).toBe(original)

    await selectSourceText(page, 'center')
    await headingType.selectOption('heading 2')
    await expect(preview.locator('h2').getByRole('link', { name: 'center', exact: true })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(original.replace(
      'Related [warm center cool][palette] details.',
      'Related [warm][palette]\n\n## [center][palette]\n\n[cool][palette] details.'
    ))
    await page.keyboard.press(undo)
    await expect.poll(() => getMarkdownContent(page, app)).toBe(original)

    await selectSourceText(page, 'alpha\n\nMiddle\n\nomega')
    await headingType.selectOption('heading 3')
    await expect(preview.locator('h3')).toContainText(['alpha', 'Middle', 'omega'])
    await expect.poll(() => getMarkdownContent(page, app)).toBe(original.replace(
      'Tail alpha\n\nMiddle\n\nomega end.',
      'Tail\n\n### alpha\n\n### Middle\n\n### omega\n\nend.'
    ))
    await page.keyboard.press(undo)
    await expect.poll(() => getMarkdownContent(page, app)).toBe(original)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('applies toolbar font, size, and color styles to inline code in WYSIWYG mode', async() => {
  const original = 'Before `inlineCode` after\n'
  const { app, page } = await launchDraft(original)
  try {
    const content = page.locator('.editor-component .mu-paragraph-content', { hasText: 'inlineCode' })
    const code = content.locator('code.mu-inline-rule')
    const defaultCodeFont = await code.evaluate(element => getComputedStyle(element).fontFamily)
    const defaultCodeColor = await code.evaluate(element => getComputedStyle(element).color)

    await selectWysiwygText(content, 'inlineCode')
    await foldButton(page).click()
    const controls = toolbar(page)

    await controls.getByRole('combobox', { name: 'Font family' }).click()
    await fontList(page).getByRole('option', { name: 'Serif', exact: true }).click()
    await expect(code).toHaveCSS('font-family', 'serif')
    await expect(code).toHaveCSS('color', defaultCodeColor)

    const size = controls.getByRole('textbox', { name: 'Font size' })
    await size.fill('26')
    await size.press('Enter')
    await expect(code).toHaveCSS('font-size', '26px')

    await controls.getByRole('button', { name: 'Colors' }).click()
    await page.getByRole('button', { name: 'Red (#e64340)' }).click()
    await expect(code).toHaveCSS('color', 'rgb(230, 67, 64)')

    await enterSourceMode(page, app)
    await expect.poll(() => getMarkdownContent(page, app)).toContain(
      'Before <span style="color:#e64340;font-size:26px;font-family:serif">`inlineCode`</span> after'
    )

    await clickMenuById(app, 'sourceCodeModeMenuItem')
    await selectWysiwygText(content, 'inlineCode')
    await controls.getByRole('combobox', { name: 'Font family' }).click()
    await fontList(page).getByRole('option', { name: 'Default', exact: true }).click()
    await expect(code).toHaveCSS('font-family', defaultCodeFont)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('shows the top toolbar in source code mode and applies formatting, tables, and footnotes', async() => {
  const initial = 'Weekly plan\n\nTail\n'
  const { app, page } = await launchDraft(initial)
  try {
    await enterSourceMode(page, app)
    await expect(page.getByRole('region', { name: 'Markdown preview' })).toHaveCount(0)
    await expect(foldButton(page)).toBeVisible()

    await selectSourceText(page, 'Weekly plan')
    await foldButton(page).click()
    const controls = toolbar(page)
    await expect(controls).toBeVisible()
    await controls.getByRole('button', { name: 'Bold' }).click()
    await expect.poll(() => getMarkdownContent(page, app)).toBe('**Weekly plan**\n\nTail\n')

    const blockType = controls.getByRole('combobox', { name: 'Block type' })
    await blockType.selectOption('heading 2')
    await expect.poll(() => getMarkdownContent(page, app)).toBe('## **Weekly plan**\n\nTail\n')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect.poll(() => getMarkdownContent(page, app)).toBe('**Weekly plan**\n\nTail\n')

    await selectSourceText(page, 'Tail')
    await controls.getByRole('button', { name: 'Footnote', exact: true }).click()
    await page.keyboard.type('Note')
    await expect.poll(() => getMarkdownContent(page, app)).toContain('Tail[^1]\n\n[^1]: Note')

    await selectSourceText(page, 'Weekly plan')
    await controls.getByRole('button', { name: 'Table', exact: true }).click()
    await page.locator('.table-palette').getByText('Custom rows and columns…').click()
    const dialog = page.locator('.ag-insert-table-dialog')
    await expect(dialog).toBeVisible()
    const inputs = dialog.locator('.el-input-number input')
    await inputs.first().fill('2')
    await inputs.last().fill('2')
    await inputs.last().blur()
    await dialog.locator('.el-button--primary').click()
    await expect(dialog).toBeHidden()
    await expect.poll(() => getMarkdownContent(page, app)).toContain('|     |     |\n| --- | --- |\n|     |     |')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const mode of ['wysiwyg', 'source', 'split']) {
  const options = {
    editorLayout: mode === 'split' ? 'split' : 'wysiwyg',
    sourceCodeModeEnabled: mode === 'source',
    topFormatToolbarExpanded: true,
    topFormatToolbarItems: ['inline_code', 'clear', 'table', 'hr']
  } as const
  test('keeps toolbar buttons stable through repeated IME input in a new tab in ' + mode, async() => {
    const { app, page } = await launchDraft('', { ...options, topFormatToolbarItems: [...options.topFormatToolbarItems] })
    try {
      const target = mode === 'wysiwyg' ? page.locator('.editor-component .mu-paragraph-content').first()
        : page.locator('.source-code .cm-content')
      await target.click()
      const table = toolbar(page).locator('.mark-table')
      await expect(table).toBeEnabled()
      const disabledChanges = await table.evaluateHandle(button => {
        // Polling misses transient changes between compositionend and the next selection update.
        const changes: string[] = []
        const observer = new MutationObserver(records => {
          for (const record of records) {
            const reason = button.closest('[data-command]')?.getAttribute('aria-description')
            changes.push(record.oldValue === null ? `disabled: ${reason ?? 'unknown'}` : 'enabled')
          }
        })
        observer.observe(button, { attributeFilter: ['disabled'], attributeOldValue: true })
        return () => {
          observer.disconnect()
          return changes
        }
      })
      const cdp = await page.context().newCDPSession(page)
      for (const [text, character] of [['ni', '你'], ['hao', '好']]) {
        await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
        await expect(table).toBeEnabled()
        await expect(toolbar(page).locator('.mark-clear')).toBeDisabled()
        await cdp.send('Input.insertText', { text: character })
      }
      await cdp.detach()
      await expect(target).toContainText('你好')
      await expect(toolbar(page).locator('.mark-inline_code')).toBeEnabled()
      expect(await disabledChanges.evaluate(stopObserving => stopObserving())).toEqual([])
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('guards toolbar edits during composition and tab changes in ' + mode, async() => {
    const { app, page } = await launchDraft('hello world\n', { ...options, topFormatToolbarItems: [...options.topFormatToolbarItems] })
    try {
      const target = mode === 'wysiwyg' ? page.locator('.editor-component .mu-paragraph-content').first()
        : page.locator('.source-code .cm-content')
      if (mode === 'wysiwyg') {
        await expect(target).toContainText('hello world')
        await target.click()
        await target.evaluate(el => (el as ContentElement).__MUYA_BLOCK__.setCursor(5, 0, true))
      } else {
        await selectSourceText(page, 'hello', { start: 5, end: 0 })
      }
      const code = toolbar(page).locator('.mark-inline_code')
      const table = toolbar(page).locator('.mark-table')
      const read = () => mode === 'wysiwyg'
        ? target.evaluate(el => (el as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
        : getMarkdownContent(page, app)
      await expect(code).toBeEnabled()
      await expect(toolbar(page).locator('.mark-clear')).toBeEnabled()
      await target.dispatchEvent('compositionstart', { data: '' })
      await expect(code).toBeEnabled()
      await expect(table).toBeEnabled()
      await expect(toolbar(page).locator('.mark-clear')).toBeEnabled()
      await code.click()
      await table.click()
      expect((await read()).trim()).toBe('hello world')
      await expect(page.locator('.table-palette')).toHaveCount(0)
      await target.dispatchEvent('compositionend', { data: '' })
      await expect(code).toBeEnabled()
      await code.click()
      await expect.poll(read).toContain('`hello` world')
      await table.click()
      await page.getByRole('button', { name: '3 × 4' }).hover()
      expect(await read()).toContain('`hello` world')
      await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, 'next tab\n')
      await expect(page.locator('.table-palette')).toHaveCount(0)
      await expect.poll(read).toMatch(/^next tab\s*$/)
    } finally {
      await app.close()
    }
  })

  test('disables toolbar on read-only documents in ' + mode, async() => {
    const path = test.info().outputPath('locked.md')
    await writeFile(path, 'Hello')
    const { app, page } = await launchElectron(['--read-only', path], {
      preferences: { ...options, topFormatToolbarItems: [...options.topFormatToolbarItems], language: 'en' }
    })
    try {
      const code = toolbar(page).locator('.mark-inline_code')
      await expect(code).toBeDisabled()
      const command = toolbar(page).locator('[data-command="inline_code"]')
      await expect(command).toHaveAccessibleDescription(/Read-only document/)
      await command.hover()
      await expect(page.locator('.mt-icon-tooltip:visible')).toContainText('Read-only document')
      await expect(toolbar(page).locator('.mark-table')).toBeDisabled()
    } finally {
      await app.close()
    }
  })
}

for (const language of ['en', 'zh-CN']) {
  test('keeps all commands on a single row with overflow in ' + language, async() => {
    const { app, page } = await launchDraft('chosen text\n', {
      language, topFormatToolbarExpanded: true, editorLayout: language === 'en' ? 'wysiwyg' : 'split'
    })
    try {
      await page.locator('.customize-toolbar').click()
      const dialog = page.locator('.toolbar-settings')
      await dialog.getByText(language === 'en' ? 'All commands' : '全部命令', { exact: true }).click()
      await page.keyboard.press('Escape')
      const controls = page.locator('.top-format-controls')
      const height = await controls.evaluate(el => el.clientHeight)
      await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows().find(w => w.isVisible())
        win?.setSize(800, 700)
        win?.webContents.setZoomFactor(1.35)
      })
      const more = controls.locator('.toolbar-more')
      await expect(more).toBeVisible()
      await more.hover()
      await expect(page.locator('.mt-icon-tooltip:visible')).toHaveText(language === 'en' ? 'More commands' : '更多命令')
      await expect(controls.locator('.command-item')).toHaveCount(26)
      expect(await controls.evaluate(el => el.clientHeight)).toBe(height)
      if (language === 'en') await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'chosen')
      else await selectSourceText(page, 'chosen')
      await more.click()
      const panel = controls.locator('.overflow-panel')
      const draw = controls.locator('.mark-diagrams')
      await draw.click()
      await expect(page.locator('.diagram-palette')).toBeInViewport({ ratio: 0.99 })
      await page.keyboard.press('Escape')
      await expect(draw).toBeFocused()
      const extensions = controls.locator('.mark-extensions')
      await extensions.click()
      await expect(page.locator('.extension-palette')).toBeInViewport({ ratio: 0.99 })
      await page.keyboard.press('Escape')
      await expect(extensions).toBeFocused()
      await expect(more).toHaveAttribute('aria-expanded', 'true')
      await expect(panel.locator('.toolbar-font-size')).toBeVisible()
      await panel.locator('.toolbar-font-family .el-select__suffix').click()
      await expect(page.locator('.toolbar-font-family-menu:visible')).toHaveCount(1)
      await page.keyboard.press('Escape')
      await expect(more).toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('Escape')
      await expect(more).toHaveAttribute('aria-expanded', 'false')
      await expect(more).toBeFocused()
      await controls.locator('.mark-strong').click()
      await expect.poll(() => getMarkdownContent(page, app)).toContain('**chosen** text')
    } finally {
      await app.close()
    }
  })
}

test('inserts the previewed grid only on confirmation', async() => {
  const { app, page } = await launchDraft('hello\n', { topFormatToolbarExpanded: true })
  try {
    await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'hello')
    const table = toolbar(page).locator('.mark-table')
    await table.hover()
    const tooltip = page.locator('.mt-icon-tooltip:visible')
    await expect(tooltip).toHaveText(/^Insert Table \(.+\)$/)
    await expect(table.locator('xpath=ancestor-or-self::*[@title]')).toHaveCount(0)
    await table.click()
    await expect(tooltip).toHaveCount(0)
    const cell = page.getByRole('button', { name: '3 × 4' })
    await cell.hover()
    await expect(page.locator('.table-grid .highlighted')).toHaveCount(12)
    await expect(page.locator('.editor-component table')).toHaveCount(0)
    await cell.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('.table-grid .highlighted')).toHaveCount(9)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.locator('.editor-component table tr')).toHaveCount(3)
    await expect(page.locator('.editor-component table td')).toHaveCount(12)
  } finally {
    await app.close()
  }
})

test('reuses text and background colors independently', async() => {
  const { app, page } = await launchDraft('hello world\n', { topFormatToolbarExpanded: true })
  try {
    const content = page.locator('.editor-component .mu-paragraph-content').first()
    await selectWysiwygText(content, 'hello')
    for (const hex of ['#e64340', '#fff3c4']) {
      await toolbar(page).locator('.top-format-color').click()
      await page.locator('.top-format-swatch[aria-label*="' + hex + '"]').click()
    }
    await selectWysiwygText(content, 'world')
    await toolbar(page).getByRole('button', { name: 'Reuse text color' }).click()
    await toolbar(page).getByRole('button', { name: 'Reuse background color' }).click()
    const styled = content.locator('span[style*="background-color"]', { hasText: 'world' }).last()
    await expect(styled).toHaveCSS('color', 'rgb(230, 67, 64)')
    await expect(styled).toHaveCSS('background-color', 'rgb(255, 243, 196)')
  } finally {
    await app.close()
  }
})

test('shows the same ten distinct extension icons in the slash menu and toolbar', async() => {
  const { app, page } = await launchDraft('', { language: 'zh-CN', topFormatToolbarExpanded: true })
  try {
    await page.locator('.editor-component .mu-paragraph-content').first().click()
    await page.keyboard.type('/')
    const labels = ['timeline', 'steps', 'progress', 'gallery', 'compare', 'columns', 'chart', 'kanban', 'quiz', 'inline-spoiler']
    const slash = page.locator('.mu-quick-insert:visible')
    await expect(slash.locator('[data-label="timeline"]')).toHaveCount(1)
    const icons = await slash.evaluate(async(menu, labels) => Promise.all(labels.map(async label => {
      const item = menu.querySelector(`[data-label="${label}"]`)
      const node = item?.querySelector('.icon > i')
      const title = item?.querySelector('.big-title')?.textContent
      if (!node || !title) throw new Error('Missing slash menu entry for ' + label)
      const icon = getComputedStyle(node).backgroundImage
      const url = /^url\("(.+)"\)$/.exec(icon)?.[1]
      if (!url) throw new Error('Missing icon URL for ' + label)
      const image = new Image()
      image.src = url
      await image.decode()
      return { title, icon }
    })), labels)
    expect(new Set(icons.map(item => item.icon)).size).toBe(10)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Backspace')
    await page.getByRole('button', { name: '扩展', exact: true }).click()
    const menu = page.getByRole('menu', { name: '扩展' })
    await expect(menu.getByRole('menuitem')).toHaveText(icons.map(item => item.title))
    expect(await menu.locator('.extension-icon').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).maskImage)))
      .toEqual(icons.map(item => item.icon))
    await page.keyboard.press('End')
    await expect(menu.getByRole('menuitem', { name: '遮挡文字' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect.poll(() => getMarkdownContent(page, app)).toContain('||隐藏文字||')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const mode of ['wysiwyg', 'split', 'source'] as const) {
  const modePreferences = {
    editorLayout: mode === 'split' ? 'split' : 'wysiwyg',
    sourceCodeModeEnabled: mode === 'source',
    topFormatToolbarExpanded: true
  } as const

  test('inserts a timeline from Extensions and preserves surrounding text in ' + mode, async() => {
    const { app, page } = await launchDraft('First\n\nLast\n', modePreferences)
    try {
      if (mode === 'wysiwyg') await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'First')
      else await selectSourceText(page, 'First')
      const extensions = toolbar(page).getByRole('button', { name: 'Extensions', exact: true })
      await extensions.click()
      const menu = page.getByRole('menu', { name: 'Extensions' })
      await expect(menu.getByRole('menuitem')).toHaveCount(10)
      await menu.getByRole('menuitem', { name: 'Timeline' }).click()
      await expect(menu).toBeHidden()
      await expect.poll(() => getMarkdownContent(page, app)).toMatch(/^First\n\n<!-- timeline -->[\s\S]+<!-- \/timeline -->\n\nLast/)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('inserts an editable flowchart from the drawing menu in ' + mode, async() => {
    const { app, page } = await launchDraft('First\n\nLast\n', modePreferences)
    try {
      if (mode === 'wysiwyg') await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'First')
      else await selectSourceText(page, 'First')
      const draw = toolbar(page).getByRole('button', { name: 'Draw', exact: true })
      const menu = page.getByRole('menu', { name: 'Draw' })
      await draw.click()
      await expect(menu.getByRole('menuitem')).toHaveText([
        'Flowchart', 'Freehand drawing Excalidraw', 'Sequence diagram', 'Mermaid', 'PlantUML', 'Vega-Lite'
      ])
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
      await expect(draw).toBeFocused()
      await draw.press('ArrowDown')
      await menu.getByRole('menuitem', { name: 'Flowchart' }).click()
      await expect(menu).toBeHidden()
      const lines = ['a=>start: Start', 'b=>end: End', 'a->b']
      for (const [index, line] of lines.entries()) {
        if (index) await page.keyboard.press('Enter')
        await page.keyboard.insertText(line)
      }
      if (mode === 'wysiwyg') await expect(page.locator('.mu-diagram-preview svg')).toBeVisible()
      const markdown = await getMarkdownContent(page, app)
      expect(markdown.trim()).toBe('First\n\n```flowchart\n' + lines.join('\n') + '\n```\n\nLast')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('formats chemical formulas with superscript/subscript and continuous typing in ' + mode, async() => {
    const { app, page } = await launchDraft('H2O and Fe3+\n', modePreferences)
    try {
      const controls = toolbar(page)
      const sup = controls.getByRole('button', { name: 'Superscript', exact: true })
      const sub = controls.getByRole('button', { name: 'Subscript', exact: true })
      await expect(sup).toBeVisible()
      await expect(sub).toBeVisible()
      await expect(sup.locator('sup')).toHaveText('2')
      await expect(sub.locator('sub')).toHaveText('2')

      const order = await controls.locator('[data-command]').evaluateAll(els =>
        els.map(el => el.getAttribute('data-command'))
      )
      const delIndex = order.indexOf('del')
      expect(order.slice(delIndex, delIndex + 4)).toEqual(['del', 'sup', 'sub', 'inline_code'])

      const content = page.locator('.editor-component .mu-paragraph-content').first()
      const readMarkdown = () => mode === 'wysiwyg'
        ? content.evaluate(el => (el as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
        : getMarkdownContent(page, app)
      const selectRange = async(target: string, range?: { start: number; end: number }) => {
        if (mode === 'wysiwyg') {
          await content.click()
          await content.evaluate((element, { target, range }) => {
            const block = (element as ContentElement).__MUYA_BLOCK__
            const offset = block.text.indexOf(target)
            if (offset < 0) throw new Error(`Missing target ${target} in ${block.text}`)
            const start = offset + (range?.start ?? 0)
            const end = offset + (range?.end ?? target.length)
            block.setCursor(start, end, true)
          }, { target, range })
        } else {
          await selectSourceText(page, target, range ?? { start: 0, end: target.length })
        }
      }

      await selectRange('2')
      await sub.click()
      await expect.poll(readMarkdown).toContain('H<sub>2</sub>O and Fe3+')
      await expect(sub).toHaveAttribute('aria-pressed', 'true')
      await sub.click()
      await expect.poll(readMarkdown).toContain('H2O and Fe3+')
      await expect(sub).toHaveAttribute('aria-pressed', 'false')
      await page.keyboard.press('ControlOrMeta+z')
      await expect.poll(readMarkdown).toContain('H<sub>2</sub>O and Fe3+')

      await selectRange('3+')
      await sup.click()
      await expect.poll(readMarkdown).toContain('H<sub>2</sub>O and Fe<sup>3+</sup>')
      await expect(sup).toHaveAttribute('aria-pressed', 'true')
      await sub.click()
      await expect.poll(readMarkdown).toContain('H<sub>2</sub>O and Fe<sub>3+</sub>')
      await expect(sub).toHaveAttribute('aria-pressed', 'true')
      await expect(sup).toHaveAttribute('aria-pressed', 'false')

      await selectRange('3+', { start: 1, end: 2 })
      await sup.click()
      await expect.poll(readMarkdown).toContain('H<sub>2</sub>O and Fe<sub>3</sub><sup>+</sup>')
      await page.keyboard.press('ControlOrMeta+z')
      await expect.poll(readMarkdown).toContain('H<sub>2</sub>O and Fe<sub>3+</sub>')

      await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '')
      const activeContent = page.locator('.editor-component .mu-paragraph-content').first()
      const readActive = () => mode === 'wysiwyg'
        ? activeContent.evaluate(el => (el as ContentElement).__MUYA_BLOCK__.muya.getMarkdown())
        : getMarkdownContent(page, app)
      if (mode === 'wysiwyg') {
        await activeContent.click()
      } else {
        await page.locator('.source-code .cm-content').click()
      }
      await expect(sub).toBeEnabled()
      await sub.click()
      await page.keyboard.type('2')
      await expect.poll(readActive).toContain('<sub>2</sub>')

      await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '')
      if (mode === 'wysiwyg') {
        await activeContent.click()
      } else {
        await page.locator('.source-code .cm-content').click()
      }
      await page.keyboard.type('SO')
      await sub.click()
      await page.keyboard.type('4')
      await expect.poll(readActive).toContain('SO<sub>4</sub>')
      if (mode === 'wysiwyg') {
        await activeContent.evaluate(el => {
          const block = (el as ContentElement).__MUYA_BLOCK__
          block.setCursor(block.text.length, block.text.length, true)
        })
      } else {
        await page.locator('.source-code .CodeMirror').evaluate(el => {
          const cm = (el as Element & { CodeMirror?: CodeMirror.Editor }).CodeMirror
          if (!cm) throw new Error('Source editor not initialized')
          cm.focus()
          cm.setCursor(cm.posFromIndex(cm.getValue().length))
        })
      }
      await expect(sub).toHaveAttribute('aria-pressed', 'false')
      await sup.click()
      await page.keyboard.type('2-')
      await expect.poll(readActive).toContain('SO<sub>4</sub><sup>2-</sup>')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('disables superscript and subscript when HTML is disabled in ' + mode, async() => {
    const { app, page } = await launchDraft('H2O\n', { ...modePreferences, isHtmlEnabled: false })
    try {
      const controls = toolbar(page)
      if (mode === 'wysiwyg') {
        await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), '2')
      } else {
        await selectSourceText(page, '2')
      }
      await expect(controls.getByRole('button', { name: 'Superscript', exact: true })).toBeDisabled()
      await expect(controls.getByRole('button', { name: 'Subscript', exact: true })).toBeDisabled()
      await expect(controls.locator('[data-command="sup"]')).toHaveAccessibleDescription(/HTML/i)
      await expect(controls.locator('[data-command="sub"]')).toHaveAccessibleDescription(/HTML/i)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}

test('reflows overflow commands cleanly when toggling between extraLarge and compact in a narrow pane', async() => {
  const { app, page } = await launchDraft('chosen text\n', {
    language: 'en',
    topFormatToolbarExpanded: true,
    topFormatToolbarSize: 'extraLarge'
  })
  try {
    const controls = page.locator('.top-format-controls')
    const more = controls.locator('.toolbar-more')
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find(w => w.isVisible())
      win?.setSize(680, 700)
      win?.webContents.setZoomFactor(1.25)
    })
    await expect(more).toBeVisible()
    const extraLargeHeight = await controls.evaluate(el => el.clientHeight)
    await selectWysiwygText(page.locator('.editor-component .mu-paragraph-content').first(), 'chosen')
    await more.click()
    const panel = controls.locator('.overflow-panel')
    await expect(panel).toBeVisible()
    const fontSizeInput = panel.locator('.toolbar-font-size input')
    const fontFamilySelect = panel.locator('.toolbar-font-family')
    await expect(fontSizeInput).toBeInViewport({ ratio: 0.95 })
    await expect(fontFamilySelect).toBeInViewport({ ratio: 0.95 })
    // Verify wrapped font controls in the overflow panel do not oscillate back to the main row.
    await expect(controls.locator('.command-row [data-command="font"]')).toHaveCount(0)
    expect(await controls.evaluate(el => el.clientHeight)).toBe(extraLargeHeight)

    await panel.locator('.toolbar-font-family .el-select__suffix').click()
    await expect(page.locator('.toolbar-font-family-menu:visible')).toHaveCount(1)
    await page.keyboard.press('Escape')

    const overflowedAtExtraLarge = await panel.locator('.command-item').count()
    expect(overflowedAtExtraLarge).toBeGreaterThan(0)

    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', {
      topFormatToolbarSize: 'compact'
    }))
    await expect(page.locator('.top-format-toolbar')).toHaveAttribute('data-size', 'compact')
    await expect.poll(() => panel.locator('.command-item').count()).toBeLessThan(overflowedAtExtraLarge)
    expect(await controls.evaluate(el => el.clientHeight)).toBeLessThan(extraLargeHeight)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
