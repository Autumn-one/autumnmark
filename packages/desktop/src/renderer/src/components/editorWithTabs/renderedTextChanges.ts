import type { MarkdownEdit } from '@shared/markdownEdits'
import type { TState } from '@muyajs/core'
import { textChanges } from '@shared/reversibleText'

interface Line {
  start: number
  end: number
  key: string
}

const containerPrefix = /^(?:[ \t>]|(?:[-+*]|\d+[.)])(?=[ \t]))*/
const delimiter = /(?<!\\)\|/
const separatorCell = /^:?-+:?$/

function lineKey(line: string): string {
  if (!line.includes('|')) return line
  const cells = line.replace(containerPrefix, '').split(delimiter)
  if (cells.length === 1) return line
  if (!cells[0]) cells.shift()
  if (!cells.at(-1)) cells.pop()
  const fields = cells.map(cell => cell.trim())
  const key = '|' + fields.join('|') + '|'
  // Muya stretches the separator to column widths. It may be the only anchor before repeated rows.
  return fields.every(field => separatorCell.test(field)) ? key.replace(/-+/g, '-') : key
}

function lines(text: string): Line[] {
  const result: Line[] = []
  let start = 0
  while (start < text.length) {
    const newline = text.indexOf('\n', start)
    const end = newline < 0 ? text.length : newline + 1
    const line = text.slice(start, end).trim()
    result.push({ start, end, key: lineKey(line) })
    start = end
  }
  return result
}

/** Keep the longest ordered set of unique matches, even when an individual row has moved. */
function lineAnchors(left: Line[], right: Line[]) {
  const a = uniqueLines(left)
  const b = uniqueLines(right)
  const chain: Array<{ left: number; right: number; previous: number }> = []
  const tails: number[] = []
  for (let i = 0; i < left.length; i++) {
    const key = left[i].key
    const j = b.get(key)
    if (a.get(key) !== i || j === undefined || j < 0) continue
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (chain[tails[mid]].right < j) lo = mid + 1
      else hi = mid
    }
    chain.push({ left: i, right: j, previous: tails[lo - 1] ?? -1 })
    tails[lo] = chain.length - 1
  }
  const anchors = []
  for (let i = tails.at(-1) ?? -1; i >= 0; i = chain[i].previous) anchors.push(chain[i])
  return anchors.reverse()
}

function uniqueLines(rows: Line[]): Map<string, number> {
  const indexes = new Map<string, number>()
  rows.forEach(({ key }, index) => {
    if (key) indexes.set(key, indexes.has(key) ? -1 : index)
  })
  return indexes
}

/** Alignment keys ignore serialization padding; edits always address the original UTF-16 text. */
export function renderedTextChanges(before: string, after: string): MarkdownEdit[] {
  if (before === after) return []
  if (Math.min(before.length, after.length) < 512 || !before.includes('\n') || !after.includes('\n'))
    return textChanges(before, after)

  const left = lines(before)
  const right = lines(after)
  const edits: MarkdownEdit[] = []
  let start = 0
  let next = 0
  const append = (end: number, nextEnd: number) => {
    for (const edit of textChanges(before.slice(start, end), after.slice(next, nextEnd))) {
      const mapped = { start: start + edit.start, end: start + edit.end, text: edit.text }
      const previous = edits.at(-1)
      if (previous && previous.end === mapped.start) {
        previous.end = mapped.end
        previous.text += mapped.text
      } else edits.push(mapped)
    }
    start = end
    next = nextEnd
  }
  let l = 0
  let r = 0
  for (const anchor of [...lineAnchors(left, right), { left: left.length, right: right.length }]) {
    // Duplicate rows can be matched by position inside an otherwise identical run.
    const n = anchor.left - l
    if (n > 0 && n === anchor.right - r && left.slice(l, anchor.left).every((row, i) => row.key === right[r + i].key)) {
      for (let i = 0; i < n; i++) append(left[l + i].end, right[r + i].end)
    }
    if (anchor.left === left.length) break
    append(left[anchor.left].start, right[anchor.right].start)
    append(left[anchor.left].end, right[anchor.right].end)
    l = anchor.left + 1
    r = anchor.right + 1
  }
  append(before.length, after.length)
  return edits
}

export interface RenderedCellEdit { row: number; column: number; text: string; headerOmitted?: boolean }

export function projectedOffset(edits: readonly MarkdownEdit[], offset: number, end = false): number {
  let shift = 0
  for (const edit of edits) {
    if (offset < edit.start || (!end && offset === edit.start)) break
    if (offset < edit.end) return edit.start + shift + (end ? edit.text.length : 0)
    shift += edit.text.length - (edit.end - edit.start)
  }
  return offset + shift
}

export function changedTableCell(state: readonly TState[], op: unknown): RenderedCellEdit | undefined {
  if (!Array.isArray(op) || op.length < 7 || op.at(-2) !== 'text' || !op.at(-1)?.es || !Number.isInteger(op[0])) return
  let node = state[op[0]]
  for (let i = 1; i < op.length - 2; i += 2) {
    if (!node || op[i] !== 'children' || !Number.isInteger(op[i + 1]) || !('children' in node) || !node.children) return
    if (node.name === 'table') {
      if (i + 6 !== op.length || op[i + 2] !== 'children' || !Number.isInteger(op[i + 3])) return
      const row = op[i + 1]
      const column = op[i + 3]
      const cell = node.children[row]?.children[column]
      if (cell) return { row, column, text: cell.text }
      return
    }
    node = node.children[op[i + 1]]
  }
}

function canonicalCells(line: string) {
  const prefix = containerPrefix.exec(line)?.[0].length ?? 0
  if (line[prefix] !== '|') return
  return { prefix, fields: line.slice(prefix).split(delimiter) }
}

/** A single cell text operation may change padding in every row. Only the cell's content is a source edit. */
export function renderedCellChanges(before: string, after: string, cell: RenderedCellEdit): MarkdownEdit[] | undefined {
  const left = before.split('\n')
  const right = after.split('\n')
  if (left.length !== right.length) return
  const wanted = cell.text.trim().replace(/(?<!\\)\|/g, '\\|')
  let result: MarkdownEdit[] | undefined
  let start = 0
  for (let i = 0; i < left.length; i++) {
    const row = left[i]
    if (row !== right[i]) {
      const parsed = canonicalCells(row)
      const previous = parsed?.fields[cell.column + 1]?.trim()
      const current = canonicalCells(right[i])?.fields[cell.column + 1]?.trim()
      if (parsed && previous !== undefined && current === wanted && previous !== wanted) {
        const divider = cell.row === 0 ? i + 1 : i - cell.row
        const separator = canonicalCells(left[divider] ?? '')?.fields.slice(1, -1)
        const matchesRow = (cell.headerOmitted && i === cell.row - 1) ||
          (!!separator?.length && separator.every(field => separatorCell.test(field.trim())))
        if (matchesRow) {
          if (result) return
          const offset = start + parsed.prefix + parsed.fields.slice(0, cell.column + 1).join('|').length + 2
          result = textChanges(previous, wanted).map(edit => ({ ...edit, start: offset + edit.start, end: offset + edit.end }))
        }
      }
    }
    start += row.length + 1
  }
  return result
}
