import type { FeaturedPack } from '@shared/featuredPack'

const cacheKey = Symbol.for('autumnmark.featuredPacks')
type PackHost = Window & { [cacheKey]?: ReturnType<typeof createPackCache> }

function createPackCache(host: Window, ipc = host.electron?.ipcRenderer) {
  const loaded = new Map<string, FeaturedPack>()
  const pending = new Map<string, Promise<FeaturedPack>>()
  const listeners = new Set<(id: string) => void>()
  const off = ipc?.on('mt::theme::featured-updated', (_event, id, _revision, updated) => {
    if (!updated) return
    loaded.delete(id)
    pending.delete(id)
    for (const notify of listeners) notify(id)
  })
  if (off) host.addEventListener('pagehide', off, { once: true })

  function cached(id: string) {
    const pack = loaded.get(id)
    if (pack) {
      loaded.delete(id)
      loaded.set(id, pack)
    }
    return pack
  }

  async function load(id: string): Promise<FeaturedPack> {
    const hit = cached(id)
    if (hit) return hit
    const previous = pending.get(id)
    if (previous) return previous
    if (!ipc) throw new Error('Theme renderer unavailable')
    const request = ipc.invoke('mt::theme::featured-pack', id)
    pending.set(id, request)
    try {
      const pack = await request
      if (pending.get(id) === request) {
        loaded.set(id, pack)
        const oldest = loaded.keys().next().value
        if (loaded.size > 3 && oldest) loaded.delete(oldest)
      }
      return pack
    } finally {
      if (pending.get(id) === request) pending.delete(id)
    }
  }

  return { cached, load, listeners }
}

function windowCache() {
  // Only the top-level renderer publishes a cache. A detached preview must never own its parent's IPC work.
  const host: PackHost = window
  if (host.parent === host) {
    if (!host[cacheKey]) host[cacheKey] = createPackCache(host)
    return host[cacheKey]
  }
  let ipc = host.electron?.ipcRenderer
  try {
    const parent: PackHost = host.parent
    if (parent[cacheKey]) return parent[cacheKey]
    // A sandboxed preview can load before the parent imports this module.
    if (!ipc) ipc = parent.electron?.ipcRenderer
  } catch {
    // A cross-origin parent cannot share a renderer cache.
  }
  return createPackCache(host, ipc)
}

const cache = typeof window === 'undefined' ? undefined : windowCache()

export function onFeaturedUpdate(callback: (id: string) => void) {
  if (!cache) return
  cache.listeners.add(callback)
  window.addEventListener('pagehide', () => cache.listeners.delete(callback), { once: true })
}

export function cachedPack(id: string) {
  return cache?.cached(id)
}

export async function featuredPack(id: string): Promise<FeaturedPack> {
  if (!cache) throw new Error('Theme renderer unavailable')
  return cache.load(id)
}
