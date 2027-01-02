import { escapeHTML, renderCodeBlockLines, type IMuyaOptions } from '@muyajs/core'
import blockCss from '@muyajs/core/assets/styles/blockSyntax.css?inline'
import editorCss from '@muyajs/core/assets/styles/index.css?inline'
import compactCss from '@muyajs/core/assets/styles/compactBlocks.css?inline'
import prismCss from '@muyajs/core/assets/styles/prismjs/light.theme.css?inline'
import baseCss from '@/assets/styles/index.css?inline'
import pngCss from '@/assets/styles/pngExport.css?inline'
import { DEFAULT_EDITOR_FONT_FAMILY } from '@/editorStyleConfig'
import { capturePdfEditorTheme } from './pdfEditorTheme'

interface CodeBlockLayout {
  width: number
  language: string
  classes: string[]
  useThemeFont: boolean
}

const rootVariables = baseCss.match(/:root\s*\{[^}]*\}/)?.[0] ?? ''
// The capture window loads a temporary file even when Vite serves the editor's fonts.
const editorStyles = editorCss.replace(/url\((['"]?)\/@fs\/+/g, 'url($1file:///')

export async function codeBlockImageHtml(text: string, info: string, options: IMuyaOptions, layout: CodeBlockLayout): Promise<string> {
  const theme = capturePdfEditorTheme(layout.useThemeFont)
  const { title, lines } = await renderCodeBlockLines(text, info, options)
  const css = `${blockCss}
    ${editorStyles}
    ${compactCss}
    ${prismCss}
    ${rootVariables}
    .mu-editor {
      --mu-font-family: ${options.editorFontFamily || DEFAULT_EDITOR_FONT_FAMILY};
      --mu-font-size: ${options.fontSize}px;
      --mu-line-height: ${options.lineHeight};
      --mu-code-font-size: ${options.codeFontSize ? `${options.codeFontSize}px` : '90%'};
      --mu-code-font-family: ${options.codeFontFamily || 'var(--mu-default-code-font-family)'};
    }
    ${theme?.css ?? ''}
    ${pngCss}
    body.code-image { --block-width: ${layout.width}px; }`
  const caption = title ? `<span class="mu-code-block-title">${escapeHTML(title)}</span>` : ''
  const content = `<code class="mu-code"><span class="mu-content mu-codeblock-content">${lines}</span></code>`
  const editorClass = `mu-editor${options.wrapCodeBlocks ? ' mu-code-wrap' : ''}${options.readOnly ? ' mu-read-only' : ''}`
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css.replace(/<(?=\/style)/gi, '\\3c ')}</style></head>
<body class="code-image${theme?.dark ? ' dark' : ''}">
  <div class="editor-wrapper${layout.useThemeFont ? ' use-theme-font' : ''}"><div class="${editorClass}">
    <div class="mu-container">
      <pre class="mu-code-block mu-code-panel ${layout.classes.join(' ')}" data-reading-language="${escapeHTML(layout.language)}">${caption}${content}</pre>
    </div>
  </div></div>
</body></html>`
}
