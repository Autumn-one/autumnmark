import { Marked, type Token, type Tokens } from 'marked'
import type { PptxFormula, PptxMathOptions, PptxMedia, PptxSyntaxOptions } from './types/pptxExport'

export interface FrontMatterData {
  title?: string
  subtitle?: string
  author?: string
  date?: string
  description?: string
}

const FRONT_MATTER_REG = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

export function extractFrontMatter(markdown: string): { frontMatter: FrontMatterData; body: string } {
  const normalized = markdown.replace(/^\uFEFF/, '')
  const match = FRONT_MATTER_REG.exec(normalized)
  if (!match) {
    return { frontMatter: {}, body: normalized }
  }

  const rawYaml = match[1] ?? ''
  const data: FrontMatterData = {}
  for (const line of rawYaml.split(/\r?\n/)) {
    const entry = /^\s*(title|subtitle|author|date|description)\s*:\s*(.+?)\s*$/i.exec(line)
    if (!entry) continue
    const key = entry[1].toLowerCase() as keyof FrontMatterData
    let value = entry[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (value) {
      data[key] = value
    }
  }

  return {
    frontMatter: data,
    body: normalized.slice(match[0].length)
  }
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' '
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, match => HTML_ENTITIES[match] ?? match)
    .replace(/&#(\d+);/g, (_m, code: string) => {
      const n = Number.parseInt(code, 10)
      return n <= 0x10ffff ? String.fromCodePoint(n) : _m
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const n = Number.parseInt(hex, 16)
      return n <= 0x10ffff ? String.fromCodePoint(n) : _m
    })
}

export interface PptxMathToken {
  type: 'pptxMath'
  raw: string
  text: string
  display: boolean
  rendered?: PptxFormula
}

export interface PptxMarkToken {
  type: 'pptxMark'
  raw: string
  text: string
  tokens: Token[]
}

export interface PptxScriptToken {
  type: 'pptxSuperscript' | 'pptxSubscript'
  raw: string
  text: string
}

export interface PptxInlineDiffToken {
  type: 'pptxInlineDiff'
  raw: string
  kind: 'add' | 'del'
  text: string
}

function mathToken(raw: string, text: string, display: boolean): PptxMathToken {
  return { type: 'pptxMath', raw, text: text.trim(), display }
}

// Mirrors Muya's inline extension rules (packages/muya/src/inline/parser/rules.ts).
const MARK_RULE = /^(={2})(?!=)(?=\S)([\s\S]*?\S)(\\*)\1(?!=)/
const SUP_RULE = /^(\^)((?:[^^\s]|(?<=\\)\1|(?<=\\) )+?)(?<!\\)\1(?!\1)/
const SUB_RULE = /^(~)((?:[^~\s]|(?<=\\)\1|(?<=\\) )+?)(?<!\\)\1(?!\1)/
const INLINE_DIFF_START_REG = /\{[+-]|\[[+-]/
const INLINE_DIFF_RULES = [
  /^(\{\+)(?!\s*\+\})([^\n]+?)\+\}/,
  /^(\[\+)(?!\s*\+\])([^\n]+?)\+\]/,
  /^(\{-)(?!\s*-\})([^\n]+?)-\}/,
  /^(\[-)(?!\s*-\])([^\n]+?)-\]/
]

function findMarkStart(src: string): number {
  for (let i = 0; i < src.length - 1; i++) {
    if (src[i] !== '=' || src[i + 1] !== '=') continue
    if (src[i + 2] === '=') {
      while (src[i] === '=') i++
      i--
      continue
    }
    if (i + 2 < src.length && !/\s/.test(src[i + 2])) return i
  }
  return -1
}

function findSingleDelimiter(src: string, ch: '~' | '^'): number {
  for (let i = 0; i < src.length; i++) {
    if (src[i] !== ch) continue
    if (src[i + 1] === ch) {
      while (src[i] === ch) i++
      i--
      continue
    }
    return i
  }
  return -1
}

