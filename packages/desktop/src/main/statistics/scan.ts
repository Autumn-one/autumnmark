import { open, stat, type FileHandle } from 'node:fs/promises'
import iconv from 'iconv-lite'
import { isLegacyEncoding, isMultibyteLegacy } from '@shared/fileEncoding'
import { diskImageReferences } from '@shared/diskImage'
import { LARGE_FILE_PAGE_BYTES, type LargeFileDraft } from '@shared/largeFile'
import { applyMarkdownEdits, changedPageEdits, type MarkdownEdit } from '@shared/markdownEdits'
import { createWordCounter } from '@shared/wordCount'
import {
  boundary, decoderNames, legacyWidth, lookahead, pageCount, readRange, sourceBOM, sourceSize, version,
  type LargeFileSource, type PagedMedia
} from '../filesystem/pageSource'

export type ScanRequest = { source: LargeFileSource; edits: LargeFileDraft['pages'] }
type RangeReader = (start: number, end: number) => Promise<PagedMedia['ranges']>
type Bucket = { summary: Uint8Array; discount: number; prefix: string; suffix: string }
export type ScanCache = { version: string; edits: Map<number, MarkdownEdit>; buckets: Bucket[] }
const maxBuckets = 1024
const batchPages = 15
const bufferBytes = batchPages * LARGE_FILE_PAGE_BYTES + lookahead + 2

// Removing the storage metadata from these ASCII destinations changes only the
// two length metrics. Retain at most one incomplete marker across reads.
class ImageLengths {
  tail = ''
  discount = 0

  text(value: string) {
    const text = this.tail + value
    if (text.includes('~ami-')) {
      for (const match of text.matchAll(diskImageReferences())) {
        if (match.index + match[0].length > this.tail.length)
          this.discount += match[0].length - ('data:' + match[1] + ';base64,').length
      }
    }
    const end = text.slice(-256)
    const start = end.search(/data:|d(?:a(?:t(?:a)?)?)?$/i)
    // Copy the short suffix so a cached bucket cannot retain its backing page.
    this.tail = start < 0 ? '' : Array.from(end.slice(start)).join('')
  }

  bytes(data: Buffer, encoding: 'utf8' | 'utf16le' | 'utf16be') {
    const wide = encoding !== 'utf8'
    const length = wide ? 512 : 256
    const ascii = (b: Buffer) => encoding === 'utf8' ? b.toString('latin1') :
      (encoding === 'utf16be' ? Buffer.from(b).swap16() : b).toString('utf16le')
    if (data.length <= 2 * length || data.includes(126)) {
      this.text(ascii(data))
    } else {
      if (this.tail) this.text(ascii(data.subarray(0, length)))
      this.tail = ''
      this.text(ascii(data.subarray(-length)))
    }
  }
}

async function checkVersion(file: FileHandle, source: LargeFileSource) {
  const { baseline } = source
  const expected = baseline.diskVersion ?? baseline.fileVersion
  for (const info of [await file.stat({ bigint: true }), await stat(source.pathname, { bigint: true })]) {
    if (version(info, !!baseline.savedContent).fileVersion !== expected) throw new Error('Document changed during count')
  }
}

export async function scanDocument(
  { source, edits }: ScanRequest, previous: ScanCache | undefined,
  progress: (bytes: number, total: number) => void, ranges?: RangeReader
) {
  const file = await open(source.pathname, 'r')
  try {
    await checkVersion(file, source)
    const { encoding = 'utf8', baseline } = source
    const size = sourceSize(source)
    const head = source.bom ? sourceBOM(source).length : 0
    const count = pageCount(source)
    const stride = Math.ceil(count / maxBuckets)
    const key = [baseline.diskVersion ?? baseline.fileVersion, encoding, head, size].join('/')
    const cacheable = !isMultibyteLegacy(encoding) && !source.media
    const old = cacheable && previous?.version === key ? previous : undefined
    const patches = new Map(edits)
    const dirty = new Set<number>()
    if (old) {
      for (const page of changedPageEdits(old.edits, patches)) dirty.add(Math.floor(page / stride))
    }

    const counter = createWordCounter(true)
    const scratch = Buffer.allocUnsafe(bufferBytes)
    const images = new ImageLengths()
    const buckets: Bucket[] = []
    let offset = head
    let discount = 0
    for (let first = 0; first < count; first += stride) {
      const index = buckets.length
      const limit = Math.min(first + stride, count)
      const cached = old?.buckets[index]
      const prefix = images.tail
      if (cached && !dirty.has(index) && cached.prefix === prefix) {
        counter.summary.set(cached.summary)
        counter.merge()
        discount += cached.discount
        images.tail = cached.suffix
        buckets.push(cached)
        continue
      }
      images.discount = 0
      for (let page = first; page < limit;) {
        const stop = Math.min(limit, page + batchPages)
        const width = encoding === 'utf16le' || encoding === 'utf16be' ? 2 : 1
        const start = Math.max(head, head + page * LARGE_FILE_PAGE_BYTES - width)
        const end = stop === count ? size : head + stop * LARGE_FILE_PAGE_BYTES + lookahead
        if (source.media && ranges) source.media.ranges = await ranges(start, end)
        const bytes = await readRange(file, source, start, end - start, scratch.subarray(0, end - start))
        const cut = (n: number) => {
          if (n === count) return bytes.length
          if (n === 0) return 0
          const nominal = head + n * LARGE_FILE_PAGE_BYTES - start
          if (!isMultibyteLegacy(encoding)) return boundary(bytes, nominal, encoding)
          const line = bytes.subarray(nominal - 1, nominal + lookahead).indexOf(10)
          if (line >= 0) return nominal + line
          // Only the previous confirmed boundary is needed for a sequential scan.
          let pos = offset - start
          while (pos < nominal) pos += legacyWidth(bytes, pos, encoding)
          return pos
        }
        let from = isMultibyteLegacy(encoding) ? offset - start : cut(page)
        for (; page < stop; page++) {
          const to = cut(page + 1)
          const part = bytes.subarray(from, to)
          const edit = patches.get(page)
          if (edit || isLegacyEncoding(encoding)) {
            let text = isLegacyEncoding(encoding) ? iconv.decode(part, encoding) :
              new TextDecoder(decoderNames[encoding], { fatal: true, ignoreBOM: true }).decode(part)
            if (isLegacyEncoding(encoding) && text.includes('\ufffd')) throw new Error('Invalid legacy text')
            if (edit) text = applyMarkdownEdits(text, [edit])
            if (!text.isWellFormed()) throw new Error('Invalid edited text')
            images.text(text)
            counter.text(text)
          } else {
            images.bytes(part, encoding)
            counter.input.set(part)
            counter.feed(part.length, encoding)
          }
          offset = start + to
          from = to
        }
        progress(offset, size)
      }
      buckets.push({ summary: counter.summary.slice(), prefix, suffix: images.tail, discount: images.discount })
      counter.merge()
      discount += images.discount
    }
    await checkVersion(file, source)
    const result = counter.finish()
    result.character -= discount
    result.all -= discount
    return { result, cache: cacheable ? { version: key, edits: patches, buckets } : undefined }
  } finally {
    await file.close()
  }
}
