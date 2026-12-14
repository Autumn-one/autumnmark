import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Muya, TState } from '@muyajs/core'
import type { LargeFilePage } from '@shared/largeFile'
import type { IFileState } from '@shared/types/files'
import { LargeFileViewport } from '@/components/editorWithTabs/largeFileViewport'

vi.mock('@/services/markdownParserWorker', () => ({
  MarkdownParserWorker: class {
    parse(): Promise<null> { return Promise.resolve(null) }
    dispose(): void {}
  }
}))

function createFile(): IFileState {
  return {
    id: 'doc-1',
    pathname: '/tmp/novel.txt',
    filename: 'novel.txt',
    markdown: '',
    isSaved: true,
    isMixedLineEndings: false,
    lineEnding: 'lf',
    encoding: { encoding: 'utf8', isBom: false },
    wordCount: { word: 0, paragraph: 0, character: 0, all: 0 },
    cursor: null,
    history: { stack: [], index: -1 },
    scrollTop: 0,
    notifications: [],
    largeFileVersion: 'v1',
    largeFileEdits: '',
    largeFilePage: 0
  } as unknown as IFileState
}

function makePages(count = 4): LargeFilePage[] {
  const chunk = Array.from({ length: 45 }, (_, i) => `Paragraph ${i} content line for viewport scrolling.\n\n`).join('')
  return Array.from({ length: count }, (_, index) => ({
    index,
    count,
    sizeBytes: chunk.length * count,
    startByte: index * chunk.length,
    endByte: (index + 1) * chunk.length,
    text: chunk.replaceAll('Paragraph ', `P${index}-`),
    version: 'v1'
  }))
}

function createHarness(pages: LargeFilePage[]) {
  const body = document.createElement('div')
  body.className = 'document-body'
  const container = document.createElement('div')
  container.className = 'editor-component'
  container.tabIndex = 0
  const root = document.createElement('div')
  root.className = 'mu-container'
  container.appendChild(root)
  body.appendChild(container)
  document.body.appendChild(body)

  Object.defineProperty(container, 'clientHeight', { configurable: true, value: 600 })
  Object.defineProperty(container, 'clientWidth', { configurable: true, value: 900 })
  Object.defineProperty(container, 'scrollHeight', { configurable: true, value: 4000 })
  container.getBoundingClientRect = () => ({
    top: 0, bottom: 600, left: 0, right: 900, width: 900, height: 600, x: 0, y: 0, toJSON: () => ({})
  })

  let renderedMarkdown = ''
  let renderedState: TState[] = []
  let currentCursor: { anchor: { line: number; ch: number }; focus: { line: number; ch: number } } | null = null
  const setCursorByOffset = vi.fn(() => true)

  const editor = {
    domNode: container,
    options: { fontSize: 16 },
    flush: vi.fn(),
    getMarkdown: () => renderedMarkdown,
    getCursorOffset: () => currentCursor,
    setCursorByOffset,
    hasFocus: () => document.activeElement === container,
    editor: {
      jsonState: {
        get rawState() { return renderedState },
        captureMarkdown: () => renderedMarkdown
      },
      inlineEngine: { setViewportReferenceDefinitions: vi.fn(), referenceContextRevision: 0 },
      selection: { getTextSelection: () => null },
      clipboard: { captureText: () => null }
    }
  } as unknown as Muya

  const ipcInvoke = vi.fn(async(channel: string, _id: string, arg?: number) => {
    if (channel === 'mt::large-file::window') {
      const center = Math.max(0, Math.min(pages.length - 1, arg ?? 0))
      const first = Math.max(0, center - 1)
      const last = Math.min(pages.length - 1, center + 1)
      return pages.slice(first, last + 1)
    }
    if (channel === 'mt::large-file::context') {
      return { openingFence: null, openingTable: null, endsInsideFence: false, definitionsBefore: [], definitionsAfter: [] }
    }
    return []
  })
  Object.defineProperty(window, 'electron', {
    configurable: true,
    value: { ipcRenderer: { invoke: ipcInvoke } }
  })

  const viewport = new LargeFileViewport({
    editor: () => editor,
    show(_file, markdown, state) {
      renderedMarkdown = markdown
      renderedState = state
      root.replaceChildren(...state.map((block, index) => {
        const el = document.createElement('p')
        el.textContent = 'text' in block && typeof block.text === 'string' ? block.text : ''
        el.getBoundingClientRect = () => ({
          top: index * 120 - container.scrollTop,
          bottom: (index + 1) * 120 - container.scrollTop,
          left: 0, right: 800, width: 800, height: 120, x: 0, y: index * 120 - container.scrollTop, toJSON: () => ({})
        })
        el.getClientRects = () => [el.getBoundingClientRect()] as unknown as DOMRectList
        return el
      }))
    },
    sourceMode: () => false,
    splitMode: () => false,
    rememberScrollPosition: () => false,
    showSource: vi.fn(),
    updateSourceSyntax: vi.fn(),
    selectSource: vi.fn(),
    sourceSelection: () => undefined,
    clearSelectionCount: vi.fn(),
    stopSourceEndFollow: vi.fn(),
    sourceScroller: () => undefined,
    sourcePointer: () => undefined,
    sourceAnchorForVisibleOffset: () => undefined,
    updateSource: vi.fn(),
    progress: vi.fn(),
    seeking: vi.fn(),
    replacing: vi.fn(),
    searching: vi.fn(),
    outline: vi.fn(),
    activeHeading: vi.fn(),
    customAnchor: vi.fn(),
    searchRevealed: vi.fn(),
    publish: vi.fn(),
    update: vi.fn(),
    touchMemory: vi.fn(),
    updateMemory: vi.fn(),
    remember: vi.fn(),
    error: vi.fn(),
    showClipboardLimit: vi.fn(),
    showPasteLimit: vi.fn(),
    replaceBlockLimit: () => 'limit',
    editLimit: () => 'limit'
  })

  return {
    body,
    container,
    editor,
    viewport,
    setCursor: (cursor: typeof currentCursor) => { currentCursor = cursor },
    setCursorByOffset,
    cleanup: () => {
      viewport.dispose()
      body.remove()
    }
  }
}

