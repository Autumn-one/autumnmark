import { createHash, randomUUID } from 'node:crypto'
import type { BigIntStats } from 'node:fs'
import { open, realpath, rm, stat, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import iconv from 'iconv-lite'
import type { DiskBaseline, LineEnding } from '@shared/types/files'
import {
  LARGE_FILE_CHANGED, LARGE_FILE_CLIPBOARD_MAX_UNITS,
  LARGE_FILE_PAGE_BYTES, LARGE_FILE_SCAN_PAGES,
  LARGE_FILE_RECOVERY_CHARS,
  LARGE_FILE_SEARCH_CHARS,
  bufferedDraftLengthLimit,
  isBufferedSnapshotId,
  type BufferedEditCommand,
  type BufferedEditResult,
  type BufferedFootnote,
  type BufferedMarkdownContext, type BufferedReferenceLookup,
  type BufferedSaveProjection,
  type BufferedTextPosition,
  type BufferedTextRange,
  type LargeFileDraft,
  type LargeFileMatch,
  type LargeFilePage
} from '@shared/largeFile'
import { applyMarkdownEdits, changedPageEdits, type MarkdownEdit } from '@shared/markdownEdits'
import { findBufferedText } from '@shared/bufferedSearch'
import {
  prepareBufferedEdit, readBufferedTextRange, selectionOffset, sourceEditsByPage, streamBufferedTextRange, validateRange
} from '@shared/bufferedEdit'
import { DocumentFileError, writeFileChunks } from './index'
import { codeLanguageForPath } from '@shared/sourceView'
import { t } from '../i18n'
import { writePreservingHardlinks } from './hardlinkWrite'
import type { BytePatch, CompactTextSave } from './compactTextSave'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { guessEncoding } from './encoding'
import { inlineVideoThreshold } from '@shared/diskVideo'
import { diskImageThreshold } from '@shared/diskImage'
import { mediaPrefixes } from './imageStorage'
import { expandBufferedVideos } from './diskVideo'
import { prepareSearchProjection, type SearchProjectionResult } from '@shared/searchProjection'

type LargeFileBaseline = Extract<DiskBaseline, { fileVersion: string }>
type UnicodeEncoding = 'utf8' | 'utf16le' | 'utf16be'
type MultibyteLegacyEncoding = 'gbk' | 'gb18030' | 'big5' | 'shiftjis' | 'euckr'
type SingleByteLegacyEncoding = 'cp1252' | 'cp1251' | 'cp1250' | 'koi8r' | 'iso88591' | 'iso88592'
type LegacyEncoding = SingleByteLegacyEncoding | MultibyteLegacyEncoding
type BufferedEncoding = UnicodeEncoding | LegacyEncoding
export type LargeFileSource = {
  pathname: string; baseline: LargeFileBaseline; bom: boolean; encoding?: BufferedEncoding; media?: PagedMedia
}

/** Ranges use editor byte offsets. diskEnd resumes the physical file just after the embedded payload. */
export interface PagedMedia {
  size: number
  /** Every original destination can be copied verbatim, including its quoting. */
  compactOnly?: boolean
  ranges: Array<{ start: number; end: number; diskEnd: number; marker: Buffer }>
}

function sourceSize(source: LargeFileSource) {
  return source.media?.size ?? source.baseline.sizeBytes
}

const lookahead = 2048
const ioChunkBytes = 1024 ** 2
const boms: Record<UnicodeEncoding, Buffer> = {
  utf8: Buffer.from([0xef, 0xbb, 0xbf]),
  utf16le: Buffer.from([0xff, 0xfe]),
  utf16be: Buffer.from([0xfe, 0xff])
}
const decoderNames = { utf8: 'utf-8', utf16le: 'utf-16le', utf16be: 'utf-16be' }
const multibyteLegacy: ReadonlySet<string> = new Set<MultibyteLegacyEncoding>(['gbk', 'gb18030', 'big5', 'shiftjis', 'euckr'])
const singleByteLegacy: ReadonlySet<string> = new Set<SingleByteLegacyEncoding>(['cp1252', 'cp1251', 'cp1250', 'koi8r', 'iso88591', 'iso88592'])
const isMultibyteLegacy = (encoding: string | undefined): encoding is MultibyteLegacyEncoding =>
  encoding !== undefined && multibyteLegacy.has(encoding)
const isLegacyEncoding = (encoding: string | undefined): encoding is LegacyEncoding =>
  encoding !== undefined && (singleByteLegacy.has(encoding) || isMultibyteLegacy(encoding))
const displayEncoding = (encoding: LegacyEncoding): string =>
  ({
    cp1252: 'Windows-1252', cp1251: 'Windows-1251', cp1250: 'Windows-1250',
    koi8r: 'KOI8-R', iso88591: 'ISO-8859-1', iso88592: 'ISO-8859-2',
    gbk: 'GBK', gb18030: 'GB18030', big5: 'Big5', shiftjis: 'Shift_JIS', euckr: 'EUC-KR'
  })[encoding]

function decodePage(bytes: Buffer, encoding: BufferedEncoding = 'utf8'): string {
  if (!isLegacyEncoding(encoding)) return new TextDecoder(decoderNames[encoding], { fatal: true, ignoreBOM: true }).decode(bytes)
  const text = iconv.decode(bytes, encoding)
  if (!iconv.encode(text, encoding).equals(bytes))
    throw new Error('The document contains undecodable ' + displayEncoding(encoding) + ' bytes.')
  return text
}
const sourceBOM = (source: LargeFileSource) => isLegacyEncoding(source.encoding) ? Buffer.alloc(0) : boms[source.encoding ?? 'utf8']

export function encodePage(text: string, source: LargeFileSource): Buffer {
  if (isLegacyEncoding(source.encoding)) {
    const bytes = iconv.encode(text, source.encoding)
    if (iconv.decode(bytes, source.encoding) !== text)
      throw new Error('The edits contain characters that cannot be represented in ' +
        displayEncoding(source.encoding) + '.')
    return bytes
  }
  if (source.encoding === 'utf16be') return Buffer.from(text, 'utf16le').swap16()
  return Buffer.from(text, source.encoding ?? 'utf8')
}

export function isBufferedMarkdownEncoding(encoding: string): encoding is BufferedEncoding {
  return encoding === 'utf8' || encoding === 'utf16le' || encoding === 'utf16be' || isLegacyEncoding(encoding)
}

export function bufferedOffset(source: LargeFileSource, text: string, byteOffset?: number): number {
  const bytes = encodePage(text, source)
  if (byteOffset === undefined) return bytes.length
  if (!Number.isSafeInteger(byteOffset) || byteOffset < 0 || byteOffset > bytes.length) throw new Error('Invalid byte offset.')
  return decodePage(bytes.subarray(0, byteOffset), source.encoding).length
}
const writing = new Set<string>()
const savedContentChecks = new Map<string, Promise<boolean>>()

function fileIdentity(info: BigIntStats): string {
  return [info.dev, info.ino, info.size, info.mtimeNs].join('/')
}

function version(info: BigIntStats, hasSavedContent = false): LargeFileBaseline {
  // NTFS reads can change ctime. Open files keep the identity used by older recovery records.
  const openTime = process.platform === 'win32' ? info.birthtimeNs : info.ctimeNs
  const stamp = hasSavedContent && process.platform === 'win32' ? 'saved/' + info.ctimeNs : openTime
  return {
    exists: true,
    sizeBytes: Number(info.size),
    mtimeMs: Number(info.mtimeNs) / 1_000_000,
    fileVersion: createHash('sha256').update(fileIdentity(info) + '/' + stamp).digest('hex')
  }
}

export async function largeFileBaseline(pathname: string): Promise<LargeFileBaseline> {
  return version(await stat(pathname, { bigint: true }))
}

export function savedFileBaseline(info: BigIntStats, sha256: string): LargeFileBaseline {
  const baseline = version(info, true)
  baseline.savedContent = {
    identity: createHash('sha256').update(fileIdentity(info)).digest('hex'),
    sha256
  }
  return baseline
}

export async function scannedFileBaseline(
  baseline: LargeFileBaseline, file: FileHandle, before: BigIntStats, sha256: string
): Promise<LargeFileBaseline> {
  if (version(before).fileVersion !== baseline.fileVersion) throw new Error(LARGE_FILE_CHANGED)
  // Metadata can change during a scan. Anchor the digest to the starting stamp
  // so a different ending stamp requires an independent check of the bytes.
  const saved = savedFileBaseline(before, sha256)
  const matches = await matchesOpenFile(file, saved)
  if (!matches) throw new Error(LARGE_FILE_CHANGED)
  if (saved.fileVersion === baseline.fileVersion) return saved
  // Recovery drafts keep their original version while reads check the Windows disk stamp.
  return { ...saved, fileVersion: baseline.fileVersion, diskVersion: saved.fileVersion }
}

export async function bufferedFileIdentity(pathname: string, hasSavedContent = false): Promise<{ moveKey: string; diskVersion: string }> {
  const info = await stat(pathname, { bigint: true })
  return { moveKey: fileIdentity(info), diskVersion: version(info, hasSavedContent).fileVersion }
}

async function read(file: FileHandle, position: number, length: number, buffer: Buffer = Buffer.allocUnsafe(length)): Promise<Buffer> {
  let offset = 0
  while (offset < length) {
    const { bytesRead } = await file.read(buffer, offset, length - offset, position + offset)
    if (bytesRead === 0) throw new Error('The file changed on disk while it was being read.')
    offset += bytesRead
  }
  return buffer
}

// A staged save has a random .tmp name. Its content still belongs to the destination editor.
export async function probeLargeMarkdown(pathname: string, force = false, autoGuessEncoding = true, documentPath = pathname) {
  const info = await stat(pathname, { bigint: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT' && !force) return null
    throw error
  })
  if (!info?.isFile()) return null
  if (info.size > Number.MAX_SAFE_INTEGER) throw new Error('The file is too large to address.')
  const file = await open(pathname, 'r')
  try {
    const opened = await file.stat({ bigint: true })
    let baseline = version(opened)
    const size = baseline.sizeBytes
    if (opened.size > Number.MAX_SAFE_INTEGER) throw new Error('The file is too large to address.')
    // Keep the probe bounded even when restoring a session with multi-gigabyte files.
    const bytes = await read(file, 0, size <= ioChunkBytes ? size : 16 * 1024)
    const sample = bytes.subarray(0, 16 * 1024)
    const complete = bytes.length === size
    if (complete) {
      baseline = await scannedFileBaseline(baseline, file, opened, createHash('sha256').update(bytes).digest('hex'))
    }
    const heuristic = (autoGuessEncoding || force) && sample.includes(0) ? detectUtf16WithoutBom(sample) : undefined
    const unicode: UnicodeEncoding = sample.subarray(0, 2).equals(boms.utf16le) ? 'utf16le' :
      sample.subarray(0, 2).equals(boms.utf16be) ? 'utf16be' : heuristic ?? 'utf8'
    const language = codeLanguageForPath(documentPath)
    const plain = language === 'plaintext'
    if (plain && unicode === 'utf8' && sample.includes(0)) {
      throw new DocumentFileError(t('integration.binary'))
    }
    let encoding: BufferedEncoding = unicode
    let text: string
    try {
      if (unicode === 'utf8' && sample.includes(0)) throw new Error('Invalid UTF-8')
      text = new TextDecoder(decoderNames[unicode], { fatal: true }).decode(sample, { stream: sample.length < baseline.sizeBytes })
    } catch {
      const guess = unicode === 'utf8' && (autoGuessEncoding || force) && !sample.includes(0)
        ? guessEncoding(sample, true).encoding : undefined
      const legacy = probeLegacySample(sample, legacyCandidates(guess), sample.length < baseline.sizeBytes)
      if (!legacy) {
        if (plain) throw new DocumentFileError(t('integration.binary'))
        if (!force) return null
        throw new Error('The document encoding changed on disk.')
      }
      encoding = legacy.encoding
      text = legacy.text
    }
    if (plain && Array.from(text).some(char => char.charCodeAt(0) < 8 || char.charCodeAt(0) === 127)) {
      throw new DocumentFileError(t('integration.binary'))
    }
    if (encoding === 'utf8' && (autoGuessEncoding || force) && !sample.some(byte => byte >= 0x80) &&
      sample.length < baseline.sizeBytes) {
      const detected = await probeAfterAsciiPrefix(file, size, sample.length, complete ? bytes : undefined)
      if (detected) encoding = detected
    }
    const newline = text.indexOf('\n')
    const lineEnding: LineEnding | undefined = newline < 0 ? undefined : text[newline - 1] === '\r' ? 'crlf' : 'lf'
    const bom = !isLegacyEncoding(encoding) && sample.subarray(0, boms[encoding].length).equals(boms[encoding])
    const hasMediaPrefix = complete && language === null && size < diskImageThreshold
      ? mediaPrefixes(encoding, size >= inlineVideoThreshold).some(token => bytes.includes(token))
      : undefined
    return { baseline, bom, encoding, lineEnding, sourceOnly: language !== null, hasMediaPrefix }
  } finally {
    await file.close()
  }
}

function detectUtf16WithoutBom(sample: Buffer): 'utf16le' | 'utf16be' | undefined {
  const units = Math.floor(sample.length / 2)
  if (units < 8) return
  let evenZero = 0
  let oddZero = 0
  let littleAscii = 0
  let bigAscii = 0
  let littleNewlines = 0
  let bigNewlines = 0
  let littleHan = 0
  let bigHan = 0
  for (let index = 0; index < units * 2; index += 2) {
    const even = sample[index]
    const odd = sample[index + 1]
    if (!even) evenZero++
    if (!odd) oddZero++
    if (!odd && (even === 10 || even === 13 || even === 9 || even >= 32 && even < 127)) littleAscii++
    if (!even && (odd === 10 || odd === 13 || odd === 9 || odd >= 32 && odd < 127)) bigAscii++
    if (even === 10 && !odd) littleNewlines++
    if (odd === 10 && !even) bigNewlines++
    const little = even + odd * 256
    const big = odd + even * 256
    if (little >= 0x3400 && little <= 0x9fff) littleHan++
    if (big >= 0x3400 && big <= 0x9fff) bigHan++
  }
  if (littleAscii > units / 3 && evenZero < units / 20) return 'utf16le'
  if (bigAscii > units / 3 && oddZero < units / 20) return 'utf16be'
  // Han-heavy text supplies few ASCII units, but repeated LF still identifies the byte order.
  if (littleNewlines >= 2 && !bigNewlines && littleHan > units / 3) return 'utf16le'
  if (bigNewlines >= 2 && !littleNewlines && bigHan > units / 3) return 'utf16be'
}

function legacyCandidates(guess?: string): LegacyEncoding[] {
  if (guess === 'windows1252') return ['cp1252']
  if (guess === 'windows1251') return ['cp1251']
  if (guess === 'windows1250') return ['cp1250']
  if (guess === 'gb2312' || guess === 'gb18030') return ['gbk', 'gb18030']
  return isLegacyEncoding(guess) ? [guess] : []
}

function probeLegacySample(sample: Buffer, candidates: LegacyEncoding[], partial: boolean, midstream = false) {
  for (const encoding of candidates) {
    const width = isMultibyteLegacy(encoding) ? encoding === 'gb18030' ? 4 : 2 : 1
    for (let first = 0; first <= (midstream ? width - 1 : 0); first++) {
      for (let trim = 0; trim <= (partial ? width - 1 : 0) && first + trim < sample.length; trim++) {
        try {
          return { encoding, text: decodePage(sample.subarray(first, sample.length - trim), encoding) }
        } catch {
          continue
        }
      }
    }
  }
}

async function probeAfterAsciiPrefix(file: FileHandle, size: number, prefixLength: number, content?: Buffer): Promise<LegacyEncoding | undefined> {
  const bytes = Math.min(size - prefixLength, 16 * 1024)
  const starts = new Set([Math.max(prefixLength, Math.floor((size - bytes) / 2)), size - bytes])
  for (const start of starts) {
    const sample = content ? content.subarray(start, start + bytes) : await read(file, start, bytes)
    let first = 0
    while (first < 3 && (sample[first] & 0xc0) === 0x80) first++
    const partial = start + bytes < size
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(sample.subarray(first), { stream: partial })
    } catch {
      const guess = guessEncoding(sample, true).encoding
      const legacy = probeLegacySample(sample, legacyCandidates(guess), partial, true)
      if (legacy) return legacy.encoding
    }
  }
}

