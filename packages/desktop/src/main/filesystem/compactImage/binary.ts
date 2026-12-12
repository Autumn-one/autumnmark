export function lengthBytes(value: number): Buffer {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error('Invalid compact image size')
  const bytes = []
  while (value >= 128) {
    bytes.push((value % 128) + 128)
    value = Math.floor(value / 128)
  }
  bytes.push(value)
  return Buffer.from(bytes)
}

/** Sizes in am3 records use positive unsigned LEB128, including their shortest representation. */
export function recordReader(bytes: Buffer) {
  let pos = 0
  function take(length: number) {
    if (length > bytes.length - pos) throw new Error('Truncated compact image record')
    const result = bytes.subarray(pos, pos + length)
    pos += length
    return result
  }

  function readLength() {
    let value = 0
    for (let scale = 1; scale <= Number.MAX_SAFE_INTEGER && pos < bytes.length; scale *= 128) {
      const byte = bytes[pos]
      pos++
      value += (byte & 127) * scale
      if (byte < 128) {
        if (!byte || !Number.isSafeInteger(value)) throw new Error('Invalid compact image size')
        return value
      }
    }
    throw new Error('Invalid compact image size')
  }
  return { take, readLength, rest: () => bytes.subarray(pos) }
}
