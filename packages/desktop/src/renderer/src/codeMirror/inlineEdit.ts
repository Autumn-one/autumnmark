import type { Muya } from '@muyajs/core'
import { EditorSelection, EditorState, Prec } from '@codemirror/state'
import { drawSelection, EditorView, keymap, lineNumbers } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, selectAll, undo } from '@codemirror/commands'
import { bracketMatching, indentUnit, syntaxHighlighting } from '@codemirror/language'
import log from 'electron-log'
import { t } from '@/i18n'
import { editorHighlight, fencedLanguage } from '@/codeMirror/languages'

type Content = NonNullable<ReturnType<Muya['editor']['selection']['getTextSelection']>>['anchor']['block']

interface EditingBlock {
  block: Content
  content: HTMLElement
  host: HTMLDivElement
  owner: HTMLElement
  view: EditorView
  original: string
  initial: { anchor: number; head: number }
}

export function attachCodeBlockEditor(muya: Muya) {
  let active: EditingBlock | undefined
  const listeners = new AbortController()
  const attachments = new MutationObserver(() => {
    if (active && !muya.domNode.contains(active.host)) close()
  })

  function close() {
    const session = active
    if (!session) return
    active = undefined
    attachments.disconnect()
    const { content, host, owner, view } = session
    view.destroy()
    host.remove()
    content.hidden = false
    owner.classList.remove('cm-inline-block-active')
  }

  function finish(apply: boolean): void {
    const session = active
    if (!session) return
    const { block, content, view, original, initial } = session
    const text = view.state.doc.toString()
    const { anchor, head } = view.state.selection.main
    close()
    if (!content.isConnected || !muya.isEditable || block.text !== original) return
    muya.domNode.focus({ preventScroll: true })
    block.setCursor(initial.anchor, initial.head)
    if (apply && text !== original) {
      muya.transact(() => {
        block.text = text
        block.setCursor(anchor, head, true)
      })
    }
  }

  function open(event: KeyboardEvent) {
    if (event.key !== 'F2' || event.isComposing || !muya.isEditable || active) return
    const cursor = muya.editor.selection.getTextSelection()
    const block = cursor?.anchor.block
    const content = block?.domNode
    const state = block?.parent?.parent?.getState()
    const owner = content?.closest<HTMLElement>('.mu-code-block')
    if (!cursor || !block || !content || !owner || cursor.focus.block !== block ||
      block.blockName !== 'codeblock.content' || state?.name !== 'code-block' || content.hasAttribute('data-input-box')) return

    event.preventDefault()
    event.stopPropagation()
    const measures = getComputedStyle(content)
    const host = document.createElement('div')
    host.className = 'cm-inline-block mu-copy-remove mu-output-remove'
    host.style.fontFamily = measures.fontFamily
    host.style.fontSize = measures.fontSize
    host.style.lineHeight = measures.lineHeight
    host.contentEditable = 'false'
    for (const name of ['beforeinput', 'input', 'keydown', 'keyup', 'compositionstart', 'compositionend',
      'cut', 'copy', 'paste', 'dragstart', 'dragover', 'drop', 'mousedown', 'click']) {
      host.addEventListener(name, input => input.stopPropagation())
    }

    const { codeBlockLineNumbers, tabSize, wrapCodeBlocks } = muya.options
    const language = fencedLanguage(state.meta.lang ?? '')
    const initial = { anchor: cursor.anchor.offset, head: cursor.focus.offset }
    content.after(host)
    let view: EditorView
    try {
      view = new EditorView({
        parent: host, doc: block.text,
        selection: EditorSelection.range(initial.anchor, initial.head),
        extensions: [
          language ?? [], syntaxHighlighting(editorHighlight), bracketMatching(), drawSelection(), history(),
          EditorView.contentAttributes.of({ 'aria-label': 'CodeMirror 6 code block' }),
          EditorState.tabSize.of(tabSize === 'tab' ? 4 : tabSize),
          indentUnit.of(tabSize === 'tab' ? '\t' : ' '.repeat(tabSize)),
          codeBlockLineNumbers ? lineNumbers() : [],
          wrapCodeBlocks ? EditorView.lineWrapping : [],
          Prec.high(keymap.of([
            { key: 'Escape', run: () => {
              finish(false)
              return true
            } },
            { key: 'Mod-Enter', run: () => {
              finish(true)
              return true
            } },
            { key: 'Mod-Shift-z', run: redo }
          ])),
          keymap.of([...historyKeymap, ...defaultKeymap, indentWithTab])
        ]
      })
    } catch (error) {
      host.remove()
      log.error('Unable to open the CodeMirror code block', error)
      return
    }
    const controls = document.createElement('div')
    controls.className = 'cm-inline-block-controls'
    for (const [label, apply] of [[t('dialog.cancel'), false], [t('embeddedImage.apply'), true]] as const) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.addEventListener('click', () => { finish(apply) })
      controls.append(button)
    }
    host.append(controls)
    active = { block, content, host, owner, view, original: block.text, initial }
    content.hidden = true
    owner.classList.add('cm-inline-block-active')
    attachments.observe(muya.domNode, { childList: true, subtree: true })
    view.focus()
  }

  muya.domNode.addEventListener('keydown', open, { capture: true, signal: listeners.signal })
  return {
    close,
    contains: (node: Node) => active?.host.contains(node) ?? false,
    hasFocus: () => active?.view.hasFocus ?? false,
    undo() { if (active) undo(active.view) },
    redo() { if (active) redo(active.view) },
    selectAll() { if (active) selectAll(active.view) },
    dispose() {
      listeners.abort()
      close()
    }
  }
}
