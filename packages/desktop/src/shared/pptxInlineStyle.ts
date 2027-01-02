export interface RgbaColor {
  r: number
  g: number
  b: number
  a: number
}

export type PptxFontSizeSpec =
  | { kind: 'pt'; value: number }
  | { kind: 'em'; factor: number }

export interface ParsedPptxInlineStyle {
  color?: string
  backgroundColor?: string
  fontSize?: { value: number; unit: 'px' | 'pt' | 'em' | 'rem' | '%' }
  fontFamily?: string
}

export interface FontFamilyFallbacks {
  bodyFont: string
  codeFont: string
}

const SLIDE_ROOT_PT = 15.5
const MIN_PPTX_FONT_PT = 7
const MAX_PPTX_FONT_PT = 72
const MAX_FONT_FAMILY_LENGTH = 64

// Standard CSS Color Module Level 4 named colors mapped to 6-digit uppercase hex.
const CSS_NAMED_COLORS: Readonly<Record<string, string>> = {
  aliceblue: 'F0F8FF', antiquewhite: 'FAEBD7', aqua: '00FFFF', aquamarine: '7FFFD4',
  azure: 'F0FFFF', beige: 'F5F5DC', bisque: 'FFE4C4', black: '000000',
  blanchedalmond: 'FFEBCD', blue: '0000FF', blueviolet: '8A2BE2', brown: 'A52A2A',
  burlywood: 'DEB887', cadetblue: '5F9EA0', chartreuse: '7FFF00', chocolate: 'D2691E',
  coral: 'FF7F50', cornflowerblue: '6495ED', cornsilk: 'FFF8DC', crimson: 'DC143C',
  cyan: '00FFFF', darkblue: '00008B', darkcyan: '008B8B', darkgoldenrod: 'B8860B',
  darkgray: 'A9A9A9', darkgreen: '006400', darkgrey: 'A9A9A9', darkkhaki: 'BDB76B',
  darkmagenta: '8B008B', darkolivegreen: '556B2F', darkorange: 'FF8C00', darkorchid: '9932CC',
  darkred: '8B0000', darksalmon: 'E9967A', darkseagreen: '8FBC8F', darkslateblue: '483D8B',
  darkslategray: '2F4F4F', darkslategrey: '2F4F4F', darkturquoise: '00CED1', darkviolet: '9400D3',
  deeppink: 'FF1493', deepskyblue: '00BFFF', dimgray: '696969', dimgrey: '696969',
  dodgerblue: '1E90FF', firebrick: 'B22222', floralwhite: 'FFFAF0', forestgreen: '228B22',
  fuchsia: 'FF00FF', gainsboro: 'DCDCDC', ghostwhite: 'F8F8FF', gold: 'FFD700',
  goldenrod: 'DAA520', gray: '808080', green: '008000', greenyellow: 'ADFF2F',
  grey: '808080', honeydew: 'F0FFF0', hotpink: 'FF69B4', indianred: 'CD5C5C',
  indigo: '4B0082', ivory: 'FFFFF0', khaki: 'F0E68C', lavender: 'E6E6FA',
  lavenderblush: 'FFF0F5', lawngreen: '7CFC00', lemonchiffon: 'FFFACD', lightblue: 'ADD8E6',
  lightcoral: 'F08080', lightcyan: 'E0FFFF', lightgoldenrodyellow: 'FAFAD2', lightgray: 'D3D3D3',
  lightgreen: '90EE90', lightgrey: 'D3D3D3', lightpink: 'FFB6C1', lightsalmon: 'FFA07A',
  lightseagreen: '20B2AA', lightskyblue: '87CEFA', lightslategray: '778899', lightslategrey: '778899',
  lightsteelblue: 'B0C4DE', lightyellow: 'FFFFE0', lime: '00FF00', limegreen: '32CD32',
  linen: 'FAF0E6', magenta: 'FF00FF', maroon: '800000', mediumaquamarine: '66CDAA',
  mediumblue: '0000CD', mediumorchid: 'BA55D3', mediumpurple: '9370DB', mediumseagreen: '3CB371',
  mediumslateblue: '7B68EE', mediumspringgreen: '00FA9A', mediumturquoise: '48D1CC',
  mediumvioletred: 'C71585', midnightblue: '191970', mintcream: 'F5FFFA', mistyrose: 'FFE4E1',
  moccasin: 'FFE4B5', navajowhite: 'FFDEAD', navy: '000080', oldlace: 'FDF5E6',
  olive: '808000', olivedrab: '6B8E23', orange: 'FFA500', orangered: 'FF4500',
  orchid: 'DA70D6', palegoldenrod: 'EEE8AA', palegreen: '98FB98', paleturquoise: 'AFEEEE',
  palevioletred: 'DB7093', papayawhip: 'FFEFD5', peachpuff: 'FFDAB9', peru: 'CD853F',
  pink: 'FFC0CB', plum: 'DDA0DD', powderblue: 'B0E0E6', purple: '800080',
  rebeccapurple: '663399', red: 'FF0000', rosybrown: 'BC8F8F', royalblue: '4169E1',
  saddlebrown: '8B4513', salmon: 'FA8072', sandybrown: 'F4A460', seagreen: '2E8B57',
  seashell: 'FFF5EE', sienna: 'A0522D', silver: 'C0C0C0', skyblue: '87CEEB',
  slateblue: '6A5ACD', slategray: '708090', slategrey: '708090', snow: 'FFFAFA',
  springgreen: '00FF7F', steelblue: '4682B4', tan: 'D2B48C', teal: '008080',
  thistle: 'D8BFD8', tomato: 'FF6347', turquoise: '40E0D0', violet: 'EE82EE',
  wheat: 'F5DEB3', white: 'FFFFFF', whitesmoke: 'F5F5F5', yellow: 'FFFF00',
  yellowgreen: '9ACD32'
}

