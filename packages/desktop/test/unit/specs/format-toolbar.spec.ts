import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CodeMirror from '@/codeMirror'
import type { Editor } from '@/codeMirror'
import { Muya } from '@muyajs/core'
import { createSourceFormatToolbar, scheduleToolbarRead } from '@/components/editorWithTabs/sourceFormatToolbar'
import { createSourceQuickInsert } from '@/components/editorWithTabs/sourceQuickInsert'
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
const rendered = (markdown: string, options: Partial<ConstructorParameters<typeof Muya>[1]> = {}) => {
  const host = document.createElement('div')
  document.body.append(host)
  const engine = new Muya(host, { markdown, ...options })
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
  ['[hello](url)', 2, 4, '[h](url)el[lo](url)'],
  ['H<sub>2</sub>O', 6, 7, 'H2O'],
  ['Fe<sup>3+</sup>', 7, 9, 'Fe3+'],
  ['Fe<sub>3+</sub>', 8, 9, 'Fe<sub>3</sub>+']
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

it.each(['flowchart', 'sequence', 'mermaid', 'plantuml', 'vega-lite'] as const)(
  'inserts an editable %s block after text in both editors without replacing the selection',
  type => {
    const initial = 'Before\n\nAfter\n'
    const expected = 'Before\n\n```' + type + '\n\n```\n\nAfter\n'
    const action = { kind: 'diagram', type } as const
    const { engine } = rendered(initial)
    select(engine, 1, 4)
    expect(readToolbarState(engine)?.diagrams).toBe(true)
    applyToolbarAction(engine, action, () => initial)
    expect(engine.getMarkdown()).toBe(expected)
    expect(engine.getCursorOffset()?.focus).toEqual({ line: 3, ch: 0 })
    expect(readToolbarState(engine)?.diagrams).toBe(false)
    engine.undo()
    expect(engine.getMarkdown()).toBe(initial)

    const cm = CodeMirror(document.body, { value: initial })
    sources.push(cm)
    cm.setSelection({ line: 0, ch: 4 }, { line: 0, ch: 1 })
    const toolbar = createSourceFormatToolbar()
    toolbar.apply(cm, {}, undefined, action)
    expect(cm.getValue()).toBe(expected)
    expect(cm.getCursor()).toEqual({ line: 3, ch: 0 })
  }
)

it.each(['timeline', 'steps', 'progress', 'gallery', 'compare', 'columns', 'chart', 'kanban', 'quiz'] as const)(
  'inserts the %s template after existing text in both editors as one undo step',
  type => {
    const initial = 'Before\n\nAfter\n'
    const action = { kind: 'extension', type } as const
    const { engine } = rendered(initial)
    select(engine, 1, 4)
    expect(readToolbarState(engine)?.extensions).toBe(true)
    applyToolbarAction(engine, action, () => initial)
    const markdown = engine.getMarkdown()
    expect(markdown.startsWith('Before\n\n<!-- ' + type + ' ')).toBe(true)
    expect(markdown).toMatch(new RegExp('<!-- /' + type + ' -->\\s+After\\n$'))
    engine.undo()
    expect(engine.getMarkdown()).toBe(initial)

    const cm = CodeMirror(document.body, { value: initial })
    sources.push(cm)
    cm.setSelection({ line: 0, ch: 4 }, { line: 0, ch: 1 })
    createSourceFormatToolbar().apply(cm, {}, undefined, action)
    expect(cm.getValue()).toBe(markdown)
    cm.undo()
    expect(cm.getValue()).toBe(initial)
  }
)

it('keeps a gallery outside the surrounding progress block in both editors', () => {
  const progress = '<!-- progress -->\n\n- [x] First\n\nNotes\n\n- [ ] Last\n\n<!-- /progress -->'
  const initial = 'Before\n\n' + progress + '\n\nAfter\n'
  const caret = { line: 6, ch: 2 }
  const action = { kind: 'extension', type: 'gallery' } as const
  const { engine } = rendered(initial)
  expect(engine.setCursorByOffset({ anchor: caret, focus: caret })).toBe(true)
  applyToolbarAction(engine, action, () => initial)
  const markdown = engine.getMarkdown()
  expect(markdown.startsWith('Before\n\n' + progress + '\n\n<!-- gallery columns="3" -->')).toBe(true)
  expect(markdown).toMatch(/<!-- \/gallery -->\s+After\n$/)
  engine.undo()
  expect(engine.getMarkdown()).toBe(initial)

  const cm = CodeMirror(document.body, { value: initial })
  sources.push(cm)
  cm.setCursor(caret)
  createSourceFormatToolbar().apply(cm, {}, undefined, action)
  expect(cm.getValue()).toBe(markdown)
  cm.undo()
  expect(cm.getValue()).toBe(initial)
})

it.each(['gallery', 'fold', 'tabs'])('inserts /%s after the progress closing marker in one source edit', kind => {
  const initial = `<!-- progress -->\n\n- [x] First\n- [ ] Last\n\n/${kind}\n\n\n\n<!-- /progress -->\n\nAfter\n`
  const cm = CodeMirror(document.body, { value: initial })
  sources.push(cm)
  cm.setCursor({ line: 5, ch: kind.length + 1 })
  cm.focus()
  const quickInsert = createSourceQuickInsert(cm, createSourceFormatToolbar(), () => ({ options: {} }))
  const scrollIntoView = HTMLElement.prototype.scrollIntoView
  HTMLElement.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  try {
    quickInsert.compositionEnd(kind)
    quickInsert.keydown(new KeyboardEvent('keydown', { key: 'Enter' }))
    const inserted = cm.getValue()
    const opener = kind === 'gallery' ? 'gallery columns="3"' : kind
    expect(inserted).toContain(`<!-- /progress -->\n\n<!-- ${opener} -->`)
    expect(inserted).not.toContain(`\n/${kind}\n`)
    expect(inserted).toMatch(new RegExp(`<!-- /${kind} -->\\s+After\\n$`))
    expect(rendered(inserted).container.querySelector('.mu-progress-count')?.textContent).toBe('1 / 2')
    if (kind === 'gallery') expect(cm.getLine(cm.getCursor().line - 2)).toBe('<!-- /gallery -->')
    cm.undo()
    expect(cm.getValue()).toBe(initial)
    cm.execCommand('redo')
    expect(cm.getValue()).toBe(inserted)
  } finally {
    quickInsert.destroy()
    HTMLElement.prototype.scrollIntoView = scrollIntoView
    vi.unstubAllGlobals()
  }
})

it('uses an empty paragraph in place and preserves literal slash text on toolbar insertion', () => {
  for (const text of ['', '/path']) {
    const { engine } = rendered(text)
    select(engine, 0, 0)
    applyToolbarAction(engine, { kind: 'extension', type: 'timeline' }, () => text)
    expect(engine.getMarkdown()).toMatch(text ? /^\/path\n\n<!-- timeline -->/ : /^<!-- timeline -->/)
  }
})

it.each([
  ['Look here', 5, 5, 'Look ||Hidden text||here', 'Hidden text'],
  ['Look here now', 10, 4, 'Look ||here|| now', 'here']
] as const)('inserts a spoiler at the caret or around a selection in %s', (text, a, b, expected, selected) => {
  const action = { kind: 'extension', type: 'inline-spoiler' } as const
  const { engine } = rendered(text)
  select(engine, a, b)
  applyToolbarAction(engine, action, () => text)
  expect(engine.getMarkdown().trim()).toBe(expected)
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe(text)
  const cm = CodeMirror(document.body, { value: text })
  sources.push(cm)
  cm.setSelection({ line: 0, ch: a }, { line: 0, ch: b })
  createSourceFormatToolbar().apply(cm, {}, undefined, action)
  expect(cm.getValue()).toBe(expected)
  expect(cm.getSelection()).toBe(selected)
})

it('rejects extension commands on nested paragraphs and multi-line spoilers', () => {
  const { engine } = rendered('> nested')
  select(engine, 3, 3)
  expect(readToolbarState(engine)?.extensions).toBe(false)
  applyToolbarAction(engine, { kind: 'extension', type: 'steps' }, () => null)
  expect(engine.getMarkdown().trim()).toBe('> nested')
  const { engine: multiline } = rendered('first\nsecond')
  multiline.setCursorByOffset({ anchor: { line: 0, ch: 0 }, focus: { line: 1, ch: 2 } })
  expect(readToolbarState(multiline)?.spoiler).toBe(false)
  applyToolbarAction(multiline, { kind: 'extension', type: 'inline-spoiler' }, () => null)
  expect(multiline.getMarkdown()).toBe('first\nsecond\n')
})

it('rejects a stale request spanning multiple blocks', () => {
  const initial = 'Before\n\nAfter\n'
  const { engine } = rendered(initial)
  const ready = engine.setCursorByOffset({ anchor: { line: 0, ch: 1 }, focus: { line: 2, ch: 2 } })
  expect(ready).toBe(true)
  expect(readToolbarState(engine)?.diagrams).toBe(false)
  expect(readToolbarState(engine)?.extensions).toBe(false)
  applyToolbarAction(engine, { kind: 'extension', type: 'columns' }, () => initial)
  applyToolbarAction(engine, { kind: 'diagram', type: 'flowchart' }, () => initial)
  expect(engine.getMarkdown()).toBe(initial)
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

it('applies, toggles, and switches superscript/subscript for chemical formulas with single-step undo', () => {
  const { engine } = rendered('H2O and Fe3+')
  select(engine, 1, 2)
  applyToolbarAction(engine, { kind: 'format', type: 'sub' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('H<sub>2</sub>O and Fe3+')
  expect(readToolbarState(engine)?.formats).toContain('sub')

  applyToolbarAction(engine, { kind: 'format', type: 'sub' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('H2O and Fe3+')
  expect(readToolbarState(engine)?.formats).not.toContain('sub')
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe('H<sub>2</sub>O and Fe3+')

  const feText = engine.getMarkdown().trim()
  const chargeStart = feText.indexOf('3+')
  select(engine, chargeStart, chargeStart + 2)
  applyToolbarAction(engine, { kind: 'format', type: 'sup' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('H<sub>2</sub>O and Fe<sup>3+</sup>')
  expect(readToolbarState(engine)?.formats).toContain('sup')

  applyToolbarAction(engine, { kind: 'format', type: 'sub' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('H<sub>2</sub>O and Fe<sub>3+</sub>')
  expect(readToolbarState(engine)?.formats).toContain('sub')
  expect(readToolbarState(engine)?.formats).not.toContain('sup')
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe('H<sub>2</sub>O and Fe<sup>3+</sup>')
})

it('switches and splits superscript/subscript cleanly at inner carets and partial selections', () => {
  const { engine } = rendered('Fe<sub>3+</sub>')
  select(engine, 9, 9)
  expect(readToolbarState(engine)?.formats).toContain('sub')
  applyToolbarAction(engine, { kind: 'format', type: 'sup' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('Fe<sup>3+</sup>')
  expect(readToolbarState(engine)?.formats).toContain('sup')
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe('Fe<sub>3+</sub>')

  select(engine, 8, 9)
  applyToolbarAction(engine, { kind: 'format', type: 'sup' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('Fe<sub>3</sub><sup>+</sup>')
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe('Fe<sub>3+</sub>')

  select(engine, 8, 9)
  applyToolbarAction(engine, { kind: 'format', type: 'sub' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('Fe<sub>3</sub>+')
  engine.undo()
  expect(engine.getMarkdown().trim()).toBe('Fe<sub>3+</sub>')
})

it('rejects partial selections that only touch tag markup or split nested inner formats', () => {
  // Ranges that grab only `<sub>` (`H<sub>`) or `</sub>` (`</sub>O`) without content must not interleave tags.
  const { engine: htmlEdge } = rendered('H<sub>2</sub>O')
  for (const [start, end] of [[0, 6], [7, 14], [1, 6], [7, 13]] as const) {
    select(htmlEdge, start, end)
    expect(readToolbarState(htmlEdge)?.script).toBe(false)
    applyToolbarAction(htmlEdge, { kind: 'format', type: 'sup' }, () => htmlEdge.getMarkdown())
    applyToolbarAction(htmlEdge, { kind: 'format', type: 'sub' }, () => htmlEdge.getMarkdown())
    expect(htmlEdge.getMarkdown().trim()).toBe('H<sub>2</sub>O')
  }

  const { engine: emptyEdge } = rendered('H<sub></sub>O')
  for (const [start, end] of [[0, 6], [6, 13]] as const) {
    select(emptyEdge, start, end)
    expect(readToolbarState(emptyEdge)?.script).toBe(false)
    applyToolbarAction(emptyEdge, { kind: 'format', type: 'sup' }, () => emptyEdge.getMarkdown())
    expect(emptyEdge.getMarkdown().trim()).toBe('H<sub></sub>O')
  }

  // Partial selection inside nested inner formatting cannot split the outer script tag without crossing markers.
  const { engine: nestedHtml } = rendered('Fe<sub><u>3+</u></sub>')
  select(nestedHtml, 11, 12)
  expect(readToolbarState(nestedHtml)?.script).toBe(false)
  applyToolbarAction(nestedHtml, { kind: 'format', type: 'sup' }, () => nestedHtml.getMarkdown())
  applyToolbarAction(nestedHtml, { kind: 'format', type: 'sub' }, () => nestedHtml.getMarkdown())
  expect(nestedHtml.getMarkdown().trim()).toBe('Fe<sub><u>3+</u></sub>')

  // Selecting the entire inner text (`3+`) still switches or unwraps the enclosing script pair intact.
  select(nestedHtml, 10, 12)
  expect(readToolbarState(nestedHtml)?.script).toBe(true)
  applyToolbarAction(nestedHtml, { kind: 'format', type: 'sup' }, () => nestedHtml.getMarkdown())
  expect(nestedHtml.getMarkdown().trim()).toBe('Fe<sup><u>3+</u></sup>')
  nestedHtml.undo()
  expect(nestedHtml.getMarkdown().trim()).toBe('Fe<sub><u>3+</u></sub>')
  select(nestedHtml, 10, 12)
  applyToolbarAction(nestedHtml, { kind: 'format', type: 'sub' }, () => nestedHtml.getMarkdown())
  expect(nestedHtml.getMarkdown().trim()).toBe('Fe<u>3+</u>')

  const { engine: nestedBold } = rendered('Fe<sub>**3+**</sub>')
  select(nestedBold, 10, 11)
  expect(readToolbarState(nestedBold)?.script).toBe(false)
  applyToolbarAction(nestedBold, { kind: 'format', type: 'sup' }, () => nestedBold.getMarkdown())
  expect(nestedBold.getMarkdown().trim()).toBe('Fe<sub>**3+**</sub>')

  select(nestedBold, 9, 11)
  expect(readToolbarState(nestedBold)?.script).toBe(true)
  applyToolbarAction(nestedBold, { kind: 'format', type: 'sup' }, () => nestedBold.getMarkdown())
  expect(nestedBold.getMarkdown().trim()).toBe('Fe<sup>**3+**</sup>')
  nestedBold.undo()
  expect(nestedBold.getMarkdown().trim()).toBe('Fe<sub>**3+**</sub>')

  const { engine: crossNested } = rendered('Fe<sub><u>3+</u></sub>O')
  select(crossNested, 11, 23)
  expect(readToolbarState(crossNested)?.script).toBe(false)
  applyToolbarAction(crossNested, { kind: 'format', type: 'sup' }, () => crossNested.getMarkdown())
  expect(crossNested.getMarkdown().trim()).toBe('Fe<sub><u>3+</u></sub>O')

  // First-time wrapping cannot cross one boundary of an existing paired format (`3+`, `3</u>`, `<u>3`, `2</u>-`).
  const { engine: partialUnderline } = rendered('Fe<u>3</u>+')
  for (const [start, end] of [[5, 11], [5, 10], [2, 6], [3, 6], [4, 4]] as const) {
    select(partialUnderline, start, end)
    expect(readToolbarState(partialUnderline)?.script).toBe(false)
    applyToolbarAction(partialUnderline, { kind: 'format', type: 'sup' }, () => partialUnderline.getMarkdown())
    expect(partialUnderline.getMarkdown().trim()).toBe('Fe<u>3</u>+')
  }

  select(partialUnderline, 5, 6)
  expect(readToolbarState(partialUnderline)?.script).toBe(true)
  applyToolbarAction(partialUnderline, { kind: 'format', type: 'sup' }, () => partialUnderline.getMarkdown())
  expect(partialUnderline.getMarkdown().trim()).toBe('Fe<u><sup>3</sup></u>+')
  partialUnderline.undo()
  expect(partialUnderline.getMarkdown().trim()).toBe('Fe<u>3</u>+')

  select(partialUnderline, 2, 11)
  expect(readToolbarState(partialUnderline)?.script).toBe(true)
  applyToolbarAction(partialUnderline, { kind: 'format', type: 'sup' }, () => partialUnderline.getMarkdown())
  expect(partialUnderline.getMarkdown().trim()).toBe('Fe<sup><u>3</u>+</sup>')
  partialUnderline.undo()
  expect(partialUnderline.getMarkdown().trim()).toBe('Fe<u>3</u>+')

  const { engine: formulaUnderline } = rendered('SO<sub>4</sub><u>2</u>-')
  select(formulaUnderline, 17, 23)
  expect(readToolbarState(formulaUnderline)?.script).toBe(false)
  applyToolbarAction(formulaUnderline, { kind: 'format', type: 'sup' }, () => formulaUnderline.getMarkdown())
  expect(formulaUnderline.getMarkdown().trim()).toBe('SO<sub>4</sub><u>2</u>-')
})

it('inserts at collapsed carets without wrapping whole blocks or removing adjacent script tags', () => {
  const { engine } = rendered('SO<sub>4</sub>')
  // Outer boundaries (`SO<sub>4</sub>|` and `SO|<sub>4</sub>`) lie outside content bounds so adjacent tags survive.
  select(engine, 14, 14)
  expect(readToolbarState(engine)?.script).toBe(true)
  expect(readToolbarState(engine)?.formats).not.toContain('sub')
  applyToolbarAction(engine, { kind: 'format', type: 'sup' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('SO<sub>4</sub><sup></sup>')
  expect(engine.getCursorOffset()?.anchor).toEqual({ line: 0, ch: 19 })
  expect(readToolbarState(engine)?.formats).toContain('sup')
  applyToolbarAction(engine, { kind: 'format', type: 'sup' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('SO<sub>4</sub>')

  select(engine, 14, 14)
  applyToolbarAction(engine, { kind: 'format', type: 'sub' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('SO<sub>4</sub><sub></sub>')
  engine.undo()

  select(engine, 2, 2)
  expect(readToolbarState(engine)?.formats).not.toContain('sub')
  applyToolbarAction(engine, { kind: 'format', type: 'sup' }, () => engine.getMarkdown())
  expect(engine.getMarkdown().trim()).toBe('SO<sup></sup><sub>4</sub>')

  const { engine: adjacent } = rendered('SO<sub>4</sub>2-')
  select(adjacent, 14, 16)
  applyToolbarAction(adjacent, { kind: 'format', type: 'sub' }, () => adjacent.getMarkdown())
  expect(adjacent.getMarkdown().trim()).toBe('SO<sub>4</sub><sub>2-</sub>')

  const { engine: whole } = rendered('<sub>all</sub>')
  select(whole, 14, 14)
  expect(readToolbarState(whole)?.formats).not.toContain('sub')
  applyToolbarAction(whole, { kind: 'format', type: 'sup' }, () => whole.getMarkdown())
  expect(whole.getMarkdown().trim()).toBe('<sub>all</sub><sup></sup>')
})

it('supports empty paragraphs while guarding empty ATX headings and disabled HTML', () => {
  const { engine: emptyParagraph } = rendered('')
  select(emptyParagraph, 0, 0)
  expect(readToolbarState(emptyParagraph)?.script).toBe(true)
  applyToolbarAction(emptyParagraph, { kind: 'format', type: 'sub' }, () => emptyParagraph.getMarkdown())
  expect(emptyParagraph.getMarkdown().trim()).toBe('<sub></sub>')
  expect(emptyParagraph.getCursorOffset()?.anchor).toEqual({ line: 0, ch: 5 })

  const { engine: emptyHeading } = rendered('# ')
  select(emptyHeading, 2, 2)
  expect(readToolbarState(emptyHeading)?.script).toBe(false)
  applyToolbarAction(emptyHeading, { kind: 'format', type: 'sub' }, () => emptyHeading.getMarkdown())
  expect(emptyHeading.getMarkdown().trim()).toBe('#')

  const { engine: heading } = rendered('# H2O')
  select(heading, 0, 0)
  expect(readToolbarState(heading)?.script).toBe(false)
  select(heading, 3, 4)
  expect(readToolbarState(heading)?.script).toBe(true)
  applyToolbarAction(heading, { kind: 'format', type: 'sub' }, () => heading.getMarkdown())
  expect(heading.getMarkdown().trim()).toBe('# H<sub>2</sub>O')

  const { engine: headingFull } = rendered('# <sub>2</sub>')
  select(headingFull, 0, 14)
  expect(readToolbarState(headingFull)?.script).toBe(true)
  expect(readToolbarState(headingFull)?.formats).toContain('sub')
  applyToolbarAction(headingFull, { kind: 'format', type: 'sub' }, () => headingFull.getMarkdown())
  expect(headingFull.getMarkdown().trim()).toBe('# 2')

  const { engine: noHtml } = rendered('H2O', { disableHtml: true })
  select(noHtml, 1, 2)
  expect(readToolbarState(noHtml)?.script).toBe(false)
  applyToolbarAction(noHtml, { kind: 'format', type: 'sub' }, () => noHtml.getMarkdown())
  expect(noHtml.getMarkdown().trim()).toBe('H2O')
})

it('handles superscript/subscript selections, boundaries, and tag-markup guards in source mode', () => {
  const toolbar = createSourceFormatToolbar()
  const options = {}

  const cm = CodeMirror(document.body, { value: 'SO<sub>4</sub>' })
  sources.push(cm)
  // Caret inside raw `<s|ub>` markup must stay disabled instead of splitting tags.
  cm.setCursor({ line: 0, ch: 4 })
  expect(toolbar.read(cm, options, undefined)?.script).toBe(false)
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'sup' })
  expect(cm.getValue()).toBe('SO<sub>4</sub>')

  cm.setCursor({ line: 0, ch: 14 })
  expect(toolbar.read(cm, options, undefined)?.script).toBe(true)
  expect(toolbar.read(cm, options, undefined)?.formats).not.toContain('sub')
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'sup' })
  expect(cm.getValue()).toBe('SO<sub>4</sub><sup></sup>')
  expect(cm.getCursor()).toEqual({ line: 0, ch: 19 })
  cm.replaceSelection('2-')
  expect(cm.getValue()).toBe('SO<sub>4</sub><sup>2-</sup>')

  cm.setValue('SO<sub>42-</sub>')
  cm.setSelection({ line: 0, ch: 8 }, { line: 0, ch: 10 })
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'sup' })
  expect(cm.getValue()).toBe('SO<sub>4</sub><sup>2-</sup>')

  cm.setValue('H<sub>2</sub>O')
  cm.setSelection({ line: 0, ch: 0 }, { line: 0, ch: 6 })
  expect(toolbar.read(cm, options, undefined)?.script).toBe(false)
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'sup' })
  expect(cm.getValue()).toBe('H<sub>2</sub>O')

  cm.setValue('')
  cm.setCursor({ line: 0, ch: 0 })
  expect(toolbar.read(cm, options, undefined)?.script).toBe(true)
  toolbar.apply(cm, options, undefined, { kind: 'format', type: 'sub' })
  expect(cm.getValue()).toBe('<sub></sub>')
  expect(cm.getCursor()).toEqual({ line: 0, ch: 5 })
})
