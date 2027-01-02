import type { IMuyaOptions } from '@muyajs/core'
import type { ExportStyledHtmlOptions } from '@shared/types/pdfExport'
import { DEFAULT_EDITOR_FONT_FAMILY, THEME_STYLE_ID } from '@/editorStyleConfig'
import pdfEditorThemeCss from '@/assets/styles/pdfEditorTheme.css?inline'
import githubAlertCss from '@muyajs/core/assets/styles/githubAlerts.css?inline'

const CODE_BLOCK_THEME_STYLE_ID = 'code-block-theme-style'
const CUSTOM_STYLE_ID = 'custom-styles'

export function capturePdfEditorTheme(useThemeFont: boolean): ExportStyledHtmlOptions['editorTheme'] {
  const sheet = document.getElementById(THEME_STYLE_ID)
  const css = sheet?.textContent
  if (!css) return
  const art = sheet.nextElementSibling
  const coverCss = art?.matches('style[data-theme-art]') ? art.textContent : undefined
  const codeBlockCss = document.getElementById(CODE_BLOCK_THEME_STYLE_ID)?.textContent
  const customCss = document.getElementById(CUSTOM_STYLE_ID)?.textContent
  const combined = [css, coverCss, codeBlockCss, customCss].filter(Boolean).join('\n')
  return { css: combined, dark: document.body.classList.contains('dark'), useThemeFont }
}

export function getPdfEditorThemeCss(theme: NonNullable<ExportStyledHtmlOptions['editorTheme']>, options: Partial<IMuyaOptions>): string {
  const { fontSize = 16, lineHeight = 1.6, codeFontSize, editorFontFamily } = options
  const fontFamily = editorFontFamily || DEFAULT_EDITOR_FONT_FAMILY
  return `${pdfEditorThemeCss}
    ${githubAlertCss}
    body.pdf-editor-theme {
      --mu-font-family: "Noto Music", "Noto Sans Math", ${fontFamily};
      --mu-font-size: ${fontSize}px;
      --mu-line-height: ${lineHeight};
      --mu-code-font-size: ${codeFontSize ? `${codeFontSize}px` : '90%'};
    }
    ${theme.css}`
}

const RENDERED_MEDIA = '.katex, .mermaid, .vega-lite, .plantuml, .flowchart, .sequence, svg'

const FANCY_LIST_CLASS_RE = /^fancy-list-(decimal|lower-alpha|upper-alpha|lower-roman|upper-roman)(?:-(paren|parens))?$/

const BLOCK_CHILD_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DETAILS', 'DIALOG', 'DD', 'DIV', 'DL', 'DT',
  'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'HEADER', 'HGROUP', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'UL'
])

const proseClasses: [string, string][] = [
  ['p:not(.markdown-alert-title)', 'mu-paragraph'],
  ['h1, h2, h3, h4, h5, h6', 'mu-atx-heading'],
  ['blockquote', 'mu-block-quote'],
  ['.markdown-alert', 'mu-block-quote mu-github-alert'],
  ['.markdown-alert-title', 'mu-alert-title'],
  ['hr', 'mu-thematic-break'],
  ['a:not(sup.footnote-ref > a, .footnote-backref)', 'mu-inline-rule mu-link'],
  ['strong, em, del:not(.idiff)', 'mu-inline-rule'],
  ['ins.idiff.addition', 'mu-inline-rule mu-inline-diff-addition'],
  ['del.idiff.deletion', 'mu-inline-rule mu-inline-diff-deletion'],
  ['code:not(pre > code)', 'mu-inline-rule'],
  ['pre:has(> code)', 'mu-code-block mu-code-panel'],
  ['pre > code', 'mu-code'],
  ['pre.front-matter', 'mu-frontmatter'],
  ['ul', 'mu-bullet-list'],
  ['ol', 'mu-order-list'],
  ['li', 'mu-list-item'],
  ['img', 'mu-inline-image']
]

function unwrapAnnotatedCodeFigures(fragment: DocumentFragment): void {
  // Editor themes and code-block palettes target `pre.mu-code-block > .mu-code-block-title`
  // and scope `--code-block-bg-color` on `.mu-code-panel`.
  for (const figure of fragment.querySelectorAll('figure.mu-export-code')) {
    if (figure.closest(RENDERED_MEDIA)) continue
    const pre = figure.querySelector(':scope > pre')
    if (!pre) continue
    const caption = figure.querySelector(':scope > figcaption')
    if (caption) {
      const title = document.createElement('span')
      title.className = 'mu-code-block-title'
      title.append(...caption.childNodes)
      pre.prepend(title)
    }
    pre.classList.add('mu-code-block-annotated')
    figure.replaceWith(pre)
  }
}

