import { describe, it, expect, beforeEach, vi } from 'vitest'

// `theme.ts` transitively imports `@/config`, whose first line reads
// `window.path.sep` at module-load time. Stub the preload `window.path` surface
// before the hoisted import runs.
vi.hoisted(() => {
  const w = globalThis as unknown as { window?: { path?: { sep: string } } }
  w.window ??= {}
  w.window.path ??= { sep: '/' }
})

import { addCommonStyle, addThemeStyle, setEditorWidth } from '@/util/theme'
import { builtinThemeCss, setThemeSheet } from '@/util/builtinTheme'
import * as packs from '@/util/featuredPacks'
import valley from '@/assets/themes/valley-rift.theme.css?raw'
import { capturePdfEditorTheme } from '@/util/pdfEditorTheme'
import { COMMON_STYLE_ID, DEFAULT_CODE_FONT_FAMILY, THEME_STYLE_ID } from '@/config'

const styleHtml = (id: string) =>
  (document.querySelector(`#${id}`) as HTMLStyleElement | null)?.innerHTML ?? ''

const styleCount = (id: string) => document.querySelectorAll(`#${id}`).length

describe('theme.ts style injection helpers', () => {
  beforeEach(() => {
    document.head.innerHTML = ''
    document.body.className = ''
  })

  it('reuses unchanged styles and keeps chapter art in the exported theme before custom CSS', async() => {
    vi.spyOn(packs, 'featuredPack').mockResolvedValueOnce({
      revision: 1, css: valley, media: { 'themeCovers/art/valley-rift-2.webp': 'data:image/webp;base64,AA==' }
    })
    addThemeStyle('valley-rift')
    const sheet = document.getElementById(THEME_STYLE_ID) as HTMLStyleElement
    const initial = sheet.firstChild
    const custom = document.createElement('style')
    custom.id = 'custom-styles'
    custom.textContent = ':root { --test-custom: red; }'
    document.head.append(custom)
    addThemeStyle('valley-rift')
    expect(sheet.firstChild).toBe(initial)
    await vi.waitFor(() => expect(document.head.querySelector('style[data-theme-art]')).toBeTruthy())
    const art = sheet.nextElementSibling as HTMLStyleElement
    expect(art.media).toBe('not print')
    expect(art.nextElementSibling).toBe(custom)
    const css = capturePdfEditorTheme(true)?.css ?? ''
    expect(css).toContain('--am-art-2:url(')
    expect(css.indexOf('--test-custom')).toBeGreaterThan(css.indexOf('--am-art-2:url('))
    setThemeSheet(sheet, 'valley-rift', ':root { --test-local: red; }')
    expect(sheet.textContent).toContain('--test-local')
    addThemeStyle('light')
    await vi.dynamicImportSettled()
    expect(document.head.querySelector('style[data-theme-art]')).toBeNull()
    expect(capturePdfEditorTheme(true)?.css).not.toContain('--am-art-2:url(')
  })

  it.each(['jujutsu', 'valley-scar'])('keeps cached %s sidebar rules off document-wide :has selectors', base => {
    const css = `body:has([data-motion-theme='${base}'] .am-air) .theme-sidebar::after { content: ''; }
      body:has([data-motion-theme='${base}'][data-motion-paused]) .theme-sidebar::after { animation-play-state: paused; }`
    const sheet = builtinThemeCss(base, { css, media: {}, revision: 2 })
    expect(sheet).not.toMatch(/(?:body|:root):has\(/)
    expect(sheet).toContain(`body[data-sidebar-motion='${base}'] .theme-sidebar::after`)
    expect(sheet).toContain(`body[data-sidebar-motion='${base}'][data-sidebar-paused]`)
  })

  describe('addCommonStyle', () => {
    it('uses the built-in code fonts when no custom font is selected', () => {
      addCommonStyle({ codeFontFamily: '', codeFontSize: 14 })
      const css = styleHtml(COMMON_STYLE_ID)
      expect(css).toContain(`font-family: ${DEFAULT_CODE_FONT_FAMILY};`)
      expect(css).not.toContain('font-family: ,')
    })
    it('injects code font-family/size onto the .CodeMirror selector', () => {
      addCommonStyle({ codeFontFamily: 'Courier New', codeFontSize: 24 })

      const css = styleHtml(COMMON_STYLE_ID)
      expect(css).toContain('.CodeMirror')
      expect(css).not.toContain('.mu-code-block')
      expect(css).toContain(`font-family: Courier New, ${DEFAULT_CODE_FONT_FAMILY};`)
      expect(css).toContain('font-size: 24px;')
    })

    it('targets only .CodeMirror (no legacy ag-* or mu-code-block classes)', () => {
      addCommonStyle({ codeFontFamily: 'Courier New', codeFontSize: 14 })

      const css = styleHtml(COMMON_STYLE_ID)
      expect(css).toContain('.CodeMirror')
      expect(css).not.toContain('.ag-code-block')
      expect(css).not.toContain('.mu-code-block')
    })

    it('prepends the webkit scrollbar hide rule when hideScrollbar is true', () => {
      addCommonStyle({ codeFontFamily: 'Courier New', codeFontSize: 14, hideScrollbar: true })

      expect(styleHtml(COMMON_STYLE_ID)).toContain('::-webkit-scrollbar {display: none;}')
    })

    it('omits the scrollbar rule when hideScrollbar is false', () => {
      addCommonStyle({ codeFontFamily: 'Courier New', codeFontSize: 14, hideScrollbar: false })

      expect(styleHtml(COMMON_STYLE_ID)).not.toContain('::-webkit-scrollbar')
    })

    it('reuses a single style element across calls (replaces, never appends)', () => {
      addCommonStyle({ codeFontFamily: 'Courier New', codeFontSize: 14 })
      addCommonStyle({ codeFontFamily: 'Fira Code', codeFontSize: 18 })

      expect(styleCount(COMMON_STYLE_ID)).toBe(1)
      const css = styleHtml(COMMON_STYLE_ID)
      expect(css).toContain(`font-family: Fira Code, ${DEFAULT_CODE_FONT_FAMILY};`)
      expect(css).toContain('font-size: 18px;')
      expect(css).not.toContain('Courier New')
      expect(css).not.toContain('font-size: 14px;')
    })
  })

  describe('setEditorWidth', () => {
    const WIDTH_STYLE_ID = 'editor-width'

    it.each(['60ch', '800px', '50%'])(
      'writes a calc() override for the valid value %s',
      (value) => {
        setEditorWidth(value)

        expect(styleHtml(WIDTH_STYLE_ID)).toBe(
          `:root { --editorAreaWidth: calc(100px + ${value}); --editor-area-width: calc(100px + ${value}); }`
        )
      }
    )

    it('overrides the active @muyajs/core width variable, not only the legacy one', () => {
      // The WYSIWYG engine reads the kebab-case `--editor-area-width`
      // (`.mu-container` max-width); the legacy camelCase `--editorAreaWidth`
      // only reaches source mode. Both must be set or the preference is a no-op
      // on the default theme (issue #4828).
      setEditorWidth('60%')

      expect(styleHtml(WIDTH_STYLE_ID)).toContain('--editor-area-width: calc(100px + 60%);')
    })

    it('clears the override (empty innerHTML) for an empty string', () => {
      setEditorWidth('800px')
      setEditorWidth('')

      expect(styleHtml(WIDTH_STYLE_ID)).toBe('')
    })

    it.each(['abc', '10', '10em'])(
      'rejects the invalid value %s and writes nothing',
      (value) => {
        setEditorWidth(value)

        expect(styleHtml(WIDTH_STYLE_ID)).toBe('')
      }
    )

    it('reuses a single style element across calls', () => {
      setEditorWidth('60ch')
      setEditorWidth('50%')
      setEditorWidth('abc')

      expect(styleCount(WIDTH_STYLE_ID)).toBe(1)
      expect(styleHtml(WIDTH_STYLE_ID)).toBe('')
    })
  })
})
