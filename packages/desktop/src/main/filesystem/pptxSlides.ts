import type { Token, Tokens } from 'marked'
import {
  decodeHtmlEntities,
  parsePptxMarkdown,
  type PptxInlineDiffToken,
  type PptxMarkToken,
  type PptxMathToken,
  type PptxScriptToken
} from '@shared/pptxMarkdown'
import {
  composeFontSizeSpec,
  parsePptxInlineStyle,
  resolveRunFontSize,
  type PptxFontSizeSpec
} from '@shared/pptxInlineStyle'
import {
  PPTX_DIAGRAM_LANGUAGES,
  pptxCodeBlockKey,
  pptxDiagramBlockKey,
  type PptxAspectRatio,
  type PptxCodeRun,
  type PptxFormula,
  type PptxHeadingSplitLevel,
  type PptxMedia,
  type PptxRenderedDiagram
} from '@shared/types/pptxExport'
export { extractFrontMatter, type FrontMatterData } from '@shared/pptxMarkdown'

type SlideMedia =
  | { type: 'image'; src: string; alt: string; title?: string; image?: PptxRenderedDiagram }
  | { type: 'math'; tex: string; image?: PptxFormula['image'] }

export interface SlideTextRun {
  media?: SlideMedia
  text: string
  bold?: boolean
  italic?: boolean
  strike?: boolean
  underline?: boolean
  code?: boolean
  kbd?: boolean
  mark?: boolean
  subscript?: boolean
  superscript?: boolean
  diff?: 'add' | 'del'
  color?: string
  backgroundColor?: string
  fontSize?: PptxFontSizeSpec
  fontFamily?: string
  href?: string
}

export interface SlideListItem {
  runs: SlideTextRun[]
  level: number
  ordered: boolean
  index: number
  checked?: boolean
  continuation?: boolean
}

export type GithubAlertKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION'

export type SlideBlock =
  | { type: 'subheading'; level: number; text: string; runs: SlideTextRun[] }
  | { type: 'paragraph'; runs: SlideTextRun[] }
  | { type: 'list'; ordered: boolean; start: number; items: SlideListItem[] }
  | { type: 'blockquote'; runs: SlideTextRun[]; alertKind?: GithubAlertKind; alertContinuation?: boolean }
  | {
    type: 'code'
    lang: string
    text: string
    diagramKey?: string
    highlightedLines?: PptxCodeRun[][]
    fontSize?: number
  }
  | {
    type: 'table'
    headers: SlideTextRun[][]
    rows: SlideTextRun[][][]
    align: Array<'left' | 'center' | 'right' | null>
  }
  | SlideMedia
  | { type: 'hr' }

export interface SlideModel {
  kind: 'cover' | 'section' | 'content'
  title: string
  titleRuns?: SlideTextRun[]
  subtitle?: string
  subtitleRuns?: SlideTextRun[]
  meta?: string[]
  blocks: SlideBlock[]
  notes: string[]
  partIndex?: number
  partTotal?: number
}

