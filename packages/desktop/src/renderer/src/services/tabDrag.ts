import { reactive } from 'vue'
import { canSplitPane, type PaneDropZone } from '@shared/editorPanes'
import { useEditorStore } from '@/store/editor'
import { setTabDragging } from '@/services/tabPrewarm'

export type TabDragTarget =
  | {
    kind: 'tabbar'
    paneId: string
    insertIndex: number
    indicatorLeft: number | null
  }
  | {
    kind: 'pane'
    paneId: string
    zone: PaneDropZone
    indicatorLeft: number | null
  }

export interface TabDragState {
  active: boolean
  tabId: string | null
  sourcePaneId: string | null
  label: string
  clientX: number
  clientY: number
  target: TabDragTarget | null
}

const DRAG_THRESHOLD_PX = 5
const EDGE_ZONE_RATIO = 0.25
const TABBAR_HIT_PADDING_PX = 8
const AUTOSCROLL_MARGIN_PX = 28
const AUTOSCROLL_STEP_PX = 10

export const tabDragState = reactive<TabDragState>({
  active: false,
  tabId: null,
  sourcePaneId: null,
  label: '',
  clientX: 0,
  clientY: 0,
  target: null
})

interface RegisteredTabBar {
  listEl: HTMLElement
  scrollEl: HTMLElement
}

const tabBars = new Map<string, RegisteredTabBar>()
const paneBodies = new Map<string, HTMLElement>()

export const registerTabBar = (
  paneId: string,
  listEl: HTMLElement,
  scrollEl: HTMLElement
): (() => void) => {
  const entry = { listEl, scrollEl }
  tabBars.set(paneId, entry)
  return () => {
    if (tabBars.get(paneId) === entry) tabBars.delete(paneId)
  }
}

export const registerPaneBody = (paneId: string, bodyEl: HTMLElement): (() => void) => {
  paneBodies.set(paneId, bodyEl)
  return () => {
    if (paneBodies.get(paneId) === bodyEl) paneBodies.delete(paneId)
  }
}

interface ActivePointerDrag {
  pointerId: number
  sourcePaneId: string
  tabId: string
  label: string
  startX: number
  startY: number
  started: boolean
  scrollRaf: number | null
}

let activeDrag: ActivePointerDrag | null = null
let suppressDblClick = false

export const isTabDragDblClickSuppressed = (): boolean => suppressDblClick
export const clearTabDragDblClickSuppression = (): void => {
  suppressDblClick = false
}

const getTabInsertion = (
  listEl: HTMLElement,
  scroller: DOMRect,
  barLeft: number,
  clientX?: number,
  sourceTabId?: string
) => {
  const items = listEl.querySelectorAll<HTMLElement>(':scope > li[data-id]')
  const left = scroller.left - barLeft

  let insertIndex = items.length
  if (clientX !== undefined) {
    for (const [index, item] of items.entries()) {
      const rect = item.getBoundingClientRect()
      if (clientX < rect.left + rect.width / 2) {
        insertIndex = index
        break
      }
    }
  }

  const before = items[insertIndex - 1]
  const after = items[insertIndex]
  if (sourceTabId && (before?.dataset.id === sourceTabId || after?.dataset.id === sourceTabId)) {
    return { insertIndex, indicatorLeft: null }
  }

  let anchor: number
  if (before && after) {
    anchor = (before.getBoundingClientRect().right + after.getBoundingClientRect().left) / 2
  } else if (before) {
    anchor = before.getBoundingClientRect().right + 2
  } else if (after) {
    anchor = after.getBoundingClientRect().left - 2
  } else {
    return { insertIndex, indicatorLeft: left + 4 }
  }
  const inset = Math.min(2, scroller.width / 2)
  const indicatorLeft = Math.max(left + inset, Math.min(anchor - barLeft, left + scroller.width - inset))
  return { insertIndex, indicatorLeft }
}

const getAppendIndicator = (paneId: string): number | null => {
  const entry = tabBars.get(paneId)
  if (!entry) return null
  const scroller = entry.scrollEl.getBoundingClientRect()
  const barLeft = entry.scrollEl.closest('.editor-tabs')?.getBoundingClientRect().left ?? scroller.left
  return getTabInsertion(entry.listEl, scroller, barLeft).indicatorLeft
}