function wrapTightListItemInlineNodes(item: HTMLLIElement, afterCheckbox: boolean): void {
  const inlineNodes: ChildNode[] = []
  let node = afterCheckbox ? item.firstChild?.nextSibling ?? null : item.firstChild
  while (node) {
    if (node.nodeType === Node.ELEMENT_NODE && BLOCK_CHILD_TAGS.has((node as Element).tagName)) {
      break
    }
    inlineNodes.push(node)
    node = node.nextSibling
  }
  const hasVisibleContent = inlineNodes.some(
    child => child.nodeType !== Node.TEXT_NODE || (child.textContent ?? '').trim().length > 0
  )
  if (!hasVisibleContent) return

  if (afterCheckbox && inlineNodes[0]?.nodeType === Node.TEXT_NODE) {
    inlineNodes[0].textContent = (inlineNodes[0].textContent ?? '').replace(/^[ \t]+/, '')
  }
  const last = inlineNodes[inlineNodes.length - 1]
  if (node && last?.nodeType === Node.TEXT_NODE) {
    last.textContent = (last.textContent ?? '').replace(/\n$/, '')
  }

  const paragraph = document.createElement('p')
  paragraph.className = 'mu-paragraph'
  item.insertBefore(paragraph, inlineNodes[0])
  paragraph.append(...inlineNodes)
}

function applyOrderedListAttributes(list: HTMLElement): void {
  for (const name of list.classList) {
    const match = FANCY_LIST_CLASS_RE.exec(name)
    if (!match) continue
    const [, style, suffix] = match
    if (style !== 'decimal') list.setAttribute('data-style', style)
    const delimiter = suffix === 'paren' ? ')' : suffix === 'parens' ? '()' : '.'
    list.setAttribute('data-delimiter', delimiter)
    return
  }
  list.setAttribute('data-delimiter', '.')
}

// Keep the HTML semantic while exposing the same hooks used by editor theme selectors.
export function applyPdfEditorClasses(fragment: DocumentFragment): void {
  unwrapAnnotatedCodeFigures(fragment)

  for (const [selector, classes] of proseClasses) {
    const isHeading = selector.startsWith('h1,')
    for (const element of fragment.querySelectorAll(selector)) {
      if (element.closest(RENDERED_MEDIA)) continue
      if (isHeading && element.closest('.mu-export-fold > summary')) continue
      element.classList.add(...classes.split(' '))
    }
  }
  for (const heading of fragment.querySelectorAll('.mu-atx-heading')) {
    const content = document.createElement('span')
    content.className = 'mu-content'
    content.append(...heading.childNodes)
    heading.append(content)
  }
  for (const alert of fragment.querySelectorAll('.mu-github-alert')) {
    const type = [...alert.classList].find(name => name.startsWith('markdown-alert-'))
    if (type) alert.setAttribute('data-alert-type', type.slice('markdown-alert-'.length))
  }
  for (const table of fragment.querySelectorAll('table')) {
    if (table.closest(RENDERED_MEDIA)) continue
    table.classList.add('mu-table-inner')
    if (table.style.width === '100%') {
      table.classList.add('mu-table-fill')
    } else if (table.querySelector('col[style*="width:"], th[style*="width:"], td[style*="width:"]')) {
      table.classList.add('mu-table-sized')
    }
    for (const cell of table.querySelectorAll('th, td')) {
      if (cell.closest('table') === table) cell.classList.add('mu-table-cell')
    }
    const figure = document.createElement('figure')
    figure.className = 'mu-table'
    table.before(figure)
    figure.append(table)
  }
  for (const list of fragment.querySelectorAll<HTMLElement>('.mu-bullet-list, .mu-order-list')) {
    if (list.closest('section.footnotes')) continue
    const items = [...list.querySelectorAll<HTMLLIElement>(':scope > li')]
    if (!list.querySelector(':scope > li > p')) list.classList.add('mu-tight-list')

    let taskCount = 0
    for (const item of items) {
      const directInput = item.querySelector<HTMLInputElement>(':scope > input[type="checkbox"]')
      const paragraphInput = directInput
        ? null
        : item.querySelector<HTMLInputElement>(':scope > p:first-child > input[type="checkbox"]:first-child')
      const input = directInput ?? paragraphInput
      if (input) {
        if (paragraphInput) {
          const next = paragraphInput.nextSibling
          if (next?.nodeType === Node.TEXT_NODE) {
            next.textContent = (next.textContent ?? '').replace(/^[ \t]+/, '')
          }
          item.prepend(paragraphInput)
        }
        item.classList.remove('mu-list-item')
        item.classList.add('mu-task-list-item')
        input.classList.add('mu-task-list-checkbox')
        if (input.hasAttribute('checked')) input.classList.add('mu-checkbox-checked')
        taskCount++
      }
      wrapTightListItemInlineNodes(item, !!input)
    }

    if (taskCount > 0) {
      list.classList.add('mu-task-list')
      if (taskCount === items.length) {
        list.classList.remove('mu-bullet-list', 'mu-order-list')
      }
    }
    if (list.classList.contains('mu-order-list')) {
      applyOrderedListAttributes(list)
    }
  }
}
