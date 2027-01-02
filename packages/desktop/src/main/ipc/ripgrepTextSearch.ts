import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { setImmediate } from 'node:timers/promises'
import escapeRegExp from 'lodash/escapeRegExp'
import { MARKDOWN_EXTENSIONS } from '../../common/filesystem/paths'
import { coversSearchMedia, searchSourceOffset, type ISearchMediaSpan } from '@muyajs/core/utils/searchMediaProjection'
import type { RipgrepCompletion, RipgrepTextMatch, RipgrepTextResult } from '@shared/ripgrep'
import {
  alignEditorColumns, classifiedMedia, mediaSearchProjection, observeSearchFileChanges, rememberMediaClassification, searchFileKey,
  searchFileUnchanged, searchFileVersion,
  type MediaSearchProjection, type SearchFileVersion
} from './ripgrepMediaCache'
import { RipgrepSearchLimit, ripgrepPathBatches, runRipgrep } from './ripgrepProcess'

export interface SearchOptions {
  isRegexp?: boolean
  isCaseSensitive?: boolean
  isWholeWord?: boolean
  followSymlinks?: boolean
  maxFileSize?: number | string
  includeHidden?: boolean
  noIgnore?: boolean
  leadingContextLineCount?: number
  trailingContextLineCount?: number
  inclusions?: string[]
  exclusions?: string[]
}

type TextInput = { text?: string; bytes?: string }
interface RgRecord {
  type: string
  data: { path: TextInput; lines?: TextInput; line_number?: number; submatches?: Array<{ start: number; end: number }> }
}
type InputFile = { file: SearchFileVersion; projection?: MediaSearchProjection }
const textOf = (input: TextInput) => input.text ?? Buffer.from(input.bytes ?? '', 'base64').toString('utf8')
const mediaPrefixes = ['data:image/', 'data:video/', 'data:application/x-excalidraw', 'am3:', '<!-- autumnmark:cards']

async function visitCandidates<T>(items: T[], visit: (item: T) => Promise<void>): Promise<void> {
  for (let start = 0; start < items.length; start += 16) await Promise.all(items.slice(start, start + 16).map(visit))
}

function extensionGlob(extension: string): string {
  return '*.' + extension.replace(/[a-z]/gi, char => `[${char.toLowerCase()}${char.toUpperCase()}]`)
}

function searchGlobs(patterns: string[], root: string): string[] {
  const output: string[] = []
  const projectName = path.basename(root)
  for (let pattern of patterns) {
    pattern = pattern.replaceAll('\\', '/')
    if (!pattern) continue
    if (pattern === projectName) { output.push('**/*'); continue }
    if (pattern.startsWith(projectName + '/')) pattern = pattern.slice(projectName.length + 1)
    pattern = pattern.replace(/\/$/, '')
    if (!pattern.startsWith('**/')) pattern = '**/' + pattern
    output.push(pattern)
    if (!pattern.endsWith('/**')) output.push(pattern + '/**')
  }
  return output
}

export function searchFilterArgs(options: SearchOptions, root: string): string[] {
  const args: string[] = []
  if (options.followSymlinks) args.push('--follow')
  if (options.includeHidden) args.push('--hidden')
  if (options.noIgnore) args.push('--no-ignore')
  const inclusions = options.inclusions ?? []
  const extensions = inclusions.map(value => /^(?:\*\*\/)?\*\.([a-z]+)$/i.exec(value)?.[1])
  if (inclusions.length && extensions.every(value => value !== undefined)) {
    // Types preserve ignore-file semantics; positive globs explicitly override ignores in ripgrep.
    const names = extensions.filter((name): name is string => name !== undefined).map(name => name.toLowerCase())
    const builtIn = names.length === MARKDOWN_EXTENSIONS.length && MARKDOWN_EXTENSIONS.every(name => names.includes(name))
    for (const name of builtIn ? MARKDOWN_EXTENSIONS : names) args.push('--type-add', `autumnmark:${extensionGlob(name)}`)
    args.push('--type', 'autumnmark')
  } else {
    for (const inclusion of searchGlobs(inclusions, root)) args.push('--iglob', inclusion)
  }
  for (const exclusion of searchGlobs(options.exclusions ?? [], root)) args.push('--iglob', '!' + exclusion)
  if (!options.includeHidden) args.push('--glob', '!**/.*', '--glob', '!**/.*/**')
  return args
}

function maximumSize(value: number | string | undefined): number {
  if (!value) return Number.POSITIVE_INFINITY
  const parsed = /^(\d+)([KMG])?$/i.exec(String(value))
  if (!parsed) throw new Error('Invalid maximum search file size')
  return Number(parsed[1]) * 1024 ** (parsed[2] ? 'KMG'.indexOf(parsed[2].toUpperCase()) + 1 : 0)
}

