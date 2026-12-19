// Offsets are half-open UTF-16 indices in LF Markdown. Lines are inclusive and one-based.
export interface EditorSelectionRange {
  start: number
  end: number
  startLine: number
  endLine: number
}

export interface EditorSelectionSnapshot {
  documentId: string
  markdown: string
  range?: EditorSelectionRange
  mode: 'wysiwyg' | 'source' | 'reading' | 'buffered'
  revision: number
  truncated?: boolean
  viewportOffset?: number
}

export const selectionLimit = 64_000

export function offsetRangeToLines(markdown: string, start: number, end: number): EditorSelectionRange {
  const text = markdown.replace(/\r\n?/g, '\n')
  let startLine = 1
  let endLine = 1
  for (let i = text.indexOf('\n'); i >= 0 && i < Math.max(start, end - 1); i = text.indexOf('\n', i + 1)) {
    if (i < start) startLine++
    endLine++
  }
  return { start, end, startLine, endLine }
}

export function locateSelectionInMarkdown(markdown: string, selection: string, hintOffset?: number): EditorSelectionRange | undefined {
  const text = markdown.replace(/\r\n?/g, '\n')
  const needle = selection.replace(/\r\n?/g, '\n')
  if (!needle) return
  let best = text.indexOf(needle)
  if (best < 0) return
  let tied = false
  for (let next = text.indexOf(needle, best + 1); next >= 0; next = text.indexOf(needle, next + 1)) {
    if (hintOffset === undefined) return
    const difference = Math.abs(next - hintOffset) - Math.abs(best - hintOffset)
    if (difference > 0) break
    tied = difference === 0
    best = next
  }
  if (!tied) return offsetRangeToLines(text, best, best + needle.length)
}

export function extractSelectionContextLines(markdown: string, startLine: number, endLine: number, contextLines: number) {
  const lines = markdown.split(/\r\n?|\n/)
  return {
    contextBefore: lines.slice(Math.max(0, startLine - 1 - contextLines), startLine - 1).join('\n'),
    contextAfter: lines.slice(endLine, endLine + contextLines).join('\n')
  }
}
