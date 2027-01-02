import editorStyle from '@muyajs/core/assets/styles/index.css?inline'
import blockStyle from '@muyajs/core/assets/styles/blockSyntax.css?inline'
import inlineStyle from '@muyajs/core/assets/styles/inlineSyntax.css?inline'
import baseStyle from '@/assets/styles/index.css?inline'
import { getThemeBackgroundColor, glassTheme, type GlassColors } from 'common/theme'
import { themeAppearance } from '@/util/glass'
import type { LocalTheme } from '@shared/localTheme'
import { localThemeCss } from '@shared/themeOverrides'
import { observePlugins } from '@shared/themePlugin'
import { builtinThemeCss } from '@/util/builtinTheme'

const escapeStyleContent = (css: string): string => css.replace(/<(?=\/style\b)/gi, '\\3c ')

const htmlEscapes: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\'': '&#39;'
}

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, ch => htmlEscapes[ch])

const swatchBaseStyle = `
html, body { margin: 0; height: 100%; overflow: hidden; }
html body { color: var(--editorColor); background: var(--editorBgColor) !important; }
.swatch { display: grid; place-items: center; height: 100%; font: 16px Georgia, serif; }
`

const thumbnailStyle = `
html, body { overflow: hidden; }
html body { color: var(--editorColor); background: var(--editorBgColor) !important; }
.swatch { display: grid; place-items: center; height: 100%; font: 16px Georgia, serif; }
.mu-editor { --mu-font-size: 16px; --mu-line-height: 1.4; zoom: var(--themeThumbnailZoom, 0.66); }
.mu-container { max-width: none; padding: 12px 15px; }
.mu-container > :is(h1, p, blockquote), .mu-container blockquote > p {
  margin-block: 0 6px !important;
}
.mu-container > h1 { padding-block: var(--themeThumbnailTitlePadding, 0.2em) !important; }
.mu-container > h1 > .mu-content {
  display: block;
  max-height: 2lh;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: var(--themeThumbnailTitleWrap, nowrap) !important;
}
.mu-container > blockquote { padding-block: 3px !important; }
.mu-container blockquote > p { margin-block-end: 0 !important; }
.mu-container > .mu-table { margin: 0 0 6px; padding: 0; overflow: hidden; }
.mu-container .mu-table-inner { margin: 0; }
.mu-container .mu-table-inner :is(th, td) { padding-block: 3px; }
`

// Thumbnails render dozens of isolated frames at once; omitting @font-face avoids
// re-loading 16 bundled font faces inside every frame without changing theme colors.
const editorStyleForThumbnails = editorStyle.replace(/@font-face\s*\{[^}]*\}/g, '')
const sharedThumbnailStyle = escapeStyleContent(
  [blockStyle, inlineStyle, editorStyleForThumbnails, baseStyle, thumbnailStyle].join('\n')
)
const rootVariables = baseStyle.match(/:root\s*\{[^}]*\}/)?.[0] ?? ''
const sharedSwatchStyle = escapeStyleContent([rootVariables, swatchBaseStyle].join('\n'))

const documentHead = `<!doctype html><html><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src 'self' data:; img-src data:">
    <style>`

const maxCachedDocuments = 160
const builtinCssCache = new Map<string, string>()
const documentCache = new Map<string, string>()
const sampleMarkupCache = new Map<string, string>()

observePlugins(() => {
  builtinCssCache.clear()
  documentCache.clear()
})

function cachedBuiltinCss(base: string): string {
  const hit = builtinCssCache.get(base)
  if (hit !== undefined) return hit
  const css = escapeStyleContent(builtinThemeCss(base))
  builtinCssCache.set(base, css)
  return css
}

export function themeThumbnailSample(t: (key: string) => string, locale: string): string {
  const cached = sampleMarkupCache.get(locale)
  if (cached !== undefined) return cached
  const text = (key: string): string => escapeHtml(t(`preferences.theme.sample.${key}`))
  const markup = `
  <main class="use-theme-font">
    <div id="editor" class="mu-editor mu-read-only">
      <div class="mu-container">
        <h1 class="mu-atx-heading"><span class="mu-content">${text('title')}</span></h1>
        <blockquote class="mu-block-quote">
          <p class="mu-paragraph">${text('quote')}</p>
        </blockquote>
        <figure class="mu-table">
          <table class="mu-table-inner">
            <thead>
              <tr class="mu-table-row">
                <th class="mu-table-cell">${text('section')}</th>
                <th class="mu-table-cell">${text('status')}</th>
              </tr>
            </thead>
            <tbody>
              <tr class="mu-table-row">
                <td class="mu-table-cell"><a class="mu-inline-rule" href="#">${text('intro')}</a></td>
                <td class="mu-table-cell">${text('draft')}</td>
              </tr>
            </tbody>
          </table>
        </figure>
        <p class="mu-paragraph"><code class="mu-inline-rule">${text('code')}</code></p>
      </div>
    </div>
  </main>`
  sampleMarkupCache.set(locale, markup)
  return markup
}

/** Immediate solid backdrop matching the theme paper before the thumbnail iframe paints. */
export function themeThumbnailBackdrop(id: string, local?: LocalTheme, colors?: GlassColors): string {
  if (local?.values.background) return local.values.background
  const target = local?.id ?? id
  const glass = glassTheme(target, colors)
  if (glass) return glass.background
  return getThemeBackgroundColor(local?.base ?? id)
}

export function themeThumbnailDocument(id: string, local?: LocalTheme, sample?: string, colors?: GlassColors): string {
  const { base, dark, css } = themeAppearance(local?.id ?? id, colors)
  const override = css || localThemeCss(local)
  const mode = sample === undefined ? 's' : 'c'
  const key = `${mode}\0${base}\0${dark ? '1' : '0'}\0${override}\0${sample ?? ''}`
  const hit = documentCache.get(key)
  if (hit !== undefined) {
    documentCache.delete(key)
    documentCache.set(key, hit)
    return hit
  }

  const shared = sample === undefined ? sharedSwatchStyle : sharedThumbnailStyle
  const escapedOverride = override ? '\n' + escapeStyleContent(override) : ''
  const content = sample ?? '<span class="swatch">Aa</span>'
  const doc = `${documentHead}${shared}\n${cachedBuiltinCss(base)}${escapedOverride}</style></head><body class="${dark ? 'dark' : ''}">${content}</body></html>`

  documentCache.set(key, doc)
  if (documentCache.size > maxCachedDocuments) {
    const oldest = documentCache.keys().next().value
    if (oldest !== undefined) documentCache.delete(oldest)
  }
  return doc
}
