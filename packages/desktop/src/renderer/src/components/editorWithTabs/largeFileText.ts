import type { MarkdownEdit } from '@shared/markdownEdits'
import { LARGE_FILE_PAGE_BYTES, type LargeFilePage } from '@shared/largeFile'
import { applyMarkdownEdits, pageTextEdit, rawMarkdownOffset } from '@shared/markdownEdits'
import { mapCanonicalOffset } from '@shared/reversibleText'
import { findEmbeddedDrawings, findEmbeddedImages, type IMuyaOptions, type TState } from '@muyajs/core'
import { parseCodeFenceAnnotations } from '@muyajs/core/utils/codeFenceAnnotations'
import { findFoldBlockGroups, foldBlockMarker, foldTitleStrong, type IFoldBlockGroup } from '@muyajs/core/utils/foldBlocks'
import { parseInline } from '@muyajs/core/inline/parser/lexer'
import { tokenEvents } from '@muyajs/core/inline/model/traversal'
import { projectedOffset, renderedCellChanges, renderedTextChanges, type RenderedCellEdit } from './renderedTextChanges'
import { splitQuotePrefix } from '@shared/markdownContextIndex'

export { pageTextEdit } from '@shared/markdownEdits'

function hasHeadingMedia(block: Extract<TState, { name: 'atx-heading' | 'setext-heading' }>): boolean {
  if (!/!\[|<(?:img|video)\b/i.test(block.text)) return false
  for (const { token } of tokenEvents(parseInline(block.text, { profile: block.name }))) {
    if (token.type === 'image' || token.type === 'reference_image' ||
      (token.type === 'html_tag' && /^(img|video)$/i.test(token.tag))) return true
  }
  return false
}

// Window parses are immutable. The outline appends rows and replaces its array when earlier rows change.
type CoverSource = readonly TState[] | readonly { lvl: number }[]
const coverCounts = new WeakMap<CoverSource, number[]>()

export function coversBefore(state: CoverSource, first: number): number {
  let counts = coverCounts.get(state)
  if (!counts) {
    counts = [0]
    coverCounts.set(state, counts)
  }
  for (let i = counts.length - 1; i < first; i++) {
    const block = state[i]
    const cover = 'lvl' in block ? block.lvl === 1 : (block.name === 'atx-heading' || block.name === 'setext-heading') &&
      block.meta.level === 1 && !hasHeadingMedia(block)
    counts.push(counts[i] + Number(cover))
  }
  return counts[first]
}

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

/** Keep a visible page across a sparse stretch only when the new window advances in the requested direction. */
export function includeReadingPage(
  next: LargeFilePage[], previous: readonly LargeFilePage[], page: number, direction: number
): LargeFilePage[] {
  const first = next[0]
  const last = next.at(-1)
  const oldLast = previous.at(-1)
  if (!first || !last || !oldLast || page >= first.index && page <= last.index) return next
  const forward = direction > 0
  if (forward ? page >= first.index || last.index <= oldLast.index : page <= last.index || first.index >= previous[0].index) return next
  const start = forward ? page : first.index
  const end = forward ? last.index : page
  if (end - start >= 6) return next
  const extra = previous.filter(part => forward
    ? part.index >= start && part.index < first.index
    : part.index > last.index && part.index <= end)
  const pages = forward ? [...extra, ...next] : [...next, ...extra]
  if (pages.length !== end - start + 1 || pages.some((part, index) =>
    part.index !== start + index || part.version !== first.version || part.count !== first.count)) return next
  return pages
}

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
    blockStart: number
    blockEnd: number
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

/** Scoped to a single parsed window, whose blocks, source text and synthetic prefixes are fixed. */
export type ViewportRowOffsets = Map<TState, readonly number[]>

/** The final row start at or before a source offset or screen coordinate, clamped to the available rows. */
export function findRow(count: number, startsAfter: (row: number) => boolean): number {
  let left = 1
  let right = count
  while (left < right) {
    const middle = Math.floor((left + right) / 2)
    if (startsAfter(middle)) right = middle
    else left = middle + 1
  }
  return left - 1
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
  markdown: string, target: number, maxItems: number, continuation?: string, rows?: ViewportRowOffsets, fastDirection = 0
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
    let itemOffsets = rows?.get(node)
    if (itemOffsets?.length === 0) continue
    if (!itemOffsets) {
      const marker = orderedListMeta(active) ? '\\d{1,9}[.)]' : '[*+-]'
      const markers = new RegExp('^' + nested.indent + marker + '(?:[ \\t]|$)', 'gm')
      const starts: number[] = []
      for (const match of raw.matchAll(markers)) starts.push(start + match.index)
      // Nested or unusual markers must agree with the parser before they can serve as source coordinates.
      if (starts.length !== active.children.length || (!nested.children.length || outer) && starts[0] !== start) {
        rows?.set(node, [])
        continue
      }
      starts.push(end)
      itemOffsets = starts
      rows?.set(node, starts)
    }
    const wanted = findRow(active.children.length, row => itemOffsets[row] > target)
    const preceding = Math.floor(maxItems * (fastDirection < 0 ? 0.55 : fastDirection > 0 ? 0.2 : 1 / 3))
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
    // A soft break keeps the wrapping of the first visible source line stable.
    const previousBreak = start > 0 ? node.text.lastIndexOf('\n', start - 1) : -1
    const previousSpace = node.text.lastIndexOf(' ', start)
    if (previousBreak >= 0 && start - previousBreak < 256) start = previousBreak + 1
    else if (previousSpace >= 0 && start - previousSpace < 48) start = previousSpace + 1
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

export function codeLineLimit(block: TState, options: Partial<IMuyaOptions>): number {
  if (block.name === 'block-quote' && block.children.length === 1)
    return codeLineLimit(block.children[0], options)
  if (block.name !== 'code-block') return 0
  const limit = parseCodeFenceAnnotations(block.meta.lang).maxLines
  if (limit === 'none') return 0
  return limit ?? (options.compactMode ? options.compactCodeMaxLines ?? 12 : 0)
}

/** Fenced rows retain their raw offsets even when the editor needs temporary delimiters to render them. */
export function limitFencedViewportRows(
  range: MarkdownViewportRange, state: readonly TState[], offsets: readonly (number | null)[],
  markdown: string, target: number, prefix: string, maxRows: number, rendered?: Partial<IMuyaOptions>, fastDirection = 0
): MarkdownViewportRange {
  const distance = (index: number) => {
    const start = offsets[index] ?? 0
    // In the second half of a long fence, the next opening delimiter can be closer than this one.
    if (start <= target && target < (offsets[index + 1] ?? markdown.length)) return 0
    return Math.abs(start - target)
  }
  const candidates = state.slice(range.first, range.end)
    .map((block, index) => ({ block, index: index + range.first }))
    .filter(({ block }) => pureFence(block))
    .sort((a, b) => distance(a.index) - distance(b.index))
  let fullRows = 0
  let fullBytes = 0
  for (const { index, block } of candidates) {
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
    // A clipped fence consumes the rest of the slice even when its inner scroller is only a few lines tall.
    if (rendered && !synthetic && bodyEnd === lastLine && block.name === 'code-block' &&
        blockEnd - blockStart <= LARGE_FILE_PAGE_BYTES && codeLineLimit(block, rendered)) {
      const lines = block.text.split('\n').length
      const bytes = new TextEncoder().encode(block.text).length
      if (lines <= 2048 && fullRows + lines <= 3072 && fullBytes + bytes <= LARGE_FILE_PAGE_BYTES * 2) {
        fullRows += lines
        fullBytes += bytes
        continue
      }
    }
    const step = (offset: number) => {
      const next = markdown.indexOf('\n', offset)
      return next < 0 || next >= bodyEnd ? bodyEnd : next + 1
    }
    let testEnd = bodyStart
    for (let row = 0; row < maxRows && testEnd < bodyEnd; row++) testEnd = step(testEnd)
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
    let first = clippedStart ? index : range.first
    let last = clippedEnd ? index + 1 : range.end
    // A slice represents one partial fence. Do not pull an entire adjacent oversized fence into its overlap.
    for (const other of candidates) {
      const slot = other.index
      if (slot === index || slot < first || slot >= last || other.block.name !== 'code-block' ||
          other.block.text.split('\n', maxRows + 1).length <= maxRows) continue
      const cut = offsets[slot < index ? slot + 1 : slot]
      if (cut == null) continue
      if (slot < index && target >= cut) first = slot + 1
      if (slot > index && target < cut) last = slot
    }
    return {
      first, end: last,
      startOffset: clippedStart ? start : first === range.first ? range.startOffset : offsets[first] ?? range.startOffset,
      endOffset: clippedEnd ? end : last === range.end ? range.endOffset : offsets[last] ?? range.endOffset,
      code: { index, startOffset: start, endOffset: end, blockStart, blockEnd, text, opening: opener + '\n', clippedStart, clippedEnd }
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
  markdown: string, target: number, syntheticHeader: string, rowBudget: number, rows?: ViewportRowOffsets,
  rendered?: { endsDocument: boolean; fast?: boolean; extraBefore?: number }, direction = 0
): MarkdownViewportRange {
  if (range.code) return range
  for (let index = range.first; index < range.end; index++) {
    const table = state[index]
    const blockStart = offsets[index]
    if (table.name !== 'table' || table.merges?.length || table.colAligns?.length || blockStart == null) continue
    const { fast, extraBefore = 0 } = rendered ?? {}
    const columns = Math.max(1, table.children[0].children.length)
    const maxRows = !rendered || table.children.length <= rowBudget + 1 ? rowBudget
      : fast && columns <= 3 ? Math.ceil(rowBudget * 1.4)
        : Math.min(rowBudget, Math.max(32, Math.ceil(rowBudget * 5 / columns)))
    if (table.children.length <= maxRows + 1) continue
    const blockEnd = offsets[index + 1] ?? markdown.length
    const synthetic = index === 0 ? syntheticHeader : ''
    // A complete table can exceed the height budget without incurring unbounded cell or text costs.
    if (rendered && !synthetic && (offsets[index + 1] != null || rendered.endsDocument) &&
        table.children.length <= 129 && blockEnd - blockStart <= LARGE_FILE_PAGE_BYTES &&
        table.children.slice(1).reduce((total, row) => total + row.children.length, 0) <= 512 &&
        new TextEncoder().encode(markdown.slice(blockStart, blockEnd)).length <= LARGE_FILE_PAGE_BYTES) continue
    const syntheticLines = synthetic.split('\n').length - 1
    let bodyStart = blockStart
    for (let line = syntheticLines; line < 2; line++) {
      const newline = markdown.indexOf('\n', bodyStart)
      if (newline < 0 || newline >= blockEnd) break
      bodyStart = newline + 1
    }
    const prefix = synthetic + markdown.slice(blockStart, bodyStart)
    if (prefix.split('\n').length !== 3) continue
    let offsetsByRow = rows?.get(table)
    if (!offsetsByRow) {
      const starts = [bodyStart]
      for (let i = 1; i < table.children.length; i++)
        starts.push(nextLineOffset(markdown, starts[i - 1], blockEnd))
      offsetsByRow = starts
      rows?.set(table, starts)
    }
    const bodyEnd = offsetsByRow.at(-1) ?? bodyStart
    const wanted = findRow(table.children.length - 1, row => offsetsByRow[row] > target)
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

export type ScrollEdge = {
  offset: number
  direction: number
  distance?: number
  remaining?: number
  retain?: number
}

export type ViewportFolds = Map<number, IFoldBlockGroup>

/** Only complete, bounded groups can be kept as one unit in a physical window. */
export function viewportFolds(
  state: readonly TState[], offsets: readonly (number | null)[], markdown: string, options: Partial<IMuyaOptions>
): ViewportFolds | undefined {
  if (!markdown.includes('/fold')) return
  const groups = findFoldBlockGroups(state.map(block => ({
    marker: block.name === 'html-block' ? foldBlockMarker(block.text) : undefined
  })), index => {
    const block = state[index]
    if (block.name === 'atx-heading' || block.name === 'setext-heading') return true
    if (block.name !== 'paragraph') return false
    const tokens = parseInline(block.text, { options })
    return !!foldTitleStrong(tokens, token => token.type === 'em' ? token.children : undefined)
  })
  const folds: ViewportFolds = new Map()
  const encoder = new TextEncoder()
  for (const group of groups) {
    const start = offsets[group.start]
    const end = offsets[group.end + 1] ?? markdown.length
    if (folds.has(group.start) || group.end - group.start >= 96 || start == null || end - start > 16384 ||
        encoder.encode(markdown.slice(start, end)).length > 16384) continue
    for (let i = group.start; i <= group.end; i++) folds.set(i, group)
  }
  return folds
}

/** The estimate can be much taller than the rendered content, especially for inline media. */
export function extendMeasuredRange(
  range: MarkdownViewportRange, offsets: readonly (number | null)[], length: number,
  direction: number, count: number, folds?: ViewportFolds
): MarkdownViewportRange | undefined {
  let { first, end, startOffset, endOffset } = range
  const forward = direction > 0
  const limit = Math.min(48, Math.max(1, count))
  for (let i = 0; i < limit && (forward ? end < offsets.length : first > 0); i++) {
    const group = folds?.get(forward ? end : first - 1)
    const next = forward ? (group?.end ?? end) + 1 : group?.start ?? first - 1
    const offset = next === offsets.length ? length : next === 0 ? 0 : offsets[next]
    if (offset == null || offset === offsets[next - 1] ||
        Math.abs(offset - (forward ? range.endOffset : range.startOffset)) > LARGE_FILE_PAGE_BYTES ||
        (forward ? next - first : end - next) > 768) break
    if (forward) {
      end = next
      endOffset = offset
    } else {
      first = next
      startOffset = offset
    }
  }
  if (startOffset < range.startOffset || endOffset > range.endOffset) return { first, end, startOffset, endOffset }
}

/** Keep the reading anchor and extend past the old edge even when a tall block fills the screen. */
export function selectMarkdownViewport(
  state: readonly TState[], offsets: readonly (number | null)[], length: number,
  target: number, viewportHeight: number, lineHeight: number, columns: number,
  { mode = 'rendered', scrollEdge, options, folds, scrollbar }: {
    mode?: 'rendered' | 'source'; scrollEdge?: ScrollEdge; options?: Partial<IMuyaOptions>; folds?: ViewportFolds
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
    const scrollingParagraph = mode === 'rendered' && !!scrollEdge && block.name === 'paragraph'
    let lines = scrollingParagraph ? 0.65 : 1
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
            // An unmounted image has no measured height, and its encoded bytes never wrap as text.
            if (media.end - media.start > 4096 || (images.length + drawings.length === 1 &&
                !text.slice(0, media.start).trim() && !text.slice(media.end).trim()))
              imageHeight += viewportHeight / 2
          } else parts.push(media.label)
          cursor = media.end
        }
        parts.push(text.slice(cursor))
        text = parts.join('')
      }
      if (mode === 'rendered' && scrollEdge && !imageHeight &&
          (block.name === 'paragraph' || block.name === 'html-block') && /^\s*(?:!\[[^\]\n]*\]\(.*\)|<img\b[^>]*>)\s*$/i.test(text))
        imageHeight = viewportHeight / 2
      if (options?.compactMode && options.compactImageMaxHeight)
        imageHeight = Math.min(imageHeight, options.compactImageMaxHeight)
      if (mode === 'rendered' && options?.compactMode && options.compactVideoMaxHeight && /^\s*<video\b/i.test(text))
        imageHeight = Math.min(viewportHeight / 2, options.compactVideoMaxHeight)
      for (const line of text.split('\n')) {
        let width = line.length
        if (scrollingParagraph && width > columns && line.includes('](') && !line.includes('`')) {
          // Keep part of the source width as a guard against unusually dense or unparsed links.
          const visible = line.replace(/(?<![!\\])(\[[^[\]\\]*\])\(https?:\/\/[^\s()\\]{24,}\)/gi, '$1')
          width = Math.max(visible.length, width * 0.4)
        }
        lines += Math.max(1, Math.ceil(width / columns))
        if (lines * lineHeight >= viewportHeight * 2) break
      }
    }
    const cap = options && mode === 'rendered' ? codeLineLimit(block, options) : 0
    return (cap ? Math.min(lines, cap + 2) : lines) * lineHeight + imageHeight
  }
  const blockHeight = (index: number) => {
    const group = folds?.get(index)
    if (!group || group.defaultOpen) return height(state[index])
    // Hidden blocks still cost DOM nodes. Bound the number brought in by one screen of titles.
    return index === group.start ? lineHeight * Math.max(1.7, (group.end - index + 1) / 12) : 0
  }
  // Small wheel steps need fewer new blocks per paint. Keep room on the opposite side for reversals.
  // Links can hide most of a paragraph's source width, and image heights remain estimates until layout.
  const leading = state[edge]
  const plain = leading?.name === 'paragraph' && !leading.text?.includes('[') && !leading.text?.includes('<')
  const advance = plain ? 2.5 : 1.5
  const movement = scrollEdge?.distance === undefined ? 1.75 : advance * scrollEdge.distance / viewportHeight
  const deficit = scrollEdge?.remaining === undefined ? 0 : 1.75 - scrollEdge.remaining / viewportHeight
  const stride = Math.min(3.5, Math.max(0.6, movement, deficit))
  const backward = scrollEdge && scrollEdge.direction < 0
  const budgetBefore = viewportHeight * (backward ? stride : scrollEdge ? 1.5 : 0.5)
  // The final screen uses a different thumb scale. Include it before the
  // target crosses into that region so the scale cannot change mid-screen.
  let budgetAfter = viewportHeight * (backward ? 3 : scrollbar === 'document-end' ? 2.75 : stride)
  let first = scrollEdge && scrollEdge.direction < 0 ? Math.min(center, edge) : center
  let before = 0
  const retained = scrollEdge?.retain
  const retainStart = !backward && retained !== undefined && retained <= center
  if (retainStart) first = retained
  while (!retainStart && first > 0 && before < budgetBefore) {
    first--
    before += blockHeight(first)
  }
  let end = scrollEdge && scrollEdge.direction > 0 ? Math.max(center, edge) : center
  let after = 0
  const retainEnd = backward && retained !== undefined && retained > center
  if (retainEnd) end = retained
  while (!retainEnd && end < state.length && after < budgetAfter) {
    after += blockHeight(end)
    // A drag can land near the bottom of a tall paragraph. Its preceding
    // lines do not contribute to the screen below the thumb's destination.
    if (scrollbar && end === center && state[end].name === 'paragraph')
      budgetAfter = Math.max(budgetAfter, after + viewportHeight * 1.35)
    end++
  }
  if (end === state.length && !retainStart && !retainEnd) {
    while (first > 0 && before + after < budgetAfter) {
      first--
      before += blockHeight(first)
    }
  }
  const usable = (index: number) => offsets[index] != null && offsets[index] !== offsets[index - 1]
  while (first > 0 && !usable(first)) first--
  while (end < state.length && !usable(end)) end++
  first = folds?.get(first)?.start ?? first
  const closing = folds?.get(end - 1)
  if (closing) end = closing.end + 1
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
    const insertion = range.startOffset === range.endOffset && !slices.length && range.startOffset >= offset &&
      (range.startOffset < offset + length || page === pages.length - 1)
    if (end > start || insertion) {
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
