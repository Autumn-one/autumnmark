import type { FeaturedPack } from '@shared/featuredPack'

const loaded = new Map<string, FeaturedPack>()
const pending = new Map<string, Promise<FeaturedPack>>()
const listeners = new Set<(id: string) => void>()

// The sandboxed preview shares the editor's origin, but only its parent runs preload.
function bridge() {
  return globalThis.window?.parent?.electron?.ipcRenderer
}

export function onFeaturedUpdate(callback: (id: string) => void) {
  if (!listeners.size) {
    const off = bridge()?.on('mt::theme::featured-updated', (_event, id, _revision, updated) => {
      if (!updated) return
      loaded.delete(id)
      pending.delete(id)
      for (const notify of listeners) notify(id)
    })
    if (off) window.addEventListener('pagehide', off, { once: true })
  }
  listeners.add(callback)
}

export function cachedPack(id: string) {
  return loaded.get(id)
}

export async function featuredPack(id: string): Promise<FeaturedPack> {
  const previous = loaded.get(id) ?? pending.get(id)
  if (previous) return previous
  const request = bridge().invoke('mt::theme::featured-pack', id)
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