function unescapeScriptText(raw: string, marker: '~' | '^'): string {
  return raw.replace(new RegExp(`\\\\(${marker === '^' ? '\\^' : '~'}| )`, 'g'), '$1')
}

function presentationLexer(options: PptxMathOptions, syntax: PptxSyntaxOptions) {
  // Match Muya's delimiters before Markdown consumes escapes, underscores or GFM code spans.
  const rules: RegExp[] = []
  if (options.texMathGfm) rules.push(/^(\$\x60)((?:[^\x60\\\n]|\\.)+)\x60\$/)
  if (options.texMathDollars !== false) {
    rules.push(/^(?!\$(?!\$)(?:[^$\\\n]|\\.)*(?:\s\$|\$\d))(\$\$(?!\$)|\$(?=\S))((?:(?!\1)[^\\\n]|\\.)+)\1(?!\1)/)
  }
  if (options.texMathDoubleBackslash) {
    rules.push(/^(\\\\\()((?:(?!\\\\\))[\s\S])+)\\\\\)/, /^(\\\\\[)((?:(?!\\\\\])[\s\S])+)\\\\\]/)
  }
  if (options.texMathSingleBackslash) {
    rules.push(/^(\\\()((?:[^\\]|\\[^)])+)\\\)/, /^(\\\[)((?:[^\\]|\\[^\]])+)\\\]/)
  }

  const lexer = new Marked({ gfm: true, breaks: false })
  const extensions: NonNullable<Parameters<Marked['use']>[0]['extensions']> = [
    {
      name: 'pptxMath',
      level: 'inline',
      start: src => src.search(/[$\\]/),
      tokenizer(src) {
        for (const rule of rules) {
          const match = rule.exec(src)
          if (!match || (match[1] === '$' && match[2].includes('`'))) continue
          return mathToken(match[0], match[2], match[1] === '$$' || match[1].endsWith('['))
        }
      }
    },
    {
      name: 'pptxMathBlock',
      level: 'block',
      start: src => src.search(/\n\${1,2}[ \t]*\n/),
      tokenizer(src) {
        if (options.texMathDollars === false) return
        const match = /^(\${1,2})[ \t]*\n([\s\S]+?)\n\1[ \t]*(?=\n|$)/.exec(src)
        if (match) return mathToken(match[0], match[2], match[1] === '$$')
      }
    }
  ]

  if (syntax.highlightSyntax) {
    extensions.push({
      name: 'pptxMark',
      level: 'inline',
      childTokens: ['tokens'],
      start: src => findMarkStart(src),
      tokenizer(src): PptxMarkToken | undefined {
        if (src.startsWith('===')) return
        const match = MARK_RULE.exec(src)
        if (!match || match[3].length % 2 !== 0) return
        const content = match[2] + match[3]
        return {
          type: 'pptxMark',
          raw: match[0],
          text: content,
          tokens: this.lexer.inlineTokens(content)
        }
      }
    })
  }

  if (syntax.superSubScript) {
    extensions.push(
      {
        name: 'pptxSuperscript',
        level: 'inline',
        start: src => findSingleDelimiter(src, '^'),
        tokenizer(src): PptxScriptToken | undefined {
          if (src.startsWith('^^')) return
          const match = SUP_RULE.exec(src)
          if (!match) return
          return {
            type: 'pptxSuperscript',
            raw: match[0],
            text: unescapeScriptText(match[2].trim(), '^')
          }
        }
      },
      {
        name: 'pptxSubscript',
        level: 'inline',
        start: src => findSingleDelimiter(src, '~'),
        tokenizer(src): PptxScriptToken | undefined {
          if (src.startsWith('~~')) return
          const match = SUB_RULE.exec(src)
          if (!match) return
          return {
            type: 'pptxSubscript',
            raw: match[0],
            text: unescapeScriptText(match[2].trim(), '~')
          }
        }
      }
    )
  }

  if (syntax.inlineDiff) {
    extensions.push({
      name: 'pptxInlineDiff',
      level: 'inline',
      start: src => src.search(INLINE_DIFF_START_REG),
      tokenizer(src): PptxInlineDiffToken | undefined {
        for (const rule of INLINE_DIFF_RULES) {
          const match = rule.exec(src)
          if (!match) continue
          return {
            type: 'pptxInlineDiff',
            raw: match[0],
            kind: match[1][1] === '+' ? 'add' : 'del',
            text: match[2]
          }
        }
      }
    })
  }

  lexer.use({
    extensions,
    tokenizer: syntax.superSubScript
      ? {
        // Reserve single-tilde spans for subscript while delegating `~~...~~` to GFM del.
        del(src) {
          if (!src.startsWith('~~')) return undefined
          return false
        }
      }
      : undefined
  })

  return lexer
}

