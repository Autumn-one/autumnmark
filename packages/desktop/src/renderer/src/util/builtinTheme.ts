import { themePlugin, missingPlugin } from '@shared/themePlugin'
import { embedFeaturedMedia, type FeaturedPack } from '@shared/featuredPack'
import { paintThemeSheet, baseStyles } from './themeSheet'
import { hasFeaturedPack } from 'common/theme'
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
import glassStyles from '../assets/themes/liquid-glass.css?raw'
import glassMarkdown from '../assets/themes/liquid-glass-markdown.css?raw'
import glassHeadings from '../assets/themes/glass/headings.css?raw'
import glassDay from '../assets/themes/glass/day.webp?inline'
import glassNight from '../assets/themes/glass/night.webp?inline'
import glassPanes from '../assets/themes/glass/panes.webp?inline'
import glassLightRays from '../assets/themes/glass/light.svg?inline'
import glassDew from '../assets/themes/glass/dew.svg?inline'
import glassLight from '../assets/themes/liquid-glass-light.theme.css?raw'
import glassDark from '../assets/themes/liquid-glass.theme.css?raw'
import lightTheme from '../assets/themes/light.theme.css?inline'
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
import { ornamentCss } from '../themeOrnaments'
import { coverRules, hasCovers, readPlan } from '../themeCovers/library'

const folio = (base: string, ...styles: string[]): string => [base, folioStyles, ...styles].join('\n')

export const glassLeaf = (id: string) => id === 'liquid-glass' ? glassNight : glassDay

// The same sheet also renders in sandboxed thumbnails and standalone HTML exports.
const glass = (base: string, palette: string, leaf: string) => [
  base, palette, glassStyles, glassMarkdown, glassHeadings,
  `:root {
    --glass-leaf: url("${leaf}");
    --glass-panes: url("${glassPanes}");
    --glass-rays: url("${glassLightRays}");
    --glass-dew: url("${glassDew}");
  }`
].join('\n')

const builtinStyles: Record<string, (css?: string) => string> = {
  light: () => lightTheme,
  'liquid-glass-light': () => glass(ayuLight(), glassLight, glassDay),
  'liquid-glass': () => glass(dark(), glassDark, glassNight),
  ...baseStyles,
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
  return hasFeaturedPack(base) ? embedFeaturedMedia(styles, pack?.media) + '\n' + ornamentCss(base) : styles
}

export { pendingTheme } from './themeSheet'

export function setThemeSheet(sheet: HTMLStyleElement, base: string, overrides: string, singleCover = false): void {
  paintThemeSheet(sheet, base, overrides, singleCover, builtinThemeCss, true)
}