// Read the same virtual byte stream for page boundaries, edits, search and recovery.
// Even a marker split by the read falls entirely inside the editor's coordinate system.
async function readRange(file: FileHandle, source: LargeFileSource, position: number, length: number, buffer?: Buffer) {
  const ranges = source.media?.ranges
  if (!ranges?.length) return read(file, position, length, buffer)
  let first = 0
  let last = ranges.length
  while (first < last) {
    const mid = Math.floor((first + last) / 2)
    if (ranges[mid].end <= position) first = mid + 1
    else last = mid
  }
  const previous = ranges[first - 1]
  let shift = previous ? previous.diskEnd - previous.end : 0
  const end = position + length
  if (first === ranges.length || ranges[first].start >= end) return read(file, position + shift, length, buffer)
  const parts: Buffer[] = []
  for (let i = first; i < ranges.length && ranges[i].start < end; i++) {
    const range = ranges[i]
    if (position < range.start) parts.push(await read(file, position + shift, range.start - position))
    parts.push(range.marker.subarray(Math.max(0, position - range.start), end - range.start))
    position = range.end
    shift = range.diskEnd - range.end
  }
  if (position < end) parts.push(await read(file, position + shift, end - position))
  return Buffer.concat(parts, length)
}

function pageCount(source: LargeFileSource): number {
  const textBytes = sourceSize(source) - (source.bom ? sourceBOM(source).length : 0)
  return Math.max(1, Math.ceil((textBytes - lookahead) / LARGE_FILE_PAGE_BYTES))
}

