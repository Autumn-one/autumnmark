import { marked, type Token, type Tokens } from 'marked'
import {
  PPTX_DIAGRAM_LANGUAGES,
  pptxDiagramBlockKey,
  type PptxAspectRatio,
  type PptxHeadingSplitLevel,
  type PptxRenderedDiagram
} from '@shared/types/pptxExport'

export interface SlideTextRun {
  text: string
  bold?: boolean
  italic?: boolean
  strike?: boolean
  underline?: boolean
  code?: boolean
  href?: string
}

export interface SlideListItem {
  runs: SlideTextRun[]
  level: number
  ordered: boolean
  index: number
  checked?: boolean
}

export type GithubAlertKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION'

export type SlideBlock =
  | { type: 'subheading'; level: number; text: string; runs: SlideTextRun[] }
  | { type: 'paragraph'; runs: SlideTextRun[] }
  | { type: 'list'; ordered: boolean; start: number; items: SlideListItem[] }
  | { type: 'blockquote'; runs: SlideTextRun[]; alertKind?: GithubAlertKind }
  | { type: 'code'; lang: string; text: string; diagramKey?: string }
  | {
    type: 'table'
    headers: SlideTextRun[][]
    rows: SlideTextRun[][][]
    align: Array<'left' | 'center' | 'right' | null>
  }
  | { type: 'image'; src: string; alt: string; title?: string }
  | { type: 'math'; tex: string }
  | { type: 'hr' }

export interface SlideModel {
  kind: 'cover' | 'section' | 'content'
  title: string
  subtitle?: string
  meta?: string[]
  blocks: SlideBlock[]
  notes: string[]
  partIndex?: number
  partTotal?: number
}

export interface FrontMatterData {
  title?: string
  subtitle?: string
  author?: string
  date?: string
  description?: string
}

export interface SlideBuildOptions {
  headingLevel?: PptxHeadingSplitLevel
  aspectRatio?: PptxAspectRatio
  includeFrontMatterCover?: boolean
  fallbackTitle?: string
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
}

export interface SlideDimensions {
  width: number
  height: number
  marginX: number
  contentTop: number
  contentBottom: number
  contentWidth: number
  contentHeight: number
}

export const DIAGRAM_LANGUAGES = PPTX_DIAGRAM_LANGUAGES

export const diagramBlockKey = pptxDiagramBlockKey

export function getSlideDimensions(aspectRatio: PptxAspectRatio = '16x9'): SlideDimensions {
  const width = 10
  const height = aspectRatio === '4x3' ? 7.5 : aspectRatio === '16x10' ? 6.25 : 5.625
  const marginX = 0.6
  const contentTop = 1.2
  const contentBottom = 0.5
  return {
    width,
    height,
    marginX,
    contentTop,
    contentBottom,
    contentWidth: width - marginX * 2,
    contentHeight: height - contentTop - contentBottom
  }
}

const FRONT_MATTER_REG = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

export function extractFrontMatter(markdown: string): { frontMatter: FrontMatterData; body: string } {
  const normalized = markdown.replace(/^\uFEFF/, '')
  const match = FRONT_MATTER_REG.exec(normalized)
  if (!match) {
    return { frontMatter: {}, body: normalized }
  }

  const rawYaml = match[1] ?? ''
  const data: FrontMatterData = {}
  for (const line of rawYaml.split(/\r?\n/)) {
    const entry = /^\s*(title|subtitle|author|date|description)\s*:\s*(.+?)\s*$/i.exec(line)
    if (!entry) continue
    const key = entry[1].toLowerCase() as keyof FrontMatterData
    let value = entry[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (value) {
      data[key] = value
    }
  }

  return {
    frontMatter: data,
    body: normalized.slice(match[0].length)
  }
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' '
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, match => HTML_ENTITIES[match] ?? match)
    .replace(/&#(\d+);/g, (_m, code: string) => {
      const n = Number.parseInt(code, 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : _m
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const n = Number.parseInt(hex, 16)
      return Number.isFinite(n) ? String.fromCodePoint(n) : _m
    })
}

function runsToPlainText(runs: SlideTextRun[]): string {
  return runs.map(run => run.text).join('').trim()
}

