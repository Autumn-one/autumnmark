import { net } from 'electron'
import { GITHUB_REPO_URL } from '@shared/brand'
import type { UpdateReleaseNotes, UpdateReleaseNotesLocale } from '@shared/types/ipc'
import { readBody, type FetchSource } from './ipc/remoteContent'

const RAW_REPO_BASE = GITHUB_REPO_URL.replace('https://github.com/', 'https://raw.githubusercontent.com/')
const CHANGELOG_FILES: Record<UpdateReleaseNotesLocale, string> = {
  'zh-CN': 'packages/website/content/docs/CHANGELOG.zh-CN.md',
  en: 'packages/website/content/docs/CHANGELOG.md'
}
const MIRROR_PREFIXES = [
  'https://gh-proxy.org/',
  'https://v4.gh-proxy.org/',
  'https://v6.gh-proxy.org/',
  'https://cdn.gh-proxy.org/',
  'https://proxy.gitwarp.top/',
  ''
]
const MAX_CHANGELOG_BYTES = 512 * 1024
const FETCH_TIMEOUT_MS = 6000
const SAFE_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const BOILERPLATE_HEADING = /^(?:first installation of the independent version|⚠️?\s*note for macos users|verifying downloads|full changelog|❗?\s*this is a pre-release)(?:$|\s|[:：])/i
const CHINESE_HEADING = /^(?:更新内容|中文更新内容|更新日志|chinese)(?:$|\s|[:：])/i
const ENGLISH_HEADING = /^(?:what['’]s new|what['’]s changed|highlights|release notes|english)(?:$|\s|[:：])/i

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function normalizeVersion(version: string): string {
  return version.trim().replace(/^v/i, '')
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&rsquo;/gi, '’')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, '\'')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
}