function queryArgs(pattern: string, options: SearchOptions): string[] {
  const args = ['--json', options.isCaseSensitive ? '--case-sensitive' : '--ignore-case']
  if (options.isWholeWord) args.push('--word-regexp')
  if (!options.isRegexp) args.push('--fixed-strings')
  if (options.isRegexp && pattern.includes('\\n')) args.push('--multiline')
  args.push('--regexp', options.isRegexp ? pattern.replace(/\\\//g, '/') : pattern)
  return args
}

async function removeSearchStaging(directory: string): Promise<void> {
  const resolved = path.resolve(directory)
  if (path.dirname(resolved) !== path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('autumnmark-search-'))
    throw new Error('Invalid search staging directory')
  await rm(resolved, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 })
}

function previewText(text: string, spans: ISearchMediaSpan[], start: number, end: number): string {
  const parts: string[] = []
  let cursor = start
  for (const span of spans) {
    if (span.offset < start) continue
    if (span.offset >= end) break
    parts.push(text.slice(cursor, span.offset), `[${span.kind}]`)
    cursor = span.offset + 1
  }
  parts.push(text.slice(cursor, end))
  return parts.join('').replace(/[\r\n]/g, ' ')
}

function matchPreview(text: string, spans: ISearchMediaSpan[], start: number, end: number, previewEnd: number) {
  const before = Math.max(0, start - 40)
  const after = Math.max(end, Math.min(previewEnd, end + 120))
  return {
    before: (before ? '…' : '') + previewText(text, spans, before, start),
    match: previewText(text, spans, start, Math.min(end, start + 160)) + (end - start > 160 ? '…' : ''),
    after: previewText(text, spans, end, after) + (after < previewEnd ? '…' : '')
  }
}

function projectedLiteral(pattern: string, options: SearchOptions): RegExp | undefined {
  if (!pattern || pattern.length > 256 || options.isRegexp || options.isWholeWord || /[\r\n\0]/.test(pattern) ||
    !pattern.isWellFormed()) return
  // Keep uncommon case-folding rules in ripgrep. Folding the input itself can move UTF-16 columns.
  if (!options.isCaseSensitive && /[^\p{ASCII}\p{Script=Han}\p{Emoji}]/u.test(pattern)) return
  return new RegExp(escapeRegExp(pattern), options.isCaseSensitive ? 'gu' : 'giu')
}

function* literalMatches(projection: MediaSearchProjection, literal: RegExp): Generator<RipgrepTextMatch> {
  const { text, lines } = projection
  let row = 0
  let lineStart = 0
  let newline = text.indexOf('\n')
  for (const hit of text.matchAll(literal)) {
    while (newline >= 0 && newline < hit.index) {
      lineStart = newline + 1
      newline = text.indexOf('\n', lineStart)
      row++
    }
    const start = hit.index - lineStart
    const end = start + hit[0].length
    const spans = lines.get(row) ?? []
    if (coversSearchMedia(spans, start, end)) continue
    const line = text.slice(lineStart, newline < 0 ? text.length : newline)
    const previewEnd = newline >= 0 && line.endsWith('\r') ? line.length - 1 : line.length
    yield {
      range: [[row, searchSourceOffset(spans, start)], [row, searchSourceOffset(spans, end)]],
      preview: matchPreview(line, spans, start, end, previewEnd)
    }
  }
}

function textMatches(record: RgRecord, projection?: MediaSearchProjection): RipgrepTextMatch[] {
  const input = record.data.lines ?? {}
  const bytes = input.bytes !== undefined ? Buffer.from(input.bytes, 'base64') : Buffer.from(input.text ?? '', 'utf8')
  const text = bytes.toString('utf8')
  const previewEnd = text.length - (text.endsWith('\r\n') ? 2 : text.endsWith('\n') ? 1 : 0)
  const row = (record.data.line_number ?? 1) - 1
  const starts = [0]
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) starts.push(at + 1)
  const spans: ISearchMediaSpan[] = []
  for (let line = 0; line < starts.length; line++) {
    for (const span of projection?.lines.get(row + line) ?? []) spans.push({ ...span, offset: starts[line] + span.offset })
  }
  const position = (offset: number): [number, number] => {
    let low = 0
    let high = starts.length
    while (low < high) {
      const middle = (low + high) >>> 1
      if (starts[middle] <= offset) low = middle + 1
      else high = middle
    }
    const line = Math.max(0, low - 1)
    return [row + line, searchSourceOffset(projection?.lines.get(row + line) ?? [], offset - starts[line])]
  }
  let byte = 0
  let unit = 0
  const convert = (next: number) => {
    unit += bytes.subarray(byte, next).toString('utf8').length
    byte = next
    return unit
  }
  const matches: RipgrepTextMatch[] = []
  for (const submatch of record.data.submatches ?? []) {
    const start = convert(submatch.start)
    const end = convert(submatch.end)
    if (coversSearchMedia(spans, start, end)) continue
    matches.push({ range: [position(start), position(end)], preview: matchPreview(text, spans, start, end, previewEnd) })
    if (matches.length > 500) break
  }
  return matches
}

