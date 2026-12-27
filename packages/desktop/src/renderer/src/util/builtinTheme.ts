import { embedFeaturedMedia, type FeaturedPack } from '@shared/featuredPack'
import { cachedPack, featuredPack, onFeaturedUpdate } from './featuredPacks'
import poses from '../themeMotion/kimimaro.css?raw'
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
import gearFourthStyles from '../assets/themes/gear-fourth.theme.css?raw'
import eightGatesStyles from '../assets/themes/eight-gates.theme.css?raw'
import illustratedFolioStyles from '../assets/themes/illustrated-folio.css?inline'
import shinobiStyles from '../assets/themes/shinobi.css?inline'
import begoniaLetterStyles from '../assets/themes/begonia-letter.theme.css?raw'
import airmailStyles from '../assets/themes/airmail.theme.css?raw'
import sakuraBreezeStyles from '../assets/themes/sakura-breeze.theme.css?raw'
import moonlitSakuraStyles from '../assets/themes/moonlit-sakura.theme.css?raw'
import planetaryAtlasStyles from '../assets/themes/planetary-atlas.theme.css?raw'
import konohaDawnStyles from '../assets/themes/konoha-dawn.theme.css?raw'
import konohaScrollStyles from '../assets/themes/konoha-scroll.theme.css?raw'
import nightOrbitStyles from '../assets/themes/night-orbit.theme.css?raw'
import grandTheatreStyles from '../assets/themes/grand-theatre.theme.css?raw'
import celestialPlanetStyles from '../assets/themes/celestial-planet.theme.css?raw'
import spiralGalaxyStyles from '../assets/themes/spiral-galaxy.theme.css?raw'
import akatsukiNightStyles from '../assets/themes/akatsuki-night.theme.css?raw'
import spiralNightStyles from '../assets/themes/spiral-night.theme.css?raw'
import zodiacCosmosStyles from '../assets/themes/zodiac-cosmos.theme.css?raw'
import itachiStyles from '../assets/themes/itachi.theme.css?raw'
import akatsukiMoonStyles from '../assets/themes/akatsuki-moon.theme.css?raw'
import valleyScarStyles from '../assets/themes/valley-scar.theme.css?raw'
import valleyStyles from '../assets/themes/valley.css?inline'
import valleyRiftStyles from '../assets/themes/valley-rift.theme.css?raw'
import valleyReunionStyles from '../assets/themes/valley-reunion.theme.css?raw'
import afterSchoolStyles from '../assets/themes/after-school.css?inline'
import arcFolioStyles from '../assets/themes/arc-folio.css?inline'
import marinefordEmbersStyles from '../assets/themes/marineford-embers.theme.css?raw'
import sevenGodsStyles from '../assets/themes/seven-gods.theme.css?raw'
import rainBellsStyles from '../assets/themes/rain-bells.theme.css?raw'
import namekAwakeningStyles from '../assets/themes/namek-awakening.theme.css?raw'
import kikyoStarlightStyles from '../assets/themes/kikyo-starlight.theme.css?raw'
import tianyaDanceStyles from '../assets/themes/tianya-dance.theme.css?raw'
import youjiStyles from '../assets/themes/youji.theme.css?raw'
import shonanSummerStyles from '../assets/themes/shonan-summer.theme.css?raw'
import augustStoryStyles from '../assets/themes/august-story.theme.css?raw'
import merryVoyageStyles from '../assets/themes/merry-voyage.theme.css?raw'
import xianniStyles from '../assets/themes/xianni.css?raw'
import xianniTengStyles from '../assets/themes/xianni-teng.theme.css?raw'
import xianniHeavenStyles from '../assets/themes/xianni-heaven.theme.css?raw'
import danxinStyles from '../assets/themes/xianni-danxin.theme.css?raw'
import xianniMoonStyles from '../assets/themes/xianni-moon.theme.css?raw'
import jujutsuStyles from '../assets/themes/jujutsu.theme.css?raw'
import berserkStyles from '../assets/themes/berserk.theme.css?raw'
import monvStyles from '../assets/themes/monv.theme.css?raw'
import huangStyles from '../assets/themes/huang-tiandi.theme.css?raw'
import willowStyles from '../assets/themes/willow-god.theme.css?raw'
import shiYiStyles from '../assets/themes/shi-yi.theme.css?raw'
import huoLingerStyles from '../assets/themes/huo-linger.theme.css?raw'
import doublePupilsStyles from '../assets/themes/double-pupils.theme.css?raw'
import twinShiStyles from '../assets/themes/twin-shi.theme.css?raw'
import sandBoneStyles from '../assets/themes/sand-bone.theme.css?raw'
import kimimaroStyles from '../assets/themes/kimimaro.theme.css?raw'
import shisuiStyles from '../assets/themes/shisui.theme.css?raw'
import shanksStyles from '../assets/themes/shanks.theme.css?raw'
import bijuuStyles from '../assets/themes/bijuu.theme.css?raw'
import moonLionsStyles from '../assets/themes/moon-lions.theme.css?raw'
import hinataStyles from '../assets/themes/hinata.theme.css?raw'
import hakuStyles from '../assets/themes/haku.theme.css?raw'
import fujihanaStyles from '../assets/themes/fujihana.theme.css?raw'
import animeStyles from '../assets/themes/anime.css?raw'
import bleachStyles from '../assets/themes/bleach.theme.css?raw'
import inuyashaStyles from '../assets/themes/inuyasha.theme.css?raw'
import tempestStyles from '../assets/themes/tempest.theme.css?raw'
import erenStyles from '../assets/themes/eren.theme.css?raw'
import dorothyStyles from '../assets/themes/dorothy.theme.css?raw'
import marStyles from '../assets/themes/mar-heaven.theme.css?raw'
import sixPathsStyles from '../assets/themes/six-paths.theme.css?raw'
import madaraStyles from '../assets/themes/madara.theme.css?raw'
import geassStyles from '../assets/themes/code-geass.theme.css?raw'
import parasyteStyles from '../assets/themes/parasyte.theme.css?raw'
import titanStyles from '../assets/themes/attack-on-titan.theme.css?raw'
import sidebarStyles from '../assets/themes/sidebar.css?inline'
import coverStyles from '../assets/themes/covers.css?inline'
import { coverImages, coverRules, hasCovers, readPlan } from '../themeCovers/library'

