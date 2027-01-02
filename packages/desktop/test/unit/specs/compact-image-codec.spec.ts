// @vitest-environment node
import { createHash } from 'node:crypto'
import { crc32, deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { decodeRecord, encodeRecord } from 'main_renderer/filesystem/compactImage/alphabet'
import { lengthBytes, recordReader } from 'main_renderer/filesystem/compactImage/binary'
import {
  decodeCompactImage, decodeCompactImageStream, encodeCompactImage, encodeCompactImageStream, isCompactImageMime
} from 'main_renderer/filesystem/compactImage/codec'
import { compactPng } from 'main_renderer/filesystem/compactImage/png'
import { frameBytes } from 'main_renderer/filesystem/compactImage/record'
import { rangeCode } from 'main_renderer/filesystem/compactImage/range'
import { canUseRangeWasm } from 'main_renderer/filesystem/compactImage/rangeWasm'
import { decodeInWorker, encodeInWorker } from 'main_renderer/filesystem/compactImage/streamWorker'

const icon = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAEBJREFUOBFjYKAQMIL0Z5fUbGX4/9+LJLMYGbdN7WnxZiJJE5JiRqCNSNwRzQTHAr4QwBlDo7GAL9hIkxsGeQEABWUbB9vWb2kAAAAASUVORK5CYII=',
  'base64'
)

// Original am3 wire vectors are UTF-16LE wrapped in Base64 so they survive source formatting.
const iconUrl = Buffer.from(
  'YQBtADMAOgCiAI24liJB1DHAUX2vi+DjqZNB6f8Ihid/t9ecbdV+9m213LQkMtPUyPShcyY4gucvR53VibVPbTEU5VIAUxkfa/NT8rkSkxPbHqgPteiTB/LFxofggQ==',
  'base64'
).toString('utf16le')

const vectors = [
  {
    name: 'reconstructible PNG with sRGB',
    mime: 'image/png',
    bytes: icon,
    url: iconUrl
  },
  {
    name: 'DEFLATE',
    mime: 'image/svg+xml',
    bytes: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">' + '<rect x="17" />'.repeat(60) + '</svg>'),
    url: Buffer.from(
      'YQBtADMAOgDVAAlsZk1lg8MDd6Fs/MfBrBdkg37M/+AxzsAU2NMkWMHgOooruBqsOeclKUSarXPFYoRSkbt2sIvX/FhXr0ZOpe/S8DtGVltyYNMAJMHN7I41fHGMjWWU',
      'base64'
    ).toString('utf16le')
  },
  {
    name: 'short context range model',
    mime: 'image/webp',
    bytes: Buffer.alloc(11),
    url: Buffer.from('YQBtADMAOgC+ALBtp9NwPJgmrJy9ymK+kDZUY6MAQ33htqxl', 'base64').toString('utf16le')
  },
  {
    name: 'long context range model',
    mime: 'image/gif',
    bytes: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
    url: Buffer.from('YQBtADMAOgDRAJcht89Xrx2JpT7gAyeaRJmvVgStoBq2z2EI41Gj+GAbWe9jwwUDjgU6Zcplwhs=', 'base64').toString('utf16le')
  }
]

