import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import writeFileAtomic from 'write-file-atomic'
import bundled from '../../../featured-themes.json'
import { embedFeaturedMedia, type FeaturedIndex, type FeaturedPack, type FeaturedRelease, type FeaturedStatus } from '@shared/featuredPack'
import { themeCssIssue } from '@shared/themeCss'

const base = 'https://raw.githubusercontent.com/Autumn-one/autumnmark/develop/packages/desktop/'
const index: FeaturedIndex = bundled
const mime: Record<string, string> = {
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ogg': 'audio/ogg'
}

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

// The app owns the file list. A layout change that needs new paths requires a matching app build.
function compatible(value: unknown, original: FeaturedRelease): value is FeaturedRelease {
  if (!value || typeof value !== 'object') return false
  const { revision, files } = value as FeaturedRelease
  return Number.isSafeInteger(revision) && revision > 0 && !!files && typeof files === 'object' &&
    Object.keys(original.files).length === Object.keys(files).length &&
    Object.keys(original.files).every(file => typeof files[file] === 'string' && /^[a-f0-9]{64}$/.test(files[file]))
}

export class FeaturedThemes {
  private remote?: FeaturedIndex
  private checking?: Promise<void>
  private checkedAt = 0
  private offline = false
  private readonly pending = new Map<string, Promise<FeaturedPack>>()
  private readonly transfers = new Map<string, Promise<Buffer>>()

  constructor(
    private readonly cache: string,
    private readonly fetcher: (url: string, options: RequestInit) => Promise<Response>,
    private readonly source?: string,
    private readonly stored?: (id: string, revision: number, updated: boolean) => void
  ) {}