export interface SlideBuildOptions extends Partial<PptxMedia> {
  headingLevel?: PptxHeadingSplitLevel
  aspectRatio?: PptxAspectRatio
  includeFrontMatterCover?: boolean
  fallbackTitle?: string
  images?: Map<string, PptxRenderedDiagram>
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

export interface ContentSlideLayout {
  hasTitle: boolean
  titleFontSize: number
  titleFontScale: number
  titleWidth: number
  titleY: number
  titleH: number
  titleWrapped: boolean
  dividerY: number
  contentStartY: number
  availableH: number
}

export interface CoverSlideLayout {
  titleFontSize: number
  titleY: number
  titleH: number
  titleValign: 'top' | 'bottom'
  barY: number
  subtitleY: number
  subtitleH: number
  fontScale: number
  fits: boolean
}

export interface SectionSlideLayout {
  titleFontSize: number
  barY: number
  titleY: number
  titleH: number
  subtitleY: number
  subtitleH: number
  fontScale: number
  fits: boolean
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

function runsToPlainText(runs: SlideTextRun[]): string {
  return runs.map(run => run.text).join('').trim()
}

interface InlineStyleContext {
  bold?: boolean
  italic?: boolean
  strike?: boolean
  underline?: boolean
  code?: boolean
  kbd?: boolean
  mark?: boolean
  subscript?: boolean
  superscript?: boolean
  diff?: 'add' | 'del'
  color?: string
  backgroundColor?: string
  fontSize?: PptxFontSizeSpec
  fontFamily?: string
  href?: string
}

interface InlineHtmlState {
  style: InlineStyleContext
  stack: Array<{ tag: string; prev: InlineStyleContext }>
  ignoredTag: 'script' | 'style' | null
}

const TRACKED_INLINE_TAGS = new Set([
  'u', 'ins', 'mark', 'sub', 'sup', 'b', 'strong', 'i', 'em',
  's', 'del', 'strike', 'code', 'kbd', 'a', 'span'
])

const HTML_SEGMENT_REG = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?[a-z][a-z0-9-]*(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?\s*\/?>/gi
const HTML_TAG_REG = /^<(\/?)([a-z][a-z0-9-]*)([\s\S]*?)(\/?)>$/i
const HTML_ATTR_REG = /\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g

function isSafeHtmlHref(href: string): boolean {
  return /^(?:https?:\/\/|mailto:)/i.test(href.trim())
}

function parseTagAttributes(rawAttrs: string): Map<string, string> {
  const attrs = new Map<string, string>()
  for (const match of rawAttrs.matchAll(HTML_ATTR_REG)) {
    attrs.set(match[1].toLowerCase(), decodeHtmlEntities(match[2] ?? match[3] ?? match[4]))
  }
  return attrs
}

function buildStyledRun(text: string, style: InlineStyleContext, code = false): SlideTextRun {
  const run: SlideTextRun = { text }
  if (style.bold) run.bold = true
  if (style.italic) run.italic = true
  if (style.strike) run.strike = true
  if (style.underline) run.underline = true
  if (code || style.code) run.code = true
  if (style.kbd) run.kbd = true
  if (style.mark) run.mark = true
  if (style.subscript) run.subscript = true
  if (style.superscript) run.superscript = true
  if (style.diff) run.diff = style.diff
  if (style.color) run.color = style.color
  if (style.backgroundColor) run.backgroundColor = style.backgroundColor
  if (style.fontSize) run.fontSize = { ...style.fontSize }
  if (style.fontFamily) run.fontFamily = style.fontFamily
  if (style.href) run.href = style.href
  return run
}

function cloneRunWithText(run: SlideTextRun, text: string): SlideTextRun {
  return {
    ...run,
    ...(run.fontSize ? { fontSize: { ...run.fontSize } } : {}),
    text
  }
}

function pushRun(target: SlideTextRun[], text: string, style: InlineStyleContext, code = false): void {
  if (!text) return
  const decoded = decodeHtmlEntities(text)
  if (!decoded) return
  target.push(buildStyledRun(decoded, style, code))
}

function applyOpeningInlineTag(tag: string, rawAttrs: string, state: InlineHtmlState): void {
  // Always push tracked tags onto the stack so inner unstyled tags balance their own closing tags.
  state.stack.push({ tag, prev: { ...state.style } })
  const next: InlineStyleContext = { ...state.style }

  switch (tag) {
    case 'u':
    case 'ins':
      next.underline = true
      break
    case 'mark':
      next.mark = true
      break
    case 'sub':
      next.subscript = true
      next.superscript = undefined
      break
    case 'sup':
      next.superscript = true
      next.subscript = undefined
      break
    case 'b':
    case 'strong':
      next.bold = true
      break
    case 'i':
    case 'em':
      next.italic = true
      break
    case 's':
    case 'del':
    case 'strike':
      next.strike = true
      break
    case 'code':
      next.code = true
      break
    case 'kbd':
      next.kbd = true
      next.code = true
      break
    case 'a': {
      const href = parseTagAttributes(rawAttrs).get('href')?.trim()
      if (href && isSafeHtmlHref(href)) next.href = href
      break
    }
    case 'span': {
      const styleAttr = parseTagAttributes(rawAttrs).get('style')
      const parsed = parsePptxInlineStyle(styleAttr)
      if (parsed) {
        if (parsed.color) next.color = parsed.color
        if (parsed.backgroundColor) next.backgroundColor = parsed.backgroundColor
        if (parsed.fontFamily) next.fontFamily = parsed.fontFamily
        if (parsed.fontSize) next.fontSize = composeFontSizeSpec(next.fontSize, parsed.fontSize)
      }
      break
    }
  }

  state.style = next
}

function applyClosingInlineTag(tag: string, state: InlineHtmlState): void {
  for (let i = state.stack.length - 1; i >= 0; i--) {
    if (state.stack[i].tag === tag) {
      state.style = state.stack[i].prev
      state.stack.length = i
      return
    }
  }
}

function applyInlineHtml(html: string, state: InlineHtmlState, runs: SlideTextRun[]): void {
  let offset = 0
  for (const match of html.matchAll(HTML_SEGMENT_REG)) {
    const plain = html.slice(offset, match.index)
    if (plain && !state.ignoredTag) pushRun(runs, plain, state.style)
    offset = match.index + match[0].length

    const segment = match[0]
    if (segment.startsWith('<!--') || /^<(?:script|style)\b[^>]*>[\s\S]*<\/(?:script|style)\s*>$/i.test(segment)) {
      continue
    }

    const parsedTag = HTML_TAG_REG.exec(segment)
    if (!parsedTag) continue
    const isClosing = parsedTag[1] === '/'
    const tag = parsedTag[2].toLowerCase()
    const rawAttrs = parsedTag[3] ?? ''
    const isSelfClosing = parsedTag[4] === '/'

    if (tag === 'script' || tag === 'style') {
      if (isClosing && state.ignoredTag === tag) state.ignoredTag = null
      else if (!isClosing && !isSelfClosing && !state.ignoredTag) state.ignoredTag = tag
      continue
    }
    if (state.ignoredTag) continue

    if (tag === 'br') {
      runs.push({ text: '\n' })
      continue
    }
    if (!TRACKED_INLINE_TAGS.has(tag)) continue

    if (isClosing) {
      applyClosingInlineTag(tag, state)
    } else if (!isSelfClosing) {
      applyOpeningInlineTag(tag, rawAttrs, state)
    }
  }

  const tail = html.slice(offset)
  if (tail && !state.ignoredTag) pushRun(runs, tail, state.style)
}

function imageLabel(value?: string | null): string {
  if (!value) return ''
  const text = decodeHtmlEntities(value).trim()
  return /(?:https?:\/\/|file:\/\/|am-image:|data:image\/|am3:|~ami-)/i.test(text) ? '' : text.slice(0, 100)
}

function extractInlineRuns(tokens: Token[] | undefined, style: InlineStyleContext = {}): SlideTextRun[] {
  if (!tokens || tokens.length === 0) return []
  const runs: SlideTextRun[] = []
  const htmlState: InlineHtmlState = { style: { ...style }, stack: [], ignoredTag: null }

  for (const token of tokens) {
    if (htmlState.ignoredTag && token.type !== 'html') continue
    const current = htmlState.style
    switch (token.type) {
      case 'text': {
        const textToken = token as Tokens.Text
        if (textToken.tokens && textToken.tokens.length > 0) {
          runs.push(...extractInlineRuns(textToken.tokens, current))
        } else {
          pushRun(runs, textToken.text, current)
        }
        break
      }
      case 'escape': {
        const esc = token as Tokens.Escape
        pushRun(runs, esc.text, current)
        break
      }
      case 'strong': {
        const strong = token as Tokens.Strong
        runs.push(...extractInlineRuns(strong.tokens, { ...current, bold: true }))
        break
      }
      case 'em': {
        const em = token as Tokens.Em
        runs.push(...extractInlineRuns(em.tokens, { ...current, italic: true }))
        break
      }
      case 'del': {
        const del = token as Tokens.Del
        runs.push(...extractInlineRuns(del.tokens, { ...current, strike: true }))
        break
      }
      case 'codespan': {
        const code = token as Tokens.Codespan
        pushRun(runs, code.text, current, true)
        break
      }
      case 'pptxMark': {
        const mark = token as PptxMarkToken
        runs.push(...extractInlineRuns(mark.tokens, { ...current, mark: true }))
        break
      }
      case 'pptxSuperscript': {
        const sup = token as PptxScriptToken
        pushRun(runs, sup.text, { ...current, superscript: true, subscript: undefined })
        break
      }
      case 'pptxSubscript': {
        const sub = token as PptxScriptToken
        pushRun(runs, sub.text, { ...current, subscript: true, superscript: undefined })
        break
      }
      case 'pptxInlineDiff': {
        const diff = token as PptxInlineDiffToken
        const diffStyle: InlineStyleContext = diff.kind === 'add'
          ? { ...current, diff: 'add', underline: true }
          : { ...current, diff: 'del', strike: true }
        pushRun(runs, diff.text, diffStyle)
        break
      }
      case 'link': {
        const link = token as Tokens.Link
        const nextStyle: InlineStyleContext = { ...current, href: link.href }
        if (link.tokens && link.tokens.length > 0) {
          runs.push(...extractInlineRuns(link.tokens, nextStyle))
        } else {
          pushRun(runs, link.text || link.href, nextStyle)
        }
        break
      }
      case 'image': {
        const img = token as Tokens.Image
        const alt = imageLabel(img.text)
        const title = imageLabel(img.title) || undefined
        runs.push({
          ...buildStyledRun('[' + (alt || title || 'image') + ']', current),
          media: { type: 'image', src: img.href, alt, title }
        })
        break
      }
      case 'pptxMath': {
        const { text: tex, rendered, display } = token as PptxMathToken
        const run = buildStyledRun(rendered?.text || tex, current)
        if (display || rendered?.image) run.media = { type: 'math', tex, image: rendered?.image }
        runs.push(run)
        break
      }
      case 'br': {
        runs.push({ text: '\n' })
        break
      }
      case 'html': {
        applyInlineHtml((token as Tokens.HTML).text, htmlState, runs)
        break
      }
      default: {
        if ('tokens' in token && Array.isArray(token.tokens)) {
          runs.push(...extractInlineRuns(token.tokens, current))
        } else if ('text' in token && typeof token.text === 'string') {
          pushRun(runs, token.text, current)
        }
      }
    }
  }

  return mergeAdjacentRuns(runs)
}

function fontSizeEquals(a: PptxFontSizeSpec | undefined, b: PptxFontSizeSpec | undefined): boolean {
  if (!a && !b) return true
  if (!a || !b || a.kind !== b.kind) return false
  return a.kind === 'pt' && b.kind === 'pt' ? a.value === b.value : a.kind === 'em' && b.kind === 'em' && a.factor === b.factor
}

function sameRunStyle(a: SlideTextRun, b: SlideTextRun): boolean {
  return (
    !a.media && !b.media &&
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.strike === b.strike &&
    a.underline === b.underline &&
    a.code === b.code &&
    a.kbd === b.kbd &&
    a.mark === b.mark &&
    a.subscript === b.subscript &&
    a.superscript === b.superscript &&
    a.diff === b.diff &&
    a.color === b.color &&
    a.backgroundColor === b.backgroundColor &&
    a.fontFamily === b.fontFamily &&
    a.href === b.href &&
    fontSizeEquals(a.fontSize, b.fontSize)
  )
}

function mergeAdjacentRuns(runs: SlideTextRun[]): SlideTextRun[] {
  const merged: SlideTextRun[] = []
  for (const run of runs) {
    const prev = merged[merged.length - 1]
    if (prev && prev.text !== '\n' && run.text !== '\n' && sameRunStyle(prev, run)) {
      prev.text += run.text
    } else {
      merged.push(cloneRunWithText(run, run.text))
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

// DrawingML paragraphs cannot contain pictures. Split at the original position before pagination.
function splitMedia(runs: SlideTextRun[], textBlock: (part: SlideTextRun[]) => SlideBlock): SlideBlock[] {
  if (!runs.some(run => run.media)) return runs.length ? [textBlock(runs)] : []
  const blocks: SlideBlock[] = []
  let part: SlideTextRun[] = []
  const flush = () => {
    if (runsToPlainText(part)) {
      part[0].text = part[0].text.trimStart()
      const last = part[part.length - 1]
      last.text = last.text.trimEnd()
      blocks.push(textBlock(part))
    }
    part = []
  }
  for (const run of runs) {
    if (run.media) {
      flush()
      blocks.push(run.media)
    } else {
      part.push(run)
    }
  }
  flush()
  return blocks
}

function listBlocks(list: Tokens.List): SlideBlock[] {
  const blocks: SlideBlock[] = []
  for (const item of flattenListItems(list)) {
    let first = true
    const parts = splitMedia(item.runs, runs => {
      if (!first) return { type: 'paragraph', runs }
      first = false
      return { type: 'list', ordered: item.ordered, start: item.index, items: [{ ...item, runs }] }
    })
    for (const part of parts) {
      const prev = blocks[blocks.length - 1]
      if (prev?.type === 'list' && part.type === 'list') prev.items.push(...part.items)
      else blocks.push(part)
    }
  }
  return blocks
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
      } else if (child.type === 'code') {
        const codeBlock = child as Tokens.Code
        inlineTokens.push({ type: 'codespan', raw: codeBlock.text, text: codeBlock.text } as Tokens.Codespan)
      } else if (child.type === 'blockquote') {
        inlineTokens.push(...(child as Tokens.Blockquote).tokens)
      } else if (
        child.type !== 'checkbox' &&
        child.type !== 'space' &&
        child.type !== 'hr' &&
        child.type !== 'table' &&
        child.type !== 'def'
      ) {
        inlineTokens.push(child)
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

function extractBlockquote(token: Tokens.Blockquote): SlideBlock[] {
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
    } else if (child.type === 'pptxMath' || child.type === 'blockquote') {
      allRuns.push(...extractInlineRuns([child]))
    } else if ('text' in child && typeof child.text === 'string') {
      allRuns.push({ text: decodeHtmlEntities(child.text) })
    }
  }

  if (allRuns.length === 0) return []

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

  return splitMedia(mergeAdjacentRuns(allRuns), runs => ({ type: 'blockquote', runs, alertKind }))
}

function runImages(runs: SlideTextRun[]): SlideMedia[] {
  return runs.flatMap(run => run.media?.type === 'image' ? [run.media] : [])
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
      return { blocks: [] }
    }

    case 'hr':
      return { blocks: [{ type: 'hr' }] }

    case 'heading': {
      const h = token as Tokens.Heading
      const runs = extractInlineRuns(h.tokens)
      const text = runsToPlainText(runs)
      return {
        blocks: [{ type: 'subheading', level: h.depth, text, runs }, ...runImages(runs)]
      }
    }

    case 'paragraph': {
      const p = token as Tokens.Paragraph
      if (/^\s*\[toc\]\s*$/i.test(p.text)) {
        return { blocks: [] }
      }
      return { blocks: splitMedia(extractInlineRuns(p.tokens), runs => ({ type: 'paragraph', runs })) }
    }

    case 'pptxMath':
      return { blocks: splitMedia(extractInlineRuns([token]), runs => ({ type: 'paragraph', runs })) }

    case 'list':
      return { blocks: listBlocks(token as Tokens.List) }

    case 'blockquote':
      return { blocks: extractBlockquote(token as Tokens.Blockquote) }

    case 'code': {
      const code = token as Tokens.Code
      const lang = (code.lang || '').trim().split(/\s+/)[0] || ''
      const normalizedLang = lang.toLowerCase()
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
        blocks: [
          { type: 'table', headers, rows, align: table.align },
          ...runImages(headers.flat()), ...rows.flatMap(row => runImages(row.flat()))
        ]
      }
    }

    default:
      return { blocks: [] }
  }
}

function isWideCodePoint(code: number): boolean {
  return (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0x3000 && code <= 0x303f) ||
    code >= 0x1f300
  )
}

function charWidthInches(ch: string, fontSizePt: number, bold: boolean, mono: boolean): number {
  const code = ch.codePointAt(0) ?? 0
  const wide = isWideCodePoint(code)
  if (mono) {
    if (ch === '\t') return 4 * 0.6 * (fontSizePt / 72)
    return (wide ? 1.12 : 0.6) * (fontSizePt / 72)
  }
  const factor = wide ? (bold ? 1.1 : 1.05) : (bold ? 0.62 : 0.58)
  return factor * (fontSizePt / 72)
}

function measureTextWidthInches(text: string, fontSizePt: number, bold: boolean, mono: boolean): number {
  let width = 0
  for (const ch of text) {
    width += charWidthInches(ch, fontSizePt, bold, mono)
  }
  return width
}

function estimateWrappedLines(text: string, widthInches: number, fontSizePt: number, mono = false): number {
  const safeWidth = Math.max(0.6, widthInches)
  let totalLines = 0
  for (const line of text.split('\n')) {
    const lineWidth = measureTextWidthInches(line, fontSizePt, false, mono)
    totalLines += Math.max(1, Math.ceil(lineWidth / safeWidth))
  }
  return Math.max(1, totalLines)
}

interface WrappedVisualLine {
  runs: SlideTextRun[]
  height: number
  hardBreakAfter: boolean
}

function segmentWrapUnits(text: string): string[] {
  const units: string[] = []
  let latinBuf = ''
  const flushLatin = () => {
    if (latinBuf) {
      units.push(latinBuf)
      latinBuf = ''
    }
  }
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === ' ' || ch === '\t' || isWideCodePoint(code)) {
      flushLatin()
      units.push(ch)
    } else {
      latinBuf += ch
    }
  }
  flushLatin()
  return units
}

