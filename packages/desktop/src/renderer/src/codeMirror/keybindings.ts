import type { Command, EditorView, KeyBinding } from '@codemirror/view'
import { indentMore, redo } from '@codemirror/commands'
import { getIndentUnit, indentUnit } from '@codemirror/language'

// An editable no-op must still consume the key so the default keymap won't run.
function editableCommand(edit: (view: EditorView) => void): Command {
  return view => {
    if (view.state.readOnly) return false
    edit(view)
    return true
  }
}

const insertSourceIndent = editableCommand(view => {
  const { state } = view
  if (state.selection.ranges.some(range => !range.empty)) {
    indentMore(view)
  } else {
    view.dispatch(state.replaceSelection(state.facet(indentUnit)), { scrollIntoView: true, userEvent: 'input' })
  }
})

// CodeMirror's indentLess rewrites all leading whitespace, including full-width spaces.
function indentPrefixLength(text: string, width: number): number {
  if (text.startsWith('\t')) return 1
  let count = 0
  while (count < width && text[count] === ' ') count++
  return count
}

const outdentSource = editableCommand(view => {
  const { state } = view
  const width = getIndentUnit(state)
  const changes: { from: number; to: number }[] = []
  let lastLine = 0
  for (const range of state.selection.ranges) {
    let pos = range.from
    do {
      const line = state.doc.lineAt(pos)
      pos = line.to + 1
      if (line.number === lastLine) continue
      lastLine = line.number
      const count = indentPrefixLength(line.text, width)
      if (count) changes.push({ from: line.from, to: line.from + count })
    } while (pos < range.to)
  }
  if (changes.length) view.dispatch({ changes, userEvent: 'delete.dedent' })
})

export const getSourceExtraKeys = (isWindows: boolean): KeyBinding[] => {
  // Main-process shortcuts honor user overrides before CodeMirror receives the event.
  // Suppress native redo bindings so unbinding or rebinding redo also takes effect.
  const redoKeys = isWindows ? [
    { key: 'Ctrl-Shift-z', run: () => true },
    { key: 'Ctrl-y', run: () => true }
  ] : [{ key: 'Ctrl-Shift-z', run: redo }]
  return [
    ...redoKeys,
    { key: 'Tab', run: insertSourceIndent, shift: outdentSource },
    { key: 'Mod-[', run: outdentSource }
  ]
}
