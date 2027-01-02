import { isDeck, type Deck } from './cards'

export const cardsMarker = '<!-- autumnmark:cards'
export interface CardDocument {
  body: string
  trailer: string
  deck?: Deck
  blocked?: 'damaged' | 'unclosed' | 'unknownVersion'
}

export function cardsTrailer(deck: Deck, eol = '\n'): string {
  if (!isDeck(deck)) throw new Error('damaged')
  const json = JSON.stringify(deck).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')
    .replace(/(?:data|am3):/gi, token => token.slice(0, -1) + '\\u003a')
  return ['', '', cardsMarker + ' v1', json, '-->'].join(eol)
}

// Only equal-length runs delimit a code span. An unmatched opener is literal.
function inComment(line: string, open: boolean): boolean {
  let cursor = 0
  while (cursor < line.length) {
    if (open) {
      const end = line.indexOf('-->', cursor)
      if (end < 0) return true
      open = false
      cursor = end + 3
      continue
    }
    if (line[cursor] === '\\') {
      cursor += 2
      continue
    }
    if (line.startsWith('<!--', cursor)) {
      open = true
      cursor += 4
      continue
    }
    if (line.charCodeAt(cursor) !== 96) {
      cursor++
      continue
    }
    const start = cursor
    while (line.charCodeAt(cursor) === 96) cursor++
    const end = cursor
    for (const run of line.slice(end).matchAll(/\x60+/g)) {
      if (run[0].length === end - start) {
        cursor = end + run.index + run[0].length
        break
      }
    }
  }
  return open
}

// A tail marker is meaningful only outside Markdown literals. Preserve the exact
// separator on projection so removing the last card can restore even a missing final LF.
export function splitFlashcardsTrailer(text: string, checkAppend = false): CardDocument {
  const plain = { body: text, trailer: '' }
  if (!checkAppend && !text.includes(cardsMarker)) return plain
  let closing: RegExp | undefined
  let comment = false
  let fence = ''
  let htmlBlock = false
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    const at = match.index
    const line = match[0].replace(/[\r\n]+$/, '')
    if (closing) {
      if (closing.test(line)) closing = undefined
      continue
    }
    if (fence) {
      const end = /^ {0,3}([~\x60]+)\s*$/.exec(line)?.[1]
      if (end && end.length >= fence.length && end.split(fence[0]).join('') === '') fence = ''
      continue
    }
    if (htmlBlock) {
      if (!line.trim()) htmlBlock = false
      continue
    }
    if (!comment) {
      if (at === 0 && /^(?:---|\+\+\+|;;;)\s*$/.test(line)) {
        closing = /^(?:---|\+\+\+|;;;|\.\.\.)\s*$/
        continue
      }
      if (/^ {0,3}\$\$\s*$/.test(line)) {
        closing = /^ {0,3}\$\$\s*$/
        continue
      }
      const raw = /^ {0,3}<(pre|script|style|textarea)(?:\s|>|$)/i.exec(line)
      if (raw) {
        const end = new RegExp('</' + raw[1] + '>', 'i')
        if (!end.test(line)) closing = end
        continue
      }
      if (/^ {0,3}<\/?(?:div|section|table|details|article|aside|blockquote|figure|html|body|template)(?:\s|>|$)/i.test(line)) {
        htmlBlock = true
        continue
      }
      const marker = /^ {0,3}(~{3,}|\x60{3,})(.*)$/.exec(line)
      if (marker && (marker[1][0] === '~' || !marker[2].includes('\x60'))) {
        fence = marker[1]
        continue
      }
      if (/^ {0,3}<!-- autumnmark:cards\b/.test(line)) {
        const tail = text.slice(at).trimStart()
        const end = tail.indexOf('-->')
        if (end !== -1 && tail.slice(end + 3).trim()) {
          comment = inComment(line, false)
          continue
        }
        if (/^<!-- autumnmark:cards v(?!1\b)\d+/.test(tail)) return { ...plain, blocked: 'unknownVersion' }
        const data = /^<!-- autumnmark:cards v1\r?\n([^\r\n]+)\r?\n-->[\t \r\n]*$/.exec(tail)
        if (!data || data[1].includes('-->') || data[1].includes('<!--')) return { ...plain, blocked: 'damaged' }
        try {
          const deck: unknown = JSON.parse(data[1])
          if (!isDeck(deck)) return { ...plain, blocked: 'damaged' }
          const separator = /(?:\r?\n){2}$/.exec(text.slice(Math.max(0, at - 4), at))?.[0] ?? ''
          const start = at - separator.length
          return { body: text.slice(0, start), trailer: text.slice(start), deck }
        } catch {
          return { ...plain, blocked: 'damaged' }
        }
      }
    }
    if (comment || line.includes('<!--')) comment = inComment(line, comment)
  }
  return fence || comment || closing ? { ...plain, blocked: 'unclosed' } : plain
}

export const noteBody = (text: string): string => splitFlashcardsTrailer(text).body
