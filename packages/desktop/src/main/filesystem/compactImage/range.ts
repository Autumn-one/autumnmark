type Profile = 'b' | 'c'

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
  const length = decoding ? size : input.length
  // The declared decoded length comes from disk. Allocate further pages only
  // after consuming enough input to actually produce the preceding bytes.
  const pageSize = 256 * 1024
  let output = Buffer.allocUnsafe(decoding ? Math.min(size, pageSize) : size)
  const pages: Buffer[] = []
  let written = 0
  const local = profile === 'b'
  const counts = new Uint32Array(1 << (local ? 17 : 19))
  const contexts = local ? [16, 128, 1024, 8192, 65536] : [64, 1024, 16384, 262144]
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
      let probability = 2048
      for (const flag of contexts) {
        const pair = counts[flag | (history & (flag - 1))]
        const ones = pair >>> 16
        const total = (pair & 65535) + ones
        probability = Math.floor((ones * 4096 + probability * prior) / (total + prior))
      }
      const cut = low + Math.floor((high - low) * Math.max(1, probability) / 4096)
      const bit = decoding ? Number(code <= cut) : (octet >>> shift) & 1
      if (bit) {
        high = cut
        if (decoding) octet |= 1 << shift
      } else {
        low = cut + 1
      }

      // Zero and one frequencies share the two halves of each counter.
      const update = bit ? 65536 : 1
      for (const flag of contexts) {
        const key = flag | (history & (flag - 1))
        let pair = counts[key]
        if ((pair >>> 16) + (pair & 65535) >= cap) pair = (pair >>> 1) & 0x7fff7fff
        counts[key] = pair + update
      }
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