function wrapRunsToVisualLines(
  runs: SlideTextRun[],
  widthInches: number,
  baseFontSize: number,
  lineHeightFactor = 1.38,
  baseBold = false,
  hardBreakExtraInches = 0
): WrappedVisualLine[] {
  const safeWidth = Math.max(0.6, widthInches)
  if (runs.length === 0) {
    return [{ runs: [], height: (baseFontSize / 72) * lineHeightFactor, hardBreakAfter: false }]
  }

  const visualLines: WrappedVisualLine[] = []
  let lineRuns: SlideTextRun[] = []
  let lineWidth = 0
  let lineMaxPt = baseFontSize

  const pushSegmentToLine = (sourceRun: SlideTextRun, segment: string, segWidth: number, runPt: number) => {
    const prev = lineRuns[lineRuns.length - 1]
    if (prev && sameRunStyle(prev, sourceRun)) {
      prev.text += segment
    } else {
      lineRuns.push(cloneRunWithText(sourceRun, segment))
    }
    lineWidth += segWidth
    if (runPt > lineMaxPt) lineMaxPt = runPt
  }

  const commitLine = (hardBreakAfter: boolean) => {
    visualLines.push({
      runs: lineRuns,
      height: (lineMaxPt / 72) * lineHeightFactor + (hardBreakAfter ? hardBreakExtraInches : 0),
      hardBreakAfter
    })
    lineRuns = []
    lineWidth = 0
    lineMaxPt = baseFontSize
  }

  for (const run of runs) {
    const runPt = run.fontSize
      ? resolveRunFontSize(run.fontSize, baseFontSize)
      : (run.code || run.kbd ? Math.max(9.5, baseFontSize - 1) : baseFontSize)
    const isBold = Boolean(run.bold || baseBold)
    const isMono = Boolean(run.code || run.kbd)
    const hardParts = run.text.split('\n')

    for (let partIdx = 0; partIdx < hardParts.length; partIdx++) {
      if (partIdx > 0) commitLine(true)
      const part = hardParts[partIdx]
      if (!part) continue

      for (const unit of segmentWrapUnits(part)) {
        const unitW = measureTextWidthInches(unit, runPt, isBold, isMono)
        if (unitW <= safeWidth) {
          if (lineWidth > 0 && lineWidth + unitW > safeWidth) {
            commitLine(false)
          }
          pushSegmentToLine(run, unit, unitW, runPt)
        } else {
          // Break single oversized tokens by code point so no token overflows horizontally.
          for (const ch of unit) {
            const chW = charWidthInches(ch, runPt, isBold, isMono)
            if (lineWidth > 0 && lineWidth + chW > safeWidth) {
              commitLine(false)
            }
            pushSegmentToLine(run, ch, chW, runPt)
          }
        }
      }
    }
  }

  commitLine(false)
  return visualLines
}

