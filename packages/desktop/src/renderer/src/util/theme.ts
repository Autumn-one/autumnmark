import {
  THEME_STYLE_ID,
  COMMON_STYLE_ID,
  DEFAULT_CODE_FONT_FAMILY,
  oneDarkThemes
} from '../config'
import { setThemeSheet } from './builtinTheme'
import { isLinux } from './index'

import type { GlassColors } from 'common/theme'
import { themeAppearance } from './glass'
import { localThemeList, type LocalTheme } from '@shared/localTheme'
import { localThemeCss } from '@shared/themeOverrides'
import type { Editor } from '@/codeMirror'

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const ORIGINAL_THEME = '#409EFF'

const getEmojiPickerPatch = (): string => {
  return isLinux
    ? '.mu-emoji-picker section .emoji-wrapper .item span { font-family: sans-serif, "Noto Color Emoji"; }'
    : ''
}



export const addThemeStyle = (id: string, library?: LocalTheme[], colors?: GlassColors): LocalTheme | undefined => {
  const { base: theme, dark, css } = themeAppearance(id, colors)
  const custom = localThemeList(library).find(item => item.id === id)
  const isCmOneDark = oneDarkThemes.includes(theme)
  const isCmRailscasts = !isCmOneDark && dark
  const isDarkTheme = isCmOneDark || isCmRailscasts
  let themeStyleEle = document.querySelector<HTMLStyleElement>(`#${THEME_STYLE_ID}`)
  if (!themeStyleEle) {
    themeStyleEle = document.createElement('style')
    themeStyleEle.id = THEME_STYLE_ID
    document.head.appendChild(themeStyleEle)
  }

  if (themeStyleEle.media !== 'not print') themeStyleEle.media = 'not print'
  setThemeSheet(themeStyleEle, theme, css || localThemeCss(custom))

  document.body.classList.toggle('dark', isDarkTheme)

  const sources = document.querySelectorAll<HTMLElement & { CodeMirror?: Editor }>('.source-code .CodeMirror')
  const sourceTheme = isCmOneDark ? 'one-dark' : isCmRailscasts ? 'railscasts' : 'default'
  for (const source of sources) {
    if (source.CodeMirror && source.CodeMirror.getOption('theme') !== sourceTheme) {
      source.CodeMirror.setOption('theme', sourceTheme)
    }
  }
  return custom
}

export const setEditorWidth = (value: string): void => {
  const EDITOR_WIDTH_STYLE_ID = 'editor-width'
  let result = ''
  if (value && /^[0-9]+(?:ch|px|%)$/.test(value)) {
    // Include 100px horizontal padding; both editor modes consume distinct width variables.
    const width = `calc(100px + ${value})`
    result = `:root { --editorAreaWidth: ${width}; --editor-area-width: ${width}; }`
  }
  let styleEle = document.querySelector(`#${EDITOR_WIDTH_STYLE_ID}`) as HTMLStyleElement | null
  if (!styleEle) {
    styleEle = document.createElement('style')
    styleEle.setAttribute('id', EDITOR_WIDTH_STYLE_ID)
    document.head.appendChild(styleEle)
  }

  styleEle.innerHTML = result
}

export interface CommonStyleOptions {
  codeFontFamily: string
  codeFontSize: number | string
  hideScrollbar?: boolean
  [key: string]: unknown
}

export const addCommonStyle = (options: CommonStyleOptions): void => {
  const { codeFontFamily, codeFontSize, hideScrollbar } = options
  const resolvedCodeFont = codeFontFamily ? `${codeFontFamily}, ${DEFAULT_CODE_FONT_FAMILY}` : DEFAULT_CODE_FONT_FAMILY
  let sheet = document.querySelector(`#${COMMON_STYLE_ID}`) as HTMLStyleElement | null
  if (!sheet) {
    sheet = document.createElement('style')
    sheet.id = COMMON_STYLE_ID
    document.head.appendChild(sheet)
  }

  let scrollbarStyle = ''
  if (hideScrollbar) {
    scrollbarStyle = '::-webkit-scrollbar {display: none;}'
  }

  sheet.innerHTML = `${scrollbarStyle}
.CodeMirror {
font-family: ${resolvedCodeFont};
font-size: ${codeFontSize}px;
}

${getEmojiPickerPatch()}
`
}

export interface CustomStyleOptions {
  customCss?: string
  [key: string]: unknown
}

export const addCustomStyle = (options: CustomStyleOptions): void => {
  const { customCss } = options
  if (!customCss) {
    document.querySelector('#custom-styles')?.remove()
    return
  }

  let customStyleEle = document.querySelector('#custom-styles') as HTMLStyleElement | null
  if (!customStyleEle) {
    customStyleEle = document.createElement('style')
    customStyleEle.id = 'custom-styles'
    document.head.appendChild(customStyleEle)
  }
  customStyleEle.innerHTML = customCss
}

export interface AddStylesOptions extends CommonStyleOptions {
  glassColors?: GlassColors
  localThemes?: LocalTheme[]
  theme: string
}

// Append common sheet and theme at the end of head - order is important.
export const addStyles = (options: AddStylesOptions): LocalTheme | undefined => {
  const { theme } = options
  const source = addThemeStyle(theme, options.localThemes, options.glassColors)
  addCommonStyle(options)
  return source
}
