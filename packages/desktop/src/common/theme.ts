import { missingPlugin, observePlugins, themePlugin } from '../shared/themePlugin'

export const pineInkTheme = { id: 'pine-ink', name: '松风明月', dark: false, background: '#faf7ef' } as const
export const violetDiaryTheme = { id: 'violet-diary', name: '暮紫日记', dark: true, background: '#221e2e' } as const

export const glassThemes = [
  { id: 'liquid-glass-light', name: '流光玻璃 · 浅', label: 'glass.light', colorKey: 'glassLightColor', dark: false, background: '#e8f1fa', windowSurface: 'glass' },
  { id: 'liquid-glass', name: '流光玻璃 · 深', label: 'glass.dark', colorKey: 'glassDarkColor', dark: true, background: '#121c2a', windowSurface: 'glass' }
] as const

export type GlassColors = Partial<Record<(typeof glassThemes)[number]['colorKey'], string>>

export const isHexColor = (color: unknown): color is string => typeof color === 'string' && /^#[\da-f]{6}$/i.test(color)

const linearChannel = (color: string): number => {
  const channel = Number.parseInt(color, 16) / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

export function isDarkBackground(background: string): boolean {
  const luminance =
    0.2126 * linearChannel(background.slice(1, 3)) +
    0.7152 * linearChannel(background.slice(3, 5)) +
    0.0722 * linearChannel(background.slice(5, 7))
  // Black and white text have equal contrast around this relative luminance.
  return luminance < 0.179
}

// The selected slot stays fixed even when its tint needs the opposite foreground palette.
export function glassTheme(id: unknown, colors?: GlassColors) {
  const preset = glassThemes.find(theme => theme.id === id)
  if (!preset) return
  const background = colors?.[preset.colorKey]
  const custom = isHexColor(background) && background.toLowerCase() !== preset.background
  const dark = custom ? isDarkBackground(background) : preset.dark
  return {
    ...preset, custom, dark,
    background: custom ? background : preset.background,
    palette: dark ? 'liquid-glass' : 'liquid-glass-light'
  }
}

export function themePaletteId(id: string, colors?: GlassColors): string {
  return glassTheme(id, colors)?.palette ?? themeBaseId(id)
}

export const bundledThemes = [
  pineInkTheme,
  { id: 'begonia-letter', name: '海棠花笺', dark: false, background: '#fffbf5' },
  { id: 'airmail', name: '晴空航邮', dark: false, background: '#fafcff' },
  { id: 'sakura-breeze', name: '落樱春信', dark: false, background: '#fff9fb' },
  { id: 'moonlit-sakura', name: '月下樱笺', dark: false, background: '#fffcf7' },
  { id: 'planetary-atlas', name: '行星图志', dark: false, background: '#fbfaf4' },
  violetDiaryTheme,
  { id: 'night-orbit', name: '星轨夜航', dark: true, background: '#0b1326' },
  { id: 'grand-theatre', name: '鎏金剧场', dark: true, background: '#1b1416' },
  { id: 'celestial-planet', name: '赤曜行星', dark: true, background: '#10151c' },
  { id: 'spiral-galaxy', name: '星河旋臂', dark: true, background: '#0b0a17' },
  { id: 'spiral-night', name: '旋臂之夜', dark: true, background: '#111122' },
  { id: 'zodiac-cosmos', name: '星辰十二宫', dark: true, background: '#101218' },
] as const

interface FeaturedTheme {
  id: string
  name: string
  dark: boolean
  background: string
  keywords?: string
}

const builtinFeatured = [...bundledThemes, ...glassThemes]
export const featuredThemes: FeaturedTheme[] = [...builtinFeatured]
observePlugins(({ installed }) => {
  featuredThemes.splice(builtinFeatured.length, Infinity, ...installed)
})

export const builtinThemeName = (id: string): string | undefined => featuredThemes.find(theme => theme.id === id)?.name

export type ThemeFilter = 'all' | 'light' | 'dark'

export const themeLabel = (name: string, translate?: (key: string) => string): string => {
  const glass = glassTheme(name)
  if (glass) return translate?.(glass.label) ?? (glass.dark ? 'Liquid Glass · Dark' : 'Liquid Glass · Light')
  if (name === 'light') return 'GitBook Teal'
  return builtinThemeName(name) ?? name.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

export const isFeaturedTheme = (id: string | undefined): boolean => featuredThemes.some(theme => theme.id === id)

// Glass ships its artwork with the editor and has no downloadable story or audio pack.
export const hasFeaturedPack = (id: string | undefined): boolean =>
  bundledThemes.some(theme => theme.id === id) || !!themePlugin(id)

export const themeSortOrder = (id: string): number => {
  if (glassThemes.some(theme => theme.id === id)) return 2
  return Number(isDarkThemeId(id))
}

export const themeOptionLabel = (id: string | undefined, name: string, featuredLabel: string): string =>
  isFeaturedTheme(id) ? `${name} · ${featuredLabel}` : name

export const localThemeDisplayName = (name: string, sourceLabel: string): string => {
  const trimmed = name.trim()
  return featuredThemes.some(theme => theme.name === trimmed) ? `${trimmed} · ${sourceLabel}` : name
}

export const railscastsThemes: readonly string[] = Object.freeze([
  'dark',
  ...glassThemes.filter(theme => theme.dark).map(theme => theme.id),
  'material-dark',
  'dracula',
  'nord',
  'catppuccin-mocha',
  'gruvbox-dark',
  'tokyo-night',
  'tokyo-night-storm',
  'solarized-dark',
  'ayu-dark',
  'ayu-mirage',
  'everforest-dark',
  'rose-pine',
  'rose-pine-moon',
  'monokai-pro',
  'synthwave-84',
  'horizon-dark',
  'palenight',
  'oxocarbon-dark',
  'kanagawa',
  'nightfox',
  'cyberdream',
  ...bundledThemes.filter(theme => theme.dark).map(theme => theme.id)
])

export const oneDarkThemes: readonly string[] = Object.freeze(['one-dark'])

export const themeBaseId = (id: string): string => id.startsWith('local:') ? id.split(':')[1] || 'light' : id

type ThemeReference = { id?: string; base: string; experience?: string }

function hasGlassBase(id?: string): boolean {
  if (typeof id !== 'string') return false
  const base = themeBaseId(id)
  return glassThemes.some(preset => preset.id === base)
}

export function usesGlassTheme(theme: string | ThemeReference | undefined): boolean {
  if (!theme || typeof theme === 'string') return hasGlassBase(theme)
  return hasGlassBase(theme.id) || hasGlassBase(theme.base) || hasGlassBase(theme.experience)
}

export const isDarkThemeId = (theme: unknown): theme is string => {
  return (
    typeof theme === 'string' && (railscastsThemes.includes(themeBaseId(theme)) || oneDarkThemes.includes(themeBaseId(theme)) ||
      !!themePlugin(themeBaseId(theme))?.dark || !!missingPlugin(themeBaseId(theme))?.dark)
  )
}

export const resolveMermaidTheme = (
  theme: unknown,
  lightTheme: string,
  darkTheme: string
): string => (isDarkThemeId(theme) ? darkTheme : lightTheme)

// Keep window backgrounds aligned with renderer theme variables to avoid startup flashes.
const themeBackgroundColors: ReadonlyMap<string, string> = new Map([
  ['ayu-dark', '#0a0e14'],
  ['ayu-light', '#fafafa'],
  ['ayu-mirage', '#1f2430'],
  ['catppuccin-latte', '#eff1f5'],
  ['catppuccin-mocha', '#1e1e2e'],
  ['cyberdream', '#16181a'],
  ['dark', '#282828'],
  ['dracula', '#282a36'],
  ['everforest-dark', '#2d353b'],
  ['everforest-light', '#fdf6e3'],
  ['graphite', '#f7f7f7'],
  ['gruvbox-dark', '#282828'],
  ['gruvbox-light', '#fbf1c7'],
  ['horizon-dark', '#1c1e26'],
  ['kanagawa', '#1f1f28'],
  ['material-dark', '#34393f'],
  ['monokai-pro', '#2d2a2e'],
  ['nightfox', '#192330'],
  ['nord', '#2e3440'],
  ['one-dark', '#282c34'],
  ['oxocarbon-dark', '#161616'],
  ['palenight', '#292d3e'],
  ['rose-pine', '#191724'],
  ['rose-pine-dawn', '#faf4ed'],
  ['rose-pine-moon', '#232136'],
  ['solarized-dark', '#002b36'],
  ['solarized-light', '#fdf6e3'],
  ['synthwave-84', '#262335'],
  ['tokyo-night', '#1a1b26'],
  ['tokyo-night-light', '#d5d6db'],
  ['tokyo-night-storm', '#24283b'],
  ['ulysses', '#f3f3f3'],
  ...builtinFeatured.map(theme => [theme.id, theme.background] as const)
])

const DARK_FALLBACK_BACKGROUND = '#282828'
const LIGHT_FALLBACK_BACKGROUND = '#ffffff'

/**
 * Background colour to paint a freshly-created window before the renderer
 * loads, so the window matches the active theme instead of flashing white
 * (#3957). Falls back by dark/light classification for any theme without an
 * explicit colour (e.g. the default light theme or a future/custom theme).
 */
export const getThemeBackgroundColor = (theme: string | undefined): string => {
  const exact = typeof theme === 'string' ? themePlugin(themeBaseId(theme))?.background ?? themeBackgroundColors.get(themeBaseId(theme)) : undefined
  if (exact) return exact
  return isDarkThemeId(theme) ? DARK_FALLBACK_BACKGROUND : LIGHT_FALLBACK_BACKGROUND
}
