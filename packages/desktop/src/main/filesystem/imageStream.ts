import { createHash } from 'node:crypto'
import { createReadStream, type BigIntStats } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { DiskBaseline } from '@shared/types/files'
import iconv from 'iconv-lite'
import { compactReference, diskImageInfo, diskImageThreshold, diskImageReferences, imageStorageOverride, withImageStorage } from '@shared/diskImage'
import { diskVideoReferences, diskVideoThreshold, inlineVideoReferenceLength } from '@shared/diskVideo'
import { readCompactSource, readDiskImage, stageCompactImage, storeDiskImage } from './diskImage'
import { cacheVideo, expandBufferedVideos } from './diskVideo'
import { compactImageMime, FramedImageMeasurement, InvalidCompactImage } from './compactImage/codec'
import { decodeInWorker } from './compactImage/streamWorker'
import { cachedCompactImage, encodeForSave, originalImageKey, readCompactRange, rememberOriginal, type CompactRange } from './compactImage/reuse'
import { encodePage, matchesLargeFileBaseline, probeLargeMarkdown, savedFileBaseline, streamBufferedMarkdown, type LargeFileSource, type PagedMedia } from './largeFile'
import { imageDestinations, rewriteSpans, scanImageSpans, spanReader, stringSource, type MediaSpan, type TextSource } from './imageSpans'
import type { ImageStorage } from './imageTransform'
import { writePreservingHardlinks } from './hardlinkWrite'
import { writeFileChunks } from './index'

export async function streamHash(pathname: string) {
  const hash = createHash('sha256')
  for await (const part of createReadStream(pathname, { highWaterMark: 1024 * 1024 })) hash.update(part)
  return hash.digest('hex')
}

export function imageTextSource(pathname: string, file: Omit<LargeFileSource, 'pathname'>): TextSource {
  return () => streamBufferedMarkdown({ ...file, pathname }, '', baseline => {
    file.baseline = baseline
  })
}

export async function diskImageSource(pathname: string, guess = true) {
  const info = await probeLargeMarkdown(pathname, false, guess)
  if (!info) return
  return Object.assign(info, { source: imageTextSource(pathname, info) })
}

class InvalidEmbeddedBase64 extends Error {}

async function* base64Bytes(header: string, input: AsyncIterable<string>) {
  let skip = header.length
  let tail = ''
  let invalid = false
  for await (const part of input) {
    if (invalid) continue
    const text = tail + part.slice(skip)
    skip = Math.max(0, skip - part.length)
    // Keep the last quartet for a separate padding check after EOF.
    const end = Math.max(0, Math.floor((text.length - 1) / 4) * 4)
    if (end) {
      const block = text.slice(0, end)
      if (!/^[a-z\d+/]+$/i.test(block)) {
        // Drain the span so a normal save can leave malformed source text intact.
        invalid = true
        continue
      }
      yield Buffer.from(block, 'base64')
    }
    tail = text.slice(end)
  }
  const bytes = Buffer.from(tail, 'base64')
  const canonical = bytes.toString('base64')
  if (invalid || !bytes.length || (tail !== canonical && tail !== canonical.replace(/=+$/, '')))
    throw new InvalidEmbeddedBase64('Invalid embedded Base64')
  yield bytes
}

async function* asBase64(mime: string, input: AsyncIterable<Buffer>) {
  yield 'data:' + mime + ';base64,'
  let carry = Buffer.alloc(0)
  for await (const part of input) {
    const bytes = carry.length ? Buffer.concat([carry, part]) : part
    const end = bytes.length - bytes.length % 3
    if (end) yield bytes.toString('base64', 0, end)
    carry = Buffer.from(bytes.subarray(end))
  }
  if (carry.length) yield carry.toString('base64')
}

async function* imageBytes(span: MediaSpan, input: AsyncIterable<string>) {
  if (span.kind === 'compact') {
    const hash = createHash('sha256')
    for await (const part of decodeInWorker(input)) {
      span.mime = part.mime
      hash.update(part.bytes)
      yield part.bytes
    }
    if (span.compactDigest) rememberOriginal(span.compactDigest, span.mime + '/' + hash.digest('hex'))
  } else if (span.kind === 'cache') {
    let marker = ''
    for await (const part of input) marker += part
    if (marker !== span.header) throw new Error('Image reference changed')
    yield* readDiskImage(marker)
  } else {
    yield* base64Bytes(span.header, input)
  }
}

