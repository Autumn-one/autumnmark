import { beforeAll, describe, expect, it, vi } from 'vitest'
import { buildSearchProjection } from '../../../src/shared/searchProjection'
import { DocumentSearchScanner } from '../../../src/shared/documentSearch'
import { prepareBufferedEdit } from '../../../src/shared/bufferedEdit'
import { applyMarkdownEdits, type MarkdownEdit } from '../../../src/shared/markdownEdits'
import type { BufferedReplaceRequest, BufferedReplaceResponse } from '../../../src/renderer/src/services/bufferedReplace.worker'
import { getMarkdownToStateOptions } from '@muyajs/core/state/markdownToState'

const initial = { index: 0, start: 0, context: 0 }
const image = 'data:image/png;base64,YWJjYQ=='

describe('projected document coordinates', () => {
  it('matches regex lines across a payload larger than the raw line budget', () => {
    const prefix = 'before data:image/png;base64,'
    const scanner = new DocumentSearchScanner({ query: '(?<=after )(needle)$', caseSensitive: true, wholeWord: false, regexp: true }, initial)
    scanner.scan(prefix, false)
    for (let index = 0; index < 136; index++) scanner.scan('a'.repeat(256 * 1024), false)
    const batch = scanner.scan(') after needle', true)
    expect(batch.count).toBe(1)
    expect(batch.first).toMatchObject({ start: prefix.length + 34 * 1024 ** 2 + 8, groups: ['needle', 'needle'] })
  })
  it('streams a split URL and resumes a checkpoint from its raw context', async() => {
    const source = `left ${image} right right\r\nlast right`
    const pages = [source.slice(0, 12), source.slice(12, 29), source.slice(29)]
    const snapshot = await buildSearchProjection(pages)
    const options = { query: 'right', caseSensitive: true, wholeWord: false, regexp: false }
    const scanner = new DocumentSearchScanner(options, initial, undefined, snapshot.spans)
    const batch = scanner.scan(snapshot.text, true)
    expect(batch.count).toBe(3)
    expect(batch.first?.start).toBe(source.indexOf('right'))
    const raw = new DocumentSearchScanner(options, initial)
    for (const page of pages.slice(0, -1)) raw.scan(page.replace(/\r\n/g, '\n'), false)
    const result = raw.scan(pages[pages.length - 1].replace(/\r\n/g, '\n'), true)
    expect(result.count).toBe(3)
    const checkpoint = result.checkpoints[0]
    const replay = new DocumentSearchScanner(options, checkpoint, 2)
    expect(replay.scan(source.replace(/\r\n/g, '\n').slice(checkpoint.context), true).selected?.start)
      .toBe(source.lastIndexOf('right') - 1)
  })

  it('keeps literal Replace All edits outside media across page boundaries', async() => {
    const source = `aaaa ![aaaa](${image}) aaaa`
    const chunks = [source.slice(0, 19), source.slice(19, 28), source.slice(28)]
    const pages = chunks.map((text, index) => ({ text, index, count: chunks.length, startByte: 0, endByte: 0, sizeBytes: 0, version: 'test' }))
    const result = await prepareBufferedEdit({ kind: 'replace', query: 'a', replacement: 'x', caseSensitive: true, wholeWord: false },
      pages.length, index => pages[index], new Map(), [], text => text.length, new AbortController().signal)
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('Expected replacement')
    for (const { basis, edit } of result.changes) {
      if (edit) pages[basis.index].text = applyMarkdownEdits(pages[basis.index].text, [edit])
    }
    expect(pages.map(page => page.text).join('')).toBe(`xxxx ![xxxx](${image}) xxxx`)
  })
})

