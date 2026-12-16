import type { BufferedSaveProjection, LargeFilePage } from '@shared/largeFile'
import type { MarkdownEdit } from '@shared/markdownEdits'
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

// A change to a fence, HTML block or link can turn a distant image into literal text.
// Only accept self-contained prose with the same paragraph boundaries on both sides.
function plainParagraph(paragraph: string) {
  if (/[\x60~<>[\]\\!()\r]/.test(paragraph) || mediaToken.test(paragraph)) return false
  return paragraph.split('\n').every(line => /^(?:#{1,6} )?[\p{L}\p{N}]/u.test(line) && !/^\d+\.(?:\s|$)/.test(line))
}

function safeTextChange(window: LargeFilePage[], page: LargeFilePage, edit: MarkdownEdit) {
  const { start, end, text } = edit
  if (end > page.text.length || /[\r\n]/.test(text) || /[\r\n]/.test(page.text.slice(start, end))) return false
  if (!page.text.slice(0, start).isWellFormed() || !page.text.slice(end).isWellFormed()) return false
  const original = window.map(item => item.text).join('')
  const offset = (page.startByte - window[0].startByte) / 2
  const left = original.slice(0, offset + start).replaceAll('\r\n', '\n')
  const right = original.slice(offset + end).replaceAll('\r\n', '\n')
  const before = left.lastIndexOf('\n\n')
  const after = right.indexOf('\n\n')
  if (before < 0 && window[0].index !== 0) return false
  if (after < 0 && window.at(-1)?.index !== page.count - 1) return false
  const prefix = before < 0 ? left : left.slice(before + 2)
  const suffix = after < 0 ? right.replace(/\n$/, '') : right.slice(0, after)
  return plainParagraph(prefix + page.text.slice(start, end) + suffix) && plainParagraph(prefix + text + suffix)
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
  let previousEnd = -Infinity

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
    if (!safeTextChange(window, page, edit)) return
    const start = page.startByte + edit.start * 2
    const end = page.startByte + edit.end * 2
    // Two separate substitutions across a page cut could assemble a single attachment header.
    if (start - previousEnd < 256 * 2) return
    previousEnd = end
    copyRanges(start)
    const next = media.ranges[ranges.length]
    if (next && next.start <= end) return
    const encoded = Buffer.from(edit.text, 'utf16le')
    patches.push({ startByte: start + diskShift, endByte: end + diskShift, encoded })
    const shift = encoded.length - (end - start)
    if (shift) {
      delta += shift
      pageShifts.push([index, shift])
    }
  }
  copyRanges(Infinity)
  // Even equal-length edits can move a page cut through a surrogate pair.
  const firstReflowedPage = Math.max(0, edits[0][0] - 1)
  return {
    source, patches, media: { ...media, size: media.size + delta, ranges },
    projection: { previousVersion: source.baseline.fileVersion, savedDraft: serialized, pageShifts, firstReflowedPage }
  }
}
