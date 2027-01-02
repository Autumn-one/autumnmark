import { describe, expect, it } from 'vitest'
import {
  MAX_PANE_COUNT,
  MAX_SPLIT_DEPTH,
  MIN_PANE_HEIGHT_PX,
  MIN_PANE_WIDTH_PX,
  activatePaneTab,
  addTabToPane,
  collectPaneLeaves,
  computeMinNodeSize,
  computePaneLayoutRects,
  computePixelPaneLayout,
  createSinglePaneLayout,
  equalizeSplit,
  findAdjacentPane,
  mergeAllPanes,
  moveTabToPane,
  normalizeEditorPaneLayout,
  reconcileEditorPaneLayout,
  removeTabFromLayout,
  resizeSplitBoundary,
  setAllPanesSourceCode,
  setPaneSourceCode,
  splitPaneWithNewTab,
  splitPaneWithTab,
  type EditorPaneLayoutState
} from '@shared/editorPanes'
import { normalizeWindowLayout } from '@shared/applicationState/defaults'

describe('editorPanes layout tree', () => {
  it('activates a tab without copying tab lists or reassigning inactive pane focus', () => {
    const initial = createSinglePaneLayout(['a', 'b', 'c'], 'a', 'left')
    const layout = splitPaneWithTab(initial, 'left', 'b', 'left', 'right', 'right')
    if (!layout) throw new Error('Expected two panes')
    const [left, right] = collectPaneLeaves(layout.root)
    const switched = activatePaneTab(layout, left, 'c', false)
    const [updated, retained] = collectPaneLeaves(switched.root)
    expect(updated.activeTabId).toBe('c')
    expect(left.activeTabId).toBe('a')
    expect(retained).toBe(right)
    expect(updated.tabIds).toBe(left.tabIds)
    expect(switched.activePaneId).toBe('right')
    expect(activatePaneTab(layout, left, 'c').activePaneId).toBe('left')
  })

  it('flattens consecutive splits in the same direction and nests orthogonal splits', () => {
    const initial = createSinglePaneLayout(['a', 'b', 'c', 'd'], 'a', 'pane-1')
    const twoCol = splitPaneWithTab(initial, 'pane-1', 'b', 'pane-1', 'right', 'pane-2', 'split-1')
    expect(twoCol).not.toBeNull()
    expect(twoCol!.root.type).toBe('split')
    if (twoCol!.root.type === 'split') {
      expect(twoCol!.root.direction).toBe('horizontal')
      expect(twoCol!.root.children).toHaveLength(2)
      expect(twoCol!.root.sizes).toEqual([0.5, 0.5])
    }

    const threeCol = splitPaneWithTab(twoCol!, 'pane-1', 'c', 'pane-2', 'right', 'pane-3', 'split-2')
    expect(threeCol).not.toBeNull()
    expect(threeCol!.root.type).toBe('split')
    if (threeCol!.root.type === 'split') {
      expect(threeCol!.root.direction).toBe('horizontal')
      expect(threeCol!.root.children).toHaveLength(3)
      expect(threeCol!.root.sizes.map((value) => Number(value.toFixed(2)))).toEqual([0.5, 0.25, 0.25])
    }

    const nested = splitPaneWithTab(threeCol!, 'pane-1', 'd', 'pane-2', 'bottom', 'pane-4', 'split-3')
    expect(nested).not.toBeNull()
    expect(collectPaneLeaves(nested!.root).map((leaf) => leaf.id)).toEqual(['pane-1', 'pane-2', 'pane-4', 'pane-3'])
    const minSize = computeMinNodeSize(nested!.root, 240, 160)
    expect(minSize).toEqual({ width: 720, height: 320 })
  })

  it('prevents invalid self-split of a single-tab pane while allowing split with a new tab', () => {
    const single = createSinglePaneLayout(['a'], 'a', 'pane-1')
    expect(splitPaneWithTab(single, 'pane-1', 'a', 'pane-1', 'right')).toBeNull()

    const splitNew = splitPaneWithNewTab(single, 'pane-1', 'bottom', 'b', 'pane-2', 'split-1')
    expect(splitNew).not.toBeNull()
    expect(splitNew!.activePaneId).toBe('pane-2')
    expect(collectPaneLeaves(splitNew!.root)).toEqual([
      { type: 'leaf', id: 'pane-1', tabIds: ['a'], activeTabId: 'a' },
      { type: 'leaf', id: 'pane-2', tabIds: ['b'], activeTabId: 'b' }
    ])
  })

  it('collapses empty panes when tabs are moved out or closed, and merges all panes cleanly', () => {
    const initial = createSinglePaneLayout(['a', 'b', 'c'], 'a', 'pane-1')
    const split = splitPaneWithTab(initial, 'pane-1', 'b', 'pane-1', 'right', 'pane-2', 'split-1')!
    const movedBack = moveTabToPane(split, 'b', 'pane-1', 0)
    expect(movedBack.root.type).toBe('leaf')
    if (movedBack.root.type === 'leaf') {
      expect(movedBack.root.tabIds).toEqual(['b', 'a', 'c'])
      expect(movedBack.root.activeTabId).toBe('b')
    }

    const three = splitPaneWithTab(
      splitPaneWithTab(initial, 'pane-1', 'b', 'pane-1', 'right', 'pane-2', 'split-1')!,
      'pane-1',
      'c',
      'pane-2',
      'bottom',
      'pane-3',
      'split-2'
    )!
    const closed = removeTabFromLayout(three, 'c')
    expect(collectPaneLeaves(closed.root).map((leaf) => leaf.id)).toEqual(['pane-1', 'pane-2'])

    const merged = mergeAllPanes(three)
    expect(merged.root.type).toBe('leaf')
    if (merged.root.type === 'leaf') {
      expect(merged.root.tabIds).toEqual(['a', 'b', 'c'])
      expect(merged.root.activeTabId).toBe('c')
    }
  })

  it('reorders tabs within the same pane and inserts at exact index across panes', () => {
    const initial = createSinglePaneLayout(['a', 'b', 'c'], 'a', 'pane-1')
    const reordered = moveTabToPane(initial, 'a', 'pane-1', 3)
    expect(collectPaneLeaves(reordered.root)[0]?.tabIds).toEqual(['b', 'c', 'a'])

    const split = splitPaneWithTab(reordered, 'pane-1', 'a', 'pane-1', 'right', 'pane-2', 'split-1')!
    const moved = moveTabToPane(split, 'b', 'pane-2', 0)
    expect(collectPaneLeaves(moved.root)).toEqual([
      { type: 'leaf', id: 'pane-1', tabIds: ['c'], activeTabId: 'c' },
      { type: 'leaf', id: 'pane-2', tabIds: ['b', 'a'], activeTabId: 'b' }
    ])
  })

  it('computes flat leaf rectangles, split dividers, resizing, equalizing, and directional focus', () => {
    const initial = createSinglePaneLayout(['a', 'b', 'c'], 'a', 'pane-1')
    const horizontal = splitPaneWithTab(initial, 'pane-1', 'b', 'pane-1', 'right', 'pane-2', 'split-h')!
    const nested = splitPaneWithTab(horizontal, 'pane-1', 'c', 'pane-2', 'bottom', 'pane-3', 'split-v')!

    const { leaves, dividers } = computePaneLayoutRects(nested.root)
    expect(leaves).toHaveLength(3)
    expect(dividers).toHaveLength(2)
    expect(findAdjacentPane(nested.root, 'pane-1', 'right')).toBe('pane-2')
    expect(findAdjacentPane(nested.root, 'pane-2', 'down')).toBe('pane-3')
    expect(findAdjacentPane(nested.root, 'pane-3', 'left')).toBe('pane-1')
    expect(findAdjacentPane(nested.root, 'pane-3', 'up')).toBe('pane-2')

    const resized = resizeSplitBoundary(nested, 'split-h', 0, 0.7)
    expect(resized.root.type === 'split' && resized.root.sizes[0]).toBeCloseTo(0.7, 5)

    const equalized = equalizeSplit(resized, 'split-h')
    expect(equalized.root.type === 'split' && equalized.root.sizes).toEqual([0.5, 0.5])
  })

  it('sanitizes malformed snapshots and reconciles missing, stale, and duplicate tabs', () => {
    const dirty = {
      activePaneId: 'missing',
      root: {
        type: 'split',
        id: 's1',
        direction: 'horizontal',
        sizes: [-5, Number.NaN, 10],
        children: [
          { type: 'leaf', id: 'p1', tabIds: ['a', 'ghost', 'a'], activeTabId: 'ghost' },
          { type: 'leaf', id: 'p2', tabIds: ['a', 'b'], activeTabId: 'b' },
          { type: 'leaf', id: 'p3', tabIds: ['ghost2'], activeTabId: 'ghost2' }
        ]
      }
    }

    const normalized = normalizeEditorPaneLayout(dirty)
    expect(normalized).toBeDefined()
    const reconciled = reconcileEditorPaneLayout(normalized, ['a', 'b', 'c'], 'b')
    expect(collectPaneLeaves(reconciled.root)).toEqual([
      { type: 'leaf', id: 'p1', tabIds: ['a', 'c'], activeTabId: 'a' },
      { type: 'leaf', id: 'p2', tabIds: ['b'], activeTabId: 'b' }
    ])

    // Legacy window layout without editorPanes falls back cleanly.
    const legacy = normalizeWindowLayout({ sidebar: { visible: true } })
    expect(legacy.editorPanes).toBeUndefined()
    const fallback = reconcileEditorPaneLayout(legacy.editorPanes, ['x', 'y'], 'y')
    expect(fallback.root.type).toBe('leaf')
    expect(collectPaneLeaves(fallback.root)[0]).toEqual({
      type: 'leaf',
      id: 'pane-1',
      tabIds: ['x', 'y'],
      activeTabId: 'y'
    })
  })

  it('enforces max depth and max pane count during normalization and splitting', () => {
    let deep: Record<string, unknown> = { type: 'leaf', id: 'leaf-deep', tabIds: ['a'], activeTabId: 'a' }
    for (let i = 0; i < MAX_SPLIT_DEPTH + 3; i++) {
      deep = {
        type: 'split',
        id: `s-${i}`,
        direction: i % 2 === 0 ? 'horizontal' : 'vertical',
        sizes: [0.5, 0.5],
        children: [{ type: 'leaf', id: `l-${i}`, tabIds: [`t-${i}`], activeTabId: `t-${i}` }, deep]
      }
    }
    const parsed = normalizeEditorPaneLayout({ root: deep, activePaneId: 'l-0' })
    expect(parsed).toBeDefined()
    expect(collectPaneLeaves(parsed!.root).length).toBeLessThanOrEqual(MAX_PANE_COUNT)

    let layout: EditorPaneLayoutState = createSinglePaneLayout(['t-0'], 't-0', 'pane-1')
    for (let i = 1; i < MAX_PANE_COUNT + 2; i++) {
      const next = splitPaneWithNewTab(layout, layout.activePaneId, 'right', `t-${i}`)
      if (next) layout = next
    }
    expect(collectPaneLeaves(layout.root)).toHaveLength(MAX_PANE_COUNT)

    // Adding an already-present tab does not duplicate it across panes.
    const dedup = addTabToPane(layout, 'pane-1', 't-0', true)
    const occurrences = collectPaneLeaves(dedup.root).flatMap((leaf) => leaf.tabIds).filter((id) => id === 't-0')
    expect(occurrences).toHaveLength(1)
  })

  it('preserves activePaneId when reordering tabs within an inactive pane', () => {
    const initial = createSinglePaneLayout(['a', 'b', 'c'], 'a', 'pane-1')
    const split = splitPaneWithTab(initial, 'pane-1', 'c', 'pane-1', 'right', 'pane-2', 'split-1')!
    expect(split.activePaneId).toBe('pane-2')

    const reordered = moveTabToPane(split, 'a', 'pane-1', 2)
    expect(reordered.activePaneId).toBe('pane-2')
    expect(collectPaneLeaves(reordered.root)[0]?.tabIds).toEqual(['b', 'a'])
  })

  it('guarantees minimum pixel widths and heights for all leaves across 5 consecutive splits and nested trees', () => {
    let layout: EditorPaneLayoutState = createSinglePaneLayout(['t1', 't2', 't3', 't4', 't5'], 't1', 'pane-1')
    layout = splitPaneWithTab(layout, 'pane-1', 't2', 'pane-1', 'right', 'pane-2', 'split-h')!
    layout = splitPaneWithTab(layout, 'pane-1', 't3', 'pane-2', 'right', 'pane-3', 'split-h2')!
    layout = splitPaneWithTab(layout, 'pane-1', 't4', 'pane-3', 'right', 'pane-4', 'split-h3')!
    layout = splitPaneWithTab(layout, 'pane-1', 't5', 'pane-4', 'right', 'pane-5', 'split-h4')!

    for (const viewportWidth of [960, 1200, 1400, 1800]) {
      const pixel = computePixelPaneLayout(layout.root, viewportWidth, 700)
      expect(pixel.stageWidth).toBe(Math.max(viewportWidth, 5 * MIN_PANE_WIDTH_PX))
      expect(pixel.leaves).toHaveLength(5)
      for (const leaf of pixel.leaves) {
        expect(leaf.width).toBeGreaterThanOrEqual(MIN_PANE_WIDTH_PX - 0.01)
        expect(leaf.height).toBeGreaterThanOrEqual(MIN_PANE_HEIGHT_PX - 0.01)
      }
      const totalWidth = pixel.leaves.reduce((sum, leaf) => sum + leaf.width, 0)
      expect(totalWidth).toBeCloseTo(pixel.stageWidth, 4)

      // Resizing the first divider using effectiveSizes produces smooth 1:1 pixel updates without collapsing any leaf.
      const firstDivider = pixel.dividers[0]!
      const nextLeadingRatio = (pixel.leaves[0]!.width - 40) / firstDivider.splitSpanPx
      const resized = resizeSplitBoundary(
        layout,
        firstDivider.splitId,
        firstDivider.index,
        nextLeadingRatio,
        firstDivider.minLeadingPx / firstDivider.splitSpanPx,
        firstDivider.minTrailingPx / firstDivider.splitSpanPx,
        firstDivider.effectiveSizes
      )
      const afterResize = computePixelPaneLayout(resized.root, viewportWidth, 700)
      for (const leaf of afterResize.leaves) {
        expect(leaf.width).toBeGreaterThanOrEqual(MIN_PANE_WIDTH_PX - 0.01)
      }
    }

    // Nested horizontal + vertical splits also enforce minHeight on every leaf.
    const nested = splitPaneWithTab(
      createSinglePaneLayout(['a', 'b', 'c', 'd'], 'a', 'pane-1'),
      'pane-1',
      'b',
      'pane-1',
      'right',
      'pane-2',
      's1'
    )!
    const nested2 = splitPaneWithTab(nested, 'pane-1', 'c', 'pane-2', 'bottom', 'pane-3', 's2')!
    const nested3 = splitPaneWithTab(nested2, 'pane-1', 'd', 'pane-3', 'bottom', 'pane-4', 's3')!
    const verticalPixel = computePixelPaneLayout(nested3.root, 600, 400)
    expect(verticalPixel.stageHeight).toBe(3 * MIN_PANE_HEIGHT_PX)
    for (const leaf of verticalPixel.leaves) {
      expect(leaf.width).toBeGreaterThanOrEqual(MIN_PANE_WIDTH_PX - 0.01)
      expect(leaf.height).toBeGreaterThanOrEqual(MIN_PANE_HEIGHT_PX - 0.01)
    }
  })

  it('tracks sourceCode mode per pane across splits, merges, normalization, and reconciliation', () => {
    const initial = createSinglePaneLayout(['a', 'b'], 'a', 'pane-1')
    const twoPanes = splitPaneWithTab(initial, 'pane-1', 'b', 'pane-1', 'right', 'pane-2', 'split-1')!

    const pane2Source = setPaneSourceCode(twoPanes, 'pane-2', true)
    expect(collectPaneLeaves(pane2Source.root)).toEqual([
      { type: 'leaf', id: 'pane-1', tabIds: ['a'], activeTabId: 'a' },
      { type: 'leaf', id: 'pane-2', tabIds: ['b'], activeTabId: 'b', sourceCode: true }
    ])

    const normalized = normalizeEditorPaneLayout(pane2Source)!
    const reconciled = reconcileEditorPaneLayout(normalized, ['a', 'b'], 'a')
    expect(collectPaneLeaves(reconciled.root)).toEqual([
      { type: 'leaf', id: 'pane-1', tabIds: ['a'], activeTabId: 'a' },
      { type: 'leaf', id: 'pane-2', tabIds: ['b'], activeTabId: 'b', sourceCode: true }
    ])

    // Merging preserves the active pane's sourceCode state.
    const mergedFromPane2 = mergeAllPanes(reconciled)
    expect(mergedFromPane2.root.type === 'leaf' && mergedFromPane2.root.sourceCode).toBe(true)

    const mergedFromPane1 = mergeAllPanes({ ...reconciled, activePaneId: 'pane-1' })
    expect(mergedFromPane1.root.type === 'leaf' && mergedFromPane1.root.sourceCode).toBeUndefined()

    const cleared = setAllPanesSourceCode(reconciled, false)
    expect(collectPaneLeaves(cleared.root).every((leaf) => !leaf.sourceCode)).toBe(true)
  })
})
