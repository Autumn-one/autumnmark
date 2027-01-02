import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import type { LocalTheme } from '@shared/localTheme'
import { themePlugin } from '@shared/themePlugin'
import { localThemeChoices } from '@/prefComponents/theme/config'
import { useThemeCatalog, type OnlineTheme } from '@/prefComponents/theme/useThemeCatalog'

export function useOnlineThemes(library: Readonly<Ref<LocalTheme[]>>, t: (key: string) => string) {
  const { canDownload, catalog, pluginCatalog, pluginChoices, onlineChoices, loading, loadCatalog, canUpdate } = useThemeCatalog(library, t)
  const choices = computed(() => localThemeChoices(library.value, t))
  const sources = computed(() => {
    const local: typeof choices.value = []
    const online = new Map<string, OnlineTheme>()
    for (const item of [...pluginChoices.value, ...onlineChoices.value]) online.set(item.key, item)
    for (const choice of choices.value) {
      const catalogId = choice.local?.catalog?.id
      const key = catalogId ? 'online:' + catalogId : themePlugin(choice.id) ? 'plugin:' + choice.id : undefined
      if (!key) {
        local.push(choice)
      } else if (!online.has(key)) {
        // An installed copy can outlive its catalog entry or a network connection.
        online.set(key, { ...choice, key, ready: false, compatible: true })
      }
    }
    return { local, online }
  })
  const localChoices = computed(() => sources.value.local)
  const byKey = computed(() => sources.value.online)
  const entries = computed(() => [...byKey.value.values()])
  const missing = computed(() => entries.value.filter(item => !item.id && item.compatible && item.ready))
  const updates = computed(() => new Map(entries.value.flatMap(item =>
    item.id && item.ready && canUpdate(item) ? [[item.id, item] as const] : [])))

  const queue = ref<string[]>([])
  const current = shallowRef<OnlineTheme>()
  const failed = ref<string[]>([])
  const total = ref(0)
  const completed = ref(0)
  const stopped = ref(false)
  const running = computed(() => !!current.value)

  function clearResult(): void {
    total.value = 0
    completed.value = 0
    failed.value = []
    stopped.value = false
  }

  async function refresh(): Promise<void> {
    if (running.value || loading.value) return
    await loadCatalog(true)
  }

  function stop(): void {
    stopped.value = true
    total.value -= queue.value.length
    queue.value = []
  }

  async function install(item: OnlineTheme): Promise<void> {
    const ipc = window.electron.ipcRenderer
    if (item.plugin) {
      await ipc.invoke('mt::theme::plugin-install', item.plugin.id, item.plugin.revision)
    } else if (item.remote) {
      const result = await ipc.invoke('mt::theme::install', item.remote.id, item.remote.revision, false)
      if (!result) throw new Error('Theme installation failed')
    }
  }

  let batch = 0
  watch(canDownload, enabled => {
    if (enabled) return
    batch++
    queue.value = []
    current.value = undefined
    clearResult()
  }, { flush: 'sync' })

  async function enqueue(keys: string[]): Promise<void> {
    if (!canDownload.value || loading.value || !keys.length) return
    const id = batch
    if (running.value) {
      if (stopped.value) return
      for (const key of keys) {
        if (key === current.value?.key || queue.value.includes(key) || failed.value.includes(key)) continue
        queue.value.push(key)
        total.value++
      }
      return
    }
    // A rejected revision may already have been superseded during the previous batch.
    if (keys.some(key => failed.value.includes(key))) await refresh()
    if (batch !== id) return
    clearResult()
    queue.value = [...new Set(keys)]
    total.value = queue.value.length
    while (queue.value.length) {
      const key = queue.value.shift()
      if (!key) break
      const item = byKey.value.get(key)
      if (!item || !item.ready) {
        const status = key.startsWith('plugin:') ? pluginCatalog.value?.status : catalog.value?.status
        if (status !== 'ready') failed.value.push(key)
        else total.value--
        continue
      }
      // Preferences and plugin installations may change in another window between jobs.
      if (!item.compatible || (item.id && !canUpdate(item))) {
        total.value--
        continue
      }
      current.value = item
      try {
        await install(item)
        if (id !== batch) return
        completed.value++
      } catch {
        if (id !== batch) return
        failed.value.push(key)
      }
    }
    current.value = undefined
  }

  return {
    choices, localChoices, canDownload, catalog, pluginCatalog, loading, refresh, entries, missing, updates,
    queue, current, running, failed, total, completed, stopped, clearResult, stop, enqueue
  }
}
