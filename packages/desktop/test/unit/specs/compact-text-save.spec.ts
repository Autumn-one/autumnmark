// @vitest-environment node
import { blankCard } from '@shared/flashcards/cards'
import { cardsTrailer } from '@shared/flashcards/trailer'
import { projectedNote } from 'main_renderer/flashcards/projection'
import { createHash } from 'node:crypto'
import { link as hardlink, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diskImageReferences } from '@shared/diskImage'
import { LARGE_FILE_PAGE_BYTES, type LargeFileDraft } from '@shared/largeFile'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { pageTextEdit } from '@shared/markdownEdits'
import { encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'
import { prepareCompactTextSave } from 'main_renderer/filesystem/compactTextSave'
import { stageCompactText } from 'main_renderer/filesystem/compactSavePreparation'
import {
  BufferedMarkdownSyntax, bufferedFileIdentity, probeLargeMarkdown, readLargeFilePage, streamBufferedMarkdown,
  writeCompactText, type LargeFileSource, type PagedMedia
} from 'main_renderer/filesystem/largeFile'
import { loadProjectedMarkdownFile, writeEmbeddedImages } from 'main_renderer/filesystem/markdown'

let root: string
let pathname: string
vi.mock('electron', () => ({ app: { getPath: () => root } }))
vi.mock('ced', () => ({ default: () => 'UTF-8' }))

const compact = encodeCompactImage(Buffer.from('sample'), 'image/png')
const image = '![picture](' + compact + ')'
const columns = LARGE_FILE_PAGE_BYTES / 2

beforeEach(async() => {
  root = await mkdtemp(join(tmpdir(), 'compact-text-'))
  pathname = join(root, 'note.md')
})

afterEach(async() => {
  vi.restoreAllMocks()
  await rm(root, { recursive: true, force: true })
})

async function openNote(text: string, bom = true, encoding: 'utf16le' | 'utf8' = 'utf16le'): Promise<LargeFileSource & { media: PagedMedia }> {
  await writeFile(pathname, (bom ? '\uFEFF' : '') + text, encoding)
  const file = await probeLargeMarkdown(pathname, true)
  if (!file) throw new Error('Missing note')
  let media: PagedMedia | undefined
  await loadProjectedMarkdownFile(pathname, file, 'lf', true, 0, false, true, {
    force: true, accept: index => { media = index }
  })
  if (!media) throw new Error('Expected a paged media document')
  return { pathname, ...file, media }
}

function draft(source: LargeFileSource, pages: LargeFileDraft['pages']) {
  return JSON.stringify({ version: source.baseline.fileVersion, pages })
}

async function visibleText(source: LargeFileSource) {
  let text = ''
  for await (const page of streamBufferedMarkdown(source, '')) text += page
  return text
}

describe('text edits in paged compact documents', () => {
  it('retains the complete hidden suffix after an edit adjacent to a compact image', async() => {
    const tail = cardsTrailer({ documentId: crypto.randomUUID(), cards: [
      { ...blankCard(), question: 'Q', answers: ['answer'.repeat(20000)] }
    ] })
    const body = 'First\n\n' + image + '\n\nLast'
    const raw = await openNote(body + tail)
    const source = await projectedNote(raw)
    const visible = await visibleText(source)
    expect(visible).not.toContain('autumnmark:cards')
    const edit = pageTextEdit(visible, visible.replace('First', 'First line'))
    if (!edit) throw new Error('Missing patch')
    const plan = await prepareCompactTextSave(source, draft(source, [[0, edit]]))
    if (!plan) throw new Error('Missing compact save')
    const saved = await writeCompactText(plan)
    expect(await readFile(pathname, 'utf16le')).toBe('\uFEFF' + body.replace('First', 'First line') + tail)
    expect(await visibleText(await projectedNote({ ...raw, ...saved }))).toBe(visible.replace('First', 'First line'))
  })

  const table = '| Name | Count |\n| :--- | ---: |\n| North | 42 |\n| South | 9 |'
  const tabs = '<!-- tabs -->\n\n### | North\n\nFirst panel\n\n### | South\n\nSecond panel\n\n<!-- /tabs -->'
  const link = 'North [guide](https://example.org) and \x60inline\x60 code.'
  it.each([
    ['cell', table, 'North', '北站'],
    ['cell next to a link', table.replace('South', '[South](#station)'), 'North', '北站'],
    ['cover subtitle', '*North station*', 'North', '北站'],
    ['bold label', '**North** \x60station\x60', 'North', '北站'],
    ['tab title', tabs, 'North', '一号站'],
    ['escaped tab title', tabs.replace('| North', '\\| North'), 'North', '西门'],
    ['task', '- [x] North\n- [ ] South', 'North', '北站'],
    ['list', '1. North\n2. South', 'North', '北站'],
    ['quote', '> North\n> South', 'North', '北站'],
    ['inline Markdown', link, 'North', '北站'],
    ['Enter before formatted paragraph', 'Note\n\n' + link, 'Note\n\n', 'Note\n\nNew paragraph\n\n'],
    ['split a paragraph', 'North South', ' ', '\n\n'],
    ['CRLF', 'North South', ' ', '\r\n\r\n'],
    ['two paragraphs', 'North\n\nSouth', 'North\n\nSouth', 'North 1\n\nSouth 2']
  ])('matches the full writer for %s', async(_, body, find, replacement) => {
    const source = await openNote(body + '\n\n' + image)
    const original = await visibleText(source)
    const updated = original.replace(find, replacement)
    const edit = pageTextEdit(original, updated)
    if (!edit) throw new Error('Missing edit')
    const serialized = draft(source, [[0, edit]])
    const plan = await prepareCompactTextSave(source, serialized)
    if (!plan) throw new Error('Expected a direct text save')
    const reference = join(root, 'full.md')
    await writeEmbeddedImages(reference, () => streamBufferedMarkdown(source, serialized), { mode: 'compact' })
    const saved = await writeCompactText(plan)
    expect((await readFile(pathname)).equals(await readFile(reference))).toBe(true)
    expect(await visibleText({ ...source, ...saved })).toBe(updated)
  })

  it.each([image, table, '~~~ts\nconst x = 1\n~~~', 'Middle'])('keeps unchanged spans between edits on one page, case %#', async middle => {
    const source = await openNote('First\n\n' + middle + '\n\nLast\n\n' + image)
    const original = await visibleText(source)
    const updated = original.replace('First', 'First 😀').replace('Last', 'End')
    const edit = pageTextEdit(original, updated)
    if (!edit) throw new Error('Missing edit')
    const plan = await prepareCompactTextSave(source, draft(source, [[0, edit]]))
    if (!plan) throw new Error('Expected a direct text save')
    expect(plan.projection.pageShifts).toEqual([[0, 4]])
    const saved = await writeCompactText(plan)
    expect(await visibleText({ ...source, ...saved })).toBe(updated)
    expect(await readFile(pathname, 'utf16le')).toBe('\uFEFFFirst 😀\n\n' + middle + '\n\nEnd\n\n' + image)
  })

  it.each([
    [tabs, 'North', 'N--orth'], [tabs, 'North', 'N>orth'], [tabs, '<!-- tabs -->', '<!-- tabs'],
    [table, 'North', 'N|orth'], [table, 'North', 'N\x60orth'], [table, '---:', '--:'],
    [table.replace('South', '[South](#station)'), 'station', 'new'],
    ['**North**', 'North', '![North](am3:abc)'],
    [table, 'Name', 'Label'], [link, 'guide', 'other'], [link, 'inline', 'other'], [link, 'org', 'net'],
    ['North\\*', 'North', 'NorthX'], ['North', 'North', 'North---'], ['North', 'North', 'North\n\n    code'],
    ['North', 'North', 'North\n---'], ['North', 'North', 'North\n\n<!--'], ['    North', 'North', 'Northern'],
    ['[ref]: /North', 'North', 'other'], ['- [x] North', '[x]', '[ ]'], ['> North', '> ', ''],
    ['North', 'North', 'North\n\n\x60\x60\x60'], ['North', 'North', 'North\n\n[id]: am3:aaa']
  ])('requires reclassification for structural change %#', async(body, find, replacement) => {
    const source = await openNote(body + '\n\n' + image)
    const original = await visibleText(source)
    const edit = pageTextEdit(original, original.replace(find, replacement))
    if (!edit) throw new Error('Missing edit')
    expect(await prepareCompactTextSave(source, draft(source, [[0, edit]]))).toBeUndefined()
  })

  it('rejects edits inside a CRLF and edits sharing an unbounded paragraph across pages', async() => {
    const source = await openNote('Alpha\r\n\r\n' + 'a'.repeat(columns * 5) + '\n\n' + image)
    const insert = (start: number, text: string) => ({ start, end: start, text })
    expect(await prepareCompactTextSave(source, draft(source, [[0, insert(6, 'x')]]))).toBeUndefined()
    expect(await prepareCompactTextSave(source, draft(source, [[2, insert(2, '\n\n')]]))).toBeUndefined()
    const adjacent = draft(source, [[1, insert(columns - 2, 'am3')], [2, insert(0, ':')]])
    expect(await prepareCompactTextSave(source, adjacent)).toBeUndefined()
  })

  it('keeps physical and editor offsets distinct through growth, shrinkage and a second save', async() => {
    const line = 'Ordinary paragraph.\r\n\r\n'
    let text = 'Title\r\n\r\n' + image + '\r\n\r\n' + line.repeat(2000) + 'Middle 😀\r\n\r\n' + image + '\r\n\r\nTail'
    let source = await openNote(text)
    for (const replacement of ['改动😀', 'X']) {
      const first = await readLargeFilePage(source, 0)
      const second = await readLargeFilePage(source, 1)
      const offset = second.text.indexOf('Middle')
      expect(offset).toBeGreaterThan(0)
      const edits = draft(source, [
        [1, { start: offset, end: offset + 6, text: 'Middle' + replacement }],
        [0, { start: 0, end: first.text.indexOf('\r'), text: replacement }]
      ])
      const plan = await prepareCompactTextSave(source, edits)
      if (!plan) throw new Error('Expected a direct text save')
      const previous = source.media.ranges.map(range => range.diskEnd)
      const saved = await writeCompactText(plan)
      expect(source.media.ranges.map(range => range.diskEnd)).toEqual(previous)
      text = replacement + text.slice(text.indexOf('\r')).replace('Middle', 'Middle' + replacement)
      const expected = Buffer.from('\uFEFF' + text, 'utf16le')
      expect((await readFile(pathname)).equals(expected)).toBe(true)
      expect(saved.baseline.savedContent?.sha256).toBe(createHash('sha256').update(expected).digest('hex'))
      expect((await bufferedFileIdentity(pathname, true)).diskVersion).toBe(saved.baseline.fileVersion)
      expect(saved.projection.savedDraft).toBe(edits)
      expect(saved.projection.pageShifts).toEqual([
        [0, 2 * (replacement.length - first.text.indexOf('\r'))], [1, 2 * replacement.length]
      ])
      source = { ...source, baseline: saved.baseline, media: saved.media }
      expect((await visibleText(source)).replace(diskImageReferences(), compact)).toBe(text)
    }
  })

  it('preserves a marker crossing the page cut, including when the page count changes', async() => {
    const prefix = 'Header\n\n' + 'x'.repeat(columns - 58) + '\n\n'
    const text = prefix + image + ' after the picture'.repeat(160) + '\n\nTail'
    const source = await openNote(text)
    const marker = source.media.ranges[0]
    expect(marker.start).toBeLessThan(LARGE_FILE_PAGE_BYTES)
    expect(marker.end).toBeGreaterThan(LARGE_FILE_PAGE_BYTES)
    expect((await readLargeFilePage(source, 0)).text).not.toContain('~ami-')
    expect((await readLargeFilePage(source, 1)).text).toContain('~ami-')
    const grow = 'y'.repeat(columns)
    const edits = draft(source, [[0, { start: 1, end: 1, text: grow }]])
    const plan = await prepareCompactTextSave(source, edits)
    if (!plan) throw new Error('Expected a direct text save')
    const saved = await writeCompactText(plan)
    const next = { ...source, baseline: saved.baseline, media: saved.media }
    expect(saved.projection.firstReflowedPage).toBe(0)
    expect(saved.media.ranges[0].diskEnd).toBe(marker.diskEnd + LARGE_FILE_PAGE_BYTES)
    expect((await visibleText(next)).replace(diskImageReferences(), compact)).toBe('H' + grow + text.slice(1))
  })

  it('retains only the unaffected syntax prefix and cancels the old scanner', async() => {
    const text = image + '\n\n' + ('Plain text for an ordinary paragraph.\n\n').repeat(40000)
    const source = await openNote(text)
    const syntax = new BufferedMarkdownSyntax(source)
    await syntax.context(36, 36, [])
    const page = await readLargeFilePage(source, 36)
    const start = page.text.indexOf('ordinary')
    const plan = await prepareCompactTextSave(source, draft(source, [[36, { start, end: start, text: 'new ' }]]))
    if (!plan) throw new Error('Expected a direct text save')
    const saved = await writeCompactText(plan)
    const updated = { ...source, baseline: saved.baseline, media: saved.media }
    const next = syntax.afterSave(updated, saved.projection.firstReflowedPage)
    await expect(syntax.context(36, 36, [])).rejects.toThrow()
    const add = vi.spyOn(MarkdownContextIndex.prototype, 'addPage')
    const context = await next.context(36, 36, [])
    expect(add.mock.calls.length).toBeLessThan(16)
    expect(context).toEqual(await new BufferedMarkdownSyntax(updated).context(36, 36, []))
  })

  it('invalidates an earlier unsaved syntax change when the next edit is much later', async() => {
    const source = await openNote(image + '\n\n' + 'Ordinary text.\n\n'.repeat(46000))
    const syntax = new BufferedMarkdownSyntax(source)
    const old = draft(source, [[0, { start: 0, end: 0, text: '\x60\x60\x60ts\n' }]])
    expect((await syntax.context(17, 17, [], old)).openingFence).toBe('\x60\x60\x60ts')
    const page = await readLargeFilePage(source, 20)
    const start = page.text.indexOf('text')
    const plan = await prepareCompactTextSave(source, draft(source, [[20, { start, end: start, text: 'new ' }]]))
    if (!plan) throw new Error('Expected a direct text save')
    const saved = await writeCompactText(plan)
    const next = syntax.afterSave({ ...source, baseline: saved.baseline, media: saved.media }, saved.projection.firstReflowedPage)
    expect((await next.context(17, 17, [])).openingFence).toBeNull()
  })

  it('rejects a stale plan without overwriting an external change', async() => {
    const source = await openNote('Title\n\n' + image)
    const plan = await prepareCompactTextSave(source, draft(source, [[0, { start: 2, end: 3, text: 'new' }]]))
    if (!plan) throw new Error('Expected a direct text save')
    await writeFile(pathname, 'External')
    await expect(writeCompactText(plan)).rejects.toThrow(/changed on disk/)
    expect(await readFile(pathname, 'utf8')).toBe('External')
  })

  it('prepares only unchanged bytes and fills shifted patches before replacing the document', async() => {
    const text = 'First\n\n' + image + '\n\nMiddle\n\nLast\n\n' + ('Data'.repeat(256) + '\n\n').repeat(4500)
    const source = await openNote(text)
    const page = await readLargeFilePage(source, 0)
    const change = (value: string) => value.replace('First', '新增内容😀').replace('Middle', '小').replace('Last', '尾声')
    const edit = pageTextEdit(page.text, change(page.text))
    if (!edit) throw new Error('Missing edit')
    const plan = await prepareCompactTextSave(source, draft(source, [[0, edit]]))
    if (!plan) throw new Error('Expected a direct text save')
    const staged = await stageCompactText(plan, new AbortController().signal)
    if (!staged) throw new Error('Expected a staged document')
    const temp = (await readdir(root)).find(name => name.endsWith('.tmp'))
    if (!temp) throw new Error('Missing staged copy')
    const pending = await readFile(join(root, temp), 'utf16le')
    expect(pending.includes('新增内容')).toBe(false)
    expect(pending.includes('尾声')).toBe(false)
    expect((await readFile(pathname, 'utf16le')) === '\uFEFF' + text).toBe(true)
    const saved = await writeCompactText(plan, staged)
    const expected = Buffer.from('\uFEFF' + change(text), 'utf16le')
    expect((await readFile(pathname)).equals(expected)).toBe(true)
    expect(saved.baseline.savedContent?.sha256).toBe(createHash('sha256').update(expected).digest('hex'))
    expect(await readdir(root)).not.toContain(temp)
  })

  it.each(['source', 'temporary'])('rejects changes to the %s file while a prepared copy waits', async which => {
    const source = await openNote('Title\n\n' + image)
    const plan = await prepareCompactTextSave(source, draft(source, [[0, { start: 2, end: 3, text: 'new' }]]))
    if (!plan) throw new Error('Expected a direct text save')
    const staged = await stageCompactText(plan, new AbortController().signal)
    if (!staged) throw new Error('Expected a staged document')
    const temp = (await readdir(root)).find(name => name.endsWith('.tmp'))
    if (!temp) throw new Error('Missing staged copy')
    await writeFile(which === 'source' ? pathname : join(root, temp), 'External')
    const original = await readFile(pathname)
    await expect(writeCompactText(plan, staged)).rejects.toThrow(/changed/)
    expect(await readFile(pathname)).toEqual(original)
    expect(await readdir(root)).not.toContain(temp)
  })

  it('discards canceled preparations and saves linked documents through the normal writer', async() => {
    const source = await openNote('Title\n\n' + image)
    const plan = await prepareCompactTextSave(source, draft(source, [[0, { start: 2, end: 3, text: 'new' }]]))
    if (!plan) throw new Error('Expected a direct text save')
    const controller = new AbortController()
    controller.abort()
    await expect(stageCompactText(plan, controller.signal)).rejects.toThrow()
    const other = join(root, 'linked.md')
    await hardlink(pathname, other)
    const linked = await probeLargeMarkdown(pathname, true)
    if (!linked) throw new Error('Missing linked document')
    const current = { ...source, baseline: linked.baseline }
    const next = await prepareCompactTextSave(current, draft(current, [[0, { start: 2, end: 3, text: 'new' }]]))
    if (!next) throw new Error('Expected a direct text save')
    expect(await stageCompactText(next, new AbortController().signal)).toBeUndefined()
    await writeCompactText(next)
    expect(await readFile(other, 'utf16le')).toBe('\uFEFFTinewle\n\n' + image)
    expect((await readdir(root)).some(name => name.endsWith('.tmp'))).toBe(false)
  })

  it.each([
    ['mixed', image + '\n\n![small](data:image/png;base64,YQ==)', true, 'utf16le'],
    ['unquoted', '<div><img src=' + compact + '></div>', true, 'utf16le'],
    ['unresolved cache reference', image + '\n\n~amv-', true, 'utf16le'],
    ['without BOM', image, false, 'utf16le'],
    ['UTF-8', image, true, 'utf8']
  ] as const)('uses the full writer for %s media', async(_, body, bom, encoding) => {
    const source = await openNote('Title\n\n' + body, bom, encoding)
    expect(await prepareCompactTextSave(source, draft(source, [[0, { start: 1, end: 1, text: 'x' }]]))).toBeUndefined()
  })

  it.each([
    ['Code', '\x60\x60\x60'], ['HTML', '<!--'], ['Link', '['], ['am3', ':'], ['data:ima', 'ge/'],
    ['data:vid', 'eo/'], ['Private', '~ami-'], ['Video', '~amv-'], ['Break', '\n'], ['Indent', '\n    ']
  ])('declines changes to media syntax or boundaries after %s', async(prefix, change) => {
    const source = await openNote(prefix + '\n\n' + image)
    const edit = { start: prefix.length, end: prefix.length, text: change }
    expect(await prepareCompactTextSave(source, draft(source, [[0, edit]]))).toBeUndefined()
  })

  it('declines edits in a marker, an adjacent image paragraph or a split surrogate', async() => {
    const source = await openNote('Title 😀\n\nCaption\n' + image)
    const visible = await visibleText(source)
    for (const start of [visible.indexOf('😀') + 1, visible.indexOf('Caption'), visible.indexOf('~ami-') + 6]) {
      const edits = draft(source, [[0, { start, end: start, text: 'x' }]])
      expect(await prepareCompactTextSave(source, edits)).toBeUndefined()
    }
  })

  it('detects a token completed by an edit on the other side of a page cut', async() => {
    const text = 'a'.repeat(columns - 3) + 'am3' + 'b'.repeat(2000) + '\n\n' + image
    const source = await openNote(text)
    expect((await readLargeFilePage(source, 0)).text.endsWith('am3')).toBe(true)
    const edits = draft(source, [[1, { start: 0, end: 0, text: ':' }]])
    expect(await prepareCompactTextSave(source, edits)).toBeUndefined()
  })
})