describe('compact image compatibility', () => {
  it('uses the requested kernel and keeps oversized legacy streams on the paged decoder', () => {
    expect(canUseRangeWasm(8000, 10000)).toBe(process.env.AM3_TEST_WASM === '1')
    expect(canUseRangeWasm(1024, 1024 ** 2)).toBe(false)
    expect(canUseRangeWasm(6 * frameBytes, 6 * frameBytes + 1)).toBe(false)
  })

  it.each([
    ['b', '1d3bc3676fd2bb9ef9d813a5cf8e7266e29a99db925bcfd0bf2c85063bfed0e7'],
    ['c', 'ccaaf9ea878f417adbf73b869726f18a907cc1c71c1fe80e0c1b40f9f807ebc4']
  ] as const)('matches the original %s stream across counter decay and candidate limits', (profile, hash) => {
    const bytes = Buffer.concat([
      Buffer.alloc(2048), Buffer.from('abc1234567890'.repeat(500)), Buffer.from(Array.from({ length: 3800 }, (_, i) => i * i))
    ])
    const packed = rangeCode(bytes, profile, 'encode', bytes.length)
    if (!packed) throw new Error('Missing range candidate')
    expect(createHash('sha256').update(packed).digest('hex')).toBe(hash)
    expect(rangeCode(bytes, profile, 'encode', packed.length - 1)).toBeUndefined()
    expect(rangeCode(bytes, profile, 'encode', packed.length)).toEqual(packed)
    expect(rangeCode(packed, profile, 'decode', bytes.length)).toEqual(bytes)
    expect(() => rangeCode(packed.subarray(0, -1), profile, 'decode', bytes.length)).toThrow(/Truncated/)
    expect(() => rangeCode(Buffer.concat([packed, Buffer.of(0)]), profile, 'decode', bytes.length)).toThrow(/Invalid/)
  })

  it.each(vectors)('reads $name from the original codec', ({ mime, bytes, url }) => {
    expect(decodeCompactImage(url)).toEqual({ mime, bytes })
  })

  it('writes the original PNG vector without control characters or ASCII delimiters', () => {
    const url = encodeCompactImage(icon, 'image/png')
    expect(url).toBe(iconUrl)
    expect(url).toMatch(/^am3:[\u00a1-\uffee]+$/u)
    expect(url.normalize('NFC')).toBe(url)
    expect(Buffer.byteLength(url, 'utf16le')).toBeLessThan(icon.length)
  })

  it('keeps the context model and digit order stable across blocks', () => {
    const bytes = Buffer.alloc(400)
    let state = 0xdeadc0de
    for (let i = 0; i < bytes.length; i++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      bytes[i] = (state >>> 24) & (i % 3 ? 255 : 15)
    }
    const url = encodeCompactImage(bytes, 'image/webp')
    expect(createHash('sha256').update(url, 'utf16le').digest('hex'))
      .toBe('1416c020a2b2a521b720e711dfebfc887c194290612a88553e4862df0742d619')
    expect(decodeCompactImage(url).bytes.equals(bytes)).toBe(true)
  })

  it('round trips every possible final block width and length parity', () => {
    const bytes = createHash('shake256', { outputLength: 572 }).update('image').digest()
    for (let n = 1; n <= bytes.length; n++) {
      const original = bytes.subarray(0, n)
      const text = encodeRecord(original, 1)
      expect(text.length).toBe(1 + Math.ceil(n * 72 / 143))
      const result = decodeRecord(text, 2, 572)
      expect(result.tag).toBe(1)
      expect(result.bytes.equals(original)).toBe(true)
    }
  })

  it('retains supported image types, even when extensions are shared', () => {
    for (const subType of [
      'png', 'jpeg', 'jpg', 'gif', 'webp', 'avif', 'apng', 'svg+xml', 'bmp', 'tiff', 'heic', 'heif', 'x-icon', 'vnd.microsoft.icon'
    ]) {
      const mime = 'image/' + subType
      const bytes = Buffer.from([0, 255, 34])
      expect(isCompactImageMime(mime)).toBe(true)
      expect(decodeCompactImage(encodeCompactImage(bytes, mime.toUpperCase()))).toEqual({ bytes, mime })
    }
    expect(isCompactImageMime('video/mp4')).toBe(false)
    expect(() => encodeCompactImage(icon, 'video/mp4')).toThrow()
    expect(() => encodeCompactImage(Buffer.alloc(0), 'image/png')).toThrow()
  })
})

function pngChunk(type: string, data: Buffer) {
  const chunk = Buffer.alloc(data.length + 12)
  chunk.writeUInt32BE(data.length)
  chunk.write(type, 4)
  data.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4)
  return chunk
}