async function imageIdentity(span: MediaSpan, input: AsyncIterable<string>, signal?: AbortSignal) {
  const hash = createHash('sha256')
  try {
    for await (const bytes of imageBytes(span, input)) {
      signal?.throwIfAborted()
      hash.update(bytes)
    }
    return span.mime + '/' + hash.digest('hex')
  } catch (error) {
    if (!(error instanceof InvalidEmbeddedBase64)) throw error
  }
}

// The editor represents both storage formats as data URLs or cache references.
// Cache references already carry the SHA-256 of the original bytes.
async function imageKeys(source: TextSource, spans: MediaSpan[], deferred?: Set<string>) {
  const keys = new Map<MediaSpan, string>()
  const inline: MediaSpan[] = []
  for (const span of spans) {
    const digest = span.compactDigest ?? (span.kind === 'cache' ? diskImageInfo(span.header)?.compact : undefined)
    const known = digest && (deferred?.has(digest) ? 'am3/' + digest : originalImageKey(digest))
    if (known) keys.set(span, known)
    else if (span.kind === 'base64' && span.imageKey) keys.set(span, span.imageKey)
    else if (span.kind === 'cache') {
      const raw = diskImageReferences().exec(span.header)?.[3]
      if (digest) keys.set(span, 'am3/' + digest)
      else if (raw) keys.set(span, span.mime + '/' + raw.toLowerCase())
    } else inline.push(span)
  }
  if (!inline.length) return keys
  async function* identify(span: MediaSpan, input: AsyncIterable<string>) {
    const key = await imageIdentity(span, input)
    if (key) keys.set(span, key)
    else span.keepBase64 = true
    yield ''
  }
  for await (const _part of rewriteSpans(source, inline, identify)) {
    if (keys.size === spans.length) break
  }
  return keys
}

async function savedImageFormats(previous: PreviousImages, deferred?: Set<string>) {
  const saved = await imageKeys(previous.source, previous.spans, deferred)
  // Identical pictures can have different formats. Consume prior occurrences in document order.
  const formats = new Map<string, ImageStorage[]>()
  for (const span of previous.spans) {
    const key = saved.get(span)
    if (!key) continue
    if (span.kind !== 'base64' && span.kind !== 'compact') continue
    const occurrences = formats.get(key) ?? []
    occurrences.push(span.kind)
    formats.set(key, occurrences)
  }
  return formats
}

const sourceFormats = new Map<string, ImageStorage>()
const maxSourceFormats = 4096

function rememberFormat(key: string, format: ImageStorage) {
  if (sourceFormats.size >= maxSourceFormats) {
    const oldest = sourceFormats.keys().next().value
    if (oldest) sourceFormats.delete(oldest)
  }
  sourceFormats.set(key, format)
}

export function rememberProjectedImages(version: string, spans: MediaSpan[], deferred = false) {
  if (!spans.some(span => span.kind === 'compact')) rememberFormat(version, 'base64')
  const counts = new Map<string, number>()
  let ordered = true
  let written = 0
  for (const span of spans) {
    if (written >= maxSourceFormats) break
    if (span.kind !== 'base64' && span.kind !== 'compact') continue
    // An unknown digest may match any later picture. Only exact AM3
    // references remain unambiguous beyond this point.
    if (deferred && span.compactDigest) {
      ordered = false
      rememberFormat(version + '/am3/' + span.compactDigest, 'compact')
      written++
      continue
    }
    if (!ordered || !span.imageKey) {
      ordered = false
      if (deferred) continue
      break
    }
    const occurrence = counts.get(span.imageKey) ?? 0
    rememberFormat(version + '/' + span.imageKey + '/' + occurrence, span.kind)
    counts.set(span.imageKey, occurrence + 1)
    written++
  }
}

