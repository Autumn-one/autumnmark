import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { mkdir, readFile, readdir, unlink } from 'node:fs/promises'
import path from 'node:path'
import writeFileAtomic from 'write-file-atomic'
import { bundledBases } from '@shared/localTheme'
import { themeCatalogBase } from '@shared/themeCatalog'
import { themeCssIssue } from '@shared/themeCss'
import { pluginId, type InstalledPlugin, type PluginCatalog, type PluginEntry, type PluginFile, type PluginOptions } from '@shared/themePlugin'
import { ThemeDonations } from '../preferences/themeDonations'
import type { FeaturedPack } from '@shared/featuredPack'

const MiB = 1024 * 1024
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex')
const validPath = (value: unknown): value is string => typeof value === 'string' && value.length <= 240 &&
  /^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(?:webp|png|svg|avif|ttf|woff2|ogg|js|json)$/i.test(value)
const mime: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', avif: 'image/avif',
  ttf: 'font/ttf', woff2: 'font/woff2', ogg: 'audio/ogg' }
const reference = /am-file\(([\w./-]+)\)/g
const string = (value: unknown, max = 80): value is string => typeof value === 'string' && !!value.trim() && value.length <= max
const color = (value: string) => /^#[a-f0-9]{6}$/i.test(value)
const positive = (v: number, limit: number) => Number.isSafeInteger(v) && v > 0 && v <= limit

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid theme plugin')
}

function verifyFile(file: PluginFile, limit = 8 * MiB) {
  check(file && validPath(file.path) && positive(file.bytes, limit) && /^[0-9a-f]{64}$/.test(file.sha256))
}

function verifyEntry(entry: PluginEntry) {
  check(entry && pluginId(entry.id) && !bundledBases.includes(entry.id) &&
    positive(entry.revision, Number.MAX_SAFE_INTEGER) && positive(entry.api, 1000) &&
    /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(entry.minAppVersion) && string(entry.name) && string(entry.author) &&
    typeof entry.dark === 'boolean' && color(entry.background) &&
    (entry.donationOnly === undefined || typeof entry.donationOnly === 'boolean') &&
    (entry.keywords === undefined || string(entry.keywords, 1024)))
  verifyFile(entry.manifest, MiB)
  verifyFile(entry.preview, 2 * MiB)
  check(entry.manifest.path === `plugins/${entry.id}/${entry.revision}/manifest.json` && /\.(?:webp|png)$/.test(entry.preview.path))
}

function supported(entry: PluginEntry, version: string) {
  const current = version.split('-')[0].split('.').map(Number)
  const difference = entry.minAppVersion.split('.').map((v, i) => current[i] - Number(v)).find(n => n !== 0)
  return entry.api === 1 && (difference === undefined || difference > 0)
}

interface Manifest {
  api: number
  id: string
  revision: number
  options: PluginOptions
  files: Record<string, PluginFile>
  styles: string[]
}

function validCss(text: string) {
  check(typeof text === 'string' && !/<\/style|https?:|@import/i.test(text) && !themeCssIssue(text))
}

function manifestOf(entry: PluginEntry, bytes: Buffer): Manifest {
  check(bytes.length === entry.manifest.bytes && hash(bytes) === entry.manifest.sha256)
  const data: Manifest = JSON.parse(bytes.toString())
  const { files, options, styles } = data
  check(data.api === 1 && data.id === entry.id && data.revision === entry.revision && options && typeof options === 'object')
  check(files && files['main.js'] && files['preview.png']?.sha256 === entry.preview.sha256 && Object.keys(files).length <= 512)
  let total = bytes.length
  for (const [key, file] of Object.entries(files)) {
    verifyFile(file)
    check(validPath(key) && path.extname(file.path) === path.extname(key) && (key === 'main.js' || mime[path.extname(key).slice(1)]))
    total += file.bytes
  }
  check(total <= 32 * MiB && Array.isArray(styles) && styles.length <= 64)
  for (const css of styles) {
    check(typeof css === 'string')
    validCss(css.replace(reference, (_, key: string) => {
      check(files[key] && /\.(?:webp|png|avif|svg|woff2|ttf)$/.test(key))
      return 'none'
    }))
  }
  const { cover, scene, samples, labels, gallery, link, reset, sidebar, cues } = options
  if (cover) {
    check(Array.isArray(cover.slots) && positive(cover.slots.length, 64))
    for (const { item, first, after } of cover.slots) {
      for (const rule of [item, first, after]) validCss(rule)
    }
    if (cover.lettering !== undefined) check(string(cover.lettering))
    if (cover.limit !== undefined) check(positive(cover.limit, 200))
    for (const rule of [cover.long, cover.vertical, cover.paper]) {
      if (rule !== undefined) validCss(rule)
    }
    if (cover.matches) {
      check(Array.isArray(cover.matches) && cover.matches.length <= 64)
      for (const match of cover.matches) {
        check(string(match.name))
        validCss(match.rule)
      }
    }
  }
  if (samples) check(string(samples.zh, 128000) && string(samples.en, 128000))
  if (labels) {
    for (const label of Object.values(labels)) {
      if (label.hint !== undefined) check(string(label.hint, 4096))
      if (label.compare !== undefined) check(string(label.compare))
      if (label.scores) {
        for (const [key, name] of Object.entries(label.scores)) {
          check(pluginId(key) && string(name) && files['themeAudio/sounds/' + key + '.ogg'])
        }
      }
      if (label.names) check(Object.values(label.names).every(v => string(v)))
    }
  }
  if (gallery !== undefined) check(gallery === 'replay' || gallery === 'compare')
  if (link !== undefined) check(pluginId(link))
  if (reset !== undefined) check(string(reset))
  if (sidebar !== undefined) check(Number.isFinite(sidebar) && sidebar >= 0 && sidebar <= 100)
  if (scene) {
    check(color(scene.primary) && color(scene.secondary))
    for (const sound of [scene.music, scene.ambient, scene.effects, 'paper', 'chime', ...Object.values(cues ?? {})]) {
      check(pluginId(sound) && files['themeAudio/sounds/' + sound + '.ogg'])
    }
  }
  return data
}