const FONT_SIZE_REG = /^(\d+(?:\.\d+)?|\.\d+)(em|rem|px|pt|%)$/i
const FAMILY_NAME_REG = /^(?:[\p{L}\p{M}\d _.-]+|"(?:[^"\\\r\n\f]|\\[^\r\n\f])+"|'(?:[^'\\\r\n\f]|\\[^\r\n\f])+')$/u
// PptxGenJS interpolates `fontFace` directly into `<a:latin typeface="..."/>` without XML escaping.
// eslint-disable-next-line no-control-regex
const UNSAFE_XML_FONT_REG = /[<>"'&\x00-\x1f\x7f]/
const SAFE_UNQUOTED_FONT_REG = /^[\p{L}\p{M}\d _.-]+$/u

function splitStyleList(value: string, separator: string): string[] {
  const parts: string[] = []
  let start = 0
  let quote = ''
  for (let index = 0; index < value.length; index++) {
    const char = value[index]
    if (quote) {
      if (char === '\\') index++
      else if (char === quote) quote = ''
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === separator) {
      parts.push(value.slice(start, index))
      start = index + 1
    }
  }
  parts.push(value.slice(start))
  return parts
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function clampUnit(n: number): number {
  return Math.max(0, Math.min(1, n))
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace(/^#/, '')
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16)
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  return [clampByte(r), clampByte(g), clampByte(b)]
    .map(v => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

function parseAlpha(raw: string | undefined): number | null {
  if (raw === undefined) return 1
  const trimmed = raw.trim()
  if (trimmed.endsWith('%')) {
    const n = Number(trimmed.slice(0, -1))
    return Number.isFinite(n) ? clampUnit(n / 100) : null
  }
  const n = Number(trimmed)
  return Number.isFinite(n) ? clampUnit(n) : null
}

function parseRgbChannel(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed.endsWith('%')) {
    const n = Number(trimmed.slice(0, -1))
    return Number.isFinite(n) ? clampByte((n / 100) * 255) : null
  }
  const n = Number(trimmed)
  return Number.isFinite(n) ? clampByte(n) : null
}

function parseAngleDegrees(raw: string): number | null {
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(deg|rad|grad|turn)?$/i.exec(raw.trim())
  if (!match) return null
  const value = Number(match[1])
  if (!Number.isFinite(value)) return null
  const unit = (match[2] ?? 'deg').toLowerCase()
  if (unit === 'rad') return (value * 180) / Math.PI
  if (unit === 'grad') return value * 0.9
  if (unit === 'turn') return value * 360
  return value
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = l - c / 2
  let r: number
  let g: number
  let b: number
  if (hue < 60) [r, g, b] = [c, x, 0]
  else if (hue < 120) [r, g, b] = [x, c, 0]
  else if (hue < 180) [r, g, b] = [0, c, x]
  else if (hue < 240) [r, g, b] = [0, x, c]
  else if (hue < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return {
    r: clampByte((r + m) * 255),
    g: clampByte((g + m) * 255),
    b: clampByte((b + m) * 255)
  }
}

export function parseCssColor(value: string): RgbaColor | null {
  const raw = value.trim().toLowerCase()
  if (!raw) return null
  if (raw === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }

  if (Object.hasOwn(CSS_NAMED_COLORS, raw)) {
    const rgb = hexToRgb(CSS_NAMED_COLORS[raw])
    return rgb ? { ...rgb, a: 1 } : null
  }

  if (raw.startsWith('#')) {
    const hex = raw.slice(1)
    if (!/^[0-9a-f]+$/.test(hex)) return null
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0] + hex[0], 16)
      const g = Number.parseInt(hex[1] + hex[1], 16)
      const b = Number.parseInt(hex[2] + hex[2], 16)
      const a = hex.length === 4 ? Number.parseInt(hex[3] + hex[3], 16) / 255 : 1
      return { r, g, b, a }
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16)
      const g = Number.parseInt(hex.slice(2, 4), 16)
      const b = Number.parseInt(hex.slice(4, 6), 16)
      const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1
      return { r, g, b, a }
    }
    return null
  }

  const rgbMatch = /^rgba?\(([^)]+)\)$/.exec(raw)
  if (rgbMatch) {
    const inner = rgbMatch[1].trim()
    let channels: string[]
    let alphaRaw: string | undefined
    if (inner.includes(',')) {
      const parts = inner.split(',').map(p => p.trim())
      if (parts.length !== 3 && parts.length !== 4) return null
      channels = parts.slice(0, 3)
      alphaRaw = parts[3]
    } else {
      const [left, right, ...rest] = inner.split('/')
      if (rest.length > 0) return null
      channels = left.trim().split(/\s+/)
      if (channels.length !== 3) return null
      alphaRaw = right?.trim()
    }
    const r = parseRgbChannel(channels[0])
    const g = parseRgbChannel(channels[1])
    const b = parseRgbChannel(channels[2])
    const a = parseAlpha(alphaRaw)
    if (r === null || g === null || b === null || a === null) return null
    return { r, g, b, a }
  }

  const hslMatch = /^hsla?\(([^)]+)\)$/.exec(raw)
  if (hslMatch) {
    const inner = hslMatch[1].trim()
    let channels: string[]
    let alphaRaw: string | undefined
    if (inner.includes(',')) {
      const parts = inner.split(',').map(p => p.trim())
      if (parts.length !== 3 && parts.length !== 4) return null
      channels = parts.slice(0, 3)
      alphaRaw = parts[3]
    } else {
      const [left, right, ...rest] = inner.split('/')
      if (rest.length > 0) return null
      channels = left.trim().split(/\s+/)
      if (channels.length !== 3) return null
      alphaRaw = right?.trim()
    }
    const h = parseAngleDegrees(channels[0])
    if (h === null || !channels[1].endsWith('%') || !channels[2].endsWith('%')) return null
    const s = Number(channels[1].slice(0, -1))
    const l = Number(channels[2].slice(0, -1))
    const a = parseAlpha(alphaRaw)
    if (!Number.isFinite(s) || !Number.isFinite(l) || a === null) return null
    const rgb = hslToRgb(h, clampUnit(s / 100), clampUnit(l / 100))
    return { ...rgb, a }
  }

  return null
}

