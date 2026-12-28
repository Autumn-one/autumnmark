import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { useStargazerStore } from '@/store/stargazer'
import { isOnlineThemeAccessError } from '@shared/stargazer'
import { isFeaturedTheme } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'
import { themeCatalogBase, type ThemeCatalogSnapshot } from '@shared/themeCatalog'
import { themePlugin, type PluginCatalog } from '@shared/themePlugin'
import type { ThemeChoiceItem } from './config'

export interface OnlineTheme extends ThemeChoiceItem {
  ready: boolean
  compatible: boolean
}

export function matchesTheme(item: ThemeChoiceItem, query: string, featured: string): boolean {
  return !query || [item.name, item.id, item.keywords, item.remote?.id, item.remote?.author, isFeaturedTheme(item.id) ? featured : undefined]
    .some(value => value?.toLocaleLowerCase().includes(query))
}

export function useThemeCatalog(library: Readonly<Ref<LocalTheme[]>>, t: (key: string) => string) {
  const ipc = window.electron.ipcRenderer
  const catalog = shallowRef<ThemeCatalogSnapshot>()
  const pluginCatalog = shallowRef<PluginCatalog>()
  const loading = ref(false)
  const installed = computed(() => new Map(library.value.flatMap(local => local.catalog ? [[local.catalog.id, local] as const] : [])))
  const onlineChoices = computed<OnlineTheme[]>(() => (catalog.value?.themes ?? []).map(remote => {
    const local = installed.value.get(remote.id)
    return {
      key: 'online:' + remote.id, id: local?.id, base: remote.base, name: remote.name, local, remote,
      ready: catalog.value?.status === 'ready', compatible: remote.compatible,
      image: remote.preview ? new URL(remote.preview, themeCatalogBase).href : undefined,
      meta: local ? `${remote.author} · ${t('preferences.theme.installed')}` : remote.author
    }
  }))
  const pluginChoices = computed<OnlineTheme[]>(() => (pluginCatalog.value?.plugins ?? []).map(plugin => {
    const local = themePlugin(plugin.id)
    return {
      key: 'plugin:' + plugin.id, id: local?.id, plugin, name: plugin.name,
      ready: pluginCatalog.value?.status === 'ready', compatible: plugin.compatible,
      base: local?.id ?? (plugin.dark ? 'dark' : 'light'),
      keywords: [plugin.id, plugin.keywords, plugin.author].join(' '),
      meta: [t('themePlugins.plugin'), plugin.author, local ? t('preferences.theme.installed') : ''].filter(Boolean).join(' · ')
    }
  }))

  function canUpdate(choice: ThemeChoiceItem): boolean {
    if (choice.plugin) {
      return choice.plugin.compatible && pluginCatalog.value?.status === 'ready' &&
        choice.plugin.revision > (themePlugin(choice.id)?.revision ?? Infinity)
    }
    return !!choice.remote?.compatible && !!choice.local?.catalog && choice.remote.revision > choice.local.catalog.revision
  }

  const stars = useStargazerStore()
  const canDownload = computed(() => stars.canDownload)
  let request = 0
  watch(canDownload, enabled => {
    if (enabled) return
    request++
    loading.value = false
    catalog.value = undefined
    pluginCatalog.value = undefined
  }, { flush: 'sync' })

  async function loadCatalog(refresh: boolean): Promise<void> {
    if (!canDownload.value || loading.value) return
    const id = ++request
    loading.value = true
    const [themes, plugins] = await Promise.allSettled([
      ipc.invoke('mt::theme::catalog', refresh),
      ipc.invoke('mt::theme::plugin-list')
    ])
    if (id !== request) return
    loading.value = false
    if ([themes, plugins].some(result => result.status === 'rejected' && isOnlineThemeAccessError(result.reason))) {
      await stars.refresh()
      return
    }
    const cachedThemes = catalog.value?.themes ?? []
    const cachedPlugins = pluginCatalog.value?.plugins ?? []
    catalog.value = themes.status === 'fulfilled' ? themes.value
      : { themes: cachedThemes, status: cachedThemes.length ? 'cached' : 'unavailable' }
    pluginCatalog.value = plugins.status === 'fulfilled' ? plugins.value
      : { plugins: cachedPlugins, status: cachedPlugins.length ? 'cached' : 'unavailable' }
  }

  return { canDownload, catalog, pluginCatalog, onlineChoices, pluginChoices, canUpdate, loadCatalog, loading }
}
