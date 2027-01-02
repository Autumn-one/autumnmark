export type SplitDirection = 'horizontal' | 'vertical'
export type PaneSplitSide = 'left' | 'right' | 'top' | 'bottom'
export type PaneDropZone = PaneSplitSide | 'center'
export type PaneFocusDirection = 'left' | 'right' | 'up' | 'down' | 'next' | 'prev'

export interface EditorPaneLeaf {
  type: 'leaf'
  id: string
  tabIds: string[]
  activeTabId: string | null
  sourceCode?: boolean
}

export interface EditorPaneSplit {
  type: 'split'
  id: string
  direction: SplitDirection
  children: EditorPaneNode[]
  sizes: number[]
}

export type EditorPaneNode = EditorPaneLeaf | EditorPaneSplit

export interface EditorPaneLayoutState {
  root: EditorPaneNode
  activePaneId: string
}

export interface PaneRect {
  paneId: string
  left: number
  top: number
  width: number
  height: number
}

export interface SplitDividerRect {
  splitId: string
  index: number
  direction: SplitDirection
  left: number
  top: number
  width: number
  height: number
  splitLeft: number
  splitTop: number
  splitWidth: number
  splitHeight: number
  leadingRatio: number
  trailingRatio: number
  pairRatioSum: number
  minLeadingPx: number
  minTrailingPx: number
}

export const DEFAULT_ROOT_PANE_ID = 'pane-1'
export const MAX_SPLIT_DEPTH = 6
export const MAX_PANE_COUNT = 12
export const MIN_PANE_RATIO = 0.08
export const MIN_PANE_WIDTH_PX = 240
export const MIN_PANE_HEIGHT_PX = 160

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0

export const createSinglePaneLayout = (
  tabIds: readonly string[] = [],
  activeTabId: string | null = tabIds[0] ?? null,
  paneId = DEFAULT_ROOT_PANE_ID,
  sourceCode?: boolean
): EditorPaneLayoutState => {
  const uniqueTabs = [...new Set(tabIds.filter(isNonEmptyString))]
  const resolvedActive = activeTabId && uniqueTabs.includes(activeTabId)
    ? activeTabId
    : uniqueTabs[0] ?? null
  return {
    root: {
      type: 'leaf',
      id: paneId,
      tabIds: uniqueTabs,
      activeTabId: resolvedActive,
      ...(sourceCode ? { sourceCode: true } : {})
    },
    activePaneId: paneId
  }
}

export const clonePaneNode = (node: EditorPaneNode): EditorPaneNode =>
  node.type === 'leaf'
    ? {
      type: 'leaf',
      id: node.id,
      tabIds: [...node.tabIds],
      activeTabId: node.activeTabId,
      ...(node.sourceCode ? { sourceCode: true } : {})
    }
    : {
      type: 'split',
      id: node.id,
      direction: node.direction,
      children: node.children.map(clonePaneNode),
      sizes: [...node.sizes]
    }

export const clonePaneLayout = (layout: EditorPaneLayoutState): EditorPaneLayoutState => ({
  root: clonePaneNode(layout.root),
  activePaneId: layout.activePaneId
})

export const normalizeSizes = (sizes: readonly number[], count: number): number[] => {
  if (count <= 0) return []
  if (count === 1) return [1]
  const fallback = 1 / count
  const raw = Array.from({ length: count }, (_, index) => {
    const value = sizes[index]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
  })
  const total = raw.reduce((sum, item) => sum + item, 0)
  if (!Number.isFinite(total) || total <= 0) {
    return Array.from({ length: count }, () => fallback)
  }
  const minRatio = Math.min(MIN_PANE_RATIO, fallback)
  const scaled = raw.map((item) => item / total)
  const clamped = scaled.map((item) => Math.max(minRatio, item))
  const clampedTotal = clamped.reduce((sum, item) => sum + item, 0)
  return clamped.map((item) => item / clampedTotal)
}

export const collectPaneLeaves = (node: EditorPaneNode): EditorPaneLeaf[] => {
  if (node.type === 'leaf') return [node]
  const leaves: EditorPaneLeaf[] = []
  for (const child of node.children) {
    leaves.push(...collectPaneLeaves(child))
  }
  return leaves
}

export const findPaneLeaf = (node: EditorPaneNode, paneId: string): EditorPaneLeaf | null => {
  if (node.type === 'leaf') return node.id === paneId ? node : null
  for (const child of node.children) {
    const found = findPaneLeaf(child, paneId)
    if (found) return found
  }
  return null
}

