import { expect, test } from '@playwright/test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ElectronApplication } from 'playwright'
import type { Muya } from '@muyajs/core'
import type CodeMirror from 'codemirror'
import { LARGE_MARKDOWN_BYTES } from '../../src/shared/largeFile'
import { launchElectron, sendIpcToRenderer } from './helpers'

function largeMarkdown(): string {
  const section = '## Section\n\nA **bold** example with `code`.\n\n' +
    '| Key | Value |\n| --- | --- |\n| One | Two |\n\n' + 'Paragraph text '.repeat(96) + '\n\n'
  return '# Beginning\n\n' + section.repeat(Math.ceil(LARGE_MARKDOWN_BYTES / section.length)) + '# Tail marker\n'
}

test('a large Markdown file uses the regular rich editor and saves edits from both ends', async() => {
  const directory = await mkdtemp(path.join(tmpdir(), 'autumnmark-large-file-e2e-'))
  const pathname = path.join(directory, 'large.md')
  const profile = path.join(directory, 'profile')
  const original = largeMarkdown()
  await writeFile(pathname, original)
  let running: ElectronApplication | undefined
  try {
    const first = await launchElectron([pathname], {
      userDataDir: profile, preferences: { language: 'en', autoSave: false }
    })
    running = first.app
    const firstPage = first.page.getByRole('textbox', { name: 'Document', exact: true })
    const heading = firstPage.locator('h1').first()
    const shortcut = process.platform === 'darwin' ? 'Meta' : 'Control'
    await expect(heading).toContainText('Beginning')
    await expect(firstPage.locator('strong').first()).toHaveText('bold')
    await expect(firstPage.locator('code').first()).toHaveText('code')
    await expect(firstPage.locator('table').first()).toBeVisible()
    await heading.click()
    await heading.evaluate(element => {
      const root = element.closest('.mu-container') as (HTMLElement & { __MUYA_BLOCK__?: { muya: Muya } }) | null
      const muya = root?.__MUYA_BLOCK__?.muya
      if (!muya) throw new Error('Expected the ordinary Markdown editor')
      const position = { line: 0, ch: muya.getMarkdown().indexOf('\n') }
      muya.setCursorByOffset({ anchor: position, focus: position })
    })
    await first.page.keyboard.insertText(' first edit')
    const statePath = path.join(profile, 'state', 'application-state.json')
    await expect.poll(async() => {
      const state = JSON.parse(await readFile(statePath, 'utf8'))
      return state.session.windows[0]?.documents[0]?.content.kind
    }).toBe('recovery')
    expect(await readFile(pathname, 'utf8')).toBe(original)
    await first.app.close()
    running = undefined

    const { app, page } = await launchElectron([], { userDataDir: profile })
    running = app
    const richEditor = page.getByRole('textbox', { name: 'Document', exact: true })
    await expect(richEditor.locator('h1').first()).toContainText('Beginning first edit')
    await richEditor.press(`${shortcut}+End`)
    const tail = richEditor.locator('h1').filter({ hasText: 'Tail marker' })
    await expect(tail).toBeInViewport()
    await page.keyboard.insertText(' last edit')
    await expect(tail).toContainText('Tail marker last edit')
    await richEditor.press(`${shortcut}+z`)
    await expect(tail).not.toContainText('last edit')
    await richEditor.press(`${shortcut}+Shift+z`)
    await expect(tail).toContainText('Tail marker last edit')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    const expected = original.replace('# Beginning\n', '# Beginning first edit\n').replace('# Tail marker\n', '# Tail marker last edit\n')
    await expect.poll(async() => (await readFile(pathname, 'utf8')) === expected).toBe(true)
  } finally {
    await running?.close()
    await rm(directory, { recursive: true, force: true })
  }
})

test('the full-file scrollbar keeps its position and the same large file switches to split editing', async() => {
  const directory = await mkdtemp(path.join(tmpdir(), 'autumnmark-large-split-e2e-'))
  const pathname = path.join(directory, 'split.md')
  const original = largeMarkdown()
  await writeFile(pathname, original)
  try {
    const { app, page } = await launchElectron([pathname], { preferences: { language: 'en', autoSave: false } })
    try {
      const editor = page.getByRole('textbox', { name: 'Document', exact: true })
      await expect(editor.locator('h1')).toHaveText(/Beginning/)
      const scrollbar = page.locator('.large-file-scrollbar')
      const position = await scrollbar.evaluate(element => {
        element.scrollTop = element.scrollHeight
        return { top: element.scrollTop, height: element.scrollHeight }
      })
      await expect(editor.locator('h1').filter({ hasText: 'Tail marker' })).toBeInViewport()
      expect(await scrollbar.evaluate(element => ({ top: element.scrollTop, height: element.scrollHeight }))).toEqual(position)

      await sendIpcToRenderer(app, 'mt::user-preference', { editorLayout: 'split' })
      const source = page.locator('.source-code .CodeMirror')
      const preview = page.getByRole('region', { name: 'Markdown preview' })
      await expect(preview.locator('h1').filter({ hasText: 'Tail marker' })).toBeInViewport()
      await source.locator('textarea').focus()
      const shortcut = process.platform === 'darwin' ? 'Meta' : 'Control'
      await page.keyboard.press(`${shortcut}+Home`)
      await expect(preview.locator('h1').filter({ hasText: 'Beginning' })).toBeInViewport()
      await source.evaluate(element => {
        const cm = (element as HTMLElement & { CodeMirror?: CodeMirror.Editor }).CodeMirror
        if (!cm) throw new Error('Expected the standard source editor')
        cm.setCursor({ line: 0, ch: '# Beginning'.length })
      })
      await page.keyboard.insertText(' in split view')
      await expect(preview.locator('h1').filter({ hasText: 'Beginning in split view' })).toBeInViewport()
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      const expected = original.replace('# Beginning\n', '# Beginning in split view\n')
      await expect.poll(async() => (await readFile(pathname, 'utf8')) === expected).toBe(true)
      await sendIpcToRenderer(app, 'mt::user-preference', { editorLayout: 'wysiwyg' })
      await expect(preview).toHaveCount(0)
      await expect(editor.locator('h1').filter({ hasText: 'Beginning in split view' })).toBeInViewport()
    } finally {
      await app.close()
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
