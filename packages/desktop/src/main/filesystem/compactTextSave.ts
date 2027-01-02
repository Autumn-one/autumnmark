import type { BufferedSaveProjection, LargeFilePage } from '@shared/largeFile'
import { applyMarkdownEdits, type MarkdownEdit } from '@shared/markdownEdits'
import { textChanges } from '@shared/reversibleText'
import { parseDraft, readLargeFileWindow, type LargeFileSource, type PagedMedia } from './largeFile'

export interface BytePatch {
  startByte: number
  endByte: number
  encoded: Buffer
}

export interface CompactTextSave {
  source: LargeFileSource
  patches: BytePatch[]
  media: PagedMedia
  projection: BufferedSaveProjection & { firstReflowedPage: number }
}

const mediaToken = /am3:|data:(?:image|video)\/|~am[iv]-/i
const structural = /[\x60~<>[\]\\!()|\r]/
const tabHeading = /^ {0,3}#{1,6}[ \t]+\\?\|[ \t]+/
const blockPrefix = /^ {0,3}(?:#{1,6}|[-+*](?: +\[[ xX]\])?|\d{1,9}[.)]|>+)[ ]+/
const plainStart = /^(?!\d+\.(?:\s|$))[\p{L}\p{N}]/u
const emphasizedStart = /^(\*{1,2})(?=[\p{L}\p{N}])[^*\n]+\1(?!\*)/u

function splitsUnit(text: string, at: number) {
  return /[\uDC00-\uDFFF]/.test(text[at] ?? '') || (text[at - 1] === '\r' && text[at] === '\n')
}

// An empty line on each side isolates the change from surrounding HTML and image destinations.
// The window can end in the middle of a block, in which case the full parser must decide.
function blockAt(text: string, start: number, end: number, first: boolean, last: boolean) {
  const left = text.slice(0, start).replaceAll('\r\n', '\n')
  const right = text.slice(end).replaceAll('\r\n', '\n')
  const before = left.lastIndexOf('\n\n')
  const after = right.indexOf('\n\n')
  if ((before < 0 && !first) || (after < 0 && !last)) return
  const prefix = before < 0 ? left : left.slice(before + 2)
  const suffix = after < 0 ? right.replace(/\n$/, '') : right.slice(0, after)
  const change = text.slice(start, end).replaceAll('\r\n', '\n')
  const block = prefix + change + suffix
  if (mediaToken.test(block) || /---|===/.test(change) || structural.test(change)) return
  return { block, prefix, change }
}

type EditBlock = NonNullable<ReturnType<typeof blockAt>>

function prose(text: string) {
  return !structural.test(text) && text.split('\n').every(line => plainStart.test(line))
}

function paragraphBreak(before: EditBlock, after: EditBlock) {
  const a = before.block.split('\n\n')
  const b = after.block.split('\n\n')
  // Enter can insert a whole paragraph immediately before an untouched formatted paragraph.
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  while (a.length > start && b.length > start && a.at(-1) === b.at(-1)) {
    a.pop()
    b.pop()
  }
  return [...a.slice(start), ...b.slice(start)].every(text => !text || prose(text))
}

function tableCell(rows: string[], row: number, start: number, end: number) {
  if (row < 2 || !rows[1]) return
  const divider = rows[1].trim().split('|')
  if (divider.length < 3 || !divider.slice(1, -1).every(cell => /^:?-+:?$/.test(cell.trim()))) return
  const links: string[] = []
  for (const [index, line] of rows.entries()) {
    const stripped = line.replace(/\[[^[\]|]+\]\([^()|]+\)/g, (link, offset: number) => {
      if (index === row && start < offset + link.length && end > offset) return link
      links.push(link)
      return ''
    })
    if (!/^ {0,3}\|.*\| *$/.test(line) || /[\x60~<>[\]\\!()]/.test(stripped) ||
        line.split('|').length !== divider.length) return
  }
  const line = rows[row]
  const left = line.lastIndexOf('|', start - 1)
  const right = line.indexOf('|', end)
  if (left < 0 || left >= start || right < end) return
  return JSON.stringify(['table', divider.length, row, line.slice(0, start).split('|').length, links])
}

// Compare only the structural prefix and protected inline tokens. Edits inside a link,
// escape, or code span must go through the media classifier even if its length is unchanged.
function structure({ block, prefix, change }: EditBlock): string | undefined {
  const rows = block.split('\n')
  const row = prefix.split('\n').length - 1
  const line = rows[row]
  const start = prefix.length - prefix.lastIndexOf('\n') - 1
  const end = start + change.length
  if (/^ {0,3}\|/.test(rows[0])) return tableCell(rows, row, start, end)
  if (rows.length === 1 && tabHeading.test(line)) {
    const heading = tabHeading.exec(line)?.[0] ?? ''
    if (start < heading.length || /--/.test(line) || structural.test(line.slice(heading.length))) return
    return heading
  }
  const shape: string[] = []
  for (const [index, value] of rows.entries()) {
    const lead = blockPrefix.exec(value)?.[0] ?? ''
    const body = value.slice(lead.length)
    const emphasis = emphasizedStart.exec(body)?.[1] ?? ''
    if ((!emphasis && !plainStart.test(body)) || (row === index && start < lead.length + emphasis.length)) return
    shape.push(lead, emphasis)
    let cursor = 0
    for (const match of body.matchAll(/\x60[^\x60]+\x60|\[[^[\]]+\]\([^()]+\)/g)) {
      if (structural.test(body.slice(cursor, match.index))) return
      cursor = match.index + match[0].length
      if (row === index && start < lead.length + cursor && end > lead.length + match.index) return
      shape.push(match[0])
    }
    if (structural.test(body.slice(cursor))) return
  }
  return JSON.stringify(shape)
}

function safePageChanges(window: LargeFilePage[], page: LargeFilePage, edit: MarkdownEdit): MarkdownEdit[] | undefined {
  if (edit.end > page.text.length || splitsUnit(page.text, edit.start) || splitsUnit(page.text, edit.end)) return
  const removed = page.text.slice(edit.start, edit.end)
  // Page drafts span the first through the last modification, including unchanged attachments.
  // Bound the diff workload on the main process for paste and replace-all operations.
  let changes = [edit]
  if (removed && edit.text) {
    if (Math.max(removed.length, edit.text.length) > 8192) return
    changes = textChanges(removed, edit.text).map(part => ({
      start: edit.start + part.start, end: edit.start + part.end, text: part.text
    }))
  }
  if (!changes.length || changes.length > 32) return
  const updated = applyMarkdownEdits(page.text, [edit])
  if (applyMarkdownEdits(page.text, changes) !== updated) return
  const original = window.map(item => item.text).join('')
  const result = window.map(item => item === page ? updated : item.text).join('')
  const offset = (page.startByte - window[0].startByte) / 2
  const first = window[0].index === 0
  const last = window.at(-1)?.index === page.count - 1
  let shift = 0
  for (const change of changes) {
    const start = offset + change.start
    const end = offset + change.end
    const next = start + shift
    const limit = next + change.text.length
    if (splitsUnit(original, start) || splitsUnit(original, end) || splitsUnit(result, next) || splitsUnit(result, limit)) return
    const before = blockAt(original, start, end, first, last)
    const after = blockAt(result, next, limit, first, last)
    if (!before || !after) return
    if (before.change.includes('\n') || after.change.includes('\n')) {
      if (!paragraphBreak(before, after)) return
    } else {
      const previous = structure(before)
      if (!previous || structure(after) !== previous) return
    }
    shift += limit - next - (end - start)
  }
  return changes
}

/** Editor offsets include short attachment markers. Disk offsets include entire AM3 records. */
export async function prepareCompactTextSave(source: LargeFileSource, serialized: string): Promise<CompactTextSave | undefined> {
  const media = source.media
  if (!media?.compactOnly || source.encoding !== 'utf16le' || !source.bom || !serialized) return
  const edits = parseDraft(source, serialized).sort(([a], [b]) => a - b)
  if (!edits.length) return
  const patches: BytePatch[] = []
  const originalRanges = media.ranges
  const ranges: PagedMedia['ranges'] = []
  const pageShifts: BufferedSaveProjection['pageShifts'] = []
  let delta = 0
  let diskShift = 0
  let previousPage = -2
  let previousEnd = 0

  function copyRanges(until: number) {
    while (ranges.length < originalRanges.length) {
      const range = originalRanges[ranges.length]
      if (range.end > until) break
      diskShift = range.diskEnd - range.end
      ranges.push({
        start: range.start + delta, end: range.end + delta, diskEnd: range.diskEnd + delta, marker: range.marker
      })
    }
  }

  for (const [index, edit] of edits) {
    const window = await readLargeFileWindow(source, index)
    const page = window[index - window[0].index]
    const changes = safePageChanges(window, page, edit)
    if (!changes) return
    if (index === previousPage + 1) {
      const between = window[0].text.slice(previousEnd) + page.text.slice(0, edit.start)
      if (!/\n\r?\n/.test(between)) return
    }
    previousPage = index
    previousEnd = edit.end
    const before = delta
    for (const part of changes) {
      const start = page.startByte + part.start * 2
      const end = page.startByte + part.end * 2
      copyRanges(start)
      const next = originalRanges[ranges.length]
      if (next && next.start <= end) return
      const encoded = Buffer.from(part.text, 'utf16le')
      patches.push({ startByte: start + diskShift, endByte: end + diskShift, encoded })
      delta += encoded.length - (end - start)
    }
    if (delta !== before) pageShifts.push([index, delta - before])
  }
  copyRanges(Infinity)
  // Even equal-length edits can move a page cut through a surrogate pair.
  const firstReflowedPage = Math.max(0, edits[0][0] - 1)
  return {
    source, patches, media: { ...media, size: media.size + delta, ranges },
    projection: { previousVersion: source.baseline.fileVersion, savedDraft: serialized, pageShifts, firstReflowedPage }
  }
}
