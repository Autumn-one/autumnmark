import { themeBases, type LocalTheme } from '@shared/localTheme'
import { builtinThemeName, featuredThemes, isDarkThemeId, isFeaturedTheme } from 'common/theme'
import type { ThemeCatalogSnapshot } from '@shared/themeCatalog'

export interface ThemeChoiceItem {
  key: string
  id?: string
  base: string
  name: string
  meta: string
  image?: string
  local?: LocalTheme
  remote?: ThemeCatalogSnapshot['themes'][number]
}

export const themes = [...featuredThemes.map(theme => theme.id), ...themeBases.filter(id => !isFeaturedTheme(id))]
  .sort((a, b) => Number(isDarkThemeId(a)) - Number(isDarkThemeId(b)))
  .map(name => ({ name }))

export const themeLabel = (name: string): string => {
  if (name === 'light') return 'GitBook Teal'
  return builtinThemeName(name) ?? name.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}
