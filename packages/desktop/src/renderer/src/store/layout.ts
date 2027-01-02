import { computed, ref, watch, onScopeDispose } from 'vue'
import { defineStore } from 'pinia'
import bus from '../bus'
import { usePreferencesStore } from './preferences'
import { useEditorStore } from './editor'
import type {
  SidebarPanelId,
  SidebarSide,
  SidebarView,
  TabBarMode,
  WindowLayoutState
} from '@shared/types/applicationState'
import {
  DEFAULT_LEFT_SIDEBAR_WIDTH,
  DEFAULT_RIGHT_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  createDefaultLayout,
  getLeftSidebarPanels,
  normalizeRightSidebarPanels,
  normalizeSidebarView,
  normalizeWindowLayout,
  resolveTabBarMode,
  serializeTabBarState
} from '@shared/applicationState/defaults'
import { MIN_EDITOR_WIDTH } from '@/util/editorLayout'

interface LayoutPartial {
  rightColumn?: string
  showSideBar?: boolean
  showRightSideBar?: boolean
  showTabBar?: boolean
  tabBarMode?: TabBarMode
  sideBarWidth?: number | string
  rightSideBarWidth?: number | string
}

export type LayoutEntry = 'showSideBar' | 'showRightSideBar' | 'showTabBar' | 'showToc'

const defaultLayout = createDefaultLayout()

const normalizeWidth = (width: unknown, fallback: number): number => {
  const numericWidth = Number(width)
  return Number.isFinite(numericWidth)
    ? Math.max(MIN_SIDEBAR_WIDTH, Math.round(numericWidth))
    : fallback
}

export interface SidebarLayoutMetrics {
  leftVisible: boolean
  rightVisible: boolean
  leftWidth: number
  rightWidth: number
  leftMaxWidth: number
  rightMaxWidth: number
}

