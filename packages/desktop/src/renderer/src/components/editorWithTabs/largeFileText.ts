import type { MarkdownEdit } from '@shared/markdownEdits'
import { applyMarkdownEdits } from '@shared/markdownEdits'
import { textChanges } from '@shared/reversibleText'

const isLowSurrogate = (text: string, index: number): boolean => {
  const code = text.charCodeAt(index)
  return code >= 0xdc00 && code <= 0xdfff
}

export function pageTextEdit(original: string, edited: string): MarkdownEdit | undefined {
  if (original === edited) return undefined
  let start = 0
  const sharedLength = Math.min(original.length, edited.length)
  while (start < sharedLength && original[start] === edited[start]) start++
  if (isLowSurrogate(original, start) || isLowSurrogate(edited, start)) start--
  let suffix = 0
  const suffixLimit = sharedLength - start
  while (suffix < suffixLimit && original.at(-suffix - 1) === edited.at(-suffix - 1)) suffix++
  if (isLowSurrogate(original, original.length - suffix) || isLowSurrogate(edited, edited.length - suffix)) suffix--
  return { start, end: original.length - suffix, text: edited.slice(start, edited.length - suffix) }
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

/** Translate edits from Muya's serialization to the source without rewriting its untouched spelling. */
export function applyRenderedWindowEdits(pages: string[], before: string, after: string, preferCrlf: boolean): string[] {
  const normalized = pages.map(normalizePageText)
  const projection = textChanges(normalized.join(''), before)
  const sourceOffset = (offset: number, end: boolean): number => {
    let shift = 0
    for (const edit of projection) {
      const left = edit.start + shift
      const right = left + edit.text.length
      if (offset < left || (end && offset === left)) return offset - shift
      if (offset < right) return end ? edit.end : edit.start
      shift += edit.text.length - (edit.end - edit.start)
    }
    return offset - shift
  }
  const boundaries = [0]
  for (const page of normalized) boundaries.push((boundaries.at(-1) ?? 0) + page.length)
  const changes: MarkdownEdit[][] = pages.map(() => [])
  for (const edit of textChanges(before, after)) {
    const start = sourceOffset(edit.start, false)
    const end = edit.end === edit.start ? start : Math.max(start, sourceOffset(edit.end, true))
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