const resolveDropTarget = (
  clientX: number,
  clientY: number,
  sourcePaneId: string,
  tabId: string
): TabDragTarget | null => {
  const editorStore = useEditorStore()

  // 1. Check tab bars first for exact insertion index.
  for (const [paneId, { listEl, scrollEl }] of tabBars) {
    const scrollerRect = scrollEl.getBoundingClientRect()
    const barEl = scrollEl.closest('.editor-tabs') as HTMLElement | null
    const barRect = barEl?.getBoundingClientRect() ?? scrollerRect
    if (
      clientX >= barRect.left &&
      clientX <= barRect.right &&
      clientY >= barRect.top - TABBAR_HIT_PADDING_PX &&
      clientY <= barRect.bottom + TABBAR_HIT_PADDING_PX
    ) {
      return {
        kind: 'tabbar',
        paneId,
        ...getTabInsertion(listEl, scrollerRect, barRect.left, clientX, paneId === sourcePaneId ? tabId : undefined)
      }
    }
  }

  // 2. Check pane editor bodies for center move or 4-edge split zones.
  const sourcePaneTabs = editorStore.getPaneTabs(sourcePaneId)
  for (const [paneId, bodyEl] of paneBodies) {
    const rect = bodyEl.getBoundingClientRect()
    if (
      rect.width <= 0 ||
      rect.height <= 0 ||
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      continue
    }

    const rx = (clientX - rect.left) / rect.width
    const ry = (clientY - rect.top) / rect.height

    let zone: PaneDropZone = 'center'
    const distLeft = rx
    const distRight = 1 - rx
    const distTop = ry
    const distBottom = 1 - ry
    const minDist = Math.min(distLeft, distRight, distTop, distBottom)

    if (minDist < EDGE_ZONE_RATIO) {
      if (minDist === distLeft) zone = 'left'
      else if (minDist === distRight) zone = 'right'
      else if (minDist === distTop) zone = 'top'
      else zone = 'bottom'
    }

    const isSelfPane = paneId === sourcePaneId
    if (isSelfPane && sourcePaneTabs.length <= 1) {
      return null
    }
    if (isSelfPane && zone === 'center') {
      return null
    }
    if (zone !== 'center' && !canSplitPane(editorStore.paneLayout, paneId, zone)) {
      if (isSelfPane) return null
      zone = 'center'
    }
    if (zone === 'center' && editorStore.getPaneIdForTab(tabId) === paneId) {
      return null
    }

    return {
      kind: 'pane',
      paneId,
      zone,
      indicatorLeft: zone === 'center' ? getAppendIndicator(paneId) : null
    }
  }

  return null
}

const runAutoScroll = (): void => {
  if (!activeDrag?.started) return
  if (tabDragState.target?.kind === 'tabbar') {
    const entry = tabBars.get(tabDragState.target.paneId)
    if (entry) {
      const rect = entry.scrollEl.getBoundingClientRect()
      const previousLeft = entry.scrollEl.scrollLeft
      if (tabDragState.clientX < rect.left + AUTOSCROLL_MARGIN_PX) {
        entry.scrollEl.scrollLeft = Math.max(0, entry.scrollEl.scrollLeft - AUTOSCROLL_STEP_PX)
      } else if (tabDragState.clientX > rect.right - AUTOSCROLL_MARGIN_PX) {
        entry.scrollEl.scrollLeft = Math.min(
          entry.scrollEl.scrollWidth - entry.scrollEl.clientWidth,
          entry.scrollEl.scrollLeft + AUTOSCROLL_STEP_PX
        )
      }
      if (entry.scrollEl.scrollLeft !== previousLeft) {
        tabDragState.target = resolveDropTarget(
          tabDragState.clientX,
          tabDragState.clientY,
          activeDrag.sourcePaneId,
          activeDrag.tabId
        )
      }
    }
  }
  activeDrag.scrollRaf = requestAnimationFrame(runAutoScroll)
}

const cleanupDrag = (): void => {
  if (activeDrag?.scrollRaf != null) {
    cancelAnimationFrame(activeDrag.scrollRaf)
  }
  activeDrag = null
  tabDragState.active = false
  tabDragState.tabId = null
  tabDragState.sourcePaneId = null
  tabDragState.label = ''
  tabDragState.target = null
  setTabDragging(false)
  window.removeEventListener('pointermove', handlePointerMove, true)
  window.removeEventListener('pointerup', handlePointerUp, true)
  window.removeEventListener('pointercancel', handlePointerCancel, true)
  window.removeEventListener('keydown', handleKeyDown, true)
  window.removeEventListener('blur', handleWindowBlur)
}