describe('reversible PNG structure', () => {
  it('rebuilds split IDAT boundaries and preserves ancillary chunks', () => {
    const data = icon.subarray(54, -16)
    const image = Buffer.concat([
      icon.subarray(0, 46),
      pngChunk('tEXt', Buffer.from('key\0value')),
      pngChunk('IDAT', data.subarray(0, 25)),
      pngChunk('IDAT', data.subarray(25, 50)),
      pngChunk('IDAT', data.subarray(50)),
      icon.subarray(-12)
    ])
    expect(compactPng(image)).toBeDefined()
    expect(decodeCompactImage(encodeCompactImage(image, 'image/png')).bytes.equals(image)).toBe(true)
  })

  it('falls back to opaque storage without repairing nonstandard PNGs', () => {
    const badCrc = Buffer.from(icon)
    badCrc[31] ^= 1
    const withTrailer = Buffer.concat([icon, Buffer.of(42)])
    for (const image of [badCrc, withTrailer]) {
      expect(compactPng(image)).toBeUndefined()
      expect(decodeCompactImage(encodeCompactImage(image, 'image/png')).bytes.equals(image)).toBe(true)
    }
  })
})

describe('invalid compact images', () => {
  it('detects altered metadata, malformed groups, truncated data and checksum failures', () => {
    const invalid = [
      'am3:', 'am4:' + iconUrl.slice(4), 'am3:' + '秋'.repeat(40), iconUrl.slice(0, -1),
      iconUrl.slice(0, 9) + '\0' + iconUrl.slice(10), iconUrl.slice(0, 6) + '春' + iconUrl.slice(7),
      iconUrl.slice(0, 5) + '\uffee'.repeat(9) + iconUrl.slice(14)
    ]
    for (const url of invalid) expect(() => decodeCompactImage(url)).toThrow()
  })

  it('rejects oversized and noncanonical lengths before expanding compressed data', () => {
    for (const prefix of [lengthBytes(Number.MAX_SAFE_INTEGER), Buffer.of(0x83, 0), Buffer.alloc(9, 0xff)]) {
      const record = Buffer.concat([Buffer.alloc(16), prefix, Buffer.alloc(4)])
      expect(() => decodeCompactImage('am3:' + encodeRecord(record, 6))).toThrow(/size/)
    }
  })

  it('rejects trailing bytes even when the original digest still matches', () => {
    const bytes = Buffer.alloc(1000)
    const checksum = createHash('sha256').update(bytes).digest().subarray(0, 16)
    const record = Buffer.concat([checksum, lengthBytes(bytes.length), deflateRawSync(bytes), Buffer.of(42)])
    expect(() => decodeCompactImage('am3:' + encodeRecord(record, 5))).toThrow(/DEFLATE/)
  })
})

async function* source<T>(items: Iterable<T>): AsyncGenerator<T> {
  yield* items
}

async function collect<T>(input: AsyncIterable<T>): Promise<T[]> {
  const chunks = []
  for await (const chunk of input) chunks.push(chunk)
  return chunks
}

