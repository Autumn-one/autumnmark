import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createSinglePaneLayout, setPaneSourceCode, splitPaneWithTab } from '@shared/editorPanes'

const { ipcSend } = vi.hoisted(() => {
  const send = vi.fn()
  Object.assign(window, {
    path: {
      sep: '/',
      dirname: (p: string) => p.substring(0, p.lastIndexOf('/')),
      basename: (p: string) => p.split('/').pop()
    },
    fileUtils: { isSamePathSync: (a: string, b: string) => a === b },
    marktext: { env: { windowId: 7 } },
    electron: {
      clipboard: { writeText: vi.fn() },
      ipcRenderer: { send, on: vi.fn(), invoke: vi.fn(async() => {}) }
    }
  })
  return { ipcSend: send }
})

vi.mock('@/services/notification', () => ({ default: { notify: vi.fn() } }))

import { useEditorStore } from '@/store/editor'
import { createDocumentState } from '@/store/help'
import { usePreferencesStore } from '@/store/preferences'

const makeDoc = (name: string) =>
  createDocumentState({
    pathname: `/notes/${name}.md`,
    filename: `${name}.md`,
    markdown: `# ${name}\n`
  })

describe('per-pane source code mode', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('toggles source mode only for the targeted pane and syncs preferences when switching focus', () => {
    const store = useEditorStore()
    const preferences = usePreferencesStore()
    const a = makeDoc('a')
    const b = makeDoc('b')
    store.tabs = [a, b]
    const initial = createSinglePaneLayout([a.id, b.id], a.id, 'pane-1')
    store.paneLayout = splitPaneWithTab(initial, 'pane-1', b.id, 'pane-1', 'right', 'pane-2', 'split-1')!
    store.syncCurrentFileFromActivePane(false)

    // Active pane is pane-2; toggling pane-2 leaves pane-1 in WYSIWYG.
    store.TOGGLE_PANE_SOURCE_CODE('pane-2')
    expect(store.isPaneSourceMode('pane-2')).toBe(true)
    expect(store.isPaneSourceMode('pane-1')).toBe(false)
    expect(preferences.sourceCode).toBe(true)
    expect(ipcSend).toHaveBeenLastCalledWith('mt::view-layout-changed', 7, { sourceCode: true })

    // Switching focus to pane-1 syncs preferences.sourceCode and menu state to false without altering pane-2.
    store.FOCUS_PANE('pane-1')
    expect(store.isPaneSourceMode('pane-1')).toBe(false)
    expect(store.isPaneSourceMode('pane-2')).toBe(true)
    expect(preferences.sourceCode).toBe(false)
    expect(ipcSend).toHaveBeenLastCalledWith('mt::view-layout-changed', 7, { sourceCode: false })

    // Toggling an explicit inactive pane (pane-2) leaves pane-1 untouched and keeps preferences synced to active pane-1.
    store.TOGGLE_PANE_SOURCE_CODE('pane-2')
    expect(store.isPaneSourceMode('pane-2')).toBe(false)
    expect(store.isPaneSourceMode('pane-1')).toBe(false)
    expect(preferences.sourceCode).toBe(false)
  })

  it('respects readOnly/modeChanging and split editor layout restrictions', () => {
    const store = useEditorStore()
    const preferences = usePreferencesStore()
    const a = makeDoc('a')
    const b = makeDoc('b')
    b.readOnly = true
    store.tabs = [a, b]
    const initial = createSinglePaneLayout([a.id, b.id], a.id, 'pane-1')
    store.paneLayout = splitPaneWithTab(initial, 'pane-1', b.id, 'pane-1', 'right', 'pane-2', 'split-1')!
    store.syncCurrentFileFromActivePane(false)

    store.TOGGLE_PANE_SOURCE_CODE('pane-2')
    expect(store.isPaneSourceMode('pane-2')).toBe(false)

    // Pane-1 is editable and can enter source mode.
    store.TOGGLE_PANE_SOURCE_CODE('pane-1')
    expect(store.isPaneSourceMode('pane-1')).toBe(true)

    // Split editor layout forces source mode on all panes and blocks toggling.
    preferences.editorLayout = 'split'
    expect(store.isPaneSourceMode('pane-1')).toBe(true)
    expect(store.isPaneSourceMode('pane-2')).toBe(true)
    store.TOGGLE_PANE_SOURCE_CODE('pane-1')
    expect(store.isPaneSourceMode('pane-1')).toBe(true)

    store.CLEAR_ALL_PANE_SOURCE_CODE()
    preferences.editorLayout = 'wysiwyg'
    expect(store.isPaneSourceMode('pane-1')).toBe(false)
    expect(store.isPaneSourceMode('pane-2')).toBe(false)
  })

  it('restores per-pane source mode and migrates legacy single-mode snapshots', () => {
    const store = useEditorStore()
    const preferences = usePreferencesStore()
    const a = makeDoc('a')
    const b = makeDoc('b')
    const initial = createSinglePaneLayout([a.id, b.id], a.id, 'pane-1')
    const twoPanes = splitPaneWithTab(initial, 'pane-1', b.id, 'pane-1', 'right', 'pane-2', 'split-1')!
    const persisted = setPaneSourceCode(twoPanes, 'pane-2', true)

    store.RESTORE_PANE_LAYOUT([a, b], persisted, b.id)
    expect(store.isPaneSourceMode('pane-1')).toBe(false)
    expect(store.isPaneSourceMode('pane-2')).toBe(true)
    expect(preferences.sourceCode).toBe(true)

    // Legacy snapshot: no leaf has sourceCode, but window mode had sourceCode enabled.
    preferences.sourceCode = true
    store.RESTORE_PANE_LAYOUT([a, b], twoPanes, a.id)
    expect(store.isPaneSourceMode('pane-1')).toBe(true)
    expect(store.isPaneSourceMode('pane-2')).toBe(true)
  })
})
