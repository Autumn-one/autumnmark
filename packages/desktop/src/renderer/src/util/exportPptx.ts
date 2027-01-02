import type { Token, Tokens } from 'marked'
import { parsePptxMarkdown } from '@shared/pptxMarkdown'
import { preparePptxImages, svgToPngDataUrl } from './pptxImages'
import { preparePptxMath } from './pptxMath'
import { renderCodeBlockLines, renderDiagramForExport, type IMuyaOptions } from '@muyajs/core'
import {
  PPTX_DIAGRAM_LANGUAGES,
  pptxCodeBlockKey,
  pptxDiagramBlockKey,
  type PptxCodeRun,
  type PptxCodeTokenKind,
  type PptxMedia,
  type PptxRenderedDiagram,
  type PptxThemeId
} from '@shared/types/pptxExport'
import { expandDrawingPreviews } from '@/services/drawingPreviews'
import { serializeSvg } from './diagramExport'

const DIAGRAM_BACKGROUND: Record<PptxThemeId, string> = {
  light: '#ffffff',
  dark: '#0f172a',
  academic: '#fdfbf7',
  ocean: '#ffffff'
}

const NEEDS_INLINE_STYLES = new Set(['flowchart', 'flow', 'sequence'])

const PRISM_CLASS_TO_KIND: Readonly<Record<string, PptxCodeTokenKind>> = {
  comment: 'comment',
  prolog: 'comment',
  doctype: 'comment',
  cdata: 'comment',
  punctuation: 'punctuation',
  keyword: 'keyword',
  atrule: 'keyword',
  important: 'keyword',
  rule: 'keyword',
  string: 'string',
  char: 'string',
  'attr-value': 'string',
  regex: 'string',
  'template-string': 'string',
  number: 'number',
  boolean: 'number',
  constant: 'number',
  symbol: 'number',
  function: 'function',
  method: 'function',
  operator: 'operator',
  entity: 'operator',
  url: 'operator',
  'class-name': 'className',
  'maybe-class-name': 'className',
  namespace: 'className',
  property: 'property',
  'attr-name': 'property',
  selector: 'property',
  tag: 'tag',
  builtin: 'builtin',
  variable: 'variable',
  parameter: 'variable',
  deleted: 'deleted',
  inserted: 'inserted'
}

function normalizeDiagramType(lang: string): string {
  const lower = lang.toLowerCase()
  return lower === 'flow' ? 'flowchart' : lower
}

function tokenKindFromElement(el: Element, inherited?: PptxCodeTokenKind): PptxCodeTokenKind | undefined {
  if (!el.classList.contains('token')) return inherited
  for (const name of el.classList) {
    if (name === 'token') continue
    if (Object.hasOwn(PRISM_CLASS_TO_KIND, name)) return PRISM_CLASS_TO_KIND[name]
  }
  return inherited
}

function collectLineRuns(node: Node, runs: PptxCodeRun[], inherited?: PptxCodeTokenKind): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    if (!text) return
    const prev = runs[runs.length - 1]
    if (prev && prev.kind === inherited) prev.text += text
    else runs.push(inherited ? { text, kind: inherited } : { text })
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const nextKind = tokenKindFromElement(node as Element, inherited)
  for (const child of node.childNodes) {
    collectLineRuns(child, runs, nextKind)
  }
}

export function parseHighlightedCodeLines(html: string): PptxCodeRun[][] | null {
  const template = document.createElement('template')
  template.innerHTML = html
  const lineNodes = Array.from(template.content.children).filter(
    child => child.tagName === 'SPAN' && child.classList.contains('mu-export-code-line')
  )
  if (lineNodes.length === 0) return null

  const lines: PptxCodeRun[][] = []
  let hasTypedToken = false

  for (const lineNode of lineNodes) {
    const runs: PptxCodeRun[] = []
    collectLineRuns(lineNode, runs)
    // renderAnnotatedLines appends a trailing '\n' inside each line span.
    const last = runs[runs.length - 1]
    if (last && last.text.endsWith('\n')) {
      last.text = last.text.slice(0, -1)
      if (!last.text) runs.pop()
    }
    if (runs.some(run => run.kind !== undefined)) hasTypedToken = true
    lines.push(runs)
  }

  return hasTypedToken ? lines : null
}

async function highlightCodeBlock(lang: string, code: string): Promise<PptxCodeRun[][] | null> {
  if (!lang.trim()) return null
  try {
    const { lines } = await renderCodeBlockLines(code, lang)
    return parseHighlightedCodeLines(lines)
  } catch {
    return null
  }
}

