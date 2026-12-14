import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { encodeInWorker } from './streamWorker'

export interface CompactRange {
  pathname: string
  start: number
  end: number
  digest: string
}

// The index outlives the payload cache. Even an image larger than the entire
// cache can be copied from the previous Markdown file after a text-only edit.
const originals = new Map<string, string>()
const encoded = new Map<string, string>()
const budget = 16 * 1024 ** 2
let used = 0

export function rememberOriginal(digest: string, key: string) {
  originals.delete(digest)
  originals.set(digest, key)
  if (originals.size > 65_536) {
    const first = originals.keys().next().value
    if (first) originals.delete(first)
  }
}

export function originalImageKey(digest: string) {
  return originals.get(digest)
}

export function cachedCompactImage(key: string) {
  const text = encoded.get(key)
  if (text) {
    encoded.delete(key)
    encoded.set(key, text)
  }
  return text
}

export function rememberCompactImage(key: string, text: string) {
  const cost = text.length * 2
  if (!cost || cost > budget || encoded.has(key)) return
  while (used + cost > budget) {
    const oldest = encoded.entries().next().value
    if (!oldest) break
    encoded.delete(oldest[0])
    used -= oldest[1].length * 2
  }
  encoded.set(key, text)
  used += cost
}

export async function* encodeForSave(input: AsyncIterable<Buffer>, mime: string, expected?: string) {
  const original = createHash('sha256')
  async function* bytes() {
    for await (const part of input) {
      original.update(part)
      yield part
    }
  }
  const hash = createHash('sha256')
  let text = ''
  let units = 0
  for await (const part of encodeInWorker(bytes(), mime)) {
    hash.update(part, 'utf16le')
    units += part.length
    text = units * 2 <= budget ? text + part : ''
    yield part
  }
  const key = mime + '/' + original.digest('hex')
  if (expected && key !== expected) throw new Error('Image changed during save')
  rememberOriginal(hash.digest('hex'), key)
  rememberCompactImage(key, text)
}

/** Byte offsets refer to a specific UTF-16LE snapshot. Never commit a changed range. */
export async function* readCompactRange(range: CompactRange) {
  const hash = createHash('sha256')
  const stream = createReadStream(range.pathname, {
    start: range.start, end: range.end - 1, highWaterMark: 512 * 1024, encoding: 'utf16le'
  })
  for await (const part of stream) {
    hash.update(part, 'utf16le')
    yield part as string
  }
  if (hash.digest('hex') !== range.digest) throw new Error('Compact image changed during save')
}
