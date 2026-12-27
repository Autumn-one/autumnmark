import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { featuredIndex } from '../../../../../scripts/featured-themes'
import { FeaturedThemes } from '../../../src/main/ipc/featuredThemes'
import { embedFeaturedMedia, type FeaturedIndex } from '@shared/featuredPack'
import bundled from '../../../featured-themes.json'

const root = path.resolve(__dirname, '../../../src/renderer/src')
const id = 'bleach'
const file = 'assets/themes/bleach.theme.css'
const sha = (source: string) => createHash('sha256').update(source).digest('hex')
let cache: string

beforeEach(async() => {
  cache = await mkdtemp(path.join(tmpdir(), 'autumnmark-featured-'))
})
afterEach(async() => {
  await rm(cache, { recursive: true, force: true })
})

function server() {
  const index: FeaturedIndex = structuredClone(bundled)
  const overrides = new Map<string, string>()
  const fetcher = vi.fn(async(url: string) => {
    if (url.endsWith('/featured-themes.json')) return Response.json(index)
    const name = url.split('/src/renderer/src/')[1]
    const source = overrides.get(name) ?? new Uint8Array(await readFile(path.join(root, name)))
    return new Response(source)
  })
  return { index, overrides, fetcher, themes: new FeaturedThemes(cache, fetcher) }
}

it('matches the shipped files and scene assignments (run pnpm themes:index after changing assets)', () => {
  expect(featuredIndex(root, bundled)).toEqual(bundled)
})

