import { blankDrawing, isDrawingPath } from '../drawing'
import { normalizeEditorPaneLayout } from '../editorPanes'
import { SessionLifecycle } from '../types/applicationState'
import type {
  ApplicationState,
  DocumentSnapshot,
  SidebarPanelId,
  SidebarView,
  TabBarMode,
  WindowLayoutState
} from '../types/applicationState'

export const SIDEBAR_PANELS: readonly SidebarPanelId[] = ['files', 'outline', 'documentChat', 'flashcards']
export const MIN_SIDEBAR_WIDTH = 220
export const DEFAULT_LEFT_SIDEBAR_WIDTH = 280
export const DEFAULT_RIGHT_SIDEBAR_WIDTH = 320

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

export const normalizeSidebarView = (value: unknown): SidebarView | null => {
  const mapped = value === 'themeAi' ? 'documentChat' : value
  if (mapped === 'files' || mapped === 'outline' || mapped === 'search' || mapped === 'documentChat' || mapped === 'flashcards')
    return mapped
  return null
}

export const isSidebarPanelId = (value: unknown): value is SidebarPanelId =>
  value === 'files' || value === 'outline' || value === 'documentChat' || value === 'flashcards'

export const normalizeRightSidebarPanels = (value: unknown): SidebarPanelId[] => {
  if (!Array.isArray(value)) return []
  const seen = new Set<SidebarPanelId>()
  for (const item of value) {
    const mapped = item === 'themeAi' ? 'documentChat' : item
    if (isSidebarPanelId(mapped)) seen.add(mapped)
  }
  return SIDEBAR_PANELS.filter((panel) => seen.has(panel))
}

export const getLeftSidebarPanels = (rightPanels: readonly SidebarPanelId[]): SidebarPanelId[] =>
  SIDEBAR_PANELS.filter((panel) => !rightPanels.includes(panel))

export const isViewAllowedForPanels = (
  view: SidebarView,
  panels: readonly SidebarPanelId[]
): boolean => (view === 'search' ? panels.includes('files') : panels.includes(view))

export const resolvePaneActiveView = (
  view: unknown,
  panels: readonly SidebarPanelId[],
  fallback: SidebarPanelId
): SidebarView => {
  const normalized = normalizeSidebarView(view)
  if (panels.length === 0) return normalized ?? fallback
  if (normalized && isViewAllowedForPanels(normalized, panels)) return normalized
  return panels[0]
}

export const resolveTabBarMode = (value: unknown): TabBarMode => {
  if (isObjectRecord(value)) {
    const tabBar = value as { visible?: unknown; mode?: unknown; hiddenByUser?: unknown }
    if (tabBar.mode === 'auto' || tabBar.mode === 'visible' || tabBar.mode === 'hidden')
      return tabBar.mode
    if (tabBar.visible !== true && tabBar.hiddenByUser === true) return 'hidden'
  }
  return 'auto'
}

export const serializeTabBarState = (mode: TabBarMode): WindowLayoutState['tabBar'] =>
  mode === 'visible'
    ? { visible: true, mode: 'visible' }
    : mode === 'hidden'
      ? { visible: false, mode: 'hidden' }
      : { visible: false }

export const normalizeTabBarState = (value: unknown): WindowLayoutState['tabBar'] =>
  serializeTabBarState(resolveTabBarMode(value))

export const emptyDocumentBody = ({
  resource,
  title
}: Pick<DocumentSnapshot, 'resource' | 'title'>): string =>
  resource.kind === 'untitled' && isDrawingPath(title) ? blankDrawing : ''

export const createDefaultLayout = (
  preferences: { sourceCodeModeEnabled: boolean } = { sourceCodeModeEnabled: false }
): WindowLayoutState => ({
  sidebarLayoutVersion: 2,
  sidebar: {
    visible: false,
    activeView: 'files',
    preferredWidthPx: DEFAULT_LEFT_SIDEBAR_WIDTH,
    openedFiles: { expanded: true, preferredHeightPx: 112 }
  },
  rightSidebar: {
    visible: false,
    activeView: 'flashcards',
    preferredWidthPx: DEFAULT_RIGHT_SIDEBAR_WIDTH,
    panels: ['flashcards']
  },
  tabBar: { visible: false },
  modes: { sourceCode: preferences.sourceCodeModeEnabled, focus: false, typewriter: false }
})

export const normalizeWindowLayout = (value: unknown): WindowLayoutState => {
  const result = createDefaultLayout()
  if (!isObjectRecord(value)) return result

  const rightInput = isObjectRecord(value.rightSidebar) ? value.rightSidebar : null
  const rightPanels = normalizeRightSidebarPanels(rightInput?.panels)
  const hadRightPanels = rightPanels.length > 0
  if (value.sidebarLayoutVersion !== 2 && !rightPanels.includes('flashcards')) rightPanels.push('flashcards')
  const leftPanels = getLeftSidebarPanels(rightPanels)

  result.rightSidebar.panels = rightPanels
  result.rightSidebar.visible = hadRightPanels && rightInput?.visible === true
  result.rightSidebar.activeView = resolvePaneActiveView(
    rightInput?.activeView,
    rightPanels,
    'documentChat'
  )
  if (isFiniteNumber(rightInput?.preferredWidthPx)) {
    result.rightSidebar.preferredWidthPx = Math.max(MIN_SIDEBAR_WIDTH, rightInput.preferredWidthPx)
  }

  if (isObjectRecord(value.sidebar)) {
    const sidebar = value.sidebar
    result.sidebar.visible = leftPanels.length > 0 && sidebar.visible === true
    result.sidebar.activeView = resolvePaneActiveView(sidebar.activeView, leftPanels, 'files')
    if (isFiniteNumber(sidebar.preferredWidthPx)) {
      result.sidebar.preferredWidthPx = Math.max(MIN_SIDEBAR_WIDTH, sidebar.preferredWidthPx)
    }
    if (isObjectRecord(sidebar.openedFiles)) {
      if (typeof sidebar.openedFiles.expanded === 'boolean')
        result.sidebar.openedFiles.expanded = sidebar.openedFiles.expanded
      if (isFiniteNumber(sidebar.openedFiles.preferredHeightPx) && sidebar.openedFiles.preferredHeightPx >= 0)
        result.sidebar.openedFiles.preferredHeightPx = sidebar.openedFiles.preferredHeightPx
    }
  } else {
    result.sidebar.activeView = resolvePaneActiveView(undefined, leftPanels, 'files')
  }

  result.tabBar = normalizeTabBarState(value.tabBar)
  if (isObjectRecord(value.modes)) {
    for (const key of ['sourceCode', 'focus', 'typewriter'] as const) {
      if (typeof value.modes[key] === 'boolean') result.modes[key] = value.modes[key]
    }
  }
  const editorPanes = normalizeEditorPaneLayout(value.editorPanes)
  if (editorPanes) {
    result.editorPanes = editorPanes
  }
  return result
}

export const createEmptyApplicationState = (
  sessionId: string,
  nowMs: number
): ApplicationState => ({
  schemaVersion: 1,
  revision: 0,
  updatedAtMs: nowMs,
  session: {
    id: sessionId,
    lifecycle: SessionLifecycle.RUNNING,
    windows: [],
    activeWindowId: null,
    lastWindow: null
  },
  lastActiveWorkspaceId: null,
  recentWorkspaces: [],
  documentScrollPositions: {},
  recentEmptyWindowLayout: null
})