function boundary(bytes: Buffer, index: number, encoding: BufferedEncoding | undefined): number {
  if (encoding === 'utf16le' || encoding === 'utf16be') {
    const unitAt = (offset: number) => encoding === 'utf16le' ? bytes.readUInt16LE(offset) : bytes.readUInt16BE(offset)
    if (index + 1 >= bytes.length || (index >= 2 && unitAt(index - 2) === 10)) return index
    for (let offset = index; offset + 1 < Math.min(bytes.length, index + lookahead); offset += 2) {
      if (unitAt(offset) === 10) return offset + 2
    }
    const unit = unitAt(index)
    return unit >= 0xdc00 && unit <= 0xdfff ? index + 2 : index
  }
  if (index >= bytes.length || bytes[index - 1] === 10) return index
  const nextLine = bytes.subarray(index, index + lookahead).indexOf(10)
  if (nextLine >= 0) return index + nextLine + 1
  if (!isLegacyEncoding(encoding)) {
    while ((bytes[index] & 0xc0) === 0x80) index++
  }
  return index
}

async function readPageBytes(file: FileHandle, source: LargeFileSource, index: number) {
  const head = source.bom ? sourceBOM(source).length : 0
  const size = sourceSize(source)
  const nominalStart = head + index * LARGE_FILE_PAGE_BYTES
  const nominalEnd = index === pageCount(source) - 1 ? size : nominalStart + LARGE_FILE_PAGE_BYTES
  if (isMultibyteLegacy(source.encoding)) {
    const startByte = index === 0 ? 0 : await legacyBoundaryAt(file, source, source.encoding, index, nominalStart)
    const endByte = nominalEnd === size ? size : await legacyBoundaryAt(file, source, source.encoding, index + 1, nominalEnd)
    return { startByte, endByte, bytes: await readRange(file, source, startByte, endByte - startByte) }
  }
  const width = source.encoding === 'utf16le' || source.encoding === 'utf16be' ? 2 : 1
  const position = Math.max(head, nominalStart - width)
  const bytes = await readRange(file, source, position, Math.min(size, nominalEnd + lookahead) - position)
  const start = index === 0 ? 0 : boundary(bytes, nominalStart - position, source.encoding)
  const end = nominalEnd >= size ? bytes.length : boundary(bytes, nominalEnd - position, source.encoding)
  return { startByte: position + start, endByte: position + end, bytes: bytes.subarray(start, end) }
}

const legacyBoundaries = new Map<string, Map<number, number>>()

function legacyWidth(bytes: Buffer, offset: number, encoding: MultibyteLegacyEncoding): number {
  const first = bytes[offset]
  if (encoding === 'shiftjis') return first >= 0x81 && first <= 0x9f || first >= 0xe0 && first <= 0xfc ? 2 : 1
  if (first < 0x81 || first > 0xfe) return 1
  const second = bytes[offset + 1]
  return encoding === 'gb18030' && second >= 0x30 && second <= 0x39 ? 4 : 2
}

async function legacyBoundaryAt(
  file: FileHandle, source: LargeFileSource, encoding: MultibyteLegacyEncoding, index: number, nominal: number
): Promise<number> {
  const key = encoding + (source.media ? ':media:' : ':') + (source.baseline.diskVersion ?? source.baseline.fileVersion)
  const boundaries = legacyBoundaries.get(key) ?? new Map([[0, 0]])
  legacyBoundaries.delete(key)
  legacyBoundaries.set(key, boundaries)
  if (legacyBoundaries.size > 8) {
    const oldest = legacyBoundaries.keys().next().value
    if (oldest !== undefined) legacyBoundaries.delete(oldest)
  }
  const cached = boundaries.get(index)
  if (cached !== undefined) return cached
  const around = await readRange(file, source, nominal - 1, Math.min(lookahead + 1, sourceSize(source) - nominal + 1))
  const line = around.indexOf(10)
  let offset = nominal + line
  if (line < 0) {
    // A trail byte can also look like a lead. Start from a confirmed character boundary.
    let earlier = index - 1
    while (!boundaries.has(earlier)) earlier--
    offset = boundaries.get(earlier) ?? 0
    while (offset < nominal) {
      const length = Math.min(ioChunkBytes, nominal - offset)
      const data = await readRange(file, source, offset, Math.min(length + 3, sourceSize(source) - offset))
      let local = 0
      while (local < length) local += legacyWidth(data, local, encoding)
      offset += local
    }
  }
  boundaries.set(index, offset)
  return offset
}

