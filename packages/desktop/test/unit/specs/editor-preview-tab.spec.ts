import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { watch } from 'vue'
import { createSinglePaneLayout, splitPaneWithTab } from '@shared/editorPanes'

vi.hoisted(() => {
  Object.assign(window, {
    path: {
      sep: '/',
      dirname: (p: string) => p.substring(0, p.lastIndexOf('/')),
      basename: (p: string) => p.split('/').pop()
    },
    fileUtils: { isSamePathSync: (a: string, b: string) => a === b },
    electron: {
      clipboard: { writeText: vi.fn() },
      ipcRenderer: { send: vi.fn(), on: vi.fn(), invoke: vi.fn(async() => {}) }
    }
  })
})

vi.mock('@/services/notification', () => ({ default: { notify: vi.fn() } }))

import bus from '@/bus'
import { useEditorStore } from '@/store/editor'
import { createDocumentState } from '@/store/help'
import { usePreferencesStore } from '@/store/preferences'

type EditorStore = ReturnType<typeof useEditorStore>

const documentFor = (name: string) => ({
  pathname: `/notes/${name}.md`,
  filename: `${name}.md`,
  markdown: `# ${name}\n`
})

const beginOpen = (store: EditorStore, pathname: string): number => {
  const requestId = store.BEGIN_SIDEBAR_OPEN(pathname, true)
  if (requestId == null) throw new Error(`Could not begin sidebar open for ${pathname}`)
  return requestId
}

const currentFile = (store: EditorStore) => {
  if (!store.currentFile) throw new Error('Expected a current file')
  return store.currentFile
}

describe('sidebar preview tabs', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    usePreferencesStore().openFilesInPreviewMode = true
  })

  it('keeps format changes dirty and schedules eligible autosaves', () => {
    const store = useEditorStore()
    store.currentFile = createDocumentState(documentFor('format'))
    const tab = currentFile(store)
    tab.isPreview = true
    tab.lineEnding = 'lf'
    tab.trimTrailingNewline = 0
    tab.encoding = { encoding: 'utf8', isBom: false }
    usePreferencesStore().autoSave = true
    const save = vi.spyOn(store, 'HANDLE_AUTO_SAVE').mockImplementation(() => {})
    store.LISTEN_FOR_SET_ENCODING()
    store.LISTEN_FOR_SET_FINAL_NEWLINE()
    tab.isSaved = false
    store.SET_LINE_ENDING('crlf')
    expect(tab.isPreview).toBe(false)
    expect(tab.isSaved).toBe(false)
    tab.isSaved = true
    bus.emit('mt::set-file-encoding', 'gbk')
    expect(tab.isSaved).toBe(false)
    tab.isSaved = true
    bus.emit('mt::set-final-newline', 1)
    expect(tab.isSaved).toBe(false)
    expect(save).toHaveBeenCalledTimes(3)
    tab.readOnly = true
    store.SET_LINE_ENDING('lf')
    expect(tab.lineEnding).toBe('crlf')
    expect(save).toHaveBeenCalledTimes(3)
  })

  it('pins a preview on its first real content change', () => {
    const store = useEditorStore()
    const requestId = beginOpen(store, '/notes/a.md')
    const file = createDocumentState(documentFor('a'))
    file.isPreview = true
    store.tabs = [file]
    store.currentFile = file
    store.SETTLE_SIDEBAR_OPEN(requestId, file.pathname)
    const tab = currentFile(store)
    expect(tab.isPreview).toBe(true)

    store.LISTEN_FOR_CONTENT_CHANGE({
      id: tab.id,
      markdown: '# a edited\n'
    })

    expect(tab.isPreview).toBe(false)
    expect(tab.isSaved).toBe(false)
  })

  it('pins an existing preview on double click without moving it', () => {
    const store = useEditorStore()
    const requestId = beginOpen(store, '/notes/a.md')
    const file = createDocumentState(documentFor('a'))
    file.isPreview = true
    store.tabs = [file]
    store.currentFile = file
    store.SETTLE_SIDEBAR_OPEN(requestId, file.pathname)
    const tab = currentFile(store)

    store.FOCUS_FILE('/notes/a.md')

    expect(store.tabs).toEqual([tab])
    expect(tab.isPreview).toBe(false)
  })

  it('cancels a pending preview through the request channel', () => {
    const store = useEditorStore()
    const requestId = beginOpen(store, '/notes/a.md')

    store.CANCEL_PENDING_SIDEBAR_OPEN()

    expect(window.electron.ipcRenderer.send).toHaveBeenCalledWith(
      'mt::cancel-pending-preview',
      requestId
    )
  })
})

describe('pane document identity during tab mutations', () => {
  it.each(['close', 'close in another pane', 'swap layout', 'insert pane', 'move active', 'move across active'])(
    'never exposes another document during %s',
    scenario => {
      setActivePinia(createPinia())
      const store = useEditorStore()
      const a = createDocumentState(documentFor('a'))
      const b = createDocumentState(documentFor('b'))
      const c = createDocumentState(documentFor('c'))
      const split = scenario === 'close in another pane' || scenario === 'insert pane'
      const files = scenario === 'close in another pane' ? [a, c, b] : [a, b]
      const layout = createSinglePaneLayout(files.map(file => file.id), b.id)
      const left = layout.activePaneId
      const initial = split ? splitPaneWithTab(layout, left, b.id, left, 'right') : layout
      if (!initial) throw new Error('Expected a split layout')
      store.RESTORE_PANE_LAYOUT(files, initial, b.id)
      const paneId = store.activePaneId
      expect(store.getPaneActiveFile(paneId)?.id).toBe(b.id)
      const changes = vi.fn()
      const stop = watch(() => store.getPaneActiveFile(paneId)?.id, changes, { flush: 'sync' })

      if (scenario.startsWith('close')) {
        store.FORCE_CLOSE_TAB(a)
      } else if (scenario === 'insert pane') {
        store.UPDATE_CURRENT_FILE(c, { paneId: left, splitSide: 'right' })
      } else if (scenario === 'swap layout') {
        store.paneLayout = createSinglePaneLayout([b.id, a.id], b.id, paneId)
        store.syncTabsOrderFromLayout()
      } else {
        store.EXCHANGE_TABS_BY_ID(scenario === 'move active'
          ? { fromId: b.id, toId: a.id }
          : { fromId: a.id, toId: null })
      }

      stop()
      expect(changes).not.toHaveBeenCalled()
      const expected = scenario === 'close' ? [b] : scenario === 'close in another pane' ? [c, b]
        : scenario === 'insert pane' ? [a, c, b] : [b, a]
      expect(store.tabs.map(tab => tab.id)).toEqual(expected.map(tab => tab.id))
    }
  )
})