interface InlineStyleContext {
  bold?: boolean
  italic?: boolean
  strike?: boolean
  underline?: boolean
  href?: string
}

function pushRun(target: SlideTextRun[], text: string, style: InlineStyleContext, code = false): void {
  if (!text) return
  const decoded = decodeHtmlEntities(text)
  if (!decoded) return
  const run: SlideTextRun = { text: decoded }
  if (style.bold) run.bold = true
  if (style.italic) run.italic = true
  if (style.strike) run.strike = true
  if (style.underline) run.underline = true
  if (style.href) run.href = style.href
  if (code) run.code = true
  target.push(run)
}

function extractInlineRuns(tokens: Token[] | undefined, style: InlineStyleContext = {}): SlideTextRun[] {
  if (!tokens || tokens.length === 0) return []
  const runs: SlideTextRun[] = []

  for (const token of tokens) {
    switch (token.type) {
      case 'text': {
        const textToken = token as Tokens.Text
        if (textToken.tokens && textToken.tokens.length > 0) {
          runs.push(...extractInlineRuns(textToken.tokens, style))
        } else {
          pushRun(runs, textToken.text, style)
        }
        break
      }
      case 'escape': {
        const esc = token as Tokens.Escape
        pushRun(runs, esc.text, style)
        break
      }
      case 'strong': {
        const strong = token as Tokens.Strong
        runs.push(...extractInlineRuns(strong.tokens, { ...style, bold: true }))
        break
      }
      case 'em': {
        const em = token as Tokens.Em
        runs.push(...extractInlineRuns(em.tokens, { ...style, italic: true }))
        break
      }
      case 'del': {
        const del = token as Tokens.Del
        runs.push(...extractInlineRuns(del.tokens, { ...style, strike: true }))
        break
      }
      case 'codespan': {
        const code = token as Tokens.Codespan
        pushRun(runs, code.text, style, true)
        break
      }
      case 'link': {
        const link = token as Tokens.Link
        const nextStyle: InlineStyleContext = { ...style, href: link.href }
        if (link.tokens && link.tokens.length > 0) {
          runs.push(...extractInlineRuns(link.tokens, nextStyle))
        } else {
          pushRun(runs, link.text || link.href, nextStyle)
        }
        break
      }
      case 'image': {
        const img = token as Tokens.Image
        const label = img.text || img.title || 'image'
        pushRun(runs, `[${label}]`, { ...style, italic: true })
        break
      }
      case 'br': {
        runs.push({ text: '\n' })
        break
      }
      case 'html': {
        const html = (token as Tokens.HTML).text
        if (/^<br\s*\/?>$/i.test(html.trim())) {
          runs.push({ text: '\n' })
        } else if (!/^<!--[\s\S]*-->$/.test(html.trim())) {
          const stripped = html.replace(/<[^>]+>/g, '')
          if (stripped) pushRun(runs, stripped, style)
        }
        break
      }
      default: {
        if ('tokens' in token && Array.isArray(token.tokens)) {
          runs.push(...extractInlineRuns(token.tokens, style))
        } else if ('text' in token && typeof token.text === 'string') {
          pushRun(runs, token.text, style)
        }
      }
    }
  }

  return mergeAdjacentRuns(runs)
}

function mergeAdjacentRuns(runs: SlideTextRun[]): SlideTextRun[] {
  const merged: SlideTextRun[] = []
  for (const run of runs) {
    const prev = merged[merged.length - 1]
    if (
      prev &&
      prev.bold === run.bold &&
      prev.italic === run.italic &&
      prev.strike === run.strike &&
      prev.underline === run.underline &&
      prev.code === run.code &&
      prev.href === run.href
    ) {
      prev.text += run.text
    } else {
      merged.push({ ...run })
    }
  }
  return merged
}

function parseSpeakerNoteComment(rawHtml: string): string | null {
  const match = /^<!--\s*notes?\s*:?\s*([\s\S]*?)-->$/i.exec(rawHtml.trim())
  if (!match) return null
  const note = match[1].trim()
  return note || null
}

