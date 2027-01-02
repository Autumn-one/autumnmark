// Desktop-side styled-HTML export wrapper for the @muyajs/core engine.
//
// The new engine (`@muyajs/core`) exposes `MarkdownToHtml(md, muya).generate()`
// which produces a full standalone HTML document (markdown rendered, diagrams
// rasterised, github-markdown-css + katex + prism linked, plus the engine
// export stylesheet). It has NO equivalent of the legacy muyajs
// `exportStyledHTML`, which additionally injected a table-of-contents at the
// `[TOC]` marker and wrapped the article in a header/footer page table for PDF
// / print. This helper reproduces that desktop-specific behaviour on top of the
// engine output so the export result stays equivalent to the legacy engine.

import type { IMuyaOptions } from '@muyajs/core'
import { MarkdownToHtml } from '@muyajs/core'
import { sanitize, EXPORT_DOMPURIFY_CONFIG } from './dompurify'
import { resolveLocalLinkHref } from './resolveLinkHref'
import { getHtmlToc } from './pdf'
import { expandDrawingPreviews } from '@/services/drawingPreviews'
import type { ExportStyledHtmlOptions, HeaderFooterPart } from '@shared/types/pdfExport'
import { applyPdfEditorClasses, getPdfEditorThemeCss } from './pdfEditorTheme'
import htmlScreenCss from '@/assets/styles/htmlExport.css?inline'
import pngCss from '@/assets/styles/pngExport.css?inline'
import tabScript from './exportTabs.js?raw'
import stepScript from './exportSteps.js?raw'
import spoilerScript from './exportSpoilers.js?raw'
import galleryScript from '@muyajs/core/utils/gallery.js?raw'
import compareScript from '@muyajs/core/utils/compare.js?raw'
import chartDataScript from '@muyajs/core/utils/chartData.js?raw'
import chartPlotScript from '@muyajs/core/utils/chartPlot.js?raw'
import chartControlsScript from '@muyajs/core/utils/chartControls.js?raw'
import quizScript from '@muyajs/core/utils/quiz.js?raw'

export type { HeaderFooterPart } from '@shared/types/pdfExport'

// Derived from legacy muyajs `headerFooterStyle.css` for the exported page table.
const HEADER_FOOTER_CSS = `
:root { --footerHeaderBorderColor: #1c1c1c; }
table.page-container { width: 100%; border-collapse: collapse; }
table.page-container > tbody,
table.page-container > tbody > tr,
table.page-container > tbody > tr > td { display: block; width: 100vw; }
table.page-container > tbody > tr > td { overflow-wrap: anywhere; }
table.page-container > thead { display: table-header-group; }
table.page-container > tfoot { display: table-footer-group; }
.page-header .hf-container,
.page-footer-fake .hf-container,
.page-footer .hf-container { display: flex; justify-content: space-between; font-size: 0.75em; font-weight: 400; }
.hf-container { font-family: "Noto Music", "Noto Sans Math", "Open Sans", sans-serif; }
.page-header { display: table-header-group; }
.page-header .hf-container { margin-bottom: 16px; }
.page-header.styled .hf-container { padding-bottom: 1px; border-bottom: 1px solid var(--footerHeaderBorderColor); }
.page-header .hf-container > div { flex: 1; max-height: 100px; overflow: hidden; }
.page-header .header-content-left { text-align: left; margin-right: 4px; }
.page-header .header-content { text-align: center; }
.page-header .header-content-right { text-align: right; margin-left: 4px; }
.page-header.single .header-content-left,
.page-header.single .header-content-right { display: none; }
.page-footer-fake { display: table-footer-group; }
.page-footer-fake .hf-container { margin-top: 16px; visibility: hidden; }
.page-footer { position: fixed; bottom: 0; left: 0; right: 0; }
.page-footer.styled .hf-container { padding-top: 1px; border-top: 1px solid var(--footerHeaderBorderColor); }
.page-footer .hf-container > div { flex: 1; white-space: nowrap; overflow: hidden; }
.page-footer .footer-content-left { text-align: left; margin-right: 14px; }
.page-footer .footer-content { text-align: center; }
.page-footer .footer-content-right { text-align: right; margin-left: 14px; }
.page-footer.single .footer-content-left,
.page-footer.single .footer-content-right { display: none; }
`

const HF_TABLE_START = '<table class="page-container">'
const HF_TABLE_END = '</table>'
const HF_TABLE_FOOTER = `<tfoot class="page-footer-fake"><tr><td>
  <div class="hf-container">&nbsp;</div>
</td></tr></tfoot>`

const styledClass = (value: boolean | undefined): string => {
  if (value === undefined) return ''
  return value ? ' styled' : ' simple'
}

// Header/footer left/center/right are user-supplied, so sanitize them here.
// The article body is NOT sanitized again (it was already sanitized by the
// engine during render); re-sanitizing it strips diagram <foreignObject>
// labels and drops mermaid content from the export (#3359).
const hf = (value: string): string => sanitize(value, EXPORT_DOMPURIFY_CONFIG) as string

