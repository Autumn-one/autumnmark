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

function createHarness(
  pages: LargeFilePage[],
  options: {
    compactMode?: boolean
    compactCodeMaxLines?: number
    contextForWindow?: (first: number, last: number) => {
      openingFence: string | null
      openingFenceStart?: { page: number; offset: number }
      openingFenceBodyStart?: { page: number; offset: number }
      endsInsideFence: boolean
    }
  } = {}
) {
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

  let scrollHeight = 4000
  Object.defineProperty(container, 'clientHeight', { configurable: true, value: 600 })
  Object.defineProperty(container, 'clientWidth', { configurable: true, value: 900 })
  Object.defineProperty(container, 'scrollHeight', { configurable: true, get: () => scrollHeight })
  container.getBoundingClientRect = () => ({
    top: 0, bottom: 600, left: 0, right: 900, width: 900, height: 600, x: 0, y: 0, toJSON: () => ({})
  })

  let renderedMarkdown = ''
  let renderedState: TState[] = []
  let currentCursor: { anchor: { line: number; ch: number }; focus: { line: number; ch: number } } | null = null
  const setCursorByOffset = vi.fn((_selection?: { anchor: { line: number; ch: number } | 'end'; focus: { line: number; ch: number } | 'end' }, _options?: unknown) => true)
  const expandCompact = vi.fn((code: HTMLElement) => {
    code.classList.add('mu-compact-expanded')
  })
  const refreshCompact = vi.fn((elements?: Iterable<HTMLElement>) => {
    if (!options.compactMode) return
    const list = elements ? Array.from(elements) : Array.from(root.querySelectorAll<HTMLElement>('.mu-code'))
    for (const code of list) code.classList.add('mu-compact-limited')
  })

  const editor = {
    domNode: container,
    options: { fontSize: 16, compactMode: options.compactMode ?? false, compactCodeMaxLines: options.compactCodeMaxLines ?? 12 },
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
      compactBlocks: {
        refresh: refreshCompact,
        expand: expandCompact
      },
      inlineEngine: { setViewportReferenceDefinitions: vi.fn(), referenceContextRevision: 0 },
      selection: { getTextSelection: () => null },
      clipboard: { captureText: () => null }
    }
  } as unknown as Muya

  const ipcInvoke = vi.fn(async(channel: string, _id: string, arg?: unknown, first?: number, last?: number): Promise<unknown> => {
    if (channel === 'mt::large-file::window') {
      const center = Math.max(0, Math.min(pages.length - 1, typeof arg === 'number' ? arg : 0))
      const start = Math.max(0, center - 1)
      const end = Math.min(pages.length - 1, center + 1)
      return pages.slice(start, end + 1)
    }
    if (channel === 'mt::large-file::pages') {
      const start = typeof arg === 'number' ? arg : 0
      const count = typeof first === 'number' ? first : 1
      return pages.slice(start, start + count)
    }
    if (channel === 'mt::large-file::context') {
      const ctx = options.contextForWindow?.(first ?? 0, last ?? 0)
      return {
        openingFence: ctx?.openingFence ?? null,
        openingFenceStart: ctx?.openingFenceStart,
        openingFenceBodyStart: ctx?.openingFenceBodyStart,
        openingTable: null,
        endsInsideFence: ctx?.endsInsideFence ?? false,
        definitionsBefore: [],
        definitionsAfter: []
      }
    }
    return []
  })
  Object.defineProperty(window, 'electron', {
    configurable: true,
    value: { ipcRenderer: { invoke: ipcInvoke } }
  })

  const error = vi.fn()
  const seeking = vi.fn()
  const viewport = new LargeFileViewport({
    isTabOpen: () => true,
    isVisibleInOtherPane: () => false,
    editor: () => editor,
    show(_file, markdown, state) {
      renderedMarkdown = markdown
      renderedState = state
      let cursorY = 0
      root.replaceChildren(...state.map(block => {
        const blockHeight = block.name === 'code-block' ? 240 : 120
        const startY = cursorY
        cursorY += blockHeight
        if (block.name === 'code-block') {
          const pre = document.createElement('pre')
          pre.className = 'mu-code-block'
          const code = document.createElement('code')
          code.className = 'mu-code'
          const content = document.createElement('span')
          content.className = 'mu-codeblock-content'
          content.textContent = block.text
          Object.defineProperty(code, 'clientHeight', { configurable: true, value: 220 })
          Object.defineProperty(code, 'scrollHeight', { configurable: true, value: Math.max(220, block.text.split('\n').length * 20) })
          code.appendChild(content)
          pre.appendChild(code)
          const rect = () => ({
            top: startY - container.scrollTop,
            bottom: startY + blockHeight - container.scrollTop,
            left: 0, right: 800, width: 800, height: blockHeight, x: 0, y: startY - container.scrollTop, toJSON: () => ({})
          })
          pre.getBoundingClientRect = rect
          pre.getClientRects = () => [rect()] as unknown as DOMRectList
          content.getBoundingClientRect = rect
          return pre
        }
        const el = document.createElement('p')
        el.textContent = 'text' in block && typeof block.text === 'string' ? block.text : ''
        const rect = () => ({
          top: startY - container.scrollTop,
          bottom: startY + blockHeight - container.scrollTop,
          left: 0, right: 800, width: 800, height: blockHeight, x: 0, y: startY - container.scrollTop, toJSON: () => ({})
        })
        el.getBoundingClientRect = rect
        el.getClientRects = () => [rect()] as unknown as DOMRectList
        return el
      }))
      if (options.compactMode) scrollHeight = Math.max(600, cursorY)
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
    seeking,
    replacing: vi.fn(),
    searching: vi.fn(),
    outline: vi.fn(),
    activeHeading: vi.fn(),
    customAnchor: vi.fn(),
    searchRevealed: vi.fn(),
    publish: vi.fn(),
    update: vi.fn((target: IFileState, edits: string) => { target.largeFileEdits = edits }),
    touchMemory: vi.fn(),
    updateMemory: vi.fn(),
    remember: vi.fn(),
    error,
    showClipboardLimit: vi.fn(),
    showPasteLimit: vi.fn(),
    replaceBlockLimit: () => 'limit',
    ambiguousCapture: () => 'ambiguous capture',
    editLimit: () => 'limit'
  })

  return {
    body,
    container,
    editor,
    viewport,
    ipcInvoke,
    error,
    seeking,
    expandCompact,
    setCursor: (cursor: typeof currentCursor) => { currentCursor = cursor },
    setCursorByOffset,
    cleanup: () => {
      viewport.dispose()
      body.remove()
    }
  }
}