export async function savedImageFormat(
  source: TextSource, version: string, preferred: ImageStorage | undefined, src: string, occurrence: number, signal: AbortSignal
): Promise<ImageStorage> {
  const attachment = diskImageInfo(src)
  if (preferred === 'base64' && sourceFormats.get(version) === 'base64') return 'base64'
  const digest = attachment?.compact
  const compactKey = version + '/am3/' + digest
  if (digest && sourceFormats.has(compactKey)) return 'compact'
  const header = /^data:(image\/[\w.+-]+);base64,/i.exec(src)
  const span: MediaSpan = {
    start: 0, end: src.length, kind: header ? 'base64' : 'cache',
    header: header?.[0] ?? src, mime: src.slice(5, src.indexOf(';')).toLowerCase()
  }
  const keys = await imageKeys(stringSource(src), [span])
  const key = keys.get(span)
  if (!key) return 'base64'
  const cacheKey = version + '/' + key + '/' + occurrence
  const cached = digest ? undefined : sourceFormats.get(cacheKey)
  if (cached) return cached
  const padding = src.endsWith('==') ? 2 : src.endsWith('=') ? 1 : 0
  const size = attachment?.size ?? Math.floor((src.length - span.header.length - padding) * 3 / 4)
  let portable = false
  let compact = false
  let fallback: ImageStorage | undefined
  let matches = 0
  const reader = spanReader(source, signal)
  try {
    for await (const image of imageDestinations(source, { preview: signal })) {
      signal.throwIfAborted()
      if (image.kind === 'compact') {
        compact = true
        if (digest && image.compactDigest === digest) {
          rememberFormat(compactKey, 'compact')
          return 'compact'
        }
      } else if (image.kind === 'base64') {
        portable = true
        const units = image.end - image.start - image.header.length - (image.padding ?? 0)
        if (image.mime !== span.mime || (size && Math.floor(units * 3 / 4) !== size)) continue
      } else continue
      if (fallback || (digest && key === 'am3/' + digest)) continue
      let identity = image.compactDigest && originalImageKey(image.compactDigest)
      if (!identity || identity.startsWith('am3/')) {
        if (image.kind === 'compact') {
          let mime: string
          try {
            mime = deferredMime(image)
          } catch {
            continue
          }
          if (mime !== span.mime) continue
        }
        for await (const _part of reader.until(image.start)) signal.throwIfAborted()
        try {
          identity = await imageIdentity(image, reader.until(image.end), signal)
        } catch (error) {
          signal.throwIfAborted()
          if (error instanceof InvalidCompactImage) continue
          throw error
        }
      }
      if (identity !== key) continue
      // Later pictures can affect the default for a new image, never an existing occurrence.
      if (matches === occurrence) {
        // A deferred marker names the encoded record itself, even if an earlier
        // Base64 destination happens to contain the same decoded bytes.
        if (digest) {
          fallback = image.kind
          continue
        }
        rememberFormat(cacheKey, image.kind)
        return image.kind
      }
      matches++
    }
    return fallback ?? preferred ?? (portable && !compact ? 'base64' : 'compact')
  } finally {
    await reader.close()
  }
}

export interface PreviousImages {
  source: TextSource
  spans: MediaSpan[]
  utf16?: { pathname: string; bom: boolean }
}

export async function matchSavedImages(
  previous: PreviousImages | undefined, source: TextSource, images: MediaSpan[], preserve: boolean
) {
  const deferred = new Set<string>()
  const stored = new Set(previous?.spans.map(span => span.compactDigest))
  for (const image of images) {
    const digest = image.kind === 'cache' ? diskImageInfo(image.header)?.compact : undefined
    if (digest && stored.has(digest)) deferred.add(digest)
  }
  const formats = previous && preserve ? await savedImageFormats(previous, deferred) : new Map<string, ImageStorage[]>()
  for (const occurrences of formats.values()) occurrences.reverse()
  const ranges = new Map<string, CompactRange>()
  if (previous?.utf16) {
    const { pathname, bom } = previous.utf16
    const offset = bom ? 2 : 0
    for (const span of previous.spans) {
      const digest = span.compactDigest
      if (!digest) continue
      const range = { pathname, start: offset + 2 * span.start, end: offset + 2 * span.end, digest }
      const key = originalImageKey(digest)
      if (key) ranges.set(key, range)
      if (deferred.has(digest)) ranges.set('am3/' + digest, range)
    }
  }
  const current = await imageKeys(source, images, deferred)
  // Embedding a link can insert a duplicate before an existing picture. Reserve
  // saved occurrences for the original pictures before matching a newly staged one.
  const remaining = new Map<string, number>()
  for (const key of current.values()) remaining.set(key, (remaining.get(key) ?? 0) + 1)
  const matched = new Map<MediaSpan, ImageStorage>()
  for (const image of images) {
    const key = current.get(image)
    if (!key) continue
    image.imageKey = key
    image.reuse = ranges.get(key)
    const occurrences = formats.get(key)
    if (!occurrences?.length) continue
    const count = remaining.get(key) ?? 0
    remaining.set(key, count - 1)
    if (count > occurrences.length && imageStorageOverride(image.header)) continue
    const format = occurrences.pop()
    if (format) matched.set(image, format)
  }
  return matched
}

