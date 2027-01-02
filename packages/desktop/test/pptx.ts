import { inflateRawSync } from 'node:zlib'

/** Minimal ZIP reader for inspecting generated OOXML (.pptx) entries in unit tests. */
export function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let offset = 0
  while (offset + 30 <= buffer.length) {
    if (buffer.readUInt32LE(offset) !== 0x04034b50) break
    const flags = buffer.readUInt16LE(offset + 6)
    const compression = buffer.readUInt16LE(offset + 8)
    const compressedSize = buffer.readUInt32LE(offset + 18)
    const nameLen = buffer.readUInt16LE(offset + 26)
    const extraLen = buffer.readUInt16LE(offset + 28)
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen)
    const dataStart = offset + 30 + nameLen + extraLen

    // Data descriptor flag (bit 3): locate size from the central directory instead.
    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      return readZipViaCentralDirectory(buffer)
    }

    const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
    const content = compression === 8 ? inflateRawSync(compressed) : Buffer.from(compressed)
    entries.set(name, content)
    offset = dataStart + compressedSize
  }
  return entries
}

function readZipViaCentralDirectory(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let eocd = -1
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd === -1) return entries

  const cdOffset = buffer.readUInt32LE(eocd + 16)
  const cdSize = buffer.readUInt32LE(eocd + 12)
  let ptr = cdOffset
  while (ptr < cdOffset + cdSize && ptr + 46 <= buffer.length) {
    if (buffer.readUInt32LE(ptr) !== 0x02014b50) break
    const compression = buffer.readUInt16LE(ptr + 10)
    const compressedSize = buffer.readUInt32LE(ptr + 20)
    const nameLen = buffer.readUInt16LE(ptr + 28)
    const extraLen = buffer.readUInt16LE(ptr + 30)
    const commentLen = buffer.readUInt16LE(ptr + 32)
    const localOffset = buffer.readUInt32LE(ptr + 42)
    const name = buffer.toString('utf8', ptr + 46, ptr + 46 + nameLen)

    const localNameLen = buffer.readUInt16LE(localOffset + 26)
    const localExtraLen = buffer.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLen + localExtraLen
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
    const content = compression === 8 ? inflateRawSync(compressed) : Buffer.from(compressed)
    entries.set(name, content)

    ptr += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

export function slidePictures(entries: Map<string, Buffer>) {
  const pictures: { xml: string; data: Buffer }[] = []
  for (const [file, bytes] of entries) {
    const slide = /^ppt\/slides\/(slide\d+\.xml)$/.exec(file)
    if (!slide) continue
    const relationships = entries.get('ppt/slides/_rels/' + slide[1] + '.rels')?.toString() ?? ''
    for (const [xml] of bytes.toString().matchAll(/<p:pic>[\s\S]*?<\/p:pic>/g)) {
      const id = /<a:blip\b[^>]*r:embed="(rId\d+)"/.exec(xml)?.[1]
      const rel = [...relationships.matchAll(/<Relationship\b[^>]*>/g)].find(([tag]) => tag.includes('Id="' + id + '"'))
      const target = rel && /Target="\.\.\/(media\/[^"]+)"/.exec(rel[0])?.[1]
      const data = target ? entries.get('ppt/' + target) : undefined
      if (!data?.length) throw new Error('Missing picture ' + id + ' on ' + file)
      pictures.push({ xml, data })
    }
  }
  return pictures
}
