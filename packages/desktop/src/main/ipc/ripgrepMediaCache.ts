import { noteBody } from '@shared/flashcards/trailer'
import { createReadStream } from 'node:fs'
import { open, readFile, realpath, rm, stat, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import iconv from 'iconv-lite'
import {
  StreamingMediaProjector, type ISearchMediaSpan
} from '@muyajs/core/utils/searchMediaProjection'
import { inlineVideoThreshold } from '@shared/diskVideo'
import { diskImageThreshold } from '@shared/diskImage'
import type { RipgrepTextMatch } from '@shared/ripgrep'
import { hasMarkdownExtension } from 'common/filesystem/paths'
import { processImages } from '../filesystem/imageStorage'
import { streamedImageColumns } from '../filesystem/imageStream'
import { RipgrepSearchLimit } from './ripgrepProcess'

export interface SearchFileVersion {
  path: string
  realpath: string
  version: string
  size: number
}

export interface MediaSearchProjection {
  text: string
  lines: Map<number, ISearchMediaSpan[]>
  bytes: number
  columnChanges?: Map<number, number>
  staged?: boolean
  legacyEncoding?: string
}

const classifications = new Map<string, { version: string; media: boolean; bytes: number }>()
let classificationBytes = 0
const projections = new Map<string, { version: string; value: MediaSearchProjection }>()
let cacheBytes = 0
const CACHE_BYTES = 96 * 1024 ** 2
let projectionTimer: NodeJS.Timeout | undefined
const aliases = new Map<string, { target: string; bytes: number }>()
const aliasesByTarget = new Map<string, Set<string>>()
let aliasBytes = 0
const changeObservers = new Set<(keys: readonly string[]) => void>()

function keepProjectionsWarm(): void {
  if (projectionTimer) {
    projectionTimer.refresh()
    return
  }
  projectionTimer = setTimeout(() => {
    // Aliases must outlive the projected text so change notifications still reach linked paths.
    projections.clear()
    cacheBytes = 0
    projectionTimer = undefined
  }, 5 * 60_000)
  projectionTimer.unref()
}

export function searchFileKey(pathname: string): string {
  const key = path.resolve(pathname)
  return process.platform === 'win32' ? key.toLowerCase() : key
}

export function observeSearchFileChanges(observer: (keys: readonly string[]) => void): () => void {
  changeObservers.add(observer)
  return () => { changeObservers.delete(observer) }
}

function forgetAlias(alias: string): void {
  const entry = aliases.get(alias)
  if (!entry) return
  aliasBytes -= entry.bytes
  aliases.delete(alias)
  const siblings = aliasesByTarget.get(entry.target)
  siblings?.delete(alias)
  if (!siblings?.size) aliasesByTarget.delete(entry.target)
}

function rememberAlias(file: SearchFileVersion): void {
  const alias = searchFileKey(file.path)
  const target = searchFileKey(file.realpath)
  forgetAlias(alias)
  const bytes = (alias.length + target.length) * 2 + 64
  if (bytes > 16 * 1024 ** 2) return
  while (aliases.size >= 50_000 || aliasBytes + bytes > 16 * 1024 ** 2)
    forgetAlias(aliases.keys().next().value ?? '')
  aliases.set(alias, { target, bytes })
  const siblings = aliasesByTarget.get(target) ?? new Set<string>()
  siblings.add(alias)
  aliasesByTarget.set(target, siblings)
  aliasBytes += bytes
}

export async function searchFileVersion(path: string): Promise<SearchFileVersion> {
  const [resolved, info] = await Promise.all([realpath(path), stat(path, { bigint: true })])
  if (!info.isFile()) throw new Error('Search source is no longer a file')
  const file = { path, realpath: searchFileKey(resolved), size: Number(info.size),
    // NTFS metadata changes caused by reads must not invalidate content caches.
    version: [info.dev, info.ino, info.size, info.mtimeNs, process.platform === 'win32' ? info.birthtimeNs : info.ctimeNs].join(':') }
  rememberAlias(file)
  return file
}

export async function searchFileUnchanged(file: SearchFileVersion): Promise<boolean> {
  try {
    const current = await searchFileVersion(file.path)
    return current.realpath === file.realpath && current.version === file.version
  } catch {
    return false
  }
}

export function classifiedMedia(file: SearchFileVersion): boolean | undefined {
  const known = classifications.get(file.realpath)
  return known?.version === file.version ? known.media : undefined
}

export function rememberMediaClassification(file: SearchFileVersion, media: boolean): void {
  forgetClassification(file.realpath, true)
  const bytes = (file.realpath.length + file.version.length) * 2 + 64
  if (bytes > 16 * 1024 ** 2) return
  while (classifications.size >= 50_000 || classificationBytes + bytes > 16 * 1024 ** 2)
    forgetClassification(classifications.keys().next().value ?? '')
  classifications.set(file.realpath, { version: file.version, media, bytes })
  classificationBytes += bytes
  rememberAlias(file)
}

function forgetClassification(path: string, keepAliases = false): void {
  const previous = classifications.get(path)
  if (previous) classificationBytes -= previous.bytes
  classifications.delete(path)
  if (!keepAliases && !projections.has(path)) {
    for (const alias of aliasesByTarget.get(path) ?? []) forgetAlias(alias)
  }
}

export function invalidateRipgrepFile(path: string): void {
  const key = searchFileKey(path)
  const target = aliases.get(key)?.target ?? key
  const keys = [key, target, ...aliasesByTarget.get(target) ?? []]
  for (const observer of changeObservers) observer(keys)
  discardCachedFile(target)
}

function discardCachedFile(key: string, keepAliases = false): void {
  const entry = projections.get(key)
  if (entry) cacheBytes -= entry.value.bytes
  projections.delete(key)
  forgetClassification(key, keepAliases)
}

// Projection chunks can end in the middle of one URL or a CRLF pair. All offsets
// received from StreamingMediaProjector are absolute UTF-16 offsets.
class MediaLines {
  readonly lines = new Map<number, ISearchMediaSpan[]>()
  private row = 0
  private start = 0
  private rawStart = 0
  private shift = 0
  private units = 0
  count = 0
  mapped = 0

  append(text: string, spans: ISearchMediaSpan[], streamed: boolean) {
    let newline = text.indexOf('\n')
    const advance = () => {
      this.start = this.units + newline + 1
      this.rawStart = this.start + this.shift
      this.row++
      newline = text.indexOf('\n', newline + 1)
    }
    for (const span of spans) {
      while (newline >= 0 && this.units + newline < span.offset) advance()
      const items = this.lines.get(this.row) ?? []
      const local = { ...span, offset: span.offset - this.start, start: span.start - this.rawStart, end: span.end - this.rawStart }
      if ((streamed && span.kind === 'image') || (span.kind === 'video' && span.end - span.start >= inlineVideoThreshold))
        local.compactStart = span.start
      if (local.compactStart !== undefined) this.mapped++
      items.push(local)
      this.lines.set(this.row, items)
      this.shift = span.end - span.offset - 1
    }
    while (newline >= 0) advance()
    this.units += text.length
    this.count += spans.length
  }
}

function mediaDecoder(bytes: Buffer) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' :
    bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  return new TextDecoder(encoding, { fatal: true })
}

