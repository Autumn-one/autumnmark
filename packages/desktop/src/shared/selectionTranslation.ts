export const translationLanguages = {
  'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어',
  fr: 'Français', de: 'Deutsch', es: 'Español', it: 'Italiano', pt: 'Português', ru: 'Русский',
  nl: 'Nederlands', tr: 'Türkçe'
}

export type TranslationLanguage = keyof typeof translationLanguages
export const translationLimit = 6000

export type TranslationService = 'ai' | 'memory' | 'system'
export type TranslationChoice = TranslationLanguage | 'auto'
export const wordPattern = /^[A-Za-z][A-Za-z'-]{0,40}$/
export const promptLimit = 1000
export const selectionLimit = (service: TranslationService) => service === 'memory' ? 2000 : 24000

export interface TranslationRequest {
  id: string
  profile: string
  language: TranslationLanguage
  text: string
  service: 'ai' | 'memory'
  source: TranslationLanguage
  endpoint?: string
  model?: string
  lookup?: boolean
  confirmed: boolean
}

export type TranslationError = 'tooLong' | 'configure' | 'failed' | 'auth' | 'rateLimit' | 'timeout' |
  'network' | 'unsupported' | 'invalidReply' | 'unavailable'

export type TranslationEvent = { id: string } & (
  | { type: 'delta'; text: string }
  | { type: 'progress'; current: number }
  | { type: 'done' }
  | { type: 'error'; code: TranslationError }
)

const protectedMarkdown = /(\x60{3}[\s\S]*?\x60{3}|\x60{2}[^\n]*?\x60{2}|\x60[^\n\x60]*\x60|\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\]\((?:[^()\n]|\([^()\n]*\))*\)|https?:\/\/[^\s<>]+|^\s*\[[^\]\n]+\]:[^\n]+|\r?\n)/gm

// Even entries are prose, odd entries must be copied verbatim, including line endings.
function markdownParts(text: string): string[] {
  const parts: string[] = []
  let start = 0
  let fence: { marker: string; from: number } | undefined
  for (const match of text.matchAll(/^ {0,3}(\x60{3,}|~{3,})([^\r\n]*)/gm)) {
    const [, marker, info] = match
    if (!fence) {
      if (marker[0] === '`' && info.includes('`')) continue
      fence = { marker, from: match.index }
    } else if (marker.startsWith(fence.marker) && !info.trim()) {
      const end = match.index + match[0].length
      parts.push(...text.slice(start, fence.from).split(protectedMarkdown), text.slice(fence.from, end))
      start = end
      fence = undefined
    }
  }
  if (fence) parts.push(...text.slice(start, fence.from).split(protectedMarkdown), text.slice(fence.from))
  else parts.push(...text.slice(start).split(protectedMarkdown))
  return parts
}

export function detectSource(text: string): TranslationLanguage {
  const plain = markdownParts(text).filter((_, index) => index % 2 === 0).join(' ').toLowerCase()
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(plain)) return 'ja'
  if (/\p{Script=Hangul}/u.test(plain)) return 'ko'
  if (/\p{Script=Cyrillic}/u.test(plain)) return 'ru'
  const han = plain.match(/\p{Script=Han}/gu)?.length ?? 0
  if (han && han >= (plain.match(/[a-z]+/g)?.length ?? 0)) return /[體譯語臺灣這個學]/.test(plain) ? 'zh-TW' : 'zh-CN'
  if (/\b(hello|this|that|with|the|you|and|for|are|from|of|is)\b/.test(plain)) return 'en'
  const clues: Partial<Record<TranslationLanguage, RegExp>> = {
    nl: /\b(wereld|het|een|bedankt|goedemorgen)\b/,
    pt: /[ãõ]|olá|\b(obrigad[ao]|uma|português)\b/u,
    tr: /[ışğ]|\b(merhaba|bir|dünya)\b/,
    fr: /[àâçèêëîïôûœ]|\b(bonjour|merci|les|une|avec|vous|monde)\b/,
    es: /[ñ¿¡]|\b(hola|gracias|los|una|buenos|mundo)\b/,
    de: /[äöß]|\b(hallo|danke|der|das|und|ist|welt)\b/,
    it: /[ìò]|\b(ciao|grazie|sono|mondo|gli)\b/
  }
  for (const [language, pattern] of Object.entries(clues)) {
    if (pattern.test(plain)) return language as TranslationLanguage
  }
  return 'en'
}

export function resolveTarget(source: TranslationLanguage, choice: TranslationChoice, locale: string): TranslationLanguage {
  if (choice !== 'auto') return choice
  if (source.startsWith('zh')) return 'en'
  if (source === 'en') return locale === 'zh-TW' ? 'zh-TW' : 'zh-CN'
  return Object.hasOwn(translationLanguages, locale) ? locale as TranslationLanguage : 'zh-CN'
}

interface Segment {
  text: string
  translate: boolean
}

function splitText(value: string, bytes: boolean): string[] {
  const chunks: string[] = []
  const encoder = new TextEncoder()
  let start = 0
  while (start < value.length) {
    let end = start
    let size = 0
    let boundary = start
    for (const char of value.slice(start)) {
      size += bytes ? encoder.encode(char).length : char.length
      if (size > (bytes ? 450 : translationLimit)) break
      end += char.length
      if (/[\s。！？.!?]/.test(char)) boundary = end
    }
    if (end < value.length && boundary > (start + end) / 2) end = boundary
    chunks.push(value.slice(start, end))
    start = end
  }
  return chunks
}

export function translationPlan(text: string, service: TranslationService) {
  const segments: Segment[] = []
  const limit = selectionLimit(service)
  let count = 0
  if (text.length > limit) return { segments, count, tooLong: true }
  const parts = service === 'ai' ? [text] : markdownParts(text)
  for (const [index, part] of parts.entries()) {
    if (!part) continue
    if (index % 2 || !part.trim()) {
      segments.push({ text: part, translate: false })
      continue
    }
    for (const chunk of splitText(part, service === 'memory')) {
      const content = chunk.trim()
      const offset = chunk.indexOf(content)
      if (offset) segments.push({ text: chunk.slice(0, offset), translate: false })
      if (content) {
        segments.push({ text: content, translate: true })
        count++
      }
      const tail = chunk.slice(offset + content.length)
      if (tail) segments.push({ text: tail, translate: false })
    }
  }
  return { segments, count, tooLong: count > 40 }
}
