import { shallowReactive } from 'vue'
import type { IHeadingFoldState, ISerializedHistory, TSelectionState } from '@muyajs/core'
import type { SyntheticHistory } from '@/components/editorWithTabs/syntheticHistory'

export interface CachedBlockView {
  markdown: string
  selection?: TSelectionState | null
  folds: IHeadingFoldState[]
  expanded: string[]
}

export interface PendingImageEmbedResult {
  pathname?: string | null
  converted: Map<string, string>
}

// Document-keyed editor caches survive moving tabs between panes and pane teardown.
export const sharedEngineHistoryByTab = new Map<string, ISerializedHistory>()
export const sharedBlockViewsByTab = new Map<string, CachedBlockView>()
export const sharedSyntheticHistoryByTab = new Map<string, SyntheticHistory>()
export const sharedImageEmbedBusy = shallowReactive(new Set<string>())
export const sharedImageEmbedReady = shallowReactive(new Map<string, PendingImageEmbedResult>())

const documentCleanupListeners = new Set<(id: string) => void>()

export const onDocumentCacheCleanup = (listener: (id: string) => void): (() => void) => {
  documentCleanupListeners.add(listener)
  return () => {
    documentCleanupListeners.delete(listener)
  }
}

export const forgetDocumentEditorCaches = (id: string): void => {
  sharedEngineHistoryByTab.delete(id)
  sharedBlockViewsByTab.delete(id)
  sharedSyntheticHistoryByTab.delete(id)
  sharedImageEmbedBusy.delete(id)
  sharedImageEmbedReady.delete(id)
  for (const listener of documentCleanupListeners) listener(id)
}

export const pruneDocumentEditorCaches = (liveIds: Set<string>): void => {
  for (const id of sharedEngineHistoryByTab.keys()) {
    if (!liveIds.has(id)) forgetDocumentEditorCaches(id)
  }
  for (const id of sharedBlockViewsByTab.keys()) {
    if (!liveIds.has(id)) forgetDocumentEditorCaches(id)
  }
  for (const id of sharedSyntheticHistoryByTab.keys()) {
    if (!liveIds.has(id)) forgetDocumentEditorCaches(id)
  }
  for (const id of sharedImageEmbedReady.keys()) {
    if (!liveIds.has(id)) forgetDocumentEditorCaches(id)
  }
}