// Folder scans don't decode images. Only jumps past an image on the same line
// need the difference between the disk URL and the editor's attachment.
export async function alignEditorColumns(
  file: SearchFileVersion, projection: MediaSearchProjection, matches: RipgrepTextMatch[], signal: AbortSignal
) {
  if (!hasMarkdownExtension(file.path)) return
  for (const match of matches) {
    for (const position of match.range) {
      const [row, column] = position
      const spans = projection.lines.get(row)
      if (!spans) continue
      for (const span of spans) {
        if (span.end > column) break
        if (span.compactStart === undefined) continue
        if (!projection.columnChanges) {
          const streamed = await streamedImageColumns(file.path, signal)
          signal.throwIfAborted()
          if (streamed) {
            projection.columnChanges = streamed
          } else {
            if (file.size >= diskImageThreshold) throw new RipgrepSearchLimit('projection-size')
            const bytes = await readFile(file.path, { signal })
            const text = projection.legacyEncoding ? iconv.decode(bytes, projection.legacyEncoding) : mediaDecoder(bytes).decode(bytes)
            const result = await processImages(text, 'columns')
            signal.throwIfAborted()
            projection.columnChanges = result.columnChanges ?? new Map()
          }
        }
        position[1] += projection.columnChanges.get(span.compactStart) ?? 0
      }
    }
  }
}

