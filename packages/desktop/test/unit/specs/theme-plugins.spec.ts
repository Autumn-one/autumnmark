import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getThemeBackgroundColor, isDarkThemeId } from 'common/theme'
import { localThemeList, themeBases } from '@shared/localTheme'
import { setThemePlugins, type PluginEntry } from '@shared/themePlugin'
import { DONATION_THEME_ACCESS_DENIED, ThemeDonations } from '../../../src/main/preferences/themeDonations'
import { PluginStore } from '../../../src/main/ipc/pluginStore'

let folder: string
beforeEach(async() => {
  folder = await mkdtemp(path.join(tmpdir(), 'plugin-cache-'))
})
afterEach(async() => {
  setThemePlugins({ installed: [], missing: [] })
  await rm(folder, { recursive: true, force: true })
})

function fixture() {
  const files = new Map<string, string>()
  let published: PluginEntry[] = []
  const file = (path: string, data: string) => {
    files.set(path, data)
    return { path, bytes: Buffer.byteLength(data), sha256: createHash('sha256').update(data).digest('hex') }
  }
  const publish = (id = 'test-comet', revision = 1, css = ':root { --paper: am-file(ink.webp) }') => {
    const root = `plugins/${id}/${revision}/`
    const preview = file('shared/preview.png', 'preview')
    const asset = file('shared/ink.webp', 'paper')
    const script = file(root + 'main.js', 'const version = ' + revision)
    const sound = file('shared/bell.ogg', 'bell')
    const manifest = file(root + 'manifest.json', JSON.stringify({
      id, revision, api: 1, options: { writing: true }, styles: [css],
      files: { 'main.js': script, 'preview.png': preview, 'ink.webp': asset, 'themeAudio/sounds/bell.ogg': sound }
    }))
    const entry = { id, revision, api: 1, minAppVersion: '0.3.2', name: 'Comet', author: 'Studio',
      dark: true, background: '#012345', preview, manifest }
    published = [...published.filter(item => item.id !== id), entry]
    return entry
  }
  const fetch = vi.fn(async(url: string) => {
    const file = url.split('/main/')[1]
    if (file === 'plugins.json') return Response.json({ version: 1, plugins: published })
    return new Response(files.get(file), { status: files.has(file) ? 200 : 404 })
  })
  return {
    store: new PluginStore(folder, '0.4.0', fetch), files, fetch, publish,
    delist: () => { published = [] }
  }
}

it('does not persist static previews and only publishes complete, verified revisions', async() => {
  const { store, publish, files } = fixture()
  const { id } = publish()
  await expect(store.preview(id, 1)).resolves.toMatch(/^data:image/)
  expect(store.list()).toEqual([])
  await expect(readFile(path.join(folder, 'installed.json'))).rejects.toThrow()
  await store.change(id, 1)
  publish(id, 2)
  files.set('plugins/test-comet/2/main.js', 'unverified')
  await expect(store.change(id, 2)).rejects.toThrow()
  expect(await store.script(id, 1)).toContain('version = 1')
  publish(id, 2)
  await store.change(id, 2)
  expect((await store.pack(id)).revision).toBe(2)
  await expect(store.script(id, 1)).rejects.toThrow()
})

it('keeps installed themes offline after delisting and collects only unreferenced files', async() => {
  const { store, publish, fetch, delist } = fixture()
  const one = publish()
  const two = publish('test-orbit')
  await Promise.all([store.change(one.id, 1), store.change(two.id, 1)])
  publish(one.id, 2)
  delist()
  await expect(store.change(one.id, 2)).rejects.toThrow()
  const unavailable = vi.fn(async() => { throw new Error('Offline') })
  const offline = new PluginStore(folder, '0.4.0', unavailable)
  expect((await offline.pack(one.id)).media['ink.webp']).toContain('data:image/webp')
  expect(await offline.sound(one.id, 'bell')).toContain('data:audio/ogg')
  expect(await offline.script(one.id, 1)).toContain('version = 1')
  expect(unavailable).not.toHaveBeenCalled()
  await offline.change(one.id)
  expect(await offline.script(two.id, 1)).toContain('version = 1')
  await offline.change(two.id)
  await expect(readFile(path.join(folder, 'files', two.preview.sha256))).rejects.toThrow()
  const before = fetch.mock.calls.length
  await expect(store.change('another', 1)).rejects.toThrow()
  expect(fetch.mock.calls.length).toBeGreaterThan(before)
})

