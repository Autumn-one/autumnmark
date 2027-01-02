import { runScopeHandlers } from '@codemirror/view'
import { afterEach, describe, expect, it } from 'vitest'
import CodeMirror, { type Editor } from '@/codeMirror'
import { getSourceExtraKeys } from '@/codeMirror/keybindings'

let editor: Editor

function openSource(value: string, indentUnit: number | 'tab') {
  editor = CodeMirror(document.body, { value, indentUnit, extraKeys: getSourceExtraKeys(true) })
}

afterEach(() => {
  editor.destroy()
  document.body.replaceChildren()
})

const press = (key = 'Tab', modifiers: KeyboardEventInit = {}) =>
  runScopeHandlers(editor.view, new KeyboardEvent('keydown', { key, ...modifiers }), 'editor')

describe('source indentation (#44)', () => {
  it.each([1, 2, 3, 4, 'tab'] as const)('inserts a whole %s unit at every caret in one undo step', size => {
    openSource('one\ntwo', size)
    editor.setSelections([0, 1].map(line => ({
      anchor: { line, ch: 1 }, head: { line, ch: 1 }
    })))
    press()
    const unit = size === 'tab' ? '\t' : ' '.repeat(size)
    expect(editor.getValue()).toBe(`o${unit}ne\nt${unit}wo`)
    expect(editor.listSelections().map(range => range.head.ch)).toEqual([1 + unit.length, 1 + unit.length])
    editor.undo()
    expect(editor.getValue()).toBe('one\ntwo')
  })

  it.each([3, 'tab'] as const)('indents selected lines with %s and excludes the trailing line start', size => {
    openSource('one\ntwo\n    three', size)
    editor.setSelection({ line: 2, ch: 0 }, { line: 0, ch: 1 })
    press()
    const unit = size === 'tab' ? '\t' : '   '
    expect(editor.getValue()).toBe(`${unit}one\n${unit}two\n    three`)
    press('Tab', { shiftKey: true })
    expect(editor.getValue()).toBe('one\ntwo\n    three')
    expect(editor.getCursor('anchor')).toEqual({ line: 2, ch: 0 })
    expect(editor.getCursor('head')).toEqual({ line: 0, ch: 1 })
  })

  it.each([4, 'tab'] as const)('removes one %s prefix without converting the rest of the whitespace', size => {
    const text = '\t\tone\n        two\n  \tthree\n\u3000\u3000four\n\u00a0five'
    openSource(text, size)
    editor.execCommand('selectAll')
    press('Tab', { shiftKey: true })
    expect(editor.getValue()).toBe('\tone\n    two\n\tthree\n\u3000\u3000four\n\u00a0five')
    editor.undo()
    expect(editor.getValue()).toBe(text)
  })

  it('deduplicates lines for Mod-[ and consumes a no-op without changing the document', () => {
    openSource('    \u3000text', 2)
    editor.setSelections([5, 6].map(ch => ({
      anchor: { line: 0, ch }, head: { line: 0, ch }
    })))
    press('[', { ctrlKey: true })
    expect(editor.getValue()).toBe('  \u3000text')
    press('Tab', { shiftKey: true })
    const state = editor.view.state
    const handled = press('Tab', { shiftKey: true })
    expect(handled).toBe(true)
    expect(editor.view.state).toBe(state)
    expect(editor.getValue()).toBe('\u3000text')
  })

  it('keeps the current preference across document switches and history restores', () => {
    openSource('one', 2)
    const original = editor.swapDoc(new CodeMirror.Doc('two'))
    editor.setOption('indentUnit', 'tab')
    editor.swapDoc(original)
    editor.setHistory(editor.getHistory())
    press()
    expect(editor.getValue()).toBe('\tone')
    editor.setOption('indentUnit', 3)
    expect(editor.view.state.tabSize).toBe(4)
    press()
    expect(editor.getValue()).toBe('\t   one')
  })

  it('leaves Tab available for focus navigation in read-only mode', () => {
    openSource('    text', 4)
    editor.setOption('readOnly', true)
    const tab = press()
    const shiftTab = press('Tab', { shiftKey: true })
    expect([tab, shiftTab]).toEqual([false, false])
    expect(editor.getValue()).toBe('    text')
  })

  it('leaves the theme CSS editor on its own Tab binding', () => {
    editor = CodeMirror(document.body, { mode: 'css', indentUnit: 2, tabSize: 2 })
    press()
    expect(editor.getValue()).toBe('\t')
    expect(editor.view.state.tabSize).toBe(2)
  })

  it.each([[0, 4], [-1, 4], [NaN, 4], [Infinity, 4], [2.5, 2], [1e9, 16]])('bounds a configured width of %s', (size, width) => {
    openSource('', size)
    press()
    expect(editor.getValue()).toBe(' '.repeat(width))
  })
})