interface Copy {
  entry: PluginEntry
  manifest: Manifest
}
export type FetchPlugin = (url: string, options: RequestInit) => Promise<Response>

export class PluginStore {
  private readonly installed = new Map<string, Copy>()
  private operations = Promise.resolve()
  private checking?: Promise<PluginCatalog>
  private readonly blobs: string
  private readonly ledger: string
  private readonly cache: string

  constructor(
    private root: string,
    private version: string,
    private fetcher: FetchPlugin,
    private readonly donations = new ThemeDonations()
  ) {
    this.blobs = path.join(root, 'files')
    this.ledger = path.join(root, 'installed.json')
    this.cache = path.join(root, 'catalog.json')
    if (donations.enforcing) {
      try {
        if (statSync(this.cache).size <= MiB) donations.setPublished('plugin', this.parse(readFileSync(this.cache)))
      } catch {
        // The installed ledger remains authoritative if the catalog is absent or unreadable.
      }
    }
    let entries: PluginEntry[]
    try {
      entries = JSON.parse(readFileSync(this.ledger, 'utf8'))
      check(Array.isArray(entries))
    } catch {
      return
    }
    for (const entry of entries) {
      try {
        verifyEntry(entry)
        if (!supported(entry, version)) continue
        const manifest = manifestOf(entry, readFileSync(path.join(this.blobs, entry.manifest.sha256)))
        this.installed.set(entry.id, { entry, manifest })
      } catch {
        // One damaged installation must not hide other themes at startup.
      }
    }
    donations.setInstalled(this.list())
  }

  list(): InstalledPlugin[] {
    return [...this.installed.values()].map(({ entry, manifest }) => ({ ...entry, options: manifest.options }))
  }

  has(id: string) {
    return this.installed.has(id)
  }