async function checkSavedContent(file: FileHandle, before: LargeFileBaseline, sha256: string): Promise<boolean> {
  const digest = createHash('sha256')
  const chunk = Buffer.allocUnsafe(Math.min(ioChunkBytes, before.sizeBytes))
  for (let offset = 0; offset < before.sizeBytes;) {
    const length = Math.min(chunk.length, before.sizeBytes - offset)
    const { bytesRead } = await file.read(chunk, 0, length, offset)
    if (bytesRead === 0) return false
    digest.update(chunk.subarray(0, bytesRead))
    offset += bytesRead
  }
  const after = version(await file.stat({ bigint: true }), true)
  return after.fileVersion === before.fileVersion && digest.digest('hex') === sha256
}

async function matchesOpenFile(file: FileHandle, baseline: LargeFileBaseline): Promise<boolean> {
  const info = await file.stat({ bigint: true })
  const current = version(info, !!baseline.savedContent)
  const { fileVersion } = current
  if (fileVersion === (baseline.diskVersion ?? baseline.fileVersion)) return true

  // Writes by a sync client can change timestamps even when the saved bytes match.
  const saved = baseline.savedContent
  if (!saved || current.sizeBytes !== baseline.sizeBytes) return false
  const key = fileVersion + ':' + saved.sha256
  const pending = savedContentChecks.get(key)
  if (pending) return pending
  const check: Promise<boolean> = checkSavedContent(file, current, saved.sha256).catch(error => {
    if (savedContentChecks.get(key) === check) savedContentChecks.delete(key)
    throw error
  })
  savedContentChecks.set(key, check)
  const oldest = savedContentChecks.keys().next().value
  if (savedContentChecks.size > 32 && oldest !== undefined) savedContentChecks.delete(oldest)
  return check
}

export async function matchesLargeFileBaseline(pathname: string, baseline: LargeFileBaseline): Promise<boolean> {
  const file = await open(pathname, 'r')
  try {
    return await matchesOpenFile(file, baseline)
  } finally {
    await file.close()
  }
}

async function verify(file: FileHandle, source: LargeFileSource): Promise<void> {
  const matches = await matchesOpenFile(file, source.baseline)
  if (!matches)
    throw new Error(LARGE_FILE_CHANGED)
}

async function openSource(source: LargeFileSource): Promise<FileHandle> {
  const file = await open(source.pathname, 'r')
  try {
    await verify(file, source)
    return file
  } catch (error) {
    await file.close()
    throw error
  }
}

export async function readLargeFilePage(source: LargeFileSource, index: number): Promise<LargeFilePage> {
  const [page] = await readLargeFileWindow(source, index, 0)
  return page
}

export async function readLargeFileWindow(source: LargeFileSource, index: number, radius = 1): Promise<LargeFilePage[]> {
  if (!Number.isSafeInteger(index) || index < 0) throw new Error('Invalid page number.')
  const count = pageCount(source)
  index = Math.min(index, count - 1)
  const first = Math.max(0, index - radius)
  return readLargeFilePages(source, first, index + radius - first + 1)
}

async function readPageBatch(file: FileHandle, source: LargeFileSource, first: number, last: number) {
  const pages: Awaited<ReturnType<typeof readPageBytes>>[] = []
  if (first === last || isMultibyteLegacy(source.encoding)) {
    for (let page = first; page <= last; page++) pages.push(await readPageBytes(file, source, page))
    return pages
  }
  const count = pageCount(source)
  const { encoding } = source
  const sizeBytes = sourceSize(source)
  const head = source.bom ? sourceBOM(source).length : 0
  const width = encoding === 'utf16le' || encoding === 'utf16be' ? 2 : 1
  const nominalStart = head + first * LARGE_FILE_PAGE_BYTES
  const position = Math.max(head, nominalStart - width)
  const endByte = last === count - 1 ? sizeBytes : Math.min(sizeBytes, head + (last + 1) * LARGE_FILE_PAGE_BYTES + lookahead)
  const bytes = await readRange(file, source, position, endByte - position)
  let start = first === 0 ? 0 : boundary(bytes, nominalStart - position, encoding)
  for (let page = first; page <= last; page++) {
    const end = page === count - 1 ? bytes.length : boundary(bytes, head + (page + 1) * LARGE_FILE_PAGE_BYTES - position, encoding)
    pages.push({ startByte: position + start, endByte: position + end, bytes: bytes.subarray(start, end) })
    start = end
  }
  return pages
}

export async function readLargeFilePages(source: LargeFileSource, first: number, length: number): Promise<LargeFilePage[]> {
  const count = pageCount(source)
  if (!Number.isSafeInteger(first) || first < 0 || first >= count || !Number.isSafeInteger(length) || length < 1 || length > LARGE_FILE_SCAN_PAGES)
    throw new Error('Invalid page range.')
  const last = Math.min(count - 1, first + length - 1)
  const file = await openSource(source)
  try {
    const batch = await readPageBatch(file, source, first, last)
    const pages = batch.map(({ bytes, startByte, endByte }, i) => ({
      index: first + i, count, sizeBytes: source.baseline.sizeBytes, startByte, endByte,
      text: decodePage(bytes, source.encoding), version: source.baseline.fileVersion
    }))
    await verify(file, source)
    return pages
  } finally {
    await file.close()
  }
}

function readBufferedDraft(serialized: string): LargeFileDraft {
  const editLimitError = 'The pending large-file edits exceed the recovery limit.'
  if (typeof serialized !== 'string' || serialized.length > bufferedDraftLengthLimit(true))
    throw new Error(editLimitError)
  const draft = JSON.parse(serialized) as LargeFileDraft | null
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) throw new Error('Invalid buffered draft')
  if (draft.snapshot !== undefined && !isBufferedSnapshotId(draft.snapshot)) throw new Error('Invalid buffered snapshot')
  if (serialized.length > bufferedDraftLengthLimit(draft.snapshot !== undefined)) throw new Error(editLimitError)
  return draft
}

export function parseDraft(source: LargeFileSource, serialized: string): LargeFileDraft['pages'] {
  if (!serialized) return []
  const draft = readBufferedDraft(serialized)
  if (draft.version !== source.baseline.fileVersion || !Array.isArray(draft.pages))
    throw new Error('These edits belong to a different version of the file.')
  const pages = new Set<number>()
  for (const entry of draft.pages) {
    if (!Array.isArray(entry)) throw new Error('Invalid page edit.')
    const [index, edit] = entry
    if (!Number.isSafeInteger(index) || index < 0 || index >= pageCount(source) || pages.has(index) ||
      !edit || !Number.isSafeInteger(edit.start) || !Number.isSafeInteger(edit.end) ||
      edit.start < 0 || edit.end < edit.start || typeof edit.text !== 'string' ||
      edit.text.length > LARGE_FILE_RECOVERY_CHARS || !edit.text.isWellFormed())
      throw new Error('Invalid page edit.')
    pages.add(index)
  }
  return draft.pages
}

function applyPageEdit(source: LargeFileSource, bytes: Buffer, edit?: MarkdownEdit): string {
  const original = decodePage(bytes, source.encoding)
  if (!edit) return original
  const updated = applyMarkdownEdits(original, [edit])
  if (!updated.isWellFormed()) throw new Error('Invalid page edit.')
  return updated
}

const searchSnapshots = new Map<BufferedMarkdownSyntax, { edits: string; value: SearchProjectionResult; bytes: number }>()
let searchSnapshotBytes = 0

export class BufferedMarkdownSyntax {
  private _draft = new Map<number, MarkdownEdit>()
  private _edits = ''
  private readonly _lifetime = new AbortController()
  private _scan: Promise<void> = Promise.resolve()

