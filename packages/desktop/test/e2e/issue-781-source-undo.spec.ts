import { expect, test } from '@playwright/test'
import type { Page } from 'playwright'
import type { Editor } from '@/codeMirror'
import {
  launchWithMarkdown,
  waitForMenuReady,
  enterSourceMode,
  sendIpcToRenderer
} from './helpers'

// Issue #781 — Undo/redo while in Source Code mode must act on the CodeMirror
// editor, not the hidden WYSIWYG (muya) engine. The Edit › Undo menu item and
// Cmd/Ctrl+Z both route through `mt::editor-edit-action` → bus `undo`. Before the
// fix only editor.vue subscribed and called muya.undo() (invisible in source
// mode), so undo did nothing. sourceCode.vue now also subscribes and runs
// CodeMirror's `undo`/`redo` command, and editor.vue's handler bails out while
// source mode is active.

const cmValue = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const cm = (
      document.querySelector('.source-code .CodeMirror') as Element & {
        CodeMirror: { getValue(): string }
      }
    ).CodeMirror
    return cm.getValue()
  })

const typeInCm = (page: Page, text: string): Promise<void> =>
  page.evaluate((t) => {
    const cm = (
      document.querySelector('.source-code .CodeMirror') as Element & {
        CodeMirror: {
          focus(): void
          setCursor(p: { line: number; ch: number }): void
          replaceSelection(text: string): void
        }
      }
    ).CodeMirror
    cm.focus()
    cm.setCursor({ line: 0, ch: 'saved baseline'.length })
    cm.replaceSelection(t)
  }, text)

const undo = (app: Parameters<typeof sendIpcToRenderer>[0]): Promise<void> =>
  sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
const redo = (app: Parameters<typeof sendIpcToRenderer>[0]): Promise<void> =>
  sendIpcToRenderer(app, 'mt::editor-edit-action', 'redo')

test.describe('Issue #781 — undo/redo in source code mode', () => {
  test('cold source tabs recover their selection and undo stack after document eviction', async() => {
    const { app, page } = await launchWithMarkdown('saved baseline\n', {
      preferences: { autoSave: false }, windowLayout: { showTabBar: true }
    })
    try {
      await enterSourceMode(page, app)
      const source = page.locator('.source-code .CodeMirror')
      const initial = await cmValue(page)
      await typeInCm(page, ' after')
      const doc = await source.evaluateHandle(node => {
        const cm = (node as HTMLElement & { CodeMirror: Editor }).CodeMirror
        cm.setSelection({ line: 0, ch: 6 }, { line: 0, ch: 1 })
        return cm.getDoc()
      })
      for (let i = 0; i < 10; i++) {
        await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, 'Other ' + i + '\n')
        await expect.poll(() => cmValue(page)).toContain('Other ' + i)
      }
      await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 0)
      await expect.poll(() => cmValue(page)).toContain('saved baseline after')
      expect(await source.evaluate((node, old) => {
        const cm = (node as HTMLElement & { CodeMirror: Editor }).CodeMirror
        return { cold: cm.getDoc() !== old, head: cm.getCursor('head').ch, anchor: cm.getCursor('anchor').ch }
      }, doc)).toEqual({ cold: true, head: 1, anchor: 6 })
      await undo(app)
      await expect.poll(() => cmValue(page)).toBe(initial)
      await redo(app)
      await expect.poll(() => cmValue(page)).toContain('saved baseline after')
    } finally {
      await app.close()
    }
  })

  test('undo reverts a source-mode edit; redo re-applies it', async() => {
    const { app, page } = await launchWithMarkdown('saved baseline\n')
    await waitForMenuReady(app)

    await enterSourceMode(page, app)
    const baseline = await cmValue(page)

    await typeInCm(page, ' SRCKEY')
    expect(await cmValue(page)).toContain('saved baseline SRCKEY')

    await undo(app)
    await expect.poll(() => cmValue(page)).toBe(baseline)

    await redo(app)
    await expect.poll(() => cmValue(page)).toContain('saved baseline SRCKEY')

    await app.close()
  })
})