function transform(span: MediaSpan, input: AsyncIterable<string>, mode: 'editor'): AsyncGenerator<string>
function transform(span: MediaSpan, input: AsyncIterable<string>, mode: ImageStorage): AsyncGenerator<string | Buffer>
async function* transform(span: MediaSpan, input: AsyncIterable<string>, mode: ImageStorage | 'editor') {
  if (span.kind === 'inlineVideo') {
    // The renderer owns the in-memory object URL and expands it on copy and save.
    yield* input
    return
  }
  if (span.kind === 'video') {
    const size = Number(/;am-size=(\d+)/i.exec(span.header)?.[1])
    yield await cacheVideo(base64Bytes(span.header, input), span.mime, size)
    return
  }
  if (mode === 'compact' && !span.keepBase64 && span.imageKey) {
    const cached = span.reuse ? undefined : cachedCompactImage(span.imageKey)
    const staged = span.kind === 'cache' && diskImageInfo(span.header)?.compact
    if (cached || span.reuse || staged) {
      let reference = ''
      for await (const part of input) {
        if (span.kind === 'cache') reference += part
      }
      if (span.kind === 'cache' && reference !== span.header) throw new Error('Image reference changed')
      if (span.unquoted) yield '"'
      if (cached) yield cached
      else if (span.reuse) yield* readCompactRange(span.reuse)
      else yield* readCompactSource(reference)
      if (span.unquoted) yield '"'
      return
    }
  }
  const source = imageBytes(span, input)
  // The MIME tag of a compact image is part of its first record.
  const first = await source.next()
  if (first.done) throw new Error('Missing image bytes')
  async function* bytes() {
    if (!first.done) yield first.value
    yield* source
  }
  try {
    if (mode === 'editor') {
      const marker = await storeDiskImage(bytes(), span.mime)
      const digest = diskImageReferences().exec(marker)?.[3]
      if (digest) span.imageKey = span.mime + '/' + digest
      yield marker
    } else {
      if (span.unquoted) yield '"'
      if (mode === 'base64' || span.keepBase64) yield* asBase64(span.mime, bytes())
      else yield* encodeForSave(bytes(), span.mime, span.imageKey)
      if (span.unquoted) yield '"'
    }
  } finally {
    await source.return(undefined)
  }
}

export function forEditor(spans: MediaSpan[], fileSizeBytes: number) {
  const total = spans.reduce((sum, span) => {
    if (span.kind !== 'base64') return sum
    const units = span.end - span.start - span.header.length - (span.padding ?? 0)
    return sum + Math.floor(units * 3 / 4)
  }, 0)
  return spans.filter(span => span.kind === 'compact' ||
    (span.kind === 'video' && fileSizeBytes >= diskVideoThreshold) ||
    (span.kind === 'inlineVideo' && fileSizeBytes < diskVideoThreshold) ||
    (span.kind === 'base64' && total >= diskImageThreshold))
}

// A lone cover is normally visible immediately. For a single small icon the
// backing file and protocol round trip cost more than decoding the record.
export function shouldDeferCompact(spans: MediaSpan[]) {
  const compact = spans.filter(span => span.kind === 'compact')
  if (compact.length !== 1) return compact.length > 1
  const [image] = compact
  return image.start >= 1024 && (image.framed || image.end - image.start >= 4096)
}

function deferredMime(span: MediaSpan) {
  if (!span.compactDigest || !span.compactPrefix) throw new Error('Missing compact image data')
  return compactImageMime(span.compactPrefix)
}

async function* projectImage(span: MediaSpan, data: AsyncIterable<string>, deferCompact: boolean) {
  if (deferCompact && span.kind === 'compact' && span.compactDigest) {
    yield await stageCompactImage(data, deferredMime(span), span.compactDigest)
  } else {
    yield* transform(span, data, 'editor')
  }
}