export const findPaneForTab = (node: EditorPaneNode, tabId: string): EditorPaneLeaf | null => {
  if (node.type === 'leaf') return node.tabIds.includes(tabId) ? node : null
  for (const child of node.children) {
    const found = findPaneForTab(child, tabId)
    if (found) return found
  }
  return null
}

export const findSplitNode = (node: EditorPaneNode, splitId: string): EditorPaneSplit | null => {
  if (node.type === 'leaf') return null
  if (node.id === splitId) return node
  for (const child of node.children) {
    const found = findSplitNode(child, splitId)
    if (found) return found
  }
  return null
}

export const getPaneDepth = (node: EditorPaneNode, paneId: string, depth = 0): number => {
  if (node.type === 'leaf') return node.id === paneId ? depth : -1
  for (const child of node.children) {
    const found = getPaneDepth(child, paneId, depth + 1)
    if (found >= 0) return found
  }
  return -1
}

export const nextPaneId = (node: EditorPaneNode, prefix = 'pane'): string => {
  const existing = new Set<string>()
  const visit = (current: EditorPaneNode): void => {
    existing.add(current.id)
    if (current.type === 'split') current.children.forEach(visit)
  }
  visit(node)
  let index = 1
  while (existing.has(`${prefix}-${index}`)) index++
  return `${prefix}-${index}`
}

const collapseEmptyAndFlatten = (node: EditorPaneNode, keepEmptyLeaf: boolean): EditorPaneNode | null => {
  if (node.type === 'leaf') {
    if (!keepEmptyLeaf && node.tabIds.length === 0) return null
    const activeTabId = node.activeTabId && node.tabIds.includes(node.activeTabId)
      ? node.activeTabId
      : node.tabIds[0] ?? null
    return {
      type: 'leaf',
      id: node.id,
      tabIds: [...node.tabIds],
      activeTabId,
      ...(node.sourceCode ? { sourceCode: true } : {})
    }
  }

  const normalizedSizes = normalizeSizes(node.sizes, node.children.length)
  const nextChildren: EditorPaneNode[] = []
  const nextSizes: number[] = []

  for (let i = 0; i < node.children.length; i++) {
    const collapsed = collapseEmptyAndFlatten(node.children[i]!, false)
    if (!collapsed) continue
    const weight = normalizedSizes[i] ?? 1 / node.children.length
    if (collapsed.type === 'split' && collapsed.direction === node.direction) {
      const childSizes = normalizeSizes(collapsed.sizes, collapsed.children.length)
      for (let j = 0; j < collapsed.children.length; j++) {
        nextChildren.push(collapsed.children[j]!)
        nextSizes.push(weight * childSizes[j]!)
      }
    } else {
      nextChildren.push(collapsed)
      nextSizes.push(weight)
    }
  }

  if (nextChildren.length === 0) return null
  if (nextChildren.length === 1) return nextChildren[0]!
  return {
    type: 'split',
    id: node.id,
    direction: node.direction,
    children: nextChildren,
    sizes: normalizeSizes(nextSizes, nextChildren.length)
  }
}

export const normalizePaneLayout = (layout: EditorPaneLayoutState): EditorPaneLayoutState => {
  const firstLeaf = collectPaneLeaves(layout.root)[0]
  const fallbackId = firstLeaf?.id ?? DEFAULT_ROOT_PANE_ID
  const collapsed = collapseEmptyAndFlatten(layout.root, false)
  if (!collapsed) {
    return createSinglePaneLayout([], null, fallbackId)
  }
  const leaves = collectPaneLeaves(collapsed)
  const activePaneId = leaves.some((leaf) => leaf.id === layout.activePaneId)
    ? layout.activePaneId
    : leaves[0]?.id ?? fallbackId
  return {
    root: collapsed,
    activePaneId
  }
}

