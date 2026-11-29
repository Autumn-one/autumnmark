import { createHash } from 'node:crypto'
import { constants } from 'node:buffer'
import type { BigIntStats } from 'node:fs'
import { open, realpath, stat, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import type { DiskBaseline } from '@shared/types/files'
import {
  LARGE_FILE_PAGE_BYTES,
  LARGE_FILE_PAGE_EDIT_CHARS,
  LARGE_FILE_RECOVERY_CHARS,
  LARGE_FILE_SEARCH_CHARS,
  LARGE_MARKDOWN_BYTES,
  type LargeFileDraft,
  type LargeFileMatch,
  type LargeFilePage
} from '@shared/largeFile'
import { applyMarkdownEdits, type MarkdownEdit } from '@shared/markdownEdits'
import { writeFileChunks } from './index'
import { writePreservingHardlinks } from './hardlinkWrite'

type LargeFileBaseline = Extract<DiskBaseline, { fileVersion: string }>
type LargeFileSource = { pathname: string; baseline: LargeFileBaseline; bom: boolean }

const lookahead = 2048
const ioChunkBytes = 1024 ** 2
const utf8Bom = Buffer.from([0xef, 0xbb, 0xbf])
const decodePage = (bytes: Buffer): string => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
const writing = new Set<string>()

function version(info: BigIntStats): LargeFileBaseline {
  const identity = [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].join('/')
  return {
    exists: true,
    sizeBytes: Number(info.size),
    mtimeMs: Number(info.mtimeNs) / 1_000_000,
    fileVersion: createHash('sha256').update(identity).digest('hex')
  }
}

export async function largeFileBaseline(pathname: string): Promise<LargeFileBaseline> {
  return version(await stat(pathname, { bigint: true }))
}

async function read(file: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.allocUnsafe(length)
  let offset = 0
  while (offset < length) {
    const { bytesRead } = await file.read(buffer, offset, length - offset, position + offset)
    if (bytesRead === 0) throw new Error('The file changed on disk while it was being read.')
    offset += bytesRead
  }
  return buffer
}

export async function probeLargeMarkdown(pathname: string, force = false) {
  const info = await stat(pathname, { bigint: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT' && !force) return null
    throw error
  })
  if (!info?.isFile() || (!force && info.size < LARGE_MARKDOWN_BYTES)) return null
  if (info.size > Number.MAX_SAFE_INTEGER) throw new Error('The file is too large to address.')
  const file = await open(pathname, 'r')
  try {
    const baseline = version(await file.stat({ bigint: true }))
    const sample = await read(file, 0, Math.min(baseline.sizeBytes, 16 * 1024))
    try {
      if (sample.includes(0)) throw new Error('Invalid UTF-8')
      new TextDecoder('utf-8', { fatal: true }).decode(sample, { stream: sample.length < baseline.sizeBytes })
    } catch {
      if (!force && baseline.sizeBytes <= constants.MAX_STRING_LENGTH) return null
      throw new Error('Large Markdown editing requires a UTF-8 file.')
    }
    return { baseline, bom: sample.subarray(0, utf8Bom.length).equals(utf8Bom) }
  } finally {
    await file.close()
  }
}

function pageCount(source: LargeFileSource): number {
  const textBytes = source.baseline.sizeBytes - (source.bom ? utf8Bom.length : 0)
  return Math.max(1, Math.ceil((textBytes - lookahead) / LARGE_FILE_PAGE_BYTES))
}

function boundary(bytes: Buffer, index: number): number {
  if (index >= bytes.length || bytes[index - 1] === 10) return index
  const nextLine = bytes.subarray(index, index + lookahead).indexOf(10)
  if (nextLine >= 0) return index + nextLine + 1
  while ((bytes[index] & 0xc0) === 0x80) index++
  return index
}

async function readPageBytes(file: FileHandle, source: LargeFileSource, index: number) {
  const head = source.bom ? utf8Bom.length : 0
  const size = source.baseline.sizeBytes
  const nominalStart = head + index * LARGE_FILE_PAGE_BYTES
  const nominalEnd = index === pageCount(source) - 1 ? size : nominalStart + LARGE_FILE_PAGE_BYTES
  const position = Math.max(head, nominalStart - 1)
  const bytes = await read(file, position, Math.min(size, nominalEnd + lookahead) - position)
  const start = index === 0 ? 0 : boundary(bytes, nominalStart - position)
  const end = nominalEnd >= size ? bytes.length : boundary(bytes, nominalEnd - position)
  return { startByte: position + start, endByte: position + end, bytes: bytes.subarray(start, end) }
}

async function verify(file: FileHandle, source: LargeFileSource): Promise<void> {
  const current = version(await file.stat({ bigint: true }))
  if (current.fileVersion !== source.baseline.fileVersion)
    throw new Error('The file changed on disk. Reopen it before continuing.')
}

async function openSource(source: LargeFileSource): Promise<FileHandle> {
  const file = await open(source.pathname, 'r')
  try {
    await verify(file, source)
    return file
  } catch (error) {
    await file.close()
    throw error
  }
}

export async function readLargeFilePage(source: LargeFileSource, index: number): Promise<LargeFilePage> {
  const count = pageCount(source)
  if (!Number.isSafeInteger(index) || index < 0) throw new Error('Invalid page number.')
  index = Math.min(index, count - 1)
  const file = await openSource(source)
  try {
    const { bytes, startByte, endByte } = await readPageBytes(file, source, index)
    await verify(file, source)
    return {
      index, count, sizeBytes: source.baseline.sizeBytes, startByte, endByte,
      text: decodePage(bytes), version: source.baseline.fileVersion
    }
  } finally {
    await file.close()
  }
}

function parseDraft(source: LargeFileSource, serialized: string): LargeFileDraft['pages'] {
  if (!serialized) return []
  if (typeof serialized !== 'string' || serialized.length > LARGE_FILE_RECOVERY_CHARS)
    throw new Error('The pending large-file edits exceed the recovery limit.')
  const draft: LargeFileDraft = JSON.parse(serialized)
  if (draft?.version !== source.baseline.fileVersion || !Array.isArray(draft.pages))
    throw new Error('These edits belong to a different version of the file.')
  const pages = new Set<number>()
  for (const entry of draft.pages) {
    if (!Array.isArray(entry)) throw new Error('Invalid page edit.')
    const [index, edit] = entry
    if (!Number.isSafeInteger(index) || index < 0 || index >= pageCount(source) || pages.has(index) ||
      !edit || !Number.isSafeInteger(edit.start) || !Number.isSafeInteger(edit.end) ||
      edit.start < 0 || edit.end < edit.start || typeof edit.text !== 'string' ||
      edit.text.length > LARGE_FILE_PAGE_EDIT_CHARS || !edit.text.isWellFormed())
      throw new Error('Invalid page edit.')
    pages.add(index)
  }
  return draft.pages
}

function applyPageEdit(bytes: Buffer, edit?: MarkdownEdit): string {
  const original = decodePage(bytes)
  if (!edit) return original
  const updated = applyMarkdownEdits(original, [edit])
  if (updated.length > LARGE_FILE_PAGE_EDIT_CHARS || !updated.isWellFormed()) throw new Error('Invalid page edit.')
  return updated
}

export async function findInLargeFile(
  source: LargeFileSource, serialized: string, query: string, index: number, offset: number, signal: AbortSignal, caseSensitive = true
): Promise<LargeFileMatch | null> {
  if (typeof query !== 'string' || !query.length || query.length > LARGE_FILE_SEARCH_CHARS ||
    !Number.isSafeInteger(index) || index < 0 || !Number.isSafeInteger(offset) || offset < 0)
    return null
  const pages = new Map(parseDraft(source, serialized))
  const pattern = caseSensitive ? null : new RegExp(query.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'iu')
  const file = await openSource(source)
  try {
    const previous: Array<{ page: number; start: number; text: string }> = []
    const overlap = query.length - 1
    const count = pageCount(source)
    for (let page = index; page < count; page++) {
      signal.throwIfAborted()
      const start = page === index ? offset : 0
      const { bytes } = await readPageBytes(file, source, page)
      const raw = applyPageEdit(bytes, pages.get(page))
      const text = raw.replace(/\r\n?/g, '\n').slice(start)
      const prefix = previous.map(part => part.text).join('')
      const combined = prefix + text
      let match = pattern ? combined.search(pattern) : combined.indexOf(query)
      if (match >= 0) {
        await verify(file, source)
        for (const part of previous) {
          if (match < part.text.length)
            return { page: part.page, start: part.start + match, end: part.start + Math.min(part.text.length, match + query.length) }
          match -= part.text.length
        }
        return { page, start: start + match, end: start + match + query.length }
      }
      if (!overlap || !text.length) continue
      if (text.length >= overlap) {
        previous.length = 0
        previous.push({ page, start: start + text.length - overlap, text: text.slice(-overlap) })
        continue
      }
      previous.push({ page, start, text })
      let excess = prefix.length + text.length - overlap
      let first = previous[0]
      while (excess > 0 && first.text.length <= excess) {
        excess -= first.text.length
        previous.shift()
        first = previous[0]
      }
      if (excess > 0) {
        first.text = first.text.slice(excess)
        first.start += excess
      }
    }
    await verify(file, source)
    return null
  } finally {
    await file.close()
  }
}

export async function writeLargeFile(source: LargeFileSource, destination: string, serialized: string): Promise<void> {
  const edits = parseDraft(source, serialized).sort(([a], [b]) => a - b)

  async function* chunks(): AsyncGenerator<Buffer> {
    const file = await openSource(source)
    let position = 0
    try {
      for (const [index, edit] of edits) {
        const { startByte, endByte, bytes } = await readPageBytes(file, source, index)
        const text = applyPageEdit(bytes, edit)
        while (position < startByte) {
          const size = Math.min(ioChunkBytes, startByte - position)
          yield await read(file, position, size)
          position += size
        }
        if (text) yield Buffer.from(text)
        position = endByte
      }
      while (position < source.baseline.sizeBytes) {
        const size = Math.min(ioChunkBytes, source.baseline.sizeBytes - position)
        yield await read(file, position, size)
        position += size
      }
      await verify(file, source)
    } finally {
      await file.close()
    }
  }

  const canonical = await realpath(destination).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
    return path.resolve(destination)
  })
  const key = process.platform === 'win32' ? canonical.toLowerCase() : canonical
  if (writing.has(key)) throw new Error('Another save is updating this file.')
  writing.add(key)
  try {
    await writePreservingHardlinks(destination, target => writeFileChunks(target, chunks(), async() => {
      const current = await largeFileBaseline(source.pathname)
      if (current.fileVersion !== source.baseline.fileVersion)
        throw new Error('The file changed on disk. The edited copy was not written.')
    }))
  } finally {
    writing.delete(key)
  }
}