  constructor(private readonly _source: LargeFileSource, private readonly _index = new MarkdownContextIndex()) {}

  /** The old scanner must relinquish the index before a request can read the new file. */
  afterSave(source: LargeFileSource, firstChangedPage: number): BufferedMarkdownSyntax {
    this.dispose()
    let first = firstChangedPage
    for (const page of this._draft.keys()) first = Math.min(first, page)
    this._index.invalidateFrom(first)
    return new BufferedMarkdownSyntax(source, this._index)
  }

  matches(source: LargeFileSource): boolean {
    return this._source.pathname === source.pathname && this._source.baseline.fileVersion === source.baseline.fileVersion &&
      this._source.baseline.diskVersion === source.baseline.diskVersion &&
      this._source.encoding === source.encoding
  }

  dispose(): void {
    this._lifetime.abort()
    this._discardSearch()
  }

  private _discardSearch(): void {
    const previous = searchSnapshots.get(this)
    if (previous) searchSnapshotBytes -= previous.bytes
    searchSnapshots.delete(this)
  }

  async searchProjection(edits: string, requestSignal?: AbortSignal): Promise<SearchProjectionResult> {
    const signal = requestSignal ? AbortSignal.any([requestSignal, this._lifetime.signal]) : this._lifetime.signal
    signal.throwIfAborted()
    const file = await openSource(this._source)
    try {
      signal.throwIfAborted()
      const cached = searchSnapshots.get(this)
      if (cached?.edits === edits) {
        searchSnapshots.delete(this)
        searchSnapshots.set(this, cached)
        return cached.value
      }
    } finally {
      await file.close()
    }
    this._discardSearch()
    const source = this._source
    const draft = new Map(parseDraft(source, edits))
    const build = async() => {
      const file = await openSource(source)
      try {
        async function* pages() {
          for (let index = 0; index < pageCount(source); index++) {
            signal.throwIfAborted()
            const { bytes } = await readPageBytes(file, source, index)
            yield applyPageEdit(source, bytes, draft.get(index))
          }
        }
        const value = await prepareSearchProjection(pages(), signal)
        await verify(file, source)
        signal.throwIfAborted()
        return value
      } finally {
        await file.close()
      }
    }
    const value = await build()
    signal.throwIfAborted()
    const bytes = value.kind === 'snapshot' ?
      value.snapshot.text.length * 2 + value.snapshot.spans.length * 64 + value.snapshot.pageStarts.length * 8 : 64
    this._discardSearch()
    while (searchSnapshotBytes + bytes > 96 * 1024 ** 2 && searchSnapshots.size) {
      searchSnapshots.keys().next().value?._discardSearch()
    }
    searchSnapshots.set(this, { edits, value, bytes })
    searchSnapshotBytes += bytes
    return value
  }

  async context(
    first: number, last: number, labels: readonly string[], edits = '', signal?: AbortSignal, references: BufferedReferenceLookup = 'complete'
  ): Promise<BufferedMarkdownContext> {
    const count = pageCount(this._source)
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 0 || last < first || last >= count ||
      !Array.isArray(labels) || labels.some(label => typeof label !== 'string' || label.length > 999))
      throw new Error('Invalid Markdown context request.')
    return this._request(async() => {
      this._lifetime.signal.throwIfAborted()
      signal?.throwIfAborted()
      this._rebase(edits)
      await this._scanTo(Math.min(count, last + 2), references === 'available' ? [] : labels, signal, undefined, last)
      signal?.throwIfAborted()
      return this._index.context(first, last, labels, count)
    })
  }

  footnote(identifier: string, edits: string): Promise<BufferedFootnote | null> {
    if (typeof identifier !== 'string' || !identifier || identifier.length > 999) return Promise.resolve(null)
    return this._request(async() => {
      this._lifetime.signal.throwIfAborted()
      this._rebase(edits)
      await this._scanTo(0, [], undefined, identifier)
      return this._index.footnote(identifier) ?? null
    })
  }

  private _request<T>(task: () => Promise<T>): Promise<T> {
    const operation = this._scan.then(task)
    this._scan = operation.then(() => {}, () => {})
    return operation
  }

  private _rebase(edits: string): void {
    if (edits === this._edits) return
    const next = new Map(parseDraft(this._source, edits))
    let firstChanged = Number.POSITIVE_INFINITY
    let lastChanged = -1
    for (const page of changedPageEdits(this._draft, next)) {
      firstChanged = Math.min(firstChanged, page)
      lastChanged = Math.max(lastChanged, page)
    }
    if (lastChanged >= 0) this._index.invalidateFrom(firstChanged, lastChanged)
    this._draft = next
    this._edits = edits
  }

  private async _scanTo(required: number, labels: readonly string[], request?: AbortSignal, footnote?: string, mediaLast?: number): Promise<void> {
    const count = pageCount(this._source)
    const found = () => this._index.hasDefinitions(labels) && (footnote === undefined || this._index.footnote(footnote) !== undefined) &&
      (mediaLast === undefined || !this._index.needsMediaLookahead(mediaLast))
    if (this._index.pagesIndexed >= required && (this._index.pagesIndexed === count || found())) return
    const signal = this._lifetime.signal
    const file = await openSource(this._source)
    try {
      while (this._index.pagesIndexed < count) {
        signal.throwIfAborted()
        if (request?.aborted) break
        const first = this._index.pagesIndexed
        // A nearby viewport only needs its lookahead. Distant seeks can share one physical read.
        const limit = isMultibyteLegacy(this._source.encoding) || first >= required && !labels.length && !footnote
          ? 1 : Math.floor(ioChunkBytes / LARGE_FILE_PAGE_BYTES)
        const last = Math.min(first + limit, first < required ? required : count) - 1
        const batch = await readPageBatch(file, this._source, first, last)
        for (const [i, { bytes }] of batch.entries()) {
          signal.throwIfAborted()
          const index = first + i
          if (request?.aborted || this._index.pagesIndexed !== index) break
          const text = applyPageEdit(this._source, bytes, this._draft.get(index)).replace(/\r\n?/g, '\n')
          this._index.addPage(text, index === count - 1)
          if (this._index.canReuseSuffix()) this._index.reuseSuffix()
        }
        const scanned = this._index.pagesIndexed
        if (scanned >= required && found()) break
      }
      await verify(file, this._source)
    } catch (error) {
      this.dispose()
      throw error
    } finally {
      await file.close()
    }
  }
}

export async function readBufferedExportSnapshot(source: LargeFileSource, serialized: string): Promise<string | null> {
  // The current styled export pipeline still holds the whole HTML and pagination tree in memory.
  const maxBytes = 16 * 1024 ** 2
  if (source.baseline.sizeBytes > maxBytes) return null
  const edits = new Map(parseDraft(source, serialized))
  const file = await openSource(source)
  try {
    let bytes = 0
    const parts: string[] = []
    const count = pageCount(source)
    for (let index = 0; index < count; index++) {
      const page = await readPageBytes(file, source, index)
      const text = applyPageEdit(source, page.bytes, edits.get(index))
      bytes += Buffer.byteLength(text)
      if (bytes > maxBytes) return null
      parts.push(text)
    }
    await verify(file, source)
    return parts.join('').replace(/\r\n?/g, '\n')
  } finally {
    await file.close()
  }
}

