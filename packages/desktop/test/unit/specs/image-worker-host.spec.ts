// @vitest-environment node
import { EventEmitter } from 'node:events'
import type { Worker } from 'node:worker_threads'
import { afterEach, expect, it, vi } from 'vitest'
import { ImageWorkerHost } from '../../../src/main/filesystem/imageWorkerHost'

function createHost() {
  const create = vi.fn(() => Object.assign(new EventEmitter(), {
    ref: vi.fn(), unref: vi.fn(), terminate: vi.fn()
  }) as unknown as Worker)
  return new ImageWorkerHost(async() => ({ default: create }))
}

afterEach(() => { vi.useRealTimers() })

it('keeps overlapping streams alive and retires only after a full idle period', async() => {
  vi.useFakeTimers()
  const host = createHost()
  const [a, b] = await Promise.all([host.acquire(), host.acquire()])
  expect(b).toBe(a)
  host.release(a)
  vi.advanceTimersByTime(70_000)
  expect(a.terminate).not.toHaveBeenCalled()
  host.release(b)
  vi.advanceTimersByTime(59_000)
  const next = await host.acquire()
  expect(next).toBe(b)
  vi.advanceTimersByTime(60_000)
  expect(next.terminate).not.toHaveBeenCalled()
  host.release(next)
  vi.advanceTimersByTime(60_000)
  expect(next.terminate).toHaveBeenCalledOnce()
  const fresh = await host.acquire()
  expect(fresh).not.toBe(a)
  next.emit('exit', 1)
  expect(await host.acquire()).toBe(fresh)
})

it('isolates late cleanup from a failed stream after creating a replacement', async() => {
  vi.useFakeTimers()
  const host = createHost()
  const failed = await host.acquire()
  failed.emit('error', new Error('decoder stopped'))
  const fresh = await host.acquire()
  host.release(failed)
  vi.advanceTimersByTime(70_000)
  expect(fresh.terminate).not.toHaveBeenCalled()
  host.release(fresh)
  vi.advanceTimersByTime(60_000)
  expect(fresh.terminate).toHaveBeenCalledOnce()
})
