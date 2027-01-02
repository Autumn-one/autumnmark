import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { rgPath } from '@vscode/ripgrep'
import { runRipgrepTextSearch, type SearchOptions } from '../../../src/main/ipc/ripgrepTextSearch'
import { runRipgrep, RipgrepSearchLimit } from '../../../src/main/ipc/ripgrepProcess'
import { encodeCompactImage } from '../../../src/main/filesystem/compactImage/codec'
import { diskImageThreshold } from '@shared/diskImage'
import type { RipgrepTextResult } from '../../../src/shared/ripgrep'
import { MARKDOWN_EXTENSIONS, MARKDOWN_INCLUSIONS } from '../../../src/common/filesystem/paths'

vi.mock('ced', () => ({ default: () => 'GB' }))

const directories: string[] = []
async function fixture() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-rg-test-'))
  directories.push(directory)
  return directory
}
afterEach(async() => {
  for (const directory of directories.splice(0)) {
    if (path.dirname(directory) !== os.tmpdir() || !path.basename(directory).startsWith('autumnmark-rg-test-'))
      throw new Error('Unexpected test directory')
    await rm(directory, { recursive: true, force: true })
  }
})

async function search(directory: string, query: string, options: SearchOptions = {}) {
  const results: RipgrepTextResult[] = []
  const status = await runRipgrepTextSearch(rgPath, [directory], query, { inclusions: ['*.md'], ...options },
    new AbortController().signal, result => results.push(result))
  return { results, status }
}