const handlePointerMove = (event: PointerEvent): void => {
  if (!activeDrag || event.pointerId !== activeDrag.pointerId) return

  if (!activeDrag.started) {
    const dx = event.clientX - activeDrag.startX
    const dy = event.clientY - activeDrag.startY
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    activeDrag.started = true
    suppressDblClick = true
    setTabDragging(true)
    tabDragState.active = true
    tabDragState.tabId = activeDrag.tabId
    tabDragState.sourcePaneId = activeDrag.sourcePaneId
    tabDragState.label = activeDrag.label
    activeDrag.scrollRaf = requestAnimationFrame(runAutoScroll)
  }

  event.preventDefault()
  tabDragState.clientX = event.clientX
  tabDragState.clientY = event.clientY
  tabDragState.target = resolveDropTarget(
    event.clientX,
    event.clientY,
    activeDrag.sourcePaneId,
    activeDrag.tabId
  )
}

const animateTabReorder = (paneId: string, applyMutation: () => void): void => {
  const entry = tabBars.get(paneId)
  if (!entry || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyMutation()
    return
  }
  const before = new Map<string, number>()
  for (const child of entry.listEl.querySelectorAll<HTMLElement>(':scope > li[data-id]')) {
    const id = child.getAttribute('data-id')
    if (id) before.set(id, child.getBoundingClientRect().left)
  }
  applyMutation()
  requestAnimationFrame(() => {
    for (const child of entry.listEl.querySelectorAll<HTMLElement>(':scope > li[data-id]')) {
      const id = child.getAttribute('data-id')
      if (!id) continue
      const prevLeft = before.get(id)
      if (prevLeft === undefined) continue
      const dx = prevLeft - child.getBoundingClientRect().left
      if (Math.abs(dx) < 1) continue
      child.animate(
        [{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }],
        { duration: 150, easing: 'ease-out' }
      )
    }
  })
}

const handlePointerUp = (event: PointerEvent): void => {
  if (!activeDrag || event.pointerId !== activeDrag.pointerId) return
  const drag = activeDrag
  const target = drag.started
    ? resolveDropTarget(event.clientX, event.clientY, drag.sourcePaneId, drag.tabId)
    : null
  cleanupDrag()

  if (!drag.started || !target) return

  const editorStore = useEditorStore()
  if (target.kind === 'tabbar') {
    const targetTabs = editorStore.getPaneTabs(target.paneId)
    if (target.paneId === drag.sourcePaneId) {
      const toId = targetTabs[target.insertIndex]?.id ?? null
      if (toId !== drag.tabId) {
        animateTabReorder(target.paneId, () => {
          editorStore.EXCHANGE_TABS_BY_ID({
            fromId: drag.tabId,
            toId,
            targetPaneId: target.paneId
          })
        })
      }
    } else {
      editorStore.MOVE_TAB_TO_PANE({
        tabId: drag.tabId,
        targetPaneId: target.paneId,
        insertIndex: target.insertIndex
      })
    }
  } else if (target.kind === 'pane') {
    if (target.zone === 'center') {
      editorStore.MOVE_TAB_TO_PANE({
        tabId: drag.tabId,
        targetPaneId: target.paneId
      })
    } else {
      editorStore.SPLIT_PANE_WITH_TAB({
        tabId: drag.tabId,
        targetPaneId: target.paneId,
        side: target.zone
      })
    }
  }
}

const handlePointerCancel = (event: PointerEvent): void => {
  if (activeDrag && event.pointerId === activeDrag.pointerId) {
    cleanupDrag()
  }
}

const handleKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape' && activeDrag) {
    event.preventDefault()
    event.stopPropagation()
    cleanupDrag()
  }
}

const handleWindowBlur = (): void => {
  if (activeDrag) cleanupDrag()
}

export const beginTabPointerDrag = (
  event: PointerEvent,
  paneId: string,
  tabId: string,
  label: string
): void => {
  if (event.button !== 0 || !event.isPrimary) return
  if (event.target instanceof Element && event.target.closest('button')) return
  if (activeDrag) cleanupDrag()

  suppressDblClick = false
  activeDrag = {
    pointerId: event.pointerId,
    sourcePaneId: paneId,
    tabId,
    label,
    startX: event.clientX,
    startY: event.clientY,
    started: false,
    scrollRaf: null
  }
  window.addEventListener('pointermove', handlePointerMove, true)
  window.addEventListener('pointerup', handlePointerUp, true)
  window.addEventListener('pointercancel', handlePointerCancel, true)
  window.addEventListener('keydown', handleKeyDown, true)
  window.addEventListener('blur', handleWindowBlur)
}
