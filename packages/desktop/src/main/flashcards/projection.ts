import { open, readFile } from 'node:fs/promises'
import iconv from 'iconv-lite'
import { splitFlashcardsTrailer } from '@shared/flashcards/trailer'
import { read, sourceSize, type LargeFileSource } from '../filesystem/pageSource'

const tails = new Map<string, Promise<string>>()

async function readTail(source: LargeFileSource): Promise<string> {
  const { pathname, baseline, encoding = 'utf8' } = source
  const size = baseline.sizeBytes
  if (size < 32) return ''
  const handle = await open(pathname, 'r')
  try {
    const sample = await read(handle, Math.max(0, size - 2048), Math.min(size, 2048))
    if (!/}\r?\n-->\s*$/.test(iconv.decode(sample, encoding))) return ''
    const bytes = size === sample.length ? sample : await readFile(pathname)
    return splitFlashcardsTrailer(iconv.decode(bytes, encoding)).trailer
  } finally {
    await handle.close()
  }
}

// Keep the physical version for conflict checks and saving. Page edits are always
// relative to the prefix, so an untouched suffix survives byte-for-byte.
export async function projectedNote(source: LargeFileSource): Promise<LargeFileSource> {
  if (source.bodySize !== undefined) return source
  const key = [source.pathname, source.baseline.diskVersion ?? source.baseline.fileVersion, source.encoding].join('\n')
  let pending = tails.get(key)
  if (!pending) {
    pending = readTail(source)
    tails.set(key, pending)
    const first = tails.keys().next().value
    if (tails.size > 64 && first) tails.delete(first)
    pending.catch(() => tails.delete(key))
  }
  const trailer = await pending
  if (!trailer) return source
  const bodySize = sourceSize(source) - iconv.encode(trailer, source.encoding ?? 'utf8').length
  return { ...source, bodySize, trailer }
}