export const normalizeEditorPaneLayout = (value: unknown): EditorPaneLayoutState | undefined => {
  if (!isObjectRecord(value) || !isObjectRecord(value.root)) return undefined

  const seenNodeIds = new Set<string>()
  const seenTabIds = new Set<string>()
  let leafCount = 0

  const parseNode = (raw: unknown, depth: number): EditorPaneNode | null => {
    if (!isObjectRecord(raw)) return null
    const id = isNonEmptyString(raw.id) && !seenNodeIds.has(raw.id)
      ? raw.id
      : `pane-restored-${seenNodeIds.size + 1}`

    if (raw.type === 'leaf') {
      if (leafCount >= MAX_PANE_COUNT) return null
      seenNodeIds.add(id)
      leafCount++
      const tabIds: string[] = []
      if (Array.isArray(raw.tabIds)) {
        for (const item of raw.tabIds) {
          if (isNonEmptyString(item) && !seenTabIds.has(item)) {
            seenTabIds.add(item)
            tabIds.push(item)
          }
        }
      }
      const activeTabId = isNonEmptyString(raw.activeTabId) && tabIds.includes(raw.activeTabId)
        ? raw.activeTabId
        : tabIds[0] ?? null
      return {
        type: 'leaf',
        id,
        tabIds,
        activeTabId,
        ...(raw.sourceCode === true ? { sourceCode: true } : {})
      }
    }

    if (raw.type === 'split' && (raw.direction === 'horizontal' || raw.direction === 'vertical')) {
      if (depth >= MAX_SPLIT_DEPTH || !Array.isArray(raw.children)) return null
      seenNodeIds.add(id)
      const rawSizes = Array.isArray(raw.sizes) ? raw.sizes : []
      const children: EditorPaneNode[] = []
      const sizes: number[] = []
      for (let i = 0; i < raw.children.length; i++) {
        const parsed = parseNode(raw.children[i], depth + 1)
        if (!parsed) continue
        children.push(parsed)
        const rawSize = rawSizes[i]
        sizes.push(typeof rawSize === 'number' && Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 1)
      }
      if (children.length === 0) return null
      if (children.length === 1) return children[0]!
      return {
        type: 'split',
        id,
        direction: raw.direction,
        children,
        sizes: normalizeSizes(sizes, children.length)
      }
    }

    return null
  }

  const parsedRoot = parseNode(value.root, 0)
  if (!parsedRoot) return undefined
  const activePaneId = isNonEmptyString(value.activePaneId) ? value.activePaneId : ''
  return normalizePaneLayout({ root: parsedRoot, activePaneId })
}

export const reconcileEditorPaneLayout = (
  persisted: EditorPaneLayoutState | undefined,
  validTabIds: readonly string[],
  preferredActiveTabId: string | null
): EditorPaneLayoutState => {
  const orderedValid = [...new Set(validTabIds.filter(isNonEmptyString))]
  if (orderedValid.length === 0) {
    const firstLeaf = persisted ? collectPaneLeaves(persisted.root)[0] : undefined
    return createSinglePaneLayout([], null, firstLeaf?.id ?? DEFAULT_ROOT_PANE_ID, firstLeaf?.sourceCode)
  }

  if (!persisted) {
    return createSinglePaneLayout(orderedValid, preferredActiveTabId)
  }

  const validSet = new Set(orderedValid)
  const assigned = new Set<string>()

  const pruneNode = (node: EditorPaneNode): EditorPaneNode => {
    if (node.type === 'leaf') {
      const tabIds: string[] = []
      for (const tabId of node.tabIds) {
        if (validSet.has(tabId) && !assigned.has(tabId)) {
          assigned.add(tabId)
          tabIds.push(tabId)
        }
      }
      const activeTabId = node.activeTabId && tabIds.includes(node.activeTabId)
        ? node.activeTabId
        : tabIds[0] ?? null
      return {
        type: 'leaf',
        id: node.id,
        tabIds,
        activeTabId,
        ...(node.sourceCode ? { sourceCode: true } : {})
      }
    }
    return {
      type: 'split',
      id: node.id,
      direction: node.direction,
      children: node.children.map(pruneNode),
      sizes: [...node.sizes]
    }
  }

  const pruned = normalizePaneLayout({
    root: pruneNode(persisted.root),
    activePaneId: persisted.activePaneId
  })

  const missing = orderedValid.filter((tabId) => !assigned.has(tabId))
  if (missing.length > 0) {
    const targetLeaf = findPaneLeaf(pruned.root, pruned.activePaneId) ?? collectPaneLeaves(pruned.root)[0]
    if (targetLeaf) {
      targetLeaf.tabIds.push(...missing)
      if (!targetLeaf.activeTabId) {
        targetLeaf.activeTabId = preferredActiveTabId && targetLeaf.tabIds.includes(preferredActiveTabId)
          ? preferredActiveTabId
          : targetLeaf.tabIds[0] ?? null
      }
    }
  }

  return normalizePaneLayout(pruned)
}