export async function* streamBufferedMarkdown(
  source: LargeFileSource, serialized: string, onScan?: (baseline: LargeFileBaseline) => void
): AsyncGenerator<string> {
  const edits = new Map(parseDraft(source, serialized))
  const file = await openSource(source)
  try {
    // Only an unprojected stream contains every original byte, including the BOM.
    const digest = onScan && !source.baseline.savedContent && !source.media && !serialized ? createHash('sha256') : undefined
    const before = digest ? await file.stat({ bigint: true }) : undefined
    if (digest && source.bom) digest.update(sourceBOM(source))
    const count = pageCount(source)
    const batchSize = ioChunkBytes / LARGE_FILE_PAGE_BYTES
    for (let first = 0; first < count; first += batchSize) {
      const batch = await readPageBatch(file, source, first, Math.min(count, first + batchSize) - 1)
      for (const [i, { bytes }] of batch.entries()) {
        digest?.update(bytes)
        yield applyPageEdit(source, bytes, edits.get(first + i))
      }
    }
    if (before && digest && onScan) {
      const baseline = await scannedFileBaseline(source.baseline, file, before, digest.digest('hex'))
      onScan(baseline)
    } else {
      await verify(file, source)
    }
  } finally {
    await file.close()
  }
}

export function bufferedDraftSnapshot(serialized: string): string | undefined {
  if (!serialized) return
  return readBufferedDraft(serialized).snapshot
}

export async function readArchivedBuffer(source: LargeFileSource, archive: string, identifier?: string): Promise<LargeFileSource> {
  if (identifier === undefined) return source
  if (!isBufferedSnapshotId(identifier))
    throw new Error('Invalid buffered snapshot')
  const pathname = path.join(archive, identifier + '.md')
  const baseline = await largeFileBaseline(pathname)
  return { ...source, media: undefined, pathname, baseline: { ...baseline, fileVersion: source.baseline.fileVersion, diskVersion: baseline.fileVersion } }
}

async function* patchedBlocks(
  file: FileHandle, source: LargeFileSource, edits: LargeFileDraft['pages'],
  record?: (index: number, startByte: number, original: Buffer, encoded: Buffer) => void
) {
  async function* pages() {
    for (const [index, edit] of edits) {
      const { startByte, endByte, bytes } = await readPageBytes(file, source, index)
      const encoded = encodePage(applyPageEdit(source, bytes, edit), source)
      record?.(index, startByte, bytes, encoded)
      yield { startByte, endByte, encoded }
    }
  }
  yield* spliceBlocks(file, source, pages())
}

// Three slots keep the next read, the current hash and the previous write independent.
async function* spliceBlocks(file: FileHandle, source: LargeFileSource, patches: AsyncIterable<BytePatch> | Iterable<BytePatch>) {
  const blockSize = Math.min(2 * ioChunkBytes, sourceSize(source))
  const buffers: Buffer[] = []
  let next = 0
  let position = 0
  function readBlock(end: number) {
    const size = Math.min(blockSize, end - position)
    if (!buffers[next]) buffers[next] = Buffer.allocUnsafe(blockSize)
    const block = buffers[next]
    next = (next + 1) % 3
    const pending = readRange(file, source, position, size, block.subarray(0, size))
    position += size
    void pending.catch(() => {})
    return pending
  }
  async function* unchanged(end: number) {
    let pending = position < end ? readBlock(end) : undefined
    try {
      while (pending) {
        const block = await pending
        pending = position < end ? readBlock(end) : undefined
        yield block
      }
    } finally {
      await pending
    }
  }
  for await (const { startByte, endByte, encoded } of patches) {
    yield* unchanged(startByte)
    if (encoded.length) yield encoded
    position = endByte
  }
  yield* unchanged(sourceSize(source))
}

/** Staged attachment headers end in ";base64," even when an edit joins two fragments. */
export async function archiveMayContainMedia(source: LargeFileSource, serialized: string): Promise<boolean> {
  const edits = parseDraft(source, serialized).sort(([a], [b]) => a - b)
  const marker = encodePage(';base64,', source)
  const prefix = marker.toString('latin1')
  const suffix = encodePage('64,', source)
  const overlap = marker.length - 1
  let tail: Buffer = Buffer.alloc(0)
  function hasMarker(bytes: Buffer) {
    let offset = bytes.indexOf(suffix)
    while (offset >= 0) {
      const start = offset + suffix.length - marker.length
      if (start >= 0) {
        const header = bytes.subarray(start, start + marker.length).toString('latin1')
        if (header.toLowerCase() === prefix) return true
      }
      offset = bytes.indexOf(suffix, offset + 1)
    }
    return false
  }
  const file = await openSource(source)
  try {
    for await (const bytes of patchedBlocks(file, source, edits)) {
      const seam = Buffer.concat([tail, bytes.subarray(0, overlap)])
      if (hasMarker(seam) || hasMarker(bytes)) return true
      tail = Buffer.from((bytes.length < overlap ? seam : bytes).subarray(-overlap))
    }
    await verify(file, source)
    return false
  } finally {
    await file.close()
  }
}

export async function archiveBufferedRangeEdit(
  source: LargeFileSource, archive: string, serialized: string, range: BufferedTextRange, replacement: string, signal: AbortSignal
): Promise<{ status: 'snapshot'; before: string; after: string; position?: BufferedTextPosition; endPosition?: BufferedTextPosition }> {
  const draft = new Map(parseDraft(source, serialized))
  const count = pageCount(source)
  let outputBytes = source.bom ? sourceBOM(source).length : 0
  let origin = outputBytes
  validateRange(range, count)
  async function* edited(): AsyncGenerator<Uint8Array> {
    const file = await openSource(source)
    try {
      if (source.bom) yield sourceBOM(source)
      for (let index = 0; index < count; index++) {
        signal.throwIfAborted()
        if (index > range.start.page && index < range.end.page) continue
        const { bytes } = await readPageBytes(file, source, index)
        if ((index < range.start.page || index > range.end.page) && !draft.has(index)) {
          yield bytes
          outputBytes += bytes.length
          continue
        }
        const text = applyPageEdit(source, bytes, draft.get(index))
        const start = index === range.start.page ? selectionOffset(text, range.start.offset) : 0
        const end = index === range.end.page ? selectionOffset(text, range.end.offset) : text.length
        if (start > end || end > text.length) throw new Error('Invalid document selection')
        if (index === range.start.page || index === range.end.page) {
          if (index === range.start.page) origin = outputBytes + encodePage(text.slice(0, start), source).length
          const output = encodePage(text.slice(0, start) + (index === range.start.page ? replacement : '') + text.slice(end), source)
          yield output
          outputBytes += output.length
        } else {
          const output = encodePage(text, source)
          yield output
          outputBytes += output.length
        }
      }
      await verify(file, source)
    } finally {
      await file.close()
    }
  }
  const result = await writeArchivedPair(source, archive, serialized, signal, edited())
  const editedSource = await readArchivedBuffer(source, archive, result.after)
  return { ...result, position: await positionAtByte(editedSource, origin),
    endPosition: await positionAtByte(editedSource, origin + encodePage(replacement, source).length) }
}

async function positionAtByte(source: LargeFileSource, byte: number): Promise<BufferedTextPosition | undefined> {
  const head = source.bom ? sourceBOM(source).length : 0
  const pages = await readLargeFileWindow(source, Math.max(0, Math.floor((byte - head) / LARGE_FILE_PAGE_BYTES)))
  const page = pages.find(page => page.startByte <= byte && (page.endByte > byte || page.index === page.count - 1 && page.endByte === byte))
  if (!page) return
  const units = bufferedOffset(source, page.text, byte - page.startByte)
  return { page: page.index, offset: page.text.slice(0, units).replace(/\r\n/g, '\n').length }
}

