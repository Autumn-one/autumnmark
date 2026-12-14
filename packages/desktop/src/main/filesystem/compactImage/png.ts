import { crc32 } from 'node:zlib'
import { lengthBytes, recordReader } from './binary'

const signature = Buffer.from('89504e470d0a1a0a', 'hex')
const rgba = Buffer.from('0806000000', 'hex')
const srgb = Buffer.from('000000017352474200aece1ce9', 'hex')
const end = Buffer.from('0000000049454e44ae426082', 'hex')
const maxChunks = 65_536

const COLOR = 1
const SRGB = 2
const METADATA = 4
const SPLIT = 8

function writeChunk(output: Buffer, offset: number, type: string, data: Buffer): number {
  output.writeUInt32BE(data.length, offset)
  output.write(type, offset + 4, 4, 'ascii')
  data.copy(output, offset + 8)
  const crcOffset = offset + 8 + data.length
  output.writeUInt32BE(crc32(output.subarray(offset + 4, crcOffset)), crcOffset)
  return crcOffset + 4
}

export function restorePng(record: Buffer): Buffer {
  const stream = recordReader(record)
  const flags = stream.take(1)[0]
  if (flags > 15) throw new Error('Unsupported compact PNG layout')
  const header = Buffer.alloc(13)
  const width = stream.readLength()
  const height = stream.readLength()
  if (width > 0x7fffffff || height > 0x7fffffff) throw new Error('Invalid compact PNG dimensions')
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  const color = (flags & COLOR) ? stream.take(5) : rgba
  color.copy(header, 8)
  const profile = (flags & SRGB) ? srgb : Buffer.alloc(0)
  const metadata = (flags & METADATA) ? stream.take(stream.readLength()) : Buffer.alloc(0)
  const step = (flags & SPLIT) ? stream.readLength() : record.length
  const data = stream.rest()
  const chunks = Math.ceil(data.length / step)
  const size = signature.length + header.length + 12 + profile.length + metadata.length +
    chunks * 12 + data.length + end.length
  if (!chunks || chunks > maxChunks) throw new Error('Invalid compact PNG size')

  const output = Buffer.allocUnsafe(size)
  signature.copy(output)
  let offset = writeChunk(output, signature.length, 'IHDR', header)
  profile.copy(output, offset)
  offset += profile.length
  metadata.copy(output, offset)
  offset += metadata.length
  for (let pos = 0; pos < data.length; pos += step) {
    offset = writeChunk(output, offset, 'IDAT', data.subarray(pos, pos + step))
  }
  end.copy(output, offset)
  return output
}

/**
 * Keep the original zlib stream and ancillary bytes. Only the common layout with
 * consecutive, evenly split IDAT chunks can omit their lengths and CRCs. A byte
 * comparison lets unusual layouts or invalid checksums fall back to ordinary storage.
 */
export function compactPng(file: Buffer): Buffer | undefined {
  if (file.length < 57 || !file.subarray(0, signature.length).equals(signature) || !file.subarray(-end.length).equals(end)) return
  const width = file.readUInt32BE(16)
  const height = file.readUInt32BE(20)
  if (!width || !height || width > 0x7fffffff || height > 0x7fffffff) return
  const flags = Buffer.alloc(1)
  const parts: Buffer[] = [flags, lengthBytes(width), lengthBytes(height)]
  const color = file.subarray(24, 29)
  if (!color.equals(rgba)) {
    flags[0] |= COLOR
    parts.push(color)
  }
  let offset = 33
  if (file.subarray(offset, offset + srgb.length).equals(srgb)) {
    flags[0] |= SRGB
    offset += srgb.length
  }
  const metadataStart = offset
  const segments: Buffer[] = []
  const dataEnd = file.length - end.length
  while (offset + 12 <= dataEnd) {
    const size = file.readUInt32BE(offset)
    const next = offset + 12 + size
    if (next > dataEnd) return
    if (file.toString('latin1', offset + 4, offset + 8) === 'IDAT') {
      if (!size || segments.length >= maxChunks) return
      if (!segments.length && offset > metadataStart) {
        flags[0] |= METADATA
        parts.push(lengthBytes(offset - metadataStart), file.subarray(metadataStart, offset))
      }
      if (segments.length && (size > segments[0].length || (next < dataEnd && size !== segments[0].length))) return
      segments.push(file.subarray(offset + 8, next - 4))
    } else if (segments.length) return
    offset = next
  }
  if (offset !== dataEnd || !segments.length) return
  if (segments.length > 1) {
    flags[0] |= SPLIT
    parts.push(lengthBytes(segments[0].length))
  }
  const candidate = Buffer.concat(parts.concat(segments))
  const reconstructed = restorePng(candidate)
  if (reconstructed.equals(file)) return candidate
}