/**
 * Convert a validated CSS color into an opaque 6-digit uppercase OOXML hex string,
 * compositing semi-transparent colors over `backdropHex`.
 */
export function resolveCssColorHex(value: string | undefined, backdropHex: string): string | undefined {
  if (!value) return undefined
  const parsed = parseCssColor(value)
  if (!parsed || parsed.a <= 0.004) return undefined
  if (parsed.a >= 0.996) return rgbToHex(parsed.r, parsed.g, parsed.b)
  const bg = hexToRgb(backdropHex) ?? { r: 255, g: 255, b: 255 }
  const a = parsed.a
  return rgbToHex(
    parsed.r * a + bg.r * (1 - a),
    parsed.g * a + bg.g * (1 - a),
    parsed.b * a + bg.b * (1 - a)
  )
}

function linearChannel(byte: number): number {
  const c = byte / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex)
  if (!rgb) return 0
  return 0.2126 * linearChannel(rgb.r) + 0.7152 * linearChannel(rgb.g) + 0.0722 * linearChannel(rgb.b)
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lA = relativeLuminance(hexA)
  const lB = relativeLuminance(hexB)
  const lighter = Math.max(lA, lB)
  const darker = Math.min(lA, lB)
  return (lighter + 0.05) / (darker + 0.05)
}

export function pickReadableInk(
  backgroundHex: string,
  preferredHex: string,
  darkInk = '0F172A',
  lightInk = 'F8FAFC',
  minContrast = 4.5
): string {
  if (contrastRatio(preferredHex, backgroundHex) >= minContrast) return preferredHex
  return contrastRatio(darkInk, backgroundHex) >= contrastRatio(lightInk, backgroundHex) ? darkInk : lightInk
}