  private async request(file: string, max: number) {
    const response = await this.fetcher(themeCatalogBase + file, {
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20000), cache: 'no-store'
    })
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      throw new Error('Plugin unavailable')
    }
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    try {
      for (;;) {
        const part = await reader.read()
        if (part.done) return Buffer.concat(chunks, size)
        size += part.value.length
        check(size <= max)
        chunks.push(part.value)
      }
    } finally {
      await reader.cancel().catch(() => {})
    }
  }

  private parse(data: Buffer) {
    check(data.length <= MiB)
    const { version, plugins } = JSON.parse(data.toString())
    check(version === 1 && Array.isArray(plugins) && plugins.length <= 500)
    const seen = new Set<string>()
    return plugins.map((entry: PluginEntry) => {
      verifyEntry(entry)
      check(!seen.has(entry.id))
      seen.add(entry.id)
      return { ...entry, compatible: supported(entry, this.version) }
    })
  }

  async catalog(): Promise<PluginCatalog> {
    // A thumbnail may already be saving an older snapshot when the user requests a refresh.
    if (this.checking) await this.checking
    return this.sharedCatalog()
  }

  private sharedCatalog(): Promise<PluginCatalog> {
    if (!this.checking) {
      this.checking = this.refresh().then(result => {
        if (result.status !== 'unavailable') this.donations.setPublished('plugin', result.plugins)
        return result
      }).finally(() => { this.checking = undefined })
    }
    return this.checking
  }

  private async refresh(): Promise<PluginCatalog> {
    try {
      const bytes = await this.request('plugins.json', MiB)
      const plugins = this.parse(bytes)
      await mkdir(this.root, { recursive: true })
      await writeFileAtomic(this.cache, bytes)
      return { plugins, status: 'ready' }
    } catch {
      try {
        return { plugins: this.parse(await readFile(this.cache)), status: 'cached' }
      } catch {
        return { plugins: [], status: 'unavailable' }
      }
    }
  }

  private async current(id: string, revision: number) {
    check(pluginId(id) && positive(revision, Number.MAX_SAFE_INTEGER))
    const catalog = await this.sharedCatalog()
    const item = catalog.plugins.find(plugin => plugin.id === id)
    check(catalog.status === 'ready' && item?.compatible && item.revision === revision)
    return item
  }

  private async bytes(file: PluginFile, download = false) {
    const target = path.join(this.blobs, file.sha256)
    const cached = await readFile(target).catch(() => undefined)
    if (cached?.length === file.bytes && hash(cached) === file.sha256) return cached
    check(download)
    const bytes = await this.request(file.path, file.bytes)
    check(bytes.length === file.bytes && hash(bytes) === file.sha256)
    await writeFileAtomic(target, bytes)
    return bytes
  }

  hasRevision(id: string, revision: number): boolean {
    return this.installed.get(id)?.entry.revision === revision && Number.isSafeInteger(revision)
  }

  async preview(id: string, revision: number) {
    const installed = this.installed.get(id)
    if (installed?.entry.revision === revision) return this.uri(installed.entry.preview)
    const { preview } = await this.current(id, revision)
    const bytes = await this.request(preview.path, preview.bytes)
    check(hash(bytes) === preview.sha256 && bytes.length === preview.bytes)
    return 'data:image/' + path.extname(preview.path).slice(1) + ';base64,' + bytes.toString('base64')
  }

  // Only the ledger publishes a revision. Garbage collection and installs share this queue.
  change(id: string, revision?: number, guard?: () => void): Promise<void> {
    const commit = this.operations.then(async() => {
      check(pluginId(id))
      const next = new Map(this.installed)
      if (revision === undefined) {
        check(next.has(id))
        next.delete(id)
      } else {
        guard?.()
        const entry = await this.current(id, revision)
        this.donations.requirePlugin(entry)
        const previous = next.get(id)
        check(!previous || previous.entry.revision < revision)
        await mkdir(this.blobs, { recursive: true })
        const manifest = manifestOf(entry, await this.bytes(entry.manifest, true))
        const queue = Object.values(manifest.files)
        const worker = async() => {
          for (;;) {
            const file = queue.pop()
            if (!file) return
            guard?.()
            await this.bytes(file, true)
          }
        }
        const results = await Promise.allSettled(Array.from({ length: 6 }, worker))
        check(results.every(r => r.status === 'fulfilled'))
        const latest = await this.current(id, revision)
        this.donations.requirePlugin(latest)
        check(latest.manifest.sha256 === entry.manifest.sha256)
        next.set(id, { entry: latest, manifest })
      }
      guard?.()
      await writeFileAtomic(this.ledger, JSON.stringify([...next.values()].map(copy => copy.entry)))
      this.installed.clear()
      for (const [key, value] of next) this.installed.set(key, value)
      this.donations.setInstalled(this.list())
    }).finally(async() => {
      const used = new Set<string>()
      for (const { entry, manifest } of this.installed.values()) {
        used.add(entry.manifest.sha256)
        for (const file of Object.values(manifest.files)) used.add(file.sha256)
      }
      for (const key of await readdir(this.blobs).catch(() => [])) {
        if (/^[0-9a-f]{64}$/.test(key) && !used.has(key)) {
          await unlink(path.join(this.blobs, key)).catch(() => {})
        }
      }
    })
    this.operations = commit.catch(() => {})
    return commit
  }

  private async uri(file: PluginFile) {
    const bytes = await this.bytes(file)
    return 'data:' + mime[path.extname(file.path).slice(1)] + ';base64,' + bytes.toString('base64')
  }

  async sound(id: string, name: string) {
    this.donations.requirePlugin({ id })
    const file = this.installed.get(id)?.manifest.files['themeAudio/sounds/' + name + '.ogg']
    check(pluginId(name) && file)
    const audio = await this.uri(file)
    this.donations.requirePlugin({ id })
    return audio
  }

  async pack(id: string): Promise<FeaturedPack> {
    this.donations.requirePlugin({ id })
    const copy = this.installed.get(id)
    check(copy)
    const { files, styles } = copy.manifest
    const media: Record<string, string> = {}
    await Promise.all(Object.entries(files).map(async([key, file]) => {
      if (key === 'main.js' || key.endsWith('.ogg')) return
      media[key] = await this.uri(file)
    }))
    this.donations.requirePlugin(copy.entry)
    return { revision: copy.entry.revision, css: styles.join('\n'), media }
  }

  async script(id: string, revision: number) {
    this.donations.requirePlugin({ id })
    const copy = this.installed.get(id)
    check(copy && copy.entry.revision === revision)
    return (await this.bytes(copy.manifest.files['main.js'])).toString()
  }
}