function extractStandaloneImageFromHtml(rawHtml: string): { src: string; alt: string; title?: string } | null {
  const trimmed = rawHtml.trim()
  const imgMatch = /^<img\b([^>]+?)\/?>$/i.exec(trimmed)
  if (!imgMatch) return null
  const attrs = imgMatch[1]
  const srcMatch = /\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(attrs)
  const src = srcMatch?.[1] ?? srcMatch?.[2]
  if (!src) return null
  const altMatch = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)
  const titleMatch = /\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)
  return {
    src: decodeHtmlEntities(src),
    alt: decodeHtmlEntities(altMatch?.[1] ?? altMatch?.[2] ?? ''),
    title: titleMatch ? decodeHtmlEntities(titleMatch[1] ?? titleMatch[2] ?? '') : undefined
  }
}

function extractStandaloneImageFromParagraph(token: Tokens.Paragraph): { src: string; alt: string; title?: string } | null {
  const inner = (token.tokens ?? []).filter(t => !(t.type === 'text' && !t.raw.trim()))
  if (inner.length !== 1) return null
  const only = inner[0]
  if (only.type === 'image') {
    const img = only as Tokens.Image
    return {
      src: img.href,
      alt: decodeHtmlEntities(img.text || ''),
      title: img.title ? decodeHtmlEntities(img.title) : undefined
    }
  }
  if (only.type === 'html') {
    return extractStandaloneImageFromHtml((only as Tokens.HTML).text)
  }
  return null
}

function extractDisplayMath(text: string): string | null {
  const trimmed = text.trim()
  if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
    return trimmed.slice(2, -2).trim()
  }
  return null
}

function flattenListItems(listToken: Tokens.List, level = 0): SlideListItem[] {
  const items: SlideListItem[] = []
  const ordered = !!listToken.ordered
  const start = typeof listToken.start === 'number' ? listToken.start : 1

  listToken.items.forEach((item, idx) => {
    const inlineTokens: Token[] = []
    const nestedLists: Tokens.List[] = []

    for (const child of item.tokens ?? []) {
      if (child.type === 'list') {
        nestedLists.push(child as Tokens.List)
      } else if (child.type === 'text' || child.type === 'paragraph') {
        const subTokens = (child as Tokens.Text | Tokens.Paragraph).tokens
        if (subTokens && subTokens.length > 0) {
          if (inlineTokens.length > 0) inlineTokens.push({ type: 'text', raw: ' ', text: ' ' } as Tokens.Text)
          inlineTokens.push(...subTokens)
        } else if ('text' in child && typeof child.text === 'string') {
          inlineTokens.push(child)
        }
      } else if (child.type === 'codespan' || child.type === 'strong' || child.type === 'em' || child.type === 'link') {
        inlineTokens.push(child)
      } else if (child.type === 'code') {
        const codeBlock = child as Tokens.Code
        inlineTokens.push({ type: 'codespan', raw: codeBlock.text, text: codeBlock.text } as Tokens.Codespan)
      } else if (child.type === 'blockquote') {
        const quote = child as Tokens.Blockquote
        inlineTokens.push({ type: 'text', raw: quote.text, text: quote.text } as Tokens.Text)
      }
    }

    const runs = extractInlineRuns(inlineTokens)
    if (runs.length > 0) {
      const listItem: SlideListItem = {
        runs,
        level,
        ordered,
        index: start + idx
      }
      if (item.task) {
        listItem.checked = !!item.checked
      }
      items.push(listItem)
    }

    for (const nested of nestedLists) {
      items.push(...flattenListItems(nested, level + 1))
    }
  })

  return items
}

const ALERT_PREFIX_REG = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i

function extractBlockquote(token: Tokens.Blockquote): SlideBlock | null {
  const allRuns: SlideTextRun[] = []
  for (const child of token.tokens ?? []) {
    if (allRuns.length > 0) {
      allRuns.push({ text: '\n' })
    }
    if (child.type === 'paragraph' || child.type === 'text') {
      const sub = (child as Tokens.Paragraph | Tokens.Text).tokens
      allRuns.push(...(sub ? extractInlineRuns(sub) : [{ text: decodeHtmlEntities((child as Tokens.Text).text) }]))
    } else if (child.type === 'list') {
      const items = flattenListItems(child as Tokens.List)
      items.forEach((item, i) => {
        if (i > 0) allRuns.push({ text: '\n' })
        allRuns.push({ text: '• ' }, ...item.runs)
      })
    } else if ('text' in child && typeof child.text === 'string') {
      allRuns.push({ text: decodeHtmlEntities(child.text) })
    }
  }

  if (allRuns.length === 0) return null

  let alertKind: GithubAlertKind | undefined
  const firstRun = allRuns[0]
  if (firstRun) {
    const match = ALERT_PREFIX_REG.exec(firstRun.text)
    if (match) {
      alertKind = match[1].toUpperCase() as GithubAlertKind
      firstRun.text = firstRun.text.slice(match[0].length)
      if (!firstRun.text) {
        allRuns.shift()
        if (allRuns[0]?.text === '\n') allRuns.shift()
      }
    }
  }

  return {
    type: 'blockquote',
    runs: mergeAdjacentRuns(allRuns),
    alertKind
  }
}