it.each(Object.keys(bundled.themes))('keeps packaged styles, covers and motion sprites separate for %s', async name => {
  const themes = new FeaturedThemes(cache, vi.fn(), root)
  const pack = await themes.load(name)
  expect(pack.css).not.toBe('')
  if (name === 'shanks') {
    for (const asset of ['shanks/crew.svg', 'shanks/sea.webp', 'shanks/wing.webp', 'shanks/kamusari.webp',
      'shanks/title.webp', 'themeInteraction/shanks/wave.webp']) {
      expect(pack.media[asset]).toMatch(/^data:image\//)
    }
  }
  if (name === 'youji') {
    expect(pack.media['youji/seal.webp']).toMatch(/^data:image\/webp/)
    for (const key of ['plumes', 'seals', 'sunbird', 'mirror']) {
      expect(pack.media['themeInteraction/youji/' + key + '.webp']).toMatch(/^data:image\/webp/)
    }
    expect(embedFeaturedMedia(pack.css, pack.media)).not.toContain('?inline')
  }
  if (name === 'gear-fourth') {
    for (const pose of ['charge', 'strike', 'palm']) {
      expect(pack.media['themeInteraction/gearFourth/' + pose + '.webp']).toMatch(/^data:image\/webp;base64,/)
    }
    expect(embedFeaturedMedia(pack.css, pack.media)).toContain('data:font/woff2')
  }
  if (name === 'moon-lions') {
    for (const sheet of ['techniques', 'portrait', 'script', 'sight', 'return']) {
      expect(pack.media['themeInteraction/moonLions/' + sheet + '.webp']).toMatch(/^data:image\/webp;base64,/)
    }
    expect(embedFeaturedMedia(pack.css, pack.media)).toContain('data:font/woff2')
  }
  if (name === 'seven-gods') {
    expect(pack.media['themeInteraction/sevenGods/battle.webp']).toMatch(/^data:image\/webp;base64,/)
    const clips = await Promise.all(['skyfall', 'altar', 'shatter'].map(track => themes.track(name, track)))
    for (const clip of clips) expect(clip).toMatch(/^data:audio\/ogg;base64,/)
    expect(new Set(clips).size).toBe(3)
  }
  if (name === 'huang-tiandi') {
    for (const sheet of ['blade', 'power', 'relic']) {
      expect(pack.media['themeInteraction/huang/' + sheet + '.webp']).toMatch(/^data:image\/webp;base64,/)
    }
  }
  if (name === 'xianni-moon') {
    for (const sheet of ['relics', 'energy', 'landscape']) {
      expect(pack.media['themeInteraction/moon/' + sheet + '.webp']).toMatch(/^data:image\/webp;base64,/)
    }
  }
  if (name === 'xianni-danxin') {
    expect(pack.media['themeInteraction/danxin/atlas.webp']).toMatch(/^data:image\/webp;base64,/)
    expect(pack.media['xianni-danxin.webp']).toBeTruthy()
  }
  if (name === 'willow-god') {
    for (const sheet of ['touch', 'power', 'flow', 'writing']) {
      expect(pack.media['themeInteraction/willow/' + sheet + '.webp']).toMatch(/^data:image\/webp;base64,/)
    }
  }
  if (name === 'dorothy') {
    const sheets = ['cast', 'guardian', 'trails'].map(key => pack.media['themeInteraction/dorothy/' + key + '.webp'])
    for (const sheet of sheets) expect(sheet).toMatch(/^data:image\/webp;base64,/)
    expect(new Set(sheets).size).toBe(3)
  }
  if (name === 'kimimaro') {
    expect(pack.media['kimimaro/willow.webp']).toBeTruthy()
    expect(pack.media['themeMotion/kimimaro/willow.webp']).toBeTruthy()
    expect(pack.media['themeMotion/kimimaro/willow.webp']).not.toBe(pack.media['kimimaro/willow.webp'])
  }
}, 30000)

it('rejects remote style rules with external resources before switching versions', async() => {
  const { themes, index, overrides } = server()
  const old = await themes.load(id)
  const next = index.themes[id]
  const css = 'body { background: url(https://example.org/pixel) }'
  next.revision++
  next.files[file] = sha(css)
  overrides.set(file, css)
  await themes.status(true)
  await expect(themes.load(id, next.revision)).rejects.toThrow(/Invalid featured theme CSS/)
  expect((await themes.load(id)).css).toBe(old.css)
})

it('does not fetch packs on listing, coalesces concurrent requests and works offline after restart', async() => {
  const { themes, fetcher } = server()
  expect((await themes.status(false)).installed).toEqual({})
  expect(fetcher).not.toHaveBeenCalled()
  const [first, second] = await Promise.all([themes.load(id), themes.load(id)])
  expect(second).toBe(first)
  expect(fetcher).toHaveBeenCalledTimes(1 + Object.keys(bundled.themes[id].files).length)
  expect(embedFeaturedMedia(first.css, first.media)).toContain('data:image/webp;base64,')
  expect(first.media['themeCovers/art/bleach-2.webp']).toBeTruthy()
  expect(first.media['anime/brush.woff2']).toContain('data:font/woff2')
  const offline = vi.fn(async() => { throw new Error('Offline') })
  const restart = new FeaturedThemes(cache, offline)
  expect((await restart.load(id)).revision).toEqual(first.revision)
  expect(await restart.track(id, 'midnight')).toMatch(/^data:audio\/ogg;base64,/)
  expect(offline).not.toHaveBeenCalled()
  expect((await restart.status(true)).offline).toBe(true)
})

it('keeps the active revision until an explicit verified update and reuses unchanged files', async() => {
  const { themes, fetcher, index, overrides } = server()
  const old = await themes.load(id)
  const next = index.themes[id]
  const css = old.css + '\n:root { --themeColor: red }'
  next.revision++
  next.files[file] = sha(css)
  fetcher.mockClear()
  expect((await themes.status(true)).updates).toEqual({ [id]: next.revision })
  expect((await themes.load(id)).css).toBe(old.css)
  expect(fetcher).toHaveBeenCalledTimes(1)
  await expect(themes.load(id, next.revision + 1)).rejects.toThrow()
  await expect(themes.load(id, next.revision)).rejects.toThrow(/checksum/)
  expect((await themes.load(id)).css).toBe(old.css)
  overrides.set(file, css)
  fetcher.mockClear()
  expect((await themes.load(id, next.revision)).css).toBe(css)
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect((await themes.status(false)).updates).toEqual({})
  expect((await new FeaturedThemes(cache, fetcher).load(id)).css).toBe(css)
})

it('rejects unlisted files, refuses oversized downloads and repairs corrupt content', async() => {
  const { themes, index, overrides } = server()
  await expect(themes.load('../settings')).rejects.toThrow()
  await expect(themes.load('__proto__')).rejects.toThrow()
  overrides.set(file, 'x'.repeat(2 * 1024 * 1024 + 1))
  await expect(themes.load(id)).rejects.toThrow(/too large/)
  overrides.clear()
  const old = await themes.load(id)
  await writeFile(path.join(cache, index.themes[id].files[file]), 'bad')
  expect((await themes.load(id)).css).toBe(old.css)
  index.themes[id].revision++
  index.themes[id].files['../bad'] = sha('bad')
  expect((await themes.status(true)).updates).toEqual({})
})
