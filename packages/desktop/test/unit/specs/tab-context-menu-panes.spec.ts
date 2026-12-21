import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createSinglePaneLayout, splitPaneWithTab } from '@shared/editorPanes'
import type { IFileState } from '@shared/types/files'

const capturedItems: Array<Array<{ id?: string; label?: string; enabled?: boolean; click?: () => void }>> = []

vi.mock('@/contextMenu/popupMenu', () => ({
  popupContextMenu: (items: Array<{ id?: string; label?: string; enabled?: boolean; click?: () => void }>) => {
    capturedItems.push(items)
  }
}))

vi.mock('@/contextMenu/fileLocation', () => ({
  getFileLocationMenuItems: () => []
}))

vi.mock('@/contextMenu/batchMedia', () => ({
  documentMediaMenuItem: () => ({ id: 'media', label: 'media', enabled: true })
}))

vi.mock('@/i18n', () => ({
  t: (key: string) => key
}))

const makeTab = (id: string, filename: string): IFileState => ({
  id,
  filename,
  pathname: `/tmp/${filename}`,
  markdown: `# ${filename}\n`,
  isSaved: true,
  isMixedLineEndings: false,
  lineEnding: 'lf',
  adjustLineEndingOnSave: false,
  trimTrailingNewline: 2,
  encoding: { encoding: 'utf8', isBom: false },
  cursor: null,
  muyaIndexCursor: null,
  history: { stack: [], index: -1 },
  searchMatches: { index: -1, matches: [], value: '', selectedText: '' },
  wordCount: { paragraph: 1, word: 1, character: 5, all: 5 },
  notifications: [],
  scrollTop: 0,
  readOnly: false,
  isPreview: false
})

describe('tabs context menu multi-pane targeting', () => {
  beforeEach(() => {
    capturedItems.length = 0
    Object.assign(window, {
      path: {
        sep: '/',
        dirname: (p: string) => p.slice(0, p.lastIndexOf('/')) || '/',
        basename: (p: string) => p.slice(p.lastIndexOf('/') + 1),
        join: (...parts: string[]) => parts.join('/')
      },
      electron: {
        ipcRenderer: {
          send: vi.fn(),
          on: vi.fn(),
          once: vi.fn(),
          invoke: vi.fn()
        }
      }
    })
    setActivePinia(createPinia())
  })

  it('targets the right-clicked inactive tab for split and move actions without switching active tab first', async() => {
    const { useEditorStore } = await import('@/store/editor')
    const { showContextMenu } = await import('@/contextMenu/tabs')
    const store = useEditorStore()

    const tabA = makeTab('tab-a', 'a.md')
    const tabB = makeTab('tab-b', 'b.md')
    store.tabs = [tabA, tabB]
    store.currentFile = tabA
    store.paneLayout = createSinglePaneLayout(['tab-a', 'tab-b'], 'tab-a', 'pane-1')

    const splitSpy = vi.spyOn(store, 'SPLIT_PANE_WITH_TAB').mockImplementation(() => {})
    showContextMenu({ clientX: 10, clientY: 10 }, tabB, 'pane-1')

    expect(capturedItems).toHaveLength(1)
    const splitRight = capturedItems[0]!.find((item) => item.id === 'splitRightMove')
    expect(splitRight).toBeDefined()
    expect(splitRight?.enabled).toBe(true)
    splitRight!.click?.()

    expect(splitSpy).toHaveBeenCalledWith({
      tabId: 'tab-b',
      targetPaneId: 'pane-1',
      side: 'right'
    })
    expect(store.currentFile?.id).toBe('tab-a')
  })

  it('targets the right-clicked tab when moving to another pane in multi-pane mode', async() => {
    const { useEditorStore } = await import('@/store/editor')
    const { showContextMenu } = await import('@/contextMenu/tabs')
    const store = useEditorStore()

    const tabA = makeTab('tab-a', 'a.md')
    const tabB = makeTab('tab-b', 'b.md')
    const tabC = makeTab('tab-c', 'c.md')
    store.tabs = [tabA, tabB, tabC]
    store.currentFile = tabC
    store.paneLayout = splitPaneWithTab(
      createSinglePaneLayout(['tab-a', 'tab-b', 'tab-c'], 'tab-a', 'pane-1'),
      'pane-1',
      'tab-c',
      'pane-1',
      'right',
      'pane-2',
      'split-1'
    )!

    const moveSpy = vi.spyOn(store, 'MOVE_TAB_TO_PANE').mockImplementation(() => {})
    showContextMenu({ clientX: 20, clientY: 20 }, tabB, 'pane-1')

    expect(capturedItems).toHaveLength(1)
    const moveOther = capturedItems[0]!.find((item) => item.id === 'moveToOtherPane')
    expect(moveOther).toBeDefined()
    moveOther!.click?.()

    expect(moveSpy).toHaveBeenCalledWith({
      tabId: 'tab-b',
      targetPaneId: 'pane-2'
    })
  })
})