describe('LargeFileViewport passive caret isolation during scrolling', () => {
  const cleanups: Array<() => void> = []
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.()
  })

  it('isolates Blink synthetic block-0 caret once scrolling evicts the real caret, and restores on pointer click', async() => {
    const pages = makePages(4)
    const harness = createHarness(pages)
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.container.focus()
    harness.viewport.open(file)
    await vi.waitFor(() => expect(harness.container.querySelectorAll('p').length).toBeGreaterThan(0))
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(false)
    expect(harness.viewport.canFormatLocalSelection()).toBe(true)

    harness.setCursor({ anchor: { line: 0, ch: 5 }, focus: { line: 0, ch: 5 } })
    const moved = await harness.viewport.goTo(2, 'anchor', false, 0, { page: 2, offset: 0, inset: 0 }, false, {
      wheelHandoff: { direction: 1, pixels: 0, scrolled: 0 }
    })
    expect(moved).toBe(true)
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(true)
    expect(harness.viewport.canFormatLocalSelection()).toBe(false)
    expect(harness.body.hasAttribute('data-offscreen-selection')).toBe(true)

    const charEvent = new KeyboardEvent('keydown', { key: 'a', cancelable: true })
    const stopChar = vi.spyOn(charEvent, 'stopImmediatePropagation')
    harness.viewport.keydown(charEvent)
    expect(charEvent.defaultPrevented).toBe(true)
    expect(stopChar).toHaveBeenCalledOnce()

    const backspaceEvent = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true })
    harness.viewport.keydown(backspaceEvent)
    expect(backspaceEvent.defaultPrevented).toBe(true)

    const ctrlBackspace = new KeyboardEvent('keydown', { key: 'Backspace', ctrlKey: true, cancelable: true })
    harness.viewport.keydown(ctrlBackspace)
    expect(ctrlBackspace.defaultPrevented).toBe(true)

    const beforeInput = new InputEvent('beforeinput', { inputType: 'insertText', data: 'a', cancelable: true })
    harness.viewport.beforeInput(beforeInput)
    expect(beforeInput.defaultPrevented).toBe(true)

    const pasteEvent = new Event('paste', { cancelable: true }) as ClipboardEvent
    harness.viewport.clipboard(pasteEvent)
    expect(pasteEvent.defaultPrevented).toBe(true)

    harness.container.scrollTop = 200
    const pageDown = new KeyboardEvent('keydown', { key: 'PageDown', cancelable: true })
    harness.viewport.keydown(pageDown)
    expect(pageDown.defaultPrevented).toBe(true)
    expect(harness.container.scrollTop).toBeGreaterThan(200)

    harness.setCursorByOffset.mockClear()
    harness.setCursor({ anchor: { line: 0, ch: 0 }, focus: { line: 0, ch: 0 } })
    await harness.viewport.goTo(3, 'anchor', false, 0, { page: 3, offset: 0, inset: 0 }, false, {
      wheelHandoff: { direction: 1, pixels: 0, scrolled: 0 }
    })
    expect(harness.setCursorByOffset).not.toHaveBeenCalled()
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(true)

    harness.viewport.pointerDown({ button: 0, pointerId: 1, clientX: 100, clientY: 100, target: harness.container } as unknown as PointerEvent)
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(false)
    expect(harness.viewport.canFormatLocalSelection()).toBe(true)
    expect(harness.body.hasAttribute('data-offscreen-selection')).toBe(false)
  })

  it('recovers a visible caret on modified/horizontal navigation keys instead of jumping offscreen', async() => {
    const pages = makePages(4)
    const harness = createHarness(pages)
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.container.focus()
    harness.viewport.open(file)
    await vi.waitFor(() => expect(harness.container.querySelectorAll('p').length).toBeGreaterThan(0))

    harness.setCursor({ anchor: { line: 0, ch: 3 }, focus: { line: 0, ch: 3 } })
    await harness.viewport.goTo(2, 'anchor', false, 0, { page: 2, offset: 0, inset: 0 }, false, {
      wheelHandoff: { direction: 1, pixels: 0, scrolled: 0 }
    })
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(true)

    // When the visible block starts above the viewport and point-probing is unavailable, block offscreen navigation.
    harness.container.scrollTop = 180
    const blockedCtrlDown = new KeyboardEvent('keydown', { key: 'ArrowDown', ctrlKey: true, cancelable: true })
    harness.viewport.keydown(blockedCtrlDown)
    expect(blockedCtrlDown.defaultPrevented).toBe(true)
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(true)

    // When a visible block starts inside the viewport, navigation places a real caret there and clears eviction.
    harness.container.scrollTop = 240
    const ctrlDown = new KeyboardEvent('keydown', { key: 'ArrowDown', ctrlKey: true, cancelable: true })
    harness.viewport.keydown(ctrlDown)
    expect(ctrlDown.defaultPrevented).toBe(false)
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(false)
    expect(harness.body.hasAttribute('data-offscreen-selection')).toBe(false)
    const anchorParagraph = document.getSelection()?.anchorNode?.parentElement
    expect(anchorParagraph).toBe(harness.container.querySelectorAll('p')[2])
  })

  it('resets passive caret state when switching to source mode or closing the document', async() => {
    const pages = makePages(4)
    const harness = createHarness(pages)
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.container.focus()
    harness.viewport.open(file)
    await vi.waitFor(() => expect(harness.container.querySelectorAll('p').length).toBeGreaterThan(0))

    harness.setCursor({ anchor: { line: 0, ch: 2 }, focus: { line: 0, ch: 2 } })
    await harness.viewport.goTo(2, 'anchor', false, 0, { page: 2, offset: 0, inset: 0 }, false, {
      wheelHandoff: { direction: 1, pixels: 0, scrolled: 0 }
    })
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(true)

    harness.viewport.setSourceMode(true)
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(false)
    expect(harness.body.hasAttribute('data-offscreen-selection')).toBe(false)

    harness.viewport.open(undefined)
    expect(harness.viewport.hasPassiveScrolledCaret).toBe(false)
  })
})
