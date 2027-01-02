import { getThemeBackgroundColor, glassTheme, isDarkBackground, isDarkThemeId, isHexColor, type GlassColors } from '../../common/theme'
import { localThemeList } from '@shared/localTheme'
import { themeWindowBackground } from '@shared/themeCss'
import type { UserPreferences } from '@shared/types/preferences'

export type NativeThemeSource = 'system' | 'dark' | 'light'

export const isDarkApplicationTheme = (theme: unknown): boolean => {
  return isDarkThemeId(theme)
}

export const resolveThemeBackground = (theme: unknown, library?: UserPreferences['localThemes'], colors?: GlassColors): string => {
  const glass = glassTheme(theme, colors)
  if (glass) return glass.background
  const local = localThemeList(library).find(item => item.id === theme)
  // Until the renderer evaluates the cascade, only literal CSS colors are available.
  const background = local?.css ? themeWindowBackground(local.css) : undefined
  return background ?? local?.values.background ?? getThemeBackgroundColor(typeof theme === 'string' ? theme : undefined)
}

export const getNativeThemeSource = (prefs: GlassColors & {
  followSystemTheme?: boolean
  theme?: unknown
  localThemes?: UserPreferences['localThemes']
}): NativeThemeSource => {
  if (prefs.followSystemTheme) {
    return 'system'
  }
  const background = resolveThemeBackground(prefs.theme, prefs.localThemes, prefs)
  if (!isHexColor(background)) return isDarkApplicationTheme(prefs.theme) ? 'dark' : 'light'
  return isDarkBackground(background) ? 'dark' : 'light'
}
