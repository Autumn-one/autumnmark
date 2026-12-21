import { DEFAULT_ROOT_PANE_ID } from '@shared/editorPanes'

export interface DocumentModeViewBinding {
  documentId?: () => string | null
  setReadOnly: (readOnly: boolean) => void
}

export interface SourceModeViewBinding {
  documentId?: () => string | null
  flush: () => Promise<void>
}

const documentViews = new Map<string, DocumentModeViewBinding>()
const sourceViews = new Map<string, SourceModeViewBinding>()

export const registerDocumentView = (
  view: ((readOnly: boolean) => void) | DocumentModeViewBinding | null,
  paneId = DEFAULT_ROOT_PANE_ID
): void => {
  if (!view) {
    documentViews.delete(paneId)
    return
  }
  documentViews.set(
    paneId,
    typeof view === 'function' ? { setReadOnly: view } : view
  )
}

export const registerSourceView = (
  view: (() => Promise<void>) | SourceModeViewBinding | null,
  paneId = DEFAULT_ROOT_PANE_ID
): void => {
  if (!view) {
    sourceViews.delete(paneId)
    return
  }
  sourceViews.set(
    paneId,
    typeof view === 'function' ? { flush: view } : view
  )
}

const matchesDocument = (
  binding: { documentId?: () => string | null },
  documentId?: string
): boolean => !documentId || !binding.documentId || binding.documentId() === documentId

export const prepareReading = async(documentId?: string): Promise<void> => {
  for (const view of sourceViews.values()) {
    if (matchesDocument(view, documentId)) await view.flush()
  }
  for (const view of documentViews.values()) {
    if (matchesDocument(view, documentId)) view.setReadOnly(true)
  }
}

export const applyReadOnly = (value: boolean, documentId?: string): void => {
  for (const view of documentViews.values()) {
    if (matchesDocument(view, documentId)) view.setReadOnly(value)
  }
}

interface SourceHistoryView {
  getValue: () => string
  getHistory: () => unknown
  setHistory: (history: unknown) => void
  setValue: (value: string) => void
  clearHistory: () => void
}

const sourceHistory = new Map<
  string,
  { markdown: string; canonicalMarkdown: string; history: unknown }
>()

export const captureSourceHistory = (
  id: string | null,
  view: SourceHistoryView,
  canonicalMarkdown = view.getValue()
): void => {
  if (id)
    sourceHistory.set(id, {
      markdown: view.getValue(),
      canonicalMarkdown,
      history: view.getHistory()
    })
}

export const restoreSourceHistory = (id: string, view: SourceHistoryView): void => {
  const cached = sourceHistory.get(id)
  // CodeMirror retains undo history across setValue, even when the next tab has identical text.
  view.clearHistory()
  if (
    cached &&
    (cached.markdown === view.getValue() || cached.canonicalMarkdown === view.getValue())
  ) {
    if (cached.markdown !== view.getValue()) view.setValue(cached.markdown)
    view.setHistory(cached.history)
  }
}

export const pruneSourceHistory = (ids: Set<string>): void => {
  for (const id of sourceHistory.keys()) if (!ids.has(id)) sourceHistory.delete(id)
}
