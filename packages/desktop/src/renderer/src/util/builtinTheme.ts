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
import pineInkStyles from '../assets/themes/pine-ink.theme.css?inline'
import violetDiaryStyles from '../assets/themes/violet-diary.theme.css?inline'
import folioStyles from '../assets/themes/folio.css?inline'
import illustratedFolioStyles from '../assets/themes/illustrated-folio.css?inline'
import shinobiStyles from '../assets/themes/shinobi.css?inline'
import begoniaLetterStyles from '../assets/themes/begonia-letter.theme.css?inline'
import airmailStyles from '../assets/themes/airmail.theme.css?inline'
import sakuraBreezeStyles from '../assets/themes/sakura-breeze.theme.css?inline'
import moonlitSakuraStyles from '../assets/themes/moonlit-sakura.theme.css?inline'
import planetaryAtlasStyles from '../assets/themes/planetary-atlas.theme.css?inline'
import konohaDawnStyles from '../assets/themes/konoha-dawn.theme.css?inline'
import konohaScrollStyles from '../assets/themes/konoha-scroll.theme.css?inline'
import nightOrbitStyles from '../assets/themes/night-orbit.theme.css?inline'
import grandTheatreStyles from '../assets/themes/grand-theatre.theme.css?inline'
import celestialPlanetStyles from '../assets/themes/celestial-planet.theme.css?inline'
import spiralGalaxyStyles from '../assets/themes/spiral-galaxy.theme.css?inline'
import akatsukiNightStyles from '../assets/themes/akatsuki-night.theme.css?inline'
import spiralNightStyles from '../assets/themes/spiral-night.theme.css?inline'
import zodiacCosmosStyles from '../assets/themes/zodiac-cosmos.theme.css?inline'
import akatsukiMoonStyles from '../assets/themes/akatsuki-moon.theme.css?inline'
import valleyScarStyles from '../assets/themes/valley-scar.theme.css?inline'
import valleyStyles from '../assets/themes/valley.css?inline'
import valleyRiftStyles from '../assets/themes/valley-rift.theme.css?inline'
import valleyReunionStyles from '../assets/themes/valley-reunion.theme.css?inline'
import afterSchoolStyles from '../assets/themes/after-school.css?inline'
import arcFolioStyles from '../assets/themes/arc-folio.css?inline'
import marinefordEmbersStyles from '../assets/themes/marineford-embers.theme.css?inline'
import sevenGodsStyles from '../assets/themes/seven-gods.theme.css?inline'
import rainBellsStyles from '../assets/themes/rain-bells.theme.css?inline'
import namekAwakeningStyles from '../assets/themes/namek-awakening.theme.css?inline'
import kikyoStarlightStyles from '../assets/themes/kikyo-starlight.theme.css?inline'
import tianyaDanceStyles from '../assets/themes/tianya-dance.theme.css?inline'
import shonanSummerStyles from '../assets/themes/shonan-summer.theme.css?inline'
import augustStoryStyles from '../assets/themes/august-story.theme.css?inline'
import merryVoyageStyles from '../assets/themes/merry-voyage.theme.css?inline'
import xianniStyles from '../assets/themes/xianni.css?inline'
import xianniTengStyles from '../assets/themes/xianni-teng.theme.css?inline'
import xianniHeavenStyles from '../assets/themes/xianni-heaven.theme.css?inline'
import xianniMoonStyles from '../assets/themes/xianni-moon.theme.css?inline'
import jujutsuStyles from '../assets/themes/jujutsu.theme.css?inline'
import kimimaroStyles from '../assets/themes/kimimaro.theme.css?inline'
import hinataStyles from '../assets/themes/hinata.theme.css?inline'
import hakuStyles from '../assets/themes/haku.theme.css?inline'
import fujihanaStyles from '../assets/themes/fujihana.theme.css?inline'
import animeStyles from '../assets/themes/anime.css?inline'
import bleachStyles from '../assets/themes/bleach.theme.css?inline'
import inuyashaStyles from '../assets/themes/inuyasha.theme.css?inline'
import titanStyles from '../assets/themes/attack-on-titan.theme.css?inline'
import sidebarStyles from '../assets/themes/sidebar.css?inline'
import coverStyles from '../assets/themes/covers.css?inline'
import { coverImages, coverRules, hasCovers, readPlan } from '../themeCovers/library'

const folio = (base: string, ...styles: string[]): string => [base, folioStyles, ...styles].join('\n')
const arcFolio = (base: string, styles: string) => folio(base, afterSchoolStyles, arcFolioStyles, styles)

