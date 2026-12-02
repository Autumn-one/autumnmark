import { expect, test } from '@playwright/test'
import type CodeMirror from 'codemirror'
import type { ElectronApplication, Page } from 'playwright'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { enterSourceMode, expectNoRendererErrors, getMarkdownContent, launchElectron, sendIpcToRenderer, type LaunchOptions } from './helpers'

const foldButton = (page: Page) => page.locator('.top-format-fold')
const toolbar = (page: Page) => page.getByRole('group', { name: 'Top formatting toolbar' })
const collapseButton = (page: Page) => toolbar(page).getByRole('button', { name: 'Collapse formatting toolbar' })

async function selectSourceText(page: Page, text: string) {
  await page.locator('.source-code .CodeMirror').evaluate((element, selection) => {
    const cm = (element as Element & { CodeMirror?: CodeMirror.Editor }).CodeMirror
    if (!cm) throw new Error('Source editor not initialized')
    const offset = cm.getValue().indexOf(selection)
    if (offset < 0) throw new Error('Selected text is outside the source window')
    cm.focus()
    cm.setSelection(cm.posFromIndex(offset), cm.posFromIndex(offset + selection.length))
  }, text)
}

async function launchDraft(markdown: string, preferences: LaunchOptions['preferences'] = {}) {
  const launched = await launchElectron([], { preferences: { language: 'en', ...preferences }, suppressErrorDialog: true })
  await sendIpcToRenderer(launched.app, 'mt::new-untitled-tab', true, markdown)
  return launched
}

async function openToolbarSetting(app: ElectronApplication, editor: Page) {
  const opened = app.waitForEvent('window')
  await editor.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
  const settings = await opened
  await settings.locator('.pref-sidebar input').fill('showTopFormatToolbar')
  await settings.getByRole('option', { name: 'Editing Top formatting toolbar' }).click()
  return settings.locator('#setting-showTopFormatToolbar')
}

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
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expectNoRendererErrors(app)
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
    await expect(foldButton(page)).toBeVisible()
    await expect(toolbar(page)).toBeHidden()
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
    const size = controls.getByRole('combobox', { name: 'Font size' })
    await expect(size).toBeEnabled()
    await size.focus()
    await size.selectOption('1.125em')
    await controls.getByRole('button', { name: 'Colors' }).click()
    await page.getByRole('button', { name: 'Red (#e64340)' }).click()
    await controls.getByRole('combobox', { name: 'Font family' }).selectOption('serif')

    const blockType = controls.getByRole('combobox', { name: 'Block type' })
    await expect(blockType.locator('option[value="pre"]')).toBeDisabled()
    await blockType.focus()
    await blockType.selectOption('heading 2')
    await expect(page.locator('.editor-component h2')).toContainText('Weekly plan')
    await enterSourceMode(page, app)
    await expect.poll(() => getMarkdownContent(page, app)).toContain(
      '## <span style="color:#e64340;font-size:1.125em;font-family:serif">Weekly plan</span>'
    )
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('writes split-view commands to the source and follows the source pane when it moves', async() => {
  const initial = '# Intro\n\n\nFormat me\n\nTail\n'
  const { app, page } = await launchDraft(initial, { editorLayout: 'split', splitSourcePosition: 'left' })
  try {
    const fold = foldButton(page)
    const source = page.locator('.source-code')
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    const divider = page.getByRole('separator', { name: 'Resize split panes' })
    const arrowDistanceFromSourceCenter = async() => {
      const arrowBounds = await fold.boundingBox()
      const sourceBounds = await source.boundingBox()
      if (!arrowBounds || !sourceBounds) throw new Error('Split editor not visible')
      return Math.abs(arrowBounds.x + arrowBounds.width / 2 - sourceBounds.x - sourceBounds.width / 2)
    }
    await expect(preview.getByText('Format me', { exact: true })).toBeVisible()
    await expect.poll(arrowDistanceFromSourceCenter).toBeLessThan(2)
    await selectSourceText(page, 'Format me')
    await fold.click()
    await toolbar(page).getByRole('button', { name: 'Bold' }).click()
    await expect(preview.locator('strong', { hasText: 'Format me' })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replace('Format me', '**Format me**'))

    await collapseButton(page).click()
    await sendIpcToRenderer(app, 'mt::user-preference', { splitSourcePosition: 'right' })
    await expect(page.locator('.document-body')).toHaveClass(/source-right/)
    await divider.press('ArrowLeft')
    await expect.poll(arrowDistanceFromSourceCenter).toBeLessThan(2)
    await fold.click()

    await toolbar(page).getByRole('combobox', { name: 'Font size' }).selectOption('1.125em')
    await expect(preview.locator('span[style="font-size:1.125em"]', { hasText: 'Format me' })).toBeVisible()
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replace('Format me', '**Format me**'))
    await expect(preview.locator('strong', { hasText: 'Format me' })).toBeVisible()

    await selectSourceText(page, 'Format me')
    const blockType = toolbar(page).getByRole('combobox', { name: 'Block type' })
    await blockType.selectOption('heading 2')
    await expect(preview.locator('h2', { hasText: 'Format me' })).toBeVisible()
    await expect.poll(() => getMarkdownContent(page, app)).toBe(initial.replace('Format me', '## **Format me**'))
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
