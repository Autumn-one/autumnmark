import type { MarkdownEdit } from '@shared/markdownEdits'
import { applyMarkdownEdits, pageTextEdit, rawMarkdownOffset } from '@shared/markdownEdits'
import { mapCanonicalOffset } from '@shared/reversibleText'
import { findEmbeddedDrawings, findEmbeddedImages, type TState } from '@muyajs/core'
import { parseInline } from '@muyajs/core/inline/parser/lexer'
import { splitQuotePrefix } from '@shared/markdownContextIndex'
import { projectedOffset, renderedCellChanges, renderedTextChanges, type RenderedCellEdit } from './renderedTextChanges'

export { pageTextEdit } from '@shared/markdownEdits'

export function preservePageLineEndings(raw: string, edited: string, preferCrlf: boolean): string {
  if (!raw.includes('\r')) {
    if (!raw.includes('\n') && preferCrlf) return edited.replaceAll('\n', '\r\n')
    return edited
  }
  const current = raw.replace(/\r\n?/g, '\n')
  const edit = pageTextEdit(current, edited)
  if (!edit) return raw
  let rawPrefix = edit.start
  let rawEnd = edit.end
  let removed = 0
  for (const match of raw.matchAll(/\r\n/g)) {
    const position = match.index - removed++
    if (position < edit.start) rawPrefix++
    if (position < edit.end) rawEnd++
  }
  const firstEnding = /\r\n?|\n/.exec(raw)?.[0] ?? '\n'
  return raw.slice(0, rawPrefix) + edit.text.replaceAll('\n', firstEnding) + raw.slice(rawEnd)
}

export const normalizePageText = (text: string): string => text.replace(/\r\n?/g, '\n')

export function getViewportReferenceLabels(state: readonly TState[]): string[] {
  const labels = new Set<string>()
  const stack: Iterator<TState>[] = [state[Symbol.iterator]()]
  while (stack.length) {
    const item = stack[stack.length - 1].next()
    if (item.done) {
      stack.pop()
      continue
    }
    const node = item.value
    if ('children' in node && node.children) stack.push(node.children[Symbol.iterator]())
    if (!('text' in node) || typeof node.text !== 'string' || !node.text.includes('[')) continue
    if (node.name === 'code-block' || node.name === 'html-block' || node.name === 'diagram') continue
    const labelPattern = /\[((?:\\.|[^[\]\\\n]){1,999})\]/g
    for (const match of node.text.matchAll(labelPattern)) {
      const next = node.text[match.index + match[0].length]
      if (next !== '(' && next !== ':' && match[1].trim()) labels.add(match[1])
    }
  }
  return [...labels]
}

export function sourceOffsetsWithoutPrefix(offsets: Array<number | null>, prefix: string): Array<number | null> {
  return prefix ? offsets.map(offset => offset === null ? null : Math.max(0, offset - prefix.length)) : offsets
}