export const computeSidebarLayoutMetrics = ({
  viewportWidth,
  leftWanted,
  rightWanted,
  leftPreferredWidth,
  rightPreferredWidth,
  lastActiveSide,
  dragPreview
}: {
  viewportWidth: number
  leftWanted: boolean
  rightWanted: boolean
  leftPreferredWidth: number
  rightPreferredWidth: number
  lastActiveSide: SidebarSide
  dragPreview: { side: SidebarSide; width: number } | null
}): SidebarLayoutMetrics => {
  const budget = Math.max(0, viewportWidth - MIN_EDITOR_WIDTH)
  const singleMax = Math.max(MIN_SIDEBAR_WIDTH, budget)
  const dualMax = Math.max(MIN_SIDEBAR_WIDTH, budget - MIN_SIDEBAR_WIDTH)

  if (!leftWanted && !rightWanted) {
    return {
      leftVisible: false,
      rightVisible: false,
      leftWidth: 0,
      rightWidth: 0,
      leftMaxWidth: singleMax,
      rightMaxWidth: singleMax
    }
  }

  if (leftWanted && !rightWanted) {
    const target = dragPreview?.side === 'left' ? dragPreview.width : leftPreferredWidth
    return {
      leftVisible: true,
      rightVisible: false,
      leftWidth: Math.min(singleMax, Math.max(MIN_SIDEBAR_WIDTH, target)),
      rightWidth: 0,
      leftMaxWidth: singleMax,
      rightMaxWidth: singleMax
    }
  }

  if (!leftWanted && rightWanted) {
    const target = dragPreview?.side === 'right' ? dragPreview.width : rightPreferredWidth
    return {
      leftVisible: false,
      rightVisible: true,
      leftWidth: 0,
      rightWidth: Math.min(singleMax, Math.max(MIN_SIDEBAR_WIDTH, target)),
      leftMaxWidth: singleMax,
      rightMaxWidth: singleMax
    }
  }

  // Narrow viewports below 2 * MIN_SIDEBAR_WIDTH + MIN_EDITOR_WIDTH collapse the inactive side temporarily.
  if (budget < MIN_SIDEBAR_WIDTH * 2) {
    if (lastActiveSide === 'right') {
      const target = dragPreview?.side === 'right' ? dragPreview.width : rightPreferredWidth
      return {
        leftVisible: false,
        rightVisible: true,
        leftWidth: 0,
        rightWidth: Math.min(singleMax, Math.max(MIN_SIDEBAR_WIDTH, target)),
        leftMaxWidth: singleMax,
        rightMaxWidth: singleMax
      }
    }
    const target = dragPreview?.side === 'left' ? dragPreview.width : leftPreferredWidth
    return {
      leftVisible: true,
      rightVisible: false,
      leftWidth: Math.min(singleMax, Math.max(MIN_SIDEBAR_WIDTH, target)),
      rightWidth: 0,
      leftMaxWidth: singleMax,
      rightMaxWidth: singleMax
    }
  }

  if (dragPreview?.side === 'left') {
    const leftWidth = Math.min(dualMax, Math.max(MIN_SIDEBAR_WIDTH, Math.round(dragPreview.width)))
    const rightWidth = Math.min(
      Math.max(MIN_SIDEBAR_WIDTH, rightPreferredWidth),
      Math.max(MIN_SIDEBAR_WIDTH, budget - leftWidth)
    )
    return {
      leftVisible: true,
      rightVisible: true,
      leftWidth,
      rightWidth,
      leftMaxWidth: dualMax,
      rightMaxWidth: dualMax
    }
  }

  if (dragPreview?.side === 'right') {
    const rightWidth = Math.min(dualMax, Math.max(MIN_SIDEBAR_WIDTH, Math.round(dragPreview.width)))
    const leftWidth = Math.min(
      Math.max(MIN_SIDEBAR_WIDTH, leftPreferredWidth),
      Math.max(MIN_SIDEBAR_WIDTH, budget - rightWidth)
    )
    return {
      leftVisible: true,
      rightVisible: true,
      leftWidth,
      rightWidth,
      leftMaxWidth: dualMax,
      rightMaxWidth: dualMax
    }
  }

  const leftPref = Math.max(MIN_SIDEBAR_WIDTH, Math.round(leftPreferredWidth))
  const rightPref = Math.max(MIN_SIDEBAR_WIDTH, Math.round(rightPreferredWidth))
  if (leftPref + rightPref <= budget) {
    return {
      leftVisible: true,
      rightVisible: true,
      leftWidth: leftPref,
      rightWidth: rightPref,
      leftMaxWidth: dualMax,
      rightMaxWidth: dualMax
    }
  }

  const surplus = budget - MIN_SIDEBAR_WIDTH * 2
  const leftExcess = leftPref - MIN_SIDEBAR_WIDTH
  const rightExcess = rightPref - MIN_SIDEBAR_WIDTH
  const totalExcess = leftExcess + rightExcess
  const leftExtra = totalExcess > 0 ? Math.floor((surplus * leftExcess) / totalExcess) : 0
  const rightExtra = surplus - leftExtra

  return {
    leftVisible: true,
    rightVisible: true,
    leftWidth: MIN_SIDEBAR_WIDTH + leftExtra,
    rightWidth: MIN_SIDEBAR_WIDTH + rightExtra,
    leftMaxWidth: dualMax,
    rightMaxWidth: dualMax
  }
}

