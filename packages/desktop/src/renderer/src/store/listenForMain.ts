import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { defineStore } from 'pinia'
import bus from '../bus'
import { useEditorStore } from './editor'
import { useLayoutStore } from './layout'
import { usePreferencesStore } from './preferences'
import { drawingDialog } from '@/services/drawingEditors'

const NON_TEXT_INPUT_TYPES = new Set([
  'button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'
])

function isEditableTextControl(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
  // CodeMirror 5 keeps focus in an internal textarea; source-code mode handles its own history.
  if (!element || element.closest('.CodeMirror')) return false
  if (element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly
  }
  if (element instanceof HTMLInputElement) {
    return !element.disabled && !element.readOnly && !NON_TEXT_INPUT_TYPES.has(element.type.toLowerCase())
  }
  return false
}

export const useListenForMainStore = defineStore('listenForMain', () => {
  let stopEditListener: (() => void) | undefined
  function EDITOR_EDIT_ACTION(type: string): void {
    const file = useEditorStore().currentFile
    if (isPdfPath(file?.pathname) && ['find', 'findNext', 'findPrev'].includes(type)) {
      bus.emit('pdf-find', type)
      return
    }
    const focused = document.activeElement
    if (type === 'selectAll' && isEditableTextControl(focused)) {
      focused.select()
      return
    }
    if (type === 'undo' || type === 'redo') {
      if (isEditableTextControl(focused)) {
        document.execCommand(type)
        return
      }
      const imageDialog = document.querySelector('.embedded-image-workspace')
      if (imageDialog) {
        imageDialog.dispatchEvent(new CustomEvent('image-history', { detail: type }))
        return
      }
      const drawing = drawingDialog.value
        ? document.querySelector('.drawing-dialog-canvas .drawing-workspace')
        : file && document.getElementById('drawing-workspace-' + file.id)
      if (drawing || drawingDialog.value) {
        drawing?.dispatchEvent(new CustomEvent('drawing-history', { detail: type }))
        return
      }
    }
    if (
      file?.readOnly &&
      !['copy', 'copyAlternateNewlines', 'copyAsRich', 'copyAsHtml', 'copyForAi', 'translateSelection', 'selectAll', 'findInFolder'].includes(type)
    )
      return
    const layoutStore = useLayoutStore()
    if (type === 'findInFolder') {
      layoutStore.revealPanel('search')
    }
    bus.emit(type, type)
  }

  function LISTEN_FOR_EDIT(): () => void {
    // App remounts during HMR must not multiply commands from one IPC event.
    stopEditListener?.()
    const stopIpc = window.electron.ipcRenderer.on('mt::editor-edit-action', (_e, type) => {
      EDITOR_EDIT_ACTION(type as string)
    })
    const onEditAction = (type: unknown) => EDITOR_EDIT_ACTION(type as string)
    bus.on('mt::editor-edit-action', onEditAction)
    const stop = () => {
      stopIpc()
      bus.off('mt::editor-edit-action', onEditAction)
      if (stopEditListener === stop) stopEditListener = undefined
    }
    stopEditListener = stop
    return stop
  }

  function LISTEN_FOR_SHOW_DIALOG(): void {
    window.electron.ipcRenderer.on('mt::about-dialog', () => {
      bus.emit('aboutDialog')
    })
    window.electron.ipcRenderer.on('mt::show-export-dialog', (_e, type) => {
      const pathname = useEditorStore().currentFile?.pathname
      if (type === 'windowPng' || (!isPdfPath(pathname) && !isImageViewerPath(pathname))) bus.emit('showExportDialog', type)
    })
  }

  function LISTEN_FOR_VIEW(): () => void {
    const preferences = usePreferencesStore()
    const editorStore = useEditorStore()
    const toggle = (name: unknown): void => {
      if (name !== 'sourceCode' && name !== 'typewriter' && name !== 'focus') return
      if (name === 'sourceCode') {
        if (preferences.editorLayout === 'split') return
        editorStore.TOGGLE_PANE_SOURCE_CODE()
        return
      }
      const file = editorStore.currentFile
      if (!file?.readOnly && !file?.modeChanging) {
        preferences[name] = !preferences[name]
      }
      preferences.DISPATCH_EDITOR_VIEW_STATE({ [name]: preferences[name] })
    }
    const ipc = window.electron.ipcRenderer
    const stopPalette = ipc.on('mt::show-command-palette', () => bus.emit('show-command-palette'))
    const stopToggle = ipc.on('mt::toggle-view-mode-entry', (_event, name) => toggle(name))
    bus.on('view:toggle-view-entry', toggle)
    return () => {
      stopPalette()
      stopToggle()
      bus.off('view:toggle-view-entry', toggle)
    }
  }

  /** Main asked for the document to convert; reply from the editor store. */
  function LISTEN_FOR_PANDOC_EXPORT(): void {
    window.electron.ipcRenderer.on('mt::export-with-pandoc', (_e, target) => {
      const editor = useEditorStore()
      const pathname = editor.currentFile?.pathname
      if (!isPdfPath(pathname) && !isImageViewerPath(pathname)) void editor.EXPORT_PANDOC(target as string)
    })
  }

  function LISTEN_FOR_PARAGRAPH_INLINE_STYLE(): void {
    window.electron.ipcRenderer.on('mt::editor-paragraph-action', (_e, { type }) => {
      bus.emit('paragraph', type)
    })
    window.electron.ipcRenderer.on('mt::editor-format-action', (_e, { type }) => {
      bus.emit('format', type)
    })
  }

  return {
    EDITOR_EDIT_ACTION,
    LISTEN_FOR_EDIT,
    LISTEN_FOR_VIEW,
    LISTEN_FOR_SHOW_DIALOG,
    LISTEN_FOR_PANDOC_EXPORT,
    LISTEN_FOR_PARAGRAPH_INLINE_STYLE
  }
})