const insertRelativeToLeaf = (
  node: EditorPaneNode,
  targetPaneId: string,
  direction: SplitDirection,
  before: boolean,
  newLeaf: EditorPaneLeaf,
  newSplitId: string
): { node: EditorPaneNode; inserted: boolean } => {
  if (node.type === 'leaf') {
    if (node.id !== targetPaneId) return { node, inserted: false }
    const children = before ? [newLeaf, node] : [node, newLeaf]
    return {
      node: {
        type: 'split',
        id: newSplitId,
        direction,
        children,
        sizes: [0.5, 0.5]
      },
      inserted: true
    }
  }

  const directIndex = node.children.findIndex((child) => child.type === 'leaf' && child.id === targetPaneId)
  if (directIndex >= 0 && node.direction === direction) {
    const normalized = normalizeSizes(node.sizes, node.children.length)
    const targetSize = normalized[directIndex] ?? 1 / node.children.length
    const half = targetSize / 2
    const nextChildren = [...node.children]
    const nextSizes = [...normalized]
    const insertAt = before ? directIndex : directIndex + 1
    nextSizes[directIndex] = half
    nextChildren.splice(insertAt, 0, newLeaf)
    nextSizes.splice(insertAt, 0, half)
    return {
      node: {
        ...node,
        children: nextChildren,
        sizes: normalizeSizes(nextSizes, nextChildren.length)
      },
      inserted: true
    }
  }

  for (let i = 0; i < node.children.length; i++) {
    const result = insertRelativeToLeaf(node.children[i]!, targetPaneId, direction, before, newLeaf, newSplitId)
    if (result.inserted) {
      const nextChildren = [...node.children]
      nextChildren[i] = result.node
      return {
        node: {
          ...node,
          children: nextChildren,
          sizes: [...node.sizes]
        },
        inserted: true
      }
    }
  }

  return { node, inserted: false }
}

const sideToDirection = (side: PaneSplitSide): { direction: SplitDirection; before: boolean } => {
  switch (side) {
    case 'left':
      return { direction: 'horizontal', before: true }
    case 'right':
      return { direction: 'horizontal', before: false }
    case 'top':
      return { direction: 'vertical', before: true }
    case 'bottom':
      return { direction: 'vertical', before: false }
  }
}

export const canSplitPane = (
  layout: EditorPaneLayoutState,
  targetPaneId: string,
  side: PaneSplitSide
): boolean => {
  const leaves = collectPaneLeaves(layout.root)
  if (leaves.length >= MAX_PANE_COUNT) return false
  const targetDepth = getPaneDepth(layout.root, targetPaneId)
  if (targetDepth < 0) return false
  const { direction } = sideToDirection(side)
  // Splitting along the parent's direction flattens as a sibling without adding depth.
  const parentMatchesDirection = (node: EditorPaneNode): boolean => {
    if (node.type === 'leaf') return false
    if (node.children.some((child) => child.type === 'leaf' && child.id === targetPaneId)) {
      return node.direction === direction
    }
    return node.children.some(parentMatchesDirection)
  }
  const extraDepth = parentMatchesDirection(layout.root) ? 0 : 1
  return targetDepth + extraDepth <= MAX_SPLIT_DEPTH
}

export const splitPaneWithTab = (
  layout: EditorPaneLayoutState,
  sourcePaneId: string,
  tabId: string,
  targetPaneId: string,
  side: PaneSplitSide,
  newPaneId = nextPaneId(layout.root, 'pane'),
  newSplitId = nextPaneId(layout.root, 'split')
): EditorPaneLayoutState | null => {
  const draft = clonePaneLayout(layout)
  const sourceLeaf = findPaneLeaf(draft.root, sourcePaneId)
  const targetLeaf = findPaneLeaf(draft.root, targetPaneId)
  if (!sourceLeaf || !targetLeaf) return null
  const tabIndex = sourceLeaf.tabIds.indexOf(tabId)
  if (tabIndex < 0) return null
  if (sourcePaneId === targetPaneId && sourceLeaf.tabIds.length <= 1) return null
  if (!canSplitPane(draft, targetPaneId, side)) return null

  sourceLeaf.tabIds.splice(tabIndex, 1)
  if (sourceLeaf.activeTabId === tabId) {
    sourceLeaf.activeTabId = sourceLeaf.tabIds[tabIndex] ?? sourceLeaf.tabIds[tabIndex - 1] ?? null
  }

  const newLeaf: EditorPaneLeaf = {
    type: 'leaf',
    id: newPaneId,
    tabIds: [tabId],
    activeTabId: tabId,
    ...(sourceLeaf.sourceCode ? { sourceCode: true } : {})
  }
  const { direction, before } = sideToDirection(side)
  const inserted = insertRelativeToLeaf(draft.root, targetPaneId, direction, before, newLeaf, newSplitId)
  if (!inserted.inserted) return null

  return normalizePaneLayout({
    root: inserted.node,
    activePaneId: newPaneId
  })
}