describe('buffered Markdown replacement worker', () => {
  let receive: (event: { data: BufferedReplaceRequest }) => void
  const responses: BufferedReplaceResponse[] = []
  beforeAll(async() => {
    const worker = { onmessage: undefined as typeof receive | undefined, postMessage: (value: BufferedReplaceResponse) => responses.push(value) }
    vi.stubGlobal('self', worker)
    await import('../../../src/renderer/src/services/bufferedReplace.worker')
    if (!worker.onmessage) throw new Error('Missing Replace All handler')
    receive = worker.onmessage
    vi.unstubAllGlobals()
  })
  function replace(source: string, query: string, replacement: string, regexp = false, chunkSize = 13, sourceMode = false, crlf = false) {
    responses.length = 0
    receive({ data: { type: 'begin', query, replacement, regexp, sourceMode, caseSensitive: true, wholeWord: false, crlf, options: getMarkdownToStateOptions({}) } })
    for (let start = 0; start < source.length; start += chunkSize)
      receive({ data: { type: 'page', text: source.slice(start, start + chunkSize) } })
    receive({ data: { type: 'prepare' } })
    const errors = responses.filter(response => 'error' in response)
    expect(errors).toEqual([])
    const edits: MarkdownEdit[] = responses.flatMap(response => 'edits' in response ? response.edits : [])
    return applyMarkdownEdits(source, edits)
  }

  it('uses the same ranges for multiline Find and Replace All across blocks and pages', () => {
    const lines = Array.from({ length: 10 }, (_, i) => '# 第' + i + '行' + '示例文字。'.repeat(6))
    const query = lines.join('\n')
    const source = '前文\n' + query + '\n\n' + query + '\n后文'
    const scanner = new DocumentSearchScanner({ query, caseSensitive: false, wholeWord: false, regexp: false }, initial)
    const ranges: number[][] = []
    for (let i = 0; i < source.length; i += 31) {
      scanner.scan(source.slice(i, i + 31), i + 31 >= source.length, undefined, (start, end) => ranges.push([start, end]))
    }
    expect(ranges).toEqual([[3, 3 + query.length], [5 + query.length, 5 + 2 * query.length]])
    expect(replace(source, query, '第一行\n第二行', false, 31, false, true))
      .toBe(source.replaceAll(query, '第一行\r\n第二行'))
    expect(replace(source, '前文\n' + lines[0], '序')).toBe('序' + source.slice(3 + lines[0].length))
    expect(replace(source, lines[9] + '\n\n' + lines[0], '中间')).toBe(source.replace(lines[9] + '\n\n' + lines[0], '中间'))
  })

  it('preserves Markdown structure and media while replacing text in different block types', () => {
    const source = `# needle\n\n- needle ![needle](${image})\n\n> needle\n\n\`\`\`js\nneedle\n\`\`\`\n`
    expect(replace(source, 'needle', 'changed')).toBe(source.replaceAll('needle', 'changed'))
  })

  it('matches source-mode regular expressions on the same physical lines as Find', () => {
    const marker = 'data:image/png;am-size=8388608;base64,~ami-' + 'b'.repeat(64) + '~'
    const compact = 'am3:¡' + '秋'.repeat(300)
    const source = [
      '- needle12 🍁 ![needle](' + marker + ')',
      '- needle34 ![photo](' + compact + ')',
      '',
      '~~~needle56',
      'needle78',
      '~~~'
    ].join('\n')
    const pattern = '^(- |~~~)needle(\\d+)'
    expect(replace(source, pattern, '$1item-$2', true, 5, true))
      .toBe(source.replace(new RegExp(pattern, 'gm'), '$1item-$2'))
    expect(replace(source, '秋|b{4}', 'wrong', true, 7, true)).toBe(source)
  })

  it('streams literal source queries longer than a single replacement command', () => {
    const query = '🍁叶'.repeat(120)
    const source = query + ' ![image](am3:¡' + query.replaceAll('🍁', '秋') + ') ' + query
    expect(replace(source, query, 'match', false, 8, true)).toBe(source.replaceAll(query, 'match'))
  })

  it('rejects captures over synthetic media but preserves original PUA characters', () => {
    const source = `abc ${image} tail\n\noriginal \uE400\n`
    expect(replace(source, 'abc(?=(.*))', '$1', true)).toBe(source)
    expect(replace(source, 'original (.*)', '$1', true)).toBe(`abc ${image} tail\n\n\uE400\n`)
  })

  it('skips a payload larger than the old block budget without retaining it in the parser', () => {
    const source = `![needle](data:image/png;base64,${'a'.repeat(34 * 1024 ** 2)}) after needle\n`
    expect(replace(source, 'needle', 'changed', false, 256 * 1024) === source.replaceAll('needle', 'changed')).toBe(true)
  })
})