function visualLinesToRuns(lines: WrappedVisualLine[]): SlideTextRun[] {
  const combined: SlideTextRun[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    for (const run of line.runs) {
      combined.push(cloneRunWithText(run, run.text))
    }
    if (line.hardBreakAfter && i < lines.length - 1) {
      combined.push({ text: '\n' })
    }
  }
  return mergeAdjacentRuns(combined)
}

function splitRunsByHeight(
  runs: SlideTextRun[],
  widthInches: number,
  baseFontSize: number,
  lineHeightFactor: number,
  firstPageBudget: number,
  nextPageBudget: number,
  baseBold = false,
  hardBreakExtraInches = 0
): SlideTextRun[][] {
  const lines = wrapRunsToVisualLines(
    runs,
    widthInches,
    baseFontSize,
    lineHeightFactor,
    baseBold,
    hardBreakExtraInches
  )
  const chunks: SlideTextRun[][] = []
  let cursor = 0
  let pageIndex = 0

  while (cursor < lines.length) {
    const budget = Math.max(0.25, pageIndex === 0 ? firstPageBudget : nextPageBudget)
    const slice: WrappedVisualLine[] = []
    let used = 0

    while (cursor < lines.length) {
      const next = lines[cursor]
      if (slice.length > 0 && used + next.height > budget) break
      slice.push(next)
      used += next.height
      cursor++
    }

    chunks.push(visualLinesToRuns(slice))
    pageIndex++
  }

  return chunks
}

export function maxRunFontSize(runs: SlideTextRun[] | undefined, baseFontSize: number): number {
  if (!runs || runs.length === 0) return baseFontSize
  let maxPt = baseFontSize
  for (const run of runs) {
    if (!run.fontSize) continue
    const pt = resolveRunFontSize(run.fontSize, baseFontSize)
    if (pt > maxPt) maxPt = pt
  }
  return maxPt
}

export function estimateRunsHeight(
  runs: SlideTextRun[],
  widthInches: number,
  baseFontSize: number,
  lineHeightFactor = 1.38,
  baseBold = false,
  hardBreakExtraInches = 0
): number {
  const lines = wrapRunsToVisualLines(
    runs,
    widthInches,
    baseFontSize,
    lineHeightFactor,
    baseBold,
    hardBreakExtraInches
  )
  return lines.reduce((sum, line) => sum + line.height, 0)
}

/**
 * Compute title box, divider position, and remaining content budget consistently for
 * both slide pagination and slide rendering.
 */
export function computeContentSlideLayout(
  model: Pick<SlideModel, 'title' | 'titleRuns'>,
  dims: SlideDimensions,
  hasPartBadge: boolean
): ContentSlideLayout {
  const hasTitle = model.title.trim().length > 0
  if (!hasTitle) {
    const contentStartY = 0.55
    return {
      hasTitle: false,
      titleFontSize: 24,
      titleFontScale: 1,
      titleWidth: dims.contentWidth,
      titleY: 0.34,
      titleH: 0,
      titleWrapped: false,
      dividerY: 0,
      contentStartY,
      availableH: Math.max(1.2, dims.height - contentStartY - dims.contentBottom)
    }
  }

  const titleFontSize = model.title.length > 44 ? 20 : 24
  const titleWidth = hasPartBadge ? dims.contentWidth - 0.95 : dims.contentWidth
  const titleRuns = model.titleRuns && model.titleRuns.length > 0 ? model.titleRuns : [{ text: model.title }]
  const titleY = 0.34
  const maxTitleH = Math.max(1.4, dims.height * 0.42)
  // Account for horizontal text-box padding so multi-line titles never under-estimate wrapping.
  const lines = wrapRunsToVisualLines(titleRuns, Math.max(2, titleWidth - 0.12), titleFontSize, 1.36, true)
  const rawTitleH = lines.reduce((sum, line) => sum + line.height, 0) + 0.12

  let titleFontScale = 1
  let titleH = Math.max(0.58, rawTitleH)
  if (titleH > maxTitleH) {
    titleFontScale = Math.max(0.55, (maxTitleH - 0.12) / Math.max(0.2, rawTitleH - 0.12))
    titleH = maxTitleH
  }

  const dividerY = Math.max(1.0, titleY + titleH + 0.08)
  const contentStartY = Math.max(dims.contentTop, dividerY + 0.18)
  const availableH = Math.max(1.2, dims.height - contentStartY - dims.contentBottom)

  return {
    hasTitle: true,
    titleFontSize,
    titleFontScale,
    titleWidth,
    titleY,
    titleH,
    titleWrapped: lines.length > 1,
    dividerY,
    contentStartY,
    availableH
  }
}

