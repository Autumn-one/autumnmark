import { getThemeBackgroundColor, glassTheme, type GlassColors } from 'common/theme'
import { themeAppearance } from '@/util/glass'
import type { LocalTheme } from '@shared/localTheme'
import { localThemeCss } from '@shared/themeOverrides'
import { builtinThemeCss, glassLeaf } from '@/util/builtinTheme'

export function thumbnailColors(id: string, local?: LocalTheme, prefs?: GlassColors) {
  const { base, dark, css: tint } = themeAppearance(local?.id ?? id, prefs)
  const colors = {
    ...(glassTheme(id) ? { '--glass-thumbnail': `url("${glassLeaf(base)}")` } : {}),
    '--editorBgColor': getThemeBackgroundColor(base),
    '--editorColor': dark ? '#e8ebf0' : '#34383d',
    '--themeColor': '#557ba3'
  }
  const css = builtinThemeCss(base) + '\n' + (tint || localThemeCss(local))
  for (const [, key, value] of css.matchAll(/--(editorBgColor|editorColor|themeColor)\s*:\s*([^;}]+)/g)) {
    if (CSS.supports('color', value) && !value.includes('var(')) {
      colors[`--${key}` as keyof typeof colors] = value.trim()
    }
  }
  return colors
}
