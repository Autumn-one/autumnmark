import { themePlugin } from '@shared/themePlugin'
import type { FeaturedPack } from '@shared/featuredPack'
import { cachedPack, featuredPack, onFeaturedUpdate } from './featuredPacks'
import { hasFeaturedPack, pineInkTheme, violetDiaryTheme } from 'common/theme'
import { hasCovers } from '../themeCovers/library'
import lightTheme from '../assets/themes/light.theme.css?inline'
import moon from '../assets/themes/rose-pine-moon.theme.css?inline'
import moonPrism from '../assets/themes/prismjs/rose-pine-moon.theme.css?inline'
import pineInkStyles from '../assets/themes/pine-ink.theme.css?raw'
import violetDiaryStyles from '../assets/themes/violet-diary.theme.css?raw'
import sidebarStyles from '../assets/themes/sidebar.css?inline'

export const baseStyles: Record<string, (css?: string) => string> = {
  [pineInkTheme.id]: (css = pineInkStyles) => lightTheme + '\n' + css,
  [violetDiaryTheme.id]: (css = violetDiaryStyles) => moon + '\n' + moonPrism + '\n' + css
}

type ThemeCss = (base: string, pack?: FeaturedPack) => string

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
  if (!hasFeaturedPack(base)) return ''
  const landscape = !hasCovers(base) && landscapes[`../../../../static/theme-preview/featured/${base}.svg`]
  const art = landscape ? `--sidebar-landscape:url("${landscape}");` : ''
  const focus = themePlugin(base)?.options.sidebar ?? sidebarFocus[base] ?? (landscape ? 50 : 76)
  return `${sidebarStyles}\n:root{${art}--sidebar-focus:${focus}%}`
}

interface AppliedTheme {
  base: string
  overrides: string
  singleCover: boolean
  css: ThemeCss
  activated: boolean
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
  paintThemeSheet(sheet, id, state.overrides, state.singleCover, state.css, state.activated)
})

export function pendingTheme() {
  return active ? applied.get(active)?.ready : undefined
}

export function paintThemeSheet(
  sheet: HTMLStyleElement, base: string, overrides: string, singleCover: boolean, css: ThemeCss, activated: boolean
): void {
  active = sheet
  const previous = applied.get(sheet)
  if (previous?.base === base && previous.overrides === overrides && previous.singleCover === singleCover &&
    previous.activated === activated && previous.css === css) return
  const state: AppliedTheme = { base, overrides, singleCover, css, activated }
  applied.set(sheet, state)

  function paint(pack?: FeaturedPack) {
    if (applied.get(sheet) !== state) return
    if (!sheet.isConnected) {
      applied.delete(sheet)
      return
    }
    const css = [sidebarCss(base), state.css(base, pack), overrides].join('\n')
    if (sheet.textContent !== css) sheet.replaceChildren(css)
  }

  const pack = cachedPack(base)
  paint(pack)
  if (activated && !pack && hasFeaturedPack(base)) {
    state.ready = featuredPack(base).then(paint).catch(() => {
      if (applied.get(sheet) === state) applied.delete(sheet)
    })
  }
}
