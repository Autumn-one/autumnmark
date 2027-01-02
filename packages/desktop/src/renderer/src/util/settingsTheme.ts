import { themeBaseId, type GlassColors } from 'common/theme'
import { embedFeaturedMedia, type FeaturedPack } from '@shared/featuredPack'
import { localThemeList, type LocalTheme } from '@shared/localTheme'
import { localThemeCss } from '@shared/themeOverrides'
import { THEME_STYLE_ID } from '../config'
import { ornamentCss } from '../themeOrnaments'
import light from '../assets/themes/light.theme.css?inline'
import dark from '../assets/themes/dark.theme.css?inline'
import darkPrism from '../assets/themes/prismjs/dark.theme.css?inline'
import { themeAppearance } from './glass'
import { baseStyles, paintThemeSheet } from './themeSheet'

// Avoid parsing the gallery, embedded glass artwork and alternate palettes on
// every settings launch. Custom themes still use the same base and overrides.
function commonCss(base: string, pack?: FeaturedPack) {
  if (base === 'light') return light
  if (base === 'dark') return dark + '\n' + darkPrism
  return embedFeaturedMedia(baseStyles[base](pack?.css), pack?.media) + '\n' + ornamentCss(base)
}

let fullPalette: typeof commonCss | undefined
export function prepareSettingsTheme(id: string) {
  const base = themeBaseId(id)
  if (base === 'light' || base === 'dark' || Object.hasOwn(baseStyles, base) || fullPalette) return
  return import('./builtinTheme').then(module => { fullPalette = module.builtinThemeCss })
}

let generation = 0
export async function applySettingsTheme(id: string, library: LocalTheme[], colors: GlassColors, activated: boolean) {
  const ticket = ++generation
  const pending = prepareSettingsTheme(id)
  if (pending) await pending
  if (ticket !== generation) return
  const { base, css, dark } = themeAppearance(id, colors)
  const local = localThemeList(library).find(item => item.id === id)
  let sheet = document.querySelector<HTMLStyleElement>(`#${THEME_STYLE_ID}`)
  if (!sheet) {
    sheet = document.createElement('style')
    sheet.id = THEME_STYLE_ID
    sheet.media = 'not print'
    document.head.appendChild(sheet)
  }
  paintThemeSheet(sheet, base, css || localThemeCss(local), false, fullPalette ?? commonCss, activated)
  document.body.classList.toggle('dark', dark)
}
