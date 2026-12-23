import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, ref, type App } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'

const { ipcListeners } = vi.hoisted(() => {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>()
  Object.assign(window, {
    marktext: { env: { windowId: 7 } },
    electron: {
      ipcRenderer: {
        send: vi.fn(),
        on: vi.fn((channel: string, handler: (...args: unknown[]) => void) => {
          const list = listeners.get(channel) ?? []
          list.push(handler)
          listeners.set(channel, list)
          return () => {
            const current = listeners.get(channel)
            if (!current) return
            const index = current.indexOf(handler)
            if (index >= 0) current.splice(index, 1)
          }
        }),
        invoke: vi.fn(async() => {})
      },
      windowControl: {
        popupMenu: vi.fn()
      }
    },
    path: {
      sep: '/',
      dirname: (p: string) => p,
      normalize: (p: string) => p,
      basename: (p: string) => p.split('/').pop()
    }
  })
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  }
  return { ipcListeners: listeners }
})
let lastContextMenuItems: ContextMenuItem[] = []
const chatHistoryTurnSpy = vi.fn()
let chatMountCount = 0

vi.mock('electron-log/renderer', () => ({ default: { info: vi.fn(), warn: vi.fn() } }))
vi.mock('@/services/notification', () => ({ default: { notify: vi.fn() } }))
vi.mock('@/store/checkpoint', () => ({ scheduleWindowCheckpoint: vi.fn() }))
vi.mock('@/contextMenu/popupMenu', () => ({
  popupContextMenu: vi.fn((items: Array<ContextMenuItem | null | undefined>) => {
    lastContextMenuItems = items.filter((item): item is ContextMenuItem => !!item)
  })
}))
vi.mock('@/components/iconTooltip/index.vue', () => ({
  default: { template: '<span><slot /></span>' }
}))
vi.mock('@/components/sideBar/tree.vue', () => ({
  default: {
    template: '<div class="mock-tree">Files<slot name="search" /></div>'
  }
}))
vi.mock('@/components/sideBar/toc.vue', () => ({
  default: {
    props: { visible: Boolean },
    setup(_props: { visible?: boolean }, { expose }: { expose: (exposed: Record<string, unknown>) => void }) {
      expose({ hasHeadings: false, canToggleAll: false, allCollapsed: false, toggleAll: vi.fn(), setAllExpanded: vi.fn() })
      return {}
    },
    template: '<div class="mock-toc" :data-visible="String(visible)">Outline</div>'
  }
}))
vi.mock('@/components/sideBar/search.vue', () => ({
  default: {
    emits: ['back'],
    setup() {
      const query = ref('')
      return { query }
    },
    template: '<div class="side-bar-search"><input v-model="query" class="mock-search-input" /><button class="mock-search-back" @click="$emit(\'back\')">Back</button></div>'
  }
}))
vi.mock('@/components/sideBar/documentChat.vue', () => ({
  default: {
    props: { visible: Boolean },
    setup(_props: { visible?: boolean }, { expose }: { expose: (exposed: Record<string, unknown>) => void }) {
      chatMountCount += 1
      const draft = ref('')
      expose({
        showHistoryTurn: chatHistoryTurnSpy
      })
      return { draft }
    },
    template: '<div class="mock-chat" :data-visible="String(visible)"><textarea v-model="draft" class="mock-chat-draft" /></div>'
  }
}))

import SideBar from '@/components/sideBar/index.vue'
import { useLayoutStore } from '@/store/layout'
import { useListenForMainStore } from '@/store/listenForMain'
import {
  createDefaultLayout,
  normalizeWindowLayout
} from '../../../src/shared/applicationState/defaults'
import { viewLayoutChanged } from '../../../src/main/menu/actions/view'

let mountedApp: App | undefined
const originalInnerWidth = window.innerWidth

const setViewportWidth = (width: number): void => {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
  window.dispatchEvent(new Event('resize'))
}

