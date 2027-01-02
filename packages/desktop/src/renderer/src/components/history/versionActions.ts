import type { EditMarkdown } from '@shared/markdownEdits'
import type { VersionTarget } from '@shared/documentVersions'

export type VersionView = 'previous' | 'compare' | 'original'

export function versionView(preference: VersionView, previous: boolean, current: boolean): VersionView {
  if (preference === 'original') return preference
  if (preference === 'compare' && current) return 'compare'
  if (previous) return 'previous'
  return current ? 'compare' : 'original'
}

interface Row {
  kind: 'same' | 'add' | 'remove'
  old?: number
  next?: number
  text: string
  parts?: [string, string, string]
}

function highlight(before: Row, after: Row) {
  const a = Array.from(before.text)
  const b = Array.from(after.text)
  const limit = Math.min(a.length, b.length)
  let start = 0
  let end = 0
  while (start < limit && a[start] === b[start]) start++
  while (start + end < limit && a[a.length - end - 1] === b[b.length - end - 1]) end++
  const split = (chars: string[]): Row['parts'] => [
    chars.slice(0, start).join(''),
    chars.slice(start, chars.length - end).join(''),
    chars.slice(chars.length - end).join('')
  ]
  before.parts = split(a)
  after.parts = split(b)
}

export function lineComparison(base: string, version: string) {
  const left = base.replace(/\r\n?/g, '\n')
  const right = version.replace(/\r\n?/g, '\n')
  const groups: { folded: boolean; rows: Row[] }[] = []
  if (left === right) return { groups, added: 0, removed: 0 }
  const budget = 512 * 1024
  if ([left, right].some(text => text.length > budget || new TextEncoder().encode(text).length > budget)) return
  const a = left ? left.split('\n', 2001) : []
  const b = right ? right.split('\n', 2001) : []
  if (a.length > 2000 || b.length > 2000 || a.length * b.length > 1000000) return
  const lengths = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i][j] = a[i] === b[j] ? 1 + lengths[i + 1][j + 1] : Math.max(lengths[i + 1][j], lengths[i][j + 1])
    }
  }
  const rows: Row[] = []
  let i = 0
  let j = 0
  let added = 0
  let removed = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && a[i] === b[j]) {
      rows.push({ kind: 'same', old: i + 1, next: j + 1, text: a[i] })
      i++
      j++
    } else if (j === b.length || (i < a.length && lengths[i + 1][j] >= lengths[i][j + 1])) {
      rows.push({ kind: 'remove', old: i + 1, text: a[i] })
      i++
      removed++
    } else {
      rows.push({ kind: 'add', next: j + 1, text: b[j] })
      j++
      added++
    }
  }

  let cursor = 0
  let start = 0
  while (cursor < rows.length) {
    const same = rows[cursor].kind === 'same'
    const first = cursor
    while (cursor < rows.length && (rows[cursor].kind === 'same') === same) cursor++
    if (!same) {
      if (cursor - first === 2 && rows[first].kind !== rows[first + 1].kind)
        highlight(rows[first], rows[first + 1])
      continue
    }
    const from = first === 0 ? first : first + 3
    const to = cursor === rows.length ? cursor : cursor - 3
    if (from >= to) continue
    if (from > start) groups.push({ folded: false, rows: rows.slice(start, from) })
    groups.push({ folded: true, rows: rows.slice(from, to) })
    start = to
  }
  if (start < rows.length) groups.push({ folded: false, rows: rows.slice(start) })
  return { groups, added, removed }
}

export async function restoreVersion(
  target: VersionTarget, before: string, version: string,
  current: () => boolean, protect: (target: VersionTarget, text: string) => Promise<void>, edit: EditMarkdown
) {
  if (!current()) throw new Error('Document changed')
  await protect(target, before)
  if (!current()) throw new Error('Document changed')
  edit(target.id, markdown => {
    if (markdown !== before || !current()) throw new Error('Document changed')
    return [{ start: 0, end: markdown.length, text: version }]
  })
}