export const splitPaneWithNewTab = (
  layout: EditorPaneLayoutState,
  targetPaneId: string,
  side: PaneSplitSide,
  tabId: string,
  newPaneId = nextPaneId(layout.root, 'pane'),
  newSplitId = nextPaneId(layout.root, 'split')
): EditorPaneLayoutState | null => {
  const draft = clonePaneLayout(layout)
  if (!findPaneLeaf(draft.root, targetPaneId)) return null
  if (findPaneForTab(draft.root, tabId)) return null
  if (!canSplitPane(draft, targetPaneId, side)) return null

  const newLeaf: EditorPaneLeaf = {
    type: 'leaf',
    id: newPaneId,
    tabIds: [tabId],
    activeTabId: tabId
  }
  const { direction, before } = sideToDirection(side)
  const inserted = insertRelativeToLeaf(draft.root, targetPaneId, direction, before, newLeaf, newSplitId)
  if (!inserted.inserted) return null

  return normalizePaneLayout({
    root: inserted.node,
    activePaneId: newPaneId
  })
}

export const moveTabToPane = (
  layout: EditorPaneLayoutState,
  tabId: string,
  targetPaneId: string,
  insertIndex?: number
): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  const sourceLeaf = findPaneForTab(draft.root, tabId)
  const targetLeaf = findPaneLeaf(draft.root, targetPaneId)
  if (!sourceLeaf || !targetLeaf) return layout

  const fromIndex = sourceLeaf.tabIds.indexOf(tabId)
  if (fromIndex < 0) return layout

  if (sourceLeaf.id === targetLeaf.id) {
    const clampedTarget = insertIndex === undefined
      ? targetLeaf.tabIds.length - 1
      : Math.max(0, Math.min(insertIndex, targetLeaf.tabIds.length))
    sourceLeaf.tabIds.splice(fromIndex, 1)
    const adjusted = fromIndex < clampedTarget ? clampedTarget - 1 : clampedTarget
    sourceLeaf.tabIds.splice(Math.max(0, Math.min(adjusted, sourceLeaf.tabIds.length)), 0, tabId)
    return normalizePaneLayout(draft)
  }

  sourceLeaf.tabIds.splice(fromIndex, 1)
  if (sourceLeaf.activeTabId === tabId) {
    sourceLeaf.activeTabId = sourceLeaf.tabIds[fromIndex] ?? sourceLeaf.tabIds[fromIndex - 1] ?? null
  }
  const clampedInsert = insertIndex === undefined
    ? targetLeaf.tabIds.length
    : Math.max(0, Math.min(insertIndex, targetLeaf.tabIds.length))
  targetLeaf.tabIds.splice(clampedInsert, 0, tabId)
  targetLeaf.activeTabId = tabId

  return normalizePaneLayout({
    root: draft.root,
    activePaneId: targetLeaf.id
  })
}

/** Activation leaves tab order, split sizes and other panes unchanged. */
export const activatePaneTab = (
  layout: EditorPaneLayoutState, owner: EditorPaneLeaf, tabId: string, focus = true
): EditorPaneLayoutState => {
  const update = (node: EditorPaneNode): EditorPaneNode => {
    if (node.type === 'leaf') return node.id === owner.id ? { ...node, activeTabId: tabId } : node
    for (const [index, child] of node.children.entries()) {
      const next = update(child)
      if (next === child) continue
      const children = node.children.slice()
      children[index] = next
      return { ...node, children }
    }
    return node
  }
  return { root: update(layout.root), activePaneId: focus ? owner.id : layout.activePaneId }
}

export const addTabToPane = (
  layout: EditorPaneLayoutState,
  paneId: string,
  tabId: string,
  activate: boolean
): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  const existing = findPaneForTab(draft.root, tabId)
  if (existing) {
    if (activate) {
      existing.activeTabId = tabId
      draft.activePaneId = existing.id
    }
    return draft
  }
  const target = findPaneLeaf(draft.root, paneId) ?? collectPaneLeaves(draft.root)[0]
  if (!target) {
    return createSinglePaneLayout([tabId], tabId)
  }
  target.tabIds.push(tabId)
  if (activate || !target.activeTabId) {
    target.activeTabId = tabId
  }
  if (activate) {
    draft.activePaneId = target.id
  }
  return draft
}

export const removeTabFromLayout = (
  layout: EditorPaneLayoutState,
  tabId: string
): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  const owner = findPaneForTab(draft.root, tabId)
  if (!owner) return layout
  const index = owner.tabIds.indexOf(tabId)
  owner.tabIds.splice(index, 1)
  if (owner.activeTabId === tabId) {
    owner.activeTabId = owner.tabIds[index] ?? owner.tabIds[index - 1] ?? owner.tabIds[0] ?? null
  }
  return normalizePaneLayout(draft)
}

