import { createHash, randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import type { WebContents } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { diskImageDirectory, diskImageInfo, diskImageReferences, diskImageThreshold } from '@shared/diskImage'
import { cleanDiskImagesOnStartup, importDiskImage, readDiskImage, storeDiskImage } from 'main_renderer/filesystem/diskImage'
import { compactImageSource, copyCompactImage, copyImageBase64, readImageChunk, saveDiskImage, stageMedia } from 'main_renderer/ipc/diskImage'
import { encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'
import { registerEmbeddedImageDrag } from 'main_renderer/ipc/embeddedImageDrag'

let root: string
let folder: string
const { locked, writeText, handlers } = vi.hoisted(() => ({
  locked: vi.fn(() => true),
  writeText: vi.fn(),
  handlers: new Map<string, (...args: unknown[]) => Promise<void>>()
}))
vi.mock('electron', () => ({
  app: { getPath: () => root, hasSingleInstanceLock: locked, once: vi.fn(), getFileIcon: vi.fn() },
  ipcMain: { handle: (name: string, handler: (...args: unknown[]) => Promise<void>) => handlers.set(name, handler) },
  clipboard: { writeText }
}))
vi.mock('electron-log', () => ({ default: { warn: vi.fn() } }))

beforeEach(async() => {
  root = await mkdtemp(join(tmpdir(), 'disk-image-'))
  folder = join(root, diskImageDirectory)
  writeText.mockClear()
  locked.mockReturnValue(true)
})

afterEach(async() => {
  await rm(root, { recursive: true, force: true })
})

function sender() {
  return Object.assign(new EventEmitter(), { isDestroyed: () => false, startDrag: vi.fn() }) as unknown as WebContents
}

function staged(text: string) {
  return storeDiskImage(Readable.from([Buffer.from(text)]), 'image/png')
}

async function collect(src: string) {
  const result: Buffer[] = []
  for await (const chunk of readDiskImage(src)) result.push(chunk)
  return Buffer.concat(result)
}

it('recognizes only complete references with supported image types and safe lengths', () => {
  const digest = 'd'.repeat(64)
  const src = 'data:image/svg+xml;am-size=9000000000;base64,~ami-' + digest + '~'
  expect(diskImageInfo(src)).toEqual({ filename: digest + '.svg', size: 9_000_000_000, mime: 'image/svg+xml' })
  const matches = [...(src + ' ' + src).matchAll(diskImageReferences())]
  expect(matches).toHaveLength(2)
  expect(matches[0].slice(1)).toEqual(['image/svg+xml', '9000000000', digest])
  for (const invalid of [
    src.slice(0, -1), src + '~', 'x' + src, src.replace('svg+xml', 'unknown'),
    src.replace('9000000000', '0'), src.replace('9000000000', '9007199254740992'), src.replace('ami', 'amv')
  ]) expect(diskImageInfo(invalid)).toBeUndefined()
})

it('imports and deduplicates large local images without embedding their bytes in the marker', async() => {
  const pathname = join(root, 'photo.JPEG')
  const original = Buffer.alloc(diskImageThreshold + 3, 178)
  const digest = createHash('sha256').update(original).digest('hex')
  await writeFile(pathname, original)
  const src = await importDiskImage(pathname)
  expect(src).toBe('data:image/jpeg;am-size=' + original.length + ';base64,~ami-' + digest + '~')
  expect(await importDiskImage(pathname)).toBe(src)
  expect(await readdir(folder)).toEqual([digest + '.jpg'])
  expect((await collect(src)).equals(original)).toBe(true)
  await expect(importDiskImage('relative.jpg')).rejects.toThrow('Unsupported')
  await expect(importDiskImage(join(root, 'index.md'))).rejects.toThrow('Unsupported')
})

it('shows the same compact source for inline and staged images and copies all frames of a large source', async() => {
  const bytes = Buffer.from('small')
  const expected = { text: encodeCompactImage(bytes, 'image/png'), truncated: false }
  expect(await compactImageSource('data:image/png;base64,' + bytes.toString('base64'))).toEqual(expected)
  expect(await compactImageSource(await staged('small'))).toEqual(expected)
  expect(await compactImageSource('data:image/png;base64,A')).toBeNull()
  const large = Buffer.alloc(diskImageThreshold, 179)
  const marker = await storeDiskImage(Readable.from([large]), 'image/png')
  const full = encodeCompactImage(large, 'image/png')
  const preview = await compactImageSource(marker)
  expect(preview).toEqual({ text: full.slice(0, 4096), truncated: true })
  await copyCompactImage(marker)
  expect(writeText).toHaveBeenCalledWith(full)
})

it('detects truncation and corruption, then repairs a damaged entry on reimport', async() => {
  const src = await staged('image')
  const [name] = await readdir(folder)
  await writeFile(join(folder, name), 'img')
  await expect(collect(src)).rejects.toThrow('size mismatch')
  await writeFile(join(folder, name), 'other')
  await expect(collect(src)).rejects.toThrow('checksum mismatch')
  expect(await copyImageBase64(src)).toBe(false)
  expect(writeText).not.toHaveBeenCalled()
  expect(await staged('image')).toBe(src)
  expect(await collect(src)).toEqual(Buffer.from('image'))
})

it('verifies streamed renderer reads and never publishes same-size corruption to a file or assets folder', async() => {
  const original = Buffer.alloc(diskImageThreshold + 5, 73)
  const src = await storeDiskImage(Readable.from([original]), 'image/png')
  const saved = join(root, 'saved.png')
  const assets = join(root, 'assets')
  const owner = sender()
  const read = async() => {
    const parts: Uint8Array[] = []
    let part = await readImageChunk(owner, { op: 'begin', src })
    while (part) {
      expect(part.bytes.length).toBeLessThan(original.length)
      parts.push(part.bytes)
      part = await readImageChunk(owner, { op: 'next', id: part.id })
    }
    return Buffer.concat(parts)
  }
  const corrupt = Buffer.from(original)
  corrupt[corrupt.length - 1] ^= 1
  const [name] = await readdir(folder)
  await writeFile(join(folder, name), corrupt)
  await writeFile(saved, 'original destination')
  await expect(read()).rejects.toThrow('checksum mismatch')
  await expect(saveDiskImage(src, saved, 'file')).rejects.toThrow('checksum mismatch')
  expect(await readFile(saved, 'utf8')).toBe('original destination')
  await expect(saveDiskImage(src, assets, 'asset')).rejects.toThrow('checksum mismatch')
  expect(await readdir(assets)).toEqual([])
  expect((await readdir(root)).filter(name => name.endsWith('.tmp'))).toEqual([])
  await writeFile(join(folder, name), original)
  expect((await read()).equals(original)).toBe(true)
  await saveDiskImage(src, saved, 'file')
  expect((await readFile(saved)).equals(original)).toBe(true)
  const asset = await saveDiskImage(src, assets, 'asset')
  expect(asset).toBe(join(assets, createHash('sha1').update(original).digest('hex') + '.png'))
  expect((await readFile(asset)).equals(original)).toBe(true)
})

it('ties image read sessions to a renderer and closes them on cancellation and reload', async() => {
  const src = await staged('verified')
  const owner = sender()
  const part = await readImageChunk(owner, { op: 'begin', src })
  if (!part) throw new Error('Expected a first chunk')
  await expect(readImageChunk(sender(), { op: 'next', id: part.id })).rejects.toThrow()
  await expect(stageMedia(owner, 'image', { op: 'cancel', id: part.id })).rejects.toThrow()
  await readImageChunk(owner, { op: 'cancel', id: part.id })
  await expect(readImageChunk(owner, { op: 'next', id: part.id })).rejects.toThrow()
  const existing = await readImageChunk(owner, { op: 'begin', src })
  if (!existing) throw new Error('Expected a first chunk')
  owner.emit('did-start-loading')
  await expect(readImageChunk(owner, { op: 'next', id: existing.id })).rejects.toThrow()
})

it('cleans up incomplete streams, empty images and failed imports', async() => {
  async function* interrupted() {
    yield Buffer.from('incomplete')
    throw new Error('Interrupted')
  }
  await expect(storeDiskImage(interrupted(), 'image/jpeg')).rejects.toThrow('Interrupted')
  await expect(staged('')).rejects.toThrow('size')
  await expect(importDiskImage(join(root, 'missing.png'))).rejects.toThrow()
  expect(await readdir(folder)).toEqual([])
})

it('isolates Blob uploads by WebContents and copies only verified, portable Base64', async() => {
  const owner = sender()
  const other = sender()
  const id = await stageMedia(owner, 'image', { op: 'begin', mime: 'image/avif' })
  const bytes = Buffer.alloc(768 * 1024 + 11, 45)
  await stageMedia(owner, 'image', { op: 'append', id, bytes: bytes.subarray(0, 5) })
  await expect(stageMedia(other, 'image', { op: 'finish', id })).rejects.toThrow()
  await stageMedia(owner, 'image', { op: 'append', id, bytes: bytes.subarray(5) })
  const src = await stageMedia(owner, 'image', { op: 'finish', id })
  await expect(stageMedia(owner, 'image', { op: 'finish', id })).rejects.toThrow()
  expect((await collect(src)).equals(bytes)).toBe(true)
  expect(await copyImageBase64(src)).toBe(true)
  expect(writeText.mock.calls[0][0] === 'data:image/avif;base64,' + bytes.toString('base64')).toBe(true)
})

it('disposes partial uploads on cancellation, invalid requests and renderer exit', async() => {
  const owner = sender()
  await expect(stageMedia(owner, 'image', { op: 'begin', mime: 'video/mp4' })).rejects.toThrow()
  const cancelled = await stageMedia(owner, 'image', { op: 'begin', mime: 'image/png' })
  await stageMedia(owner, 'image', { op: 'cancel', id: cancelled })
  const invalid = await stageMedia(owner, 'image', { op: 'begin', mime: 'image/png' })
  await expect(stageMedia(owner, 'image', { op: 'append', id: invalid, bytes: {} as Uint8Array })).rejects.toThrow()
  expect(await readdir(folder)).toEqual([])
  const interrupted = await stageMedia(owner, 'image', { op: 'begin', mime: 'image/png' })
  owner.emit('render-process-gone')
  await expect(stageMedia(owner, 'image', { op: 'finish', id: interrupted })).rejects.toThrow()
  await expect.poll(() => readdir(folder)).toEqual([])
})

it('retains split recovery references and UTF-16 buffered drafts, and only cleans with the app lock', async() => {
  const recovered = await staged('dirty')
  const buffered = await staged('buffered')
  const unused = await staged('orphan')
  const recovery = join(root, 'recovery', 'window')
  const archive = join(root, 'buffered-edit-history', 'tab')
  await mkdir(recovery, { recursive: true })
  await mkdir(archive, { recursive: true })
  await writeFile(join(recovery, 'doc.json'), JSON.stringify({ markdown: 'x'.repeat(768 * 1024 - 45) + recovered }))
  await writeFile(join(archive, 'page.md'), '![alt](' + buffered + ')', 'utf16le')
  await writeFile(join(folder, randomUUID() + '.tmp'), 'partial')
  await writeFile(join(folder, 'keep.png'), 'other')
  locked.mockReturnValue(false)
  await cleanDiskImagesOnStartup()
  expect(await collect(unused)).toEqual(Buffer.from('orphan'))
  locked.mockReturnValue(true)
  await cleanDiskImagesOnStartup()
  expect(await collect(recovered)).toEqual(Buffer.from('dirty'))
  expect(await collect(buffered)).toEqual(Buffer.from('buffered'))
  await expect(collect(unused)).rejects.toThrow()
  expect((await readdir(folder)).sort()).toEqual([
    diskImageInfo(recovered)?.filename, diskImageInfo(buffered)?.filename, 'keep.png'
  ].sort())
})

it('materializes a native drag from the staged original without decoding the marker as Base64', async() => {
  registerEmbeddedImageDrag()
  const src = await staged('drag')
  const owner = sender()
  const drag = handlers.get('mt::embedded-image::drag')
  if (!drag) throw new Error('Missing drag handler')
  await drag({ sender: owner }, src, 'leaf')
  const { file } = vi.mocked(owner.startDrag).mock.calls[0][0]
  expect(file).toMatch(/leaf\.png$/)
  expect(await readFile(String(file), 'utf8')).toBe('drag')
  await expect(drag({ sender: owner }, src.replace('~ami-', '~partial-'), 'leaf')).rejects.toThrow()
  expect(owner.startDrag).toHaveBeenCalledOnce()
})
