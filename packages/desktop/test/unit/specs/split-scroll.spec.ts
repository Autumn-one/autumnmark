import { expect, it, vi } from 'vitest'
import { synchronizeSplitScroll } from '@/components/editorWithTabs/splitScroll'
import { BlockMeasurements, firstBlockBelow, measureScrollBuffer, viewportBlocks } from '@/components/editorWithTabs/viewportBlocks'

it('shares block measurements for two distinct scroll anchors only until the next scroll', () => {
  const reads = vi.fn()
  const positions = Array.from({ length: 32 }, (_, index) => {
    const element = document.createElement('div')
    const rect = new DOMRect(0, index * 40, 300, 40)
    vi.spyOn(element, 'getClientRects').mockImplementation(() => {
      reads(index)
      return Object.assign([rect], { item: () => rect })
    })
    return { element }
  })
  const measurements = new BlockMeasurements()
  const at = (top: number) => firstBlockBelow(positions.length, top, index => positions[index], measurements)
  expect(at(1)).toBe(positions[0])
  expect(at(81)).toBe(positions[2])
  expect(measurements.bounds(positions[0].element).bottom).toBe(40)
  expect(reads).toHaveBeenCalledTimes(new Set(reads.mock.calls.map(([i]) => i)).size)
  const before = reads.mock.calls.length
  new BlockMeasurements().bounds(positions[0].element)
  expect(reads).toHaveBeenCalledTimes(before + 1)
})

it('trims only distant whole blocks and retains tall blocks crossing the buffer edge', () => {
  const measure = (tops: number[], direction: number) => {
    const blocks = tops.slice(0, -1).map((top, index) => {
      const element = document.createElement('p')
      const bounds = new DOMRect(0, top, 100, tops[index + 1] - top)
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(bounds)
      vi.spyOn(element, 'getClientRects').mockReturnValue(Object.assign([bounds], { item: () => bounds }))
      return { element, index }
    })
    return measureScrollBuffer(blocks, blocks.length, 0, 100, direction)
  }
  expect(measure([-220, -180, -130, 5, 100, 160], 1)).toEqual({ boundary: 0, remaining: 60 })
  expect(measure([-355, -200, -160, 50, 90, 130], 1)).toEqual({ boundary: 2, remaining: 30 })
  expect(measure([-40, -5, 65, 260, 410], -1)).toEqual({ boundary: 3, remaining: 40 })
  expect(measure([-85, -5, 65, 260, 320], -1)).toEqual({ boundary: 4, remaining: 85 })
})

it('keeps hidden source indices while skipping fold and tab controls and unmeasurable rows', () => {
  const root = document.createElement('div')
  root.innerHTML = '<div class="mu-fold-block-header"></div><p>before</p><p hidden>title</p>' +
    '<div class="mu-fold-block-footer"></div><p hidden>end</p><div class="mu-content-tabs-bar"></div>' +
    '<p hidden>tab</p><p hidden>body</p><div class="mu-content-tabs-end"></div><p>after</p><p hidden>last</p>'
  const positions = Array.from(viewportBlocks(root), element => ({ element }))
  expect(positions).toHaveLength(7)
  for (const [index, top] of [[0, 0], [5, 40]]) {
    const rect = new DOMRect(0, top, 200, 40)
    vi.spyOn(positions[index].element, 'getClientRects').mockReturnValue(Object.assign([rect], { item: () => rect }))
  }
  const anchor = (top: number) => firstBlockBelow(positions.length, top, i => positions[i])?.element.textContent
  expect(anchor(10)).toBe('before')
  expect(anchor(40)).toBe('after')
  expect(anchor(80)).toBeUndefined()
  expect(firstBlockBelow(4, 0, i => positions[i + 1])).toBeUndefined()
})

it('keeps native blocks inside columns in Markdown order without counting resize handles', () => {
  const root = document.createElement('div')
  root.innerHTML = '<div class="mu-block-chrome">source</div><p>start</p><div class="mu-columns">' +
    '<div class="mu-column"><h2>A</h2><p>separator</p><div class="mu-block-chrome">resize</div></div>' +
    '<div class="mu-column"><p>B</p></div></div><p>end</p>'
  expect(Array.from(viewportBlocks(root), block => block.textContent)).toEqual(['start', 'A', 'separator', 'B', 'end'])
})

it('maps a visible fold header to the hidden opener without changing parser indices', () => {
  const root = document.createElement('div')
  root.className = 'mu-has-fold-blocks'
  root.innerHTML = '<div class="mu-fold-block-header">Title</div><div class="mu-fold-block-hidden">marker</div>' +
    '<p class="mu-fold-block-hidden">body</p><div class="mu-fold-block-footer"></div><div>end</div><p>after</p>'
  expect(Array.from(viewportBlocks(root), block => block.textContent)).toEqual(['Title', 'body', 'end', 'after'])
  root.firstElementChild?.setAttribute('hidden', '')
  expect(viewportBlocks(root)[0].textContent).toBe('marker')
})

it('aligns a source click past fold controls when the mounted source view has no click subscription', () => {
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  const source = document.createElement('div')
  const line = document.createElement('div')
  line.className = 'CodeMirror-lines'
  source.append(line)
  const preview = document.createElement('div')
  const root = document.createElement('div')
  const block = document.createElement('h2')
  const header = document.createElement('div')
  header.className = 'mu-fold-block-header'
  root.append(header)
  root.append(block)
  preview.append(root)
  Object.defineProperty(source, 'clientHeight', { value: 300 })
  Object.defineProperty(preview, 'clientHeight', { value: 300 })
  vi.spyOn(root, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, -preview.scrollTop, 300, 1200))
  vi.spyOn(block, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 600 - preview.scrollTop, 300, 24))

  try {
    const sync = synchronizeSplitScroll({
      container: source,
      virtual: false,
      editor: {
        getWrapperElement: () => source,
        getScrollInfo: vi.fn(),
        heightAtLine: vi.fn(),
        posFromIndex: () => ({ line: 0, ch: 0 }),
        scrollTo: vi.fn(),
        getCursor: () => ({ line: 0, ch: 0 }),
        indexFromPos: () => 0,
        cursorCoords: () => ({ left: 0, right: 1, top: 90, bottom: 110 }),
        hasFocus: () => true,
        on: vi.fn(),
        off: vi.fn()
      }
    }, preview, () => true)
    sync.setBlocks(root, [0])
    vi.advanceTimersToNextFrame()
    expect(preview.scrollTop).toBe(0)
    line.click()
    vi.advanceTimersToNextFrame()
    expect(preview.scrollTop).toBe(510)

    sync.dispose()
    preview.scrollTop = 0
    line.click()
    vi.advanceTimersToNextFrame()
    expect(preview.scrollTop).toBe(0)
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