const INLINE_FORMAT_HTML_TAG = /^<\/?(?:u|mark|sub|sup|span|b|strong|i|em|s|del|strike|ins|code|kbd|a)(?:\s[^>]*)?>$/i

// The main process has no DOM. Keep image parsing identical on both sides of the IPC boundary.
function htmlImageTokens(html: string): Token[] {
  const tokens: Token[] = []
  const tags = /<!--[\s\S]*?-->|<(script|style|pre|code)\b[^>]*>[\s\S]*?<\/\1\s*>|<(?:[^<>"']|"[^"]*"|'[^']*')+>/gi
  let offset = 0
  for (const match of html.matchAll(tags)) {
    const raw = match[0]
    const text = html.slice(offset, match.index)
    if (text) tokens.push({ type: 'text', raw: text, text })
    offset = match.index + raw.length
    if (/^<br\b/i.test(raw)) {
      tokens.push({ type: 'br', raw })
      continue
    }
    if (/^<img\s/i.test(raw)) {
      const attrs = new Map<string, string>()
      const attributes = raw.replace(/\/?>$/, '')
      for (const attr of attributes.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
        attrs.set(attr[1].toLowerCase(), decodeHtmlEntities(attr[2] ?? attr[3] ?? attr[4]))
      }
      const href = attrs.get('src')
      if (href) {
        tokens.push({ type: 'image', raw, href, text: attrs.get('alt') ?? '', title: attrs.get('title') ?? null, tokens: [] })
      }
      continue
    }
    if (INLINE_FORMAT_HTML_TAG.test(raw)) {
      tokens.push({ type: 'html', raw, text: raw, pre: false, block: false })
    }
  }
  const tail = html.slice(offset)
  if (tail) tokens.push({ type: 'text', text: tail, raw: tail })
  return tokens
}

export function parsePptxMarkdown(markdown: string, options: Partial<PptxMedia> = {}) {
  const { frontMatter, body } = extractFrontMatter(markdown)
  const lexer = presentationLexer(options.mathOptions ?? {}, options.syntaxOptions ?? {})
  const tokens = lexer.lexer(body)
  const images = new Set<string>()
  const formulas = new Map<string, PptxMathToken>()

  lexer.walkTokens(tokens, token => {
    if (token.type === 'html' && /<img\s/i.test(token.raw)) {
      const children = htmlImageTokens(token.raw)
      if (children.some(child => child.type === 'image')) {
        Object.assign(token, { type: token.block ? 'paragraph' : 'text', text: '', tokens: children })
      }
    }
    if (token.type === 'image') {
      const image = token as Tokens.Image
      images.add(image.href)
      // Alt text is a label, never another image to fetch.
      image.tokens = []
    } else if (token.type === 'code' && /^(math|latex|katex)(?:\s|$)/i.test(token.lang?.trim() ?? '')) {
      Object.assign(token, mathToken(token.raw, token.text, true))
    }
    if (token.type === 'pptxMath') {
      const formula = token as PptxMathToken
      const key = (formula.display ? 'display\n' : 'inline\n') + formula.text
      formula.rendered = options.renderedMath?.[key]
      formulas.set(key, formula)
    }
  })
  return { frontMatter, tokens, images: [...images], formulas }
}
