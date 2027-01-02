import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import bus from '@/bus'

vi.mock('@/store/editor', () => ({
  useEditorStore: () => ({ currentFile: { id: 'doc-1', readOnly: false } })
}))
vi.mock('@/store/layout', () => ({
  useLayoutStore: () => ({ revealPanel: vi.fn() })
}))
vi.mock('@/store/preferences', () => ({
  usePreferencesStore: () => ({ editorLayout: 'single' })
}))
vi.mock('@/services/drawingEditors', () => ({
  drawingDialog: { value: null }
}))

import { useListenForMainStore } from '@/store/listenForMain'

describe('listenForMain undo/redo routing for focused text inputs', () => {
  const emitted: Array<{ event: string; payload: unknown }> = []
  const onUndo = (payload: unknown) => emitted.push({ event: 'undo', payload })
  const onRedo = (payload: unknown) => emitted.push({ event: 'redo', payload })
  let execCommandSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    setActivePinia(createPinia())
    emitted.length = 0
    bus.on('undo', onUndo)
    bus.on('redo', onRedo)
    execCommandSpy = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      writable: true,
      value: execCommandSpy
    })
  })

  afterEach(() => {
    bus.off('undo', onUndo)
    bus.off('redo', onRedo)
    document.body.replaceChildren()
  })

  it('delegates undo/redo to a focused editable input instead of emitting editor undo', () => {
    const input = document.createElement('input')
    input.type = 'text'
    document.body.appendChild(input)
    input.focus()

    const store = useListenForMainStore()
    store.EDITOR_EDIT_ACTION('undo')
    store.EDITOR_EDIT_ACTION('redo')

    expect(execCommandSpy).toHaveBeenNthCalledWith(1, 'undo')
    expect(execCommandSpy).toHaveBeenNthCalledWith(2, 'redo')
    expect(emitted).toEqual([])
  })

  it('delegates undo to a focused textarea outside CodeMirror', () => {
    const textarea = document.createElement('textarea')
    document.body.appendChild(textarea)
    textarea.focus()

    const store = useListenForMainStore()
    store.EDITOR_EDIT_ACTION('undo')

    expect(execCommandSpy).toHaveBeenCalledWith('undo')
    expect(emitted).toEqual([])
  })

  it('still emits editor undo when CodeMirror owns focus via its internal textarea', () => {
    const wrapper = document.createElement('div')
    wrapper.className = 'CodeMirror'
    const textarea = document.createElement('textarea')
    wrapper.appendChild(textarea)
    document.body.appendChild(wrapper)
    textarea.focus()

    const store = useListenForMainStore()
    store.EDITOR_EDIT_ACTION('undo')

    expect(execCommandSpy).not.toHaveBeenCalled()
    expect(emitted).toEqual([{ event: 'undo', payload: 'undo' }])
  })

  it('still emits editor undo for non-text inputs like checkboxes', () => {
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    document.body.appendChild(checkbox)
    checkbox.focus()

    const store = useListenForMainStore()
    store.EDITOR_EDIT_ACTION('undo')

    expect(execCommandSpy).not.toHaveBeenCalled()
    expect(emitted).toEqual([{ event: 'undo', payload: 'undo' }])
  })
})
