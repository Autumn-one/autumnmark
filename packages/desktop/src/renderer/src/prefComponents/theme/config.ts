import { themeBases, type LocalTheme } from '@shared/localTheme'
import { featuredThemes, isDarkThemeId, isFeaturedTheme, localThemeDisplayName, themeLabel } from 'common/theme'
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
  remote?: ThemeCatalogSnapshot['themes'][number]
}

export const themes = [...featuredThemes.map(theme => theme.id), ...themeBases.filter(id => !isFeaturedTheme(id))]
  .sort((a, b) => Number(isDarkThemeId(a)) - Number(isDarkThemeId(b)))
  .map(name => ({ name }))

export { themeLabel }

export function localThemeChoices(library: LocalTheme[], t: (key: string) => string): (ThemeChoiceItem & { id: string })[] {
  return [
    ...themes.map(({ name: id }) => {
      const featured = featuredThemes.find(theme => theme.id === id)
      const keywords = featured && 'keywords' in featured ? featured.keywords : undefined
      return { key: id, id, base: id, name: themeLabel(id), meta: t('preferences.theme.builtIn'), keywords }
    }),
    ...library.map(local => {
      const meta = t(local.catalog ? 'preferences.theme.installed' : 'preferences.theme.custom')
      return { key: local.id, id: local.id, base: local.base, name: localThemeDisplayName(local.name, meta), local, meta }
    })
  ]
}