export async function archiveBufferedSourceEdits(
  source: LargeFileSource, archive: string, serialized: string, edits: AsyncIterable<MarkdownEdit>, signal: AbortSignal
): Promise<{ status: 'snapshot'; before: string; after: string }> {
  const draft = new Map(parseDraft(source, serialized))
  async function* edited(): AsyncGenerator<Uint8Array> {
    const file = await openSource(source)
    try {
      if (source.bom) yield sourceBOM(source)
      for await (const { page, changes } of sourceEditsByPage(pageCount(source), async index => {
        signal.throwIfAborted()
        const { bytes } = await readPageBytes(file, source, index)
        const edit = draft.get(index)
        return { text: applyPageEdit(source, bytes, edit), original: edit ? undefined : bytes }
      }, edits)) {
        const text = changes.length ? applyMarkdownEdits(page.text, changes) : page.text
        if (!text.isWellFormed()) throw new Error('A document edit splits a Unicode character')
        yield !changes.length && page.original ? page.original : encodePage(text, source)
      }
      await verify(file, source)
    } finally {
      await file.close()
    }
  }
  return writeArchivedPair(source, archive, serialized, signal, edited())
}

async function writeArchivedPair(
  source: LargeFileSource, archive: string, serialized: string, signal: AbortSignal, edited: AsyncIterable<Uint8Array>
): Promise<{ status: 'snapshot'; before: string; after: string }> {
  const existing = bufferedDraftSnapshot(serialized)
  const before = existing ?? randomUUID()
  const after = randomUUID()
  const beforePath = path.join(archive, before + '.md')
  const afterPath = path.join(archive, after + '.md')
  async function* original(): AsyncGenerator<Uint8Array> {
    const file = await openSource(source)
    try {
      for (let offset = 0; offset < sourceSize(source); offset += ioChunkBytes) {
        signal.throwIfAborted()
        yield await readRange(file, source, offset, Math.min(ioChunkBytes, sourceSize(source) - offset))
      }
      await verify(file, source)
    } finally {
      await file.close()
    }
  }
  const commit = async(): Promise<void> => signal.throwIfAborted()
  try {
    if (!existing) await writeFileChunks(beforePath, original(), commit, 0o600, { minimumBytes: sourceSize(source) })
    await writeFileChunks(afterPath, edited, commit, 0o600, { minimumBytes: 0 })
    return { status: 'snapshot', before, after }
  } catch (error) {
    if (!existing) await rm(beforePath, { force: true })
    await rm(afterPath, { force: true })
    throw error
  }
}

export async function findInLargeFile(
  source: LargeFileSource, serialized: string, query: string, index: number, offset: number, signal: AbortSignal, caseSensitive = true
): Promise<LargeFileMatch | null> {
  if (typeof query !== 'string' || !query.length || query.length > LARGE_FILE_SEARCH_CHARS ||
    !Number.isSafeInteger(index) || index < 0 || !Number.isSafeInteger(offset) || offset < 0)
    return null
  const pages = new Map(parseDraft(source, serialized))
  const file = await openSource(source)
  try {
    const found = await findBufferedText(query, caseSensitive, index, offset, pageCount(source), async page => {
      const { bytes } = await readPageBytes(file, source, page)
      return applyPageEdit(source, bytes, pages.get(page)).replace(/\r\n?/g, '\n')
    }, signal)
    await verify(file, source)
    return found
  } finally {
    await file.close()
  }
}

export async function prepareLargeFileEdit(
  source: LargeFileSource, serialized: string, command: BufferedEditCommand,
  extents: Array<{ index: number; start: number; end: number }>, signal: AbortSignal
): Promise<BufferedEditResult> {
  const draft = new Map(parseDraft(source, serialized))
  if (command.kind === 'source-edits') {
    if (JSON.stringify(command.edits).length > LARGE_FILE_RECOVERY_CHARS) return { status: 'limit' }
    for (const edit of command.edits) encodePage(edit.text, source)
  } else encodePage(command.replacement, source)
  const file = await openSource(source)
  try {
    const count = pageCount(source)
    const result = await prepareBufferedEdit(command, count, async index => {
      const { bytes, startByte, endByte } = await readPageBytes(file, source, index)
      return {
        index, startByte, endByte, text: decodePage(bytes, source.encoding), count,
        sizeBytes: source.baseline.sizeBytes, version: source.baseline.fileVersion
      }
    }, draft, extents, text => encodePage(text, source).length, signal)
    await verify(file, source)
    return result
  } finally {
    await file.close()
  }
}

export async function copyLargeFileRange(
  source: LargeFileSource, serialized: string, range: BufferedTextRange, maximum = LARGE_FILE_CLIPBOARD_MAX_UNITS
): Promise<string | null> {
  const draft = new Map(parseDraft(source, serialized))
  const file = await openSource(source)
  try {
    const readPage = async(index: number): Promise<string> => {
      const { bytes } = await readPageBytes(file, source, index)
      return applyPageEdit(source, bytes, draft.get(index))
    }
    if ((range.end.page - range.start.page + 1) * (LARGE_FILE_PAGE_BYTES + lookahead) + serialized.length > maximum) {
      let units = 0
      for await (const text of streamBufferedTextRange(range, pageCount(source), readPage)) {
        units += text.length
        if (units > maximum) return null
      }
    }
    const result = await readBufferedTextRange(range, pageCount(source), readPage, maximum)
    await verify(file, source)
    return result
  } finally {
    await file.close()
  }
}

export async function captureOriginalBytes(source: LargeFileSource, limit: number): Promise<Buffer | undefined> {
  if (source.baseline.sizeBytes > limit) return
  const file = await openSource(source)
  try {
    const data = await read(file, 0, source.baseline.sizeBytes)
    await verify(file, source)
    return data
  } finally {
    await file.close()
  }
}

export interface BufferedFormatChange {
  encoding: BufferedEncoding
  bom: boolean
  tail?: 0 | 1
  ending: LineEnding
  onlyEditedTail?: boolean
}

async function* formattedPages(
  file: FileHandle, source: LargeFileSource, edits: Map<number, MarkdownEdit>,
  format: BufferedFormatChange, lineEnding?: LineEnding
) {
  const target = { ...source, encoding: format.encoding, bom: format.bom }
  if (target.bom) yield sourceBOM(target)
  const page = async(index: number) => {
    const { bytes } = await readPageBytes(file, source, index)
    return applyPageEdit(source, bytes, edits.get(index))
  }
  // A suffix of empty lines may span many pages. Locate its start without retaining it.
  let last = pageCount(source) - 1
  let tail: string | undefined
  if (format.tail !== undefined) {
    while (last >= 0) {
      const text = await page(last)
      let end = text.length
      while (end && (text[end - 1] === '\n' || text[end - 1] === '\r')) end--
      if (end) {
        tail = text.slice(0, end)
        if (format.tail === 1) tail += format.ending === 'crlf' ? '\r\n' : '\n'
        break
      }
      last--
    }
  }

  let carry = ''
  for (let index = 0; index <= last; index++) {
    let text = index === last && tail !== undefined ? tail : await page(index)
    if (lineEnding) {
      text = carry + text
      carry = index < last && text.endsWith('\r') ? '\r' : ''
      text = (carry ? text.slice(0, -1) : text).replace(/\r\n?|\n/g, lineEnding === 'crlf' ? '\r\n' : '\n')
    }
    yield encodePage(text, target)
  }
}