describe('streaming compact images', () => {
  it('reads a stable framed URL including the ordered stream digest', () => {
    const framed = Buffer.from(
      'YQBtADMAOgD/AaIAoQCuALIARDQZfZxA1OomwdYwUeJtvZdEogBcFqIAoQChAKEAOAjniYOdowCdxfc/4TAcbIWVpAByQStUsoCXXt6tMRO+Ww==',
      'base64'
    ).toString('utf16le')
    expect(decodeCompactImage(framed)).toEqual({ bytes: Buffer.from('ffd8ffd9', 'hex'), mime: 'image/jpeg' })
  })

  it('accepts every original URL one character at a time and keeps small images unframed', async() => {
    for (const { url, bytes, mime } of vectors) {
      const restored = await collect(decodeInWorker(source(url)))
      expect(restored).toEqual([{ bytes, mime }])
    }
    const input = source([icon.subarray(0, 22), Buffer.alloc(0), icon.subarray(22)])
    expect(await collect(encodeInWorker(input, 'image/png'))).toEqual([iconUrl])
  })

  it('preserves lengths beyond 32 bits without accepting overflows', () => {
    for (const n of [1, 127, 128, 2 ** 32 + 1, 2 ** 48, Number.MAX_SAFE_INTEGER]) {
      expect(recordReader(lengthBytes(n)).readLength()).toBe(n)
    }
    expect(() => recordReader(Buffer.from('8080808080808010', 'hex')).readLength()).toThrow(/size/)
    expect(() => lengthBytes(Number.MAX_SAFE_INTEGER + 1)).toThrow(/size/)
  })

  it('streams more than 64 MiB without reading the entire source before the first output', async() => {
    let sent = 0
    const count = 87
    const block = Buffer.alloc(frameBytes)
    const expected = createHash('sha256')
    async function* input() {
      for (let n = 0; n < count; n++) {
        block.writeUInt32BE(n)
        expected.update(block)
        sent++
        yield block
      }
      expected.update(icon)
      yield icon
    }

    const actual = createHash('sha256')
    const stream = decodeInWorker(encodeInWorker(input(), 'image/jpeg'))
    let size = 0
    for await (const { bytes, mime } of stream) {
      if (!size) expect(sent).toBeLessThan(count)
      expect(mime).toBe('image/jpeg')
      expect(bytes.length).toBeLessThanOrEqual(frameBytes)
      size += bytes.length
      actual.update(bytes)
    }
    expect(size).toBe(count * frameBytes + icon.length)
    expect(actual.digest('hex')).toBe(expected.digest('hex'))
  }, 20_000)

  it('handles large input on the synchronous path with the same wire format', async() => {
    const bytes = Buffer.alloc(64 * 1024 ** 2 + 1)
    bytes[bytes.length - 1] = 23
    const text = encodeCompactImage(bytes, 'image/webp')
    expect(text.startsWith('am3:\u01ff')).toBe(true)
    const parts = await collect(encodeCompactImageStream(source([bytes]), 'image/webp'))
    expect(parts.join('') === text).toBe(true)
    const restored = decodeCompactImage(text)
    expect(restored.bytes.equals(bytes)).toBe(true)
    expect(restored.mime).toBe('image/webp')
  }, 20_000)

  it('accepts arbitrary boundaries, including inside the frame header, payload and footer', async() => {
    const bytes = Buffer.alloc(frameBytes * 6 + 3)
    const raw = createHash('shake256', { outputLength: frameBytes }).update('image frame').digest()
    raw.copy(bytes)
    const url = encodeCompactImage(bytes, 'image/avif')
    const pieces = [url.slice(0, 1), url.slice(1, 6), url.slice(6, 17), url.slice(17, -7), url.slice(-7)]
    const restored = await collect(decodeCompactImageStream(source(pieces)))
    expect(restored.length).toBe(7)
    expect(Buffer.concat(restored.map(part => part.bytes)).equals(bytes)).toBe(true)
    expect(restored.every(part => part.mime === 'image/avif')).toBe(true)
  })

  it('rejects missing, additional, reordered or damaged frames, including after valid output', async() => {
    const blocks = Array.from({ length: 8 }, (_, n) => Buffer.alloc(frameBytes, n))
    const parts = await collect(encodeCompactImageStream(source(blocks), 'image/png'))
    const reordered = [...parts]
    reordered[1] = parts[2]
    reordered[2] = parts[1]
    const corrupted = parts[2].slice(0, 15) + 'A' + parts[2].slice(16)
    for (const invalid of [
      parts.slice(0, -1), [...parts, '秋'], reordered, [parts[0], ...parts.slice(2)],
      [parts[0], ...parts.slice(1, 3), ...parts.slice(1)], [parts[0], parts[1], corrupted, ...parts.slice(3)]
    ]) {
      await expect(collect(decodeCompactImageStream(source(invalid)))).rejects.toThrow()
    }
    expect(() => decodeCompactImage('am3:\u01ff' + encodeRecord(Buffer.from('ffffff', 'hex'), 0))).toThrow(/frame size/)
  })

  it('checks a frame declaration before inflating or requesting a large output allocation', () => {
    const record = encodeRecord(Buffer.concat([Buffer.alloc(16), lengthBytes(frameBytes + 1), Buffer.alloc(256)]), 5)
    const length = Buffer.alloc(3)
    length.writeUIntBE(record.length, 0, 3)
    const bad = 'am3:\u01ff' + encodeRecord(length, 0) + record
    expect(() => decodeCompactImage(bad)).toThrow(/compression size/)
  })
})
