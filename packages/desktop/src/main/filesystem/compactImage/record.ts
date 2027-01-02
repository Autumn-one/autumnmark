import { createHash } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { encodeRecord, encodedLength, readRecord, recordTag } from './alphabet'
import { lengthBytes, recordReader } from './binary'
import { compactPng, restorePng } from './png'
import { rangeCode } from './range'

export const frameBytes = 768 * 1024

// Tag order is permanent. Type zero denotes reconstructible PNG chunks, type one
// an opaque PNG. New MIME types can only be appended.
const mimeTypes = [
  'image/png', 'image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml', 'image/apng',
  'image/bmp', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/tiff', 'image/heic', 'image/heif', 'image/jpg'
]
const modes = ['raw', 'deflate', 'b', 'c'] as const
type Mode = typeof modes[number]
const checksumBytes = 16
export const maxFrameChars = encodedLength(frameBytes + checksumBytes)

export function isCompactImageMime(mime: string): boolean {
  return mimeTypes.includes(mime.toLowerCase())
}

export function recordMime(prefix: string) {
  const tag = recordTag(prefix, mimeTypes.length * modes.length)
  return mimeTypes[Math.floor(tag / modes.length)]
}

function checksum(bytes: Buffer): Buffer {
  return createHash('sha256').update(bytes).digest().subarray(0, checksumBytes)
}

function compress(source: Buffer, framed: boolean): { mode: Mode; data: Buffer } {
  const prefix = lengthBytes(source.length)
  let mode: Mode = 'raw'
  let data = source
  for (const candidate of ['deflate', 'b', 'c'] as const) {
    if (framed && candidate !== 'deflate') break
    const budget = data.length - prefix.length - 1
    if (budget < 1) break
    const packed = candidate === 'deflate'
      ? deflateRawSync(source, { level: framed ? 1 : 9 })
      : rangeCode(source, candidate, 'encode', budget)
    if (packed && packed.length <= budget) {
      mode = candidate
      data = Buffer.concat([prefix, packed])
    }
  }
  return { mode, data }
}

function expand(mode: Mode, data: Buffer, maxLength: number): Buffer {
  if (mode === 'raw') return data
  const reader = recordReader(data)
  const size = reader.readLength()
  const packed = reader.rest()
  if (data.length >= size || size > maxLength || size > packed.length * 4096) {
    throw new Error('Invalid compact image compression size')
  }
  if (mode !== 'deflate') return rangeCode(packed, mode, 'decode', size)

  // Node's typings omit the info:true return shape. Check consumption too, because
  // inflate otherwise silently accepts bytes appended to a valid stream.
  const { buffer, engine } = inflateRawSync(packed, { maxOutputLength: size, info: true }) as unknown as {
    buffer: Buffer
    engine: { bytesWritten: number }
  }
  if (engine.bytesWritten !== packed.length || buffer.length !== size) throw new Error('Invalid compact image DEFLATE stream')
  return buffer
}

export interface DecodedImage {
  bytes: Buffer
  mime: string
}

/** The record starts with the first 128 bits of SHA-256 over the original bytes. */
export function encodeImageRecord(bytes: Buffer, mime: string, framed: boolean): string {
  if (!bytes.length) throw new Error('Empty compact image')
  const type = mimeTypes.indexOf(mime.toLowerCase(), 1)
  if (type < 0) throw new Error('Unsupported compact image format')
  const png = !framed && type === 1 ? compactPng(bytes) : undefined
  const { mode, data } = compress(png ?? bytes, framed)
  const tag = (png ? 0 : type) * modes.length + modes.indexOf(mode)
  return encodeRecord(Buffer.concat([checksum(bytes), data]), tag)
}

function parseRecord(text: string, framed: boolean, prefixOnly = false) {
  // Legacy single records used at most four 7-bit groups for their length.
  const maxLength = framed ? frameBytes : 2 ** 28 - 1
  const limit = maxLength + checksumBytes
  const { bytes: record, tag, byteLength } = readRecord(text, mimeTypes.length * modes.length, limit,
    prefixOnly ? checksumBytes + 8 : limit)
  if (record.length <= checksumBytes) throw new Error('Empty compact image')
  const type = Math.floor(tag / modes.length)
  const mode = modes[tag % modes.length]
  if (framed && (!type || (mode !== 'raw' && mode !== 'deflate'))) {
    throw new Error('Unsupported compact image frame')
  }
  return { type, mode, record, byteLength, maxLength }
}

/** Search needs only the displayed reference length. Never allocate from this unverified size. */
export function measureImageFrame(text: string) {
  const { type, mode, record, byteLength } = parseRecord(text, true, true)
  const size = mode === 'raw' ? byteLength - checksumBytes : recordReader(record.subarray(checksumBytes)).readLength()
  if (size > frameBytes) throw new Error('Invalid compact image frame size')
  return { size, mime: mimeTypes[type] }
}

export function decodeImageRecord(text: string, framed: boolean): DecodedImage {
  const { type, mode, record, maxLength } = parseRecord(text, framed)
  const data = expand(mode, record.subarray(checksumBytes), maxLength)
  const bytes = type === 0 ? restorePng(data) : data
  const expected = record.subarray(0, checksumBytes)
  if (!checksum(bytes).equals(expected)) throw new Error('Compact image checksum mismatch')
  return { bytes, mime: mimeTypes[type] }
}