const folio = (base: string, ...styles: string[]): string => [base, folioStyles, ...styles].join('\n')
const arcFolio = (base: string, styles: string) => folio(base, afterSchoolStyles, arcFolioStyles, styles)

const builtinStyles: Record<string, (css?: string) => string> = {
  light: () => lightTheme,
  [pineInkTheme.id]: (css = pineInkStyles) => lightTheme + '\n' + css,
  [violetDiaryTheme.id]: (css = violetDiaryStyles) => rosePineMoon() + '\n' + css,
  'begonia-letter': (css = begoniaLetterStyles) => folio(lightTheme, css),
  'airmail': (css = airmailStyles) => folio(lightTheme, css),
  'sakura-breeze': (css = sakuraBreezeStyles) => folio(lightTheme, css),
  'moonlit-sakura': (css = moonlitSakuraStyles) => folio(lightTheme, illustratedFolioStyles, css),
  'planetary-atlas': (css = planetaryAtlasStyles) => folio(lightTheme, illustratedFolioStyles, css),
  'konoha-dawn': (css = konohaDawnStyles) => folio(lightTheme, shinobiStyles, css),
  'konoha-scroll': (css = konohaScrollStyles) => folio(lightTheme, css),
  'gear-fourth': (css = gearFourthStyles) => folio(dark(), afterSchoolStyles, css),
  'eight-gates': (css = eightGatesStyles) => folio(dark(), css),
  'night-orbit': (css = nightOrbitStyles) => folio(dark(), css),
  'grand-theatre': (css = grandTheatreStyles) => folio(dark(), css),
  'celestial-planet': (css = celestialPlanetStyles) => folio(dark(), css),
  'spiral-galaxy': (css = spiralGalaxyStyles) => folio(dark(), css),
  'akatsuki-night': (css = akatsukiNightStyles) => folio(dark(), shinobiStyles, css),
  'spiral-night': (css = spiralNightStyles) => folio(dark(), illustratedFolioStyles, css),
  'zodiac-cosmos': (css = zodiacCosmosStyles) => folio(dark(), css),
  'akatsuki-moon': (css = akatsukiMoonStyles) => folio(dark(), css),
  shisui: (css = shisuiStyles) => folio(dark(), afterSchoolStyles, css),
  itachi: (css = itachiStyles) => folio(dark(), css),
  'valley-rift': (css = valleyRiftStyles) => folio(lightTheme, valleyStyles, css),
  'valley-reunion': (css = valleyReunionStyles) => folio(dark(), valleyStyles, css),
  'valley-scar': (css = valleyScarStyles) => folio(dark(), css),
  'shonan-summer': (css = shonanSummerStyles) => folio(lightTheme, afterSchoolStyles, css),
  'marineford-embers': (css = marinefordEmbersStyles) => arcFolio(lightTheme, css),
  'huo-linger': (css = huoLingerStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'seven-gods': (css = sevenGodsStyles) => arcFolio(dark(), css),
  monv: (css = monvStyles) => folio(dark(), afterSchoolStyles, css),
  'rain-bells': (css = rainBellsStyles) => arcFolio(dark(), css),
  'namek-awakening': (css = namekAwakeningStyles) => arcFolio(lightTheme, css),
  'kikyo-starlight': (css = kikyoStarlightStyles) => arcFolio(dark(), css),
  'tianya-dance': (css = tianyaDanceStyles) => arcFolio(lightTheme, css),
  youji: (css = youjiStyles) => folio(dark(), css),
  'august-story': (css = augustStoryStyles) => folio(lightTheme, afterSchoolStyles, css),
  'merry-voyage': (css = merryVoyageStyles) => folio(lightTheme, afterSchoolStyles, css),
  'xianni-teng': (css = xianniTengStyles) => folio(dark(), afterSchoolStyles, xianniStyles, css),
  'xianni-heaven': (css = xianniHeavenStyles) => folio(lightTheme, afterSchoolStyles, xianniStyles, css),
  'xianni-danxin': (css = danxinStyles) => folio(dark(), afterSchoolStyles, xianniStyles, css),
  'xianni-moon': (css = xianniMoonStyles) => folio(dark(), afterSchoolStyles, xianniStyles, css),
  jujutsu: (css = jujutsuStyles) => folio(dark(), afterSchoolStyles, css),
  berserk: (css = berserkStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'huang-tiandi': (css = huangStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'willow-god': (css = willowStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'shi-yi': (css = shiYiStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'double-pupils': (css = doublePupilsStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'twin-shi': (css = twinShiStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'sand-bone': (css = sandBoneStyles) => folio(lightTheme, afterSchoolStyles, animeStyles, css),
  kimimaro: (css = kimimaroStyles) => folio(lightTheme, afterSchoolStyles, css),
  shanks: (css = shanksStyles) => folio(dark(), afterSchoolStyles, css),
  bijuu: (css = bijuuStyles) => folio(dark(), afterSchoolStyles, css),
  'moon-lions': (css = moonLionsStyles) => folio(dark(), afterSchoolStyles, css),
  hinata: (css = hinataStyles) => folio(lightTheme, afterSchoolStyles, css),
  haku: (css = hakuStyles) => folio(lightTheme, afterSchoolStyles, css),
  fujihana: (css = fujihanaStyles) => folio(dark(), afterSchoolStyles, css),
  tempest: (css = tempestStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  eren: (css = erenStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  dorothy: (css = dorothyStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'mar-heaven': (css = marStyles) => folio(lightTheme, afterSchoolStyles, animeStyles, css),
  parasyte: (css = parasyteStyles) => folio(lightTheme, afterSchoolStyles, animeStyles, css),
  'six-paths': (css = sixPathsStyles) => folio(dark(), css),
  madara: (css = madaraStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  'code-geass': (css = geassStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  bleach: (css = bleachStyles) => folio(dark(), afterSchoolStyles, animeStyles, css),
  inuyasha: (css = inuyashaStyles) => folio(lightTheme, afterSchoolStyles, animeStyles, css),
  'attack-on-titan': (css = titanStyles) => folio(lightTheme, afterSchoolStyles, animeStyles, css),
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
  let source = pack?.css
  // Installed packs keep their original CSS until the user accepts an update.
  if (source && (base === 'jujutsu' || base === 'valley-scar')) {
    const selector = `body[data-sidebar-motion='${base}']`
    source = source
      .replaceAll(`body:has([data-motion-theme='${base}'] .am-air)`, selector)
      .replaceAll(`body:has([data-motion-theme='${base}'][data-motion-paused])`, selector + '[data-sidebar-paused]')
  }
  const styles = builtinStyles[base]?.(source) ?? lightTheme
  const css = isFeaturedTheme(base) ? embedFeaturedMedia(styles, pack?.media) : styles
  return hasCovers(base) ? [css, coverStyles, coverRules(readPlan(null, base), [], base)].join('\n') : css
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
  'konoha-dawn': 44,
  'konoha-scroll': 45,
  'violet-diary': 95,
  'night-orbit': 78,
  'celestial-planet': 75,
  'akatsuki-night': 45,
  itachi: 76,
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
  ready?: Promise<void>
}

const applied = new WeakMap<HTMLStyleElement, AppliedTheme>()
let active: HTMLStyleElement | undefined

onFeaturedUpdate(id => {
  if (!active?.isConnected) return
  const sheet = active
  const state = applied.get(sheet)
  if (state?.base !== id) return
  state.art?.remove()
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
  previous?.art?.remove()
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
    if (!pack || !hasCovers(base)) return
    const side = pack.media['anime/' + base + '-side.webp']
    const images = coverImages(base, pack.media, singleCover)
    const motion = base === 'kimimaro' ? embedFeaturedMedia(poses, pack.media, 'themeMotion/') : ''
    const art = document.createElement('style')
    art.dataset.themeArt = ''
    art.media = sheet.media
    art.textContent = images + motion + (side ? ':root{--scene-side:url("' + side + '")}' : '')
    sheet.after(art)
    state.art = art
  }

  const pack = cachedPack(base)
  paint(pack)
  if (!pack && isFeaturedTheme(base)) {
    state.ready = featuredPack(base).then(paint).catch(() => {
      if (applied.get(sheet) === state) applied.delete(sheet)
    })
  }
}
