import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CodeMirror from '@/codeMirror'
import type { Editor } from '@/codeMirror'
import { Muya } from '@muyajs/core'
import { createSourceFormatToolbar, scheduleToolbarRead } from '@/components/editorWithTabs/sourceFormatToolbar'
import { applyToolbarAction, readToolbarState } from '@/components/editorWithTabs/formatToolbarCommands'

const createRange = document.createRange.bind(document)
const engines: Muya[] = []
const sources: Editor[] = []
beforeEach(() =>
  vi.spyOn(document, 'createRange').mockImplementation(() =>
    Object.assign(createRange(), {
      getBoundingClientRect: () => new DOMRect(),
      getClientRects: () => [] as unknown as DOMRectList
    })
  )
)
afterEach(() => {
  engines.splice(0).forEach((engine) => engine.destroy())
  sources.splice(0).forEach(source => source.destroy())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})
const rendered = (markdown: string) => {
  const host = document.createElement('div')
  document.body.append(host)
  const engine = new Muya(host, { markdown })
  engine.init()
  engines.push(engine)
  return { engine, container: engine.domNode }
}

function select(engine: Muya, a: number, b: number) {
  const ready = engine.setCursorByOffset({ anchor: { line: 0, ch: a }, focus: { line: 0, ch: b } })
  expect(ready).toBe(true)
}

it('coalesces cursor moves and edits while applying commands to the current selection synchronously', async() => {
  const cm = CodeMirror(document.body, { value: 'hello world'.repeat(10) })
  sources.push(cm)
  const toolbar = createSourceFormatToolbar()
  const options = {}
  const init = vi.spyOn(Muya.prototype, 'init')
  let cancel: (() => void) | undefined
  for (let ch = 1; ch <= 40; ch++) {
    cm.setCursor({ line: 0, ch })
    if (ch > 20) cm.replaceSelection('x')
    cancel?.()
    cancel = scheduleToolbarRead(() => toolbar.read(cm, options, undefined))
  }
  await new Promise(requestAnimationFrame)
  expect(init).toHaveBeenCalledTimes(1)
  cm.setSelection({ line: 0, ch: 5 }, { line: 0, ch: 0 })
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'inline_code' })
  expect(cm.getValue()).toMatch(/^`hello` world/)
  expect(init).toHaveBeenCalledTimes(2)
})

it.each([
  ['**<u>hello</u>**', 5, 10, 'hello'],
  ['[<u>hello</u>](url)', 4, 9, 'hello'],
  ['**a <u>hello</u> b**', 7, 12, '**a** hello **b**'],
  ['***hello***', 3, 8, 'hello'],
  ['**<u>hello</u> b**', 5, 10, 'hello **b**'],
  ['**a <u>hello</u>**', 7, 12, '**a** hello'],
  ['**hello**', 5, 3, '**h**el**lo**'],
  ['[**ab** and `cd`](url)', 0, 21, 'ab and cd'],
  ['**hello** world', 2, 7, 'hello world'],
  ['[hello](url)', 2, 4, '[h](url)el[lo](url)']
] as const)('clears only the selected portion of %s in one undo step', (text, a, b, expected) => {
  const { engine } = rendered(text)
  select(engine, a, b)
  applyToolbarAction(engine, { kind: 'format', type: 'clear' }, () => text)
  expect(engine.getMarkdown().trim()).toBe(expected)
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe(text)
})

it.each(['u', 'mark'])('recognizes %s without clearing a collapsed caret', tag => {
  const text = '<' + tag + '>test</' + tag + '>'
  const { engine } = rendered(text)
  select(engine, tag.length + 2, tag.length + 5)
  expect(readToolbarState(engine)?.formats).toContain(tag)
  select(engine, 3, 3)
  expect(readToolbarState(engine)?.explicit).toBe(false)
  applyToolbarAction(engine, { kind: 'format', type: 'clear' }, () => text)
  expect(engine.getMarkdown().trim()).toBe(text)
})

it('inserts a horizontal rule without replacing paragraph text in both editors', () => {
  const { engine } = rendered('hello')
  select(engine, 2, 2)
  expect(readToolbarState(engine)?.hr).toBe(true)
  applyToolbarAction(engine, { kind: 'hr' }, () => 'hello')
  expect(engine.getMarkdown()).toMatch(/hello\s+[-*_]{3}/)
  const cm = CodeMirror(document.body, { value: 'hello' })
  sources.push(cm)
  cm.setCursor({ line: 0, ch: 2 })
  createSourceFormatToolbar().apply(cm, {}, undefined, { kind: 'hr' })
  expect(cm.getValue()).toMatch(/hello\s+[-*_]{3}/)
})

it('preserves source whitespace and skips stale collapsed clear requests', () => {
  const cm = CodeMirror(document.body, { value: '**hello**  ' })
  sources.push(cm)
  const toolbar = createSourceFormatToolbar()
  const options = {}
  cm.setSelection({ line: 0, ch: 5 }, { line: 0, ch: 3 })
  expect(toolbar.read(cm, options, undefined)?.explicit).toBe(true)
  cm.setCursor({ line: 0, ch: 5 })
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'clear' })
  expect(cm.getValue()).toBe('**hello**  ')
  cm.setSelection({ line: 0, ch: 5 }, { line: 0, ch: 3 })
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'clear' })
  expect(cm.getValue()).toBe('**h**el**lo**  ')
})
