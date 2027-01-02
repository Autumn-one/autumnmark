import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getMarkdownToStateOptions } from '@muyajs/core/state/markdownToState'
import type { IFileState } from '@shared/types/files'
import { captureSourceHistory, pruneSourceHistory, restoreSourceHistory } from '@/services/documentMode'
import type { MarkdownParseReply } from '@/services/markdownParser.worker'
import { keepMarkdownParserWarmWhile, MarkdownParserWorker } from '@/services/markdownParserWorker'
import { claimTabHover, enterTabHover, leaveTabHover, onTabHover, type TabHover } from '@/services/tabHover'
import { cancelTabPress, startTabPress } from '@/services/tabPress'
import {
  cancelTabHover,
  LARGE_TAB_MARKDOWN_CHARS,
  notifyTabHover,
  setTabDragging,
  TabPrewarmScheduler
} from '@/services/tabPrewarm'

function makeTab(id: string, markdown: string, pathname = `/notes/${id}.md`): IFileState {
  return {
    id,
    filename: `${id}.md`,
    pathname,
    markdown,
    readOnly: false
  } as IFileState
}

it('reuses captured source text and restores history only for a matching document version', () => {
  const history = { undo: ['previous edit'] }
  const view = {
    getValue: vi.fn(() => 'draft'),
    getHistory: () => history,
    setValue: vi.fn(),
    setHistory: vi.fn()
  }
  try {
    captureSourceHistory('source', view, 'draft\n', 'draft')
    expect(view.getValue).not.toHaveBeenCalled()
    view.getValue.mockReturnValue('changed on disk')
    restoreSourceHistory('source', view)
    expect(view.setValue).not.toHaveBeenCalled()
    expect(view.setHistory).not.toHaveBeenCalled()

    view.getValue.mockReturnValue('draft\n')
    restoreSourceHistory('source', view)
    expect(view.setValue).toHaveBeenCalledWith('draft')
    expect(view.setHistory).toHaveBeenCalledWith(history)
    view.getValue.mockReturnValue('same')
    captureSourceHistory('source', view, 'same')
    restoreSourceHistory('source', view)
    expect(view.setValue).toHaveBeenCalledOnce()
    expect(view.setHistory).toHaveBeenCalledTimes(2)
    expect(view.getValue).toHaveBeenCalledTimes(4)
  } finally {
    pruneSourceHistory(new Set())
  }
})