export const useLayoutStore = defineStore('layout', () => {
  const preferencesStore = usePreferencesStore()
  let initializing = false
  let changed: (() => void) | undefined

  const openedFilesExpanded = ref(defaultLayout.sidebar.openedFiles.expanded)
  const openedFilesHeight = ref(defaultLayout.sidebar.openedFiles.preferredHeightPx)

  const leftActiveView = ref<SidebarView>(defaultLayout.sidebar.activeView)
  const leftVisible = ref(defaultLayout.sidebar.visible)
  const leftSideBarWidth = ref(defaultLayout.sidebar.preferredWidthPx)

  const rightPanels = ref<SidebarPanelId[]>([...defaultLayout.rightSidebar.panels])
  const rightActiveView = ref<SidebarView>(defaultLayout.rightSidebar.activeView)
  const rightVisible = ref(defaultLayout.rightSidebar.visible)
  const rightSideBarWidth = ref(defaultLayout.rightSidebar.preferredWidthPx)

  const lastActiveSide = ref<SidebarSide>('left')
  const dragPreview = ref<{ side: SidebarSide; width: number } | null>(null)

  const tabBarMode = ref<TabBarMode>(resolveTabBarMode(defaultLayout.tabBar))
  const autoTabBarVisible = ref(false)
  const showTabBar = computed(() =>
    tabBarMode.value === 'auto' ? autoTabBarVisible.value : tabBarMode.value === 'visible'
  )

  const viewportWidth = ref(window.innerWidth)
  const updateViewport = (): void => {
    viewportWidth.value = window.innerWidth
  }
  window.addEventListener('resize', updateViewport)
  onScopeDispose(() => window.removeEventListener('resize', updateViewport))

  const leftPanels = computed<SidebarPanelId[]>(() => getLeftSidebarPanels(rightPanels.value))
  const leftSideBarEnabled = computed<boolean>(() => leftPanels.value.length > 0)
  const rightSideBarEnabled = computed<boolean>(() => rightPanels.value.length > 0)

  const themePickerOpen = ref(false)
  const sidebarInputs = computed(() => ({
    viewportWidth: viewportWidth.value,
    leftWanted: leftSideBarEnabled.value && leftVisible.value,
    rightWanted: rightSideBarEnabled.value && rightVisible.value,
    leftPreferredWidth: leftSideBarWidth.value,
    rightPreferredWidth: rightSideBarWidth.value,
    lastActiveSide: lastActiveSide.value
  }))
  const metrics = computed<SidebarLayoutMetrics>(() =>
    computeSidebarLayoutMetrics({ ...sidebarInputs.value, dragPreview: dragPreview.value })
  )

  // Keep the underlying layout intact so closing the picker restores the same panels.
  const studyFocus = ref(false)
  const effectiveLeftVisible = computed(() => !studyFocus.value && !themePickerOpen.value && metrics.value.leftVisible)
  const effectiveRightVisible = computed(() => !studyFocus.value && !themePickerOpen.value && metrics.value.rightVisible)
  const themePickerSide = computed<SidebarSide>(() => {
    if (metrics.value.leftVisible) return 'left'
    if (metrics.value.rightVisible) return 'right'
    return leftSideBarEnabled.value ? 'left' : 'right'
  })
  const themePickerWidth = computed(() => {
    const { leftWidth, rightWidth, leftMaxWidth, rightMaxWidth } = metrics.value
    if (themePickerSide.value === 'right') return rightWidth || Math.min(rightSideBarWidth.value, rightMaxWidth)
    return leftWidth || Math.min(leftSideBarWidth.value, leftMaxWidth)
  })
  const effectiveLeftWidth = computed<number>(() => metrics.value.leftWidth)
  const effectiveRightWidth = computed<number>(() => metrics.value.rightWidth)
  const leftSideBarMaximumWidth = computed<number>(() => metrics.value.leftMaxWidth)
  const rightSideBarMaximumWidth = computed<number>(() => metrics.value.rightMaxWidth)

  // Legacy aliases retained for existing callers and tests.
  const rightColumn = leftActiveView
  const showSideBar = effectiveLeftVisible
  const sideBarWidth = leftSideBarWidth
  const sideBarMaximumWidth = leftSideBarMaximumWidth
  const effectiveSideBarWidth = effectiveLeftWidth

  const panelSide = (panel: SidebarPanelId): SidebarSide =>
    rightPanels.value.includes(panel) ? 'right' : 'left'

  const viewSide = (view: SidebarView): SidebarSide =>
    view === 'search' ? panelSide('files') : panelSide(view)

  const getPanePanels = (side: SidebarSide): SidebarPanelId[] =>
    side === 'right' ? rightPanels.value : leftPanels.value

  const getPaneActiveView = (side: SidebarSide): SidebarView =>
    side === 'right' ? rightActiveView.value : leftActiveView.value

  const setPaneActiveView = (side: SidebarSide, view: SidebarView): void => {
    if (side === 'right') rightActiveView.value = view
    else leftActiveView.value = view
  }

  const setPaneVisible = (side: SidebarSide, visible: boolean): void => {
    const enabled = side === 'right' ? rightSideBarEnabled.value : leftSideBarEnabled.value
    const nextVisible = enabled && visible
    if (side === 'right') rightVisible.value = nextVisible
    else leftVisible.value = nextVisible
    if (nextVisible) lastActiveSide.value = side
  }

  const isSideEffectivelyVisible = (side: SidebarSide): boolean =>
    side === 'right' ? effectiveRightVisible.value : effectiveLeftVisible.value

  const isViewVisible = (view: SidebarView): boolean => {
    const side = viewSide(view)
    return isSideEffectivelyVisible(side) && getPaneActiveView(side) === view
  }

  const isPanelVisible = (panel: SidebarPanelId): boolean => isViewVisible(panel)

  const showToc = computed<boolean>(() => isPanelVisible('outline'))

  function selectPaneView(side: SidebarSide, view: SidebarView): void {
    if (themePickerOpen.value) return
    const panels = getPanePanels(side)
    const allowed = view === 'search' ? panels.includes('files') : panels.includes(view)
    if (!allowed) return
    setPaneActiveView(side, view)
    lastActiveSide.value = side
  }

  function revealPanel(view: SidebarView): SidebarSide {
    const side = viewSide(view)
    if (themePickerOpen.value) return side
    setPaneActiveView(side, view)
    setPaneVisible(side, true)
    return side
  }

  function toggleSidebar(side: SidebarSide): void {
    if (themePickerOpen.value) return
    const enabled = side === 'right' ? rightSideBarEnabled.value : leftSideBarEnabled.value
    if (!enabled) return
    const currentlyEffective = isSideEffectivelyVisible(side)
    if (!currentlyEffective) {
      // Promote a temporarily collapsed side instead of flipping its preference to hidden.
      setPaneVisible(side, true)
    } else {
      setPaneVisible(side, false)
    }
  }

  function movePanel(panel: SidebarPanelId, targetSide: SidebarSide): void {
    if (themePickerOpen.value) return
    const sourceSide = panelSide(panel)
    if (sourceSide === targetSide) {
      revealPanel(panel)
      return
    }

    const sourceView = getPaneActiveView(sourceSide)
    const movingSearch = panel === 'files' && sourceView === 'search'
    const sourceWasActive = sourceView === panel || movingSearch

    if (targetSide === 'right') {
      rightPanels.value = normalizeRightSidebarPanels([...rightPanels.value, panel])
    } else {
      rightPanels.value = rightPanels.value.filter((item) => item !== panel)
    }

    const remaining = getPanePanels(sourceSide)
    if (remaining.length === 0) {
      setPaneVisible(sourceSide, false)
    } else if (sourceWasActive) {
      setPaneActiveView(sourceSide, remaining[0])
    }

    setPaneActiveView(targetSide, movingSearch ? 'search' : panel)
    setPaneVisible(targetSide, true)
  }

  function resetSidebarLayout(): void {
    if (themePickerOpen.value) return
    const leftHadPanels = leftPanels.value.length > 0
    const rightWasShowingSearch = rightPanels.value.includes('files') && rightActiveView.value === 'search'
    const nextLeftView = leftHadPanels
      ? leftActiveView.value
      : rightWasShowingSearch
        ? 'search'
        : rightActiveView.value
    rightPanels.value = [...defaultLayout.rightSidebar.panels]
    rightActiveView.value = defaultLayout.rightSidebar.activeView
    rightVisible.value = false
    leftActiveView.value = nextLeftView === 'flashcards' ? 'files' : nextLeftView
    leftVisible.value = true
    lastActiveSide.value = 'left'
  }

  function previewSidebarDrag(side: SidebarSide, width: number): void {
    if (!Number.isFinite(width)) return
    dragPreview.value = { side, width }
  }

  function commitSidebarDrag(side: SidebarSide, width?: number): void {
    const baseline = computeSidebarLayoutMetrics({ ...sidebarInputs.value, dragPreview: null })
    if (width !== undefined && Number.isFinite(width)) {
      dragPreview.value = { side, width }
    }
    const preview = dragPreview.value
    if (!preview || preview.side !== side) {
      dragPreview.value = null
      return
    }
    const committedLeft = metrics.value.leftWidth
    const committedRight = metrics.value.rightWidth
    const bothVisible = effectiveLeftVisible.value && effectiveRightVisible.value
    dragPreview.value = null

    const previousEffective = side === 'left' ? baseline.leftWidth : baseline.rightWidth
    const nextEffective = side === 'left' ? committedLeft : committedRight
    if (nextEffective === previousEffective) return

    if (side === 'left') {
      leftSideBarWidth.value = Math.max(MIN_SIDEBAR_WIDTH, committedLeft)
      if (bothVisible && committedLeft + rightSideBarWidth.value > Math.max(0, viewportWidth.value - MIN_EDITOR_WIDTH)) {
        rightSideBarWidth.value = Math.max(MIN_SIDEBAR_WIDTH, committedRight)
      }
    } else {
      rightSideBarWidth.value = Math.max(MIN_SIDEBAR_WIDTH, committedRight)
      if (bothVisible && committedRight + leftSideBarWidth.value > Math.max(0, viewportWidth.value - MIN_EDITOR_WIDTH)) {
        leftSideBarWidth.value = Math.max(MIN_SIDEBAR_WIDTH, committedLeft)
      }
    }
  }

  function clearSidebarDrag(): void {
    dragPreview.value = null
  }

  function setSidebarWidth(side: SidebarSide, width: number | string): void {
    const fallback = side === 'right' ? DEFAULT_RIGHT_SIDEBAR_WIDTH : DEFAULT_LEFT_SIDEBAR_WIDTH
    const normalized = normalizeWidth(width, fallback)
    if (side === 'right') rightSideBarWidth.value = normalized
    else leftSideBarWidth.value = normalized
  }

  function SET_LAYOUT(layout: LayoutPartial): void {
    if (themePickerOpen.value) {
      layout = { tabBarMode: layout.tabBarMode, showTabBar: layout.showTabBar }
    }
    if (layout.rightColumn !== undefined) {
      const view = normalizeSidebarView(layout.rightColumn) ?? 'files'
      const side = viewSide(view)
      setPaneActiveView(side, view)
      if (layout.showSideBar === true) {
        setPaneVisible(side, true)
      } else if (layout.showSideBar === false) {
        setPaneVisible(side, false)
      } else {
        lastActiveSide.value = side
      }
    } else if (layout.showSideBar !== undefined) {
      setPaneVisible('left', !!layout.showSideBar)
    }

    if (layout.showRightSideBar !== undefined) {
      setPaneVisible('right', !!layout.showRightSideBar)
    }

    if (
      layout.tabBarMode === 'auto' ||
      layout.tabBarMode === 'visible' ||
      layout.tabBarMode === 'hidden'
    ) {
      tabBarMode.value = layout.tabBarMode
    } else if (layout.showTabBar !== undefined) {
      tabBarMode.value = layout.showTabBar ? 'visible' : 'hidden'
    }

    if (layout.sideBarWidth !== undefined) {
      setSidebarWidth('left', layout.sideBarWidth)
    }
    if (layout.rightSideBarWidth !== undefined) {
      setSidebarWidth('right', layout.rightSideBarWidth)
    }
  }

  function TOGGLE_LAYOUT_ENTRY(entryName: LayoutEntry): void {
    if (entryName === 'showToc') {
      if (showToc.value) {
        const side = panelSide('outline')
        const panels = getPanePanels(side)
        if (panels.includes('files')) {
          setPaneActiveView(side, 'files')
        } else {
          const fallback = panels.find((panel) => panel !== 'outline' && panel !== 'flashcards')
          if (fallback) setPaneActiveView(side, fallback)
          else setPaneVisible(side, false)
        }
      } else {
        revealPanel('outline')
      }
    } else if (entryName === 'showSideBar') {
      toggleSidebar('left')
    } else if (entryName === 'showRightSideBar') {
      toggleSidebar('right')
    } else {
      const nextVisible = !showTabBar.value
      tabBarMode.value =
        nextVisible === autoTabBarVisible.value
          ? 'auto'
          : nextVisible
            ? 'visible'
            : 'hidden'
    }
  }

  function SET_AUTO_TAB_BAR_VISIBLE(visible: boolean): void {
    autoTabBarVisible.value = visible
  }

  function SET_SIDE_BAR_WIDTH(width: number | string): void {
    setSidebarWidth('left', width)
  }

  function LISTEN_FOR_LAYOUT(): void {
    window.electron.ipcRenderer.on('mt::set-view-layout', (_e, layout) => {
      const l = layout as unknown as LayoutPartial
      if (l.rightColumn) {
        SET_LAYOUT({
          ...l,
          showSideBar: true
        })
      } else {
        SET_LAYOUT(l)
      }
    })

    window.electron.ipcRenderer.on('mt::toggle-view-layout-entry', (_e, entryName) => {
      TOGGLE_LAYOUT_ENTRY(entryName as LayoutEntry)
    })

    bus.on('view:toggle-layout-entry', (entryName: unknown) => {
      TOGGLE_LAYOUT_ENTRY(entryName as LayoutEntry)
    })

    bus.on('view:move-sidebar-panel', (payload: unknown) => {
      const { panel, side } = (payload ?? {}) as { panel?: SidebarPanelId; side?: SidebarSide }
      if (
        (panel === 'files' || panel === 'outline' || panel === 'documentChat' || panel === 'flashcards') &&
        (side === 'left' || side === 'right')
      ) {
        movePanel(panel, side)
      }
    })

    bus.on('view:reset-sidebar-layout', () => {
      resetSidebarLayout()
    })
  }

  function DISPATCH_LAYOUT_MENU_ITEMS(): void {
    const { windowId } = window.marktext?.env ?? {}
    window.electron.ipcRenderer.send('mt::view-layout-changed', Number(windowId), {
      showToc: showToc.value,
      showTabBar: showTabBar.value,
      showSideBar: effectiveLeftVisible.value,
      showRightSideBar: effectiveRightVisible.value,
      sideBarEnabled: !themePickerOpen.value && leftSideBarEnabled.value,
      rightSideBarEnabled: !themePickerOpen.value && rightSideBarEnabled.value
    })
  }

  function INITIALIZE_WINDOW_LAYOUT(layout: WindowLayoutState, onChange?: () => void): void {
    initializing = true
    const state = normalizeWindowLayout(layout)
    rightPanels.value = [...state.rightSidebar.panels]
    rightVisible.value = state.rightSidebar.visible && state.rightSidebar.activeView !== 'flashcards'
    rightActiveView.value = state.rightSidebar.activeView
    rightSideBarWidth.value = state.rightSidebar.preferredWidthPx

    leftVisible.value = state.sidebar.visible && state.sidebar.activeView !== 'flashcards'
    leftActiveView.value = state.sidebar.activeView
    leftSideBarWidth.value = state.sidebar.preferredWidthPx
    openedFilesExpanded.value = state.sidebar.openedFiles.expanded
    openedFilesHeight.value = state.sidebar.openedFiles.preferredHeightPx

    lastActiveSide.value = !state.sidebar.visible && state.rightSidebar.visible ? 'right' : 'left'
    dragPreview.value = null

    tabBarMode.value = resolveTabBarMode(state.tabBar)
    preferencesStore.SET_MODE({ type: 'sourceCode', checked: state.modes.sourceCode })
    preferencesStore.SET_MODE({ type: 'focus', checked: state.modes.focus })
    preferencesStore.SET_MODE({ type: 'typewriter', checked: state.modes.typewriter })
    changed = onChange
    initializing = false
  }

  function CAPTURE_WINDOW_LAYOUT(): WindowLayoutState {
    const editorPanes = useEditorStore().capturePaneLayout?.()
    return {
      sidebarLayoutVersion: 2,
      sidebar: {
        visible: leftPanels.value.length > 0 && leftVisible.value,
        activeView: leftActiveView.value,
        preferredWidthPx: leftSideBarWidth.value,
        openedFiles: {
          expanded: openedFilesExpanded.value,
          preferredHeightPx: openedFilesHeight.value
        }
      },
      rightSidebar: {
        visible: rightPanels.value.length > 0 && rightVisible.value,
        activeView: rightActiveView.value,
        preferredWidthPx: rightSideBarWidth.value,
        panels: [...rightPanels.value]
      },
      tabBar: serializeTabBarState(tabBarMode.value),
      modes: {
        sourceCode: preferencesStore.sourceCode,
        focus: preferencesStore.focus,
        typewriter: preferencesStore.typewriter
      },
      ...(editorPanes ? { editorPanes } : {})
    }
  }

  function SET_OPENED_FILES(value: { expanded?: boolean; preferredHeightPx?: number }): void {
    if (value.expanded !== undefined) openedFilesExpanded.value = value.expanded
    if (value.preferredHeightPx !== undefined && Number.isFinite(value.preferredHeightPx))
      openedFilesHeight.value = Math.max(0, value.preferredHeightPx)
  }

  watch(
    () => [
      leftActiveView.value,
      leftVisible.value,
      leftSideBarWidth.value,
      rightPanels.value.join(','),
      rightActiveView.value,
      rightVisible.value,
      rightSideBarWidth.value,
      tabBarMode.value,
      openedFilesExpanded.value,
      openedFilesHeight.value,
      preferencesStore.sourceCode,
      preferencesStore.focus,
      preferencesStore.typewriter
    ],
    () => {
      if (!initializing) changed?.()
    },
    { flush: 'sync' }
  )

  watch(
    [
      showToc,
      themePickerOpen,
      effectiveLeftVisible,
      effectiveRightVisible,
      showTabBar,
      leftSideBarEnabled,
      rightSideBarEnabled
    ],
    DISPATCH_LAYOUT_MENU_ITEMS
  )

  return {
    themePickerOpen,
    themePickerSide,
    themePickerWidth,
    openedFilesExpanded,
    openedFilesHeight,
    leftPanels,
    rightPanels,
    leftActiveView,
    rightActiveView,
    leftVisible,
    rightVisible,
    effectiveLeftVisible,
    effectiveRightVisible,
    leftSideBarWidth,
    rightSideBarWidth,
    effectiveLeftWidth,
    effectiveRightWidth,
    leftSideBarMaximumWidth,
    rightSideBarMaximumWidth,
    leftSideBarEnabled,
    rightSideBarEnabled,
    lastActiveSide,
    sideBarMaximumWidth,
    INITIALIZE_WINDOW_LAYOUT,
    CAPTURE_WINDOW_LAYOUT,
    SET_OPENED_FILES,
    showToc,
    rightColumn,
    showSideBar,
    tabBarMode,
    showTabBar,
    sideBarWidth,
    effectiveSideBarWidth,
    studyFocus,
    toggleCards() {
      if (isPanelVisible('flashcards')) toggleSidebar(panelSide('flashcards'))
      else revealPanel('flashcards')
    },
    panelSide,
    viewSide,
    isPanelVisible,
    isViewVisible,
    selectPaneView,
    revealPanel,
    toggleSidebar,
    movePanel,
    resetSidebarLayout,
    previewSidebarDrag,
    commitSidebarDrag,
    clearSidebarDrag,
    setSidebarWidth,
    SET_LAYOUT,
    TOGGLE_LAYOUT_ENTRY,
    SET_AUTO_TAB_BAR_VISIBLE,
    SET_SIDE_BAR_WIDTH,
    LISTEN_FOR_LAYOUT,
    DISPATCH_LAYOUT_MENU_ITEMS
  }
})
