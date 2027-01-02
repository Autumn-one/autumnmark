import { useEditorStore } from '@/store/editor'

export const closeThis = (tabId: string): void => {
  const store = useEditorStore()
  const tab = store.tabs.find(file => file.id === tabId)
  if (tab) store.CLOSE_TAB(tab)
}

export const closeOthers = (tabId: string, paneId?: string): void => {
  const store = useEditorStore()
  const tab = store.tabs.find(file => file.id === tabId)
  if (tab) store.CLOSE_OTHER_TABS(tab, paneId)
}

export const closeSaved = (paneId?: string): void => {
  useEditorStore().CLOSE_SAVED_TABS(paneId)
}

export const closeAll = (paneId?: string): void => {
  const store = useEditorStore()
  if (paneId && store.isMultiPane) {
    store.CLOSE_ALL_TABS_IN_PANE(paneId)
  } else {
    store.CLOSE_ALL_TABS()
  }
}

export const rename = (tabId: string): void => {
  const store = useEditorStore()
  const tab = store.tabs.find(file => file.id === tabId)
  if (tab?.pathname) store.RENAME_FILE(tab)
}

export const copyPath = (tabId: string, target: 'file' | 'folder' = 'file'): void => {
  const tab = useEditorStore().tabs.find(file => file.id === tabId)
  if (!tab?.pathname) return
  const pathname = target === 'folder' ? window.path.dirname(tab.pathname) : tab.pathname
  window.electron.clipboard.writeText(pathname)
}
