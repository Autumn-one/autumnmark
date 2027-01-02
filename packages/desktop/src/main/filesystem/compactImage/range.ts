import { canUseRangeWasm, rangeWasm } from './rangeWasm'

type Profile = 'b' | 'c'

// The largest denominator is the long model's count limit (1024) plus its prior (32).
const reciprocals = Float64Array.from({ length: 1057 }, (_, i) => i ? 1 / i : 0)

function predict(pair: number, probability: number, prior: number) {
  const ones = pair >>> 16
  const total = (pair & 65535) + ones
  // A half-unit bias keeps exact integer quotients above the rounding boundary.
  // With integer inputs and a denominator <= 1056 it cannot change the floor.
  return ((ones * 4096 + probability * prior + 0.5) * reciprocals[total + prior]) >>> 0
}

function learn(pair: number, cap: number, update: number) {
  if ((pair >>> 16) + (pair & 65535) >= cap) pair = (pair >>> 1) & 0x7fff7fff
  return pair + update
}

/**
 * Bitwise range coding in least-significant-bit order. Both directions must use identical
 * integer probabilities, context lengths and count decay to preserve saved documents.
 * Encoding returns no candidate if the stream would exceed the current size budget.
 */
export function rangeCode(input: Buffer, profile: Profile, mode: 'encode', size: number): Buffer | undefined
export function rangeCode(input: Buffer, profile: Profile, mode: 'decode', size: number): Buffer
export function rangeCode(input: Buffer, profile: Profile, mode: 'encode' | 'decode', size: number): Buffer | undefined {
  const decoding = mode === 'decode'
  if (!decoding && size < 4) return
  // No prediction is more certain than 4095/4096. Reject impossible expansion
  // ratios before allocating space from an untrusted length field.
  if (decoding && (input.length < 4 || size > input.length * 4096)) {
    throw new Error('Invalid compact image range stream')
  }
  if (canUseRangeWasm(input.length, size)) return rangeWasm(input, profile === 'b', decoding, size)
  const length = decoding ? size : input.length
  // The declared decoded length comes from disk. Allocate further pages only
  // after consuming enough input to actually produce the preceding bytes.
  const pageSize = 256 * 1024
  let output = Buffer.allocUnsafe(decoding ? Math.min(size, pageSize) : size)
  const pages: Buffer[] = []
  let written = 0
  const local = profile === 'b'
  const counts = new Uint32Array(1 << (local ? 17 : 19))
  const a = local ? 16 : 64
  const b = local ? 128 : 1024
  const c = local ? 1024 : 16384
  const d = local ? 8192 : 262144
  const prior = local ? 96 : 32
  const cap = local ? 32 : 1024
  let code = decoding ? input.readUInt32BE(0) : 0
  let cursor = decoding ? 4 : 0
  let history = 0
  let low = 0
  let high = 0xffffffff
  for (let pos = 0; pos < length; pos++) {
    let octet = decoding ? 0 : input[pos]
    for (let shift = 0; shift < 8; shift++) {
      // Each longer suffix uses the previous prediction as its prior. A leading
      // one in the key distinguishes histories with identical trailing bits.
      const k0 = a | (history & (a - 1))
      const k1 = b | (history & (b - 1))
      const k2 = c | (history & (c - 1))
      const k3 = d | (history & (d - 1))
      const k4 = 65536 | (history & 65535)
      let probability = predict(counts[k0], 2048, prior)
      probability = predict(counts[k1], probability, prior)
      probability = predict(counts[k2], probability, prior)
      probability = predict(counts[k3], probability, prior)
      if (local) probability = predict(counts[k4], probability, prior)
      const cut = low + (((high - low) * Math.max(1, probability) / 4096) >>> 0)
      const bit = decoding ? Number(code <= cut) : (octet >>> shift) & 1
      if (bit) {
        high = cut
        if (decoding) octet |= 1 << shift
      } else {
        low = cut + 1
      }

      // Zero and one frequencies share the two halves of each counter.
      const update = bit ? 65536 : 1
      counts[k0] = learn(counts[k0], cap, update)
      counts[k1] = learn(counts[k1], cap, update)
      counts[k2] = learn(counts[k2], cap, update)
      counts[k3] = learn(counts[k3], cap, update)
      if (local) counts[k4] = learn(counts[k4], cap, update)
      history = (history << 1) | bit

      // A common leading byte cannot change during later subdivisions.
      while ((low >>> 24) === (high >>> 24)) {
        if (decoding) {
          if (cursor >= input.length) throw new Error('Truncated compact image range stream')
          code = ((code << 8) | input[cursor]) >>> 0
        } else {
          if (cursor + 4 >= size) return
          output[cursor] = high >>> 24
        }
        cursor++
        high = ((high << 8) | 255) >>> 0
        low = (low << 8) >>> 0
      }
    }
    if (decoding) {
      if (written === output.length) {
        pages.push(output)
        output = Buffer.allocUnsafe(Math.min(size - pos, pageSize))
        written = 0
      }
      output[written] = octet
      written++
    }
  }
  if (decoding) {
    if (cursor !== input.length || code !== low) throw new Error('Invalid compact image range stream')
    return pages.length ? Buffer.concat([...pages, output]) : output
  }
  output.writeUInt32BE(low, cursor)
  return output.subarray(0, cursor + 4)
}
