// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { diskImageReferences, diskImageThreshold } from '@shared/diskImage'
import { encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'
import * as worker from 'main_renderer/filesystem/compactImage/streamWorker'
import { savedImageFormat } from 'main_renderer/filesystem/imageStream'
import { imageSourceFormat, loadProjectedMarkdownFile } from 'main_renderer/filesystem/markdown'
import * as largeFile from 'main_renderer/filesystem/largeFile'
import * as storage from 'main_renderer/filesystem/imageStorage'
import { hasCompactImages, processImages } from 'main_renderer/filesystem/imageStorage'

vi.mock('electron', () => ({ app: { getPath: () => directory } }))
vi.mock('ced', () => ({ default: () => 'UTF-8' }))

let directory: string
let path: string
const bytes = Buffer.from('cover')
const url = 'data:image/png;base64,' + bytes.toString('base64')
const am3 = encodeCompactImage(bytes, 'image/png')
const markup = (src: string) => '![cover](' + src + ')\n\n'

beforeEach(async() => {
  directory = await mkdtemp(join(tmpdir(), 'am-source-'))
  path = join(directory, 'note.md')
})

afterEach(async() => {
  vi.restoreAllMocks()
  await rm(directory, { recursive: true, force: true })
})

it('reuses the complete media probe through 1 MiB and scans larger files before attaching the digest', async() => {
  const scan = vi.spyOn(storage, 'hasCompactImages')
  for (const size of [0, 1024 ** 2, 1024 ** 2 + 1]) {
    await writeFile(path, Buffer.alloc(size, 97))
    const info = await largeFile.probeLargeMarkdown(path)
    if (!info) throw new Error('Expected a file probe')
    expect(info.hasMediaPrefix).toBe(size > 1024 ** 2 ? undefined : false)
    await expect(loadProjectedMarkdownFile(path, info, 'lf', true, 0, false)).resolves.toBeUndefined()
    expect(scan).toHaveBeenCalledTimes(size > 1024 ** 2 ? 1 : 0)
    expect(info.baseline.savedContent?.sha256).toHaveLength(64)
  }
})

it('detects encoded image and video prefixes even after an ASCII-only probe sample', async() => {
  for (const encoding of ['utf8', 'utf16le', 'utf16be'] as const) {
    const data = Buffer.from('\uFEFF' + 'z'.repeat(40_000) + markup(am3), encoding === 'utf8' ? 'utf8' : 'utf16le')
    if (encoding === 'utf16be') data.swap16()
    await writeFile(path, data)
    expect((await largeFile.probeLargeMarkdown(path))?.hasMediaPrefix).toBe(true)
  }
  for (const size of [65535, 65536]) {
    await writeFile(path, 'data:video/'.padStart(size, 'x'))
    expect((await largeFile.probeLargeMarkdown(path))?.hasMediaPrefix).toBe(size === 65536)
  }
})

it('stops both readers at the first matching destination even without a projection', async() => {
  const closed = vi.fn()
  const decode = vi.spyOn(worker, 'decodeInWorker')
  async function* pages() {
    try {
      yield markup(url) + markup(am3) + '[other](link) '.repeat(2048)
      throw new Error('Read beyond the cover')
    } finally {
      closed()
    }
  }
  expect(await savedImageFormat(pages, randomUUID(), 'compact', url, 0, new AbortController().signal)).toBe('base64')
  expect(decode).not.toHaveBeenCalled()
  expect(closed).toHaveBeenCalledTimes(2)
})

it('keeps fence and comment context across syntax windows and matches mixed occurrences in order', async() => {
  const text = '[link](a) '.repeat(9000) + '\n\n'
  const example = markup(url)
  await writeFile(path, '~~~md\n' + text + example + '~~~\n\n<!--\n' + text + example + '-->\n\n' +
    '`' + example.trim() + '`\n\n' + markup(url + '#literal') + '<img src="' + am3 + '">\n\n' + text + '[cover]: ' + url)
  expect(await imageSourceFormat(path, 'base64', url, 0)).toBe('compact')
  expect(await imageSourceFormat(path, 'compact', url, 1)).toBe('base64')
  expect(await imageSourceFormat(path, undefined, url, 2)).toBe('compact')
  expect(await imageSourceFormat(path, 'base64', url, 2)).toBe('base64')
})

it('uses the file version for cold lookups and drops the result after replacement', async() => {
  await writeFile(path, markup(url))
  expect(await imageSourceFormat(path, 'compact', url, 0)).toBe('base64')
  const read = vi.spyOn(largeFile, 'streamBufferedMarkdown')
  expect(await imageSourceFormat(path, 'compact', url, 0)).toBe('base64')
  expect(read).not.toHaveBeenCalled()
  await writeFile(path, '\uFEFF' + markup(am3), 'utf16le')
  expect(await imageSourceFormat(path, 'base64', url, 0)).toBe('compact')
  expect(read).toHaveBeenCalled()
})

it('keeps the order of a Base64 cover and identical eagerly staged AM3 bytes', async() => {
  await writeFile(path, '\uFEFF' + markup(url) + markup(am3) + 'x'.repeat(diskImageThreshold / 2), 'utf16le')
  const info = await largeFile.probeLargeMarkdown(path)
  if (!info) throw new Error('Missing test document')
  await loadProjectedMarkdownFile(path, info, 'lf', true, 0, false, true)
  expect(await imageSourceFormat(path, 'compact', url, 0)).toBe('base64')
  expect(await imageSourceFormat(path, 'base64', url, 1)).toBe('compact')
})

it('counts a deferred AM3 image before a staged Base64 copy even before the first preview', async() => {
  const data = Buffer.from('deferred cover')
  const first = encodeCompactImage(data, 'image/png')
  const duplicate = 'data:image/png;base64,' + data.toString('base64')
  const large = 'data:image/png;base64,' + Buffer.alloc(diskImageThreshold).toString('base64')
  await writeFile(path, markup(first) + markup(duplicate) + markup(am3) + markup(large))
  const file = await largeFile.probeLargeMarkdown(path)
  if (!file) throw new Error('Missing test document')
  const opened = await loadProjectedMarkdownFile(path, file, 'lf', true, 0, false, true)
  const markers = Array.from((opened?.markdown ?? '').matchAll(diskImageReferences()), match => match[0])
  expect(markers[0]).toContain(';am-compact=')
  expect(markers[1]).toContain(';am-size=')
  expect(await imageSourceFormat(path, 'base64', markers[1], 0)).toBe('compact')
  expect(await imageSourceFormat(path, 'compact', markers[1], 1)).toBe('base64')
  const read = vi.spyOn(largeFile, 'streamBufferedMarkdown')
  expect(await imageSourceFormat(path, 'base64', markers[2], 0)).toBe('compact')
  expect(read).not.toHaveBeenCalled()
})

it.each(['am3:中文说明', am3.slice(0, -2)])('skips a corrupt AM3 destination before a valid cover (%s)', async broken => {
  await writeFile(path, markup(broken) + markup(url))
  expect(await imageSourceFormat(path, 'compact', url, 0)).toBe('base64')
})

it('propagates a read failure while identifying an AM3 record', async() => {
  let pass = 0
  async function* pages() {
    pass++
    if (pass === 2) throw new Error('File was removed')
    yield markup(encodeCompactImage(Buffer.from('read error'), 'image/png'))
  }
  await expect(savedImageFormat(pages, randomUUID(), 'compact', url, 0, new AbortController().signal))
    .rejects.toThrow('File was removed')
})

it.each([1, 2])('reuses the projection of %i compact images without rereading the document', async count => {
  await writeFile(path, '\uFEFF' + markup(am3).repeat(count) + 'x'.repeat(diskImageThreshold / 2), 'utf16le')
  const file = await largeFile.probeLargeMarkdown(path)
  if (!file) throw new Error('Missing test document')
  const opened = await loadProjectedMarkdownFile(path, file, 'lf', true, 0, false, true)
  const marker = diskImageReferences().exec(opened?.markdown ?? '')?.[0]
  if (!marker) throw new Error('Expected a projected image')
  expect(marker).toContain(count === 1 ? ';am-size=' : ';am-compact=')
  const read = vi.spyOn(largeFile, 'streamBufferedMarkdown')
  expect(await imageSourceFormat(path, 'base64', marker, 0)).toBe('compact')
  expect(read).not.toHaveBeenCalled()
})

it('cancels a lookup during a miss and closes the stream before the next page', async() => {
  const controller = new AbortController()
  const closed = vi.fn()
  async function* pages() {
    try {
      yield '[text](file) '.repeat(4096)
      controller.abort()
      yield 'another page'
      throw new Error('Did not stop')
    } finally {
      closed()
    }
  }
  await expect(savedImageFormat(pages, randomUUID(), 'compact', url, 0, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(closed).toHaveBeenCalledOnce()
})

it('skips an abandoned queue entry and leaves the worker available for a newer preview', async() => {
  const controller = new AbortController()
  const old = processImages(url, 'compactSource', controller.signal)
  controller.abort()
  const current = processImages(url, 'compactSource')
  await expect(old).rejects.toMatchObject({ name: 'AbortError' })
  expect((await current).markdown).toBe(am3)
})

it('keeps a small cover paged and detects Base64 crossing the byte probe boundary', async() => {
  await writeFile(path, markup(url) + '[text](file) '.repeat(700000))
  expect(await hasCompactImages(path, 'utf8', true, true)).toBe(false)
  await writeFile(path, 'a'.repeat(512 * 1024) + markup('data:image/png;base64,' + 'A'.repeat(12 * 1024 ** 2)))
  expect(await hasCompactImages(path, 'utf8', true, true)).toBe(true)
})
