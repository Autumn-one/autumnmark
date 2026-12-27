import { computed, ref, shallowRef, type Ref } from 'vue'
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

  async function loadCatalog(refresh: boolean): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      await Promise.all([
        ipc.invoke('mt::theme::catalog', refresh).then(snapshot => {
          catalog.value = snapshot
        }).catch(() => {
          const themes = catalog.value?.themes ?? []
          catalog.value = { themes, status: themes.length ? 'cached' : 'unavailable' }
        }),
        ipc.invoke('mt::theme::plugin-list').then(snapshot => {
          pluginCatalog.value = snapshot
        }).catch(() => {
          const plugins = pluginCatalog.value?.plugins ?? []
          pluginCatalog.value = { plugins, status: plugins.length ? 'cached' : 'unavailable' }
        })
      ])
    } finally {
      loading.value = false
    }
  }

  return { catalog, pluginCatalog, onlineChoices, pluginChoices, canUpdate, loadCatalog, loading }
}
