import { afterEach, expect, it, vi } from 'vitest'
import type { FeaturedPack } from '@shared/featuredPack'

const pack = (revision: number): FeaturedPack => ({ revision, css: '', media: {} })

async function hostCache() {
  vi.resetModules()
  const invoke = vi.fn(async(_channel: string, _id: string) => pack(1))
  const on = vi.fn((_channel: string, _notify: (event: unknown, id: string, revision: number, updated: boolean) => void) => vi.fn())
  const host = Object.assign(new EventTarget(), { electron: { ipcRenderer: { on, invoke } } })
  vi.stubGlobal('window', Object.assign(host, { parent: host }))
  const cache = await import('@/util/featuredPacks')
  return { host, invoke, on, cache }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('uses the parent bridge without publishing a cache when the preview loads first', async() => {
  const off = vi.fn()
  const on = vi.fn((_channel: string, _notify: (event: unknown, id: string, revision: number, updated: boolean) => void) => off)
  const invoke = vi.fn().mockResolvedValueOnce(pack(1)).mockResolvedValueOnce(pack(2))
  const parent = { electron: { ipcRenderer: { on, invoke } } }
  const frame = Object.assign(new EventTarget(), { parent })
  vi.stubGlobal('window', frame)
  const preview = await import('@/util/featuredPacks')
  const paint = vi.fn()
  preview.onFeaturedUpdate(paint)
  await expect(preview.featuredPack('a')).resolves.toEqual(pack(1))
  expect(preview.cachedPack('a')?.revision).toBe(1)
  expect(Object.getOwnPropertySymbols(parent)).toHaveLength(0)
  expect(on).toHaveBeenCalledOnce()
  on.mock.calls[0][1](null, 'a', 2, true)
  expect(paint).toHaveBeenCalledWith('a')
  expect(preview.cachedPack('a')).toBeUndefined()
  await expect(preview.featuredPack('a')).resolves.toEqual(pack(2))
  frame.dispatchEvent(new Event('pagehide'))
  expect(off).toHaveBeenCalledOnce()
})

it('reports an unavailable renderer when a parent bridge is inaccessible', async() => {
  const parent = new Proxy({}, {
    get() { throw new DOMException('Cross-origin access denied', 'SecurityError') }
  })
  vi.stubGlobal('window', Object.assign(new EventTarget(), { parent }))
  const preview = await import('@/util/featuredPacks')
  await expect(preview.featuredPack('a')).rejects.toThrow('Theme renderer unavailable')
})

it('shares in-flight packs and one update subscription, dropping listeners on preview teardown', async() => {
  const { host, invoke, on, cache } = await hostCache()
  const redraw = vi.fn()
  cache.onFeaturedUpdate(redraw)
  const frame = Object.assign(new EventTarget(), { parent: host })
  vi.stubGlobal('window', frame)
  vi.resetModules()
  const preview = await import('@/util/featuredPacks')
  const paint = vi.fn()
  preview.onFeaturedUpdate(paint)
  const [first, second] = await Promise.all([cache.featuredPack('a'), preview.featuredPack('a')])
  expect(first).toBe(second)
  expect(invoke).toHaveBeenCalledOnce()
  expect(on).toHaveBeenCalledOnce()
  const update = on.mock.calls[0][1]
  update(null, 'a', 2, true)
  expect(preview.cachedPack('a')).toBeUndefined()
  expect(paint).toHaveBeenCalledOnce()
  frame.dispatchEvent(new Event('pagehide'))
  update(null, 'a', 3, true)
  expect(redraw).toHaveBeenCalledTimes(2)
  expect(paint).toHaveBeenCalledOnce()
})

it('refreshes recency on both synchronous and asynchronous hits without increasing capacity', async() => {
  const { invoke, cache } = await hostCache()
  for (const id of ['a', 'b', 'c', 'a', 'd']) await cache.featuredPack(id)
  expect(cache.cachedPack('b')).toBeUndefined()
  expect(cache.cachedPack('c')).toBeDefined()
  await cache.featuredPack('e')
  expect(cache.cachedPack('a')).toBeUndefined()
  expect(cache.cachedPack('c')).toBeDefined()
  expect(invoke).toHaveBeenCalledTimes(5)
})

it('ignores stale completions after an update and allows a failed download to retry', async() => {
  const { cache, invoke, on } = await hostCache()
  let finish!: (value: FeaturedPack) => void
  invoke.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const stale = cache.featuredPack('a')
  on.mock.calls[0][1](null, 'a', 2, true)
  invoke.mockResolvedValueOnce(pack(2))
  await cache.featuredPack('a')
  finish(pack(1))
  await stale
  expect(cache.cachedPack('a')?.revision).toBe(2)
  invoke.mockRejectedValueOnce(new Error('offline'))
  await expect(cache.featuredPack('b')).rejects.toThrow('offline')
  await expect(cache.featuredPack('b')).resolves.toEqual(pack(1))
})