const emitIpc = (channel: string, ...args: unknown[]): void => {
  for (const handler of ipcListeners.get(channel) ?? []) {
    handler({}, ...args)
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  ipcListeners.clear()
  lastContextMenuItems = []
  chatMountCount = 0
  chatHistoryTurnSpy.mockReset()
  vi.clearAllMocks()
  setViewportWidth(1280)
})

afterEach(() => {
  mountedApp?.unmount()
  mountedApp = undefined
  document.body.innerHTML = ''
  setViewportWidth(originalInnerWidth)
})

describe('dual sidebar normalization and layout store', () => {
  it('normalizes legacy layouts, migrates themeAi, and enforces single-ownership invariants', () => {
    const legacy = normalizeWindowLayout({
      sidebar: {
        visible: true,
        activeView: 'themeAi',
        preferredWidthPx: 120,
        openedFiles: { expanded: false, preferredHeightPx: 96 }
      }
    })
    expect(legacy.sidebar).toEqual({
      visible: true,
      activeView: 'documentChat',
      preferredWidthPx: 220,
      openedFiles: { expanded: false, preferredHeightPx: 96 }
    })
    expect(legacy.rightSidebar).toEqual({
      visible: false,
      activeView: 'documentChat',
      preferredWidthPx: 320,
      panels: []
    })

    const split = normalizeWindowLayout({
      sidebar: {
        visible: true,
        activeView: 'search',
        preferredWidthPx: 300,
        openedFiles: { expanded: true, preferredHeightPx: 112 }
      },
      rightSidebar: {
        visible: true,
        activeView: 'outline',
        preferredWidthPx: 360,
        panels: ['themeAi', 'files', 'files']
      }
    })
    expect(split.rightSidebar.panels).toEqual(['files', 'documentChat'])
    expect(split.rightSidebar.activeView).toBe('files')
    expect(split.sidebar.activeView).toBe('outline')

    const allRight = normalizeWindowLayout({
      sidebar: { visible: true, activeView: 'files', preferredWidthPx: 280 },
      rightSidebar: {
        visible: true,
        activeView: 'search',
        preferredWidthPx: 350,
        panels: ['documentChat', 'outline', 'files']
      }
    })
    expect(allRight.sidebar.visible).toBe(false)
    expect(allRight.rightSidebar.visible).toBe(true)
    expect(allRight.rightSidebar.activeView).toBe('search')
  })

  it('handles panel moves, search preservation, reset, and plain IPC-cloneable snapshots', () => {
    const store = useLayoutStore()
    const initial = createDefaultLayout()
    initial.sidebar.visible = true
    initial.sidebar.activeView = 'files'
    initial.sidebar.openedFiles = { expanded: false, preferredHeightPx: 188 }
    store.INITIALIZE_WINDOW_LAYOUT(initial)

    // Moving a non-active panel preserves the source side active view.
    store.movePanel('documentChat', 'right')
    expect(store.leftActiveView).toBe('files')
    expect(store.rightPanels).toEqual(['documentChat'])
    expect(store.rightActiveView).toBe('documentChat')
    expect(store.effectiveRightVisible).toBe(true)

    // Moving the active panel falls back to another panel on the source side.
    store.selectPaneView('left', 'outline')
    store.movePanel('outline', 'right')
    expect(store.leftActiveView).toBe('files')
    expect(store.rightPanels).toEqual(['outline', 'documentChat'])
    expect(store.rightActiveView).toBe('outline')

    // Moving files while search is active preserves search on the target side.
    store.selectPaneView('left', 'search')
    store.movePanel('files', 'right')
    expect(store.leftPanels).toEqual([])
    expect(store.effectiveLeftVisible).toBe(false)
    expect(store.rightPanels).toEqual(['files', 'outline', 'documentChat'])
    expect(store.rightActiveView).toBe('search')

    const captured = store.CAPTURE_WINDOW_LAYOUT()
    expect(structuredClone(captured)).toEqual(captured)

    // Reset returns all panels to left, makes left visible, and preserves openedFiles.
    store.resetSidebarLayout()
    expect(store.rightPanels).toEqual([])
    expect(store.effectiveRightVisible).toBe(false)
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.leftActiveView).toBe('search')
    expect(store.CAPTURE_WINDOW_LAYOUT().sidebar.openedFiles).toEqual({
      expanded: false,
      preferredHeightPx: 188
    })
  })

  it('applies targeted showToc toggle rules and legacy mt::set-view-layout reveal without disturbing the other side', () => {
    const store = useLayoutStore()
    store.INITIALIZE_WINDOW_LAYOUT(createDefaultLayout())
    store.LISTEN_FOR_LAYOUT()

    store.movePanel('outline', 'right')
    store.movePanel('documentChat', 'right')
    store.toggleSidebar('left') // open left with files
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.leftActiveView).toBe('files')
    expect(store.rightActiveView).toBe('documentChat')

    // Reveal outline on right.
    store.TOGGLE_LAYOUT_ENTRY('showToc')
    expect(store.rightActiveView).toBe('outline')
    expect(store.showToc).toBe(true)

    // Toggling outline again when files is NOT on the same side switches to same-side sibling (documentChat).
    store.TOGGLE_LAYOUT_ENTRY('showToc')
    expect(store.rightActiveView).toBe('documentChat')
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.leftActiveView).toBe('files')

    // When outline is alone on right, moving its sibling away leaves outline active; toggling hides only right.
    store.movePanel('documentChat', 'left')
    expect(store.showToc).toBe(true)
    store.TOGGLE_LAYOUT_ENTRY('showToc')
    expect(store.effectiveRightVisible).toBe(false)
    expect(store.effectiveLeftVisible).toBe(true)
    store.TOGGLE_LAYOUT_ENTRY('showToc')
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.showToc).toBe(true)

    // Legacy mt::set-view-layout with rightColumn targets owning side only, without opening hidden left.
    store.movePanel('documentChat', 'right')
    store.SET_LAYOUT({ showSideBar: false, showRightSideBar: false })
    expect(store.effectiveLeftVisible).toBe(false)
    expect(store.effectiveRightVisible).toBe(false)

    emitIpc('mt::set-view-layout', { rightColumn: 'documentChat' })
    expect(store.effectiveLeftVisible).toBe(false)
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.rightActiveView).toBe('documentChat')
  })

  it('replaces the visible sidebar with the picker without persisting layout changes', () => {
    const store = useLayoutStore()
    const state = createDefaultLayout()
    state.sidebar.visible = true
    state.sidebar.preferredWidthPx = 340
    state.rightSidebar = {
      visible: true,
      activeView: 'documentChat',
      preferredWidthPx: 400,
      panels: ['documentChat']
    }
    const changed = vi.fn()
    store.INITIALIZE_WINDOW_LAYOUT(state, changed)
    setViewportWidth(800)
    const before = store.CAPTURE_WINDOW_LAYOUT()
    const width = store.effectiveLeftWidth
    store.themePickerOpen = true
    expect(store.themePickerSide).toBe('left')
    expect(store.themePickerWidth).toBe(width)
    expect(store.effectiveLeftVisible).toBe(false)
    expect(store.effectiveRightVisible).toBe(false)
    store.toggleSidebar('left')
    store.toggleSidebar('right')
    store.revealPanel('outline')
    store.SET_LAYOUT({ rightColumn: 'search', showSideBar: false })
    expect(store.CAPTURE_WINDOW_LAYOUT()).toEqual(before)
    store.themePickerOpen = false
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.effectiveRightVisible).toBe(true)
    expect(changed).not.toHaveBeenCalled()

    setViewportWidth(720)
    store.revealPanel('documentChat')
    store.themePickerOpen = true
    expect(store.themePickerSide).toBe('right')
    expect(store.themePickerWidth).toBe(400)
    expect(store.effectiveRightVisible).toBe(false)
    store.themePickerOpen = false
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.effectiveRightWidth).toBe(400)
  })

  it('enforces dual width budget, 759/760px narrow threshold, active-side promotion, and consistent drag commit', async() => {
    const store = useLayoutStore()
    const state = createDefaultLayout()
    state.sidebar.visible = true
    state.sidebar.preferredWidthPx = 300
    state.rightSidebar = {
      visible: true,
      activeView: 'documentChat',
      preferredWidthPx: 460,
      panels: ['documentChat']
    }
    const changed = vi.fn()
    store.INITIALIZE_WINDOW_LAYOUT(state, changed)

    // At 800px: budget = 480, surplus = 40 -> left excess 80, right excess 240 -> 230 + 250 = 480.
    setViewportWidth(800)
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.effectiveLeftWidth).toBe(230)
    expect(store.effectiveRightWidth).toBe(250)
    expect(store.effectiveLeftWidth + store.effectiveRightWidth).toBeLessThanOrEqual(800 - 320)
    expect(store.CAPTURE_WINDOW_LAYOUT().sidebar.preferredWidthPx).toBe(300)
    expect(store.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(460)
    expect(changed).not.toHaveBeenCalled()

    // Exact boundary: 760px fits both at 220 + 220.
    setViewportWidth(760)
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.effectiveLeftWidth).toBe(220)
    expect(store.effectiveRightWidth).toBe(220)

    // 759px collapses the non-lastActiveSide temporarily without mutating preferences.
    setViewportWidth(759)
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.effectiveRightVisible).toBe(false)

    // Clicking unchecked collapsed right side promotes it to lastActiveSide instead of permanently hiding it.
    store.TOGGLE_LAYOUT_ENTRY('showRightSideBar')
    expect(store.effectiveLeftVisible).toBe(false)
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.CAPTURE_WINDOW_LAYOUT().sidebar.visible).toBe(true)
    expect(store.CAPTURE_WINDOW_LAYOUT().rightSidebar.visible).toBe(true)

    // Switching back to left promotes left again.
    store.TOGGLE_LAYOUT_ENTRY('showSideBar')
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.effectiveRightVisible).toBe(false)

    // Widening back restores both sides with untouched preferred widths.
    setViewportWidth(1200)
    expect(store.effectiveLeftVisible).toBe(true)
    expect(store.effectiveRightVisible).toBe(true)
    expect(store.effectiveLeftWidth).toBe(300)
    expect(store.effectiveRightWidth).toBe(460)

    // Drag starts from effective width and preview matches committed width in cramped viewport.
    setViewportWidth(800)
    const startEffective = store.effectiveLeftWidth
    expect(startEffective).toBe(230)
    store.previewSidebarDrag('left', startEffective + 20)
    const previewLeft = store.effectiveLeftWidth
    const previewRight = store.effectiveRightWidth
    expect(previewLeft).toBe(250)
    expect(previewRight).toBe(230)
    store.commitSidebarDrag('left')
    expect(store.effectiveLeftWidth).toBe(previewLeft)
    expect(store.effectiveRightWidth).toBe(previewRight)
  })

  it('syncs left and right sidebar enabled and checked menu states per window', () => {
    const items: Record<string, { checked: boolean; enabled: boolean }> = {
      sideBarMenuItem: { checked: false, enabled: true },
      rightSideBarMenuItem: { checked: false, enabled: false },
      tocMenuItem: { checked: false, enabled: true },
      tabBarMenuItem: { checked: false, enabled: true }
    }
    const fakeMenu = {
      getMenuItemById: (id: string) => items[id] ?? null
    } as unknown as Electron.Menu

    viewLayoutChanged(fakeMenu, {
      showSideBar: false,
      showRightSideBar: true,
      sideBarEnabled: false,
      rightSideBarEnabled: true,
      showToc: true,
      showTabBar: false
    })

    expect(items.sideBarMenuItem).toEqual({ checked: false, enabled: false })
    expect(items.rightSideBarMenuItem).toEqual({ checked: true, enabled: true })
    expect(items.tocMenuItem.checked).toBe(true)
  })
})