const createTableHeader = (header: HeaderFooterPart, headerFooterStyled?: boolean): string => {
  const { type, left = '', center = '', right = '' } = header
  const headerClass = `page-header ${(type === 1 ? 'single' : '') + styledClass(headerFooterStyled)}`
    .replace(/\s+/g, ' ')
    .trim()
  return `<thead class="${headerClass}"><tr><th>
  <div class="hf-container">
    <div class="header-content-left">${hf(left)}</div>
    <div class="header-content">${hf(center)}</div>
    <div class="header-content-right">${hf(right)}</div>
  </div>
</th></tr></thead>`
}

const createRealFooter = (footer: HeaderFooterPart, headerFooterStyled?: boolean): string => {
  const { type, left = '', center = '', right = '' } = footer
  const footerClass = `page-footer ${(type === 1 ? 'single' : '') + styledClass(headerFooterStyled)}`
    .replace(/\s+/g, ' ')
    .trim()
  return `<div class="${footerClass}">
  <div class="hf-container">
    <div class="footer-content-left">${hf(left)}</div>
    <div class="footer-content">${hf(center)}</div>
    <div class="footer-content-right">${hf(right)}</div>
  </div>
</div>`
}

const createTableBody = (article: string): string =>
  `<tbody><tr><td>
  <div class="main-container">
    ${article}
  </div>
</td></tr></tbody>`