function tokenToBlocks(token: Token): { blocks: SlideBlock[]; note?: string } {
  switch (token.type) {
    case 'space':
    case 'def':
      return { blocks: [] }

    case 'html': {
      const html = (token as Tokens.HTML).text
      const note = parseSpeakerNoteComment(html)
      if (note) return { blocks: [], note }
      const img = extractStandaloneImageFromHtml(html)
      if (img) return { blocks: [{ type: 'image', ...img }] }
      return { blocks: [] }
    }

    case 'hr':
      return { blocks: [{ type: 'hr' }] }

    case 'heading': {
      const h = token as Tokens.Heading
      const runs = extractInlineRuns(h.tokens)
      const text = runsToPlainText(runs) || decodeHtmlEntities(h.text)
      return {
        blocks: [{ type: 'subheading', level: h.depth, text, runs }]
      }
    }

    case 'paragraph': {
      const p = token as Tokens.Paragraph
      if (/^\s*\[toc\]\s*$/i.test(p.text)) {
        return { blocks: [] }
      }
      const standaloneImg = extractStandaloneImageFromParagraph(p)
      if (standaloneImg) {
        return { blocks: [{ type: 'image', ...standaloneImg }] }
      }
      const math = extractDisplayMath(p.text)
      if (math) {
        return { blocks: [{ type: 'math', tex: math }] }
      }
      const runs = extractInlineRuns(p.tokens)
      if (runs.length === 0) return { blocks: [] }
      return { blocks: [{ type: 'paragraph', runs }] }
    }

    case 'list': {
      const list = token as Tokens.List
      const items = flattenListItems(list)
      if (items.length === 0) return { blocks: [] }
      return {
        blocks: [
          {
            type: 'list',
            ordered: !!list.ordered,
            start: typeof list.start === 'number' ? list.start : 1,
            items
          }
        ]
      }
    }

    case 'blockquote': {
      const quote = extractBlockquote(token as Tokens.Blockquote)
      return { blocks: quote ? [quote] : [] }
    }

    case 'code': {
      const code = token as Tokens.Code
      const lang = (code.lang || '').trim().split(/\s+/)[0] || ''
      const normalizedLang = lang.toLowerCase()
      if (normalizedLang === 'math' || normalizedLang === 'latex' || normalizedLang === 'katex') {
        return { blocks: [{ type: 'math', tex: code.text.trim() }] }
      }
      const diagramKey = DIAGRAM_LANGUAGES.has(normalizedLang)
        ? diagramBlockKey(normalizedLang, code.text)
        : undefined
      return {
        blocks: [{ type: 'code', lang, text: code.text, diagramKey }]
      }
    }

    case 'table': {
      const table = token as Tokens.Table
      const headers = table.header.map(cell => extractInlineRuns(cell.tokens))
      const rows = table.rows.map(row => row.map(cell => extractInlineRuns(cell.tokens)))
      return {
        blocks: [{ type: 'table', headers, rows, align: table.align }]
      }
    }

    default:
      return { blocks: [] }
  }
}

/**
 * Estimate displayed width units where CJK / fullwidth characters occupy roughly
 * 1.85x the width of an average Latin glyph.
 */
function measureDisplayChars(text: string): number {
  let units = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    const isWide =
      (code >= 0x2e80 && code <= 0x9fff) ||
      (code >= 0xac00 && code <= 0xd7af) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff00 && code <= 0xff60) ||
      code >= 0x1f300
    units += isWide ? 1.85 : 1
  }
  return units
}

