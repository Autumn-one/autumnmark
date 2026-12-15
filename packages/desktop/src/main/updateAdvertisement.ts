import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app, net } from 'electron'
import { marked } from 'marked'
import writeFileAtomic from 'write-file-atomic'
import type { UpdateAdvertisement } from '@shared/types/ipc'
import { RAW_BASE, readBody, type FetchSource } from './ipc/remoteContent'
import { isUpdatable } from './utils/isUpdatable'

const mirrors = ['gh-proxy.org', 'v4.gh-proxy.org', 'v6.gh-proxy.org', 'cdn.gh-proxy.org', 'proxy.gitwarp.top']
const refreshInterval = 6 * 60 * 60_000
const maxAge = 72 * 60 * 60_000
const maxMarkdownBytes = 32 * 1024
const maxImageBytes = 1024 * 1024
const maxImages = 4
const raster = /^image\/(?:png|jpeg|gif|webp|avif)$/
type Publish = (advertisement: UpdateAdvertisement | null) => void

async function download(
  source: string, fetchSource: FetchSource, signal: AbortSignal, image: boolean
): Promise<string | null> {
  for (const mirror of mirrors) {
    if (signal.aborted) break
    try {
      const url = new URL(`https://${mirror}/${source}`)
      url.searchParams.set('_', String(Date.now()))
      const response = await fetchSource(url.href, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        cache: 'no-store', credentials: 'omit', redirect: 'error'
      })
      const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? ''
      if (response.status !== 200 || (image ? !raster.test(mime) : !/^text\/(?:plain|markdown)$/.test(mime))) {
        await response.body?.cancel()
        continue
      }
      const body = await readBody(response, image ? maxImageBytes : maxMarkdownBytes)
      if (!body) continue
      if (image) {
        if (body.length) return `data:${mime};base64,${body.toString('base64')}`
        continue
      }
      const markdown = new TextDecoder('utf-8', { fatal: true }).decode(body).trim()
      if (!/^<(?:!doctype\b|html[\s>])/i.test(markdown)) return markdown
    } catch {
      // A timeout, malformed response or redirect only disqualifies this mirror.
    }
  }
  return null
}

async function cacheImages(markdown: string, fetchSource: FetchSource, signal: AbortSignal) {
  const sources = new Map<string, string>()
  marked.walkTokens(marked.lexer(markdown), token => {
    if (token.type !== 'image' || sources.size >= maxImages) return
    const url = URL.parse(token.href, RAW_BASE + '/')
    // Only GitHub Raw files may be passed to the mirrors, including relative Markdown paths.
    if (url?.origin === 'https://raw.githubusercontent.com' && !url.username && !url.password) {
      sources.set(token.href, url.href)
    }
  })
  const images: Record<string, string> = Object.create(null)
  await Promise.all([...sources].map(async([href, url]) => {
    const data = await download(url, fetchSource, signal, true)
    if (data) images[href] = data
  }))
  return images
}

async function restore(path: string): Promise<UpdateAdvertisement | null> {
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size > 6 * 1024 * 1024) return null
    const saved: UpdateAdvertisement | null = JSON.parse(await readFile(path, 'utf8'))
    if (!saved) return null
    const remaining = saved.expiresAt - Date.now()
    if (!Number.isSafeInteger(saved.expiresAt) || remaining <= 0 || remaining > maxAge ||
      typeof saved.markdown !== 'string' || !saved.markdown.trim() || Buffer.byteLength(saved.markdown) > maxMarkdownBytes ||
      !saved.images || typeof saved.images !== 'object' || Array.isArray(saved.images) ||
      Object.keys(saved.images).length > maxImages) return null
    return saved
  } catch {
    return null
  }
}

export async function runAdvertisementCache(
  path: string, fetchSource: FetchSource | null, publish: Publish, signal: AbortSignal
): Promise<void> {
  const previous = await restore(path)
  if (signal.aborted) return
  if (previous) publish(previous)
  if (!fetchSource) return

  const refresh = async(): Promise<void> => {
    try {
      const markdown = await download(RAW_BASE + '/ad.md', fetchSource, signal, false)
      if (markdown === null || signal.aborted) return
      const images = await cacheImages(markdown, fetchSource, signal)
      if (signal.aborted) return
      // An intentionally empty ad.md withdraws the campaign, including across restarts.
      const next = markdown ? { markdown, images, expiresAt: Date.now() + maxAge } : null
      publish(next)
      await writeFileAtomic(path, JSON.stringify(next), { mode: 0o600 })
    } catch {
      // Keep the last usable in-memory snapshot if parsing or persistence fails.
    } finally {
      if (!signal.aborted) timer = setTimeout(refresh, refreshInterval)
    }
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  await refresh()
}

export function startUpdateAdvertisements(publish: Publish): void {
  const controller = new AbortController()
  app.once('will-quit', () => controller.abort())
  const path = join(app.getPath('userData'), 'update-advertisement.json')
  void runAdvertisementCache(path, isUpdatable() ? net.fetch : null, publish, controller.signal)
}