describe('LargeFileViewport tab activation', () => {
  const cleanups: Array<() => void> = []
  const setup = () => {
    const harness = createHarness(makePages(1))
    cleanups.push(harness.cleanup)
    return { ...harness, file: createFile() }
  }
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.()
  })

  it('hands off a mounted document before its previous pane switches away', async() => {
    const { viewport: source, file } = setup()
    const { viewport: target } = setup()
    file.id = 'handoff'
    source.open(file)
    await source['_opening']
    const anchor = { page: 0, offset: 42, inset: 12 }
    source['_captureAnchor'] = () => anchor
    const clear = vi.mocked(source['port'].outline)
    clear.mockClear()
    const restore = vi.spyOn(target, 'restoreHistoryAfterSave')
    target.restoreBackgroundHistory(file)
    expect(restore).not.toHaveBeenCalled()
    const goTo = vi.spyOn(target, 'goTo')
    target.open(file)
    await target['_opening']
    expect(source.active).toBe(false)
    expect(goTo.mock.calls[0]?.[4]).toEqual(anchor)
    expect(clear).not.toHaveBeenCalledWith(undefined, file.id)
    source.open(undefined)
    expect(target.active).toBe(true)
    target.open(undefined)
    expect(target['port'].outline).toHaveBeenCalledWith(undefined, file.id)
    target.restoreBackgroundHistory(file)
    expect(restore).toHaveBeenCalledTimes(2)
  })

  it('preserves the sidebar when the source pane releases a moved tab first', async() => {
    const { viewport, file } = setup()
    file.id = 'source-first'
    viewport.open(file)
    await viewport['_opening']
    viewport['port'].isVisibleInOtherPane = id => id === file.id
    const outline = vi.mocked(viewport['port'].outline)
    outline.mockClear()
    viewport.open(undefined)
    expect(outline).not.toHaveBeenCalled()
  })

  it.each(['switch', 'dispose'])('does not restore closed tab caches on %s', async action => {
    const { viewport, file } = setup()
    file.id = 'closed-' + action
    viewport.open(file)
    await viewport['_opening']
    viewport['port'].isTabOpen = () => false
    viewport['_captureAnchor'] = () => ({ page: 0, offset: 5, inset: 0 })
    const reader = { close: vi.fn() }
    viewport['_outlineReader'] = reader as unknown as typeof viewport['_outlineReader']
    viewport['_outline'] = { fileId: file.id, items: [], scannedPages: 1, pageCount: 1 }
    if (action === 'switch') viewport.open(undefined)
    else viewport.dispose()
    expect(viewport['_tabPositions'].has(file.id)).toBe(false)
    expect(viewport['_tabOutlines'].has(file.id)).toBe(false)
    expect(reader.close).toHaveBeenCalledOnce()
  })

  it('ends opening even when a conflict suppresses the duplicate read warning', async() => {
    const { viewport, file, ipcInvoke, error } = setup()
    file.diskConflict = true
    const draft = JSON.stringify({ version: 'v1', pages: [[0, { start: 0, end: 2, text: 'draft' }]] })
    file.largeFileEdits = draft
    ipcInvoke.mockRejectedValueOnce(new Error('The file changed on disk. Reopen it before continuing.'))
    viewport.open(file)
    await viewport['_opening']
    expect(error).not.toHaveBeenCalled()
    expect(file.bufferedViewportStatus).toBe('failed')
    ipcInvoke.mockResolvedValueOnce(null)
    await viewport.retryViewport()
    expect(file.bufferedViewportStatus).toBe('failed')
    expect(file.largeFileEdits).toBe(draft)
  })

  it('reports malformed recovery data without waiting for a mount', () => {
    const { viewport, file, error } = setup()
    file.largeFileEdits = '{'
    viewport.open(file)
    expect(file.bufferedViewportStatus).toBe('failed')
    expect(error).toHaveBeenCalledOnce()
  })

  it('keeps a missing file retryable and remounts the restored original version', async() => {
    const { viewport, file, ipcInvoke, editor, error } = setup()
    file.diskMissing = true
    viewport.open(file)
    await viewport['_opening']
    expect(file.bufferedViewportStatus).toBe('failed')
    ipcInvoke.mockResolvedValueOnce({ missing: true })
    await viewport.retryViewport()
    expect(file.bufferedViewportStatus).toBe('failed')
    expect(file.diskMissing).toBe(true)
    ipcInvoke.mockResolvedValueOnce('v1')
    await viewport.retryViewport()
    await viewport['_opening']
    expect(ipcInvoke).toHaveBeenCalledWith('mt::large-file::refresh', file.id, 'v1')
    expect(file.diskMissing).toBe(false)
    expect(file.bufferedViewportStatus).toBeUndefined()
    expect(editor.getMarkdown()).toContain('P0-')
    expect(error).not.toHaveBeenCalled()
  })

  it('prewarms, opens and seeks a memory document even after its original was removed', async() => {
    const { viewport, file, editor, ipcInvoke } = setup()
    file.diskMissing = true
    file.bufferedMemory = true
    file.largeFileEdits = undefined
    file.largeFileVersion = undefined
    file.markdown = 'Unsaved text in memory'
    await viewport.prewarmTab(file)
    expect(viewport.isTabReady(file)).toBe(true)
    viewport.open(file)
    await viewport['_opening']
    expect(file.bufferedViewportStatus).toBeUndefined()
    expect(editor.getMarkdown()).toContain(file.markdown)
    viewport.seek(0.9, true)
    viewport.finishSeek()
    await vi.waitFor(() => expect(viewport['_seekRead']).toBeUndefined())
    expect(viewport.canFormatLocalSelection()).toBe(true)
    expect(file.diskMissing).toBe(true)
    expect(ipcInvoke).not.toHaveBeenCalled()
  })

  it('ignores a late failure after switching away and reopening the same tab', async() => {
    const { viewport, file, ipcInvoke, editor } = setup()
    let rejectRead: (error: Error) => void = () => {}
    ipcInvoke.mockReturnValueOnce(new Promise((_resolve, reject) => { rejectRead = reject }))
    viewport.open(file)
    const first = viewport['_opening']
    viewport.open({ ...createFile(), id: 'doc-2' })
    viewport.open(file)
    await viewport['_opening']
    rejectRead(new Error('stale'))
    await first
    expect(file.bufferedViewportStatus).toBeUndefined()
    expect(editor.getMarkdown()).toContain('P0-')
  })
})