// The baseline and conflict checks describe the actual Markdown. Only page reads
// see the shorter stream, with a stable marker for each staged destination.
export async function indexPagedMedia(file: LargeFileSource, source: TextSource, spans: MediaSpan[]): Promise<PagedMedia> {
  const ranges: PagedMedia['ranges'] = []
  const reader = spanReader(source)
  const wide = file.encoding === 'utf16le' || file.encoding === 'utf16be'
  let disk = file.bom ? (wide ? 2 : 3) : 0
  let shift = 0
  async function* measured(end: number) {
    for await (const part of reader.until(end)) {
      disk += wide ? part.length * 2 : file.encoding === 'utf8' ? Buffer.byteLength(part) : encodePage(part, file).length
      yield part
    }
  }
  try {
    for (const span of spans) {
      if (span.kind === 'inlineVideo') continue
      for await (const _part of measured(span.start)) {
        // The next byte offset depends on the encoding of the intervening text.
      }
      const start = disk - shift
      let text = ''
      for await (const part of projectImage(span, measured(span.end), true)) text += part
      if (span.kind === 'compact' || span.kind === 'base64') text = withImageStorage(text, span.kind)
      const marker = encodePage(text, file)
      const end = start + marker.length
      ranges.push({ start, end, diskEnd: disk, marker })
      shift = disk - end
    }
  } finally {
    await reader.close()
  }
  return { size: file.baseline.sizeBytes - shift, ranges }
}

export const maxProjectedUnits = 16 * 1024 ** 2

export async function projectStreamedImages(source: TextSource, editor: MediaSpan[], deferCompact = false) {
  const parts: string[] = []
  let units = 0
  for await (const part of rewriteSpans(source, editor, (span, data) => projectImage(span, data, deferCompact))) {
    units += part.length
    if (units > maxProjectedUnits) throw new RangeError('Document requires paged editing')
    parts.push(part)
  }
  return parts.join('')
}

export async function streamedImageColumns(pathname: string, signal: AbortSignal): Promise<Map<number, number> | undefined> {
  const file = await diskImageSource(pathname)
  if (!file) return
  const columns = new Map<number, number>()
  const invalid = new Set<number>()
  let reader: FramedImageMeasurement | undefined
  const record = (span: MediaSpan, size: number, mime: string) => {
    const header = 'data:' + mime + ';am-size=' + size + ';base64,~ami-'
    columns.set(span.start, header.length + 65 - (span.end - span.start))
  }
  const observe = (span: MediaSpan, part: string, final: boolean) => {
    if (!span.framed || invalid.has(span.start)) return
    try {
      reader ??= new FramedImageMeasurement()
      reader.push(part)
      if (final) {
        const { size, mime } = reader.finish()
        reader = undefined
        record(span, size, mime)
      }
    } catch {
      // Only an actual Markdown destination affects loading. An example can contain arbitrary text.
      invalid.add(span.start)
      reader = undefined
    }
  }
  const source = file.source
  async function* pages() {
    for await (const part of source()) {
      signal.throwIfAborted()
      yield part
    }
  }
  const spans = await scanImageSpans(pages, false, observe)
  signal.throwIfAborted()
  const deferred = shouldDeferCompact(spans)
  if (!deferred && file.baseline.sizeBytes < diskImageThreshold && !spans.some(span => span.framed)) return
  const staged = forEditor(spans, file.baseline.sizeBytes)
  const included = new Set(staged.map(span => span.start))
  for (const start of columns.keys()) {
    if (!included.has(start)) columns.delete(start)
  }
  for (const span of staged) {
    if (deferred && span.kind === 'compact' && span.compactDigest) {
      const marker = compactReference(deferredMime(span), span.compactDigest)
      columns.set(span.start, marker.length - (span.end - span.start))
      continue
    }
    if (invalid.has(span.start)) throw new Error('Invalid compact image data')
    if (span.kind === 'base64') {
      const units = span.end - span.start - span.header.length - (span.padding ?? 0)
      record(span, Math.floor(units * 3 / 4), span.mime)
    }
    if (span.kind === 'inlineVideo') {
      columns.set(span.start, span.header.length + inlineVideoReferenceLength - (span.end - span.start))
    }
    if (span.kind === 'video') {
      // The data URL header is retained, but the payload becomes a digest delimited by ~amv- and ~.
      columns.set(span.start, span.header.length + 70 - (span.end - span.start))
    }
  }
  const legacy = staged.filter(span => !deferred && span.kind === 'compact' && !span.framed)
  if (legacy.length) {
    async function* measure(span: MediaSpan, input: AsyncIterable<string>) {
      let size = 0
      for await (const bytes of imageBytes(span, input)) size += bytes.length
      record(span, size, span.mime)
      yield ''
    }
    for await (const _part of rewriteSpans(pages, legacy, measure)) signal.throwIfAborted()
  }
  return columns
}

