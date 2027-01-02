import { createHash } from 'node:crypto'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it, vi } from 'vitest'
import { DONATION_THEME_ACCESS_DENIED, ThemeDonations } from '../../../src/main/preferences/themeDonations'
import { ThemeCatalogDownload } from '../../../src/main/ipc/themeCatalogDownload'
import { parseThemeCatalog, themeCatalogBase } from '../../../src/shared/themeCatalog'

const file = JSON.stringify({
  version: 1,
  id: 'local:nord:12345678-1234-4567-8234-123456789012',
  name: 'Evening Paper',
  base: 'nord',
  values: { accent: '#aabbcc' }
})
const entry = {
  id: 'author/evening-paper',
  name: 'Evening Paper',
  author: 'Author',
  base: 'nord',
  revision: 1,
  path: 'themes/evening-paper/1/theme.theme.json',
  sha256: createHash('sha256').update(file).digest('hex')
}

it('rejects catalog paths outside the official project, duplicate IDs and non-image previews', () => {
  for (const patch of [
    { path: 'https://example.com/theme.theme.json' },
    { path: '../outside.theme.json' },
    { preview: 'themes/preview.svg' }
  ]) {
    expect(() => parseThemeCatalog({ version: 1, themes: [{ ...entry, ...patch }] })).toThrow()
  }
  expect(() => parseThemeCatalog({ version: 1, themes: [entry, entry] })).toThrow()
})

it('verifies downloaded themes and keeps the last valid catalog across restarts', async() => {
  const directory = await mkdtemp(path.join(tmpdir(), 'autumnmark-catalog-'))
  const cache = path.join(directory, 'catalog.json')
  try {
    const newer = { ...entry, id: 'newer-theme', minAppVersion: '2.0.0' }
    const fetcher = vi.fn(async(url: string) => url.endsWith('/catalog.json')
      ? Response.json({ version: 1, themes: [entry, newer] })
      : new Response(file))
    const catalog = new ThemeCatalogDownload(cache, '0.24.0-preview.1', fetcher)
    const snapshot = await catalog.list(false)
    expect(snapshot).toMatchObject({ status: 'ready', themes: [{ compatible: true }, { compatible: false }] })
    const [preview, install] = await Promise.all([catalog.download(entry), catalog.download(entry)])
    expect(preview).toMatchObject({ name: entry.name, base: entry.base })
    expect(install).toEqual(preview)
    expect(fetcher).toHaveBeenCalledWith(themeCatalogBase + entry.path, expect.objectContaining({ redirect: 'error' }))
    expect(fetcher).toHaveBeenCalledTimes(2)
    await expect(catalog.download({ ...entry, sha256: '0'.repeat(64) })).rejects.toThrow('checksum')

    const offline = new ThemeCatalogDownload(cache, '0.24.0', async() => new Response('', { status: 503 }))
    await expect(offline.list(false)).resolves.toMatchObject({ status: 'cached', themes: snapshot.themes })
  } finally {
    await rm(cache, { force: true })
    await rmdir(directory)
  }
})

it('keeps optional donation flags in the offline catalog without suppressing free listings', async() => {
  const directory = await mkdtemp(path.join(tmpdir(), 'autumnmark-catalog-rules-'))
  const cache = path.join(directory, 'catalog.json')
  const marked = { ...entry, donationOnly: true }
  const free = { ...entry, id: 'author/plain' }
  const fetcher = vi.fn(async(url: string) => url.endsWith('/catalog.json')
    ? Response.json({ version: 1, themes: [marked, free] })
    : new Response(file))
  try {
    const open = new ThemeCatalogDownload(cache, '1.0.0', fetcher)
    expect((await open.list(false)).themes).toMatchObject([marked, free])
    expect(await open.download(marked)).toMatchObject({ name: entry.name })
    const donations = new ThemeDonations('non-donor')
    const restricted = new ThemeCatalogDownload(cache, '1.0.0', fetcher, donations)
    expect(donations.blocked('catalog', entry.id)).toBe(true)
    await expect(restricted.download(free)).resolves.toMatchObject({ name: entry.name })
    await expect(restricted.download(entry)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
    await expect(restricted.soundPack(marked)).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(() => parseThemeCatalog({ version: 1, themes: [{ ...entry, donationOnly: 'true' }] })).toThrow()
  } finally {
    await rm(directory, { force: true, recursive: true })
  }
})

it('checks both the published base and the experience inside a downloaded theme', async() => {
  const bytes = JSON.stringify({ ...JSON.parse(file), experience: 'airmail' })
  const fetcher = vi.fn(async() => new Response(bytes))
  const policy = new ThemeDonations('non-donor', { builtin: ['airmail'] })
  const catalog = new ThemeCatalogDownload('unused', '1.0.0', fetcher, policy)
  await expect(catalog.download({ ...entry, base: 'airmail' })).rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  expect(fetcher).not.toHaveBeenCalled()
  await expect(catalog.download({ ...entry, sha256: createHash('sha256').update(bytes).digest('hex') }))
    .rejects.toThrow(DONATION_THEME_ACCESS_DENIED)
  expect(fetcher).toHaveBeenCalledTimes(1)
})