function htmlToMarkdown(raw: string): string {
  const withLinks = raw.replace(
    /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi,
    (_match, doubleQuoted: string | undefined, singleQuoted: string | undefined, label: string) => {
      const href = (doubleQuoted ?? singleQuoted ?? '').trim()
      const text = label.replace(/<[^>]+>/g, '').trim()
      if (/^https?:\/\//i.test(href) && text) return `[${text}](${href})`
      return text
    }
  )
  const markdown = withLinks
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, level: string, inner: string) => `\n${'#'.repeat(Number(level))} ${inner.replace(/<[^>]+>/g, '').trim()}\n`)
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner: string) => `\n- ${inner.replace(/\s+/g, ' ').trim()}`)
    .replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_m, inner: string) => `\n${inner.trim()}\n`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner: string) => `\`${inner.replace(/<[^>]+>/g, '')}\``)
    .replace(/<(?:strong|b)\b[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, (_m, inner: string) => `**${inner.replace(/<[^>]+>/g, '')}**`)
    .replace(/<(?:em|i)\b[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, (_m, inner: string) => `*${inner.replace(/<[^>]+>/g, '')}*`)
    .replace(/<[^>]+>/g, '')
  return decodeHtmlEntities(markdown).replace(/\n{3,}/g, '\n\n').trim()
}

export function extractVersionSection(markdown: string, version: string): string {
  const normalized = normalizeVersion(version)
  if (!normalized) return ''

  const headingPattern = new RegExp(`^##\\s+(?:AutumnMark\\s+)?v?${escapeRegExp(normalized)}(?:\\s|$)`, 'i')
  const lines = markdown.split(/\r?\n/)
  const collected: string[] = []
  let found = false

  for (const line of lines) {
    if (!found) {
      if (headingPattern.test(line.trim())) found = true
      continue
    }
    if (/^##\s+/.test(line)) break
    collected.push(line)
  }

  return collected.join('\n').trim()
}

function readUpdaterNoteText(releaseNotes: unknown, version: string): string {
  if (typeof releaseNotes === 'string') return releaseNotes.trim()
  if (!Array.isArray(releaseNotes)) return ''

  const normalized = normalizeVersion(version)
  const matching = releaseNotes.find(entry => {
    if (!entry || typeof entry !== 'object') return false
    const record = entry as { version?: unknown; note?: unknown }
    return typeof record.version === 'string' &&
      normalizeVersion(record.version) === normalized &&
      typeof record.note === 'string' &&
      record.note.trim().length > 0
  }) as { note?: string } | undefined
  if (matching?.note) return matching.note.trim()

  const first = releaseNotes.find(entry => {
    if (!entry || typeof entry !== 'object') return false
    const record = entry as { note?: unknown }
    return typeof record.note === 'string' && record.note.trim().length > 0
  }) as { note?: string } | undefined
  return first?.note?.trim() ?? ''
}

export function extractReleaseNotesFromUpdaterInfo(
  releaseNotes: unknown,
  version: string
): Partial<Record<UpdateReleaseNotesLocale, string>> {
  const raw = readUpdaterNoteText(releaseNotes, version)
  if (!raw) return {}

  const markdown = /<(?:h[1-6]|p|ul|ol|li|div)\b/i.test(raw) ? htmlToMarkdown(raw) : raw
  const lines = markdown.split(/\r?\n/)
  const sections: Array<{ heading: string; body: string }> = []
  let currentHeading = ''
  let currentLines: string[] = []

  const flush = (): void => {
    const body = currentLines.join('\n').trim()
    if (body) sections.push({ heading: currentHeading, body })
    currentLines = []
  }

  for (const line of lines) {
    const match = /^##\s+(.+?)\s*$/.exec(line)
    if (match) {
      flush()
      currentHeading = match[1]
    } else {
      currentLines.push(line)
    }
  }
  flush()

  const locales: Partial<Record<UpdateReleaseNotesLocale, string>> = {}
  const fallbackBodies: string[] = []

  for (const section of sections) {
    if (section.heading && BOILERPLATE_HEADING.test(section.heading)) continue
    if (section.heading && CHINESE_HEADING.test(section.heading)) {
      if (!locales['zh-CN']) locales['zh-CN'] = section.body
      continue
    }
    if (section.heading && ENGLISH_HEADING.test(section.heading)) {
      if (!locales.en) locales.en = section.body
      continue
    }
    if (!section.heading) fallbackBodies.push(section.body)
  }

  if (!locales['zh-CN'] && !locales.en && fallbackBodies.length > 0) {
    const combined = fallbackBodies.join('\n\n').trim()
    const cjkCount = (combined.match(/[\u4e00-\u9fff]/g) ?? []).length
    const target: UpdateReleaseNotesLocale = cjkCount >= 6 ? 'zh-CN' : 'en'
    locales[target] = combined
  }

  return locales
}

async function downloadChangelog(
  sourceUrl: string,
  fetchSource: FetchSource,
  signal?: AbortSignal
): Promise<string | null> {
  for (const prefix of MIRROR_PREFIXES) {
    if (signal?.aborted) break
    try {
      const target = new URL(`${prefix}${sourceUrl}`)
      const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS)
      const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
      const response = await fetchSource(target.href, {
        signal: requestSignal,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        headers: {
          Accept: 'text/plain, text/markdown',
          'User-Agent': 'AutumnMark'
        }
      })
      const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
      if (response.status !== 200 || contentType.includes('text/html')) {
        await response.body?.cancel()
        continue
      }
      const body = await readBody(response, MAX_CHANGELOG_BYTES)
      if (!body) continue
      const text = new TextDecoder('utf-8', { fatal: true }).decode(body).trim()
      if (text && !/^<(?:!doctype\b|html[\s>])/i.test(text)) return text
    } catch {
      // A timeout, redirect or unreachable mirror only disqualifies this source.
    }
  }
  return null
}

export interface FetchReleaseNotesOptions {
  updaterReleaseNotes?: unknown
  fetchSource?: FetchSource | null
  signal?: AbortSignal
}

function resolveDefaultFetch(): FetchSource | null {
  try {
    return typeof net?.fetch === 'function' ? net.fetch.bind(net) : null
  } catch {
    return null
  }
}

export async function fetchUpdateReleaseNotes(
  version: string,
  options: FetchReleaseNotesOptions = {}
): Promise<UpdateReleaseNotes | null> {
  const normalized = normalizeVersion(version)
  if (!SAFE_VERSION.test(normalized)) return null

  const locales = extractReleaseNotesFromUpdaterInfo(options.updaterReleaseNotes, normalized)
  const missing = (['zh-CN', 'en'] as const).filter(lang => !locales[lang])
  const fetchSource = options.fetchSource === undefined ? resolveDefaultFetch() : options.fetchSource

  if (missing.length > 0 && fetchSource && !options.signal?.aborted) {
    const fetched = await Promise.all(
      missing.map(async lang => {
        const sourceUrl = `${RAW_REPO_BASE}/v${normalized}/${CHANGELOG_FILES[lang]}`
        const markdown = await downloadChangelog(sourceUrl, fetchSource, options.signal)
        const section = markdown ? extractVersionSection(markdown, normalized) : ''
        return [lang, section] as const
      })
    )
    if (options.signal?.aborted) return null
    for (const [lang, section] of fetched) {
      if (section) locales[lang] = section
    }
  }

  if (!locales['zh-CN'] && !locales.en) return null
  return {
    version: normalized,
    locales,
    releaseUrl: `${GITHUB_REPO_URL}/releases/tag/v${normalized}`
  }
}