export const mergeAllPanes = (layout: EditorPaneLayoutState): EditorPaneLayoutState => {
  const leaves = collectPaneLeaves(layout.root)
  if (leaves.length <= 1) return layout
  const activeLeaf = leaves.find((leaf) => leaf.id === layout.activePaneId) ?? leaves[0]!
  const allTabs: string[] = []
  for (const leaf of leaves) {
    for (const tabId of leaf.tabIds) {
      if (!allTabs.includes(tabId)) allTabs.push(tabId)
    }
  }
  return createSinglePaneLayout(allTabs, activeLeaf.activeTabId, activeLeaf.id, activeLeaf.sourceCode)
}

export const setPaneSourceCode = (
  layout: EditorPaneLayoutState,
  paneId: string,
  sourceCode: boolean
): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  const leaf = findPaneLeaf(draft.root, paneId)
  if (!leaf) return layout
  if (Boolean(leaf.sourceCode) === sourceCode) return layout
  if (sourceCode) leaf.sourceCode = true
  else delete leaf.sourceCode
  return draft
}

export const setAllPanesSourceCode = (
  layout: EditorPaneLayoutState,
  sourceCode: boolean
): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  let changed = false
  for (const leaf of collectPaneLeaves(draft.root)) {
    if (Boolean(leaf.sourceCode) === sourceCode) continue
    changed = true
    if (sourceCode) leaf.sourceCode = true
    else delete leaf.sourceCode
  }
  return changed ? draft : layout
}

export const resizeSplitBoundary = (
  layout: EditorPaneLayoutState,
  splitId: string,
  dividerIndex: number,
  nextLeadingRatio: number,
  minLeadingRatio = MIN_PANE_RATIO,
  minTrailingRatio = MIN_PANE_RATIO,
  baseSizes?: number[]
): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  const split = findSplitNode(draft.root, splitId)
  if (!split || dividerIndex < 0 || dividerIndex >= split.children.length - 1) return layout
  const seed = baseSizes && baseSizes.length === split.children.length ? baseSizes : split.sizes
  const sizes = normalizeSizes(seed, split.children.length)
  const pairSum = sizes[dividerIndex]! + sizes[dividerIndex + 1]!
  const effectiveMinLeading = Math.min(minLeadingRatio, pairSum / 2)
  const effectiveMinTrailing = Math.min(minTrailingRatio, pairSum / 2)
  const clampedLeading = Math.max(
    effectiveMinLeading,
    Math.min(pairSum - effectiveMinTrailing, nextLeadingRatio)
  )
  sizes[dividerIndex] = clampedLeading
  sizes[dividerIndex + 1] = pairSum - clampedLeading
  split.sizes = sizes
  return draft
}

export const equalizeSplit = (layout: EditorPaneLayoutState, splitId: string): EditorPaneLayoutState => {
  const draft = clonePaneLayout(layout)
  const split = findSplitNode(draft.root, splitId)
  if (!split) return layout
  split.sizes = Array.from({ length: split.children.length }, () => 1 / split.children.length)
  return draft
}

export const computeMinNodeSize = (
  node: EditorPaneNode,
  minLeafWidth = MIN_PANE_WIDTH_PX,
  minLeafHeight = MIN_PANE_HEIGHT_PX
): { width: number; height: number } => {
  if (node.type === 'leaf') {
    return { width: minLeafWidth, height: minLeafHeight }
  }
  const childSizes = node.children.map((child) => computeMinNodeSize(child, minLeafWidth, minLeafHeight))
  if (node.direction === 'horizontal') {
    return {
      width: childSizes.reduce((sum, item) => sum + item.width, 0),
      height: childSizes.reduce((max, item) => Math.max(max, item.height), minLeafHeight)
    }
  }
  return {
    width: childSizes.reduce((max, item) => Math.max(max, item.width), minLeafWidth),
    height: childSizes.reduce((sum, item) => sum + item.height, 0)
  }
}

export interface PixelPaneRect {
  paneId: string
  left: number
  top: number
  width: number
  height: number
}

export interface PixelSplitDividerRect {
  splitId: string
  index: number
  direction: SplitDirection
  left: number
  top: number
  width: number
  height: number
  splitSpanPx: number
  leadingRatio: number
  trailingRatio: number
  pairRatioSum: number
  minLeadingPx: number
  minTrailingPx: number
  effectiveSizes: number[]
}

export interface PixelPaneLayout {
  stageWidth: number
  stageHeight: number
  leaves: PixelPaneRect[]
  dividers: PixelSplitDividerRect[]
}

