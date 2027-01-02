import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runAdvertisementCache } from '../../../src/main/updateAdvertisement'
import { renderAdvertisement } from '@/util/updateAdvertisement'

vi.mock('electron', () => ({ app: {}, net: {} }))
vi.mock('../../../src/main/utils/isUpdatable', () => ({ isUpdatable: () => true }))

const hour = 3_600_000
const saved = { markdown: '# Previous', images: {}, expiresAt: Date.now() + hour }

describe('update advertisement cache', () => {
  let directory: string
  let path: string
  let controller: AbortController
  const publish = vi.fn()

  beforeEach(async() => {
    controller = new AbortController()
    publish.mockClear()
    directory = await mkdtemp(join(tmpdir(), 'update-ad-'))
    path = join(directory, 'ad.json')
  })

  afterEach(async() => {
    controller.abort()
    vi.useRealTimers()
    await rm(directory, { recursive: true, force: true })
  })

  it('publishes the disk copy before fetching and preserves it if all mirrors fail', async() => {
    await writeFile(path, JSON.stringify(saved))
    const fetchSource = vi.fn(async(_url: string, _init: RequestInit) => new Response('<html>no</html>'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(new Response('x'.repeat(32769)))
      .mockResolvedValueOnce(new Response('oops', { status: 503 }))
    await runAdvertisementCache(path, fetchSource, publish, controller.signal)
    expect(publish).toHaveBeenCalledExactlyOnceWith(saved)
    expect(publish).toHaveBeenCalledBefore(fetchSource)
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(saved)
    expect(fetchSource.mock.calls.map(([url]) => new URL(url).hostname)).toEqual([
      'gh-proxy.org', 'v4.gh-proxy.org', 'v6.gh-proxy.org', 'cdn.gh-proxy.org', 'proxy.gitwarp.top'
    ])
    for (const [url, init] of fetchSource.mock.calls) {
      expect(new URL(url).pathname).toBe('/https://raw.githubusercontent.com/Autumn-one/notify/main/ad.md')
      expect(init).toMatchObject({ credentials: 'omit', redirect: 'error', cache: 'no-store' })
    }
  })

  it('warms relative and reference images through mirrors and stores the whole snapshot', async() => {
    const markdown = '# New\n![logo](./logo.png) ![again][ref] ![external](https://example.org/a.jpg)\n\n[ref]: ./logo.png'
    const fetchSource = vi.fn(async(url: string) => url.includes('logo.png')
      ? new Response('bytes', { headers: { 'content-type': 'image/png' } })
      : new Response(markdown))
    await runAdvertisementCache(path, fetchSource, publish, controller.signal)
    expect(fetchSource).toHaveBeenCalledTimes(2)
    expect(fetchSource.mock.calls[1][0]).toContain('https://gh-proxy.org/https://raw.githubusercontent.com/Autumn-one/notify/main/logo.png')
    const value = JSON.parse(await readFile(path, 'utf8'))
    expect(value.images).toEqual({ './logo.png': 'data:image/png;base64,Ynl0ZXM=' })
    expect(value.expiresAt).toBeGreaterThan(Date.now() + 71 * hour)
    expect(publish).toHaveBeenCalledExactlyOnceWith(value)
  })

  it('discards expired or corrupt caches and withdraws a blank campaign', async() => {
    for (const data of ['{', 'null', JSON.stringify({ ...saved, expiresAt: Date.now() - 1 })]) {
      await writeFile(path, data)
      await runAdvertisementCache(path, null, publish, controller.signal)
    }
    expect(publish).not.toHaveBeenCalled()
    await writeFile(path, JSON.stringify(saved))
    await runAdvertisementCache(path, async() => new Response('  '), publish, controller.signal)
    expect(publish).toHaveBeenLastCalledWith(null)
    expect(JSON.parse(await readFile(path, 'utf8'))).toBeNull()
  })

  it('refreshes every six hours and stops on exit', async() => {
    vi.useFakeTimers()
    const fetchSource = vi.fn(async() => new Response(null, { status: 503 }))
    await runAdvertisementCache(path, fetchSource, publish, controller.signal)
    await vi.advanceTimersByTimeAsync(6 * hour - 1)
    expect(fetchSource).toHaveBeenCalledTimes(5)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetchSource).toHaveBeenCalledTimes(10)
    controller.abort()
    await vi.advanceTimersByTimeAsync(12 * hour)
    expect(fetchSource).toHaveBeenCalledTimes(10)
    expect(publish).not.toHaveBeenCalled()
  })
})

describe('offline advertisement rendering', () => {
  it('separates the title and final link from the list without losing inline formatting', () => {
    const markdown = '## Ai Debate\n- **First**\n- Second\n[官网地址](https://github.com/Autumn-one/ai-debate-doc)'
    const view = renderAdvertisement({ ...saved, markdown })
    expect(view?.title).toBe('Ai Debate')
    expect(view?.body).toContain('<strong>First</strong>')
    expect(view?.body).toContain('<li>Second')
    expect(view?.body).not.toContain('官网地址')
    expect(view?.link).toEqual({ label: '官网地址', href: 'https://github.com/Autumn-one/ai-debate-doc' })
  })

  it('never emits live images, raw HTML, or non-web links', () => {
    const images = { 'a.png': 'data:image/png;base64,YWJj', 'b.png': 'https://example.org/live' }
    const markdown = [
      '![ok](a.png) ![bad](b.png) ![alt](https://example.org/test)',
      '[unsafe](javascript:alert) [file](file:///tmp) [valid](https://example.org/) text',
      '<img src="https://example.org/live" onerror="fail()">'
    ].join('\n\n')
    const view = renderAdvertisement({ ...saved, markdown, images })
    expect(view?.body).toContain('src="data:image/png;base64,YWJj"')
    expect(view?.body).toContain('href="https://example.org/"')
    expect(view?.body).not.toMatch(/src="https|javascript:|file:|onerror/)
  })
})
