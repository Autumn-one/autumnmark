const GENERIC_FAMILIES = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui',
  'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong'
])

let systemFontFamilies: Promise<string[]> | undefined
let expires = 0

export function loadSystemFontFamilies(refresh = false): Promise<string[]> {
  if (systemFontFamilies && (expires === 0 || (!refresh && expires > Date.now()))) return systemFontFamilies
  expires = 0
  systemFontFamilies = window.fonts.list(refresh).then(fonts => {
    const families = [...new Set(fonts.map(font => font.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean))]
    if (!families.length) systemFontFamilies = undefined
    else expires = Date.now() + 60_000
    return families
  }).catch(() => {
    systemFontFamilies = undefined
    return []
  })
  return systemFontFamilies
}

export const parseFontFamilies = (value: string): string[] => {
  const families: string[] = []
  let family = ''
  let quote = ''
  let escaped = false
  for (const char of value) {
    if (escaped) {
      family += char
      escaped = false
    } else if (char === '\\') {
      escaped = true
    } else if (quote) {
      if (char === quote) quote = ''
      else family += char
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === ',') {
      if (family.trim()) families.push(family.trim())
      family = ''
    } else {
      family += char
    }
  }
  if (family.trim()) families.push(family.trim())
  return families
}

export const serializeFontFamilies = (families: string[]): string => families.map(family =>
  GENERIC_FAMILIES.has(family.toLowerCase()) ? family : JSON.stringify(family)
).join(', ')
