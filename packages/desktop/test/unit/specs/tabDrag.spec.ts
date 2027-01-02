import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canSplitPane } from '@shared/editorPanes'
import {
  beginTabPointerDrag,
  registerPaneBody,
  registerTabBar,
  tabDragState
} from '@/services/tabDrag'

vi.mock('@shared/editorPanes', () => ({ canSplitPane: vi.fn() }))
vi.mock('@/services/tabPrewarm', () => ({ setTabDragging: vi.fn() }))
vi.mock('@/store/editor', () => ({
  useEditorStore: () => ({ getPaneTabs: () => [], getPaneIdForTab: () => 'source' })
}))

describe('tab drop indicator', () => {
  let scroll: HTMLElement
  let list: HTMLElement
  let unregisterBar: () => void
  let unregisterBody: () => void
  let frame: FrameRequestCallback

  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frame = callback
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    vi.mocked(canSplitPane).mockReturnValue(true)
    const bar = document.createElement('div')
    bar.className = 'editor-tabs'
    bar.getBoundingClientRect = () => new DOMRect(100, 0, 300, 36)
    scroll = bar.appendChild(document.createElement('div'))
    scroll.getBoundingClientRect = () => new DOMRect(108, 0, 204, 36)
    list = scroll.appendChild(document.createElement('ul'))
    for (const [index, id] of ['a', 'b'].entries()) {
      const item = list.appendChild(document.createElement('li'))
      item.dataset.id = id
      item.getBoundingClientRect = () =>
        new DOMRect(108 + index * 104 - scroll.scrollLeft, 4, 100, 28)
    }
    const body = document.createElement('div')
    body.getBoundingClientRect = () => new DOMRect(100, 36, 300, 300)
    unregisterBar = registerTabBar('target', list, scroll)
    unregisterBody = registerPaneBody('target', body)
  })

  afterEach(() => {
    window.dispatchEvent(new Event('blur'))
    unregisterBar()
    unregisterBody()
    vi.unstubAllGlobals()
  })

  const drag = (clientX: number, clientY = 16, source = 'source') => {
    beginTabPointerDrag(new PointerEvent('pointerdown', { isPrimary: true }), source, 'a', 'A')
    window.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }))
    return tabDragState.target
  }

  it.each([
    [110, 0, 10],
    [200, 1, 110],
    [390, 2, 210]
  ])('positions the caret at x=%i', (x, insertIndex, indicatorLeft) => {
    expect(drag(x)).toMatchObject({ kind: 'tabbar', insertIndex, indicatorLeft })
  })

  it('keeps the caret visible for empty and narrow bars', () => {
    scroll.getBoundingClientRect = () => new DOMRect(108, 0, 2, 36)
    expect(drag(200)).toMatchObject({ indicatorLeft: 9 })
    list.replaceChildren()
    expect(drag(200)).toMatchObject({ insertIndex: 0, indicatorLeft: 12 })
  })

  it('shows the append position only for center drops and split fallbacks', () => {
    expect(drag(250, 180)).toMatchObject({ zone: 'center', indicatorLeft: 210 })
    expect(drag(110, 180)).toMatchObject({ zone: 'left', indicatorLeft: null })
    vi.mocked(canSplitPane).mockReturnValue(false)
    expect(drag(110, 180)).toMatchObject({ zone: 'center', indicatorLeft: 210 })
    unregisterBar()
    expect(drag(250, 180)).toMatchObject({ zone: 'center', indicatorLeft: null })
  })

  it('retains the hit target without a caret on either side of the dragged tab', () => {
    expect(drag(110, 16, 'target')).toMatchObject({ insertIndex: 0, indicatorLeft: null })
    expect(drag(200, 16, 'target')).toMatchObject({ insertIndex: 1, indicatorLeft: null })
    expect(drag(300, 16, 'target')).toMatchObject({ insertIndex: 2, indicatorLeft: 210 })
  })

  it('refreshes the gap during auto-scroll without another pointer event', () => {
    scroll.scrollLeft = 40
    expect(drag(130)).toMatchObject({ insertIndex: 1, indicatorLeft: 70 })
    frame(16)
    expect(scroll.scrollLeft).toBe(30)
    expect(tabDragState.target).toMatchObject({ insertIndex: 1, indicatorLeft: 80 })
  })
})