describe('dual sidebar DOM and Teleport interactions', () => {
  const mountSideBar = async() => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const layoutStore = useLayoutStore()
    const listenStore = useListenForMainStore()
    const layout = createDefaultLayout()
    layout.sidebar.visible = true
    layout.sidebar.activeView = 'files'
    layoutStore.INITIALIZE_WINDOW_LAYOUT(layout)

    const root = document.createElement('div')
    document.body.append(root)
    const hostRef = ref<InstanceType<typeof SideBar> | null>(null)
    const Wrapper = {
      components: { SideBar },
      setup() {
        return {
          hostRef,
          readMarkdown: () => '',
          editMarkdown: () => {},
          chatEditor: {
            read: async() => undefined,
            viewport: () => undefined,
            edit: async() => false
          }
        }
      },
      template: `
        <SideBar
          ref="hostRef"
          :read-markdown="readMarkdown"
          :edit-markdown="editMarkdown"
          :chat-editor="chatEditor"
          :chat-document-loading="false"
        >
          <div class="editor-middle">Editor</div>
        </SideBar>`
    }

    mountedApp = createApp(Wrapper)
    mountedApp
      .use(pinia)
      .use(createI18n({ legacy: false, locale: 'en', missingWarn: false, fallbackWarn: false }))
    mountedApp.mount(root)
    await nextTick()
    await nextTick()
    return { root, layoutStore, listenStore, hostRef }
  }

  it('keeps single .side-bar element by default, preserves AI draft across move, and keeps unique IDs', async() => {
    const { root, layoutStore } = await mountSideBar()

    // Empty right container must not carry .side-bar (preserves E2E strict-mode selectors).
    expect(root.querySelectorAll('.side-bar').length).toBe(1)
    expect(root.querySelectorAll('.sidebar-footer').length).toBe(1)
    expect(chatMountCount).toBe(0)

    // Activate AI chat on left and type a draft.
    root.querySelector<HTMLButtonElement>('#sidebar-tab-documentChat')?.click()
    await nextTick()
    expect(chatMountCount).toBe(1)
    const textarea = root.querySelector<HTMLTextAreaElement>('.mock-chat-draft')
    if (!textarea) throw new Error('Missing mock chat textarea')
    textarea.value = 'Unsent prompt draft'
    textarea.dispatchEvent(new Event('input'))
    await nextTick()

    // Right-click AI tab and move it to the right sidebar.
    root.querySelector<HTMLButtonElement>('#sidebar-tab-documentChat')?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, clientX: 50, clientY: 20 })
    )
    const moveToRight = lastContextMenuItems.find((item) => item.label === 'sideBar.contextMenu.moveToRight')
    expect(moveToRight).toBeDefined()
    moveToRight?.click?.()
    await nextTick()
    await nextTick()

    // Chat component was teleported without remounting and retained its draft.
    expect(chatMountCount).toBe(1)
    const rightPane = root.querySelector<HTMLElement>('[data-sidebar-side="right"]')
    if (!rightPane) throw new Error('Missing right sidebar pane')
    const movedTextarea = rightPane.querySelector<HTMLTextAreaElement>('.mock-chat-draft')
    if (!movedTextarea) throw new Error('Missing moved chat textarea')
    expect(movedTextarea).toBe(textarea)
    expect(movedTextarea.value).toBe('Unsent prompt draft')
    expect(rightPane.classList.contains('side-bar')).toBe(true)
    expect(rightPane.classList.contains('side-bar-single')).toBe(true)
    expect(document.activeElement?.id).toBe('sidebar-tab-documentChat')
    expect(document.activeElement?.getAttribute('tabindex')).toBe('0')

    // Footer remains rendered only once (on left while left is visible).
    expect(root.querySelectorAll('.sidebar-footer').length).toBe(1)
    expect(rightPane.querySelector('.sidebar-footer')).toBeNull()

    // Tab and panel IDs remain globally unique.
    for (const id of ['files', 'outline', 'documentChat']) {
      expect(root.querySelectorAll(`#sidebar-tab-${id}`).length).toBe(1)
      expect(root.querySelectorAll(`#sidebar-panel-${id}`).length).toBe(1)
    }

    // Move outline to right as well; left files and right outline/AI switch independently.
    layoutStore.movePanel('outline', 'right')
    await nextTick()
    expect(layoutStore.leftActiveView).toBe('files')
    expect(layoutStore.rightActiveView).toBe('outline')
    rightPane.querySelector<HTMLButtonElement>('#sidebar-tab-documentChat')?.click()
    await nextTick()
    expect(layoutStore.leftActiveView).toBe('files')
    expect(layoutStore.rightActiveView).toBe('documentChat')
  })

  it('moves footer to right when all panels are on right and recovers cleanly via reset', async() => {
    const { root, layoutStore } = await mountSideBar()

    layoutStore.movePanel('files', 'right')
    layoutStore.movePanel('outline', 'right')
    layoutStore.movePanel('documentChat', 'right')
    await nextTick()

    const leftPane = root.querySelector<HTMLElement>('[data-sidebar-side="left"]')
    const rightPane = root.querySelector<HTMLElement>('[data-sidebar-side="right"]')
    if (!leftPane || !rightPane) throw new Error('Missing sidebar panes')
    expect(leftPane.classList.contains('side-bar')).toBe(false)
    expect(rightPane.classList.contains('side-bar')).toBe(true)
    expect(root.querySelectorAll('.sidebar-footer').length).toBe(1)
    expect(rightPane.querySelector('.sidebar-footer')).not.toBeNull()

    // Trigger reset from right tab context menu.
    rightPane.querySelector<HTMLButtonElement>('#sidebar-tab-documentChat')?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, clientX: 600, clientY: 20 })
    )
    const resetItem = lastContextMenuItems.find((item) => item.label === 'sideBar.contextMenu.resetLayout')
    expect(resetItem).toBeDefined()
    resetItem?.click?.()
    await nextTick()

    expect(layoutStore.rightPanels).toEqual([])
    expect(layoutStore.effectiveLeftVisible).toBe(true)
    expect(root.querySelectorAll('.side-bar').length).toBe(1)
    expect(leftPane.querySelector('.sidebar-footer')).not.toBeNull()
  })

  it('reveals hidden right sidebar on the right via history turn and folder search', async() => {
    const { root, layoutStore, listenStore, hostRef } = await mountSideBar()

    // Move AI and files to right, then hide right sidebar.
    layoutStore.movePanel('documentChat', 'right')
    layoutStore.movePanel('files', 'right')
    layoutStore.SET_LAYOUT({ showSideBar: false, showRightSideBar: false })
    await nextTick()
    expect(layoutStore.effectiveLeftVisible).toBe(false)
    expect(layoutStore.effectiveRightVisible).toBe(false)

    // Reveal AI chat (as history jump does) and invoke exposed showHistoryTurn.
    layoutStore.revealPanel('documentChat')
    await nextTick()
    hostRef.value?.showHistoryTurn('chat-1', 'turn-2')
    expect(layoutStore.effectiveLeftVisible).toBe(false)
    expect(layoutStore.effectiveRightVisible).toBe(true)
    expect(chatHistoryTurnSpy).toHaveBeenCalledWith('chat-1', 'turn-2')

    // Hide right again, then trigger findInFolder: search opens in right sidebar.
    layoutStore.SET_LAYOUT({ showRightSideBar: false })
    await nextTick()
    listenStore.EDITOR_EDIT_ACTION('findInFolder')
    await nextTick()
    const rightPane = root.querySelector<HTMLElement>('[data-sidebar-side="right"]')
    if (!rightPane) throw new Error('Missing right sidebar pane')
    expect(layoutStore.effectiveLeftVisible).toBe(false)
    expect(layoutStore.effectiveRightVisible).toBe(true)
    expect(layoutStore.rightActiveView).toBe('search')
    expect(rightPane.querySelector('.side-bar-search')).not.toBeNull()
  })

  it('keeps preferred widths on no-op separator click, non-primary click, and constrained 760px keyboard resize, while committing real drags consistently', async() => {
    const { root, layoutStore } = await mountSideBar()
    const state = createDefaultLayout()
    state.sidebar.visible = true
    state.sidebar.preferredWidthPx = 300
    state.rightSidebar = {
      visible: true,
      activeView: 'documentChat',
      preferredWidthPx: 460,
      panels: ['documentChat']
    }
    const changed = vi.fn()
    layoutStore.INITIALIZE_WINDOW_LAYOUT(state, changed)
    await nextTick()

    const leftDragBar = root.querySelector<HTMLElement>('[data-sidebar-side="left"] .drag-bar')
    const rightDragBar = root.querySelector<HTMLElement>('[data-sidebar-side="right"] .drag-bar')
    if (!leftDragBar || !rightDragBar) throw new Error('Missing drag bars')

    // At 800px, effective widths are clipped to 230 / 250 while preferences stay 300 / 460.
    setViewportWidth(800)
    await nextTick()
    expect(layoutStore.effectiveLeftWidth).toBe(230)
    expect(layoutStore.effectiveRightWidth).toBe(250)

    // No-op primary click on separator must not overwrite either preferred width.
    leftDragBar.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 230, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: 230, bubbles: true }))
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().sidebar.preferredWidthPx).toBe(300)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(460)
    expect(changed).not.toHaveBeenCalled()

    // Direct store no-op preview + commit must also preserve preferences.
    layoutStore.previewSidebarDrag('left', layoutStore.effectiveLeftWidth)
    layoutStore.commitSidebarDrag('left')
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().sidebar.preferredWidthPx).toBe(300)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(460)
    expect(changed).not.toHaveBeenCalled()

    // Secondary button mousedown + drag must be ignored completely.
    rightDragBar.dispatchEvent(new MouseEvent('mousedown', { button: 2, clientX: 550, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mousemove', { button: 2, clientX: 520, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mouseup', { button: 2, clientX: 520, bubbles: true }))
    expect(layoutStore.effectiveRightWidth).toBe(250)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(460)
    expect(changed).not.toHaveBeenCalled()

    // At 760px (220 + 220, zero slack), keyboard resize attempts must not overwrite preferences.
    setViewportWidth(760)
    await nextTick()
    expect(layoutStore.effectiveLeftWidth).toBe(220)
    expect(layoutStore.effectiveRightWidth).toBe(220)
    leftDragBar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    rightDragBar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().sidebar.preferredWidthPx).toBe(300)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(460)
    expect(changed).not.toHaveBeenCalled()

    // Widening back to 1200px restores the original 300 / 460 preferred widths.
    setViewportWidth(1200)
    await nextTick()
    expect(layoutStore.effectiveLeftWidth).toBe(300)
    expect(layoutStore.effectiveRightWidth).toBe(460)

    // Real mouse drag on left separator at 800px previews and commits matching widths.
    setViewportWidth(800)
    await nextTick()
    leftDragBar.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 230, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mousemove', { button: 0, clientX: 250, bubbles: true }))
    expect(layoutStore.effectiveLeftWidth).toBe(250)
    expect(layoutStore.effectiveRightWidth).toBe(230)
    document.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: 250, bubbles: true }))
    expect(layoutStore.effectiveLeftWidth).toBe(250)
    expect(layoutStore.effectiveRightWidth).toBe(230)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().sidebar.preferredWidthPx).toBe(250)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(230)

    // Real mouse drag on right separator (moving left widens right pane) previews and commits consistently.
    rightDragBar.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 570, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mousemove', { button: 0, clientX: 550, bubbles: true }))
    expect(layoutStore.effectiveRightWidth).toBe(250)
    expect(layoutStore.effectiveLeftWidth).toBe(230)
    document.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: 550, bubbles: true }))
    expect(layoutStore.effectiveRightWidth).toBe(250)
    expect(layoutStore.effectiveLeftWidth).toBe(230)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().rightSidebar.preferredWidthPx).toBe(250)
    expect(layoutStore.CAPTURE_WINDOW_LAYOUT().sidebar.preferredWidthPx).toBe(230)
  })
})