const allocatePixelSpans = (totalSpan: number, weights: number[], mins: number[]): number[] => {
  const count = weights.length
  const result = new Array<number>(count).fill(0)
  const frozen = new Array<boolean>(count).fill(false)
  let remainingSpan = totalSpan
  let remainingWeight = weights.reduce((sum, w) => sum + w, 0)

  for (;;) {
    let frozeAny = false
    for (let i = 0; i < count; i++) {
      if (frozen[i]) continue
      const share = remainingWeight > 0 ? (remainingSpan * weights[i]!) / remainingWeight : 0
      if (share <= mins[i]!) {
        result[i] = mins[i]!
        frozen[i] = true
        remainingSpan -= mins[i]!
        remainingWeight -= weights[i]!
        frozeAny = true
      }
    }
    if (!frozeAny) break
  }

  let unfrozenCount = 0
  for (let i = 0; i < count; i++) {
    if (!frozen[i]) unfrozenCount++
  }
  if (unfrozenCount > 0) {
    const safeRemaining = Math.max(0, remainingSpan)
    for (let i = 0; i < count; i++) {
      if (frozen[i]) continue
      const share = remainingWeight > 0
        ? (safeRemaining * weights[i]!) / remainingWeight
        : safeRemaining / unfrozenCount
      result[i] = Math.max(mins[i]!, share)
    }
  }

  return result
}

export const computePixelPaneLayout = (
  root: EditorPaneNode,
  viewportWidth: number,
  viewportHeight: number,
  minLeafWidth = MIN_PANE_WIDTH_PX,
  minLeafHeight = MIN_PANE_HEIGHT_PX
): PixelPaneLayout => {
  const required = computeMinNodeSize(root, minLeafWidth, minLeafHeight)
  const stageWidth = Math.max(Math.max(viewportWidth, 0), required.width)
  const stageHeight = Math.max(Math.max(viewportHeight, 0), required.height)
  const leaves: PixelPaneRect[] = []
  const dividers: PixelSplitDividerRect[] = []

  const visit = (node: EditorPaneNode, left: number, top: number, width: number, height: number): void => {
    if (node.type === 'leaf') {
      leaves.push({ paneId: node.id, left, top, width, height })
      return
    }
    const weights = normalizeSizes(node.sizes, node.children.length)
    const childMins = node.children.map((child) => computeMinNodeSize(child, minLeafWidth, minLeafHeight))
    const isHorizontal = node.direction === 'horizontal'
    const splitSpanPx = isHorizontal ? width : height
    const minSpans = childMins.map((size) => (isHorizontal ? size.width : size.height))
    const spans = allocatePixelSpans(splitSpanPx, weights, minSpans)
    const effectiveSizes = splitSpanPx > 0
      ? spans.map((span) => span / splitSpanPx)
      : weights

    let cursor = 0
    for (let i = 0; i < node.children.length; i++) {
      const span = spans[i]!
      const child = node.children[i]!
      if (isHorizontal) {
        const childLeft = left + cursor
        visit(child, childLeft, top, span, height)
        if (i < node.children.length - 1) {
          const leadingRatio = effectiveSizes[i]!
          const trailingRatio = effectiveSizes[i + 1]!
          dividers.push({
            splitId: node.id,
            index: i,
            direction: 'horizontal',
            left: childLeft + span,
            top,
            width: 0,
            height,
            splitSpanPx,
            leadingRatio,
            trailingRatio,
            pairRatioSum: leadingRatio + trailingRatio,
            minLeadingPx: minSpans[i]!,
            minTrailingPx: minSpans[i + 1]!,
            effectiveSizes
          })
        }
      } else {
        const childTop = top + cursor
        visit(child, left, childTop, width, span)
        if (i < node.children.length - 1) {
          const leadingRatio = effectiveSizes[i]!
          const trailingRatio = effectiveSizes[i + 1]!
          dividers.push({
            splitId: node.id,
            index: i,
            direction: 'vertical',
            left,
            top: childTop + span,
            width,
            height: 0,
            splitSpanPx,
            leadingRatio,
            trailingRatio,
            pairRatioSum: leadingRatio + trailingRatio,
            minLeadingPx: minSpans[i]!,
            minTrailingPx: minSpans[i + 1]!,
            effectiveSizes
          })
        }
      }
      cursor += span
    }
  }

  visit(root, 0, 0, stageWidth, stageHeight)
  return { stageWidth, stageHeight, leaves, dividers }
}