function unquoteFontToken(token: string): string | null {
  const trimmed = token.trim()
  if (!trimmed) return null
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const inner = trimmed.slice(1, -1).replace(/\\(.)/g, '$1').trim()
    return inner || null
  }
  return trimmed
}

/**
 * Extract the first XML-safe typeface from a CSS `font-family` list (or user font setting).
 */
export function resolveSafeFontFace(
  value: string | null | undefined,
  fallbacks: FontFamilyFallbacks
): string | undefined {
  if (!value || !value.trim()) return undefined
  for (const part of splitStyleList(value, ',')) {
    const raw = part.trim()
    if (!raw || !FAMILY_NAME_REG.test(raw)) continue
    const unquoted = unquoteFontToken(raw)
    if (!unquoted || unquoted.length > MAX_FONT_FAMILY_LENGTH) continue
    if (UNSAFE_XML_FONT_REG.test(unquoted) || !SAFE_UNQUOTED_FONT_REG.test(unquoted)) continue

    const lower = unquoted.toLowerCase()
    if (lower === 'inherit' || lower === 'initial' || lower === 'unset' || lower === 'revert' || lower === 'default') {
      continue
    }
    if (lower === 'serif') return 'Georgia'
    if (lower === 'sans-serif' || lower === 'system-ui' || lower === '-apple-system' || lower === 'blinkmacsystemfont') {
      return fallbacks.bodyFont
    }
    if (lower === 'monospace' || lower === 'ui-monospace') return fallbacks.codeFont
    if (lower === 'cursive') return 'Segoe Script'
    if (lower === 'fantasy') return 'Impact'
    return unquoted
  }
  return undefined
}

export function composeFontSizeSpec(
  parent: PptxFontSizeSpec | undefined,
  parsed: NonNullable<ParsedPptxInlineStyle['fontSize']>
): PptxFontSizeSpec {
  const { value, unit } = parsed
  if (unit === 'pt') return { kind: 'pt', value }
  if (unit === 'px') return { kind: 'pt', value: value * 0.75 }
  if (unit === 'rem') return { kind: 'pt', value: value * SLIDE_ROOT_PT }
  const factor = unit === '%' ? value / 100 : value
  if (!parent) return { kind: 'em', factor }
  if (parent.kind === 'pt') return { kind: 'pt', value: parent.value * factor }
  return { kind: 'em', factor: parent.factor * factor }
}

export function resolveRunFontSize(spec: PptxFontSizeSpec | undefined, basePt: number): number {
  if (!spec) return basePt
  const raw = spec.kind === 'pt' ? spec.value : basePt * spec.factor
  const clamped = Math.max(MIN_PPTX_FONT_PT, Math.min(MAX_PPTX_FONT_PT, raw))
  return Math.round(clamped * 10) / 10
}

/**
 * Parse the Muya inline-style allowlist (`color`, `background-color`, `font-size`, `font-family`),
 * ignoring unsupported properties and unsafe values.
 */
export function parsePptxInlineStyle(style: string | null | undefined): ParsedPptxInlineStyle | null {
  if (!style || !style.trim()) return null

  const result: ParsedPptxInlineStyle = {}
  let matched = false

  for (const declaration of splitStyleList(style, ';')) {
    const fragment = declaration.trim()
    if (!fragment) continue
    const colon = fragment.indexOf(':')
    if (colon <= 0) continue

    const property = fragment.slice(0, colon).trim().toLowerCase()
    const rawValue = fragment.slice(colon + 1).trim()
    if (!rawValue) continue

    if (property === 'color' || property === 'background-color') {
      const lowered = rawValue.toLowerCase()
      if (!parseCssColor(lowered)) continue
      if (property === 'color') result.color = lowered
      else result.backgroundColor = lowered
      matched = true
    } else if (property === 'font-size') {
      const match = FONT_SIZE_REG.exec(rawValue.toLowerCase())
      if (!match) continue
      const num = Number(match[1])
      if (!Number.isFinite(num) || num <= 0) continue
      result.fontSize = {
        value: num,
        unit: match[2].toLowerCase() as 'px' | 'pt' | 'em' | 'rem' | '%'
      }
      matched = true
    } else if (property === 'font-family') {
      const safe = resolveSafeFontFace(rawValue, { bodyFont: 'sans-serif', codeFont: 'monospace' })
      if (!safe) continue
      result.fontFamily = rawValue
      matched = true
    }
  }

  return matched ? result : null
}