const builtinStyles: Record<string, () => string> = {
  light: () => lightTheme,
  [pineInkTheme.id]: () => lightTheme + '\n' + pineInkStyles,
  [violetDiaryTheme.id]: () => rosePineMoon() + '\n' + violetDiaryStyles,
  'begonia-letter': () => folio(lightTheme, begoniaLetterStyles),
  'airmail': () => folio(lightTheme, airmailStyles),
  'sakura-breeze': () => folio(lightTheme, sakuraBreezeStyles),
  'moonlit-sakura': () => folio(lightTheme, illustratedFolioStyles, moonlitSakuraStyles),
  'planetary-atlas': () => folio(lightTheme, illustratedFolioStyles, planetaryAtlasStyles),
  'konoha-dawn': () => folio(lightTheme, shinobiStyles, konohaDawnStyles),
  'konoha-scroll': () => folio(lightTheme, konohaScrollStyles),
  'night-orbit': () => folio(dark(), nightOrbitStyles),
  'grand-theatre': () => folio(dark(), grandTheatreStyles),
  'celestial-planet': () => folio(dark(), celestialPlanetStyles),
  'spiral-galaxy': () => folio(dark(), spiralGalaxyStyles),
  'akatsuki-night': () => folio(dark(), shinobiStyles, akatsukiNightStyles),
  'spiral-night': () => folio(dark(), illustratedFolioStyles, spiralNightStyles),
  'zodiac-cosmos': () => folio(dark(), zodiacCosmosStyles),
  'akatsuki-moon': () => folio(dark(), akatsukiMoonStyles),
  'valley-rift': () => folio(lightTheme, valleyStyles, valleyRiftStyles),
  'valley-reunion': () => folio(dark(), valleyStyles, valleyReunionStyles),
  'valley-scar': () => folio(dark(), valleyScarStyles),
  'shonan-summer': () => folio(lightTheme, afterSchoolStyles, shonanSummerStyles),
  'marineford-embers': () => arcFolio(lightTheme, marinefordEmbersStyles),
  'seven-gods': () => arcFolio(dark(), sevenGodsStyles),
  'rain-bells': () => arcFolio(dark(), rainBellsStyles),
  'namek-awakening': () => arcFolio(lightTheme, namekAwakeningStyles),
  'kikyo-starlight': () => arcFolio(dark(), kikyoStarlightStyles),
  'tianya-dance': () => arcFolio(lightTheme, tianyaDanceStyles),
  'august-story': () => folio(lightTheme, afterSchoolStyles, augustStoryStyles),
  'merry-voyage': () => folio(lightTheme, afterSchoolStyles, merryVoyageStyles),
  'xianni-teng': () => folio(dark(), afterSchoolStyles, xianniStyles, xianniTengStyles),
  'xianni-heaven': () => folio(lightTheme, afterSchoolStyles, xianniStyles, xianniHeavenStyles),
  'xianni-moon': () => folio(dark(), afterSchoolStyles, xianniStyles, xianniMoonStyles),
  jujutsu: () => folio(dark(), afterSchoolStyles, jujutsuStyles),
  kimimaro: () => folio(lightTheme, afterSchoolStyles, kimimaroStyles),
  hinata: () => folio(lightTheme, afterSchoolStyles, hinataStyles),
  haku: () => folio(lightTheme, afterSchoolStyles, hakuStyles),
  fujihana: () => folio(dark(), afterSchoolStyles, fujihanaStyles),
  bleach: () => folio(dark(), afterSchoolStyles, animeStyles, bleachStyles),
  inuyasha: () => folio(lightTheme, afterSchoolStyles, animeStyles, inuyashaStyles),
  'attack-on-titan': () => folio(lightTheme, afterSchoolStyles, animeStyles, titanStyles),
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

export const builtinThemeCss = (base: string): string => {
  const css = builtinStyles[base]?.() ?? lightTheme
  return hasCovers(base) ? [css, coverStyles, coverRules(readPlan(null), [], base)].join('\n') : css
}

const landscapes = import.meta.glob<string>('../../../../static/theme-preview/featured/*.svg', {
  query: '?inline', import: 'default', eager: true
})
const sidebars = import.meta.glob<string>('../assets/themes/anime/*-side.webp', { query: '?inline', import: 'default' })

// Horizontal crop positions keep the subject in view when a panorama fills a narrow pane.
const sidebarFocus: Record<string, number> = {
  'pine-ink': 15,
  'begonia-letter': 92,
  airmail: 34,
  'sakura-breeze': 87,
  'moonlit-sakura': 59,
  'planetary-atlas': 7,
  'konoha-dawn': 44,
  'konoha-scroll': 45,
  'violet-diary': 95,
  'night-orbit': 78,
  'celestial-planet': 75,
  'akatsuki-night': 45,
  'valley-rift': 86,
  'valley-reunion': 86,
  'marineford-embers': 62,
  'kikyo-starlight': 81
}

function sidebarCss(base: string) {
  if (!isFeaturedTheme(base)) return ''
  const landscape = !hasCovers(base) && landscapes[`../../../../static/theme-preview/featured/${base}.svg`]
  const art = landscape ? `--sidebar-landscape:url("${landscape}");` : ''
  const focus = sidebarFocus[base] ?? (landscape ? 50 : 76)
  return `${sidebarStyles}\n:root{${art}--sidebar-focus:${focus}%}`
}

interface AppliedTheme {
  base: string
  overrides: string
  singleCover: boolean
  art?: HTMLStyleElement
}

const applied = new WeakMap<HTMLStyleElement, AppliedTheme>()

export function setThemeSheet(sheet: HTMLStyleElement, base: string, overrides: string, singleCover = false): void {
  const previous = applied.get(sheet)
  if (previous?.base === base && previous.overrides === overrides && previous.singleCover === singleCover) return
  previous?.art?.remove()
  sheet.replaceChildren([sidebarCss(base), builtinThemeCss(base), overrides].join('\n'))
  const state: AppliedTheme = { base, overrides, singleCover }
  applied.set(sheet, state)
  if (!hasCovers(base)) return

  const sidebar = sidebars[`../assets/themes/anime/${base}-side.webp`]
  if (singleCover && !sidebar) return
  void Promise.all([singleCover ? '' : coverImages(base), sidebar?.()]).then(([images, side]) => {
    if (applied.get(sheet) !== state) return
    // Appending to the base sheet would reparse its embedded images each time another asset arrives.
    const art = document.createElement('style')
    art.dataset.themeArt = ''
    art.media = sheet.media
    art.textContent = images + (side ? `:root{--scene-side:url("${side}")}` : '')
    sheet.after(art)
    state.art = art
  }).catch(error => console.error('Unable to load cover illustrations', error))
}