export async function mediaSearchProjection(file: SearchFileVersion, signal: AbortSignal, stagingPath?: () => Promise<string>): Promise<MediaSearchProjection> {
  signal.throwIfAborted()
  const cached = projections.get(file.realpath)
  if (cached?.version === file.version) {
    projections.delete(file.realpath)
    projections.set(file.realpath, cached)
    keepProjectionsWarm()
    return cached.value
  }
  discardCachedFile(file.realpath, true)
  rememberAlias(file)
  try {
    return await projectFile(file, signal, stagingPath)
  } catch (error) {
    if (!(error instanceof LegacySample)) throw error
    signal.throwIfAborted()
    const { guessEncoding } = await import('../filesystem/encoding')
    const { encoding } = guessEncoding(error.bytes, true)
    if (encoding === 'utf8' || !iconv.encodingExists(encoding)) throw error
    return projectFile(file, signal, stagingPath, encoding)
  }
}

class LegacySample extends Error {
  constructor(readonly bytes: Buffer) { super('Invalid UTF-8') }
}

async function projectFile(file: SearchFileVersion, signal: AbortSignal, stagingPath?: () => Promise<string>, legacyEncoding?: string) {
  const legacy = legacyEncoding ? iconv.getDecoder(legacyEncoding) : undefined
  const stream = createReadStream(file.path, { highWaterMark: 256 * 1024, signal })
  const projector = new StreamingMediaProjector()
  const index = new MediaLines()
  const parts: string[] = []
  let units = 0
  let decoder: TextDecoder | undefined
  let sample: Buffer | undefined
  const decode = (bytes?: Buffer) => {
    if (legacy) {
      const text = bytes ? legacy.write(bytes) : legacy.end() ?? ''
      if (text.includes('\uFFFD')) throw new Error('Unsupported media encoding')
      return text
    }
    if (bytes) {
      decoder ??= mediaDecoder(bytes)
      sample = bytes
    }
    try {
      return decoder?.decode(bytes, { stream: !!bytes }) ?? ''
    } catch (error) {
      if (decoder?.encoding === 'utf-8' && sample) throw new LegacySample(sample)
      throw error
    }
  }
  let spill: FileHandle | undefined
  let spillPath: string | undefined
  const append = async(text: string, final = false) => {
    const part = projector.push(text, final)
    units += part.text.length
    if (index.count + part.spans.length > 100_000) throw new RipgrepSearchLimit('projection-size')
    index.append(part.text, part.spans, file.size >= diskImageThreshold)
    if (!spill && units > 16 * 1024 ** 2) {
      // Keep only the line index for a large body. The temporary file belongs
      // to this query and must never be reused by another search.
      if (!stagingPath) throw new RipgrepSearchLimit('projection-size')
      spillPath = await stagingPath()
      spill = await open(spillPath, 'wx', 0o600)
      for (const piece of parts) {
        signal.throwIfAborted()
        await spill.writeFile(piece)
      }
      parts.length = 0
    }
    if (spill) {
      if (part.text) await spill.writeFile(part.text)
    } else parts.push(part.text)
  }
  try {
    for await (const chunk of stream) {
      signal.throwIfAborted()
      await append(decode(chunk as Buffer))
    }
    await append(decode(), true)
  } catch (error) {
    if (spill && spillPath) {
      await spill.close()
      spill = undefined
      await rm(spillPath, { force: true })
    }
    throw error
  } finally {
    stream.destroy()
    await spill?.close()
  }
  signal.throwIfAborted()
  const unchanged = await searchFileUnchanged(file)
  if (!unchanged) throw new RipgrepSearchLimit('file-changed')
  const value: MediaSearchProjection = {
    text: noteBody(parts.join('')), lines: index.lines, legacyEncoding,
    bytes: units * 2 + index.count * 80 + index.mapped * 64 + (file.realpath.length + file.version.length) * 2 + 256
  }
  if (spill) {
    value.staged = true
    rememberMediaClassification(file, true)
    return value
  }
  // A concurrent search may have populated this key while the file was streaming.
  const replaced = projections.get(file.realpath)
  if (replaced) {
    cacheBytes -= replaced.value.bytes
    projections.delete(file.realpath)
  }
  while (cacheBytes + value.bytes > CACHE_BYTES && projections.size) {
    discardCachedFile(projections.keys().next().value ?? '')
  }
  projections.set(file.realpath, { version: file.version, value })
  keepProjectionsWarm()
  cacheBytes += value.bytes
  rememberMediaClassification(file, true)
  return value
}