it('shares simultaneous thumbnail requests but starts a fresh catalog read for the picker', async() => {
  const { store, fetch, publish } = fixture()
  const { id } = publish()
  const first = store.preview(id, 1)
  const second = store.preview(id, 1)
  publish(id, 2)
  const [catalog] = await Promise.all([store.catalog(), first, second])
  expect(catalog.plugins).toMatchObject([{ id, revision: 2 }])
  expect(fetch.mock.calls.filter(([url]) => url.endsWith('/plugins.json'))).toHaveLength(2)
})

it('never installs or previews from cached catalog data', async() => {
  const { store, publish } = fixture()
  const { id } = publish()
  expect((await store.catalog()).status).toBe('ready')
  const offline = new PluginStore(folder, '0.4.0', async() => new Response(null, { status: 503 }))
  expect((await offline.catalog()).status).toBe('cached')
  await expect(offline.change(id, 1)).rejects.toThrow()
  await expect(offline.preview(id, 1)).rejects.toThrow()
})

it.each(['body{color:red}</style>', 'body{background:url(https://example.org)}', '@import "other";',
  'body{background:am-file(missing.svg)}'])('rejects unsafe and undeclared styles %s', async css => {
  const { store, publish } = fixture()
  publish('test-comet', 1, css)
  await expect(store.change('test-comet', 1)).rejects.toThrow()
  expect(store.list()).toHaveLength(0)
})

it('enforces paths, limits, version gates and built-in ownership', async() => {
  const { store, publish } = fixture()
  const entry = publish()
  entry.preview.path = '../outside.png'
  expect((await store.catalog()).status).toBe('unavailable')
  const large = publish()
  large.manifest.bytes = 2 ** 21
  expect((await store.catalog()).status).toBe('unavailable')
  const future = publish()
  future.minAppVersion = '42.0.1'
  await expect(store.change(future.id, 1)).rejects.toThrow()
  future.minAppVersion = '0.1.0'
  future.api = 99
  await expect(store.change(future.id, 1)).rejects.toThrow()
  publish('nord')
  await expect(store.change('nord', 1)).rejects.toThrow()
})

it('preserves local copies when their base becomes unavailable and restores the exact palette on installation', async() => {
  const { store, publish } = fixture()
  const { id } = publish()
  const local = { version: 1, id: 'local:' + id + ':12345678-1234-4567-8234-123456789012',
    base: id, name: 'Draft', experience: id, values: {} }
  setThemePlugins({ installed: [], missing: [{ id, dark: true }] })
  expect(localThemeList([local])).toEqual([local])
  expect(themeBases).not.toContain(id)
  await store.change(id, 1)
  setThemePlugins({ installed: store.list(), missing: [] })
  expect(themeBases).toContain(id)
  expect(isDarkThemeId(local.id)).toBe(true)
  expect(getThemeBackgroundColor(local.id)).toBe('#012345')
})

it('keeps the catalog and static preview available but gates per-plugin installs and offline resources', async() => {
  const { store, publish, fetch } = fixture()
  const plugin = publish()
  Object.assign(plugin, { donationOnly: true })
  const other = publish('other')
  const donations = new ThemeDonations('non-donor')
  const restricted = new PluginStore(folder, '0.4.0', fetch, donations)
  expect((await restricted.catalog()).plugins).toMatchObject([plugin, other])
  await expect(restricted.preview(plugin.id, 1)).resolves.toMatch(/^data:image/)
  await expect(restricted.change(plugin.id, 1)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  await store.change(plugin.id, 1)
  await store.change(other.id, 1)
  const offline = new PluginStore(folder, '0.4.0', fetch, new ThemeDonations('non-donor'))
  expect(offline.list().find(item => item.id === plugin.id)?.donationOnly).toBe(true)
  await expect(offline.preview(plugin.id, 1)).resolves.toMatch(/^data:image/)
  await expect(offline.script(plugin.id, 1)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  await expect(offline.pack(plugin.id)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  await expect(offline.sound(plugin.id, 'bell')).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  await expect(offline.pack(other.id)).resolves.toMatchObject({ revision: 1 })
  await offline.change(plugin.id)
  expect(offline.has(plugin.id)).toBe(false)
})

it('blocks a newly restricted installed plugin when a fresh catalog is received', async() => {
  const { publish, fetch } = fixture()
  const donations = new ThemeDonations('non-donor')
  const store = new PluginStore(folder, '0.4.0', fetch, donations)
  const plugin = publish()
  await store.change(plugin.id, 1)
  const changed = vi.fn()
  donations.onChange = changed
  Object.assign(publish(plugin.id, 2), { donationOnly: true })
  await store.catalog()
  expect(changed).toHaveBeenCalledTimes(1)
  await expect(store.pack(plugin.id)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  await expect(store.change(plugin.id, 2)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  const restored = new PluginStore(folder, '0.4.0', fetch, new ThemeDonations('non-donor'))
  await expect(restored.script(plugin.id, 1)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
})