function estimateWrappedLines(text: string, widthInches: number, fontSizePt: number): number {
  const avgCharInches = (fontSizePt / 72) * 0.56
  const charsPerLine = Math.max(12, Math.floor(widthInches / avgCharInches))
  let totalLines = 0
  for (const line of text.split('\n')) {
    const units = measureDisplayChars(line)
    totalLines += Math.max(1, Math.ceil(units / charsPerLine))
  }
  return Math.max(1, totalLines)
}

export function estimateBlockHeight(
  block: SlideBlock,
  contentWidth: number,
  maxContentHeight: number,
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
): number {
  switch (block.type) {
    case 'subheading': {
      const fontSize = block.level <= 3 ? 19 : 16
      const lines = estimateWrappedLines(block.text, contentWidth, fontSize)
      return lines * (fontSize / 72) * 1.35 + 0.16
    }
    case 'paragraph': {
      const text = runsToPlainText(block.runs)
      const lines = estimateWrappedLines(text, contentWidth, 16)
      return lines * 0.29 + 0.16
    }
    case 'list': {
      let total = 0.08
      for (const item of block.items) {
        total += estimateListItemHeight(item, contentWidth)
      }
      return total + 0.1
    }
    case 'blockquote': {
      const text = runsToPlainText(block.runs)
      const lines = estimateWrappedLines(text, contentWidth - 0.45, 15)
      const badgeExtra = block.alertKind ? 0.28 : 0
      return lines * 0.27 + 0.26 + badgeExtra + 0.14
    }
    case 'code': {
      if (block.diagramKey && renderedDiagrams?.[block.diagramKey]) {
        const diagram = renderedDiagrams[block.diagramKey]
        return estimateVisualHeight(diagram.width, diagram.height, contentWidth, maxContentHeight)
      }
      const lineCount = Math.max(1, block.text.split(/\r?\n/).length)
      const headerExtra = block.lang ? 0.24 : 0.08
      return Math.min(maxContentHeight, lineCount * 0.22 + headerExtra + 0.24) + 0.14
    }
    case 'table': {
      const colCount = Math.max(1, block.headers.length)
      const colWidth = contentWidth / colCount
      const headerHeight = estimateTableRowHeight(block.headers, colWidth, 13)
      let bodyHeight = 0
      for (const row of block.rows) {
        bodyHeight += estimateTableRowHeight(row, colWidth, 12.5)
      }
      return headerHeight + bodyHeight + 0.18
    }
    case 'image':
      return Math.min(2.7, maxContentHeight * 0.72) + 0.16
    case 'math': {
      const lines = Math.max(1, block.tex.split(/\r?\n/).length)
      return lines * 0.28 + 0.34
    }
    case 'hr':
      return 0.18
  }
}

function estimateListItemHeight(item: SlideListItem, contentWidth: number): number {
  const indent = Math.min(item.level, 3) * 0.3
  const text = runsToPlainText(item.runs)
  const lines = estimateWrappedLines(text, Math.max(2, contentWidth - 0.35 - indent), 15.5)
  return lines * 0.28 + 0.08
}

function estimateTableRowHeight(cells: SlideTextRun[][], colWidth: number, fontSize: number): number {
  let maxLines = 1
  for (const cell of cells) {
    const lines = estimateWrappedLines(runsToPlainText(cell), Math.max(0.8, colWidth - 0.16), fontSize)
    if (lines > maxLines) maxLines = lines
  }
  return maxLines * (fontSize / 72) * 1.4 + 0.16
}

function estimateVisualHeight(
  pxWidth: number,
  pxHeight: number,
  contentWidth: number,
  maxContentHeight: number
): number {
  if (pxWidth <= 0 || pxHeight <= 0) return Math.min(2.7, maxContentHeight * 0.72) + 0.16
  const ratio = pxHeight / pxWidth
  const naturalHeight = Math.min(contentWidth * 0.88 * ratio, maxContentHeight * 0.85)
  return Math.max(1.4, Math.min(naturalHeight, maxContentHeight - 0.12)) + 0.14
}