describe('media-aware ripgrep search', () => {
  it('agrees with ripgrep on literal matches, Unicode columns and previews on both sides of media', async() => {
    const directory = await fixture()
    const line = 'İ 🍂 kK K ſs 中文 [x].+ ![alt](data:image/png;base64,YQ==) 中文 K 🍂 [x].+'
    await writeFile(path.join(directory, 'note.md'), 'before\r\n' + line + '\r\n\n' + line + '\r\n')
    for (const [literal, regex] of [['k', 'k'], ['s', 's'], ['中文', '中文'], ['🍂', '🍂'], ['[x].+', '\\[x\\]\\.\\+']]) {
      const expected = await search(directory, regex, { isRegexp: true })
      const actual = await search(directory, literal)
      expect(actual).toEqual(expected)
      expect(actual.results[0].matches.length).toBeGreaterThanOrEqual(4)
    }
    const sensitive = await search(directory, 'k', { isCaseSensitive: true })
    expect(sensitive.results[0].matches).toHaveLength(2)
  }, 30_000)

  it('caps projected matches per file and suppresses media payload matches', async() => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'note.md'), '![x](data:image/png;base64,needle)\n' + 'needle '.repeat(600))
    const { results, status } = await search(directory, 'needle')
    expect(status.reasons).toEqual(['result-count'])
    expect(results[0].matches).toHaveLength(500)
    expect(results[0].matches[0].range).toEqual([[1, 0], [1, 6]])
  })

  it('maps compact Markdown and HTML image columns to the data URLs opened by the editor', async() => {
    const directory = await fixture()
    const bytes = Buffer.from('秋天'.repeat(400))
    const url = encodeCompactImage(bytes, 'image/png')
    const data = 'data:image/png;base64,' + bytes.toString('base64')
    const original = `![前🍂](${url}) needle <img src=${url}> needle`
    const expanded = `![前🍂](${data}) needle <img src="${data}"> needle`
    const text = '\uFEFF# title\r\n\r\n' + original + '\r\n'
    await writeFile(path.join(directory, 'compact.md'), Buffer.from(text, 'utf16le'))
    expect((await search(directory, 'am3:')).results).toEqual([])
    expect((await search(directory, url.slice(4, 12))).results).toEqual([])
    const { results, status } = await search(directory, 'needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches.map(match => match.range)).toEqual([
      [[2, expanded.indexOf('needle')], [2, expanded.indexOf('needle') + 6]],
      [[2, expanded.lastIndexOf('needle')], [2, expanded.length]]
    ])
    expect(JSON.stringify(results)).not.toContain(url)
    expect((await search(directory, 'needle')).results).toEqual(results)
  }, 30_000)

  it('searches before a damaged compact image without decoding or leaking its payload', async() => {
    const directory = await fixture()
    const text = `\uFEFFneedle ![preview](am3:¡${'秋'.repeat(300_000)})`
    await writeFile(path.join(directory, 'damaged.md'), Buffer.from(text, 'utf16le'))
    expect((await search(directory, '秋')).results).toEqual([])
    const { results, status } = await search(directory, 'needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches[0].preview.after).toBe(' ![preview]([image])')
  })

  it('keeps visible matches on both sides of a damaged record without publishing image text', async() => {
    const directory = await fixture()
    const payload = 'am3:¡' + '秋'.repeat(2400)
    const line = 'needle ![icon](' + payload + ') needle'
    await writeFile(path.join(directory, 'damaged.md'), Buffer.from('\ufeff' + line, 'utf16le'))
    const { results, status } = await search(directory, 'needle')
    expect(results[0].matches.map(match => match.range[0][1])).toEqual([0, line.lastIndexOf('needle')])
    expect(JSON.stringify(results)).not.toContain('秋')
    expect(status.reasons).toContain('read-or-encoding-error')
  })

  it('streams a large searchable body past the projection budget and remaps compact image columns', async() => {
    const directory = await fixture()
    const file = path.join(directory, 'large.md')
    const body = 'line '.repeat(200) + '\r\n'
    const rows = Math.ceil(17 * 1024 ** 2 / body.length)
    const url = encodeCompactImage(Buffer.from('A'), 'image/png')
    const marker = 'data:image/png;am-size=1;base64,~ami-' + '0'.repeat(64) + '~'
    const prefix = '![picture]('
    const tail = ') 搜索🍂needle'
    const expected = (prefix + marker + tail).lastIndexOf('needle')
    await writeFile(file, Buffer.from('\ufeff' + body.repeat(rows) + '\r\n' + prefix + url + tail, 'utf16le'))
    const { results, status } = await search(directory, 'needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches[0].range).toEqual([[rows + 1, expected], [rows + 1, expected + 6]])
    expect(results[0].matches[0].preview.before).toContain('[image]')
  }, 30_000)

  it.each(['base64', 'framed'])('maps text past a %s image to the staged editor reference', async storage => {
    const directory = await fixture()
    const bytes = Buffer.alloc(diskImageThreshold + 1, 1)
    const src = storage === 'framed' ? encodeCompactImage(bytes, 'image/png') : 'data:image/png;base64,' + bytes.toString('base64')
    const marker = `data:image/png;am-size=${bytes.length};base64,~ami-${'a'.repeat(64)}~`
    const row = (url: string) => `前🍂 ![image](${url}) needle`
    const contents = '# title\r\n\r\n' + row(src)
    await writeFile(path.join(directory, 'large.md'), storage === 'framed' ? Buffer.from('\ufeff' + contents, 'utf16le') : contents)
    const { results, status } = await search(directory, 'needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches[0].range).toEqual([[2, row(marker).indexOf('needle')], [2, row(marker).length]])
  }, 30_000)

  it('maps text after a long inline video to its editor attachment without indexing the payload', async() => {
    const directory = await fixture()
    const header = 'data:video/webm;base64,'
    const payload = 'YXNk'.repeat(32 * 1024)
    const note = (data: string) => '<video src="' + header + data + '"></video> 文字 needle'
    await writeFile(path.join(directory, 'video.md'), note(payload))
    const { results, status } = await search(directory, 'needle')
    const column = note('\uE200' + '\uE300'.repeat(16) + '\uE201').indexOf('needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches[0].range).toEqual([[0, column], [0, column + 6]])
    expect(results[0].matches[0].preview.before).toContain('[video]')
  }, 30_000)

  it('protects payloads, returns bounded previews and maps Unicode columns after multiple media', async() => {
    const directory = await fixture()
    const image = `data:image/png;base64,${'a'.repeat(2 * 1024 ** 2)}==`
    const video = `data:video/mp4;am-size=100;base64,${'a'.repeat(4096)}==`
    const line = `中文😀 ![needle](${image}) <video title="needle" src="${video}"></video> needle`
    await writeFile(path.join(directory, 'note.Md'), line)
    const { results, status } = await search(directory, 'needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches).toHaveLength(3)
    expect(results[0].matches.at(-1)?.range).toEqual([[0, line.lastIndexOf('needle')], [0, line.length]])
    expect(JSON.stringify(results).length).toBeLessThan(2000)
    expect(JSON.stringify(results)).toContain('[image]')
    expect((await search(directory, 'aaaa')).results).toEqual([])
    expect((await search(directory, 'data:video')).results).toEqual([])
  })

  it('invalidates clean/media classifications after edits, deletion and recreation', async() => {
    const directory = await fixture()
    const pathname = path.join(directory, 'note.md')
    await writeFile(pathname, 'aaaa body')
    expect((await search(directory, 'aaaa')).results).toHaveLength(1)
    await writeFile(pathname, '![alt](data:image/png;base64,aaaa) body')
    expect((await search(directory, 'aaaa')).results).toEqual([])
    await rm(pathname)
    expect((await search(directory, 'body')).results).toEqual([])
    await writeFile(pathname, 'new body')
    expect((await search(directory, 'body')).results[0].matches[0].range[0]).toEqual([0, 4])
  })

  it('uses the same ignore, hidden, extension and original size filters for both routes', async() => {
    const directory = await fixture()
    await mkdir(path.join(directory, '.git'))
    await writeFile(path.join(directory, '.gitignore'), 'ignored.md\n')
    await writeFile(path.join(directory, 'ignored.md'), 'needle ![alt](data:image/png;base64,aaaa)')
    await writeFile(path.join(directory, 'visible.MD'), 'needle')
    await writeFile(path.join(directory, '.hidden.md'), 'needle')
    if (process.platform === 'win32') execFileSync('attrib', ['+H', path.join(directory, '.hidden.md')], { windowsHide: true })
    await writeFile(path.join(directory, 'other.bin'), 'needle')
    expect((await search(directory, 'needle')).results.map(result => path.basename(result.filePath))).toEqual(['visible.MD'])
    expect((await search(directory, 'needle', { noIgnore: true, includeHidden: true })).results).toHaveLength(3)
    expect((await search(directory, 'needle', { noIgnore: true, maxFileSize: 10 })).results).toHaveLength(1)
    expect((await search(directory, 'needle', { inclusions: ['ignored.*'] })).results).toHaveLength(1)
  })

  it.each(['utf8', 'utf16le', 'utf16be'])('maps %s BOM text and excludes its media', async encoding => {
    const directory = await fixture()
    const line = '中文😀 ![alt](data:image/png;base64,aaaa) needle'
    let bytes = Buffer.from('\uFEFF' + line, encoding === 'utf8' ? 'utf8' : 'utf16le')
    if (encoding === 'utf16be') bytes = bytes.swap16()
    await writeFile(path.join(directory, 'note.md'), bytes)
    const { results, status } = await search(directory, 'needle')
    expect(status.limited).toBe(false)
    expect(results[0].matches[0].range[0]).toEqual([0, line.indexOf('needle')])
    expect((await search(directory, 'aaaa')).results).toEqual([])
  })

  it('reports unsupported media encoding and never falls back to searching the payload', async() => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'note.md'), Buffer.concat([
      Buffer.from([0xff]), Buffer.from(' ![alt](data:image/png;base64,aaaa) needle')
    ]))
    const result = await search(directory, 'aaaa')
    expect(result.results).toEqual([])
    expect(result.status.limited).toBe(true)
    expect(await readFile(path.join(directory, 'note.md'))).toContain(0xff)
  })

  it('filters greedy cross-media regexes and preserves literal PUA text', async() => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'note.md'), 'abc data:image/png;base64,aaaa def\n\uE400')
    expect((await search(directory, 'a.*|def', { isRegexp: true })).results).toEqual([])
    expect((await search(directory, '\uE400')).results[0].matches).toHaveLength(1)
  })

  it('preserves valid results while explicitly reporting a result budget', async() => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'note.md'), 'needle\n'.repeat(600))
    const result = await search(directory, 'needle')
    expect(result.results[0].matches).toHaveLength(500)
    expect(result.status).toMatchObject({ limited: true, reasons: ['result-count'] })
  })

  it('enforces the stdout byte limit before a newline or JSON parse', async() => {
    const directory = await fixture()
    const records: string[] = []
    await expect(runRipgrep(process.execPath,
      ['-e', "process.stdout.write('x'.repeat(2048)); setTimeout(() => {}, 30000)"], directory,
      new AbortController().signal, line => { records.push(line) }, 10, 1024)).rejects.toThrow(RipgrepSearchLimit)
    expect(records).toEqual([])
  })

  it.each([false, true])('cancels after publishing a result and removes temporary projections (regexp %s)', async isRegexp => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'note.md'), 'needle ![alt](data:image/png;base64,YQ==)')
    const before = new Set(await readdir(os.tmpdir()))
    const controller = new AbortController()
    await expect(runRipgrepTextSearch(rgPath, [directory], 'needle', { inclusions: ['*.md'], isRegexp }, controller.signal,
      () => controller.abort())).rejects.toThrow()
    const added = (await readdir(os.tmpdir())).filter(name => name.startsWith('autumnmark-search-') && !before.has(name))
    expect(added).toEqual([])
  })

  it('continues in another batch when projected documents exceed staging capacity', async() => {
    const directory = await fixture()
    const body = 'body\n'.repeat(Math.ceil(12 * 1024 ** 2 / 5))
    for (let index = 0; index < 4; index++)
      await writeFile(path.join(directory, `note${index}.md`), `![alt](data:image/png;base64,YQ==)\n${body}needle\n`)
    const { results, status } = await search(directory, 'needle')
    expect(results).toHaveLength(4)
    expect(status.limited).toBe(false)
    expect(new Set(results.map(item => item.filePath)).size).toBe(4)
  }, 30_000)

  it('preserves all extension cases, exclusions, multiple roots and followed link paths', async() => {
    const first = await fixture()
    const second = await fixture()
    for (const extension of MARKDOWN_EXTENSIONS) {
      const mixed = [...extension].map((char, index) => index % 2 ? char.toUpperCase() : char).join('')
      await writeFile(path.join(first, `中文 [${extension}].${mixed}`), 'needle ![alt](data:image/png;base64,YQ==)')
    }
    await mkdir(path.join(first, 'skip'))
    await writeFile(path.join(first, 'skip', 'hidden.md'), 'needle')
    await writeFile(path.join(second, 'clean.md'), 'needle')
    await symlink(second, path.join(first, 'linked'), process.platform === 'win32' ? 'junction' : 'dir')
    const options = { inclusions: [...MARKDOWN_INCLUSIONS], exclusions: ['skip'] }
    const result = await search(first, 'needle', options)
    expect(result.results).toHaveLength(11)
    expect(result.status.limited).toBe(false)
    const both: RipgrepTextResult[] = []
    await runRipgrepTextSearch(rgPath, [first, second], 'needle', options, new AbortController().signal, item => both.push(item))
    expect(both).toHaveLength(12)
    const followed = await search(first, 'needle', { ...options, followSymlinks: true })
    expect(followed.results).toHaveLength(12)
    expect(followed.results.some(item => item.filePath === path.join(first, 'linked', 'clean.md'))).toBe(true)
  }, 30_000)
})

it('searches a legacy Chinese media document with decoded columns', async() => {
  const dir = await fixture()
  const suffix = ' ![alt](data:image/png;base64,AAAA) needle'
  await writeFile(path.join(dir, 'gbk.md'), Buffer.concat([Buffer.from('c4e3bac3cac0bde7', 'hex'), Buffer.from(suffix)]))
  const { results, status } = await search(dir, 'needle')
  expect(status.limited).toBe(false)
  expect(results[0].matches[0].range[0]).toEqual([0, 4 + suffix.indexOf('needle')])
})