async function renderDiagramToPng(
  lang: string,
  code: string,
  engineOptions: Partial<IMuyaOptions>,
  theme: PptxThemeId
): Promise<PptxRenderedDiagram | null> {
  const host = document.createElement('figure')
  host.className = 'mu-diagram-block'
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden'
  const target = document.createElement('div')
  target.className = 'mu-diagram-preview'
  host.appendChild(target)
  document.body.appendChild(host)

  try {
    const diagramType = normalizeDiagramType(lang)
    await renderDiagramForExport({
      type: diagramType,
      code,
      target,
      htmlLabels: false,
      mermaidTheme: theme === 'dark' ? 'dark' : (engineOptions.mermaidTheme ?? 'default'),
      vegaTheme: theme === 'dark' ? 'dark' : (engineOptions.vegaTheme ?? 'latimes'),
      plantumlServer: engineOptions.plantumlServer ?? 'https://www.plantuml.com/plantuml',
      sequenceTheme: (engineOptions.sequenceTheme as 'hand' | 'simple') ?? 'simple'
    })

    const svg = target.querySelector('svg')
    if (!svg) return null

    const background = DIAGRAM_BACKGROUND[theme] ?? '#ffffff'
    const serialized = serializeSvg(svg, {
      inlineStyles: NEEDS_INLINE_STYLES.has(lang.toLowerCase()),
      background
    })
    return await svgToPngDataUrl(serialized.markup, serialized.width, serialized.height, background)
  } catch {
    return null
  } finally {
    host.remove()
  }
}

function collectCodeBlocks(tokens: Token[]): Tokens.Code[] {
  const codes: Tokens.Code[] = []
  const visit = (list: Token[]) => {
    for (const token of list) {
      if (token.type === 'code') {
        codes.push(token as Tokens.Code)
      } else if (token.type === 'list') {
        for (const item of (token as Tokens.List).items) {
          if (item.tokens) visit(item.tokens)
        }
      } else if ('tokens' in token && Array.isArray(token.tokens)) {
        visit(token.tokens)
      }
    }
  }
  visit(tokens)
  return codes
}

export async function preparePptxExport(
  muya: { options: Partial<IMuyaOptions> },
  markdown: string,
  documentPath?: string | null,
  theme: PptxThemeId = 'light'
): Promise<{ markdown: string; media: PptxMedia }> {
  const expanded = await expandDrawingPreviews(markdown, documentPath)
  const renderedDiagrams: Record<string, PptxRenderedDiagram> = {}
  const renderedCode: Record<string, PptxCodeRun[][]> = {}

  const {
    texMathDollars,
    texMathGfm,
    texMathSingleBackslash,
    texMathDoubleBackslash,
    highlightSyntax,
    superSubScript,
    inlineDiff
  } = muya.options
  const mathOptions = { texMathDollars, texMathGfm, texMathSingleBackslash, texMathDoubleBackslash }
  const syntaxOptions = {
    highlightSyntax: highlightSyntax === true,
    superSubScript: superSubScript === true,
    inlineDiff: inlineDiff === true
  }
  const { tokens, images, formulas } = parsePptxMarkdown(expanded, { mathOptions, syntaxOptions })
  const [renderedMath, renderedImages] = await Promise.all([
    preparePptxMath(formulas, theme),
    preparePptxImages(images, documentPath)
  ])

  const seenDiagrams = new Set<string>()
  const diagramJobs: Array<{ lang: string; code: string; key: string }> = []
  const seenCode = new Set<string>()
  const codeJobs: Array<{ lang: string; info: string; code: string; key: string }> = []

  for (const token of tokens) {
    if (token.type !== 'code') continue
    const codeToken = token as Tokens.Code
    const lang = (codeToken.lang || '').trim().split(/\s+/)[0]?.toLowerCase() || ''
    if (!PPTX_DIAGRAM_LANGUAGES.has(lang)) continue
    const key = pptxDiagramBlockKey(lang, codeToken.text)
    if (seenDiagrams.has(key)) continue
    seenDiagrams.add(key)
    diagramJobs.push({ lang, code: codeToken.text, key })
  }

  for (const codeToken of collectCodeBlocks(tokens)) {
    const info = (codeToken.lang || '').trim()
    const lang = info.split(/\s+/)[0]?.toLowerCase() || ''
    if (!lang || PPTX_DIAGRAM_LANGUAGES.has(lang)) continue
    const key = pptxCodeBlockKey(lang, codeToken.text)
    if (seenCode.has(key)) continue
    seenCode.add(key)
    codeJobs.push({ lang, info, code: codeToken.text, key })
  }

  for (const job of diagramJobs) {
    const rendered = await renderDiagramToPng(job.lang, job.code, muya.options, theme)
    if (rendered) {
      renderedDiagrams[job.key] = rendered
    }
  }

  for (const job of codeJobs) {
    const highlighted = await highlightCodeBlock(job.info, job.code)
    if (highlighted) {
      renderedCode[job.key] = highlighted
    }
  }

  return {
    markdown: expanded,
    media: { mathOptions, syntaxOptions, renderedDiagrams, renderedMath, renderedImages, renderedCode }
  }
}