function paginateContentSlide(
  slide: SlideModel,
  dims: SlideDimensions,
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
): SlideModel[] {
  if (slide.kind !== 'content' || slide.blocks.length === 0) {
    return [slide]
  }

  const maxH = dims.contentHeight
  const pages: SlideBlock[][] = []
  let current: SlideBlock[] = []
  let usedH = 0

  const flush = () => {
    if (current.length > 0) {
      pages.push(current)
      current = []
      usedH = 0
    }
  }

  for (const block of slide.blocks) {
    // Skip trailing/leading decorative horizontal rules at page boundaries.
    if (block.type === 'hr' && current.length === 0) continue

    const h = estimateBlockHeight(block, dims.contentWidth, maxH, renderedDiagrams)

    if (usedH + h <= maxH + 0.05) {
      current.push(block)
      usedH += h
      continue
    }

    // Split overflowing lists cleanly between items so no list spills off the slide.
    if (block.type === 'list' && block.items.length > 1) {
      let remaining = [...block.items]
      while (remaining.length > 0) {
        const chunk: SlideListItem[] = []
        let chunkH = 0.18
        for (const item of remaining) {
          const itemH = estimateListItemHeight(item, dims.contentWidth)
          if (chunk.length > 0 && usedH + chunkH + itemH > maxH + 0.05) {
            break
          }
          if (chunk.length === 0 && current.length > 0 && usedH + chunkH + itemH > maxH + 0.05) {
            break
          }
          chunk.push(item)
          chunkH += itemH
        }
        if (chunk.length === 0) {
          flush()
          continue
        }
        current.push({
          type: 'list',
          ordered: block.ordered,
          start: block.start,
          items: chunk
        })
        usedH += chunkH
        remaining = remaining.slice(chunk.length)
        if (remaining.length > 0) flush()
      }
      continue
    }

    // Split tall tables across slides while repeating the header row.
    if (block.type === 'table' && block.rows.length > 1) {
      const colWidth = dims.contentWidth / Math.max(1, block.headers.length)
      const headerH = estimateTableRowHeight(block.headers, colWidth, 13) + 0.18
      let remainingRows = [...block.rows]
      while (remainingRows.length > 0) {
        const chunk: SlideTextRun[][][] = []
        let chunkH = headerH
        for (const row of remainingRows) {
          const rowH = estimateTableRowHeight(row, colWidth, 12.5)
          if (chunk.length > 0 && usedH + chunkH + rowH > maxH + 0.05) break
          if (chunk.length === 0 && current.length > 0 && usedH + chunkH + rowH > maxH + 0.05) break
          chunk.push(row)
          chunkH += rowH
        }
        if (chunk.length === 0) {
          flush()
          continue
        }
        current.push({
          type: 'table',
          headers: block.headers,
          rows: chunk,
          align: block.align
        })
        usedH += chunkH
        remainingRows = remainingRows.slice(chunk.length)
        if (remainingRows.length > 0) flush()
      }
      continue
    }

    // Split very long code blocks by lines so text remains readable.
    if (block.type === 'code' && !block.diagramKey) {
      const lines = block.text.split(/\r?\n/)
      const maxLinesPerPage = Math.max(6, Math.floor((maxH - 0.55) / 0.22))
      if (lines.length > maxLinesPerPage) {
        if (current.length > 0) flush()
        for (let i = 0; i < lines.length; i += maxLinesPerPage) {
          const slice = lines.slice(i, i + maxLinesPerPage).join('\n')
          current.push({ type: 'code', lang: block.lang, text: slice })
          flush()
        }
        continue
      }
    }

    // Move whole block onto a fresh continuation slide.
    if (current.length > 0) {
      flush()
    }
    current.push(block)
    usedH = h
  }

  flush()

  if (pages.length <= 1) {
    return [slide]
  }

  return pages.map((blocks, idx) => ({
    kind: 'content',
    title: slide.title,
    blocks,
    notes: idx === 0 ? slide.notes : [],
    partIndex: idx + 1,
    partTotal: pages.length
  }))
}