export async function writeLargeFile(
  source: LargeFileSource, destination: string, serialized: string, lineEnding?: LineEnding, verifyTarget?: () => Promise<void>,
  checkVideos = serialized.includes('~amv-') || !!bufferedDraftSnapshot(serialized),
  observeOutput?: (chunk: Buffer) => void,
  format?: BufferedFormatChange
): Promise<{ baseline: LargeFileBaseline; projection?: BufferedSaveProjection; expandedVideos: boolean }> {
  const edits = parseDraft(source, serialized).sort(([a], [b]) => a - b)
  const pageShifts: BufferedSaveProjection['pageShifts'] = []
  const count = pageCount(source)
  // A previously committed policy needs no rewrite while the final page is untouched.
  if (format?.onlyEditedTail && edits.at(-1)?.[0] !== count - 1 && !bufferedDraftSnapshot(serialized))
    format = undefined
  const head = source.bom ? sourceBOM(source).length : 0
  let firstReflowedPage: number | undefined
  let canProject = true
  let expandedVideos = false

  function record(index: number, startByte: number, bytes: Buffer, encoded: Buffer) {
    const shift = encoded.length - bytes.length
    if (shift) pageShifts.push([index, shift])
    if (firstReflowedPage !== undefined) return
    for (const cut of [index, index + 1]) {
      if (cut === 0 || cut === count) continue
      const nominal = head + cut * LARGE_FILE_PAGE_BYTES - startByte
      // A cut inspects the preceding newline and up to one character beyond its lookahead.
      const start = Math.max(0, nominal - 2)
      const end = Math.max(0, nominal + lookahead + 4)
      const moved = cut > index && shift !== 0
      if (moved || isMultibyteLegacy(source.encoding) || !bytes.subarray(start, end).equals(encoded.subarray(start, end))) {
        firstReflowedPage = cut - 1
        break
      }
    }
  }

  async function* chunks(): AsyncGenerator<Buffer> {
    const file = await openSource(source)
    try {
      if (format) {
        if (source.media || checkVideos) throw new Error('Cannot change the format of a projected media file.')
        canProject = false
        yield* formattedPages(file, source, new Map(edits), format, lineEnding)
        await verify(file, source)
        return
      }
      if (lineEnding) {
        if (source.bom) yield sourceBOM(source)
        const byPage = new Map(edits)
        let pendingCR = ''
        for (let index = 0; index < count; index++) {
          const { bytes } = await readPageBytes(file, source, index)
          const text = pendingCR + applyPageEdit(source, bytes, byPage.get(index))
          pendingCR = text.endsWith('\r') ? '\r' : ''
          const content = pendingCR ? text.slice(0, -1) : text
          const encoded = encodePage(content.replace(/\r\n?|\n/g, lineEnding === 'crlf' ? '\r\n' : '\n'), source)
          if (pendingCR) canProject = false
          if (encoded.length !== bytes.length) pageShifts.push([index, encoded.length - bytes.length])
          yield encoded
        }
        if (pendingCR) yield encodePage(lineEnding === 'crlf' ? '\r\n' : '\n', source)
        await verify(file, source)
        return
      }
      yield* patchedBlocks(file, source, edits, record)
      await verify(file, source)
    } finally {
      await file.close()
    }
  }

  const minimumBytes = lineEnding || format ? 0 :
    Math.max(0, sourceSize(source) - edits.length * (LARGE_FILE_PAGE_BYTES + 2 * lookahead))
  const input = source.media || checkVideos
    ? expandBufferedVideos(chunks(), source.encoding ?? 'utf8', () => { expandedVideos = true })
    : chunks()
  async function* observed() {
    for await (const chunk of input) {
      observeOutput?.(chunk)
      yield chunk
    }
  }
  const baseline = await commitLargeFile(source, destination, observeOutput ? observed() : input, minimumBytes, verifyTarget)
  const savedCount = pageCount({ ...source, media: undefined, baseline })
  if (!lineEnding && savedCount !== count)
    firstReflowedPage = Math.min(firstReflowedPage ?? Infinity, Math.min(count, savedCount) - 1)
  const projection = canProject && !expandedVideos
    ? { previousVersion: source.baseline.fileVersion, savedDraft: serialized, pageShifts, firstReflowedPage, lineEnding }
    : undefined
  return { baseline, projection, expandedVideos }
}

// Each nearby group was classified against the combined edited text. Keep intervening
// bytes from disk, even if the editor represents a small AM3 record by a longer marker.
async function* compactPatches(file: FileHandle, patches: BytePatch[]) {
  for (let i = 0; i < patches.length; i++) {
    const { startByte, encoded } = patches[i]
    const parts = [encoded]
    let endByte = patches[i].endByte
    while (i + 1 < patches.length) {
      const next = patches[i + 1]
      const gap = next.startByte - endByte
      if (gap >= 256 * 2) break
      if (gap < 0) throw new Error('Overlapping image document edits.')
      if (gap) parts.push(await read(file, endByte, gap))
      parts.push(next.encoded)
      endByte = next.endByte
      i++
    }
    yield { startByte, endByte, encoded: parts.length === 1 ? encoded : Buffer.concat(parts) }
  }
}

export async function* compactTextChunks({ source, patches }: CompactTextSave, signal?: AbortSignal) {
  const physical = { ...source, media: undefined }
  const file = await openSource(physical)
  try {
    // Idle preparation needs one separate buffer per withheld edit.
    const changes = signal ? patches : compactPatches(file, patches)
    for await (const chunk of spliceBlocks(file, physical, changes)) {
      signal?.throwIfAborted()
      yield chunk
    }
    await verify(file, physical)
  } finally {
    await file.close()
  }
}

export function compactTextSize({ source, media }: CompactTextSave) {
  return source.baseline.sizeBytes + (media.size - sourceSize(source))
}

export interface PreparedCompactWrite {
  publish(verify: () => Promise<void>): Promise<string>
  discard(): Promise<void>
}

export async function writeCompactText(plan: CompactTextSave, prepared?: PreparedCompactWrite) {
  const { source, media, projection } = plan
  const size = compactTextSize(plan)
  let baseline: LargeFileBaseline
  try {
    baseline = await commitLargeFile(source, source.pathname, compactTextChunks(plan), size, undefined, prepared)
  } finally {
    await prepared?.discard()
  }
  if (baseline.sizeBytes !== size) throw new Error('The file changed on disk during save.')
  const count = pageCount(source)
  const savedCount = pageCount({ ...source, media, baseline })
  if (savedCount !== count)
    projection.firstReflowedPage = Math.min(projection.firstReflowedPage, Math.min(count, savedCount) - 1)
  return { baseline, projection, media }
}

async function commitLargeFile(
  source: LargeFileSource, destination: string, input: AsyncIterable<Buffer>, minimumBytes: number, verifyTarget?: () => Promise<void>,
  prepared?: PreparedCompactWrite
) {
  const canonical = await realpath(destination).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
    return path.resolve(destination)
  })
  const key = process.platform === 'win32' ? canonical.toLowerCase() : canonical
  if (writing.has(key)) throw new Error('Another save is updating this file.')
  writing.add(key)
  try {
    let sha256 = ''
    const verifySource = async() => {
      await verifyTarget?.()
      const matches = await matchesLargeFileBaseline(source.pathname, source.baseline)
      if (!matches) throw new Error('The file changed on disk. The edited copy was not written.')
    }
    await writePreservingHardlinks(destination, async target => {
      if (prepared && target === destination) {
        sha256 = await prepared.publish(verifySource)
        return
      }
      await prepared?.discard()
      const digest = createHash('sha256')
      const reserveBytes = target === destination ? 0 : (await stat(destination)).size
      await writeFileChunks(target, input, verifySource, undefined, { minimumBytes, reserveBytes, digest })
      sha256 = digest.digest('hex')
    })
    const info = await stat(destination, { bigint: true })
    return savedFileBaseline(info, sha256)
  } finally {
    writing.delete(key)
  }
}
