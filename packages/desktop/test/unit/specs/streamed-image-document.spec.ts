// @vitest-environment node
import { createHash } from 'node:crypto'
import { link, mkdtemp, readFile, rm, stat, unlink, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diskImageInfo, diskImageReferences, diskImageThreshold, withImageStorage } from '@shared/diskImage'
import { diskVideoThreshold } from '@shared/diskVideo'
import { encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'
import { inspectImageStorage, prepareImageConversion } from 'main_renderer/filesystem/imageConversion'
import { readDiskImage, storeDiskImage } from 'main_renderer/filesystem/diskImage'
import { diskImageSource, forEditor, matchesImageWrite, portableHtmlImages, streamHash, type ImageBaseline } from 'main_renderer/filesystem/imageStream'
import { scanImageSpans, rewriteSpans } from 'main_renderer/filesystem/imageSpans'
import {
  probeLargeMarkdown, readLargeFilePages, readLargeFileWindow, streamBufferedMarkdown, writeLargeFile,
  type LargeFileSource, type PagedMedia
} from 'main_renderer/filesystem/largeFile'
import { imageSourceFormat, loadProjectedMarkdownFile, readMarkdownSource, writeEmbeddedImages, writeMarkdownFile } from 'main_renderer/filesystem/markdown'

let root: string
let file: string
vi.mock('electron', () => ({ app: { getPath: () => root } }))
vi.mock('ced', () => ({ default: () => 'UTF-8' }))
const options = { encoding: { encoding: 'utf8', isBom: false }, lineEnding: 'lf' as const, adjustLineEndingOnSave: false }
beforeEach(async() => {
  root = await mkdtemp(join(tmpdir(), 'am-stream-'))
  file = join(root, 'images.md')
})
afterEach(async() => {
  vi.unstubAllGlobals()
  await rm(root, { recursive: true, force: true })
})

async function changeMetadata() {
  const before = await stat(file, { bigint: true })
  const alias = join(root, 'alias.md')
  await expect.poll(async() => {
    await link(file, alias)
    await unlink(alias)
    return (await stat(file, { bigint: true })).ctimeNs
  }).not.toBe(before.ctimeNs)
  expect((await stat(file, { bigint: true })).mtimeNs).toBe(before.mtimeNs)
}

async function convert(format: 'base64' | 'compact') {
  const { hash } = await inspectImageStorage(file)
  const prepared = await prepareImageConversion(file, format, hash)
  expect(prepared).toBeDefined()
  await prepared?.write()
}

async function openProjection() {
  const info = await probeLargeMarkdown(file)
  if (!info) throw new Error('Expected a page-backed file')
  return loadProjectedMarkdownFile(file, info, 'lf', true, 0, false)
}

describe('image streams', () => {
  it('finishes a macOS media scan when only ctime changes while reading', async() => {
    vi.stubGlobal('process', Object.create(process, { platform: { value: 'darwin' } }))
    const original = '\uFEFF# Test\r\n' + '正文\r\n'.repeat(160000)
    await writeFile(file, original, 'utf16le')
    const input = await diskImageSource(file)
    if (!input) throw new Error('Missing source')
    let length = 0
    for await (const part of input.source()) {
      if (!length) await changeMetadata()
      length += part.length
    }
    expect(length).toBe(original.length - 1)
    expect(input.baseline.savedContent?.sha256).toBe(await streamHash(file))
  })

  it('rejects a rewrite of an already scanned page without adopting the mixed digest', async() => {
    const original = '# Test\n' + 'line\n'.repeat(230000)
    await writeFile(file, original)
    const input = await diskImageSource(file)
    if (!input) throw new Error('Missing source')
    const scan = scanImageSpans(async function* () {
      let first = true
      for await (const part of input.source()) {
        if (first) {
          first = false
          await writeFile(file, original.replace('Test', 'Edit'))
          await utimes(file, new Date(), new Date(input.baseline.mtimeMs + 4000))
        }
        yield part
      }
    })
    await expect(scan).rejects.toThrow('changed on disk')
    expect(input.baseline.savedContent).toBeUndefined()
  })

  it('keeps the paged baseline after an early media hit and rejects same-size external edits', async() => {
    vi.stubGlobal('process', Object.create(process, { platform: { value: 'darwin' } }))
    const original = '\uFEFF# Test\n\nLiteral am3: example\n' + 'text\n'.repeat(230000)
    await writeFile(file, original)
    const info = await probeLargeMarkdown(file)
    if (!info) throw new Error('Missing source')
    const version = info.baseline.fileVersion
    await loadProjectedMarkdownFile(file, info, 'lf', true, 0, false)
    const source = { pathname: file, ...info }
    await changeMetadata()
    const [page] = await readLargeFileWindow(source, 0)
    expect(page.version).toBe(version)
    const copy = join(root, 'copy.md')
    await writeLargeFile(source, copy, '')
    expect(await readFile(copy, 'utf8')).toBe(original)
    const external = original.slice(0, -5) + 'edit\n'
    await writeFile(file, external)
    await expect(readLargeFileWindow(source, 0)).rejects.toThrow('changed on disk')
    await expect(writeLargeFile(source, file, '')).rejects.toThrow('changed on disk')
    expect(await readFile(file, 'utf8')).toBe(external)
  })

  it('projects staged Markdown images but leaves a directly opened .tmp file literal', async() => {
    const temporary = join(root, 'staged.tmp')
    const image = encodeCompactImage(Buffer.from('cover'), 'image/png')
    await writeFile(temporary, '\uFEFF![cover](' + image + ')', 'utf16le')
    const staged = await probeLargeMarkdown(temporary, true, true, file)
    const direct = await probeLargeMarkdown(temporary)
    if (!staged || !direct) throw new Error('Missing document')
    await expect(loadProjectedMarkdownFile(temporary, staged, 'lf', true, 0, false, true)).resolves.toBeDefined()
    await expect(loadProjectedMarkdownFile(temporary, direct, 'lf', true, 0, false, true)).resolves.toBeUndefined()
  })

  it('reuses compact ranges after two offset changes and distinguishes an external write from its own', async() => {
    const images = [Buffer.from('first'), Buffer.from('second')].map(bytes => encodeCompactImage(bytes, 'image/png'))
    const body = '![one](' + images[0] + ')\r\n\r\n![two](' + images[1] + ')'
    await writeFile(file, '\uFEFF' + body, 'utf16le')
    const info = await probeLargeMarkdown(file)
    if (!info) throw new Error('Missing image source')
    const projected = await loadProjectedMarkdownFile(file, info, 'lf', true, 0, false, true)
    if (!projected?.rawBaseline.exists || !projected.rawBaseline.rawSha256) throw new Error('Missing projection')
    let previousSha256 = projected.rawBaseline.rawSha256
    for (const title of ['新标题 😀', 'different']) {
      const saves: ImageBaseline[] = []
      await writeMarkdownFile(file, title + '\n' + projected.markdown, {
        ...options, previousSha256, onImageSaved: saved => { saves.push(saved) }
      })
      const expected = Buffer.from('\uFEFF' + title + '\n' + body.replaceAll('\r\n', '\n'), 'utf16le')
      expect(await readFile(file)).toEqual(expected)
      previousSha256 = createHash('sha256').update(expected).digest('hex')
      expect(saves).toMatchObject([{ rawSha256: previousSha256, sizeBytes: expected.length }])
      expect(await matchesImageWrite(file, previousSha256)).toBe(true)
    }
    const previous = await stat(file)
    await utimes(file, previous.atime, new Date(previous.mtimeMs + 2000))
    expect(await matchesImageWrite(file, previousSha256)).toBe(true)
    await writeFile(file, Buffer.alloc(previous.size, 1))
    await utimes(file, previous.atime, previous.mtime)
    expect(await matchesImageWrite(file, previousSha256)).toBe(false)
  })

  it.each(['utf8', 'utf16le'] as const)('edits and resaves paged %s text across a split marker without changing either image', async encoding => {
    const cover = encodeCompactImage(Buffer.from('cover'), 'image/png')
    const end = encodeCompactImage(Buffer.from('other'), 'image/png')
    const before = 'x'.repeat((encoding === 'utf8' ? 65536 : 32768) - 48) + '\n\n![a]('
    const between = ') 中文 😀' + ' text '.repeat(400) + '\r\n\r\n' + 'Plain text.\r\n\r\n'.repeat(12000) + '![b]('
    const original = before + cover + between + end + ')\n\nTail'
    await writeFile(file, '\uFEFF' + original, encoding)
    const info = await probeLargeMarkdown(file)
    if (!info) throw new Error('Expected a paged note')
    let media: PagedMedia | undefined
    const projected = await loadProjectedMarkdownFile(file, info, 'lf', true, 0, false, true,
      { force: true, accept: index => { media = index } })
    expect(projected).toBeUndefined()
    if (!media) throw new Error('Missing media index')
    expect(media.ranges).toHaveLength(2)
    const source = { ...info, media, pathname: file }
    const pages = await readLargeFilePages(source, 0, 8)
    expect(pages[0].text).toContain('data:image/png;am-compact=')
    expect(pages[0].text).not.toContain('~ami-')
    expect(await readLargeFilePages(source, 1, 1)).toEqual([pages[1]])
    const visible = pages.map(page => page.text).join('')
    expect(visible.replace(diskImageReferences(), 'marker')).toBe(before + 'marker' + between + 'marker)\n\nTail')
    const last = pages.at(-1)!
    const offset = last.text.length - 4
    const edits = JSON.stringify({ version: last.version, pages: [[last.index, { start: offset, end: last.text.length, text: 'Changed' }]] })
    const input = () => streamBufferedMarkdown(source, edits)
    let saved: LargeFileSource['baseline'] | undefined
    await writeEmbeddedImages(file, input, async() => { throw new Error('Unexpected full format scan') }, {
      onSaved: (_raw, paged) => { saved = paged }
    })
    expect(await readFile(file, 'utf16le')).toBe('\uFEFF' + original.replace('Tail', 'Changed'))
    if (!saved) throw new Error('Missing paged baseline')
    expect(saved.savedContent?.sha256).toBe(await streamHash(file))
    await changeMetadata()
    const [first] = await readLargeFileWindow({ pathname: file, baseline: saved, encoding: 'utf16le', bom: true }, 0)
    expect(first.text).toBe(original.slice(0, first.text.length))
    expect(first.version).toBe(saved.fileVersion)
  })

  it('honors a per-image override on repeated saves and strips editor hints from the file', async() => {
    const marker = await storeDiskImage((async function* () { yield Buffer.from('photo') })(), 'image/png')
    const compact = withImageStorage(marker, 'compact')
    const portable = withImageStorage(compact, 'base64')
    const url = 'data:image/png;base64,cGhvdG8='
    const original = '![a](' + url + ') ![b](' + url + ')'
    await writeFile(file, original)
    for (const preference of ['base64', 'compact'] as const) {
      await writeMarkdownFile(file, '![a](' + compact + ') ![b](' + url + ')', { ...options, preferredImageStorage: preference })
      const disk = await readFile(file, 'utf16le')
      expect(disk).toContain('![a](am3:')
      expect(disk).toContain('![b](' + url + ')')
      expect(disk).not.toContain('am-store')
    }
    expect(await imageSourceFormat(file, 'compact', portable, 0)).toBe('base64')
    await writeMarkdownFile(file, '![a](' + portable + ') ![b](' + url + ')', { ...options, preferredImageStorage: 'compact' })
    expect(await readFile(file, 'utf8')).toBe(original)
  })

  it('expands staged images in the selected format without changing existing Base64 images', async() => {
    const marker = await storeDiskImage((async function* () { yield Buffer.from('photo') })(), 'image/png')
    const old = '![photo](' + marker + ')'
    const portable = '![photo](data:image/png;base64,cGhvdG8=)'
    await writeMarkdownFile(file, old, { ...options, preferredImageStorage: 'base64' })
    expect(await readFile(file, 'utf8')).toBe(portable)
    const current = old + '\n\n![second](' + marker + ')'
    await writeMarkdownFile(file, current, { ...options, preferredImageStorage: 'compact' })
    const saved = await readFile(file, 'utf16le')
    expect(saved).toContain(portable + '\n\n![second](am3:')
    expect(saved).not.toContain('~ami-')
    expect((await readMarkdownSource(file, true)).markdown).toBe(current.replaceAll(marker, 'data:image/png;base64,cGhvdG8='))
  })

  it('keeps a large UTF-8 note paged when it contains only examples and a small Base64 image', async() => {
    const paragraphs = 'paragraph line\r\n\r\n'.repeat(500 * 1024)
    const inline = '![x](data:image/png;base64,YQ==)'
    const text = paragraphs + 'Example: am3: in regular text\n\n~~~md\n' + inline + '\n~~~\n\n' + inline
    await writeFile(file, text)
    expect(await openProjection()).toBeUndefined()
  })

  it('recognizes a single legacy compact image across a byte-scan seam in a large note', async() => {
    const url = encodeCompactImage(Buffer.of(97), 'image/png')
    // The byte scanner's first read includes a ten-byte overlap for "data:image/".
    const text = 'x'.repeat(diskImageThreshold + 2) + '\n\n![](' + url + ')'
    await writeFile(file, text)
    const projected = await openProjection()
    expect(projected?.markdown.slice(-128)).toContain('data:image/png;am-size=1;base64,~ami-')
  })

  it('uses the video threshold and decoded Base64 size when selecting editor attachments', () => {
    const video = { kind: 'video' as const, start: 0, end: 200, mime: 'video/mp4', header: 'data:video/mp4;am-size=100;base64,' }
    const header = 'data:image/png;base64,'
    const units = Math.ceil(diskImageThreshold / 3) * 4
    const image = { kind: 'base64' as const, start: 0, end: header.length + units, mime: 'image/png', header, padding: 2 }
    expect(forEditor([video, image], diskVideoThreshold - 1)).toEqual([])
    expect(forEditor([video, image], diskVideoThreshold)).toEqual([video])
    const larger = { ...image, padding: 1 }
    expect(forEditor([video, larger], diskImageThreshold * 2)).toEqual([larger])
  })

  it('keeps code literal and finds HTML, inline and reference destinations at arbitrary page cuts', async() => {
    const url = 'data:image/png;base64,' + Buffer.alloc(509, 2).toString('base64')
    const text = ['![a](' + url + ')', '', '<img src="' + url + '">', '', '[id]: ' + url + ' "title"', '',
      '`![code](' + url + ')`', '~~~md', '![x](' + url + ')', '~~~', 'ordinary text ' + url].join('\r\n')
    for (const n of [1, 51, 192, 193, 337, 1024]) {
      async function* input() {
        for (let i = 0; i < text.length; i += n) yield text.slice(i, i + n)
      }
      const spans = await scanImageSpans(input)
      expect(spans.map(s => text.slice(s.start, s.end))).toEqual([url, url, url])
      const output = []
      for await (const part of rewriteSpans(input, spans, async function* (_, data) { yield* data })) output.push(part)
      expect(output.join('')).toBe(text)
    }
  })

  it('converts complete image destinations without rewriting the prefix of a longer URI', async() => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" id="leaf"></svg>')
    const url = 'data:image/svg+xml;base64,' + svg.toString('base64')
    const text = [
      '![ordinary](' + url + ')',
      '![fragment](' + url + '#leaf)',
      '<img src="' + url + '#leaf">',
      '[id]: ' + url + '#leaf',
      '![reference][id]',
      '![malformed](' + url + '%20)'
    ].join('\n\n')
    await writeFile(file, text)
    expect(await inspectImageStorage(file)).toMatchObject({ compact: 0, base64: 1 })
    await convert('compact')
    const stored = await readFile(file, 'utf16le')
    expect(stored.match(/am3:/g)).toHaveLength(1)
    expect(stored).toContain(text.slice(text.indexOf('![fragment]')))
    expect((await readMarkdownSource(file, true)).markdown).toBe(text)
    await convert('base64')
    expect(await readFile(file, 'utf8')).toBe(text)
  })

  it('exports cached images as portable Base64 after moving them outside image syntax', async() => {
    const bytes = Buffer.from('illustration')
    const marker = await storeDiskImage((async function* () { yield bytes })(), 'image/png')
    const media = '![leaf](' + marker + ')'
    const text = [media, '~~~md\n' + media + '\n~~~', '`' + media + '`', '<!-- ' + media + ' -->',
      'Plain text ' + marker, '[link](' + marker + ')', '![with suffix](' + marker + '#leaf)'].join('\n\n')
    const expected = text.replaceAll(marker, 'data:image/png;base64,' + bytes.toString('base64'))
    await writeMarkdownFile(file, text, options)
    const stored = await readFile(file, 'utf16le')
    expect(stored).not.toContain('~ami-')
    expect(stored.match(/am3:/g)).toHaveLength(1)
    expect(stored).toContain(expected.slice(expected.indexOf('~~~md')))
    await rm(join(root, 'image-attachments'), { recursive: true })
    expect((await readMarkdownSource(file, true)).markdown).toBe(expected)
    await convert('base64')
    expect(await readFile(file, 'utf8')).toBe(expected)
  })

  it('retains trailing Base64 padding when split between pages', async() => {
    for (const padding of [0, 1, 2]) {
      const payload = Buffer.alloc(303 - padding, 3).toString('base64')
      const start = '![x](data:image/png;base64,' + payload.slice(0, -1)
      async function* pages() {
        yield start
        yield payload.slice(-1)
        yield ')'
        yield ' '.repeat(256)
      }
      const spans = await scanImageSpans(pages)
      expect(spans).toHaveLength(1)
      expect(spans[0].padding).toBe(padding)
    }
  })

  it('round trips a single incompressible image and a compact Markdown file both beyond 64 MiB', async() => {
    const part = createHash('shake256', { outputLength: 768 * 1024 }).update('large fixture').digest()
    const imageHash = createHash('sha256')
    async function* bytes() {
      for (let i = 0; i < 86; i++) {
        imageHash.update(part)
        yield part
      }
    }
    const marker = await storeDiskImage(bytes(), 'image/bmp')
    const source = '秋天\r\n\r\n![pic](' + marker + ' "original")\r\n'
    await writeMarkdownFile(file, source, options)
    expect((await stat(file)).size).toBeGreaterThan(64 * 1024 ** 2)
    const digest = await streamHash(file)
    // Discard the insertion cache to prove that only the Markdown file is needed.
    await rm(join(root, 'image-attachments'), { recursive: true })
    const loaded = await readMarkdownSource(file, true)
    expect(loaded.markdown).toBe(source)
    const verified = createHash('sha256')
    for await (const chunk of readDiskImage(marker)) verified.update(chunk)
    expect(verified.digest('hex')).toBe(imageHash.digest('hex'))
    await convert('base64')
    const expected = createHash('sha256').update('秋天\r\n\r\n![pic](data:image/bmp;base64,')
    const base64 = part.toString('base64')
    for (let i = 0; i < 86; i++) expected.update(base64)
    expected.update(' "original")\r\n')
    expect(await streamHash(file)).toBe(expected.digest('hex'))
    await convert('compact')
    expect(await streamHash(file)).toBe(digest)
  }, 120_000)

  it('reopens many compressed frames past the former aggregate Base64 limit and resaves the note', async() => {
    async function* chunks(value: number) {
      const part = Buffer.alloc(1024 ** 2, value)
      for (let i = 0; i < 50; i++) yield part
    }
    const a = await storeDiskImage(chunks(1), 'image/png')
    const b = await storeDiskImage(chunks(2), 'image/gif')
    const text = '![a](' + a + ')\n\n<img src="' + b + '">\n'
    await writeMarkdownFile(file, text, options)
    const stored = await readFile(file, 'utf16le')
    expect(stored).not.toContain('~ami-')
    expect(stored.match(/am3:ǿ/g)).toHaveLength(2)
    await rm(join(root, 'image-attachments'), { recursive: true })
    expect((await openProjection())?.markdown).toBe(text)
    const loaded = await readMarkdownSource(file, true)
    expect(loaded.markdown).toEqual(text)
    const sizes = [...loaded.markdown.matchAll(diskImageReferences())].map(m => diskImageInfo(m[0])?.size)
    expect(sizes).toEqual([50 * 1024 ** 2, 50 * 1024 ** 2])
    await writeMarkdownFile(file, 'notes\n' + loaded.markdown, { ...options, encoding: loaded.encoding })
    expect(await readFile(file, 'utf16le')).toEqual('\ufeffnotes\n' + stored.slice(1))
  }, 60_000)

  it('uses portable image URLs in HTML instead of private cache references', async() => {
    const input = Buffer.from('1234567')
    const marker = await storeDiskImage((async function* () { yield input })(), 'image/png')
    const parts = []
    for await (const part of portableHtmlImages('<img src="' + marker + '">')) parts.push(part)
    expect(Buffer.concat(parts).toString('utf8')).toBe('<img src="data:image/png;base64,' + input.toString('base64') + '">')
  })

  it('finds a small image after 65 MiB of paragraphs and preserves the original text and code', async() => {
    const prose = 'a regular line of text\r\n\r\n'.repeat(4096)
    const image = '![tail](data:image/gif;base64,R0lGODlh)'
    async function* note() {
      for (let offset = 0; offset < 65 * 1024 ** 2; offset += prose.length) yield prose
      yield '~~~md\r\n' + image + '\r\n~~~\r\n\r\n' + image + '\r\n'
    }
    await writeFile(file, note())
    const before = await streamHash(file)
    expect(await inspectImageStorage(file)).toMatchObject({ compact: 0, base64: 1 })
    await convert('compact')
    expect(await inspectImageStorage(file)).toMatchObject({ compact: 1, base64: 0 })
    await convert('base64')
    expect(await streamHash(file)).toBe(before)
  }, 120_000)

  it('leaves the original in place when the last integrity check fails', async() => {
    async function* chunks() {
      for (let n = 0; n < 6; n++) yield Buffer.alloc(1024 ** 2, n)
    }
    const marker = await storeDiskImage(chunks(), 'image/webp')
    await writeMarkdownFile(file, '![photo](' + marker + ')', options)
    const stored = await readFile(file, 'utf16le')
    const damaged = stored.slice(0, -7) + (stored.at(-7) === '秋' ? '春' : '秋') + stored.slice(-6)
    await writeFile(file, damaged, 'utf16le')
    await expect(convert('base64')).rejects.toThrow()
    expect(await readFile(file, 'utf16le')).toBe(damaged)
  })
})