function finalizeLogicalSlide(slide: SlideModel): SlideModel {
  if (slide.kind === 'content') return slide

  // A cover or section slide stays clean if it has at most one short subtitle paragraph.
  const nonHrBlocks = slide.blocks.filter(b => b.type !== 'hr')
  if (nonHrBlocks.length === 0) {
    return { ...slide, blocks: [] }
  }

  if (nonHrBlocks.length === 1 && nonHrBlocks[0].type === 'paragraph') {
    const subtitle = runsToPlainText(nonHrBlocks[0].runs)
    if (subtitle.length <= 180) {
      return {
        ...slide,
        subtitle: slide.subtitle ? `${slide.subtitle}\n${subtitle}` : subtitle,
        blocks: []
      }
    }
  }

  // Substantial content directly under a section heading becomes a regular content slide so nothing is lost.
  return {
    ...slide,
    kind: 'content',
    blocks: nonHrBlocks
  }
}

export function buildSlidesFromMarkdown(
  markdown: string,
  options: SlideBuildOptions = {}
): SlideModel[] {
  const {
    headingLevel = 2,
    aspectRatio = '16x9',
    includeFrontMatterCover = true,
    fallbackTitle = '',
    renderedDiagrams
  } = options

  const { frontMatter, body } = extractFrontMatter(markdown)
  const tokens = marked.lexer(body, { gfm: true, breaks: false })

  const headingDepths: number[] = []
  for (const token of tokens) {
    if (token.type === 'heading') {
      headingDepths.push((token as Tokens.Heading).depth)
    }
  }

  // If the document has no headings at or above the chosen split level, fall back
  // to the shallowest heading level present so the deck still splits naturally.
  let effectiveSplitLevel: number = headingLevel
  const hasMatchingHeading = headingDepths.some(d => d <= headingLevel)
  if (!hasMatchingHeading && headingDepths.length > 0) {
    effectiveSplitLevel = Math.min(...headingDepths)
  }

  const rawSlides: SlideModel[] = []
  let hasCoverSlide = false

  if (includeFrontMatterCover && (frontMatter.title || frontMatter.subtitle || frontMatter.author || frontMatter.date)) {
    const meta: string[] = []
    if (frontMatter.author) meta.push(frontMatter.author)
    if (frontMatter.date) meta.push(frontMatter.date)
    rawSlides.push({
      kind: 'cover',
      title: frontMatter.title || fallbackTitle || 'Presentation',
      subtitle: frontMatter.subtitle || frontMatter.description,
      meta,
      blocks: [],
      notes: []
    })
    hasCoverSlide = true
  }

  let currentSlide: SlideModel | null = null

  const ensureSlide = (): SlideModel => {
    if (!currentSlide) {
      currentSlide = {
        kind: 'content',
        title: fallbackTitle || frontMatter.title || '',
        blocks: [],
        notes: []
      }
      rawSlides.push(currentSlide)
    }
    return currentSlide
  }

  for (const token of tokens) {
    if (token.type === 'heading') {
      const heading = token as Tokens.Heading
      if (heading.depth <= effectiveSplitLevel) {
        const runs = extractInlineRuns(heading.tokens)
        const title = runsToPlainText(runs) || decodeHtmlEntities(heading.text)
        const isSectionDivider = effectiveSplitLevel >= 2 && heading.depth < effectiveSplitLevel
        let kind: SlideModel['kind'] = 'content'
        if (isSectionDivider) {
          if (!hasCoverSlide && rawSlides.length === 0 && heading.depth === 1) {
            kind = 'cover'
            hasCoverSlide = true
          } else {
            kind = 'section'
          }
        }
        currentSlide = {
          kind,
          title,
          blocks: [],
          notes: []
        }
        rawSlides.push(currentSlide)
        continue
      }
    }

    const { blocks, note } = tokenToBlocks(token)
    if (note) {
      ensureSlide().notes.push(note)
    }
    if (blocks.length > 0) {
      const slide = ensureSlide()
      slide.blocks.push(...blocks)
    }
  }

  const dims = getSlideDimensions(aspectRatio)
  const paginated: SlideModel[] = []

  for (const slide of rawSlides) {
    const finalized = finalizeLogicalSlide(slide)
    paginated.push(...paginateContentSlide(finalized, dims, renderedDiagrams))
  }

  if (paginated.length === 0) {
    paginated.push({
      kind: 'cover',
      title: fallbackTitle || 'Untitled Presentation',
      blocks: [],
      notes: []
    })
  }

  return paginated
}
