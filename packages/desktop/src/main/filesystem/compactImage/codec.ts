import { createHash } from 'node:crypto'
import { decodeRecord, encodeRecord, encodedLength } from './alphabet'
import { decodeImageRecord, type DecodedImage, encodeImageRecord, frameBytes, isCompactImageMime, maxFrameChars, measureImageFrame, recordMime } from './record'

export { isCompactImageMime }

const scheme = 'am3:'
const streamScheme = scheme + '\u01ff'
const headerBytes = 3
const headerChars = encodedLength(headerBytes)
const footerBytes = 32
const footerChars = encodedLength(footerBytes)
const singleFrames = 6

/** The preview hint is untrusted until the decoder has verified every record. */
export function compactImageMime(payloadPrefix: string) {
  return recordMime(payloadPrefix.startsWith('\u01ff') ? payloadPrefix.slice(1 + headerChars) : payloadPrefix)
}

// Each frame has a three-byte character count encoded in the same alphabet.
// A zero count terminates the stream. Its SHA-256 covers the exact, ordered
// UTF-16LE frames including their MIME tags, lengths and individual checksums.
const frameHash = () => createHash('sha256').update(streamScheme, 'utf16le')

function encodeFrame(bytes: Buffer, mime: string, hash: ReturnType<typeof frameHash>): string {
  const record = encodeImageRecord(bytes, mime, true)
  const length = Buffer.alloc(headerBytes)
  length.writeUIntBE(record.length, 0, headerBytes)
  const frame = encodeRecord(length, 0) + record
  hash.update(frame, 'utf16le')
  return frame
}

function encodeFooter(hash: ReturnType<typeof frameHash>) {
  return encodeRecord(Buffer.alloc(headerBytes), 0) + encodeRecord(hash.digest(), 0)
}

/** The URL itself is independent of how the caller partitioned the original input. */
export function encodeCompactImage(bytes: Buffer, mime: string): string {
  if (bytes.length <= frameBytes * singleFrames) return scheme + encodeImageRecord(bytes, mime, false)
  const hash = frameHash()
  const parts = [streamScheme]
  for (let pos = 0; pos < bytes.length; pos += frameBytes) {
    parts.push(encodeFrame(bytes.subarray(pos, pos + frameBytes), mime, hash))
  }
  parts.push(encodeFooter(hash))
  return parts.join('')
}

async function* blocks(input: AsyncIterable<Uint8Array>): AsyncGenerator<Buffer> {
  let block = Buffer.allocUnsafe(frameBytes)
  let filled = 0
  for await (const chunk of input) {
    let offset = 0
    while (offset < chunk.length) {
      const count = Math.min(chunk.length - offset, frameBytes - filled)
      block.set(chunk.subarray(offset, offset + count), filled)
      offset += count
      filled += count
      if (filled === frameBytes) {
        yield block
        block = Buffer.allocUnsafe(frameBytes)
        filled = 0
      }
    }
  }
  if (filled) yield block.subarray(0, filled)
}

/** Delay the scheme decision only until a single-record encoding is ruled out. */
export async function* encodeCompactImageStream(input: AsyncIterable<Uint8Array>, mime: string): AsyncGenerator<string> {
  if (!isCompactImageMime(mime)) throw new Error('Unsupported compact image format')
  const head: Buffer[] = []
  let hash: ReturnType<typeof frameHash> | undefined
  for await (const block of blocks(input)) {
    if (!hash) {
      if (head.length < singleFrames) {
        head.push(block)
        continue
      }
      hash = frameHash()
      yield streamScheme
      for (const first of head) yield encodeFrame(first, mime, hash)
      head.length = 0
    }
    yield encodeFrame(block, mime, hash)
  }
  if (hash) yield encodeFooter(hash)
  else yield encodeCompactImage(Buffer.concat(head), mime)
}

class ImageDecoder<T extends { mime: string }> {
  constructor(private readonly parse: (text: string, framed: boolean) => T, private readonly size: (part: T) => number) {}

  private state: 'prefix' | 'legacy' | 'header' | 'record' | 'footer' | 'done' = 'prefix'
  private pending = ''
  private needed = streamScheme.length
  private readonly hash = frameHash()
  private mime?: string
  private lastWasShort = false

