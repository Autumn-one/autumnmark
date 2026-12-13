const decodePdfStringBytes = (bytes: number[]): string => {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let result = ''
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      const high = bytes[i] ?? 0
      const low = bytes[i + 1] ?? 0
      result += String.fromCharCode((high << 8) | low)
    }
    return result
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return Buffer.from(bytes.slice(3)).toString('utf8')
  }
  return Buffer.from(bytes).toString('latin1')
}

const parseLiteralString = (source: string, openIndex: number): string | null => {
  const bytes: number[] = []
  let depth = 1
  for (let i = openIndex + 1; i < source.length; i++) {
    const ch = source[i]
    if (ch === undefined) break
    if (ch === '\\') {
      const next = source[++i]
      if (next === undefined) return null
      if (next === 'n') bytes.push(0x0a)
      else if (next === 'r') bytes.push(0x0d)
      else if (next === 't') bytes.push(0x09)
      else if (next === 'b') bytes.push(0x08)
      else if (next === 'f') bytes.push(0x0c)
      else if (next === '\r') {
        if (source[i + 1] === '\n') i++
      } else if (next === '\n') {
        // Backslash-newline is a line continuation in PDF literal strings.
      } else if (next >= '0' && next <= '7') {
        let octal = next
        for (let k = 0; k < 2 && i + 1 < source.length; k++) {
          const digit = source[i + 1]
          if (digit === undefined || digit < '0' || digit > '7') break
          octal += digit
          i++
        }
        bytes.push(parseInt(octal, 8) & 0xff)
      } else {
        bytes.push(next.charCodeAt(0) & 0xff)
      }
      continue
    }
    if (ch === '(') {
      depth++
      bytes.push(0x28)
      continue
    }
    if (ch === ')') {
      depth--
      if (depth === 0) return decodePdfStringBytes(bytes)
      bytes.push(0x29)
      continue
    }
    bytes.push(ch.charCodeAt(0) & 0xff)
  }
  return null
}

const parseHexString = (source: string, openIndex: number): string | null => {
  const closeIndex = source.indexOf('>', openIndex + 1)
  if (closeIndex === -1) return null
  let hex = source.slice(openIndex + 1, closeIndex).replace(/\s+/g, '')
  if (hex.length % 2 === 1) hex += '0'
  const bytes: number[] = []
  for (let i = 0; i < hex.length; i += 2) {
    const value = parseInt(hex.slice(i, i + 2), 16)
    if (Number.isNaN(value)) return null
    bytes.push(value)
  }
  return decodePdfStringBytes(bytes)
}

/**
 * Read `/Title` specifically from the indirect object referenced by the trailer's `/Info` entry.
 * Avoids matching `/Title` entries that also exist on document outline (bookmark) items.
 */
export function readPdfInfoTitle(pdf: Buffer): string | null {
  const text = pdf.toString('latin1')
  const infoRefs = [...text.matchAll(/\/Info\s+(\d+)\s+(\d+)\s+R\b/g)]
  const lastRef = infoRefs.at(-1)
  if (!lastRef) return null

  const objNum = lastRef[1]
  const genNum = lastRef[2]
  const objectPattern = new RegExp(`(?:^|[\\r\\n])${objNum}\\s+${genNum}\\s+obj\\b([\\s\\S]*?)\\bendobj\\b`, 'g')
  const objects = [...text.matchAll(objectPattern)]
  const infoBody = objects.at(-1)?.[1]
  if (!infoBody) return null

  const titleMatch = /(?<![A-Za-z0-9/])\/Title\s*(?=[(<])/.exec(infoBody)
  if (!titleMatch) return null

  const valueStart = titleMatch.index + titleMatch[0].length
  const opener = infoBody[valueStart]
  if (opener === '(') return parseLiteralString(infoBody, valueStart)
  if (opener === '<') return parseHexString(infoBody, valueStart)
  return null
}