export const computePaneLayoutRects = (
  root: EditorPaneNode,
  minLeafWidth = MIN_PANE_WIDTH_PX,
  minLeafHeight = MIN_PANE_HEIGHT_PX
): { leaves: PaneRect[]; dividers: SplitDividerRect[] } => {
  const leaves: PaneRect[] = []
  const dividers: SplitDividerRect[] = []

  const visit = (node: EditorPaneNode, left: number, top: number, width: number, height: number): void => {
    if (node.type === 'leaf') {
      leaves.push({ paneId: node.id, left, top, width, height })
      return
    }
    const sizes = normalizeSizes(node.sizes, node.children.length)
    let cursor = 0
    for (let i = 0; i < node.children.length; i++) {
      const ratio = sizes[i]!
      const child = node.children[i]!
      if (node.direction === 'horizontal') {
        const childLeft = left + cursor * width
        const childWidth = ratio * width
        visit(child, childLeft, top, childWidth, height)
        if (i < node.children.length - 1) {
          const leadingMin = computeMinNodeSize(child, minLeafWidth, minLeafHeight).width
          const trailingMin = computeMinNodeSize(node.children[i + 1]!, minLeafWidth, minLeafHeight).width
          dividers.push({
            splitId: node.id,
            index: i,
            direction: 'horizontal',
            left: childLeft + childWidth,
            top,
            width: 0,
            height,
            splitLeft: left,
            splitTop: top,
            splitWidth: width,
            splitHeight: height,
            leadingRatio: ratio,
            trailingRatio: sizes[i + 1]!,
            pairRatioSum: ratio + sizes[i + 1]!,
            minLeadingPx: leadingMin,
            minTrailingPx: trailingMin
          })
        }
      } else {
        const childTop = top + cursor * height
        const childHeight = ratio * height
        visit(child, left, childTop, width, childHeight)
        if (i < node.children.length - 1) {
          const leadingMin = computeMinNodeSize(child, minLeafWidth, minLeafHeight).height
          const trailingMin = computeMinNodeSize(node.children[i + 1]!, minLeafWidth, minLeafHeight).height
          dividers.push({
            splitId: node.id,
            index: i,
            direction: 'vertical',
            left,
            top: childTop + childHeight,
            width,
            height: 0,
            splitLeft: left,
            splitTop: top,
            splitWidth: width,
            splitHeight: height,
            leadingRatio: ratio,
            trailingRatio: sizes[i + 1]!,
            pairRatioSum: ratio + sizes[i + 1]!,
            minLeadingPx: leadingMin,
            minTrailingPx: trailingMin
          })
        }
      }
      cursor += ratio
    }
  }

  visit(root, 0, 0, 1, 1)
  return { leaves, dividers }
}

export const findAdjacentPane = (
  root: EditorPaneNode,
  activePaneId: string,
  direction: PaneFocusDirection
): string | null => {
  const { leaves } = computePaneLayoutRects(root)
  if (leaves.length <= 1) return null
  const currentIndex = leaves.findIndex((leaf) => leaf.paneId === activePaneId)
  if (currentIndex < 0) return leaves[0]?.paneId ?? null

  if (direction === 'next') {
    return leaves[(currentIndex + 1) % leaves.length]!.paneId
  }
  if (direction === 'prev') {
    return leaves[(currentIndex - 1 + leaves.length) % leaves.length]!.paneId
  }

  const current = leaves[currentIndex]!
  const cx = current.left + current.width / 2
  const cy = current.top + current.height / 2
  const eps = 1e-4

  let best: { paneId: string; primary: number; secondary: number } | null = null
  for (const candidate of leaves) {
    if (candidate.paneId === activePaneId) continue
    let primary = -1
    let overlap = 0
    if (direction === 'right') {
      if (candidate.left + eps < current.left + current.width) continue
      primary = candidate.left - (current.left + current.width)
      overlap = Math.min(current.top + current.height, candidate.top + candidate.height) - Math.max(current.top, candidate.top)
    } else if (direction === 'left') {
      if (candidate.left + candidate.width - eps > current.left) continue
      primary = current.left - (candidate.left + candidate.width)
      overlap = Math.min(current.top + current.height, candidate.top + candidate.height) - Math.max(current.top, candidate.top)
    } else if (direction === 'down') {
      if (candidate.top + eps < current.top + current.height) continue
      primary = candidate.top - (current.top + current.height)
      overlap = Math.min(current.left + current.width, candidate.left + candidate.width) - Math.max(current.left, candidate.left)
    } else if (direction === 'up') {
      if (candidate.top + candidate.height - eps > current.top) continue
      primary = current.top - (candidate.top + candidate.height)
      overlap = Math.min(current.left + current.width, candidate.left + candidate.width) - Math.max(current.left, candidate.left)
    }
    if (primary < -eps) continue
    const secondary = overlap > eps
      ? -overlap
      : Math.hypot((candidate.left + candidate.width / 2) - cx, (candidate.top + candidate.height / 2) - cy)
    if (!best || primary < best.primary - eps || (Math.abs(primary - best.primary) <= eps && secondary < best.secondary)) {
      best = { paneId: candidate.paneId, primary, secondary }
    }
  }
  return best?.paneId ?? null
}
