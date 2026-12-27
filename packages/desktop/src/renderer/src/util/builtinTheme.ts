import { themePlugin, missingPlugin } from '@shared/themePlugin'
import { embedFeaturedMedia, type FeaturedPack } from '@shared/featuredPack'
import { cachedPack, featuredPack, onFeaturedUpdate } from './featuredPacks'
import { isFeaturedTheme, pineInkTheme, violetDiaryTheme } from 'common/theme'
import {
  dark,
  graphite,
  materialDark,
  oneDark,
  ulysses,
  dracula,
  nord,
  catppuccinMocha,
  gruvboxDark,
  tokyoNight,
  tokyoNightStorm,
  solarizedDark,
  ayuDark,
  ayuMirage,
  everforestDark,
  rosePine,
  rosePineMoon,
  monokaiPro,
  synthwave84,
  horizonDark,
  palenight,
  oxocarbonDark,
  kanagawa,
  nightfox,
  cyberdream,
  catppuccinLatte,
  gruvboxLight,
  tokyoNightLight,
  solarizedLight,
  ayuLight,
  everforestLight,
  rosePineDawn
} from './themeColor'
import lightTheme from '../assets/themes/light.theme.css?inline'
import pineInkStyles from '../assets/themes/pine-ink.theme.css?raw'
import violetDiaryStyles from '../assets/themes/violet-diary.theme.css?raw'
import folioStyles from '../assets/themes/folio.css?inline'
import illustratedFolioStyles from '../assets/themes/illustrated-folio.css?inline'
import begoniaLetterStyles from '../assets/themes/begonia-letter.theme.css?raw'
import airmailStyles from '../assets/themes/airmail.theme.css?raw'
import sakuraBreezeStyles from '../assets/themes/sakura-breeze.theme.css?raw'
import moonlitSakuraStyles from '../assets/themes/moonlit-sakura.theme.css?raw'
import planetaryAtlasStyles from '../assets/themes/planetary-atlas.theme.css?raw'
import nightOrbitStyles from '../assets/themes/night-orbit.theme.css?raw'
import grandTheatreStyles from '../assets/themes/grand-theatre.theme.css?raw'
import celestialPlanetStyles from '../assets/themes/celestial-planet.theme.css?raw'
import spiralGalaxyStyles from '../assets/themes/spiral-galaxy.theme.css?raw'
import spiralNightStyles from '../assets/themes/spiral-night.theme.css?raw'
import zodiacCosmosStyles from '../assets/themes/zodiac-cosmos.theme.css?raw'
import sidebarStyles from '../assets/themes/sidebar.css?inline'
import { coverRules, hasCovers, readPlan } from '../themeCovers/library'

const folio = (base: string, ...styles: string[]): string => [base, folioStyles, ...styles].join('\n')

const builtinStyles: Record<string, (css?: string) => string> = {
  light: () => lightTheme,
  [pineInkTheme.id]: (css = pineInkStyles) => lightTheme + '\n' + css,
  [violetDiaryTheme.id]: (css = violetDiaryStyles) => rosePineMoon() + '\n' + css,
  'begonia-letter': (css = begoniaLetterStyles) => folio(lightTheme, css),
  'airmail': (css = airmailStyles) => folio(lightTheme, css),
  'sakura-breeze': (css = sakuraBreezeStyles) => folio(lightTheme, css),
  'moonlit-sakura': (css = moonlitSakuraStyles) => folio(lightTheme, illustratedFolioStyles, css),
  'planetary-atlas': (css = planetaryAtlasStyles) => folio(lightTheme, illustratedFolioStyles, css),
  'night-orbit': (css = nightOrbitStyles) => folio(dark(), css),
  'grand-theatre': (css = grandTheatreStyles) => folio(dark(), css),
  'celestial-planet': (css = celestialPlanetStyles) => folio(dark(), css),
  'spiral-galaxy': (css = spiralGalaxyStyles) => folio(dark(), css),
  'spiral-night': (css = spiralNightStyles) => folio(dark(), illustratedFolioStyles, css),
  'zodiac-cosmos': (css = zodiacCosmosStyles) => folio(dark(), css),
  'dark': dark,
  'material-dark': materialDark,
  'ulysses': ulysses,
  'graphite': graphite,
  'one-dark': oneDark,
  'dracula': dracula,
  'nord': nord,
  'catppuccin-mocha': catppuccinMocha,
  'gruvbox-dark': gruvboxDark,
  'tokyo-night': tokyoNight,
  'tokyo-night-storm': tokyoNightStorm,
  'solarized-dark': solarizedDark,
  'ayu-dark': ayuDark,
  'ayu-mirage': ayuMirage,
  'everforest-dark': everforestDark,
  'rose-pine': rosePine,
  'rose-pine-moon': rosePineMoon,
  'monokai-pro': monokaiPro,
  'synthwave-84': synthwave84,
  'horizon-dark': horizonDark,
  'palenight': palenight,
  'oxocarbon-dark': oxocarbonDark,
  'kanagawa': kanagawa,
  'nightfox': nightfox,
  'cyberdream': cyberdream,
  'catppuccin-latte': catppuccinLatte,
  'gruvbox-light': gruvboxLight,
  'tokyo-night-light': tokyoNightLight,
  'solarized-light': solarizedLight,
  'ayu-light': ayuLight,
  'everforest-light': everforestLight,
  'rose-pine-dawn': rosePineDawn
}