const syntheticCloser = /(?:^|\n)((?: {0,3}>[ \t]?)* {0,3}(?:`{3,}|~{3,})[ \t]*(?:\n(?: {0,3}>[ \t]?)*[ \t]*)*)$/

/** Synthetic rows have screen coordinates, but no position in the source document. */
function renderedBodyBounds(text: string, table: boolean, listDepth: number, fence: { opening: boolean; closing: boolean }) {
  let start = 0
  let rows = (table ? 2 : listDepth) + Number(fence.opening)
  while (rows > 0 && start < text.length) {
    const newline = text.indexOf('\n', start)
    if (newline < 0) return { start: text.length, end: text.length }
    if (table || !listDepth || text.slice(start, newline).trim()) rows--
    start = newline + 1
  }
  const suffix = fence.closing ? syntheticCloser.exec(text)?.[1] : undefined
  return { start, end: Math.max(start, text.length - (suffix?.length ?? 0)) }
}

export function viewportTextOffsets(source: string, rendered: string, table: boolean, listDepth: number, fence: { opening: boolean; closing: boolean }) {
  const { start, end } = renderedBodyBounds(rendered, table, listDepth, fence)
  let projection: MarkdownEdit[] | undefined
  const edits = () => (projection ??= renderedTextChanges(source, rendered.slice(start, end)))
  return {
    renderedOffset: (offset: number, right = false) => start + projectedOffset(edits(), offset, right),
    sourceOffset: (offset: number) => offset < start || offset > end || (offset === end && end < rendered.length)
      ? undefined : mapCanonicalOffset(edits(), offset - start, false)
  }
}

export function excludeSyntheticFenceLines(
  before: string, after: string, opening: boolean, closing: boolean
): [string, string] {
  if (opening) {
    const line = before.slice(0, before.indexOf('\n') + 1)
    if (!line || !after.startsWith(line)) throw new Error('Move to the original fence marker to edit it.')
    before = before.slice(line.length)
    after = after.slice(line.length)
  }
  if (closing) {
    const match = syntheticCloser.exec(before)
    const line = match?.[1]
    const start = line ? after.length - line.length : -1
    if (!line || !after.endsWith(line) || (start > 0 && after[start - 1] !== '\n'))
      throw new Error('Move to the original fence marker to edit it.')
    before = before.slice(0, -line.length)
    after = after.slice(0, -line.length)
  }
  return [before, after]
}

export function excludeSyntheticTableHeader(before: string, after: string): [string, string] {
  const linesBefore = before.split('\n')
  const linesAfter = after.split('\n')
  const cells = (line: string | undefined) => (line ?? '').trim().split(/(?<!\\)\|/).map(cell => cell.trim())
  const alignment = (line: string | undefined) => cells(line).map(cell => cell.replace(/-+/g, '-'))
  if (JSON.stringify(cells(linesBefore[0])) !== JSON.stringify(cells(linesAfter[0])) ||
      JSON.stringify(alignment(linesBefore[1])) !== JSON.stringify(alignment(linesAfter[1])))
    throw new Error('Move to the original table header to edit it.')
  return [linesBefore.slice(2).join('\n'), linesAfter.slice(2).join('\n')]
}

export function excludeSyntheticListParent(before: string, after: string, depth = 1): [string, string] {
  let end = 0
  for (let found = 0; found < depth;) {
    const next = before.indexOf('\n', end)
    if (next < 0) throw new Error('Missing parent list continuation')
    if (before.slice(end, next).trim()) found++
    end = next + 1
  }
  const marker = before.slice(0, end)
  if (!marker || !after.startsWith(marker)) throw new Error('Move to the original parent list item to edit its marker')
  return [before.slice(marker.length), after.slice(marker.length)]
}

export interface MarkdownViewportRange {
  first: number
  end: number
  startOffset: number
  endOffset: number
  code?: {
    index: number
    startOffset: number
    endOffset: number
    text: string
    opening: string
    clippedStart: boolean
    clippedEnd: boolean
  }
  table?: {
    index: number
    startOffset: number
    endOffset: number
    firstRow: number
    endRow: number
    prefix: string
    clippedStart: boolean
  }
  paragraph?: { index: number; startOffset: number; endOffset: number; text: string }
  list?: {
    index: number; firstItem: number; endItem: number; startOffset: number; endOffset: number
    itemOffsets: number[]
    nested?: { children: number[]; prefix: string }
  }
}

type ListState = Extract<TState, { name: 'order-list' | 'bullet-list' | 'task-list' }>
function isList(node: TState | undefined): node is ListState {
  return node?.name === 'order-list' || node?.name === 'bullet-list' || node?.name === 'task-list'
}

export function withOrderedListStart(node: TState, start: number | undefined, quoteDepth = 0): TState {
  if (start === undefined) return node
  if (quoteDepth) {
    if (node.name !== 'block-quote') return node
    const index = node.children.findIndex(child => getOrderedListStart(child, quoteDepth - 1) !== undefined)
    if (index < 0) return node
    const children = node.children.slice()
    children[index] = withOrderedListStart(children[index], start, quoteDepth - 1)
    return { ...node, children }
  }
  if (node.name === 'order-list' || node.name === 'task-list' && node.meta.ordered)
    return { ...node, meta: { ...node.meta, start } } as TState
  return node
}

export function getOrderedListStart(node: TState | undefined, quoteDepth = 0): number | undefined {
  if (quoteDepth) {
    if (node?.name !== 'block-quote') return
    for (const child of node.children) {
      const start = getOrderedListStart(child, quoteDepth - 1)
      if (start !== undefined) return start
    }
    return
  }
  return orderedListMeta(node)?.start
}

function orderedListMeta(node: TState | undefined) {
  if (node?.name === 'order-list') return node.meta
  if (node?.name === 'task-list' && node.meta.ordered) return node.meta
}

export function listVisibleItems(node: TState, first: number, end: number, nested?: { children: number[]; prefix: string }): TState {
  if (!isList(node)) return node
  if (nested?.children.length) {
    const parent = node.children[0]
    const [child, ...rest] = nested.children
    const list = parent.children[child]
    const children: TState[] = nested.prefix ? [{ name: 'paragraph', text: '' }] : parent.children.slice(0, child)
    children.push(listVisibleItems(list, first, end, { ...nested, children: rest }))
    return { ...node, children: [{ ...parent, children }] } as TState
  }
  const ordered = orderedListMeta(node)
  const meta = ordered ? { ...ordered, start: ordered.start + first, sourceMarkers: ordered.sourceMarkers?.slice(first, end) } : node.meta
  return { ...node, meta, children: node.children.slice(first, end) } as TState
}

function nestedListForViewport(node: ListState, raw: string, continuation?: string): {
  list: ListState; children: number[]; openings: string[]; indent: string
} {
  const children: number[] = []
  const openings: string[] = []
  const supplied = continuation?.split('\n') ?? []
  let list = node
  let indent = ''
  while (list.children.length === 1) {
    const item: ListState['children'][number] = list.children[0]
    const child = item.children.length - 1
    const next: TState | undefined = item.children[child]
    if (!isList(next)) break
    const opening = supplied[children.length] ?? new RegExp('^' + indent + '(?:\\d{1,9}[.)]|[*+-]) +', 'm').exec(raw)?.[0]
    if (!opening) break
    children.push(child)
    openings.push(opening)
    indent = ' '.repeat(opening.length)
    list = next
  }
  return { list, children, openings, indent }
}

// Offsets belong to one immutable parsed window. null records a list whose markers cannot be mapped safely.
export type ViewportRowOffsets = Map<number, number[] | null>

interface RowLayout {
  cached?: ViewportRowOffsets
  fast?: boolean
  extraBefore?: number
}

function blockAtOffset(offsets: readonly (number | null)[], offset: number): number {
  let first = 0
  let end = offsets.length
  let found = 0
  while (first < end) {
    const middle = Math.floor((first + end) / 2)
    let probe = middle
    while (probe >= first && offsets[probe] === null) probe--
    const position = offsets[probe]
    if (probe < first || position === null || position <= offset) {
      if (probe >= first) found = probe
      first = middle + 1
    } else end = probe
  }
  return found
}

export function limitListViewportItems(
  range: MarkdownViewportRange, state: readonly TState[], offsets: readonly (number | null)[],
  markdown: string, target: number, maxItems: number, continuation?: string, direction = 0,
  { cached, fast }: RowLayout = {}
): MarkdownViewportRange {
  if (range.code || range.table || range.paragraph) return range
  for (let index = range.first; index < range.end; index++) {
    const node = state[index]
    const start = offsets[index]
    const end = offsets[index + 1] ?? markdown.length
    if (start == null || !isList(node)) continue
    const raw = markdown.slice(start, end)
    const outer = index === 0 ? continuation : undefined
    const nested = nestedListForViewport(node, raw, outer)
    const active = nested.list
    if (active.children.length <= maxItems) continue
    let itemOffsets = cached?.get(index)
    if (itemOffsets === undefined) {
      const marker = orderedListMeta(active) ? '\\d{1,9}[.)]' : '[*+-]'
      const markers = new RegExp('^' + nested.indent + marker + '(?:[ \\t]|$)', 'gm')
      itemOffsets = []
      for (const match of raw.matchAll(markers)) itemOffsets.push(start + match.index)
      // A nested or unusual marker must never shift the source mapping of subsequent items.
      if (itemOffsets.length !== active.children.length || (!nested.children.length || outer) && itemOffsets[0] !== start)
        itemOffsets = null
      else itemOffsets.push(end)
      cached?.set(index, itemOffsets)
    }
    if (!itemOffsets) continue
    const wanted = Math.min(active.children.length - 1, blockAtOffset(itemOffsets, target))
    const preceding = Math.floor(maxItems * (direction < 0 ? 0.55 : fast ? 0.2 : 1 / 3))
    const firstItem = Math.min(Math.max(0, wanted - preceding), active.children.length - maxItems)
    const endItem = firstItem + maxItems
    const startOffset = firstItem || outer ? itemOffsets[firstItem] : start
    const endOffset = itemOffsets[endItem]
    const prefix = nested.children.length && (firstItem || outer) ? nested.openings.join('\n') + '\n' : ''
    return {
      first: firstItem ? index : range.first,
      end: endItem < active.children.length ? index + 1 : range.end,
      startOffset: firstItem ? startOffset : range.startOffset,
      endOffset: endItem < active.children.length ? endOffset : range.endOffset,
      list: {
        index, firstItem, endItem, startOffset, endOffset, itemOffsets: itemOffsets.slice(firstItem, endItem + 1),
        nested: nested.children.length ? { children: nested.children, prefix } : undefined
      }
    }
  }
  return range
}

export type ParagraphSpans = Map<number, Array<{ start: number; end: number }>>

export function limitParagraphViewport(
  range: MarkdownViewportRange, state: readonly TState[], offsets: readonly (number | null)[],
  markdown: string, target: number, maxRows: number, columns: number,
  inlineContext: () => Parameters<typeof parseInline>[1], spans: ParagraphSpans, measuredChars: number
): MarkdownViewportRange {
  if (range.code || range.table) return range
  for (let index = range.first; index < range.end; index++) {
    const node = state[index]
    const origin = offsets[index]
    if (node.name !== 'paragraph' || origin == null || !node.text ||
      target < origin || target > (offsets[index + 1] ?? markdown.length)) continue
    const estimate = maxRows * (/[\u2e80-\uffff]/.test(node.text) ? Math.max(16, Math.floor(columns * 0.6)) : columns)
    const budget = Math.max(estimate, Math.min(estimate * 5, measuredChars))
    if (node.text.length <= budget || !markdown.startsWith(node.text, origin)) continue
    if (/data:image\//i.test(node.text) &&
        findEmbeddedImages(node.text).some(image => image.preview && image.end - image.start > budget)) continue
    const styled = /[\\`*_[\]<>~$^@#!|:{}]|www\./i.test(node.text)
    let formats = spans.get(index)
    if (!formats) {
      formats = styled ? parseInline(node.text, inlineContext()).filter(token => token.type !== 'text').map(token => token.range) : []
      spans.set(index, formats)
    }
    const latest = node.text.length - budget
    let start = Math.max(0, Math.min(latest, target - origin - Math.floor(budget / 4)))
    // Snapping the final slice to a word boundary must keep the paragraph end mounted.
    const reachesEnd = start === latest
    const previousSpace = node.text.lastIndexOf(' ', start)
    if (previousSpace >= 0 && start - previousSpace < 48) start = previousSpace + 1
    if (node.text.charCodeAt(start) >= 0xdc00 && node.text.charCodeAt(start) <= 0xdfff) start--
    let end = reachesEnd ? node.text.length : Math.min(node.text.length, start + budget)
    const nextSpace = node.text.indexOf(' ', end)
    if (nextSpace >= 0 && nextSpace - end < 48) end = nextSpace
    // A visible fragment must carry both delimiters of any inline format it intersects.
    for (const span of formats) {
      if (span.start >= end) break
      if (start > span.start && start < span.end) start = span.start
      if (end > span.start && end < span.end) end = span.end
    }
    if (end - start > budget * 2) continue
    if (start && /^(?:[ \t]*#{1,6}[ \t]|[ \t]*>|[ \t]*(?:[*+-]|\d+[.)])[ \t])/.test(node.text.slice(start, start + 20)))
      continue
    if (end < node.text.length && node.text.charCodeAt(end) >= 0xdc00 && node.text.charCodeAt(end) <= 0xdfff) end++
    return {
      first: start ? index : range.first,
      end: end < node.text.length ? index + 1 : range.end,
      startOffset: start ? origin + start : range.startOffset,
      endOffset: end < node.text.length ? origin + end : range.endOffset,
      paragraph: { index, startOffset: origin + start, endOffset: origin + end, text: node.text.slice(start, end) }
    }
  }
  return range
}

const renderedFence = /^( {0,3})(`{3,}|~{3,})(.*)$/

export function hasFencedBoundary(block: TState | undefined, side: 'first' | 'last'): boolean {
  if (block?.name === 'code-block') return block.meta.type === 'fenced'
  if (block?.name === 'block-quote')
    return hasFencedBoundary(side === 'first' ? block.children[0] : block.children.at(-1), side)
  return false
}

function pureFence(block: TState): boolean {
  if (block.name === 'code-block') return block.meta.type === 'fenced'
  return block.name === 'block-quote' && block.children.length === 1 && pureFence(block.children[0])
}

export function visibleFenceText(block: TState, text: string): TState {
  if (block.name === 'code-block') return { ...block, text }
  if (block.name === 'block-quote' && block.children.length === 1)
    return { ...block, children: [visibleFenceText(block.children[0], text)] }
  return block
}

/** Fenced rows retain their raw offsets even when the editor needs temporary delimiters to render them. */
export function limitFencedViewportRows(
  range: MarkdownViewportRange, state: readonly TState[], offsets: readonly (number | null)[],
  markdown: string, target: number, prefix: string, maxRows: number, compact = false, fastDirection = 0
): MarkdownViewportRange {
  const candidates = state.slice(range.first, range.end)
    .map((block, index) => ({ block, index: index + range.first }))
    .filter(({ block }) => pureFence(block))
    .sort((a, b) => Math.abs((offsets[a.index] ?? 0) - target) - Math.abs((offsets[b.index] ?? 0) - target))
  for (const { index } of candidates) {
    const blockStart = offsets[index]
    if (blockStart == null) continue
    const blockEnd = offsets[index + 1] ?? markdown.length
    const synthetic = index === 0 && !!prefix
    const newline = markdown.indexOf('\n', blockStart)
    if (!synthetic && (newline < 0 || newline >= blockEnd)) continue
    const opener = synthetic ? prefix.trimEnd() : markdown.slice(blockStart, newline)
    const quote = splitQuotePrefix(opener)
    const fence = renderedFence.exec(quote.text)
    if (!fence) continue
    const bodyStart = synthetic ? blockStart : newline + 1
    let nonblankEnd = blockEnd
    while (nonblankEnd > bodyStart && /[\n\t ]/.test(markdown[nonblankEnd - 1])) nonblankEnd--
    const lastLine = markdown.lastIndexOf('\n', nonblankEnd - 1) + 1
    const closer = lastLine >= bodyStart ? renderedFence.exec(splitQuotePrefix(markdown.slice(lastLine, nonblankEnd), quote.depth).text) : null
    const bodyEnd = closer && closer[2][0] === fence[2][0] && closer[2].length >= fence[2].length && !closer[3].trim()
      ? lastLine : blockEnd
    if (bodyEnd <= bodyStart) continue
    const step = (offset: number) => {
      const next = markdown.indexOf('\n', offset)
      return next < 0 || next >= bodyEnd ? bodyEnd : next + 1
    }
    let testEnd = bodyStart
    // A complete compact fence already has its own scroller. Keep modest blocks together.
    const wholeRows = compact && !synthetic && closer && blockEnd - blockStart <= 32 * 1024
      ? Math.max(maxRows, Math.min(512, maxRows * 4)) : maxRows
    for (let row = 0; row < wholeRows && testEnd < bodyEnd; row++) testEnd = step(testEnd)
    if (testEnd >= bodyEnd) continue

    const at = Math.max(bodyStart, Math.min(target, bodyEnd - 1))
    let start = Math.max(bodyStart, markdown.lastIndexOf('\n', at - 1) + 1)
    const preceding = target >= bodyEnd ? maxRows - 1
      : Math.floor(maxRows * (fastDirection < 0 ? 0.5 : fastDirection > 0 ? 0.125 : 0.25))
    for (let row = 0; row < preceding && start > bodyStart; row++)
      start = Math.max(bodyStart, markdown.lastIndexOf('\n', start - 2) + 1)
    let end = start
    for (let row = 0; row < maxRows && end < bodyEnd; row++) end = step(end)
    const clippedStart = start > bodyStart
    const clippedEnd = end < bodyEnd
    const indent = fence[1].length
    const body = markdown.slice(start, end).replace(/\n$/, '')
    const text = indent || quote.depth ? body.split('\n').map(line => {
      const content = splitQuotePrefix(line, quote.depth).text
      const spaces = content.slice(0, indent).match(/^ */)?.[0].length ?? 0
      return content.slice(spaces)
    }).join('\n') : body
    return {
      first: clippedStart ? index : range.first,
      end: clippedEnd ? index + 1 : range.end,
      startOffset: clippedStart ? start : range.startOffset,
      endOffset: clippedEnd ? end : range.endOffset,
      code: { index, startOffset: start, endOffset: end, text, opening: opener + '\n', clippedStart, clippedEnd }
    }
  }
  return range
}

function nextLineOffset(markdown: string, offset: number, end: number): number {
  const newline = markdown.indexOf('\n', offset)
  return newline < 0 ? end : Math.min(newline + 1, end)
}

/** Row starts followed by the end of the last row. A repeated header occupies no source text. */
export function tableRowOffsets(
  markdown: string, start: number, end: number, rowCount: number, repeatedHeader: boolean
): number[] | undefined {
  if (!rowCount || start >= end) return
  let bodyStart = start
  if (!repeatedHeader) {
    const layout = / {0,3}<!-- table-layout: [^\n]*? -->[ \t]*\n(?:[ \t]*\n)*/y
    layout.lastIndex = start
    const header = start + (layout.exec(markdown)?.[0].length ?? 0)
    bodyStart = nextLineOffset(markdown, nextLineOffset(markdown, header, end), end)
  }
  const offsets = [start, bodyStart]
  for (let row = 1; row < rowCount; row++) {
    if (offsets[row] >= end) return
    offsets.push(nextLineOffset(markdown, offsets[row], end))
  }
  return offsets
}

/** The table header remains available to the renderer without becoming part of an edited body slice. */
export function limitTableViewportRows(
  range: MarkdownViewportRange, state: readonly TState[], offsets: readonly (number | null)[],
  markdown: string, target: number, syntheticHeader: string, rowBudget: number, limitCells = false, direction = 0,
  { cached, fast, extraBefore = 0 }: RowLayout = {}
): MarkdownViewportRange {
  if (range.code) return range
  for (let index = range.first; index < range.end; index++) {
    const table = state[index]
    const blockStart = offsets[index]
    if (table.name !== 'table' || table.merges?.length || blockStart == null) continue
    // Wide tables cost layout per cell; narrow tables need their full row buffer for fast wheel reversals.
    const columns = Math.max(1, table.children[0].children.length)
    const maxRows = fast && columns <= 3 ? Math.ceil(rowBudget * 1.4)
      : limitCells ? Math.min(rowBudget, Math.max(32, Math.ceil(rowBudget * 5 / columns))) : rowBudget
    if (table.children.length <= maxRows + 1) continue
    const blockEnd = offsets[index + 1] ?? markdown.length
    const synthetic = index === 0 ? syntheticHeader : ''
    const syntheticLines = synthetic.split('\n').length - 1
    let bodyStart = blockStart
    for (let line = syntheticLines; line < 2; line++) {
      const newline = markdown.indexOf('\n', bodyStart)
      if (newline < 0 || newline >= blockEnd) break
      bodyStart = newline + 1
    }
    const prefix = synthetic + markdown.slice(blockStart, bodyStart)
    if (prefix.split('\n').length !== 3) continue
    let offsetsByRow = cached?.get(index)
    if (!offsetsByRow) {
      offsetsByRow = [bodyStart]
      for (let i = 1; i < table.children.length; i++)
        offsetsByRow.push(nextLineOffset(markdown, offsetsByRow[i - 1], blockEnd))
      cached?.set(index, offsetsByRow)
    }
    const bodyEnd = offsetsByRow.at(-1) ?? bodyStart
    const wanted = Math.min(offsetsByRow.length - 2, blockAtOffset(offsetsByRow, target))
    // A cell-limited table can barely fit the anchor and one more screen. The repeated header already provides overlap above it.
    const limited = fast && maxRows < rowBudget
    const reserve = direction < 0 ? (limited ? 0.5 : 0.55) : limited ? 0 : fast ? 0.2 : 1 / 3
    // Once the anchor passes the table, scrolling forward must not bring discarded rows back into view.
    const preceding = target >= bodyEnd && direction <= 0 ? maxRows - 1
      : Math.min(maxRows - 1, Math.floor(maxRows * reserve) + extraBefore)
    const start = Math.max(0, wanted - preceding)
    // No following block can fill a short final fragment in this slice.
    const firstRow = index + 1 === range.end ? Math.min(start, table.children.length - 1 - maxRows) : start
    const endRow = Math.min(firstRow + maxRows, table.children.length - 1)
    const startOffset = offsetsByRow[firstRow]
    const endOffset = offsetsByRow[endRow]
    if (endOffset <= startOffset) continue
    const clippedStart = firstRow > 0
    const clippedEnd = endRow < table.children.length - 1
    return {
      first: clippedStart ? index : range.first,
      end: clippedEnd ? index + 1 : range.end,
      startOffset: clippedStart ? startOffset : range.startOffset,
      endOffset: clippedEnd ? endOffset : range.endOffset,
      table: { index, startOffset, endOffset, firstRow, endRow, prefix, clippedStart }
    }
  }
  return range
}

/** Keep the reading anchor and extend past the old edge even when a tall block fills the screen. */
export function selectMarkdownViewport(
  state: readonly TState[], offsets: readonly (number | null)[], length: number,
  target: number, viewportHeight: number, lineHeight: number, columns: number,
  { mode = 'rendered', scrollEdge, scrollbar }: {
    mode?: 'rendered' | 'source'
    scrollEdge?: { offset: number; direction: number; distance?: number }
    scrollbar?: 'window' | 'document-end'
  } = {}
): MarkdownViewportRange {
  const center = blockAtOffset(offsets, target)
  const edge = scrollEdge ? blockAtOffset(offsets, scrollEdge.offset) : center
  const height = (block: TState): number => {
    if (block.name === 'table') return (block.children.length + 1) * lineHeight * 1.5
    if ('children' in block && block.children) {
      let sum = lineHeight / 2
      for (const child of block.children) {
        sum += height(child)
        if (sum >= viewportHeight * 2) break
      }
      return sum
    }
    let lines = 1
    let imageHeight = 0
    if ('text' in block) {
      let text = block.text ?? ''
      if ((mode === 'source' || block.name === 'paragraph' || block.name === 'atx-heading' ||
        block.name === 'setext-heading' || block.name === 'html-block') && /data:(?:image\/|application\/x-excalidraw;)/i.test(text)) {
        const images = findEmbeddedImages(text)
        const drawings = text.includes('data:application/x-excalidraw;') ? findEmbeddedDrawings(text).flatMap(drawing =>
          drawing.kind === 'inline' ? [{ ...drawing.markup, preview: true, label: '…' }] : []) : []
        const parts: string[] = []
        let cursor = 0
        for (const media of [...images, ...drawings].sort((a, b) => a.start - b.start)) {
          parts.push(text.slice(cursor, media.start))
          if (mode === 'rendered' && media.preview) {
            // Inline icons share a line with the text. Reserving half a screen for each can leave a slice shorter than the viewport.
            if (media.start === 0 && media.end === text.length || media.end - media.start > 2048)
              imageHeight += viewportHeight / 2
          } else parts.push(media.label)
          cursor = media.end
        }
        parts.push(text.slice(cursor))
        text = parts.join('')
      }
      for (const line of text.split('\n')) {
        lines += Math.max(1, Math.ceil(line.length / columns))
        if (lines * lineHeight >= viewportHeight * 2) break
      }
    }
    return lines * lineHeight + imageHeight
  }
  // Refill past the trigger margin so small wheel steps do not immediately refill again.
  // Heading margins already provide extra travel. Larger batches there cost more in inline rendering and layout.
  const kind = state[edge]?.name
  const advance = kind === 'atx-heading' || kind === 'setext-heading' ? 1.5 : 2.5
  const stride = scrollEdge?.distance === undefined ? 1.75 : Math.min(3, Math.max(1.75, advance * scrollEdge.distance / viewportHeight))
  const backward = scrollEdge && scrollEdge.direction < 0
  const budgetBefore = viewportHeight * (backward ? stride : scrollEdge ? 1.5 : 0.5)
  // The final screen uses a different thumb scale. Include it before the
  // target crosses into that region so the scale cannot change mid-screen.
  let budgetAfter = viewportHeight * (backward ? 3 : scrollbar === 'document-end' ? 2.75 : stride)
  let first = scrollEdge && scrollEdge.direction < 0 ? Math.min(center, edge) : center
  let before = 0
  while (first > 0 && before < budgetBefore) {
    first--
    before += height(state[first])
  }
  let end = scrollEdge && scrollEdge.direction > 0 ? Math.max(center, edge) : center
  let after = 0
  while (end < state.length && after < budgetAfter) {
    after += height(state[end])
    // A drag can land near the bottom of a tall paragraph. Its preceding
    // lines do not contribute to the screen below the thumb's destination.
    if (scrollbar && end === center && state[end].name === 'paragraph')
      budgetAfter = Math.max(budgetAfter, after + viewportHeight * 1.35)
    end++
  }
  if (end === state.length) {
    while (first > 0 && before + after < budgetAfter) {
      first--
      before += height(state[first])
    }
  }
  const usable = (index: number) => offsets[index] != null && offsets[index] !== offsets[index - 1]
  while (first > 0 && !usable(first)) first--
  while (end < state.length && !usable(end)) end++
  return {
    first, end,
    startOffset: first === 0 ? 0 : offsets[first] ?? 0,
    endOffset: end === state.length ? length : offsets[end] ?? length
  }
}

export function applyRenderedRangeEdits(
  pages: string[], before: string, after: string, preferCrlf: boolean,
  range: { startOffset: number; endOffset: number }, cell?: RenderedCellEdit
): { pages: string[]; endOffset: number } {
  const slices: { page: number; start: number; end: number; text: string }[] = []
  let offset = 0
  for (let page = 0; page < pages.length; page++) {
    const raw = pages[page]
    const length = normalizePageText(raw).length
    const start = Math.max(0, range.startOffset - offset)
    const end = Math.min(length, range.endOffset - offset)
    if (end > start || (range.startOffset === range.endOffset && offset === range.startOffset && !slices.length)) {
      const left = rawMarkdownOffset(raw, start)
      const right = rawMarkdownOffset(raw, end)
      slices.push({ page, start: left, end: right, text: raw.slice(left, right) })
    }
    offset += length
  }
  if (!slices.length) return { pages, endOffset: range.endOffset }
  const edited = applyRenderedWindowEdits(slices.map(slice => slice.text), before, after, preferCrlf, cell)
  const updated = [...pages]
  let endOffset = range.startOffset
  slices.forEach(({ page, start, end }, index) => {
    updated[page] = pages[page].slice(0, start) + edited[index] + pages[page].slice(end)
    endOffset += normalizePageText(edited[index]).length
  })
  return { pages: updated, endOffset }
}

/** Translate edits from Muya's serialization to the source without rewriting its untouched spelling. */
export function applyRenderedWindowEdits(pages: string[], before: string, after: string, preferCrlf: boolean, cell?: RenderedCellEdit): string[] {
  const normalized = pages.map(normalizePageText)
  const projection = renderedTextChanges(normalized.join(''), before)
  const boundaries = [0]
  for (const page of normalized) boundaries.push((boundaries.at(-1) ?? 0) + page.length)
  const changes: MarkdownEdit[][] = pages.map(() => [])
  const edits = cell ? renderedCellChanges(before, after, cell) : undefined
  for (const edit of edits ?? renderedTextChanges(before, after)) {
    const start = mapCanonicalOffset(projection, edit.start, false)
    const end = edit.end === edit.start ? start : Math.max(start, mapCanonicalOffset(projection, edit.end, true))
    let owner = boundaries.findIndex(boundary => boundary > start) - 1
    if (owner < 0) owner = pages.length - 1
    for (let index = owner; index < pages.length; index++) {
      const left = boundaries[index]
      const right = boundaries[index + 1]
      if (index > owner && end <= left) break
      changes[index].push({
        start: Math.max(0, start - left),
        end: Math.min(end, right) - left,
        text: index === owner ? edit.text : ''
      })
    }
  }
  return pages.map((raw, index) => {
    let text = normalized[index]
    const edits = changes[index]
    // Several changes to a synthetic marker may project onto the same original range.
    const disjoint: MarkdownEdit[] = []
    for (const edit of edits) {
      const previous = disjoint.at(-1)
      if (previous && edit.start < previous.end) {
        previous.end = Math.max(previous.end, edit.end)
        previous.text += edit.text
      } else disjoint.push({ ...edit })
    }
    for (const edit of disjoint.reverse()) {
      text = applyMarkdownEdits(text, [edit])
      raw = preservePageLineEndings(raw, text, preferCrlf)
    }
    return raw
  })
}
