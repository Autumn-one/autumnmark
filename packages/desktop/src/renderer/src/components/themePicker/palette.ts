import { getThemeBackgroundColor, isDarkThemeId } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'
import { localThemeCss } from '@shared/themeOverrides'
import { builtinThemeCss } from '@/util/builtinTheme'

export function thumbnailColors(base: string, local?: LocalTheme) {
  const colors = {
    '--editorBgColor': getThemeBackgroundColor(base),
    '--editorColor': isDarkThemeId(base) ? '#e8ebf0' : '#34383d',
    '--themeColor': '#557ba3'
  }
  const css = builtinThemeCss(base) + '\n' + localThemeCss(local)
  for (const [, key, value] of css.matchAll(/--(editorBgColor|editorColor|themeColor)\s*:\s*([^;}]+)/g)) {
    if (CSS.supports('color', value) && !value.includes('var(')) {
      colors[`--${key}` as keyof typeof colors] = value.trim()
    }
  }
  return colors
}