export function computeCoverSlideLayout(
  model: Pick<SlideModel, 'title' | 'titleRuns' | 'subtitle' | 'subtitleRuns' | 'meta'>,
  dims: SlideDimensions
): CoverSlideLayout {
  const titleFontSize = model.title.length > 48 ? 28 : model.title.length > 28 ? 32 : 38
  const titleW = dims.width - 1.5
  const titleRuns = model.titleRuns && model.titleRuns.length > 0 ? model.titleRuns : [{ text: model.title }]
  const hasSubtitle = Boolean(model.subtitle || (model.subtitleRuns && model.subtitleRuns.length > 0))
  const subtitleW = dims.width - 1.6
  const subtitleRuns = model.subtitleRuns && model.subtitleRuns.length > 0
    ? model.subtitleRuns
    : (model.subtitle ? [{ text: model.subtitle }] : [])
  const hasMeta = Boolean(model.meta && model.meta.length > 0)

  const minTop = 0.55
  const bottomLimit = hasMeta ? dims.height - 0.95 : dims.height - 0.45
  const actualTitleH = estimateRunsHeight(titleRuns, Math.max(2, titleW - 0.12), titleFontSize, 1.34, true) + 0.16
  const actualSubtitleH = hasSubtitle
    ? estimateRunsHeight(subtitleRuns, Math.max(2, subtitleW - 0.12), 17, 1.4, false, PARAGRAPH_HARD_BREAK_SPACE) + 0.16
    : 0

  const defaultTitleH = Math.max(Math.min(1.8, dims.height * 0.3), actualTitleH)
  const defaultTitleY = dims.height * 0.3
  const defaultBarY = defaultTitleY + defaultTitleH + 0.16
  const defaultSubtitleY = defaultBarY + 0.24
  const defaultBottom = hasSubtitle ? defaultSubtitleY + actualSubtitleH : defaultBarY + 0.06

  if (defaultBottom <= bottomLimit) {
    return {
      titleFontSize,
      titleY: defaultTitleY,
      titleH: defaultTitleH,
      titleValign: 'bottom',
      barY: defaultBarY,
      subtitleY: defaultSubtitleY,
      subtitleH: Math.max(0.95, bottomLimit - defaultSubtitleY),
      fontScale: 1,
      fits: true
    }
  }

  const compactTitleH = Math.max(0.65, actualTitleH)
  const gapTotal = hasSubtitle ? 0.4 : 0.22
  const neededH = compactTitleH + gapTotal + actualSubtitleH
  const maxSpan = Math.max(1.5, bottomLimit - minTop)

  if (neededH <= maxSpan) {
    const titleY = Math.max(minTop, minTop + (maxSpan - neededH) * 0.4)
    const barY = titleY + compactTitleH + 0.16
    const subtitleY = barY + 0.24
    return {
      titleFontSize,
      titleY,
      titleH: compactTitleH,
      titleValign: 'top',
      barY,
      subtitleY,
      subtitleH: Math.max(0.65, bottomLimit - subtitleY),
      fontScale: 1,
      fits: true
    }
  }

  const fontScale = Math.max(0.55, (maxSpan - gapTotal) / Math.max(0.5, compactTitleH + actualSubtitleH))
  const scaledTitleH = Math.max(0.55, compactTitleH * fontScale)
  const barY = minTop + scaledTitleH + 0.14
  const subtitleY = barY + 0.2
  return {
    titleFontSize,
    titleY: minTop,
    titleH: scaledTitleH,
    titleValign: 'top',
    barY,
    subtitleY,
    subtitleH: Math.max(0.65, bottomLimit - subtitleY),
    fontScale,
    fits: false
  }
}

export function computeSectionSlideLayout(
  model: Pick<SlideModel, 'title' | 'titleRuns' | 'subtitle' | 'subtitleRuns'>,
  dims: SlideDimensions
): SectionSlideLayout {
  const titleFontSize = model.title.length > 42 ? 26 : 34
  const titleW = dims.contentWidth - 0.4
  const titleRuns = model.titleRuns && model.titleRuns.length > 0 ? model.titleRuns : [{ text: model.title }]
  const hasSubtitle = Boolean(model.subtitle || (model.subtitleRuns && model.subtitleRuns.length > 0))
  const subtitleW = dims.contentWidth - 0.6
  const subtitleRuns = model.subtitleRuns && model.subtitleRuns.length > 0
    ? model.subtitleRuns
    : (model.subtitle ? [{ text: model.subtitle }] : [])

  const minTop = 0.55
  const bottomLimit = dims.height - dims.contentBottom - 0.08
  const actualTitleH = estimateRunsHeight(titleRuns, Math.max(2, titleW - 0.12), titleFontSize, 1.34, true) + 0.14
  const actualSubtitleH = hasSubtitle
    ? estimateRunsHeight(subtitleRuns, Math.max(2, subtitleW - 0.12), 16, 1.4, false, PARAGRAPH_HARD_BREAK_SPACE) + 0.16
    : 0

  const defaultBarY = dims.height * 0.36
  const defaultTitleY = defaultBarY + 0.2
  const defaultTitleH = Math.max(1.15, actualTitleH)
  const defaultSubtitleY = defaultBarY + 0.25 + defaultTitleH
  const defaultBottom = hasSubtitle ? defaultSubtitleY + actualSubtitleH : defaultTitleY + defaultTitleH

  if (defaultBottom <= bottomLimit) {
    return {
      titleFontSize,
      barY: defaultBarY,
      titleY: defaultTitleY,
      titleH: defaultTitleH,
      subtitleY: defaultSubtitleY,
      subtitleH: Math.max(0.9, bottomLimit - defaultSubtitleY),
      fontScale: 1,
      fits: true
    }
  }

  const compactTitleH = Math.max(0.65, actualTitleH)
  const gapTotal = hasSubtitle ? 0.38 : 0.2
  const neededH = compactTitleH + gapTotal + actualSubtitleH
  const maxSpan = Math.max(1.5, bottomLimit - minTop)

  if (neededH <= maxSpan) {
    const barY = Math.max(minTop, minTop + (maxSpan - neededH) * 0.4)
    const titleY = barY + 0.2
    const subtitleY = titleY + compactTitleH + 0.18
    return {
      titleFontSize,
      barY,
      titleY,
      titleH: compactTitleH,
      subtitleY,
      subtitleH: Math.max(0.65, bottomLimit - subtitleY),
      fontScale: 1,
      fits: true
    }
  }

  const fontScale = Math.max(0.55, (maxSpan - gapTotal) / Math.max(0.5, compactTitleH + actualSubtitleH))
  const scaledTitleH = Math.max(0.55, compactTitleH * fontScale)
  const titleY = minTop + 0.18
  const subtitleY = titleY + scaledTitleH + 0.16
  return {
    titleFontSize,
    barY: minTop,
    titleY,
    titleH: scaledTitleH,
    subtitleY,
    subtitleH: Math.max(0.65, bottomLimit - subtitleY),
    fontScale,
    fits: false
  }
}