// Match the `href="…"` of an <a> tag in the (already sanitized, double-quoted)
// engine output, so relative local links can be rewritten to absolute `file://`
// URLs. A string rewrite avoids re-serializing the whole article DOM (which
// holds rendered KaTeX / diagram SVG).
const ANCHOR_HREF_REG = /(<a\b[^>]*?\shref=")([^"]*)(")/gi

/**
 * Rewrite relative / absolute-local `<a href>` to absolute `file://` URLs so a
 * link to a local file still resolves after the saved document is moved out of
 * the source folder (#1688). Remote URLs, `mailto:`/`data:` schemes and in-page
 * fragment anchors are left untouched.
 */
const rewriteAnchorHrefs = (html: string): string =>
  html.replace(ANCHOR_HREF_REG, (match, pre: string, href: string, post: string) => {
    const resolved = resolveLocalLinkHref(href)
    return resolved === href ? match : `${pre}${resolved}${post}`
  })

function blankQuizSheets(article: string): string {
  if (!article.includes('class="mu-rich-group mu-quiz"')) return article
  const template = document.createElement('template')
  template.innerHTML = article
  for (const question of template.content.querySelectorAll('.mu-quiz > .mu-quiz-question')) {
    question.removeAttribute('data-quiz-key')
    question.querySelector(':scope > .mu-quiz-explanation')?.remove()
  }
  return template.innerHTML
}

export async function renderStyledArticleFragment(
  engine: { options: Partial<IMuyaOptions> }, markdown: string, options: ExportStyledHtmlOptions, first: boolean
): Promise<string> {
  const expanded = await expandDrawingPreviews(markdown, options.documentPath)
  const { html } = await new MarkdownToHtml(expanded, engine, !!options.editorTheme).renderHtmlWithHeadings(false, first, true)
  const article = html.slice('<article class="markdown-body">'.length, -'</article>'.length)
  return rewriteAnchorHrefs(blankQuizSheets(article))
}

export function replaceTocPlaceholder(root: ParentNode, createToc: () => string): void {
  let template: HTMLTemplateElement | undefined
  for (const paragraph of root.querySelectorAll('p')) {
    if (paragraph.childNodes.length !== 1 || paragraph.firstChild?.nodeType !== Node.TEXT_NODE) continue
    if (!/^\s*\[toc\]\s*$/i.test(paragraph.textContent ?? '') || paragraph.closest('code, pre, svg')) continue
    if (!template) {
      template = document.createElement('template')
      template.innerHTML = createToc()
    }
    paragraph.replaceWith(template.content.cloneNode(true))
  }
}

export const injectHtmlToc = (article: string, toc: string | (() => string)): string => {
  if (!toc || !/\[toc\]/i.test(article)) return article
  const template = document.createElement('template')
  template.innerHTML = article
  replaceTocPlaceholder(template.content, typeof toc === 'string' ? () => toc : toc)
  return template.innerHTML
}

function standaloneController(source: string, entry: string, selector: string): string {
  const script = source.replace(/^export (?=(?:function|const) )/gm, '')
  return `(() => {\n${script}\nfor (const group of document.querySelectorAll('article.markdown-body div.mu-rich-group.${selector}')) ${entry}(group)\n})()`
}

/**
 * Build a styled, standalone HTML document equivalent to legacy muyajs
 * `exportStyledHTML`. Renders markdown through the new engine, injects the TOC
 * at the `[TOC]` marker, and — when a header/footer is supplied — wraps the
 * article in the page-container table for paged PDF / print export.
 */
export const exportStyledHTML = async(
  muya: { options: Partial<IMuyaOptions> },
  markdown: string,
  options: ExportStyledHtmlOptions = {}
): Promise<string> => {
  const { title = '', tocOptions = { tocIncludeTopHeading: true }, header, footer, headerFooterStyled, dir, editorTheme } = options
  let { extraCss = '' } = options

  const standalone = options.printOptimization === false && !options.staticScreen
  if (standalone || options.staticScreen) {
    const width = options.editorLineWidth ?? ''
    const lineWidth = /^[1-9]\d*(?:px|ch|%)$/.test(width) ? width : '100%'
    extraCss = `:root{--export-line-width:${lineWidth}}${htmlScreenCss}\n${extraCss}`
  }
  if (editorTheme) extraCss = getPdfEditorThemeCss(editorTheme, muya?.options ?? {}) + '\n' + extraCss
  if (options.staticScreen) extraCss += '\n' + pngCss
  const appendHeaderFooter = !!header || !!footer
  if (appendHeaderFooter) {
    extraCss = extraCss ? HEADER_FOOTER_CSS + extraCss : HEADER_FOOTER_CSS
  }

  // Render the engine's full HTML document. We re-extract its <article> body so
  // we can inject the TOC / header-footer, then re-emit the document shell.
  const expanded = await expandDrawingPreviews(markdown, options.documentPath)
  const { html: fullDoc, headings } = await new MarkdownToHtml(expanded, muya, !!editorTheme).generateWithHeadings({
    preserveTabGroups: standalone,
    title,
    extraCSS: extraCss,
    dir
  })

  const headEnd = fullDoc.lastIndexOf('</head>')
  const bodyStart = headEnd + '</head>'.length
  const articleOpening = /^\s*<body>\s*<article class="markdown-body">/.exec(fullDoc.slice(bodyStart))
  const articleEnd = fullDoc.lastIndexOf('</article>')
  if (headEnd === -1 || !articleOpening || articleEnd < bodyStart + articleOpening[0].length) {
    throw new Error('Missing export document body')
  }
  let article = fullDoc.slice(bodyStart + articleOpening[0].length, articleEnd)
  if (!standalone) article = blankQuizSheets(article)

  // The engine already resolved local images to file:// URLs while sanitizing.
  // Do the same for relative local links so they still resolve after the
  // document is moved out of the source folder (#1688).
  article = rewriteAnchorHrefs(article)

  const buildToc = () => getHtmlToc(headings, tocOptions)
  if (editorTheme && article) {
    const template = document.createElement('template')
    template.innerHTML = article
    applyPdfEditorClasses(template.content)
    replaceTocPlaceholder(template.content, buildToc)
    article = template.innerHTML
  } else {
    article = injectHtmlToc(article, buildToc)
  }

  const editorClass = `mu-editor${muya?.options?.wrapCodeBlocks ? ' mu-code-wrap' : ''}`
  let bodyHtml = editorTheme
    ? `<div class="editor-wrapper${editorTheme.useThemeFont ? ' use-theme-font' : ''}"><div class="${editorClass}"><article class="markdown-body mu-container">${article}</article></div></div>`
    : `<article class="markdown-body">${article}</article>`
  if (appendHeaderFooter) {
    let output = HF_TABLE_START
    if (header) output += createTableHeader(header, headerFooterStyled)
    if (footer) {
      output += HF_TABLE_FOOTER
      output = createRealFooter(footer, headerFooterStyled) + output
    }
    output += createTableBody(bodyHtml)
    output += HF_TABLE_END
    bodyHtml = output
  }

  const bodyClass = editorTheme ? ` class="pdf-editor-theme${editorTheme.dark ? ' dark' : ''}"` : ''
  const scripts: string[] = []
  if (standalone) {
    if (article.includes('class="mu-export-tabs"')) scripts.push(tabScript)
    if (article.includes('class="mu-rich-group mu-timeline mu-steps"')) scripts.push(stepScript)
    if (article.includes('class="mu-spoiler"')) scripts.push(spoilerScript)
    if (article.includes('class="mu-rich-group mu-quiz"')) {
      scripts.push(standaloneController(quizScript, 'mountQuiz', 'mu-quiz'))
    }
    if (article.includes('class="mu-rich-group mu-gallery ')) {
      scripts.push(standaloneController(galleryScript, 'mountGallery', 'mu-gallery'))
    }
    if (article.includes('class="mu-rich-group mu-compare"')) {
      scripts.push(standaloneController(compareScript, 'mountComparison', 'mu-compare'))
    }
    if (article.includes('class="mu-rich-group mu-chart ')) {
      const controls = chartControlsScript.replace(/^import\s+\{[\w,\s]+\}\s+from\s+['"]\.\/chart(?:Data|Plot)\.js['"];?[ \t]*\r?$/gm, '')
      const source = [chartDataScript, chartPlotScript, controls].join('\n')
      scripts.push(standaloneController(source, 'mountChart', 'mu-chart'))
    }
  }
  const scriptHtml = scripts.map(source => `\n<script>${source}</script>`).join('')
  return `${fullDoc.slice(0, bodyStart)}\n<body${bodyClass}>\n  ${bodyHtml}${scriptHtml}\n</body>\n</html>`
}
