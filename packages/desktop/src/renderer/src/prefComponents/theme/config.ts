import { shallowReactive } from 'vue'
import { observePlugins, themePlugin, type PluginCatalog } from '@shared/themePlugin'
import { themeBases, type LocalTheme } from '@shared/localTheme'
import { featuredThemes, glassTheme, isFeaturedTheme, localThemeDisplayName, themeLabel, themeSortOrder } from 'common/theme'
import type { ThemeCatalogSnapshot } from '@shared/themeCatalog'

export interface ThemeChoiceItem {
  key: string
  id?: string
  base: string
  name: string
  meta: string
  keywords?: string
  image?: string
  local?: LocalTheme
  plugin?: PluginCatalog['plugins'][number]
  remote?: ThemeCatalogSnapshot['themes'][number]
}

export const themes = shallowReactive<{ name: string }[]>([])
observePlugins(() => {
  const bases = [...featuredThemes.map(theme => theme.id), ...themeBases.filter(id => !isFeaturedTheme(id))]
  bases.sort((a, b) => themeSortOrder(a) - themeSortOrder(b))
  themes.splice(0, themes.length, ...bases.map(name => ({ name })))
})

export { themeLabel }

export function localThemeChoices(library: LocalTheme[], t: (key: string) => string): (ThemeChoiceItem & { id: string })[] {
  return [
    ...themes.map(({ name: id }) => {
      const featured = featuredThemes.find(theme => theme.id === id)
      const keywords = glassTheme(id) ? `流光 玻璃 毛玻璃 glass liquid acrylic stargazer ${t('stargazer.themeBadge')}` : featured?.keywords
      const meta = themePlugin(id) ? t('themePlugins.plugin') : t('preferences.theme.builtIn')
      return { key: id, id, base: id, name: themeLabel(id, t), meta, keywords }
    }),
    ...library.map(local => {
      const meta = t(local.catalog ? 'preferences.theme.installed' : 'preferences.theme.custom')
      return { key: local.id, id: local.id, base: local.base, name: localThemeDisplayName(local.name, meta), local, meta }
    })
  ]
}