describe('TabPrewarmScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setTabDragging(false)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16) as unknown as number)
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  })

  afterEach(() => {
    setTabDragging(false)
    cancelTabHover()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('leaves a keyboard activation free to claim the idle worker but interrupts reads on typing', async() => {
    const interrupt = vi.fn()
    const scheduler = new TabPrewarmScheduler({
      getMuya: () => null,
      getTabs: () => [],
      getActiveTabId: () => null,
      isSuspended: () => false,
      isSourceMode: () => false,
      isPoolEnabled: () => true,
      contextFor: file => ({ id: file.id }),
      interruptBufferedNeighbor: interrupt
    })
    const starts: TabHover[] = []
    const stop = onTabHover((_id, hover) => { starts.push(hover) })
    try {
      notifyTabHover('target', 'pane')
      await vi.advanceTimersByTimeAsync(80)
      document.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: 'Control' }))
      document.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: 'Tab' }))
      for (const [code, key] of [['BracketLeft', '{'], ['BracketRight', '}']]) {
        document.dispatchEvent(new KeyboardEvent('keydown', { metaKey: true, shiftKey: true, code, key }))
      }
      expect(interrupt).not.toHaveBeenCalled()
      claimTabHover('pane', 'target')
      expect(starts[0].claimed).toBe(true)
      expect(starts[0].signal.aborted).toBe(false)
      document.dispatchEvent(new Event('beforeinput'))
      expect(interrupt).toHaveBeenCalledOnce()
    } finally {
      stop()
      scheduler.dispose()
    }
  })

  it('limits a sweep across panes to one target and backs off after a missed prediction', async() => {
    const starts: TabHover[] = []
    const stable = vi.fn()
    const stop = onTabHover((_id, hover) => {
      starts.push(hover)
      hover.whenStable(stable)
    })
    try {
      for (const id of ['one', 'two', 'three']) {
        notifyTabHover(id, 'left')
        await vi.advanceTimersByTimeAsync(15)
        leaveTabHover(id)
      }
      expect(starts).toHaveLength(0)
      notifyTabHover('four', 'left')
      await vi.advanceTimersByTimeAsync(35)
      expect(starts).toHaveLength(1)
      notifyTabHover('five', 'right')
      expect(starts[0].signal.aborted).toBe(true)
      await vi.advanceTimersByTimeAsync(80)
      expect(stable).not.toHaveBeenCalled()
      expect(starts).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(80)
      expect(starts[1].paneId).toBe('right')
      expect(stable).toHaveBeenCalledOnce()
      document.dispatchEvent(new Event('wheel'))
      expect(starts[1].signal.aborted).toBe(true)
    } finally {
      stop()
    }
  })

  it('keeps only a completed hover for a short return and hands cancellation to the matching press', async() => {
    const starts: TabHover[] = []
    const stop = onTabHover((_id, hover) => {
      starts.push(hover)
      hover.ready = true
    })
    try {
      const press = new AbortController()
      notifyTabHover('target', 'pane')
      await vi.advanceTimersByTimeAsync(160)
      leaveTabHover('target')
      await vi.advanceTimersByTimeAsync(200)
      notifyTabHover('target', 'pane')
      await vi.advanceTimersByTimeAsync(100)
      expect(starts).toHaveLength(1)
      claimTabHover('pane', 'target', press.signal)
      leaveTabHover('target')
      document.dispatchEvent(new Event('beforeinput'))
      expect(starts[0].claimed).toBe(true)
      expect(starts[0].signal.aborted).toBe(false)
      press.abort()
      expect(starts[0].signal.aborted).toBe(true)
      notifyTabHover('other', 'pane')
      await vi.advanceTimersByTimeAsync(80)
      leaveTabHover('other')
      await vi.advanceTimersByTimeAsync(251)
      expect(starts[1].signal.aborted).toBe(true)
    } finally {
      stop()
    }
  })

  it('stops resources on leave but re-arms the pending render when the pointer returns to a parsed tab', async() => {
    const render = vi.fn()
    const starts: TabHover[] = []
    const stop = onTabHover((_id, hover) => {
      starts.push(hover)
      hover.ready = true
      hover.whenStable(render)
    })
    try {
      notifyTabHover('target', 'pane')
      await vi.advanceTimersByTimeAsync(50)
      const previous = starts[0].resourceSignal
      leaveTabHover('target')
      expect(previous.aborted).toBe(true)
      expect(starts[0].signal.aborted).toBe(false)
      await vi.advanceTimersByTimeAsync(50)
      expect(render).not.toHaveBeenCalled()
      notifyTabHover('target', 'pane')
      await vi.advanceTimersByTimeAsync(75)
      expect(render).toHaveBeenCalledOnce()
      expect(starts).toHaveLength(1)
      expect(starts[0].resourceSignal.aborted).toBe(false)
    } finally {
      stop()
    }
  })

  it.each([true, false])('promotes a short hover during a press even when the read is pending (ready: %s)', async ready => {
    const starts: TabHover[] = []
    const render = vi.fn()
    const stop = onTabHover((_id, hover) => {
      starts.push(hover)
      if (ready) hover.whenStable(render)
    })
    try {
      notifyTabHover('target', 'pane')
      await vi.advanceTimersByTimeAsync(45)
      expect(render).not.toHaveBeenCalled()
      const event = { button: 0, pointerType: 'mouse', isPrimary: true, pointerId: 1 } as PointerEvent
      startTabPress(event, 'pane', 'target', signal => claimTabHover('pane', 'target', signal))
      expect(starts[0].pressing).toBe(true)
      if (!ready) starts[0].whenStable(render)
      expect(render).toHaveBeenCalledOnce()
      cancelTabPress()
      expect(starts[0].signal.aborted).toBe(true)
      expect(starts[0].resourceSignal.aborted).toBe(true)
      await vi.advanceTimersByTimeAsync(100)
      expect(render).toHaveBeenCalledOnce()
    } finally {
      cancelTabPress()
      stop()
    }
  })

  it('rejects touch, pressed buttons and selected tabs, and stops work on focus loss', async() => {
    const start = vi.fn()
    const stop = onTabHover(start)
    try {
      for (const [pointerType, buttons, selected] of [['touch', 0, false], ['mouse', 1, false], ['mouse', 0, true]] as const) {
        enterTabHover({ pointerType, buttons } as PointerEvent, 'tab', 'pane', selected)
        await vi.advanceTimersByTimeAsync(160)
      }
      const target = document.createElement('button')
      target.addEventListener('pointerenter', event => enterTabHover(event, 'tab', 'pane', false))
      target.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      await vi.advanceTimersByTimeAsync(160)
      expect(start).not.toHaveBeenCalled()
      notifyTabHover('tab', 'pane')
      await vi.advanceTimersByTimeAsync(160)
      window.dispatchEvent(new Event('blur'))
      expect(start.mock.calls[0][1].signal.aborted).toBe(true)
    } finally {
      stop()
    }
  })

  it('prewarms adjacent tabs (active +/- 1) after double-rAF + quiet window and skips drawing tabs', async() => {
    const retained = new Set<string>(['t2'])
    const prewarmed: string[] = []
    const fakeMuya = {
      hasRetainedDocument: (id: string) => retained.has(id),
      prewarmDocument: (opts: { id: string }) => {
        retained.add(opts.id)
        prewarmed.push(opts.id)
        return true
      }
    }

    const tabs = [
      makeTab('t1', '# One'),
      makeTab('t2', '# Two'),
      makeTab('t3', '# Three', '/notes/diagram.excalidraw'),
      makeTab('t4', '# Four')
    ]

    const scheduler = new TabPrewarmScheduler({
      getMuya: () => fakeMuya as never,
      getTabs: () => tabs,
      getActiveTabId: () => 't2',
      isSuspended: () => false,
      isSourceMode: () => false,
      isPoolEnabled: () => true,
      contextFor: (tab) => ({ id: tab.id, pathname: tab.pathname }),
      onEvict: vi.fn()
    })

    scheduler.scheduleAfterPaint()
    await vi.advanceTimersByTimeAsync(1500)

    // t3 is a drawing tab so it is skipped; t4 is outside +/-1; t1 is prewarmed.
    expect(prewarmed).toEqual(['t1'])
    scheduler.dispose()
  })

  function startupFixture(slices = 1, rightMarkdown = '# Right') {
    const callbacks = new Map<number, IdleRequestCallback>()
    const options: Array<IdleRequestOptions | undefined> = []
    let nextHandle = 0
    vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback, requestOptions?: IdleRequestOptions) => {
      const id = ++nextHandle
      callbacks.set(id, callback)
      options.push(requestOptions)
      return id
    })
    vi.stubGlobal('cancelIdleCallback', (id: number) => { callbacks.delete(id) })
    const retained = new Set(['active'])
    const prewarmDocument = vi.fn(({ id }: { id: string }) => {
      retained.add(id)
      return true
    })
    const cancel = vi.fn()
    const createIdleDocumentPrewarm = vi.fn((options: { id: string }) => {
      let remaining = slices
      return {
        advance: () => {
          remaining--
          if (remaining > 0) return false
          return prewarmDocument(options)
        },
        cancel
      }
    })
    const tabs = [makeTab('left', '# Left'), makeTab('active', '# Active'), makeTab('right', rightMarkdown)]
    const scheduler = new TabPrewarmScheduler({
      getMuya: () => ({
        options: {}, hasRetainedDocument: (id: string) => retained.has(id), requiresDocumentParsing: () => true,
        prewarmDocument, createIdleDocumentPrewarm
      }) as never,
      getTabs: () => tabs,
      getActiveTabId: () => 'active',
      isSuspended: () => false,
      isSourceMode: () => false,
      isPoolEnabled: () => true,
      contextFor: (tab) => ({ id: tab.id, pathname: tab.pathname }),
      onEvict: vi.fn()
    })
    const runIdle = (timeRemaining: number) => {
      const first = callbacks.entries().next().value
      if (!first) throw new Error('Expected a requested idle callback')
      const [id, callback] = first
      callbacks.delete(id)
      callback({ didTimeout: false, timeRemaining: () => timeRemaining })
    }
    return { tabs, callbacks, options, prewarmDocument, createIdleDocumentPrewarm, runIdle, scheduler, cancel }
  }

  it('does not spin up a parser during startup when the pane has no eligible neighbors', async() => {
    const worker = vi.fn()
    vi.stubGlobal('Worker', worker)
    const fixture = startupFixture()
    fixture.tabs.length = 0
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(32)
      expect(fixture.callbacks.size).toBe(1)
      fixture.runIdle(40)
      await vi.advanceTimersByTimeAsync(300)
      fixture.runIdle(40)
      expect(worker).not.toHaveBeenCalled()
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('yields to the other neighbor on refusal and retries only after another interaction', async() => {
    const fixture = startupFixture()
    fixture.prewarmDocument.mockReturnValueOnce(false)
    try {
      fixture.scheduler.scheduleAfterQuiet()
      await vi.advanceTimersByTimeAsync(300)
      for (let i = 0; i < 3; i++) {
        fixture.runIdle(45)
        await Promise.resolve()
      }
      expect(fixture.prewarmDocument.mock.calls.map(([tab]) => tab.id)).toEqual(['right', 'left'])
      expect(fixture.callbacks.size).toBe(0)
      document.dispatchEvent(new Event('keydown'))
      await vi.advanceTimersByTimeAsync(300)
      fixture.runIdle(45)
      await Promise.resolve()
      expect(fixture.prewarmDocument.mock.calls.map(([tab]) => tab.id)).toEqual(['right', 'left', 'right'])
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('uses the first suitable startup idle period for one adjacent tab', async() => {
    const fixture = startupFixture()
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(31)
      expect(fixture.callbacks.size).toBe(0)
      await vi.advanceTimersByTimeAsync(1)
      expect(fixture.options).toEqual([undefined])
      fixture.runIdle(45)
      expect(fixture.prewarmDocument.mock.calls.map(([tab]) => tab.id)).toEqual(['right'])
      expect(fixture.callbacks.size).toBe(0)
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('leaves startup idle time available for input when the build will not fit', async() => {
    const fixture = startupFixture()
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(32)
      fixture.runIdle(1)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(300)
      expect(fixture.options.at(-1)).toEqual({ timeout: 1000 })
      fixture.runIdle(45)
      await Promise.resolve()
      expect(fixture.prewarmDocument).toHaveBeenCalledOnce()
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('cancels the startup idle pass as soon as the user interacts', async() => {
    const fixture = startupFixture()
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(32)
      expect(fixture.callbacks.size).toBe(1)
      document.dispatchEvent(new Event('pointerdown'))
      expect(fixture.callbacks.size).toBe(0)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('drops a partially built startup page when input arrives between slices', async() => {
    const fixture = startupFixture(2)
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(32)
      fixture.runIdle(7)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()
      document.dispatchEvent(new Event('pointerdown'))
      expect(fixture.cancel).toHaveBeenCalledOnce()
      await vi.advanceTimersByTimeAsync(32)
      expect(fixture.callbacks.size).toBe(0)
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('holds a partial page for the exact tab receiving the pointer press', async() => {
    const fixture = startupFixture(2)
    const tabs = document.createElement('div')
    tabs.className = 'editor-tabs'
    const target = document.createElement('li')
    target.dataset.id = 'right'
    tabs.append(target)
    document.body.append(tabs)
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(32)
      fixture.runIdle(7)
      target.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await vi.advanceTimersByTimeAsync(32)
      expect(fixture.cancel).not.toHaveBeenCalled()
      expect(fixture.callbacks.size).toBe(0)
    } finally {
      tabs.remove()
      fixture.scheduler.dispose()
    }
  })

  it('continues a partially warmed tab on the next frame without waiting for idle or hover', async() => {
    const fixture = startupFixture(2)
    const controller = new AbortController()
    try {
      fixture.scheduler.prioritizeHover('right')
      fixture.runIdle(7)
      fixture.scheduler.prioritizePress('right', controller.signal)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(16)
      expect(fixture.callbacks.size).toBe(0)
      expect(fixture.cancel).not.toHaveBeenCalled()
      expect(fixture.createIdleDocumentPrewarm).toHaveBeenCalledOnce()
      expect(fixture.prewarmDocument).toHaveBeenCalledWith(expect.objectContaining({ id: 'right' }))
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('drops an unfinished pressed page on cancellation and ignores stale aborts', async() => {
    const fixture = startupFixture(3)
    const first = new AbortController()
    const second = new AbortController()
    try {
      fixture.scheduler.prioritizePress('right', first.signal)
      await vi.advanceTimersByTimeAsync(16)
      fixture.scheduler.prioritizePress('left', second.signal)
      expect(fixture.cancel).toHaveBeenCalledOnce()
      first.abort()
      await vi.advanceTimersByTimeAsync(16)
      expect(fixture.createIdleDocumentPrewarm).toHaveBeenCalledTimes(2)
      second.abort()
      await vi.advanceTimersByTimeAsync(64)
      expect(fixture.cancel).toHaveBeenCalledTimes(2)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('builds a large adjacent tab across idle slices after the quiet period', async() => {
    const fixture = startupFixture(2, 'x'.repeat(LARGE_TAB_MARKDOWN_CHARS))
    try {
      fixture.scheduler.scheduleAfterPaint({ startup: true })
      await vi.advanceTimersByTimeAsync(32)
      fixture.runIdle(45)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(300)
      fixture.runIdle(45)
      await Promise.resolve()
      fixture.runIdle(45)
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(16)
      fixture.runIdle(45)
      expect(fixture.prewarmDocument.mock.calls.map(([tab]) => tab.id)).toEqual(['right'])
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('skips speculative main-thread parsing when a large tab has no worker', async() => {
    vi.stubGlobal('Worker', undefined)
    const fixture = startupFixture(2, 'x'.repeat(LARGE_TAB_MARKDOWN_CHARS))
    try {
      notifyTabHover('right')
      await vi.advanceTimersByTimeAsync(200)
      expect(fixture.callbacks.size).toBe(0)
      expect(fixture.createIdleDocumentPrewarm).not.toHaveBeenCalled()
    } finally {
      fixture.scheduler.dispose()
    }
  })

  it('parses a hovered large tab before the first idle DOM slice and keeps its work through the click', async() => {
    const start = vi.spyOn(MarkdownParserWorker.prototype, 'start').mockReturnValue(true)
    const parse = vi.spyOn(MarkdownParserWorker.prototype, 'parse').mockImplementation(async(markdown, options) =>
      ({ markdown, options, state: [] }))
    const fixture = startupFixture(2, 'x'.repeat(LARGE_TAB_MARKDOWN_CHARS))
    const strip = document.createElement('div')
    strip.className = 'editor-tabs'
    const tab = document.createElement('li')
    tab.dataset.id = 'right'
    strip.append(tab)
    document.body.append(strip)
    try {
      fixture.scheduler.scheduleAfterPaint()
      await vi.advanceTimersByTimeAsync(332)
      expect(fixture.options).toEqual([{ timeout: 1000 }])
      notifyTabHover('right')
      await vi.advanceTimersByTimeAsync(30)
      expect(parse).toHaveBeenCalledOnce()
      await vi.advanceTimersByTimeAsync(44)
      expect(fixture.options).toEqual([{ timeout: 1000 }])
      await vi.advanceTimersByTimeAsync(1)
      expect(fixture.options).toEqual([{ timeout: 1000 }, undefined])
      expect(fixture.callbacks.size).toBe(1)

      fixture.runIdle(45)
      expect(fixture.createIdleDocumentPrewarm).toHaveBeenCalledWith(expect.objectContaining({ id: 'right' }))
      expect(fixture.prewarmDocument).not.toHaveBeenCalled()

      tab.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await vi.advanceTimersByTimeAsync(16)
      expect(fixture.cancel).not.toHaveBeenCalled()
      expect(fixture.callbacks.size).toBe(0)
    } finally {
      strip.remove()
      start.mockRestore()
      parse.mockRestore()
      fixture.scheduler.dispose()
    }
  })

  it('prioritizes a hovered tab after 30ms debounce and suppresses prewarm while dragging', async() => {
    const retained = new Set<string>(['t1'])
    const prewarmed: string[] = []
    const fakeMuya = {
      hasRetainedDocument: (id: string) => retained.has(id),
      createIdleDocumentPrewarm: (opts: { id: string }) => ({
        advance: () => {
          retained.add(opts.id)
          prewarmed.push(opts.id)
          return true
        },
        cancel: () => {}
      })
    }

    const tabs = [
      makeTab('t1', '# One'),
      makeTab('t2', '# Two'),
      makeTab('t3', '# Three'),
      makeTab('t4', '# Four')
    ]

    const scheduler = new TabPrewarmScheduler({
      getMuya: () => fakeMuya as never,
      getTabs: () => tabs,
      getActiveTabId: () => 't1',
      isSuspended: () => false,
      isSourceMode: () => false,
      isPoolEnabled: () => true,
      contextFor: (tab) => ({ id: tab.id, pathname: tab.pathname }),
      onEvict: vi.fn()
    })

    setTabDragging(true)
    notifyTabHover('t4')
    await vi.advanceTimersByTimeAsync(200)
    expect(prewarmed).toEqual([])

    setTabDragging(false)
    notifyTabHover('t4')
    await vi.advanceTimersByTimeAsync(29)
    expect(prewarmed).toEqual([])
    cancelTabHover()
    await vi.advanceTimersByTimeAsync(16)
    expect(prewarmed).toEqual([])

    notifyTabHover('t4')
    await vi.advanceTimersByTimeAsync(100)
    expect(prewarmed[0]).toBe('t4')
    scheduler.dispose()
  })

  it('aborts pending idle work when user interaction occurs', async() => {
    const retained = new Set<string>(['t1'])
    const prewarmed: string[] = []
    const fakeMuya = {
      hasRetainedDocument: (id: string) => retained.has(id),
      prewarmDocument: (opts: { id: string }) => {
        retained.add(opts.id)
        prewarmed.push(opts.id)
        return true
      }
    }
    const tabs = [makeTab('t1', '# One'), makeTab('t2', '# Two')]

    const scheduler = new TabPrewarmScheduler({
      getMuya: () => fakeMuya as never,
      getTabs: () => tabs,
      getActiveTabId: () => 't1',
      isSuspended: () => false,
      isSourceMode: () => false,
      isPoolEnabled: () => true,
      contextFor: (tab) => ({ id: tab.id, pathname: tab.pathname }),
      onEvict: vi.fn()
    })

    scheduler.scheduleAfterPaint()
    await vi.advanceTimersByTimeAsync(200)
    document.dispatchEvent(new Event('keydown'))
    await vi.advanceTimersByTimeAsync(150)
    expect(prewarmed).toEqual([])

    await vi.advanceTimersByTimeAsync(400)
    expect(prewarmed).toEqual(['t2'])
    scheduler.dispose()
  })

  it('keeps a single warm parser during a reading pause and releases it when no large tabs remain', async() => {
    const worker = { terminate: vi.fn() }
    const construct = vi.fn(function() { return worker })
    vi.stubGlobal('Worker', construct)
    let reading = true
    const release = keepMarkdownParserWarmWhile(() => reading)
    const parser = new MarkdownParserWorker()
    try {
      expect(parser.start()).toBe(true)
      vi.advanceTimersByTime(120_000)
      expect(worker.terminate).not.toHaveBeenCalled()
      expect(parser.start()).toBe(true)
      expect(construct).toHaveBeenCalledOnce()
      reading = false
      vi.advanceTimersByTime(60_000)
      expect(worker.terminate).toHaveBeenCalledOnce()
    } finally {
      release()
      parser.dispose()
    }
  })

  it('borrows idle parsers without queuing foreground work behind a busy peer', async() => {
    class Parser {
      onmessage!: (event: MessageEvent<MarkdownParseReply>) => void
      postMessage = vi.fn()
      terminate = vi.fn()
      constructor() { workers.push(this) }
      finish() {
        const [request] = this.postMessage.mock.lastCall ?? []
        const id = request.id
        this.onmessage(new MessageEvent('message', { data: { id, state: [] } }))
      }
    }
    const workers: Parser[] = []
    vi.stubGlobal('Worker', Parser)
    const parsers = Array.from({ length: 4 }, () => new MarkdownParserWorker())
    const [hover, active, preview, source] = parsers
    const options = getMarkdownToStateOptions({})
    try {
      const first = hover.parse('A', options)
      const second = active.parse('B', options)
      expect(workers).toHaveLength(2)
      workers[0].finish()
      await first
      const third = preview.parse('C', options)
      expect(workers).toHaveLength(2)
      expect(workers[0].postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ markdown: 'C' }))
      expect(hover.parse('A', options)).toBe(first)
      const fourth = source.parse('D', options)
      expect(workers).toHaveLength(3)
      vi.advanceTimersByTime(61_000)
      for (const worker of workers) {
        expect(worker.terminate).not.toHaveBeenCalled()
        worker.finish()
      }
      await Promise.all([second, third, fourth])
      expect(workers[0].terminate).toHaveBeenCalledOnce()
      vi.advanceTimersByTime(60_000)
      for (const worker of workers) expect(worker.terminate).toHaveBeenCalledOnce()
      const retry = hover.parse('A', options)
      expect(retry).not.toBe(first)
      expect(workers).toHaveLength(4)
      workers[3].finish()
      await expect(retry).resolves.toMatchObject({ markdown: 'A' })
    } finally {
      for (const parser of parsers) parser.dispose()
    }
  })

  it('terminates the missed parse and immediately sends the next tab to a fresh worker', async() => {
    const worker = () => ({ terminate: vi.fn(), postMessage: vi.fn() })
    const old = worker()
    const next = worker()
    vi.stubGlobal('Worker', vi.fn(function() { return next }).mockImplementationOnce(function() { return old }))
    const parser = new MarkdownParserWorker()
    try {
      const options = getMarkdownToStateOptions({})
      const missed = parser.parse('first', options)
      parser.cancelPending()
      const selected = parser.parse('second', options)
      expect(old.terminate).toHaveBeenCalledOnce()
      expect(next.postMessage).toHaveBeenCalledWith(expect.objectContaining({ markdown: 'second' }))
      await expect(missed).resolves.toBeNull()
      parser.cancelPending()
      await expect(selected).resolves.toBeNull()
    } finally {
      parser.dispose()
    }
  })

  it('shares one parse between hover and click and replaces stale queued work', async() => {
    const worker = {
      onmessage: null as ((event: MessageEvent<MarkdownParseReply>) => void) | null,
      postMessage: vi.fn(),
      terminate: vi.fn()
    }
    const construct = vi.fn(function() { return worker })
    vi.stubGlobal('Worker', construct)
    const parser = new MarkdownParserWorker()
    const options = getMarkdownToStateOptions({})
    try {
      const hovered = parser.parse('Large tab', options)
      expect(parser.parse('Large tab', options)).toBe(hovered)
      const superseded = parser.parse('Earlier hover', options)
      const selected = parser.parse('Latest tab', options)
      await expect(superseded).resolves.toBeNull()
      expect(worker.postMessage).toHaveBeenCalledTimes(1)

      const firstId = worker.postMessage.mock.calls[0][0].id
      worker.onmessage?.(new MessageEvent('message', { data: { id: firstId, state: [] } }))
      await expect(hovered).resolves.toMatchObject({ markdown: 'Large tab', state: [] })
      expect(worker.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ markdown: 'Latest tab' }))
      const lastId = worker.postMessage.mock.calls[1][0].id
      worker.onmessage?.(new MessageEvent('message', { data: { id: lastId, state: null } }))
      await expect(selected).resolves.toBeNull()
      expect(construct).toHaveBeenCalledOnce()
    } finally {
      parser.dispose()
    }
    expect(worker.terminate).toHaveBeenCalledOnce()
  })
})