  private async request(file: string, limit: number) {
    const response = await this.fetcher(base + file, {
      credentials: 'omit', redirect: 'error', cache: 'no-cache', signal: AbortSignal.timeout(15000)
    })
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      throw new Error('Featured theme unavailable')
    }
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return Buffer.concat(chunks, size)
        size += value.length
        if (size > limit) throw new Error('Featured theme file too large')
        chunks.push(value)
      }
    } finally {
      await reader.cancel().catch(() => {})
    }
  }

  private check(refresh: boolean): Promise<void> {
    if (this.source) return Promise.resolve()
    if (this.checking) return this.checking
    if (!refresh && this.checkedAt && Date.now() - this.checkedAt < 60 * 60_000) return Promise.resolve()
    this.checking = this.request('featured-themes.json', 512 * 1024).then(bytes => {
      const data: FeaturedIndex = JSON.parse(bytes.toString())
      if (data?.version !== index.version || !data.themes || typeof data.themes !== 'object') {
        throw new Error('Unsupported featured theme catalog')
      }
      this.remote = data
      this.offline = false
    }).catch(() => {
      this.offline = true
    }).finally(() => {
      this.checkedAt = Date.now()
      this.checking = undefined
    })
    return this.checking
  }

  private latest(id: string): FeaturedRelease {
    const original = index.themes[id]
    const candidate = this.remote?.themes[id]
    return compatible(candidate, original) && candidate.revision > original.revision ? candidate : original
  }

  private async installed(id: string): Promise<FeaturedRelease | undefined> {
    try {
      const data: unknown = JSON.parse(await readFile(path.join(this.cache, id + '.json'), 'utf8'))
      if (compatible(data, index.themes[id])) return data
    } catch {
      // A first download has no committed version.
    }
  }

  async status(refresh: boolean): Promise<FeaturedStatus> {
    const installed: Record<string, number> = {}
    const updates: Record<string, number> = {}
    await Promise.all(Object.keys(index.themes).map(async id => {
      const release = await this.installed(id)
      if (release) installed[id] = release.revision
    }))
    if (refresh || Object.keys(installed).length) await this.check(refresh)
    for (const [id, revision] of Object.entries(installed)) {
      const latest = this.latest(id)
      if (latest.revision > revision) updates[id] = latest.revision
    }
    return { installed, updates, offline: this.offline }
  }

  private async read(file: string, hash: string): Promise<Buffer> {
    const target = path.join(this.cache, hash)
    const cached = await readFile(target).catch(() => undefined)
    if (cached && digest(cached) === hash) return cached
    const raw = this.source ? await readFile(path.join(this.source, file))
      : await this.request('src/renderer/src/' + file, 2 * 1024 * 1024)
    const bytes = /\.(css|svg)$/.test(file) ? Buffer.from(raw.toString().replaceAll('\r\n', '\n')) : raw
    if (digest(bytes) !== hash) throw new Error('Featured theme checksum mismatch')
    await writeFileAtomic(target, bytes)
    return bytes
  }

  private asset(file: string, hash: string): Promise<Buffer> {
    const pending = this.transfers.get(hash)
    if (pending) return pending
    const task = this.read(file, hash).finally(() => this.transfers.delete(hash))
    this.transfers.set(hash, task)
    return task
  }

  async track(id: string, name: string): Promise<string> {
    if (typeof id !== 'string' || !Object.hasOwn(index.themes, id) || typeof name !== 'string' || !/^[a-z]+$/.test(name)) throw new Error('Invalid track')
    const file = 'themeAudio/sounds/' + name + '.ogg'
    const local = await this.installed(id)
    if (!local) await this.load(id)
    const owner = Object.values(index.themes).find(theme => Object.hasOwn(theme.files, file))
    if (!owner) throw new Error('Unknown track')
    const bytes = await this.asset(file, local?.files[file] ?? this.latest(id).files[file] ?? owner.files[file])
    return 'data:audio/ogg;base64,' + bytes.toString('base64')
  }

  async load(id: string, update?: number): Promise<FeaturedPack> {
    if (typeof id !== 'string' || !Object.hasOwn(index.themes, id)) throw new Error('Invalid featured theme')
    const current = this.pending.get(id)
    if (current) {
      const pack = await current
      if (!update || pack.revision === update) return pack
      return this.load(id, update)
    }
    const task = this.prepare(id, update).finally(() => this.pending.delete(id))
    this.pending.set(id, task)
    return task
  }

  private async prepare(id: string, update?: number): Promise<FeaturedPack> {
    const local = await this.installed(id)
    if (!local || update !== undefined) await this.check(false)
    const latest = this.latest(id)
    if (update !== undefined && (!local || update !== latest.revision || update <= local.revision)) {
      throw new Error('Featured theme update changed')
    }
    const release = update === undefined && local ? local : latest
    const pack: FeaturedPack = { revision: release.revision, css: '', media: {} }
    await mkdir(this.cache, { recursive: true })
    const entries = Object.entries(release.files)
    const worker = async() => {
      for (;;) {
        const entry = entries.shift()
        if (!entry) return
        const [file, hash] = entry
        const bytes = await this.asset(file, hash)
        if (file.endsWith('.css')) {
          pack.css = bytes.toString('utf8')
        } else if (!file.endsWith('.ogg')) {
          const name = file.replace(/^assets\/themes\//, '')
          pack.media[name] = 'data:' + mime[path.extname(file)] + ';base64,' + bytes.toString('base64')
        }
      }
    }
    const results = await Promise.allSettled(Array.from({ length: 5 }, worker))
    const failed = results.find(result => result.status === 'rejected')
    if (failed) throw failed.reason
    const css = embedFeaturedMedia(pack.css).replace(/url\("data:image\/svg\+xml,[^"\\]*"\)/gi, 'none')
    if (!css.trim() || /<\/style/i.test(css) || themeCssIssue(css)) throw new Error('Invalid featured theme CSS')
    // The pointer is the only mutable part of a pack. Failed updates leave the old files reachable.
    if (release !== local) {
      await writeFileAtomic(path.join(this.cache, id + '.json'), JSON.stringify(release))
      this.stored?.(id, release.revision, !!local)
    }
    return pack
  }
}