export async function runRipgrepTextSearch(
  executable: string, directories: string[], pattern: string, options: SearchOptions, signal: AbortSignal,
  publish: (result: RipgrepTextResult) => void
): Promise<RipgrepCompletion> {
  if (options.isRegexp) {
    // An explicit empty stdin lets ripgrep validate its own dialect even with no candidate files.
    await runRipgrep(executable, [...queryArgs(pattern, options), '--', '-'], directories[0] ?? process.cwd(), signal, () => {})
  }
  if (!directories.length) return { limited: false, reasons: [], invalidatedPaths: [] }
  const reasons = new Set<string>()
  const invalidatedPaths = new Set<string>()
  const changedPaths = new Set<string>()
  const published = new Set<SearchFileVersion>()
  const candidates = new Map<string, SearchFileVersion>()
  const paths = new Set<string>()
  let pathBytes = 0
  const limit = maximumSize(options.maxFileSize)
  const stopObserving = observeSearchFileChanges(keys => { for (const key of keys) changedPaths.add(key) })
  let matches = 0
  let resultFiles = 0
  let stagingBytes = 0
  let staging: string | undefined
  const markError = (error: unknown) => {
    signal.throwIfAborted()
    reasons.add(error instanceof RipgrepSearchLimit ? error.message : 'read-or-encoding-error')
  }
  try {
    for (const directory of directories) {
      await runRipgrep(executable, ['--files', '--null', ...searchFilterArgs(options, directory), '--', directory], directory, signal, pathname => {
        const resolved = path.resolve(directory, pathname)
        if (paths.has(resolved)) return
        pathBytes += Buffer.byteLength(resolved)
        if (paths.size >= 50_000 || pathBytes > 8 * 1024 ** 2) throw new RipgrepSearchLimit('candidate-count')
        paths.add(resolved)
      }, 0, 64 * 1024).catch(markError)
    }
    await visitCandidates([...paths], async pathname => {
      signal.throwIfAborted()
      try {
        const file = await searchFileVersion(pathname)
        if (file.size <= limit) candidates.set(file.path, file)
      } catch (error) { markError(error) }
    })
    // LRU eviction during projection construction cannot change this query's routing decisions.
    const mediaFiles = new Map<string, boolean>()
    const changed: SearchFileVersion[] = []
    for (const file of candidates.values()) {
      const media = classifiedMedia(file)
      if (media === undefined) changed.push(file)
      else mediaFiles.set(file.path, media)
    }
    const found = new Set<string>()
    for (const batch of ripgrepPathBatches(changed.map(file => file.path))) {
      const args = ['--files-with-matches', '--null', '--text', '--fixed-strings', '--ignore-case',
        ...mediaPrefixes.flatMap(prefix => ['--regexp', prefix]), '--', ...batch]
      try {
        await runRipgrep(executable, args, directories[0], signal, pathname => {
          found.add(searchFileKey(path.resolve(directories[0], pathname)))
        }, 0, 64 * 1024)
      } catch (error) {
        markError(error)
        for (const pathname of batch) candidates.delete(pathname)
      }
    }
    await visitCandidates(changed, async file => {
      if (!candidates.has(file.path)) return
      const unchanged = await searchFileUnchanged(file)
      if (!unchanged) {
        candidates.delete(file.path)
        reasons.add('file-changed')
      } else {
        const media = found.has(searchFileKey(file.path))
        rememberMediaClassification(file, media)
        mediaFiles.set(file.path, media)
      }
    })
    const inputs = new Map<string, InputFile>()
    const atCapacity = () => matches >= 10_000 || resultFiles >= 1000
    const collect = (target: RipgrepTextMatch[], hits: Iterable<RipgrepTextMatch>) => {
      for (const match of hits) {
        target.push(match)
        matches++
        if (target.length >= 500 || atCapacity()) {
          reasons.add('result-count')
          break
        }
      }
    }
    const publishFile = async({ file, projection }: InputFile, hits: RipgrepTextMatch[]) => {
      if (!hits.length) return
      const unchanged = await searchFileUnchanged(file)
      if (!unchanged) { reasons.add('file-changed'); return }
      if (projection) {
        try {
          await alignEditorColumns(file, projection, hits, signal)
        } catch (error) {
          // A damaged image also opens as raw Markdown. Preserve visible hits at their disk columns.
          markError(error)
        }
      }
      signal.throwIfAborted()
      resultFiles++
      published.add(file)
      publish({ filePath: file.path, matches: hits })
    }
    const searchBatch = async(batch: string[]) => {
      let pending: { input: InputFile; matches: RipgrepTextMatch[] } | undefined
      const flush = async() => {
        if (!pending) return
        const current = pending
        pending = undefined
        await publishFile(current.input, current.matches)
      }
      try {
        await runRipgrep(executable, [...queryArgs(pattern, options), '--', ...batch], directories[0], signal, async line => {
          const record = JSON.parse(line) as RgRecord
          if (record.type === 'begin') {
            const input = inputs.get(searchFileKey(path.resolve(directories[0], textOf(record.data.path))))
            pending = input ? { input, matches: [] } : undefined
          } else if (record.type === 'match' && pending && pending.matches.length < 500) {
            if (atCapacity()) throw new RipgrepSearchLimit('result-count')
            collect(pending.matches, textMatches(record, pending.input.projection))
          } else if (record.type === 'end') await flush()
        })
      } catch (error) { markError(error) }
      await flush()
    }
    const searchFiles = async(files: string[]) => {
      for (const batch of ripgrepPathBatches(files)) {
        if (atCapacity()) {
          reasons.add('result-count')
          break
        }
        await searchBatch(batch)
      }
    }
    const clean: string[] = []
    const media: SearchFileVersion[] = []
    for (const file of candidates.values()) {
      if (mediaFiles.get(file.path) === false) {
        clean.push(file.path)
        inputs.set(searchFileKey(file.path), { file })
      } else media.push(file)
    }
    await searchFiles(clean)
    inputs.clear()

    // Bound the active batch rather than discarding every subsequent document
    // when earlier projections have filled the staging directory.
    const projected: string[] = []
    const budget = 96 * 1024 ** 2
    const flushStaging = async() => {
      if (!staging) return
      await searchFiles(projected)
      await removeSearchStaging(staging)
      staging = undefined
      projected.length = 0
      stagingBytes = 0
      inputs.clear()
    }
    const literal = projectedLiteral(pattern, options)
    for (const [index, file] of media.entries()) {
      if (index && index % 16 === 0) await setImmediate()
      signal.throwIfAborted()
      if (atCapacity()) {
        reasons.add('result-count')
        break
      }
      if (stagingBytes + Math.min(file.size * 2, budget / 2) > budget) {
        await flushStaging()
        if (atCapacity()) {
          reasons.add('result-count')
          break
        }
      }
      try {
        const stagingPath = async() => {
          if (!staging) staging = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-search-'))
          return path.join(staging, 'f' + index + '.txt')
        }
        const projection = await mediaSearchProjection(file, signal, stagingPath)
        // Bound synchronous work per file. A NUL or a remaining BOM needs ripgrep's binary/encoding handling.
        if (literal && !projection.staged && projection.text.length <= 256 * 1024 &&
          !projection.text.includes('\0') && !projection.text.startsWith('\uFEFF')) {
          const hits: RipgrepTextMatch[] = []
          collect(hits, literalMatches(projection, literal))
          await publishFile({ file, projection }, hits)
          continue
        }
        const pathname = await stagingPath()
        if (!projection.staged) await writeFile(pathname, projection.text, { encoding: 'utf8', mode: 0o600, signal })
        stagingBytes += Math.max(Buffer.byteLength(projection.text), projection.bytes)
        inputs.set(searchFileKey(pathname), { file, projection })
        projected.push(pathname)
      } catch (error) { markError(error) }
    }
    await flushStaging()

    // A delayed watcher event can describe our own earlier conversion. Recheck
    // the exact file version before invalidating a result obtained after that write.
    const notified = (file: SearchFileVersion) =>
      changedPaths.has(searchFileKey(file.path)) || changedPaths.has(searchFileKey(file.realpath))
    const verify = async(file: SearchFileVersion) => {
      signal.throwIfAborted()
      const unchanged = await searchFileUnchanged(file)
      if (!unchanged) {
        reasons.add('file-changed')
        invalidatedPaths.add(file.path)
      }
    }
    for (const file of candidates.values()) {
      if (notified(file)) published.add(file)
    }
    changedPaths.clear()
    await visitCandidates([...published], verify)
    if (changedPaths.size) await visitCandidates([...candidates.values()].filter(notified), verify)
    signal.throwIfAborted()
    return { limited: reasons.size > 0, reasons: [...reasons], invalidatedPaths: [...invalidatedPaths] }
  } finally {
    stopObserving()
    if (staging) {
      await removeSearchStaging(staging)
    }
  }
}
