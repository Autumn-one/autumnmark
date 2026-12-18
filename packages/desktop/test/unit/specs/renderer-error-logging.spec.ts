// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.hoisted(() => {
  Object.assign(globalThis, {
    path: { sep: '/', dirname: (value: string) => value }
  })
})

import { extractRendererError, reportRendererError } from '@/util/rendererError'
import { useEditorStore } from '@/store/editor'
import { createDocumentState } from '@/store/help'

describe('renderer error serialization and tab activation failure logging', () => {
  const send = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    send.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('electron', {
      ipcRenderer: { send, invoke: vi.fn(), on: vi.fn(() => () => {}), once: vi.fn(() => () => {}) },
      process: { platform: 'darwin', env: {} }
    })
    vi.stubGlobal('marktext', { env: { windowId: 42 } })
    vi.stubGlobal('path', { sep: '/', dirname: (value: string) => value })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('forwards only bounded whitelisted strings and tolerates throwing getters and non-cloneable fields', () => {
    const throwingObject = {
      name: 'CustomError',
      message: 'x'.repeat(1200),
      secret: 'do-not-leak',
      nonCloneable: () => 'fn',
      get stack() {
        throw new Error('getter blew up')
      }
    }

    const extracted = extractRendererError(throwingObject)
    expect(extracted.name).toBe('CustomError')
    expect(extracted.message.length).toBeLessThanOrEqual(1003)
    expect(extracted.message.endsWith('...')).toBe(true)
    expect(extracted.stack).toBeUndefined()
    expect(Object.keys(extracted)).toEqual(['name', 'message'])

    reportRendererError(throwingObject, 'unhandledrejection')
    expect(send).toHaveBeenCalledOnce()
    const [channel, payload, logOnly] = send.mock.calls[0]
    expect(channel).toBe('mt::handle-renderer-error')
    expect(logOnly).toBe(true)
    expect(payload.name).toBe('CustomError')
    expect(payload.message).toContain('[unhandledrejection window=42]')
    expect(JSON.stringify(payload)).not.toContain('do-not-leak')
    expect(() => structuredClone(payload)).not.toThrow()
  })

  it('logs active tab preparation failures to main.log while keeping activation fallback and ignoring normal cancellation', async() => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback)
      return frames.length
    })
    const flushFrames = () => {
      while (frames.length) {
        const next = frames.shift()
        next?.(0)
      }
    }

    const store = useEditorStore()
    const first = createDocumentState({ id: 'tab-1', filename: 'first.md', pathname: '/tmp/first.md' })
    const second = createDocumentState({ id: 'tab-2', filename: 'second.md', pathname: '/tmp/second.md' })
    const third = createDocumentState({ id: 'tab-3', filename: 'third.md', pathname: '/tmp/third.md' })
    store.tabs = [first, second, third]
    store.currentFile = first

    const errorCalls = () => send.mock.calls.filter(([channel]) => channel === 'mt::handle-renderer-error')

    // Normal two-frame async preparation succeeds without reporting errors.
    store.SELECT_TAB_AFTER_PAINT(second.id, () => Promise.resolve())
    flushFrames()
    await Promise.resolve()
    expect(store.currentFile?.id).toBe(second.id)
    expect(errorCalls()).toEqual([])

    // Failing preparation while still pending logs the failure and falls back to activating the tab.
    store.SELECT_TAB_AFTER_PAINT(third.id, () => Promise.reject(new Error('viewport prepare boom')))
    flushFrames()
    await Promise.resolve()
    await Promise.resolve()
    expect(store.currentFile?.id).toBe(third.id)
    expect(errorCalls()).toHaveLength(1)
    expect(errorCalls()[0]).toEqual([
      'mt::handle-renderer-error',
      expect.objectContaining({
        name: 'Error',
        message: expect.stringContaining('[tab-prepare window=42] viewport prepare boom')
      }),
      true
    ])

    // Rapid switch away cancels the first preparation; late rejection must not log.
    send.mockClear()
    let rejectCanceled!: (error: Error) => void
    store.SELECT_TAB_AFTER_PAINT(first.id, () => new Promise<void>((_resolve, reject) => {
      rejectCanceled = reject
    }))
    flushFrames()
    store.SELECT_TAB_AFTER_PAINT(second.id, () => Promise.resolve())
    rejectCanceled(new Error('canceled by rapid switch'))
    flushFrames()
    await Promise.resolve()
    await Promise.resolve()
    expect(store.currentFile?.id).toBe(second.id)
    expect(errorCalls()).toEqual([])

    // Closing the target tab before rejection settles must not log either.
    let rejectClosed!: (error: Error) => void
    store.SELECT_TAB_AFTER_PAINT(first.id, () => new Promise<void>((_resolve, reject) => {
      rejectClosed = reject
    }))
    flushFrames()
    store.tabs = [second, third]
    rejectClosed(new Error('tab closed during prepare'))
    await Promise.resolve()
    await Promise.resolve()
    expect(errorCalls()).toEqual([])
  })
})