  public *push(text: string): Generator<T> {
    let position = 0
    while (position < text.length) {
      if (this.state === 'done') throw new Error('Unexpected data after compact image')
      if (this.state === 'legacy') {
        this.pending += text.slice(position)
        return
      }
      const count = Math.min(this.needed - this.pending.length, text.length - position)
      this.pending += text.slice(position, position + count)
      position += count
      if (this.pending.length < this.needed) return
      const field = this.pending
      this.pending = ''
      switch (this.state) {
        case 'prefix':
          if (!field.startsWith(scheme)) throw new Error('Expected a compact image URL')
          if (field === streamScheme) {
            this.state = 'header'
            this.needed = headerChars
          } else {
            this.state = 'legacy'
            this.pending = field.slice(scheme.length)
          }
          break
        case 'header': {
          const { bytes } = decodeRecord(field, 1, headerBytes)
          if (bytes.length !== headerBytes) throw new Error('Invalid compact image frame header')
          const size = bytes.readUIntBE(0, headerBytes)
          if (!size) {
            if (!this.mime) throw new Error('Empty compact image')
            this.state = 'footer'
            this.needed = footerChars
          } else {
            if (this.lastWasShort || size > maxFrameChars) throw new Error('Invalid compact image frame size')
            this.hash.update(field, 'utf16le')
            this.state = 'record'
            this.needed = size
          }
          break
        }
        case 'record': {
          const result = this.parse(field, true)
          if (this.mime && result.mime !== this.mime) throw new Error('Inconsistent compact image frame type')
          this.mime = result.mime
          this.lastWasShort = this.size(result) < frameBytes
          this.hash.update(field, 'utf16le')
          this.state = 'header'
          this.needed = headerChars
          yield result
          break
        }
        case 'footer': {
          const { bytes } = decodeRecord(field, 1, footerBytes)
          if (!bytes.equals(this.hash.digest())) throw new Error('Compact image stream checksum mismatch')
          this.state = 'done'
          break
        }
      }
    }
  }

  public *finish(): Generator<T> {
    if (this.state === 'legacy') {
      yield this.parse(this.pending, false)
    } else if (this.state !== 'done') throw new Error('Truncated compact image')
  }
}

export class InvalidCompactImage extends Error {}

// A preview may skip damaged records, but must propagate failures of the input stream.
function* checkedRecords(records: Generator<DecodedImage>) {
  try {
    yield* records
  } catch (error) {
    throw new InvalidCompactImage(error instanceof Error ? error.message : String(error), { cause: error })
  }
}

/**
 * Consume through EOF before committing output. Individual chunks are checked
 * before delivery, but only the footer verifies their order and completeness.
 */
export async function* decodeCompactImageStream(input: AsyncIterable<string>): AsyncGenerator<DecodedImage> {
  const decoder = new ImageDecoder(decodeImageRecord, part => part.bytes.length)
  for await (const text of input) yield* checkedRecords(decoder.push(text))
  yield* checkedRecords(decoder.finish())
}

/** The footer covers the encoded frames themselves. Search verifies it and reads the
 * declared lengths without inflating pixel data. Only the normal decoder produces bytes.
 */
export class FramedImageMeasurement {
  private decoder = new ImageDecoder(measureImageFrame, frame => frame.size)
  private size = 0
  private mime = ''

  constructor() {
    this.push(scheme)
  }

  push(payload: string) {
    for (const frame of this.decoder.push(payload)) {
      this.size += frame.size
      this.mime = frame.mime
    }
  }

  finish() {
    const tail = this.decoder.finish().next()
    if (!tail.done || !this.size) throw new Error('Expected a framed image')
    return { size: this.size, mime: this.mime }
  }
}

export function decodeCompactImage(url: string): DecodedImage {
  const decoder = new ImageDecoder(decodeImageRecord, part => part.bytes.length)
  const parts = [...decoder.push(url), ...decoder.finish()]
  if (parts.length === 1) return parts[0]
  return { bytes: Buffer.concat(parts.map(part => part.bytes)), mime: parts[0].mime }
}