const CODE_LINE_HEIGHT_FACTOR = 1.56
const PARAGRAPH_HARD_BREAK_SPACE = 4 / 72

function codeInnerWidth(contentWidth: number): number {
  return Math.max(2, contentWidth - 0.36)
}

function codeHeaderAndPadding(lang: string): number {
  const headerExtra = lang ? 0.28 : 0.1
  return headerExtra + 0.26 + 0.14
}

export function resolveCodeBlockFontSize(text: string, contentWidth: number): number {
  const innerW = codeInnerWidth(contentWidth)
  const rawLines = text.split(/\r?\n/)
  const wrappedAt12 = rawLines.reduce((sum, line) => sum + estimateWrappedLines(line, innerW, 12, true), 0)
  if (wrappedAt12 <= 9) return 12
  const wrappedAt11 = rawLines.reduce((sum, line) => sum + estimateWrappedLines(line, innerW, 11, true), 0)
  if (wrappedAt11 <= 14) return 11
  return 10
}

function estimateCodeBlockHeight(
  text: string,
  lang: string,
  contentWidth: number,
  fontSize: number
): number {
  const innerW = codeInnerWidth(contentWidth)
  const lineStep = (fontSize / 72) * CODE_LINE_HEIGHT_FACTOR
  const rawLines = text.split(/\r?\n/)
  let wrappedLines = 0
  for (const line of rawLines) {
    wrappedLines += estimateWrappedLines(line, innerW, fontSize, true)
  }
  return wrappedLines * lineStep + codeHeaderAndPadding(lang)
}

function sliceCodeRunsByChars(runs: PptxCodeRun[], startChar: number, endChar: number): PptxCodeRun[] {
  const out: PptxCodeRun[] = []
  let pos = 0
  for (const run of runs) {
    const chars = [...run.text]
    const runStart = pos
    const runEnd = pos + chars.length
    pos = runEnd
    if (runEnd <= startChar || runStart >= endChar) continue
    const from = Math.max(0, startChar - runStart)
    const to = Math.min(chars.length, endChar - runStart)
    const slice = chars.slice(from, to).join('')
    if (!slice) continue
    const prev = out[out.length - 1]
    if (prev && prev.kind === run.kind) prev.text += slice
    else out.push(run.kind ? { text: slice, kind: run.kind } : { text: slice })
  }
  return out
}

function splitLongCodeSourceLine(
  line: string,
  highlightedLine: PptxCodeRun[] | undefined,
  innerWidth: number,
  fontSize: number,
  maxVisualLines: number
): Array<{ text: string; runs?: PptxCodeRun[] }> {
  const chars = [...line]
  if (chars.length === 0) return [{ text: '', ...(highlightedLine ? { runs: highlightedLine } : {}) }]

  const pieces: Array<{ text: string; runs?: PptxCodeRun[] }> = []
  let start = 0
  while (start < chars.length) {
    let end = start
    let visualLines = 1
    let lineW = 0
    while (end < chars.length) {
      const chW = charWidthInches(chars[end], fontSize, false, true)
      if (lineW > 0 && lineW + chW > innerWidth) {
        if (visualLines >= maxVisualLines) break
        visualLines++
        lineW = chW
      } else {
        lineW += chW
      }
      end++
    }
    if (end === start) end = start + 1
    const textSlice = chars.slice(start, end).join('')
    pieces.push({
      text: textSlice,
      ...(highlightedLine ? { runs: sliceCodeRunsByChars(highlightedLine, start, end) } : {})
    })
    start = end
  }
  return pieces
}

function splitCodeBlockByWrappedHeight(
  block: Extract<SlideBlock, { type: 'code' }>,
  contentWidth: number,
  maxHeight: number
): Array<Extract<SlideBlock, { type: 'code' }>> {
  const fontSize = block.fontSize ?? resolveCodeBlockFontSize(block.text, contentWidth)
  const innerW = codeInnerWidth(contentWidth)
  const lineStep = (fontSize / 72) * CODE_LINE_HEIGHT_FACTOR
  const overhead = codeHeaderAndPadding(block.lang)
  const maxVisualLinesPerPage = Math.max(1, Math.floor((maxHeight - overhead) / lineStep))

  const rawLines = block.text.split(/\r?\n/)
  const hasMatchingHighlights = block.highlightedLines !== undefined && block.highlightedLines.length === rawLines.length
  const expanded: Array<{ text: string; runs?: PptxCodeRun[]; visualLines: number }> = []

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
    const hl = hasMatchingHighlights ? block.highlightedLines?.[i] : undefined
    const wrapped = estimateWrappedLines(line, innerW, fontSize, true)
    if (wrapped <= maxVisualLinesPerPage) {
      expanded.push({ text: line, ...(hl ? { runs: hl } : {}), visualLines: wrapped })
    } else {
      for (const piece of splitLongCodeSourceLine(line, hl, innerW, fontSize, maxVisualLinesPerPage)) {
        expanded.push({
          ...piece,
          visualLines: estimateWrappedLines(piece.text, innerW, fontSize, true)
        })
      }
    }
  }

  const slices: Array<Extract<SlideBlock, { type: 'code' }>> = []
  let sliceLines: string[] = []
  let sliceHighlights: PptxCodeRun[][] = []
  let usedVisualLines = 0

  const flushSlice = () => {
    if (sliceLines.length === 0) return
    slices.push({
      type: 'code',
      lang: block.lang,
      text: sliceLines.join('\n'),
      fontSize,
      ...(hasMatchingHighlights ? { highlightedLines: sliceHighlights } : {})
    })
    sliceLines = []
    sliceHighlights = []
    usedVisualLines = 0
  }

  for (const item of expanded) {
    if (sliceLines.length > 0 && usedVisualLines + item.visualLines > maxVisualLinesPerPage) {
      flushSlice()
    }
    sliceLines.push(item.text)
    if (hasMatchingHighlights) sliceHighlights.push(item.runs ?? [])
    usedVisualLines += item.visualLines
  }
  flushSlice()

  return slices
}