describe('LargeFileViewport passive caret isolation during scrolling', () => {
  const cleanups: Array<() => void> = []
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.()
  })

  it.each([true, false])('waits for a pending save before reporting a disk conflict (version changed: %s)', async changed => {
    const pages = makePages(6)
    const harness = createHarness(pages)
    cleanups.push(harness.cleanup)
    const { viewport, ipcInvoke, error } = harness
    const file = createFile()
    viewport.open(file)
    await viewport['_opening']
    file.largeFileSaving = true
    viewport.onSavingChange(true)
    ipcInvoke.mockRejectedValueOnce(new Error('The file changed on disk. Reopen it before continuing.'))
    await expect(viewport.goTo(4)).resolves.toBe(false)
    expect(error).not.toHaveBeenCalled()
    if (changed) {
      file.largeFileVersion = 'v2'
      for (const page of pages) page.version = 'v2'
      viewport.open(file)
    }
    file.largeFileSaving = false
    viewport.onSavingChange(false)
    await viewport['_opening']
    expect(error).toHaveBeenCalledTimes(changed ? 0 : 1)
  })

  it('stops repeated seeks on a disk conflict and can load the next version', async() => {
    const pages = makePages(6)
    const harness = createHarness(pages)
    cleanups.push(harness.cleanup)
    const { viewport, ipcInvoke, error, seeking } = harness
    const file = createFile()
    viewport.open(file)
    await viewport['_opening']
    const original = harness.editor.getMarkdown()
    const read = ipcInvoke.getMockImplementation()
    if (!read) throw new Error('Missing IPC handler')
    ipcInvoke.mockClear()
    ipcInvoke.mockImplementation(async(...args) => {
      if (args[0] === 'mt::large-file::window') {
        throw new Error("Error invoking remote method 'mt::large-file::window': Error: The file changed on disk. Reopen it before continuing.")
      }
      return read(...args)
    })
    for (let i = 0; i < 5; i++) {
      viewport.seek(0.9, true)
      viewport.finishSeek()
      await vi.waitFor(() => expect(viewport['_seekRead']).toBeUndefined())
    }
    expect(ipcInvoke.mock.calls.filter(([name]) => name === 'mt::large-file::window')).toHaveLength(1)
    expect(error).toHaveBeenCalledOnce()
    expect(seeking).toHaveBeenLastCalledWith(file, false)
    expect(viewport.canFormatLocalSelection()).toBe(true)
    expect(harness.editor.getMarkdown()).toBe(original)

    ipcInvoke.mockImplementation(read)
    file.largeFileVersion = 'v2'
    for (const page of pages) page.version = 'v2'
    viewport.open(file, true)
    await viewport['_opening']
    await expect(viewport.goTo(4)).resolves.toBe(true)
    expect(harness.editor.getMarkdown()).toContain('P4-')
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

  it('keeps a 400-line compact code block whole so following sections render immediately', async() => {
    const code = Array.from({ length: 400 }, (_, i) => `DEMO_CONFIG_ITEM_${i + 1} = value_${i + 1}`).join('\n')
    const markdown = '# Title\n\nIntro paragraph.\n\n```text\n' + code + '\n```\n\n## After code section\n\nFollowing prose.\n'
    const pages: LargeFilePage[] = [{
      index: 0, count: 1, sizeBytes: markdown.length, startByte: 0, endByte: markdown.length, text: markdown, version: 'v1'
    }]
    const harness = createHarness(pages, {
      compactMode: true,
      compactCodeMaxLines: 12,
      contextForWindow: (first, last) => ({
        openingFence: first > 0 ? '```text' : null,
        endsInsideFence: last < pages.length - 1
      })
    })
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.viewport.open(file)
    await harness.viewport['_opening']

    expect(harness.viewport.viewportComplete).toBe(true)
    expect(harness.editor.getMarkdown()).toContain('After code section')
    expect(harness.editor.getMarkdown()).toContain('DEMO_CONFIG_ITEM_400 = value_400')
  })

  it.each([2, 10])('outer wheel crosses an oversized collapsed compact fence directly in both directions (preceding paragraphs: %i)', async beforeCount => {
    const before = '# Before\n\n' + Array.from({ length: beforeCount }, (_, i) => `Preceding paragraph ${i}.`).join('\n\n') + '\n\n'
    const code = Array.from({ length: 3000 }, (_, i) => `line_${i + 1} = ${i + 1}`).join('\n')
    const after = '\n\n## After code section\n\nTrailing paragraph.\n'
    const markdown = before + '```text\n' + code + '\n```' + after
    const pages: LargeFilePage[] = [{
      index: 0, count: 1, sizeBytes: markdown.length, startByte: 0, endByte: markdown.length, text: markdown, version: 'v1'
    }]
    const harness = createHarness(pages, {
      compactMode: true,
      compactCodeMaxLines: 12,
      contextForWindow: (first, last) => ({
        openingFence: first > 0 ? '```text' : null,
        endsInsideFence: last < pages.length - 1
      })
    })
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.viewport.open(file)
    await harness.viewport['_opening']

    expect(harness.editor.getMarkdown()).toContain('Before')
    expect(harness.editor.getMarkdown()).not.toContain('After code section')

    // Scroll outer container to its bottom limit and wheel down once past the collapsed fence.
    harness.container.scrollTop = Math.max(0, harness.container.scrollHeight - harness.container.clientHeight)
    harness.viewport.onScroll(1, 0)
    await vi.waitFor(() => expect(harness.editor.getMarkdown()).toContain('After code section'))
    expect(harness.expandCompact).not.toHaveBeenCalled()

    // Wheel up once from the top limit to return directly to the preceding content.
    harness.container.scrollTop = 0
    harness.viewport.onScroll(-1, 0)
    await vi.waitFor(() => expect(harness.editor.getMarkdown()).toContain(`Preceding paragraph ${beforeCount - 1}.`))
    expect(harness.expandCompact).not.toHaveBeenCalled()
  })

  it('crosses a multi-page collapsed compact fence and lands directly on its boundary', async() => {
    const header = '# Multi-page before\n\n'
    const line = 'DEMO_LONG_CONFIG_ENTRY_000000000 = value_for_multipage_test\n'
    const body = line.repeat(3600)
    const tail = '```\n\n## Multi-page after\n\nDone.\n'
    const full = header + '```text\n' + body + tail
    const pageSize = 64 * 1024
    const chunks: string[] = []
    for (let offset = 0; offset < full.length; offset += pageSize) {
      let end = Math.min(full.length, offset + pageSize)
      if (end < full.length) {
        const newline = full.indexOf('\n', end)
        if (newline >= 0) end = newline + 1
      }
      chunks.push(full.slice(offset, end))
      offset = end - pageSize
    }
    let byteCursor = 0
    const pages: LargeFilePage[] = chunks.map((text, index) => {
      const page: LargeFilePage = {
        index, count: chunks.length, sizeBytes: full.length, startByte: byteCursor, endByte: byteCursor + text.length, text, version: 'v1'
      }
      byteCursor += text.length
      return page
    })
    const harness = createHarness(pages, {
      compactMode: true,
      compactCodeMaxLines: 12,
      contextForWindow: (first, last) => ({
        openingFence: first > 0 ? '```text' : null,
        endsInsideFence: last < pages.length - 1
      })
    })
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.viewport.open(file)
    await harness.viewport['_opening']
    expect(harness.editor.getMarkdown()).toContain('Multi-page before')

    let forwardSteps = 0
    while (!harness.editor.getMarkdown().includes('Multi-page after') && forwardSteps < pages.length + 2) {
      harness.container.scrollTop = Math.max(0, harness.container.scrollHeight - harness.container.clientHeight)
      harness.viewport.onScroll(1, 0)
      await vi.waitFor(() => expect(harness.viewport['_loading']).toBe(false))
      forwardSteps++
    }
    expect(harness.editor.getMarkdown()).toContain('Multi-page after')
    expect(forwardSteps).toBe(1)

    let backwardSteps = 0
    while (!harness.editor.getMarkdown().includes('Multi-page before') && backwardSteps < pages.length + 2) {
      harness.container.scrollTop = 0
      harness.viewport.onScroll(-1, 0)
      await vi.waitFor(() => expect(harness.viewport['_loading']).toBe(false))
      backwardSteps++
    }
    expect(harness.editor.getMarkdown()).toContain('Multi-page before')
    expect(backwardSteps).toBe(1)
  })

  it('does not load an isolated middle slice when scrolling before atScrollLimit on a collapsed clipped fence', async() => {
    const before = '# Before\n\n' + Array.from({ length: 12 }, (_, i) => `Before para ${i + 1}.`).join('\n\n') + '\n\n'
    const code = Array.from({ length: 3000 }, (_, i) => `SELECT ${i + 1};`).join('\n')
    const after = '\n\n# After\n\n' + Array.from({ length: 12 }, (_, i) => `After para ${i + 1}.`).join('\n\n') + '\n'
    const markdown = before + '~~~sql\n' + code + '\n~~~' + after
    const pages: LargeFilePage[] = [{
      index: 0, count: 1, sizeBytes: markdown.length, startByte: 0, endByte: markdown.length, text: markdown, version: 'v1'
    }]
    const harness = createHarness(pages, { compactMode: true, compactCodeMaxLines: 12 })
    cleanups.push(harness.cleanup)
    const file = { ...createFile(), id: 'doc-collapsed-before-limit' }

    harness.viewport.open(file)
    await harness.viewport['_opening']

    // Jump to the After side so the collapsed SQL sits at the top of the slice above 12 paragraphs.
    harness.container.scrollTop = Math.max(0, harness.container.scrollHeight - harness.container.clientHeight)
    harness.viewport.onScroll(1, 0)
    await vi.waitFor(() => expect(harness.editor.getMarkdown()).toContain('# After'))

    // Scroll upward into the collapsed code block while still above scrollTop=0 (not yet atScrollLimit).
    harness.container.scrollTop = 80
    harness.viewport.onScroll(-1, 0)
    await new Promise<void>(resolve => setTimeout(resolve, 20))
    expect(harness.editor.getMarkdown()).toContain('# After')
    expect(harness.expandCompact).not.toHaveBeenCalled()
  })

  it('restores caret and focus on offscreen undo and same-length undo', async() => {
    const pages = makePages(4)
    pages[0] = {
      ...pages[0],
      text: pages[0].text.replace('P0-0 content', 'P0-0 <span style="font-size:12pt">增補</span> content')
    }
    const harness = createHarness(pages)
    cleanups.push(harness.cleanup)
    const file = createFile()

    harness.container.focus()
    harness.viewport.open(file)
    await vi.waitFor(() => expect(harness.container.querySelectorAll('p').length).toBeGreaterThan(0))

    // Simulate a same-length edit (12pt -> 14pt) on page 0.
    const edited = harness.editor.getMarkdown().replace('font-size:12pt', 'font-size:14pt')
    harness.viewport.edit(edited, [])
    expect(harness.viewport['_history'].get(file.id)?.undo.length).toBe(1)

    // Move to page 3 so the edited paragraph on page 0 is offscreen, and drop focus to body.
    await harness.viewport.goTo(3, 'top')
    harness.container.blur()
    harness.setCursorByOffset.mockClear()

    harness.viewport.undo(false)
    await vi.waitFor(() => expect(harness.viewport['_loading']).toBe(false))
    expect(harness.setCursorByOffset).toHaveBeenCalled()
    expect(harness.editor.getMarkdown()).toContain('font-size:12pt')
    expect(document.activeElement).toBe(harness.container)

    // Redo then undo while on the same page with the same document length and a different cursor.
    harness.viewport.undo(true)
    await vi.waitFor(() => expect(harness.viewport['_loading']).toBe(false))
    expect(harness.editor.getMarkdown()).toContain('font-size:14pt')
    harness.setCursor({ anchor: { line: 10, ch: 5 }, focus: { line: 10, ch: 5 } })
    harness.setCursorByOffset.mockClear()

    harness.viewport.undo(false)
    await vi.waitFor(() => expect(harness.viewport['_loading']).toBe(false))
    expect(harness.setCursorByOffset).toHaveBeenCalled()
    const restoredSelection = harness.setCursorByOffset.mock.calls.at(-1)?.[0]
    expect(restoredSelection?.anchor).not.toBe('end')
    expect(typeof restoredSelection?.anchor === 'object' ? restoredSelection.anchor.line : -1).toBe(0)
    expect(harness.editor.getMarkdown()).toContain('font-size:12pt')
  })
})