export const builtinThemeCss = (base: string, pack?: FeaturedPack): string => {
  const plugin = themePlugin(base)
  if (plugin || missingPlugin(base)) {
    const foundation = (plugin ?? missingPlugin(base))?.dark ? dark() : lightTheme
    if (!pack || !plugin) return foundation
    const css = pack.css.replace(/am-file\(([\w./-]+)\)/g, (_, key: string) => {
      const uri = pack.media[key]
      return uri ? 'url("' + uri + '")' : 'none'
    })
    const covers = hasCovers(base) ? coverRules(readPlan(null, base), [], base) : ''
    return [foundation, css, covers].join('\n')
  }
  const styles = builtinStyles[base]?.(pack?.css) ?? lightTheme
  return isFeaturedTheme(base) ? embedFeaturedMedia(styles, pack?.media) : styles
}

const landscapes = import.meta.glob<string>('../../../../static/theme-preview/featured/*.svg', {
  query: '?inline', import: 'default', eager: true
})

// Horizontal crop positions keep the subject in view when a panorama fills a narrow pane.
const sidebarFocus: Record<string, number> = {
  'pine-ink': 15,
  'begonia-letter': 92,
  airmail: 34,
  'sakura-breeze': 87,
  'moonlit-sakura': 59,
  'planetary-atlas': 7,
  'violet-diary': 95,
  'night-orbit': 78,
  'celestial-planet': 75,
}

function sidebarCss(base: string) {
  if (!isFeaturedTheme(base)) return ''
  const landscape = !hasCovers(base) && landscapes[`../../../../static/theme-preview/featured/${base}.svg`]
  const art = landscape ? `--sidebar-landscape:url("${landscape}");` : ''
  const focus = themePlugin(base)?.options.sidebar ?? sidebarFocus[base] ?? (landscape ? 50 : 76)
  return `${sidebarStyles}\n:root{${art}--sidebar-focus:${focus}%}`
}

interface AppliedTheme {
  base: string
  overrides: string
  singleCover: boolean
  ready?: Promise<void>
}

const applied = new WeakMap<HTMLStyleElement, AppliedTheme>()
let active: HTMLStyleElement | undefined

onFeaturedUpdate(id => {
  if (!active?.isConnected) return
  const sheet = active
  const state = applied.get(sheet)
  if (state?.base !== id) return
  applied.delete(sheet)
  setThemeSheet(sheet, id, state.overrides, state.singleCover)
})

export function pendingTheme() {
  return active ? applied.get(active)?.ready : undefined
}

export function setThemeSheet(sheet: HTMLStyleElement, base: string, overrides: string, singleCover = false): void {
  active = sheet
  const previous = applied.get(sheet)
  if (previous?.base === base && previous.overrides === overrides && previous.singleCover === singleCover) return
  const state: AppliedTheme = { base, overrides, singleCover }
  applied.set(sheet, state)

  function paint(pack?: FeaturedPack) {
    if (applied.get(sheet) !== state) return
    if (!sheet.isConnected) {
      applied.delete(sheet)
      return
    }
    const css = [sidebarCss(base), builtinThemeCss(base, pack), overrides].join('\n')
    if (sheet.textContent !== css) sheet.replaceChildren(css)
  }

  const pack = cachedPack(base)
  paint(pack)
  if (!pack && isFeaturedTheme(base)) {
    state.ready = featuredPack(base).then(paint).catch(() => {
      if (applied.get(sheet) === state) applied.delete(sheet)
    })
  }
}
