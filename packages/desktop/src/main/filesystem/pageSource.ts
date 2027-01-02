import { createHash } from 'node:crypto'
import type { BigIntStats } from 'node:fs'
import type { FileHandle } from 'node:fs/promises'
import type { DiskBaseline } from '@shared/types/files'
import { isLegacyEncoding, type BufferedEncoding, type MultibyteLegacyEncoding, type UnicodeEncoding } from '@shared/fileEncoding'
import { LARGE_FILE_PAGE_BYTES } from '@shared/largeFile'

export type LargeFileBaseline = Extract<DiskBaseline, { fileVersion: string }>
export type LargeFileSource = {
  bodySize?: number
  trailer?: string
  pathname: string; baseline: LargeFileBaseline; bom: boolean; encoding?: BufferedEncoding; media?: PagedMedia
}

/** Ranges use editor byte offsets. diskEnd resumes the physical file just after the embedded payload. */
export interface PagedMedia {
  size: number
  /** Every original destination can be copied verbatim, including its quoting. */
  compactOnly?: boolean
  ranges: Array<{ start: number; end: number; diskEnd: number; marker: Buffer }>
}

export function sourceSize(source: LargeFileSource) {
  return source.bodySize ?? source.media?.size ?? source.baseline.sizeBytes
}

export const lookahead = 2048
export const ioChunkBytes = 1024 ** 2
export const boms: Record<UnicodeEncoding, Buffer> = {
  utf8: Buffer.from([0xef, 0xbb, 0xbf]),
  utf16le: Buffer.from([0xff, 0xfe]),
  utf16be: Buffer.from([0xfe, 0xff])
}
export const decoderNames = { utf8: 'utf-8', utf16le: 'utf-16le', utf16be: 'utf-16be' }
export const sourceBOM = (source: LargeFileSource) => isLegacyEncoding(source.encoding) ? Buffer.alloc(0) : boms[source.encoding ?? 'utf8']

export function fileIdentity(info: BigIntStats): string {
  return [info.dev, info.ino, info.size, info.mtimeNs].join('/')
}

export function version(info: BigIntStats, hasSavedContent = false): LargeFileBaseline {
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

export async function read(file: FileHandle, position: number, length: number, buffer: Buffer = Buffer.allocUnsafe(length)): Promise<Buffer> {
  let offset = 0
  while (offset < length) {
    const { bytesRead } = await file.read(buffer, offset, length - offset, position + offset)
    if (bytesRead === 0) throw new Error('The file changed on disk while it was being read.')
    offset += bytesRead
  }
  return buffer
}

// Read the same virtual byte stream for page boundaries, edits, search and recovery.
// Even a marker split by the read falls entirely inside the editor's coordinate system.
export async function readRange(file: FileHandle, source: LargeFileSource, position: number, length: number, buffer?: Buffer) {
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

export function pageCount(source: LargeFileSource): number {
  const textBytes = sourceSize(source) - (source.bom ? sourceBOM(source).length : 0)
  return Math.max(1, Math.ceil((textBytes - lookahead) / LARGE_FILE_PAGE_BYTES))
}

export function boundary(bytes: Buffer, index: number, encoding: BufferedEncoding | undefined): number {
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

export function legacyWidth(bytes: Buffer, offset: number, encoding: MultibyteLegacyEncoding): number {
  const first = bytes[offset]
  if (encoding === 'shiftjis') return first >= 0x81 && first <= 0x9f || first >= 0xe0 && first <= 0xfc ? 2 : 1
  if (first < 0x81 || first > 0xfe) return 1
  const second = bytes[offset + 1]
  return encoding === 'gb18030' && second >= 0x30 && second <= 0x39 ? 4 : 2
}
