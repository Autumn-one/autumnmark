import { link, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { embeddedImageDestination } from '@muyajs/core/clipboard/pastedImageSources'
import { inspectImageStorage, prepareImageConversion, ImageSourceChanged } from 'main_renderer/filesystem/imageConversion'
import { imageSourceFormat, loadMarkdownFile, readMarkdownSource, writeMarkdownFile } from 'main_renderer/filesystem/markdown'
import { hasCompactImages, processImages } from 'main_renderer/filesystem/imageStorage'
import { decodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'

vi.mock('ced', () => ({ default: () => 'UTF-8' }))

const options = { encoding: { encoding: 'utf8', isBom: false }, lineEnding: 'lf' as const, adjustLineEndingOnSave: false }
const original = Buffer.from('ffd8ff004142f0d2ff', 'hex')
const src = 'data:image/jpeg;base64,' + original.toString('base64')
let directory: string
let file: string

beforeEach(async() => {
  directory = await mkdtemp(join(tmpdir(), 'autumnmark-image-storage-'))
  file = join(directory, 'note.md')
})
afterEach(async() => {
  await rm(directory, { recursive: true, force: true })
})

describe('plain text Markdown image storage', () => {
  it('stores the first image in the selected format and leaves existing images alone on text edits', async() => {
    const image = '![old](' + src + ')'
    const portable = { ...options, preferredImageStorage: 'base64' as const }
    const compact = { ...options, preferredImageStorage: 'compact' as const }
    await writeMarkdownFile(file, image, portable)
    expect(await readFile(file, 'utf8')).toBe(image)
    await writeMarkdownFile(file, 'Edit\n\n' + image, compact)
    expect(await readFile(file, 'utf8')).toBe('Edit\n\n' + image)

    const mixed = image + '\n\n![new](' + src + ')'
    await writeMarkdownFile(file, mixed, compact)
    const stored = await readFile(file, 'utf16le')
    expect(stored).toContain(image + '\n\n![new](am3:')
    for (const preferred of ['base64', 'compact'] as const) {
      expect(await imageSourceFormat(file, preferred, src, 0)).toBe('base64')
      expect(await imageSourceFormat(file, preferred, src, 1)).toBe('compact')
      expect(await imageSourceFormat(file, preferred, src, 2)).toBe(preferred)
      expect(await imageSourceFormat(undefined, preferred, src, 0)).toBe(preferred)
    }
    const reopened = await readMarkdownSource(file, true)
    expect(reopened.markdown).toBe(mixed)
    await writeMarkdownFile(file, 'Text\n\n' + mixed, { ...portable, encoding: reopened.encoding })
    expect(await readFile(file, 'utf16le')).toBe('\uFEFFText\n\n' + stored.slice(1))
  })

  it('uses compact storage in a new file and preserves it when adding a Base64 image via Save As', async() => {
    const image = '![old](' + src + ')'
    await writeMarkdownFile(file, image, { ...options, preferredImageStorage: 'compact' })
    const stored = await readFile(file, 'utf16le')
    expect(stored).toContain('![old](am3:')
    const copy = join(directory, 'copy.md')
    const newImage = '<img src="data:image/png;base64,YQ==">'
    await writeMarkdownFile(copy, image + '\n\n' + newImage, {
      ...options, preferredImageStorage: 'base64', previousPath: file
    })
    expect(await readFile(copy, 'utf16le')).toBe(stored + '\n\n' + newImage)
    expect(await readFile(file, 'utf16le')).toBe(stored)
  })

  it('saves new images as UTF-16LE text and reopens in the editor without touching code, videos or links', async() => {
    const plain = [
      '# 秋天 🍂', '', '![same][leaf]', '', '[leaf]: ' + src + ' "note"', '',
      '<img alt="图" src="' + src + '" width="45">', '', '![local](pine.png)', '',
      '`![example](' + src + ')`', '', '~~~md', '![sample](' + src + ')', '~~~', '',
      '<video src="data:video/mp4;base64,AQID"></video>', ''
    ].join('\n')
    const encoding = await writeMarkdownFile(file, plain, options)
    expect(encoding).toEqual({ encoding: 'utf16le', isBom: true })
    const disk = await readFile(file)
    expect(disk.subarray(0, 2)).toEqual(Buffer.from([255, 254]))
    const stored = new TextDecoder('utf-16le', { fatal: true }).decode(disk)
    const urls = stored.match(/am3:[\u00a1-\ufffd]+/g)
    expect(urls).toHaveLength(2)
    expect(urls?.[0]).toEqual(urls?.[1])
    expect(decodeCompactImage(urls?.[0] ?? '')).toEqual({ bytes: original, mime: 'image/jpeg' })
    expect(stored.split(src)).toHaveLength(3)
    expect((await loadMarkdownFile(file, 'lf')).markdown).toBe(plain)
    expect(await hasCompactImages(file, encoding.encoding)).toBe(true)
    const reopened = await readMarkdownSource(file, true, true)
    await writeMarkdownFile(file, reopened.markdown, { ...options, encoding: reopened.encoding })
    expect(await readFile(file)).toEqual(disk)
  })

  it('keeps Base64 on ordinary saves and converts both ways without changing line endings or hardlinks', async() => {
    const content = 'Text\r\n\r\n![x](' + src + ' "title")\n'
    await writeFile(file, content)
    const alias = join(directory, 'alias.md')
    await link(file, alias)
    const before = await inspectImageStorage(file)
    expect(before).toMatchObject({ base64: 1, compact: 0 })
    const compact = await prepareImageConversion(file, 'compact', before.hash)
    await compact?.write()
    expect((await stat(alias)).ino).toEqual((await stat(file)).ino)
    expect(await readFile(alias, 'utf16le')).toContain('![x](am3:')
    const packed = await inspectImageStorage(alias)
    expect(packed).toMatchObject({ base64: 0, compact: 1 })
    expect(await prepareImageConversion(alias, 'compact', packed.hash)).toBeUndefined()
    const base64 = await prepareImageConversion(alias, 'base64', packed.hash)
    await base64?.write()
    expect(await readFile(file, 'utf8')).toBe(content)
    await writeMarkdownFile(file, content + 'more', options)
    expect(await readFile(file, 'utf8')).toBe(content + 'more')
  })

  it('keeps exact link offsets after long prose, existing media, and code when embedding mixed sources', async() => {
    const video = 'data:video/mp4;base64,YQ=='
    const text = [
      '秋'.repeat(140_000),
      '![photo](' + src + ')',
      '<video src="' + video + '"></video>',
      '![unsupported](data:image/unrecognized;base64,AAAA)',
      '`![code](untouched.png)`',
      '<img width="96" src=local.png>',
      '![remote][ref] [keep][ref]',
      '[ref]: https://images.invalid/remote.png "caption"',
      '<video controls src="movie.mp4"></video>'
    ].join('\r\n\r\n')
    await writeFile(file, text)
    const before = await inspectImageStorage(file)
    expect(before.links.map(item => text.slice(item.start, item.end))).toEqual(['local.png', '[ref]', 'movie.mp4'])
    const edits = before.links.map(item => ({
      start: item.start, end: item.end, text: embeddedImageDestination(item, item.kind === 'image' ? src : video)
    }))
    const packed = await prepareImageConversion(file, 'compact', before.hash, edits)
    await packed?.write()
    const after = await inspectImageStorage(file)
    expect(after).toMatchObject({ compact: 3, base64: 0, links: [] })
    const portable = await prepareImageConversion(file, 'base64', after.hash)
    await portable?.write()
    const expected = text.replace('src=local.png', 'src="' + src + '"')
      .replace('[remote][ref]', '[remote](' + src + ' "caption")').replace('movie.mp4', video)
    expect(await readFile(file, 'utf8')).toBe(expected)
  })

  it('does not replace an externally edited document after a scan or during conversion', async() => {
    await writeFile(file, '![image](' + src + ')')
    const { hash } = await inspectImageStorage(file)
    const pending = await prepareImageConversion(file, 'compact', hash)
    await writeFile(file, 'written elsewhere')
    await expect(prepareImageConversion(file, 'compact', hash)).rejects.toBeInstanceOf(ImageSourceChanged)
    await expect(pending?.write()).rejects.toBeInstanceOf(ImageSourceChanged)
    expect(await readFile(file, 'utf8')).toBe('written elsewhere')
  })

  it('rejects corrupt records during explicit conversion and keeps malformed user text on ordinary saves', async() => {
    const invalid = '![image](am3:秋天)'
    await writeFile(file, invalid)
    const { hash } = await inspectImageStorage(file)
    const conversion = await prepareImageConversion(file, 'base64', hash)
    expect(conversion).toBeDefined()
    await expect(conversion?.write()).rejects.toThrow()
    expect(await readFile(file, 'utf8')).toBe(invalid)
    const sample = '![unfinished](data:image/png;base64,A)'
    const result = await processImages(sample, 'auto')
    expect(result.markdown).toBe(sample)
    await expect(processImages(sample, 'compact')).rejects.toThrow()
    await writeFile(file, sample)
    await writeMarkdownFile(file, sample + '\n\n![new](' + src + ')', { ...options, preferredImageStorage: 'compact' })
    expect(await readFile(file, 'utf16le')).toContain(sample + '\n\n![new](am3:')
  })

  it('leaves non-image documents and drawings in their original encoding', async() => {
    const note = '![linked](a.png)\n\n`![example](' + src + ')`'
    await writeMarkdownFile(file, note, options)
    expect(await readFile(file, 'utf8')).toEqual(note)
    const drawing = join(directory, 'image.excalidraw')
    const content = JSON.stringify({ image: '![sample](' + src + ')' })
    await writeMarkdownFile(drawing, content, options)
    expect(await readFile(drawing, 'utf8')).toBe(content)
  })
})