export function estimateBlockHeight(
  block: SlideBlock,
  contentWidth: number,
  maxContentHeight: number,
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
): number {
  switch (block.type) {
    case 'subheading': {
      const fontSize = block.level <= 3 ? 18 : 16
      const runs = block.runs.length > 0 ? block.runs : [{ text: block.text }]
      return estimateRunsHeight(runs, contentWidth, fontSize, 1.38, true) + 0.16
    }
    case 'paragraph': {
      return estimateRunsHeight(block.runs, contentWidth, 15.5, 1.4, false, PARAGRAPH_HARD_BREAK_SPACE) + 0.18
    }
    case 'list': {
      let total = 0.08
      for (const item of block.items) {
        total += estimateListItemHeight(item, contentWidth)
      }
      return total + 0.12
    }
    case 'blockquote': {
      const textHeight = estimateRunsHeight(block.runs, contentWidth - 0.45, 14.5, 1.4)
      const badgeExtra = block.alertKind && !block.alertContinuation ? 0.3 : 0
      return textHeight + 0.3 + badgeExtra + 0.14
    }
    case 'code': {
      if (block.diagramKey && renderedDiagrams?.[block.diagramKey]) {
        const diagram = renderedDiagrams[block.diagramKey]
        return estimateVisualHeight(diagram.width, diagram.height, contentWidth, maxContentHeight)
      }
      const codeFontSize = block.fontSize ?? resolveCodeBlockFontSize(block.text, contentWidth)
      return estimateCodeBlockHeight(block.text, block.lang, contentWidth, codeFontSize)
    }
    case 'table': {
      const colCount = Math.max(1, block.headers.length)
      const colWidth = contentWidth / colCount
      const headerHeight = estimateTableRowHeight(block.headers, colWidth, 13, true)
      let bodyHeight = 0
      for (const row of block.rows) {
        bodyHeight += estimateTableRowHeight(row, colWidth, 12.5, false)
      }
      return headerHeight + bodyHeight + 0.18
    }
    case 'image': {
      const caption = block.alt ? 0.28 : 0
      if (!block.image) return 0.8
      return Math.min(maxContentHeight, estimateVisualHeight(
        block.image.width, block.image.height, contentWidth, maxContentHeight - caption
      ) + caption)
    }
    case 'math': {
      const image = block.image
      if (image) {
        return Math.min(maxContentHeight, Math.min(image.heightInches, contentWidth * image.height / image.width) + 0.16)
      }
      const lines = estimateWrappedLines(block.tex, contentWidth - 0.4, 14)
      return Math.min(maxContentHeight, lines * 0.28 + 0.34)
    }
    case 'hr':
      return 0.18
  }
}

function estimateListItemHeight(item: SlideListItem, contentWidth: number): number {
  const indent = Math.min(item.level, 3) * 0.3
  const width = Math.max(2, contentWidth - 0.45 - indent)
  return estimateRunsHeight(item.runs, width, 15, 1.4) + 0.1
}