export function targetImages(spans: MediaSpan[], mode: ImageStorage) {
  return spans.filter(span => span.kind === 'cache' || (mode === 'compact' ? span.kind === 'base64' : span.kind === 'compact'))
}

async function* encodedChunks(text: AsyncIterable<string | Buffer>, encoding: string, bom: boolean) {
  if (bom) yield Buffer.from([0xff, 0xfe])
  const encoder = iconv.getEncoder(encoding)
  for await (const part of text) {
    const bytes = typeof part === 'string' ? encoder.write(part) : part
    if (bytes.length) yield bytes
  }
  const end = encoder.end()
  if (end?.length) yield end
}

export function imageChunks(source: TextSource, spans: MediaSpan[], mode: ImageStorage, videos = false) {
  const encoding = mode === 'compact' ? 'utf16le' : 'utf8'
  const text = rewriteSpans(source, targetImages(spans, mode), (span, data) => transform(span, data, mode))
  const bytes = encodedChunks(text, encoding, mode === 'compact')
  return videos ? expandBufferedVideos(bytes, encoding, () => {}) : bytes
}

export type ImageBaseline = Extract<DiskBaseline, { rawSha256: string }>
export type ImageSaved = (baseline: ImageBaseline, paged?: LargeFileSource['baseline']) => void

function imageVersion(info: BigIntStats) {
  // A coarse timestamp can hide two edits of equal size within a single clock tick.
  if (!info.ino || !info.ctimeNs || !info.mtimeNs || info.ctimeNs % 1_000_000n === 0n) return
  return [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].join('/')
}

export async function imageFileVersion(pathname: string) {
  const info = await stat(pathname, { bigint: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (info) return imageVersion(info)
}

const recentWrites = new Map<string, ReturnType<typeof savedFileBaseline>>()

export async function matchesImageWrite(pathname: string, sha256: string) {
  const baseline = recentWrites.get(sha256)
  if (!baseline) return false
  const version = await imageFileVersion(pathname)
  if (!version) {
    const current = await streamHash(pathname)
    return current === sha256
  }
  // NTFS may advance ctime again after rename. Verify the bytes before rebuilding the projection.
  return matchesLargeFileBaseline(pathname, baseline)
}

export async function writeImageStream(
  path: string, source: TextSource, spans: MediaSpan[], mode: ImageStorage, verifyTarget?: (temporary: string) => Promise<void>, videos = false,
  onSaved?: ImageSaved
) {
  const digest = createHash('sha256')
  let staged: BigIntStats | undefined
  await writePreservingHardlinks(path, target => writeFileChunks(target, imageChunks(source, spans, mode, videos),
    verifyTarget, undefined, onSaved ? { digest, staged: info => { staged = info } } : undefined))
  if (onSaved && staged) {
    const info = await stat(path, { bigint: true })
    const rawSha256 = digest.digest('hex')
    let paged: LargeFileSource['baseline'] | undefined
    // Rename changes ctime. Only remember the new stamp if the staged inode arrived intact.
    if (info.ino && staged.dev === info.dev && staged.ino === info.ino &&
      staged.size === info.size && staged.mtimeNs === info.mtimeNs) {
      paged = savedFileBaseline(info, rawSha256)
      recentWrites.set(rawSha256, paged)
      const oldest = recentWrites.keys().next().value
      if (recentWrites.size > 128 && oldest) recentWrites.delete(oldest)
    }
    onSaved({ exists: true, rawSha256, sizeBytes: Number(staged.size), mtimeMs: Number(info.mtimeNs) / 1e6 }, paged)
  }
  return { encoding: mode === 'compact' ? 'utf16le' : 'utf8', isBom: mode === 'compact' }
}

export async function* portableHtmlImages(html: string) {
  const spans: MediaSpan[] = []
  for (const match of html.matchAll(diskImageReferences())) {
    spans.push({ start: match.index, end: match.index + match[0].length, header: match[0], mime: match[1], kind: 'cache' })
  }
  yield* imageChunks(stringSource(html), spans, 'base64', diskVideoReferences().test(html))
}