function estimateTableRowHeight(cells: SlideTextRun[][], colWidth: number, fontSize: number, bold = false): number {
  let maxH = (fontSize / 72) * 1.36
  const innerWidth = Math.max(0.8, colWidth - 0.16)
  for (const cell of cells) {
    const h = estimateRunsHeight(cell, innerWidth, fontSize, 1.36, bold)
    if (h > maxH) maxH = h
  }
  return maxH + 0.16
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

function splitOversizedTableRow(
  row: SlideTextRun[][],
  colCount: number,
  colWidth: number,
  rowBudget: number
): SlideTextRun[][][] {
  const innerWidth = Math.max(0.8, colWidth - 0.16)
  const cellBudget = Math.max(0.45, rowBudget - 0.18)
  const cellChunks: SlideTextRun[][][] = Array.from({ length: colCount }, (_, colIdx) => {
    const cellRuns = row[colIdx] ?? []
    if (cellRuns.length === 0) return [[]]
    return splitRunsByHeight(cellRuns, innerWidth, 12.5, 1.36, cellBudget, cellBudget, false)
  })
  const pageCount = Math.max(1, ...cellChunks.map(chunks => chunks.length))
  return Array.from({ length: pageCount }, (_, pageIdx) =>
    cellChunks.map(chunks => chunks[pageIdx] ?? [])
  )
}

function paginateBlocksWithBudget(
  blocks: SlideBlock[],
  dims: SlideDimensions,
  maxH: number,
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
): SlideBlock[][] {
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

  for (const rawBlock of blocks) {
    // Skip trailing/leading decorative horizontal rules at page boundaries.
    if (rawBlock.type === 'hr' && current.length === 0) continue

    const hasRenderedDiagram = rawBlock.type === 'code' && Boolean(rawBlock.diagramKey && renderedDiagrams?.[rawBlock.diagramKey])
    const block: SlideBlock = rawBlock.type === 'code' && !hasRenderedDiagram && rawBlock.fontSize === undefined
      ? { ...rawBlock, fontSize: resolveCodeBlockFontSize(rawBlock.text, dims.contentWidth) }
      : rawBlock

    const h = estimateBlockHeight(block, dims.contentWidth, maxH, renderedDiagrams)

    if (usedH + h <= maxH + 0.02) {
      current.push(block)
      usedH += h
      continue
    }

    // Split overflowing paragraphs across continuation slides when a single paragraph exceeds a page.
    if (block.type === 'paragraph') {
      if (h <= maxH + 0.02) {
        if (current.length > 0) flush()
        current.push(block)
        usedH = h
        continue
      }
      const overhead = 0.18
      const minUsableFirst = Math.max(0.85, (maxRunFontSize(block.runs, 15.5) / 72) * 1.4 + overhead)
      if (current.length > 0 && maxH - usedH < minUsableFirst) flush()
      const firstBudget = Math.max(0.35, maxH - usedH - overhead)
      const nextBudget = Math.max(0.35, maxH - overhead)
      const chunks = splitRunsByHeight(
        block.runs,
        dims.contentWidth,
        15.5,
        1.4,
        firstBudget,
        nextBudget,
        false,
        PARAGRAPH_HARD_BREAK_SPACE
      )
      chunks.forEach((runs, idx) => {
        const part: SlideBlock = { type: 'paragraph', runs }
        current.push(part)
        usedH += estimateBlockHeight(part, dims.contentWidth, maxH, renderedDiagrams)
        if (idx < chunks.length - 1) flush()
      })
      continue
    }

    // Split oversized subheadings cleanly across pages.
    if (block.type === 'subheading' && h > maxH + 0.02) {
      if (current.length > 0) flush()
      const fontSize = block.level <= 3 ? 18 : 16
      const sourceRuns = block.runs.length > 0 ? block.runs : [{ text: block.text }]
      const budget = Math.max(0.4, maxH - 0.16)
      const chunks = splitRunsByHeight(sourceRuns, dims.contentWidth, fontSize, 1.38, budget, budget, true)
      chunks.forEach((runs, idx) => {
        const part: SlideBlock = { type: 'subheading', level: block.level, text: runsToPlainText(runs), runs }
        current.push(part)
        usedH += estimateBlockHeight(part, dims.contentWidth, maxH, renderedDiagrams)
        if (idx < chunks.length - 1) flush()
      })
      continue
    }

    // Split oversized blockquotes / alerts across slides without repeating the alert badge.
    if (block.type === 'blockquote') {
      if (h <= maxH + 0.02) {
        if (current.length > 0) flush()
        current.push(block)
        usedH = h
        continue
      }
      if (current.length > 0) flush()
      const firstOverhead = 0.44 + (block.alertKind ? 0.3 : 0)
      const nextOverhead = 0.44
      const chunks = splitRunsByHeight(
        block.runs,
        dims.contentWidth - 0.45,
        14.5,
        1.4,
        Math.max(0.4, maxH - firstOverhead),
        Math.max(0.4, maxH - nextOverhead)
      )
      chunks.forEach((runs, idx) => {
        const part: SlideBlock = {
          type: 'blockquote',
          runs,
          ...(block.alertKind ? { alertKind: block.alertKind } : {}),
          ...(idx > 0 && block.alertKind ? { alertContinuation: true } : {})
        }
        current.push(part)
        usedH += estimateBlockHeight(part, dims.contentWidth, maxH, renderedDiagrams)
        if (idx < chunks.length - 1) flush()
      })
      continue
    }

    // Split overflowing lists between items, and split oversized single list items across continuation pages.
    if (block.type === 'list') {
      const listOverhead = 0.2
      const expandedItems: SlideListItem[] = []
      for (const item of block.items) {
        const itemH = estimateListItemHeight(item, dims.contentWidth)
        if (itemH + listOverhead <= maxH + 0.02) {
          expandedItems.push(item)
          continue
        }
        const indent = Math.min(item.level, 3) * 0.3
        const width = Math.max(2, dims.contentWidth - 0.45 - indent)
        const itemBudget = Math.max(0.4, maxH - listOverhead - 0.1)
        const chunks = splitRunsByHeight(item.runs, width, 15, 1.4, itemBudget, itemBudget)
        chunks.forEach((runs, chunkIdx) => {
          expandedItems.push({
            ...item,
            runs,
            ...(chunkIdx > 0 ? { continuation: true } : {})
          })
        })
      }

      let remaining = expandedItems
      while (remaining.length > 0) {
        const chunk: SlideListItem[] = []
        let chunkH = listOverhead
        for (const item of remaining) {
          const itemH = estimateListItemHeight(item, dims.contentWidth)
          if (chunk.length > 0 && usedH + chunkH + itemH > maxH + 0.02) break
          if (chunk.length === 0 && current.length > 0 && usedH + chunkH + itemH > maxH + 0.02) break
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

    // Split tall tables across slides while repeating the header row, including oversized single rows.
    // Header-only tables (rows.length === 0) fall through as indivisible blocks so they move intact to the next slide.
    if (block.type === 'table' && block.rows.length > 0) {
      const colCount = Math.max(1, block.headers.length)
      const colWidth = dims.contentWidth / colCount
      const headerH = estimateTableRowHeight(block.headers, colWidth, 13, true) + 0.18
      const rowBudget = Math.max(0.65, maxH - headerH)
      const expandedRows: SlideTextRun[][][] = []

      for (const row of block.rows) {
        const rowH = estimateTableRowHeight(row, colWidth, 12.5, false)
        if (rowH <= rowBudget + 0.02) {
          expandedRows.push(row)
        } else {
          expandedRows.push(...splitOversizedTableRow(row, colCount, colWidth, rowBudget))
        }
      }

      let remainingRows = expandedRows
      while (remainingRows.length > 0) {
        const chunk: SlideTextRun[][][] = []
        let chunkH = headerH
        for (const row of remainingRows) {
          const rowH = estimateTableRowHeight(row, colWidth, 12.5, false)
          if (chunk.length > 0 && usedH + chunkH + rowH > maxH + 0.02) break
          if (chunk.length === 0 && current.length > 0 && usedH + chunkH + rowH > maxH + 0.02) break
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

    // Split overflowing code blocks (including failed diagram fallbacks) by actual wrapped visual line cost.
    if (block.type === 'code' && !hasRenderedDiagram) {
      if (h <= maxH + 0.02) {
        if (current.length > 0) flush()
        current.push(block)
        usedH = h
        continue
      }
      if (current.length > 0) flush()
      const slices = splitCodeBlockByWrappedHeight(block, dims.contentWidth, maxH)
      slices.forEach((slice, idx) => {
        current.push(slice)
        usedH = estimateBlockHeight(slice, dims.contentWidth, maxH, renderedDiagrams)
        if (idx < slices.length - 1) flush()
      })
      continue
    }

    // Move whole indivisible block onto a fresh continuation slide.
    if (current.length > 0) {
      flush()
    }
    current.push(block)
    usedH = h
  }

  flush()
  return pages
}

function paginateContentSlide(
  slide: SlideModel,
  dims: SlideDimensions,
  renderedDiagrams?: Record<string, PptxRenderedDiagram>
): SlideModel[] {
  if (slide.kind !== 'content' || slide.blocks.length === 0) {
    return [slide]
  }

  const singleLayout = computeContentSlideLayout(slide, dims, false)
  let pages = paginateBlocksWithBudget(slide.blocks, dims, singleLayout.availableH, renderedDiagrams)

  if (pages.length > 1) {
    const multiLayout = computeContentSlideLayout(slide, dims, true)
    if (Math.abs(multiLayout.availableH - singleLayout.availableH) > 0.01) {
      pages = paginateBlocksWithBudget(slide.blocks, dims, multiLayout.availableH, renderedDiagrams)
    }
  }

  if (pages.length <= 1) {
    const singleBlocks = pages[0] ?? slide.blocks
    return [{ ...slide, blocks: singleBlocks }]
  }

  return pages.map((blocks, idx) => ({
    kind: 'content',
    title: slide.title,
    titleRuns: slide.titleRuns,
    blocks,
    notes: idx === 0 ? slide.notes : [],
    partIndex: idx + 1,
    partTotal: pages.length
  }))
}

function finalizeLogicalSlide(slide: SlideModel, dims: SlideDimensions): SlideModel {
  if (slide.kind === 'content') return slide

  // A cover or section slide stays clean if it has at most one short subtitle paragraph that fits the slide.
  const nonHrBlocks = slide.blocks.filter(b => b.type !== 'hr')
  if (nonHrBlocks.length === 0) {
    return { ...slide, blocks: [] }
  }

  if (nonHrBlocks.length === 1 && nonHrBlocks[0].type === 'paragraph') {
    const paragraphRuns = nonHrBlocks[0].runs
    const subtitle = runsToPlainText(paragraphRuns)
    if (subtitle.length <= 180) {
      const existingSubtitleRuns = slide.subtitleRuns ?? (slide.subtitle ? [{ text: slide.subtitle }] : undefined)
      const subtitleRuns = existingSubtitleRuns
        ? [...existingSubtitleRuns, { text: '\n' }, ...paragraphRuns]
        : paragraphRuns
      const candidate: SlideModel = {
        ...slide,
        subtitle: slide.subtitle ? `${slide.subtitle}\n${subtitle}` : subtitle,
        subtitleRuns,
        blocks: []
      }
      const layout = slide.kind === 'cover'
        ? computeCoverSlideLayout(candidate, dims)
        : computeSectionSlideLayout(candidate, dims)
      if (layout.fits) return candidate
    }
  }

  // Substantial or oversized content under a cover/section heading becomes a regular content slide so nothing is clipped.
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
  return buildPptxSlides(parsePptxMarkdown(markdown, options), options)
}

export function buildPptxSlides(
  { frontMatter, tokens }: ReturnType<typeof parsePptxMarkdown>,
  options: SlideBuildOptions
): SlideModel[] {
  const {
    headingLevel = 2,
    aspectRatio = '16x9',
    includeFrontMatterCover = true,
    fallbackTitle = '',
    renderedDiagrams,
    renderedCode
  } = options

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
        const title = runsToPlainText(runs)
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
          titleRuns: runs,
          blocks: runImages(runs),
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
    for (const block of slide.blocks) {
      if (block.type === 'image') {
        block.image = options.images?.get(block.src)
      } else if (block.type === 'code' && !block.diagramKey && renderedCode) {
        const highlighted = renderedCode[pptxCodeBlockKey(block.lang, block.text)]
        if (highlighted) block.highlightedLines = highlighted
      }
    }
    const finalized = finalizeLogicalSlide(slide, dims)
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
