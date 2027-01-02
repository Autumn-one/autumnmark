import { chmod, link, mkdtemp, open, readFile, readdir, rm, stat, statfs, truncate, unlink, utimes, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import type * as FileSystemPromises from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import iconv from 'iconv-lite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BUFFERED_PAGE_END, LARGE_FILE_PAGE_BYTES, LARGE_FILE_RECOVERY_CHARS } from '@shared/largeFile'
import { MarkdownContextIndex } from '@shared/markdownContextIndex'
import { getMarkdownToStateOptions, parseMarkdownWithSourceOffsets } from '@muyajs/core/state/markdownToState'
import { hasReferenceDefinition, ReferenceDefinitionIndex } from '@muyajs/core/inline/referenceDefinitions'
import {
  BufferedMarkdownSyntax, bufferedDraftSnapshot, findInLargeFile, probeLargeMarkdown, readBufferedExportSnapshot, readLargeFilePage, readLargeFilePages,
  readLargeFileWindow, writeLargeFile, prepareLargeFileEdit, bufferedOffset, archiveBufferedRangeEdit, matchesLargeFileBaseline,
  archiveMayContainMedia
} from 'main_renderer/filesystem/largeFile'
import { loadProjectedMarkdownFile, readMarkdownSource } from 'main_renderer/filesystem/markdown'
import {
  applyRenderedRangeEdits, applyRenderedWindowEdits, excludeSyntheticFenceLines, excludeSyntheticTableHeader,
  getViewportReferenceLabels, limitFencedViewportRows, limitListViewportItems, limitTableViewportRows, pageTextEdit, preservePageLineEndings,
  extendMeasuredRange, getOrderedListStart, includeReadingPage, selectMarkdownViewport, sourceOffsetsWithoutPrefix, viewportFolds, viewportTextOffsets,
  withOrderedListStart, type ViewportRowOffsets
} from '@/components/editorWithTabs/largeFileText'
import { MemoryMarkdownBuffer } from '@/components/editorWithTabs/memoryMarkdownBuffer'
import { LargeFileViewport } from '@/components/editorWithTabs/largeFileViewport'
import type { IFileState } from '@shared/types/files'
import { renderedTextChanges } from '@/components/editorWithTabs/renderedTextChanges'
import { rebaseImagePageHistory, rebaseSavedPageHistory } from '@/components/editorWithTabs/bufferedSaveHistory'
import { applyMarkdownEdits } from '@shared/markdownEdits'
import * as reversibleText from '@shared/reversibleText'
import { compactPdfComments } from '@shared/pdfCommentCompaction'

vi.mock('node:fs/promises', async(importOriginal) => {
  const fs = await importOriginal<typeof FileSystemPromises>()
  return { ...fs, statfs: vi.fn(fs.statfs) }
})

describe('paged Find and Replace', () => {
  it('drops a background reload’s undo and speculative window without affecting the visible tab', () => {
    const viewport = sourceViewport()
    const background = 'reloaded'
    const controller = new AbortController()
    const tab = { fileId: background, key: 'before', draft: undefined, settings: '', index: 0, controller }
    const history = { undo: [], redo: [], pages: new Map() }
    viewport['_history'].set(background, history)
    viewport['_history'].set('current', history)
    viewport['_recentTabs'].set(background, tab)
    viewport['_warmTab'] = tab
    try {
      viewport.invalidateBackgroundTab(background)
      expect(viewport['_history'].has(background)).toBe(false)
      expect(viewport['_history'].get('current')).toBe(history)
      expect(viewport['_recentTabs'].has(background)).toBe(false)
      expect(controller.signal.aborted).toBe(true)
    } finally {
      viewport['_history'].delete('current')
      viewport['_history'].delete(background)
    }
  })

  it('parses short windows with source offsets locally and keeps long windows on the worker', async() => {
    const viewport = sourceViewport()
    const parser = viewport['_parser']
    const parse = vi.spyOn(parser, 'parse').mockResolvedValue(null)
    const options = getMarkdownToStateOptions({})
    const markdown = '# Header\r\n\r\n[link](url) 🦊'
    const result = await viewport['_parseWindow'](markdown, options, parser, () => true)
    expect(result?.prepared).toEqual(parseMarkdownWithSourceOffsets(markdown, options))
    expect(parse).not.toHaveBeenCalled()
    await viewport['_parseWindow']('x'.repeat(30_000), options, parser, () => true)
    expect(parse).toHaveBeenCalledOnce()
  })

  function sourceViewport() {
    const port = {
      sourceMode: () => true,
      sourceSelection: (revision: number) => revision === 7 ? { anchor: 0, focus: 3, text: '甲\n乙' } : undefined,
      bufferedSelectionChanged: vi.fn()
    }
    const viewport = new LargeFileViewport(port as unknown as ConstructorParameters<typeof LargeFileViewport>[0])
    viewport['_file'] = { id: 'current', lineEnding: 'crlf' } as IFileState
    viewport['_source'] = true
    viewport['_sourceRevision'] = 7
    return viewport
  }

  it('retains untouched CRLF pages across a source edit', () => {
    const viewport = sourceViewport()
    const pages = ['first\r\n', 'second\r\n'].map((text, index) => ({
      disk: { index, count: 2, text }, text, normalized: text.replace('\r\n', '\n')
    }))
    viewport['_pages'] = pages as typeof viewport['_pages']
    viewport['_savePatches'] = vi.fn(() => true)
    viewport['_recordEdit'] = vi.fn()
    viewport['_scheduleEditedEdge'] = vi.fn()
    Object.assign(viewport['port'], { publish: vi.fn(), updateSource: vi.fn() })
    viewport['_edit']('first\nsecond\n', 'first\nchanged\n')
    expect(viewport['_pages'][0]).toBe(pages[0])
    expect(viewport['_pages'][1].text).toBe('changed\r\n')
  })

  it('requires a current source selection or a complete matching buffered snapshot', async() => {
    const viewport = sourceViewport()
    expect(viewport.selectionForFind('other')).toBe('')
    expect(viewport.selectionForFind('current')).toBe('甲\n乙')
    viewport['_sourceRevision']++
    expect(viewport.selectionForFind('current')).toBe('')
    const range = { start: { page: 0, offset: 1 }, end: { page: 1, offset: 1 } }
    viewport['_documentRange'] = range
    viewport['_pages'] = [{ disk: { index: 0, count: 2 }, normalized: 'a甲\n' }] as typeof viewport['_pages']
    const read = vi.fn().mockResolvedValue([{ index: 0, text: 'a甲\r\n' }, { index: 1, text: '乙b' }])
    viewport['_readScanPages'] = read
    expect(viewport.selectionForFind('current')).toBe('')
    expect(read).not.toHaveBeenCalled()
    await viewport['_publishRange'](range)
    expect(viewport.selectionForFind('current')).toBe('甲\n乙')
    const longer = { ...range, end: { page: 1, offset: 70000 } }
    viewport['_documentRange'] = longer
    read.mockResolvedValue([{ index: 0, text: 'a甲\r\n' }, { index: 1, text: '乙'.repeat(70000) }])
    await viewport['_publishRange'](longer)
    expect(viewport.selectionForFind('current')).toBe('')
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('restores CRLF for multiline replacements on the short source path', async() => {
    const viewport = sourceViewport()
    const edit = vi.fn().mockResolvedValue(true)
    viewport['_editDocument'] = edit
    await viewport.replaceAll('甲\n乙', '首\n尾', false, false, false)
    expect(edit).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'replace', query: '甲\n乙', replacement: '首\r\n尾'
    }), true)
  })
})

describe('short table scroll range', () => {
  function tableViewport(height = 1600) {
    const container = document.createElement('div')
    const page = container.appendChild(document.createElement('div'))
    const element = page.appendChild(document.createElement('figure'))
    const editor = { domNode: container, flush: vi.fn() }
    type ViewportPort = ConstructorParameters<typeof LargeFileViewport>[0]
    const port: Pick<ViewportPort, 'editor' | 'stopSourceEndFollow'> = {
      editor: vi.fn().mockReturnValue(editor), stopSourceEndFollow: vi.fn()
    }
    const viewport = new LargeFileViewport(port as ViewportPort)
    viewport['_file'] = { id: 'table' } as IFileState
    viewport['_positions'] = [{ element, page: 0, offset: 0, index: 0 }]
    Object.defineProperty(container, 'clientHeight', { value: 800 })
    Object.defineProperty(container, 'scrollHeight', {
      get: () => height + (container.hasAttribute('data-table-scroll-buffer') ? 3200 : 0)
    })
    Object.defineProperty(page, 'offsetHeight', { value: height })
    page.getBoundingClientRect = () => new DOMRect(0, 0, 900, height)
    viewport['_bufferTableScroll'](container)
    return { container, viewport }
  }

  it.each([640, 800, 801])('does not pin a %i px table without real scroll travel', height => {
    const { container } = tableViewport(height)
    expect(container.hasAttribute('data-table-scroll-buffer')).toBe(false)
  })

  it('can remeasure the same step after the destination moves to a different disk window', () => {
    const { container, viewport } = tableViewport()
    const handoff = { direction: 1, pixels: 120, scrolled: 0 }
    viewport['_wheelHandoff'] = handoff
    viewport['_positionsReusable'] = true
    viewport['_renderedRange'] = {
      first: 0, end: 1, startOffset: 0, endOffset: 600,
      table: { index: 0, firstRow: 0, endRow: 20, prefix: '', clippedStart: true, startOffset: 0, endOffset: 600 }
    }
    viewport['_captureAnchor'] = y => ({ page: 3, offset: y ?? 0, inset: 0 })
    viewport['_sourceOffset'] = anchor => anchor.offset
    const expected = { anchor: { page: 3, offset: 120, inset: 0 }, shift: 120 }
    expect(viewport['_scrollAnchor'](container, handoff)).toEqual(expected)
    expect(viewport['_scrollAnchor'](container, handoff)).toEqual(expected)
    expect(handoff.pixels).toBe(120)
    viewport.takeScrollControl()
  })

  it.each([1, -1])('keeps new overflow during an outstanding window read in direction %i', async direction => {
    const { container, viewport } = tableViewport()
    const edge = direction > 0 ? 2400 : 1600
    const handoff = { direction, pixels: direction * 100, scrolled: 0 }
    container.scrollTop = edge - direction * 40
    viewport['_lastScrollTop'] = container.scrollTop
    viewport['_applyWheelHandoff'](container, handoff, 0, performance.now())
    expect(viewport['_atSliceLimit'](container, direction)).toBe(true)
    expect(viewport['_lastScrollTop']).toBe(edge - direction * 40)

    // The next load already owns the 60 px outside the rendered rows.
    handoff.pixels = direction * 60
    viewport['_lastScrollTop'] = container.scrollTop
    let resume: (() => void) | undefined
    viewport['_loadWindow'] = () => new Promise(resolve => { resume = () => resolve([]) })
    const loading = viewport.goTo(2, 'anchor', false, 0, undefined, false, { trackScroll: true, wheelHandoff: handoff })
    container.scrollTop += direction * 130
    viewport.onScroll()
    expect(handoff.pixels).toBe(direction * 190)
    expect(container.scrollTop).toBe(edge)
    viewport.onScroll()
    expect(handoff.pixels).toBe(direction * 190)
    container.scrollTop += direction * 700
    viewport.onScroll()
    expect(handoff.pixels).toBe(direction * container.clientHeight)
    expect(container.scrollTop).toBe(edge)
    container.scrollTop -= direction * 20
    viewport.onScroll()
    expect(viewport['_atSliceLimit'](container, direction)).toBe(false)
    viewport.composition(true)
    resume?.()
    await expect(loading).resolves.toBe(false)
    expect(container.hasAttribute('data-table-scroll-buffer')).toBe(false)
  })
})

describe('large-file pages', () => {
  let directory: string
  let pathname: string

  beforeEach(async() => {
    directory = await mkdtemp(path.join(tmpdir(), 'autumnmark-large-file-'))
    pathname = path.join(directory, 'document.md')
  })

  it('transcodes patched pages with a split suffix, preserving the original on failure', async() => {
    const text = 'Café\r\n' + 'x'.repeat(LARGE_FILE_PAGE_BYTES) + '尾' + '\r\n'.repeat(LARGE_FILE_PAGE_BYTES)
    await writeFile(pathname, '\uFEFF' + text)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing disk buffer')
    const input = { pathname, ...info }
    const page = await readLargeFilePage(input, 0)
    const edits = JSON.stringify({ version: page.version, pages: [[0, { start: 0, end: 1, text: 'K' }]] })
    await expect(writeLargeFile(input, pathname, edits, undefined, undefined, false, undefined,
      { encoding: 'iso88591', bom: false, tail: 0, ending: 'lf' })).rejects.toThrow('cannot be represented')
    expect(await readFile(pathname, 'utf8')).toBe('\uFEFF' + text)
    const result = await writeLargeFile(input, pathname, edits, 'lf', undefined, false, undefined,
      { encoding: 'utf16le', bom: false, tail: 1, ending: 'lf' })
    expect(result.projection).toBeUndefined()
    expect(await readFile(pathname, 'utf16le')).toBe('Kafé\n' + 'x'.repeat(LARGE_FILE_PAGE_BYTES) + '尾\n')
  })

  it('keeps page projection after a saved newline policy when only the first page changes', async() => {
    const text = 'first\n' + 'x'.repeat(2 * LARGE_FILE_PAGE_BYTES) + '\nend\n'
    await writeFile(pathname, text)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing disk buffer')
    const input = { pathname, ...info }
    const page = await readLargeFilePage(input, 0)
    expect(page.count).toBeGreaterThan(1)
    const draft = JSON.stringify({ version: page.version, pages: [[0, { start: 0, end: 1, text: 'F' }]] })
    const policy = { encoding: 'utf8', bom: false, ending: 'lf', tail: 1, onlyEditedTail: true } as const
    const saved = await writeLargeFile(input, pathname, draft, undefined, undefined, false, undefined, policy)
    expect(saved.projection?.pageShifts).toEqual([])
    expect(await readFile(pathname, 'utf8')).toBe('F' + text.slice(1))
    const updated = { ...input, baseline: saved.baseline }
    const last = await readLargeFilePage(updated, page.count - 1)
    const pos = last.text.length
    const edit = JSON.stringify({ version: last.version, pages: [[last.index, { start: pos, end: pos, text: '\n' }]] })
    await writeLargeFile(updated, pathname, edit, undefined, undefined, false, undefined, policy)
    expect(await readFile(pathname, 'utf8')).toBe('F' + text.slice(1))
  })

  it('can remove just the BOM without normalizing line endings or trailing blanks', async() => {
    const text = 'a\r\nb\n\n'
    await writeFile(pathname, '\uFEFF' + text)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing disk buffer')
    await writeLargeFile({ ...info, pathname }, pathname, '', undefined, undefined, false, undefined,
      { encoding: 'utf8', bom: false, ending: 'lf' })
    expect(await readFile(pathname, 'utf8')).toBe(text)
  })

  it('hashes the exact bytes after alternating unchanged blocks around edits and a short final block', async() => {
    const text = Array.from({ length: 135 }, (_, i) => String.fromCharCode(65 + i % 26).repeat(LARGE_FILE_PAGE_BYTES - 1) + '\n').join('') + '尾声'
    await writeFile(pathname, text)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing disk buffer')
    const source = { pathname, ...info }
    const start = 103 * LARGE_FILE_PAGE_BYTES
    const pages = [[103, { start: 0, end: 2, text: '改变' }], [0, { start: 0, end: 1, text: '标题' }]]
    const draft = JSON.stringify({ version: info.baseline.fileVersion, pages })
    expect(await archiveMayContainMedia(source, draft)).toBe(false)
    expect(await archiveMayContainMedia(source, draft.replace('标题', ';'))).toBe(false)
    expect(await archiveMayContainMedia(source, draft.replace('标题', ';BaSe64,'))).toBe(true)
    const expected = '标题' + text.slice(1, start) + '改变' + text.slice(start + 2)
    const { baseline } = await writeLargeFile(source, pathname, draft)
    expect(baseline.savedContent?.sha256).toBe(createHash('sha256').update(expected).digest('hex'))
    expect(await readFile(pathname, 'utf8')).toBe(expected)
  })

  it.each(['utf8', 'utf16be', 'utf16le'])('detects an archived %s attachment assembled over a read boundary', async encoding => {
    const width = encoding === 'utf8' ? 1 : 2
    await writeFile(pathname, iconv.encode('x'.repeat(2 * 1024 ** 2 / width - 4) + ';base64,AA==', encoding))
    const info = await probeLargeMarkdown(pathname, true)
    if (!info) throw new Error('Missing disk buffer')
    const draft = JSON.stringify({ version: info.baseline.fileVersion, pages: [] })
    expect(info.encoding).toBe(encoding)
    const source = { ...info, pathname }
    expect(await archiveMayContainMedia(source, draft)).toBe(true)
  })

  it('prepares local edits around the middle page seam of a 1 GiB file', async() => {
    const middle = 512 * 1024 ** 2
    const index = middle / LARGE_FILE_PAGE_BYTES
    const handle = await open(pathname, 'w')
    try {
      await handle.truncate(1024 ** 3)
      await handle.write(Buffer.alloc(16 * 1024, 0x61), 0, 16 * 1024, 0)
      await handle.write(Buffer.from('left\r\nright\r\n'), 0, 13, middle - 6)
    } finally {
      await handle.close()
    }

    const info = await probeLargeMarkdown(pathname, false, false)
    if (!info) throw new Error('Missing disk buffer')
    const source = { pathname, ...info }
    const [left, right] = await readLargeFilePages(source, index - 1, 2)
    expect(left.endByte).toBe(middle)
    expect(right.startByte).toBe(middle)
    const endOfLeft = left.text.replace(/\r\n/g, '\n').length
    const replacement = ('Unicode text 中文 😀.\r\n').repeat(31000)
    for (const position of [
      { page: index - 1, offset: endOfLeft - 2 },
      { page: index, offset: 0 },
      { page: index, offset: 1 }
    ]) {
      const result = await prepareLargeFileEdit(source, '', {
        kind: 'range', range: { start: position, end: position }, replacement
      }, [], new AbortController().signal)
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') throw new Error('Expected a local patch')
      expect(result.changes).toHaveLength(1)
      expect(result.changes[0]).toMatchObject({
        basis: { index: position.page },
        edit: { text: replacement }
      })
    }
    expect((await stat(pathname)).size).toBe(1024 ** 3)
  }, 20000)

  it('reports source offsets for editable empty paragraphs between text blocks', () => {
    const markdown = 'First\n\n\n\n\nSecond\n'
    const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
    expect(state).toMatchObject([
      { name: 'paragraph', text: 'First' },
      { name: 'paragraph', text: '' },
      { name: 'paragraph', text: '' },
      { name: 'paragraph', text: 'Second' }
    ])
    expect(offsets).toEqual([0, 7, 9, 10])
  })

  it('maps positions after large inline media and preserves payloads inside code', () => {
    const image = '![Image](data:image/png;base64,' + 'A'.repeat(12 * 1024 ** 2) + ')'
    const literal = '![Literal](data:image/png;base64,' + 'B'.repeat(128 * 1024) + ')'
    const markdown = '# Start\n\n' + image + '\n\n~~~text\n' + literal + '\n~~~\n\n# End\n'
    const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
    expect(state).toMatchObject([
      { name: 'atx-heading', text: '# Start' },
      { name: 'paragraph', text: image },
      { name: 'code-block', text: literal },
      { name: 'atx-heading', text: '# End' }
    ])
    expect(offsets).toEqual([0, markdown.indexOf(image), markdown.indexOf('~~~text'), markdown.indexOf('# End')])
  })

  afterEach(async() => {
    await rm(directory, { recursive: true, force: true })
  })

  it('rejects unsupported binary data when no text encoding is available', async() => {
    await writeFile(pathname, Buffer.from([0xff]))
    await truncate(pathname, 65 * 1024 ** 2)
    await expect(readMarkdownSource(pathname, false)).rejects.toThrow(/too large to load/)
  })

  it('preserves the source when the destination or undo archive lacks space', async() => {
    const markdown = '# Original text\n'
    await writeFile(pathname, markdown)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Expected a paged document')
    const source = { pathname, ...info }
    const disk = { ...await statfs(directory, { bigint: true }), bavail: 0n }
    const archive = path.join(directory, 'undo')
    const range = { start: { page: 0, offset: 0 }, end: { page: 0, offset: BUFFERED_PAGE_END } }

    vi.mocked(statfs).mockResolvedValueOnce(disk)
    await expect(writeLargeFile(source, path.join(directory, 'copy.md'), '')).rejects.toThrow(/disk space/)
    expect(await readdir(directory)).toEqual(['document.md'])

    vi.mocked(statfs).mockResolvedValueOnce(disk)
    await expect(archiveBufferedRangeEdit(source, archive, '', range, '', new AbortController().signal)).rejects.toThrow(/disk space/)
    expect(await readdir(archive)).toEqual([])
    expect(await readFile(pathname, 'utf8')).toBe(markdown)
  })

  it.each(['utf8', 'utf16le', 'utf16be'] as const)('reads contiguous %s scan batches at the same boundaries as individual pages', async encoding => {
    const markdown = ('# Unicode section\r\n\r\n' + 'abcd👩🏽‍🚀中文'.repeat(1700) + '\r\n\r\n').repeat(46)
    await writeFile(pathname, iconv.encode(markdown, encoding, { addBOM: encoding !== 'utf8' }))
    const info = await probeLargeMarkdown(pathname)
    expect(info?.encoding).toBe(encoding)
    if (!info) throw new Error('Missing scan source')
    const source = { pathname, ...info }
    const pages = [...await readLargeFilePages(source, 0, 8), ...await readLargeFilePages(source, 8, 8)]
    expect(pages).toEqual(await Promise.all(pages.map(page => readLargeFilePage(source, page.index))))
    expect(pages.slice(0, -1)).toEqual(pages.slice(1).map((next, index) => ({ ...pages[index], endByte: next.startByte })))
    expect(pages.map(page => page.text).join('')).toBe(markdown.slice(0, pages.reduce((length, page) => length + page.text.length, 0)))
    await expect(readLargeFilePages(source, 0, 9)).rejects.toThrow('Invalid page range')
  })

  it('checks the HTML snapshot limit against both disk bytes and unsaved edits', async() => {
    const limit = 16 * 1024 ** 2
    await writeFile(pathname, 'x'.repeat(limit))
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Expected a paged document')
    const source = { pathname, ...info }
    await expect(readBufferedExportSnapshot(source, '')).resolves.toHaveLength(limit)
    const page = await readLargeFilePage(source, 0)
    const draft = JSON.stringify({ version: page.version, pages: [[0, { start: 0, end: 0, text: 'x' }]] })
    await expect(readBufferedExportSnapshot(source, draft)).resolves.toBeNull()
    await truncate(pathname, limit + 1)
    const larger = await probeLargeMarkdown(pathname)
    if (!larger) throw new Error('Missing oversized document')
    await expect(readBufferedExportSnapshot({ pathname, ...larger }, '')).resolves.toBeNull()
  })

  it('preserves UTF-8 boundaries and finds text across pages', async() => {
    const first = 'a'.repeat(LARGE_FILE_PAGE_BYTES - 2) + '😀'
    const second = 'suffix' + 'b'.repeat(LARGE_FILE_PAGE_BYTES)
    await writeFile(pathname, '\uFEFF' + first + second)
    const info = await probeLargeMarkdown(pathname, true)
    if (!info) throw new Error('Missing file')
    const source = { pathname, ...info }
    const page = await readLargeFilePage(source, 0)
    const tail = await readLargeFilePage(source, 1)
    expect(page.text).toBe(first)
    expect(tail.text).toBe(second)
    expect(tail.startByte).toBe(page.endByte)
    await expect(findInLargeFile(source, '', '😀suffix', 0, 0, new AbortController().signal))
      .resolves.toEqual({ page: 0, start: first.length - 2, end: first.length })
  })

  it('marks a shifted page boundary even if the save keeps the original byte length', async() => {
    const markdown = 'a'.repeat(2 * LARGE_FILE_PAGE_BYTES - 1) + '\n# Next page\n' + 'b'.repeat(LARGE_FILE_PAGE_BYTES)
    await writeFile(pathname, markdown)
    const info = await probeLargeMarkdown(pathname, true)
    if (!info) throw new Error('Expected a paged document')
    const source = { pathname, ...info }
    const page = await readLargeFilePage(source, 1)
    const edit = { start: page.text.length - 1, end: page.text.length, text: 'a' }
    const draft = JSON.stringify({ version: page.version, pages: [[1, edit]] })
    const { baseline, projection } = await writeLargeFile(source, pathname, draft)

    expect(projection?.pageShifts).toEqual([])
    expect(projection?.firstReflowedPage).toBe(1)
    const savedPage = await readLargeFilePage({ ...source, baseline }, 1)
    expect(savedPage.endByte).toBeGreaterThan(page.endByte)
  })

  it('rewrites only the edited page and refuses to overwrite a replaced source', async() => {
    const first = '# Heading\r\n' + 'a'.repeat(LARGE_FILE_PAGE_BYTES)
    const second = 'other text ending\r\n' + 'z'.repeat(LARGE_FILE_PAGE_BYTES)
    await writeFile(pathname, '\uFEFF' + first + second)
    const info = await probeLargeMarkdown(pathname, true)
    if (!info) throw new Error('Missing file')
    const source = { pathname, ...info }
    const page = await readLargeFilePage(source, 0)
    const replacement = pageTextEdit(page.text, page.text.replace('Heading', '更新'))
    const edits = JSON.stringify({ version: page.version, pages: [[0, replacement]] })
    await expect(readBufferedExportSnapshot(source, edits)).resolves.toBe(
      (first.replace('Heading', '更新') + second).replaceAll('\r\n', '\n')
    )

    const copy = path.join(directory, 'edited.md')
    await writeLargeFile(source, copy, edits)
    expect(await readFile(copy, 'utf8')).toBe('\uFEFF' + first.replace('Heading', '更新') + second)
    await writeFile(pathname, '# External revision\n')
    await expect(writeLargeFile(source, pathname, edits)).rejects.toThrow('changed on disk')
    expect(await readFile(pathname, 'utf8')).toBe('# External revision\n')
  })

  it.each([4, 44000, 220000])('keeps pending edits after a timestamp change before the first save (%i lines)', async lines => {
    const original = '\uFEFF# Original\r\n' + 'Text\r\n'.repeat(lines)
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    await loadProjectedMarkdownFile(pathname, info, 'lf', true, 0, false)
    const source = { pathname, ...info }
    const page = await readLargeFilePage(source, 0)
    const edit = pageTextEdit(page.text, page.text.replace('Original', 'Edited'))
    const draft = JSON.stringify({ version: page.version, pages: [[0, edit]] })
    const before = await stat(pathname)
    await utimes(pathname, before.atime, new Date(before.mtimeMs + 4000))
    const pages = await readLargeFileWindow(source, page.count - 1)
    expect(pages.at(-1)?.version).toBe(page.version)
    await writeLargeFile(source, pathname, draft)
    expect(await readFile(pathname, 'utf8')).toBe(original.replace('Original', 'Edited'))
  })

  it('rejects a same-size external edit outside the encoding sample before the first save', async() => {
    const original = 'a'.repeat(3 * LARGE_FILE_PAGE_BYTES) + 'original'
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const source = { pathname, ...info }
    const external = original.replace('original', 'external')
    await writeFile(pathname, external)
    await utimes(pathname, new Date(), new Date(info.baseline.mtimeMs + 4000))
    await expect(readLargeFileWindow(source, 0)).rejects.toThrow('changed on disk')
    await expect(writeLargeFile(source, pathname, '')).rejects.toThrow('changed on disk')
    expect(await readFile(pathname, 'utf8')).toBe(external)
  })

  it('checks saved bytes when a file changes timestamps without changing size', async() => {
    const markdown = 'Saved paragraph\n'
    await writeFile(pathname, markdown)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const destination = path.join(directory, 'saved.md')
    const { baseline } = await writeLargeFile({ pathname, ...info }, destination, '')
    const written = await stat(destination)
    await utimes(destination, written.atime, new Date(written.mtimeMs + 4000))
    await expect(matchesLargeFileBaseline(destination, baseline)).resolves.toBe(true)

    await writeFile(destination, 'Other paragraph\n')
    await expect(matchesLargeFileBaseline(destination, baseline)).resolves.toBe(false)
  })

  it('reads and saves after metadata-only changes after saving', async() => {
    const original = '# Original heading\n\n' + 'Paragraph text.\n\n'.repeat(LARGE_FILE_PAGE_BYTES / 8)
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const source = { pathname, ...info }
    await chmod(pathname, 0o444)
    await chmod(pathname, 0o644)
    const page = await readLargeFilePage(source, 0)
    const firstEdit = pageTextEdit(page.text, page.text.replace('Original', 'Saved'))
    const { baseline } = await writeLargeFile(source, pathname, JSON.stringify({ version: page.version, pages: [[0, firstEdit]] }))

    const before = await stat(pathname, { bigint: true })
    const secondName = path.join(directory, 'linked.md')
    await expect.poll(async() => {
      await link(pathname, secondName)
      await unlink(secondName)
      return (await stat(pathname, { bigint: true })).ctimeNs
    }).not.toBe(before.ctimeNs)
    const after = await stat(pathname, { bigint: true })
    expect(after.ino).toBe(before.ino)
    expect(after.mtimeNs).toBe(before.mtimeNs)
    expect(after.size).toBe(before.size)

    const saved = { ...source, baseline }
    const [firstPage, secondPage] = await Promise.all([readLargeFilePage(saved, 0), readLargeFilePage(saved, 1)])
    expect(firstPage.text).toMatch(/^# Saved heading\n/)
    expect(secondPage.text).toContain('Paragraph text.')
    const nextEdit = pageTextEdit(firstPage.text, firstPage.text.replace('Saved', 'Updated'))
    const updated = await writeLargeFile(saved, pathname, JSON.stringify({ version: firstPage.version, pages: [[0, nextEdit]] }))
    expect(await readFile(pathname, 'utf8')).toBe(original.replace('Original', 'Updated'))

    const external = original.replace('Original', 'Outside')
    await writeFile(pathname, external)
    await expect(writeLargeFile({ ...source, baseline: updated.baseline }, pathname, '')).rejects.toThrow('changed on disk')
    expect(await readFile(pathname, 'utf8')).toBe(external)
  })

  it('keeps the original line endings outside the edit', () => {
    expect(preservePageLineEndings('a\r\nb\nc\r\nd', 'a\nb\nB\nc\nd', false)).toBe('a\r\nb\nB\r\nc\r\nd')
  })

  it('uses the same disk buffer for a small Markdown file', async() => {
    await writeFile(pathname, '# Small\n')
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    await expect(readLargeFilePage({ pathname, ...info }, 0)).resolves.toMatchObject({ count: 1, text: '# Small\n' })
  })

  it('permits a valid archive ID in addition to the inline draft budget', async() => {
    await writeFile(pathname, '# Document\n')
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing disk buffer')
    const source = { pathname, ...info }
    const edit = { start: 0, end: 0, text: '' }
    const draft = { version: source.baseline.fileVersion, pages: [[0, edit]] }
    edit.text = 'a'.repeat(LARGE_FILE_RECOVERY_CHARS - JSON.stringify(draft).length)
    const snapshot = '92a47d6a-7eb4-4205-9c98-60d13533fcf3'
    expect(bufferedDraftSnapshot(JSON.stringify(draft))).toBeUndefined()
    expect(bufferedDraftSnapshot(JSON.stringify({ ...draft, snapshot }))).toBe(snapshot)
    expect(() => bufferedDraftSnapshot(JSON.stringify({ ...draft, snapshot: 'a'.repeat(snapshot.length) })))
      .toThrow('Invalid buffered snapshot')

    edit.text += 'a'
    for (const serialized of [JSON.stringify(draft), JSON.stringify({ ...draft, snapshot })]) {
      expect(() => bufferedDraftSnapshot(serialized)).toThrow('recovery limit')
      await expect(writeLargeFile(source, pathname, serialized)).rejects.toThrow('recovery limit')
    }
  })

  it.each(['utf16le', 'utf16be'] as const)('buffers Han-heavy %s text without a BOM', async(encoding) => {
    const markdown = '# 中文开头\r\n\r\n' + '这是中文文档的测试段落，包含普通汉字和标点符号。\r\n\r\n'.repeat(2600)
    await writeFile(pathname, iconv.encode(markdown, encoding, { addBOM: false }))
    const info = await probeLargeMarkdown(pathname)
    expect(info).toMatchObject({ encoding, bom: false, lineEnding: 'crlf' })
    if (!info) throw new Error('Expected a disk-backed document')
    const source = { pathname, ...info }
    const pages = await readLargeFilePages(source, 0, 8)
    expect(pages.map(page => page.text).join('')).toBe(markdown)
    const edit = { start: 2, end: 6, text: '改过的标题' }
    await writeLargeFile(source, pathname, JSON.stringify({ version: info.baseline.fileVersion, pages: [[0, edit]] }))
    const expected = applyMarkdownEdits(markdown, [edit])
    expect(await readFile(pathname)).toEqual(iconv.encode(expected, encoding, { addBOM: false }))
  })

  it.each(['utf16le', 'utf16be'] as const)('buffers and saves %s without disturbing its BOM or surrogate pairs', async(encoding) => {
    const encode = (text: string) => {
      const bytes = Buffer.from('\uFEFF' + text, 'utf16le')
      return encoding === 'utf16be' ? bytes.swap16() : bytes
    }
    const left = 'a'.repeat(LARGE_FILE_PAGE_BYTES / 2 - 1) + '😀'
    const right = 'Before change' + 'n'.repeat(1200) + '\n\n' + 'Paragraph.\n\n'.repeat(6000)
    await writeFile(pathname, encode(left + right))
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing encoded buffer')
    expect(info).toMatchObject({ bom: true, encoding })
    const source = { pathname, ...info }
    const part = await readLargeFilePage(source, 0)
    const next = await readLargeFilePage(source, 1)
    expect(part.text).toBe(left)
    expect(next.text.startsWith('Before change')).toBe(true)
    const edit = pageTextEdit(next.text, next.text.replace('Before change', '已更改'))
    const draft = JSON.stringify({ version: part.version, pages: [[next.index, edit]] })
    const edited = path.join(directory, 'encoded-copy.md')
    await writeLargeFile(source, edited, draft)
    expect(await readFile(edited)).toEqual(encode(left + right.replace('Before change', '已更改')))
  })

  it('buffers Windows-1252 and rejects edits that cannot be represented', async() => {
    const text = '# Prix et échéances\n\n' + 'Le prix de la pièce est de 4 €. Une offre réservée à Noël.\n\n'.repeat(2600)
    const bytes = iconv.encode(text, 'cp1252')
    await writeFile(pathname, bytes)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing Windows-1252 buffer')
    expect(info.encoding).toBe('cp1252')
    await expect(probeLargeMarkdown(pathname, false, false)).resolves.toBeNull()
    const source = { pathname, ...info }
    const page = await readLargeFilePage(source, 0)
    const start = page.text.indexOf('4 €')
    const createDraft = (text: string) => JSON.stringify({
      version: page.version, pages: [[0, { start, end: start + 3, text }]]
    })
    await expect(writeLargeFile(source, pathname, createDraft('汉字'))).rejects.toThrow('cannot be represented')
    expect(await readFile(pathname)).toEqual(bytes)
    await writeLargeFile(source, pathname, createDraft('5 €'))
    expect(await readFile(pathname)).toEqual(iconv.encode(text.replace('4 €', '5 €'), 'cp1252'))
  })

  it('resumes a fenced code block in windows that begin beyond its opening line', async() => {
    const lines = Array.from({ length: 12000 }, (_, i) => 'const sample' + i + ' = "abcdefghi"').join('\n')
    const input = '# Before\n\n~~~ts linenums\n' + lines + '\n~~~\n\n# After\n'
    await writeFile(pathname, input)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const source = { pathname, ...info }
    const pages = await readLargeFileWindow(source, 3)
    const context = await new BufferedMarkdownSyntax(source).context(pages[0].index, pages.at(-1)?.index ?? 0, [])
    expect(context).toMatchObject({ openingFence: '~~~ts linenums', endsInsideFence: true })
    const prefix = context.openingFence + '\n'
    const prepared = parseMarkdownWithSourceOffsets(prefix + pages.map(page => page.text).join(''), {})
    const full = parseMarkdownWithSourceOffsets(input, {}).state.find(node => node.name === 'code-block')
    const code = prepared.state[0]
    expect(code).toMatchObject({ name: 'code-block', meta: full?.meta })
    if (code.name !== 'code-block' || !full) throw new Error('Expected the same fenced code context')
    expect(full.text).toContain(code.text)
    expect(sourceOffsetsWithoutPrefix(prepared.offsets, prefix)).toEqual([0])
  })

  it('looks up a forward reference with the same definition as the whole document parser', async() => {
    const target = 'Read [the guide][guide].\n\n'
    const filler = 'Paragraph before the reference definition.\n\n'.repeat(4500)
    const input = target + filler +
      '~~~text\n[guide]: https://example.invalid/code\n~~~\n\n' +
      '<!--\n[guide]: https://example.invalid/comment\n-->\n\n' +
      '[GUIDE]: https://example.com/guide "Guide"\n'
    await writeFile(pathname, input)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const pages = await readLargeFileWindow({ pathname, ...info }, 0)
    const visible = parseMarkdownWithSourceOffsets(pages.map(page => page.text).join(''), {})
    const index = new BufferedMarkdownSyntax({ pathname, ...info })
    const context = await index.context(0, pages.at(-1)?.index ?? 0, getViewportReferenceLabels(visible.state))
    expect(context.definitionsBefore).toEqual([])
    expect(context.definitionsAfter).toEqual(['[GUIDE]: https://example.com/guide "Guide"'])
    const fromContext = context.definitionsAfter.map(text => ({ name: 'paragraph' as const, text }))
    const expected = new ReferenceDefinitionIndex().collect(parseMarkdownWithSourceOffsets(input, {}).state)
    expect(new ReferenceDefinitionIndex().collect(fromContext).get('guide')).toEqual(expected.get('guide'))
  })

  it('edits the body without writing a synthetic opening or close into the file', () => {
    const [before, after] = excludeSyntheticFenceLines(
      '~~~ts\noriginal\n~~~\n', '~~~ts\nmodified\n~~~\n', true, true
    )
    expect([before, after]).toEqual(['original\n', 'modified\n'])
    expect(() => excludeSyntheticFenceLines(
      '~~~ts\noriginal\n~~~\n', '~~~go\noriginal\n~~~\n', true, true
    )).toThrow('original fence')
  })

  it('opens and edits GBK without splitting a multibyte character on a long physical line', async() => {
    const text = 'A' + '简体中文旧文档缓冲分页检查常见字符'.repeat(5800) + '\r\n尾部标记\r\n'
    const original = iconv.encode(text, 'gbk')
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    expect(info?.encoding).toBe('gbk')
    if (!info) throw new Error('Missing original GBK buffer')
    const source = { pathname, ...info }
    const pages = await readLargeFileWindow(source, 1)
    expect(pages[0].endByte).toBe(LARGE_FILE_PAGE_BYTES + 1)
    expect(pages[1].startByte).toBe(pages[0].endByte)
    expect(pages[1].text).toBe(iconv.decode(original.subarray(pages[1].startByte, pages[1].endByte), 'gbk'))
    const match = await findInLargeFile(source, '', '尾部标记', 0, 0, new AbortController().signal)
    expect(match).not.toBeNull()
    const edit = { start: 1, end: 3, text: '换字€' }
    const draft = JSON.stringify({ version: info.baseline.fileVersion, pages: [[1, edit]] })
    await writeLargeFile(source, pathname, draft)
    const expected = Buffer.concat([
      original.subarray(0, pages[1].startByte),
      iconv.encode(applyMarkdownEdits(pages[1].text, [edit]), 'gbk'),
      original.subarray(pages[1].endByte)
    ])
    expect(await readFile(pathname)).toEqual(expected)
  })

  it.each([
    ['gb18030', '中文参考一些记录𠀀𪚥。'],
    ['big5', '繁體中文臺灣檔案獨立編輯儲存，閱讀內容。'],
    ['shiftjis', '日本語で文書を編集します。春と秋の保存テストです。'],
    ['euckr', '한국어로 문서를 편집하고 저장합니다. 테스트용 문장입니다.'],
    ['cp1251', 'Русский текст документа и примечания для чтения.'],
    ['cp1250', 'Zażółć gęślą jaźń i pokaż zawartość pliku.']
  ] as const)('uses %s for paging, saving and converting undo offsets', async(encoding, phrase) => {
    const text = 'A' + phrase.repeat(9000)
    const original = iconv.encode(text, encoding)
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    expect(info?.encoding).toBe(encoding)
    if (!info) throw new Error('Missing legacy source')
    const source = { pathname, ...info }
    const pages = await readLargeFileWindow(source, 1)
    expect(pages.map(page => page.text).join('')).toBe(iconv.decode(original.subarray(0, pages[2].endByte), encoding))
    expect(bufferedOffset(source, phrase)).toBe(iconv.encode(phrase, encoding).length)
    expect(bufferedOffset(source, phrase, bufferedOffset(source, phrase))).toBe(phrase.length)
    const page = pages[1]
    const edit = { start: 0, end: 0, text: phrase }
    const draft = JSON.stringify({ version: page.version, pages: [[page.index, edit]] })
    await writeLargeFile(source, pathname, draft)
    expect(await readFile(pathname)).toEqual(Buffer.concat([
      original.subarray(0, page.startByte), iconv.encode(phrase, encoding), original.subarray(page.startByte)
    ]))
  })

  it('checks later regions before treating a long ASCII prefix as the file encoding', async() => {
    const prefix = 'A plain heading and body.\n\n'.repeat(9300)
    const tail = '中文舊存檔尾端包含臺灣字句。'.repeat(3000)
    await writeFile(pathname, Buffer.concat([Buffer.from(prefix), iconv.encode(tail, 'big5')]))
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Expected a buffered document')
    expect(info.encoding).toBe('big5')
    const last = await readLargeFilePage({ pathname, ...info }, Number.MAX_SAFE_INTEGER)
    expect(last.text.endsWith(tail.slice(-250))).toBe(true)
    expect((await probeLargeMarkdown(pathname, false, false))?.encoding).toBe('utf8')
  })

  it.each(['utf16le', 'utf16be'] as const)('preserves %s without adding a BOM', async(encoding) => {
    const text = '# A familiar heading\n\nA document without a byte order mark 😀.\n\n'.repeat(2300)
    const original = iconv.encode(text, encoding)
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    expect(info).toMatchObject({ encoding, bom: false })
    if (!info) throw new Error('Missing UTF-16 document')
    const source = { pathname, ...info }
    const page = await readLargeFilePage(source, 0)
    expect(page.text.startsWith('# A familiar heading')).toBe(true)
    const edit = { start: 0, end: 0, text: '# New opening\n\n' }
    await writeLargeFile(source, pathname, JSON.stringify({ version: page.version, pages: [[0, edit]] }))
    expect(await readFile(pathname)).toEqual(Buffer.concat([iconv.encode(edit.text, encoding), original]))
  })

  it('compacts inert root comments while preserving visible literal HTML and fenced code', () => {
    const visible = '<!-- keep the example -->'
    const input = '# Start\n\n<!-- a long ignored comment\ncontinued -->\n\n' + '~~~html\n' + visible + '\n~~~\n\n' +
      '<textarea>\n' + visible + '\n</textarea>\n\n# End\n'
    expect(compactPdfComments(input)).toBe(input.replace('<!-- a long ignored comment\ncontinued -->', '<!-- -->'))
  })

  it.each([undefined, 'lf'] as const)('rebases saves with line ending %s across new UTF-16 pages', async(lineEnding) => {
    const text = '# Heading\r\n\r\n' + 'A paragraph with an astral character 😀.\r\n\r\n'.repeat(2400)
    await writeFile(pathname, Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(text, 'utf16le').swap16()]))
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing original UTF-16 buffer')
    const source = { pathname, ...info }
    const original = await readLargeFilePage(source, 0)
    const offset = original.text.indexOf('\r\n')
    const after = { start: offset, end: offset, text: 'é😀'.repeat(19500) }
    const draft = JSON.stringify({ version: original.version, pages: [[0, after]] })
    const { projection } = await writeLargeFile(source, pathname, draft, lineEnding)
    const saved = await probeLargeMarkdown(pathname)
    if (!saved || !projection) throw new Error('Missing saved UTF-16 projection')

    const savedSource = { pathname, ...saved }
    const rebased = await rebaseSavedPageHistory({
      undo: [{ page: 0, changes: [{ index: 0, after }] }],
      redo: [],
      pages: new Map([[0, original]])
    }, projection, saved.baseline.fileVersion, { encoding: saved.encoding, isBom: saved.bom },
    index => readLargeFileWindow(savedSource, index))
    expect(rebased.undo[0].changes.length).toBeGreaterThan(1)

    const changes = new Map(rebased.undo[0].changes.map(change => [change.index, change.before]))
    const first = await readLargeFilePage(savedSource, 0)
    const pieces: string[] = []
    for (let index = 0; index < first.count; index++) {
      const page = await readLargeFilePage(savedSource, index)
      const edit = changes.get(index)
      pieces.push(edit ? applyMarkdownEdits(page.text, [edit]) : page.text)
    }
    expect(pieces.join('')).toBe(lineEnding === 'lf' ? text.replace(/\r\n/g, '\n') : text)
  })

  it('retains undo and redo for a partial CRLF page when an image save switches to memory', () => {
    const first = 'Earlier page\n'
    const image = '![shot](data:image/png;base64,AAAA)'
    const prefix = 'Before\n'
    const saved = first + prefix + image + '\nAfter'
    const memory = new MemoryMarkdownBuffer(saved, 'memory', [first.length, saved.length])
    const offset = 'Before\r\n'.length
    const inserted = { start: offset, end: offset, text: image }
    const later = { ...inserted, text: image + '!' }
    const history = rebaseImagePageHistory({
      undo: [{ page: 1, changes: [{ index: 1, after: inserted }] }],
      redo: [{ page: 1, changes: [{ index: 1, before: inserted, after: later }] }],
      pages: new Map([[1, {
        index: 1, startByte: first.length + offset, offset, normalizedOffset: prefix.length, text: '\r\n',
        lineEndingShifts: { lf: -1, crlf: 0 }
      }]])
    }, new Map([[1, inserted]]), index => memory.pages(index, 1)[0])
    const before = history.undo[0].changes[0].before
    const after = history.redo[0].changes[0].after
    if (!before || !after) throw new Error('Missing image history')
    expect(memory.snapshot(new Map([[1, before]]))).toBe(first + prefix + '\nAfter')
    expect(memory.snapshot(new Map([[1, after]]))).toBe(first + prefix + image + '!\nAfter')
  })

  it('rebases a cross-page edit when a compact history extent ends inside CRLF', async() => {
    const first = 'x'.repeat(LARGE_FILE_PAGE_BYTES - 3) + 'a\r\n'
    const second = 'b\r\n' + 'y'.repeat(LARGE_FILE_PAGE_BYTES - 5) + '\r\n'
    const original = first + second + first.repeat(2) + 'Independent line\r\n'
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Expected a source document')
    const source = { pathname, ...info }
    const version = info.baseline.fileVersion
    const signal = new AbortController().signal
    const separate = await prepareLargeFileEdit(source, '', {
      kind: 'replace', query: 'Independent', replacement: 'Other', caseSensitive: true, wholeWord: false
    }, [], signal)
    if (separate.status !== 'ready') throw new Error('Expected the independent edit')
    const draftFor = (changes: typeof separate.changes) => JSON.stringify({
      version, pages: changes.map(change => [change.basis.index, change.edit])
    })
    const across = await prepareLargeFileEdit(source, draftFor(separate.changes), {
      kind: 'range', replacement: 'z\n',
      range: { start: { page: 0, offset: LARGE_FILE_PAGE_BYTES - 3 }, end: { page: 1, offset: 2 } }
    }, [], signal)
    if (across.status !== 'ready') throw new Error('Expected the cross-page edit')
    expect(across.changes[0].basis.text).toBe('a\r\n')
    const changes = [...separate.changes, ...across.changes]
    const { projection } = await writeLargeFile(source, pathname, draftFor(changes), 'lf')
    const saved = await probeLargeMarkdown(pathname)
    if (!saved || !projection) throw new Error('Expected a saved projection')
    const savedSource = { pathname, ...saved }
    const savedVersion = saved.baseline.fileVersion
    const history = await rebaseSavedPageHistory({
      undo: [separate, across].map(({ changes }) => ({
        page: changes[0].basis.index, changes: changes.map(change => ({ index: change.basis.index, after: change.edit }))
      })),
      redo: [],
      pages: new Map(changes.map(change => [change.basis.index, change.basis]))
    }, projection, savedVersion, { encoding: saved.encoding }, page => readLargeFileWindow(savedSource, page))
    expect(history.undo).toHaveLength(2)
    const edits = new Map()
    for (const entry of [...history.undo].reverse()) {
      for (const change of entry.changes) {
        if (change.before) edits.set(change.index, change.before)
        else edits.delete(change.index)
      }
    }
    const restored = path.join(directory, 'restored.md')
    await writeLargeFile(savedSource, restored, JSON.stringify({ version: savedVersion, pages: [...edits] }))
    expect(await readFile(restored, 'utf8')).toBe(original.replaceAll('\r\n', '\n'))
  })

  it.each(['', '  ', '> ', '> > '])('continues an ordered list with prefix %j in the next physical page', prefix => {
    const index = new MarkdownContextIndex()
    index.addPage(`${prefix}5. First\n${prefix}1. Second\n`)
    const page = `${prefix}1. Third\n${prefix}1. Fourth\n`
    index.addPage(page, true)
    const context = index.context(1, 1, [])
    const node = parseMarkdownWithSourceOffsets(page, {}).state[0]
    const resumed = withOrderedListStart(node, context.orderedListStart, context.orderedListQuoteDepth)
    expect(getOrderedListStart(resumed, context.orderedListQuoteDepth)).toBe(7)
  })

  it('records an ordered list continuation after a quoted paragraph at the page boundary', () => {
    const intro = '>    continued paragraph\n'
    const page = intro + '> 1. Second\n> 1. Third\n'
    const index = new MarkdownContextIndex()
    index.addPage('> 5. First\n')
    index.addPage(page, true)
    const context = index.context(1, 1, [])
    expect(context).toMatchObject({ orderedListStart: 6, orderedListQuoteDepth: 1, orderedListOffset: intro.length })
    const quote = parseMarkdownWithSourceOffsets(page, {}).state[0]
    const resumed = withOrderedListStart(quote, context.orderedListStart, context.orderedListQuoteDepth)
    expect(getOrderedListStart(resumed, context.orderedListQuoteDepth)).toBe(6)
  })

  it('retains the grammar before an edited checkpoint and rebuilds later definitions', () => {
    const index = new MarkdownContextIndex()
    index.addPage('[old]: https://example.com/original\n\n~~~js\n')
    for (let page = 1; page < 129; page++) index.addPage('let value = 1\n')
    index.addPage('~~~\n\n[tail]: https://example.com/before\n', true)
    expect(index.context(129, 129, ['old', 'tail'])).toMatchObject({
      openingFence: '~~~js', endsInsideFence: false, definitionsBefore: ['[old]: https://example.com/original']
    })

    index.invalidateFrom(129)
    expect(index.pagesIndexed).toBe(128)
    expect(index.hasDefinitions(['old', 'tail'])).toBe(false)
    index.addPage('let value = 2\n')
    index.addPage('~~~\n\n[tail]: https://example.com/after\n', true)
    expect(index.context(0, 127, ['tail']).definitionsAfter).toEqual(['[tail]: https://example.com/after'])
    expect(index.context(129, 129, []).openingFence).toBe('~~~js')
  })

  it('completes a rendering window on either side of split inline media', async() => {
    const markdown = '# Drawing\n\n![Sketch](data:application/x-excalidraw;base64,' +
      'A'.repeat(3 * LARGE_FILE_PAGE_BYTES + 4096) + ')\n\n' + 'Tail paragraph.\n\n'.repeat(5000)
    await writeFile(pathname, markdown)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing source document')
    const disk = new BufferedMarkdownSyntax({ pathname, ...info })
    const memory = new MemoryMarkdownBuffer(markdown, 'test')
    for (const context of [await disk.context(1, 1, []), await memory.context(1, 1, [], new Map())]) {
      expect(context.mediaPages).toEqual({ first: 0, last: 3 })
    }
    expect((await disk.context(4, 4, [])).mediaPages).toBeUndefined()
  })

  it('refuses to index an entire document for a speculative seek but reuses an existing deep index', async() => {
    await writeFile(pathname, '~~~js\n' + 'a line of code\n'.repeat(100000) + '~~~\n')
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing source document')
    const index = new MarkdownContextIndex()
    const syntax = new BufferedMarkdownSyntax({ pathname, ...info }, index)
    const signal = new AbortController().signal
    expect(await syntax.context(14, 16, [], '', signal, 'available', true)).toBeNull()
    expect(index.pagesIndexed).toBe(0)
    const foreground = await syntax.context(14, 16, [])
    expect(foreground.openingFence).toBe('~~~js')
    expect(await syntax.context(14, 16, [], '', signal, 'available', true)).toEqual(foreground)
  })

  it('cancels a remote syntax scan and reuses the same index for a closer target', async() => {
    const text = '~~~typescript\n' + 'const keep = true\n'.repeat(140000) + '~~~\n'
    await writeFile(pathname, text)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing original Markdown buffer')
    const source = { pathname, ...info }
    const last = (await readLargeFilePage(source, Number.MAX_SAFE_INTEGER)).index
    const syntax = new BufferedMarkdownSyntax(source)
    const first = await syntax.context(1, 1, [])
    expect(first.openingFence).toBe('~~~typescript')

    const abort = new AbortController()
    const far = syntax.context(last, last, [], '', abort.signal)
    const canceled = expect(far).rejects.toMatchObject({ name: 'AbortError' })
    await new Promise<void>(resolve => setImmediate(resolve))
    abort.abort()
    await canceled
    expect(await syntax.context(1, 1, [])).toEqual(first)
    expect((await syntax.context(last, last, [])).endsInsideFence).toBe(false)
  })

  it('keeps a bounded capped fence whole without disabling row clipping for uncapped or oversized fences', () => {
    const slice = (annotation: string, count: number, compactMode: boolean) => {
      const markdown = '~~~js ' + annotation + '\n' + 'const a = 1\n'.repeat(count) + '~~~\n\nAfter\n'
      const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
      return limitFencedViewportRows(
        { first: 0, end: state.length, startOffset: 0, endOffset: markdown.length },
        state, offsets, markdown, 0, '', 56, { compactMode, compactCodeMaxLines: 6 }
      )
    }
    expect(slice('', 150, true)).toMatchObject({ first: 0, end: 2 })
    expect(slice('', 400, true)).toMatchObject({ first: 0, end: 2 })
    expect(slice('', 400, true).code).toBeUndefined()
    expect(slice('', 1500, true)).toMatchObject({ first: 0, end: 2 })
    expect(slice('', 1500, true).code).toBeUndefined()
    expect(slice('max-lines=4', 150, false).code).toBeUndefined()
    expect(slice('max-lines=none', 150, true).code?.clippedEnd).toBe(true)
    expect(slice('', 150, false).code?.clippedEnd).toBe(true)
    const oversized = slice('', 3000, true)
    expect(oversized.code?.clippedEnd).toBe(true)
    expect(oversized.code?.blockStart).toBe(0)
    expect(oversized.code?.blockEnd).toBeGreaterThan(oversized.endOffset)
  })

  it('aligns both edges to complete fold groups and keeps their source offsets intact', () => {
    const makeGroup = (title: string, open = '') =>
      '<!-- fold' + open + ' -->\n\n' + title + '\n\n' + 'Hidden.\n\n'.repeat(15) + '<!-- /fold -->\n\n'
    const markdown = makeGroup('Not a title') + makeGroup('**Open**', ' open') + makeGroup('**Closed**').repeat(90)
    const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
    const folds = viewportFolds(state, offsets, markdown, {})
    expect(folds?.has(0)).toBe(false)
    expect(folds?.get(19)?.defaultOpen).toBe(true)
    const target = markdown.indexOf('**Closed**') + 80
    const range = selectMarkdownViewport(state, offsets, markdown.length, target, 720, 25, 70, { folds })
    expect(folds?.get(range.end - 1)?.end).toBe(range.end - 1)
    expect(range.end - range.first).toBeGreaterThan(100)
    const grown = extendMeasuredRange(range, offsets, markdown.length, 1, 2, folds)
    expect(grown?.end).toBe(range.end + 36)
    expect(grown?.endOffset).toBe(offsets[range.end + 36])
    const backward = selectMarkdownViewport(state, offsets, markdown.length, markdown.length - 40, 720, 25, 70, {
      folds, scrollEdge: { direction: -1, offset: markdown.length - 1000, distance: 800 }
    })
    expect(folds?.get(backward.first)?.start).toBe(backward.first)
    expect(backward.startOffset).toBe(offsets[backward.first])
  })

  it('limits a long fenced block to rows surrounding the requested source position', () => {
    const lines = Array.from({ length: 6000 }, (_, index) => 'const row' + index + ' = true')
    const original = '# Before\n\n~~~js\n' + lines.join('\n') + '\n~~~\n\n# After\n'
    const parsed = parseMarkdownWithSourceOffsets(original, {})
    const target = original.indexOf('const row3000')
    const normal = selectMarkdownViewport(parsed.state, parsed.offsets, original.length, target, 720, 24, 80)
    const clipped = limitFencedViewportRows(normal, parsed.state, parsed.offsets, original, target, '', 56)
    expect(clipped.code).toMatchObject({ opening: '~~~js\n', clippedStart: true, clippedEnd: true })
    expect(clipped.code?.text.split('\n')).toHaveLength(56)
    expect(clipped.code?.text).toContain('const row3000 = true')
    expect(original.slice(clipped.startOffset, clipped.endOffset)).toBe(clipped.code?.text + '\n')
  })

  it('reconstructs the header and limits a table reached in a later disk window', async() => {
    const header = '| Label | Right |\n| :--- | ---: |\n'
    const input = header + Array.from({ length: 14000 }, (_, i) => '| Row ' + i + ' | ' + i + ' |\n').join('') + '\n# Tail\n'
    await writeFile(pathname, input)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const source = { pathname, ...info }
    const pages = await readLargeFileWindow(source, 3)
    const context = await new BufferedMarkdownSyntax(source).context(pages[0].index, pages.at(-1)?.index ?? 0, [])
    expect(context.openingTable).toBe(header)
    const markdown = pages.map(page => page.text).join('')
    const parsed = parseMarkdownWithSourceOffsets(header + markdown, {})
    const offsets = sourceOffsetsWithoutPrefix(parsed.offsets, header)
    const target = markdown.indexOf('\n', Math.floor(markdown.length / 2)) + 1
    const normal = selectMarkdownViewport(parsed.state, offsets, markdown.length, target, 720, 24, 80)
    const clipped = limitTableViewportRows(normal, parsed.state, offsets, markdown, target, header, 42)
    expect(clipped.table).toMatchObject({ prefix: header, clippedStart: true })
    expect(markdown.slice(clipped.startOffset, clipped.endOffset).trimEnd().split('\n')).toHaveLength(42)
    const full = parseMarkdownWithSourceOffsets(input, {}).state[0]
    const viewport = parseMarkdownWithSourceOffsets(header + markdown.slice(clipped.startOffset, clipped.endOffset), {}).state[0]
    if (full.name !== 'table' || viewport.name !== 'table') throw new Error('Expected a table in both views')
    expect(viewport.children[0]).toEqual(full.children[0])
    expect(viewport.children).toHaveLength(43)
  })

  it.each(['table', 'list'])('reuses %s row offsets through reversals without sharing offsets with a new parse', kind => {
    const rows: ViewportRowOffsets = new Map()
    for (const label of ['a', 'a much longer row']) {
      const header = kind === 'table' ? '| Name |\n| --- |\n' : ''
      const lines = Array.from({ length: 120 }, (_, i) => kind === 'table' ? `| ${label} ${i} |\n` : `- ${label} ${i}\n`)
      const text = header + lines.join('')
      const { state, offsets } = parseMarkdownWithSourceOffsets(text, {})
      const range = { first: 0, end: 1, startOffset: 0, endOffset: text.length }
      const clip = (target: number) => kind === 'table'
        ? limitTableViewportRows(range, state, offsets, text, target, '', 12, rows)
        : limitListViewportItems(range, state, offsets, text, target, 12, undefined, rows)
      expect(clip(0).startOffset).toBe(0)
      const indexed = rows.get(state[0])
      expect(indexed).toHaveLength(121)
      for (const i of [65, 95, 32]) {
        const slice = clip(text.indexOf(lines[i]))
        expect(rows.get(state[0])).toBe(indexed)
        expect(text.slice(slice.startOffset, slice.endOffset)).toBe(lines.slice(i - 4, i + 8).join(''))
        expect(slice.list?.itemOffsets).not.toBe(indexed)
      }
      expect(clip(text.length).endOffset).toBe(text.length)
    }
    expect(rows.size).toBe(2)
  })

  it('keeps a merged table together when the viewport would split a span', () => {
    const markdown = '<!-- table-layout: merge="A2:A150" -->\n\n| Group | Item |\n| --- | --- |\n' +
      Array.from({ length: 180 }, (_, i) => '| Group | item' + i + ' |\n').join('')
    const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
    expect(state[0]).toMatchObject({ name: 'table', merges: [{ startRow: 1, endRow: 149 }] })
    const range = { first: 0, end: state.length, startOffset: 0, endOffset: markdown.length }
    expect(limitTableViewportRows(range, state, offsets, markdown, markdown.indexOf('item80'), '', 42)).toEqual(range)
  })

  it('reuses row offsets when the direction and row budget change in a parsed window', () => {
    const lines = Array.from({ length: 180 }, (_, i) => 'item' + i)
    for (const markdown of [
      '| ID |\n| --- |\n' + lines.map(line => '| ' + line + ' |\n').join(''),
      '- outer\n' + lines.map(line => '  - ' + line + '\n').join('')
    ]) {
      const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
      const range = { first: 0, end: state.length, startOffset: 0, endOffset: markdown.length }
      const cache: ViewportRowOffsets = new Map()
      const slice = (line: number, direction: number, budget: number, cached?: ViewportRowOffsets) => {
        const at = markdown.indexOf('item' + line + (markdown.startsWith('|') ? ' ' : '\n'))
        return state[0].name === 'table'
          ? limitTableViewportRows(range, state, offsets, markdown, at, '', budget, cached, undefined, direction)
          : limitListViewportItems(range, state, offsets, markdown, at, budget, undefined, cached, direction)
      }
      expect(slice(100, 1, 32, cache)).toEqual(slice(100, 1, 32))
      const starts = cache.get(state[0])
      expect(starts).toHaveLength(lines.length + 1)
      const earlier = slice(62, -1, 40, cache)
      expect(earlier).toEqual(slice(62, -1, 40))
      expect(markdown.slice(earlier.startOffset, earlier.endOffset)).toContain('item62')
      expect(cache.get(state[0])).toBe(starts)
    }
  })

  it('keeps null and duplicate block offsets together when looking up a viewport', () => {
    const offsets = [null, 10, 20, null, 30, 30, null, 40, 50, 60, null, 70]
    const state = offsets.map(() => ({ name: 'paragraph' as const, text: 'short' }))
    const range = selectMarkdownViewport(state, offsets, 80, 30, 20, 24, 40)
    expect(range).toEqual({ first: 4, end: 7, startOffset: 30, endOffset: 40 })
  })

  it('keeps a full body slice when a fast scroll lands on the last row of a wide table', () => {
    const markdown = '|' + ' Header |'.repeat(12) + '\n|' + ' --- |'.repeat(12) + '\n' +
      Array.from({ length: 120 }, (_, i) => '| Row ' + i + ' |' + ' value |'.repeat(11) + '\n').join('')
    const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
    const range = { first: 0, end: 1, startOffset: 0, endOffset: markdown.length }
    const slice = limitTableViewportRows(range, state, offsets, markdown, markdown.indexOf('Row 119'), '', 72, undefined, { endsDocument: true, fast: true }, 1)
    expect(slice.table).toMatchObject({ firstRow: 88, endRow: 120 })
  })

  it('does not remount discarded table rows after scrolling past the final row', () => {
    const rows = Array.from({ length: 90 }, (_, i) => `| ${i} | value |\n`)
    const markdown = '| ID | Text |\n| --- | --- |\n' + rows.join('') + '\nAfter the table.\n'
    const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
    const range = { first: 0, end: state.length, startOffset: 0, endOffset: markdown.length }
    const slice = (target: number, direction: number) =>
      limitTableViewportRows(range, state, offsets, markdown, target, '', 42, undefined, undefined, direction).table
    const finalRow = slice(markdown.indexOf('| 89 |'), 1)
    const after = markdown.indexOf('After')
    expect(slice(after, 1)?.firstRow).toBe(finalRow?.firstRow)
    expect(slice(after, 1)?.endRow).toBe(rows.length)
    expect(slice(after, -1)?.firstRow).toBe(rows.length - 42)
  })

  it('allows body edits that change column padding without writing the synthetic header', () => {
    expect(excludeSyntheticTableHeader(
      '| Header | Key |\n| :--- | ---: |\n| a | b |\n',
      '| Header | Key   |\n| :----- | ----: |\n| a | longer |\n'
    )).toEqual(['| a | b |\n', '| a | longer |\n'])
    expect(() => excludeSyntheticTableHeader(
      '| Header |\n| --- |\n| value |\n', '| Changed |\n| --- |\n| value |\n'
    )).toThrow('original table header')
  })

  it('streams an explicit line-ending conversion when saving a buffered document', async() => {
    const original = '\uFEFF# Heading\r\n\r\n' + 'Line\r\n'.repeat(LARGE_FILE_PAGE_BYTES / 2) + 'Tail\r'
    await writeFile(pathname, original)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Missing document buffer')
    const output = path.join(directory, 'normalized.md')
    await writeLargeFile({ pathname, ...info }, output, '', 'lf')
    expect(await readFile(output, 'utf8')).toBe(original.replace(/\r\n?/g, '\n'))
  })

  it('keeps a surrogate pair intact in a localized edit', () => {
    expect(pageTextEdit('a😀b', 'a😁b')).toEqual({ start: 1, end: 3, text: '😁' })
    const prefix = '中'.repeat(8192)
    const suffix = '文'.repeat(8192)
    expect(pageTextEdit(prefix + '😀' + suffix, prefix + suffix))
      .toEqual({ start: prefix.length, end: prefix.length + 2, text: '' })
    expect(pageTextEdit(prefix + suffix, prefix + '😀' + suffix))
      .toEqual({ start: prefix.length, end: prefix.length, text: '😀' })
  })

  it('uses the same window contract and retains the offscreen text for a memory document', async() => {
    const first = 'a'.repeat(LARGE_FILE_PAGE_BYTES - 1) + '😀'
    const rest = 'Middle' + 'x'.repeat(4096) + '\n\n' + 'Repeated paragraph.\n\n'.repeat(4000) + '[ref]: https://example.com/\n'
    const source = new MemoryMarkdownBuffer(first + rest, 'draft')
    const pages = source.window(0)
    expect(pages[0].text).toBe(first)
    const edits = new Map([[1, { start: 0, end: 'Middle'.length, text: 'New' }]])
    expect(source.snapshot(edits)).toBe(first + rest.replace('Middle', 'New'))
    const match = await source.find('New', 1, true, edits)
    expect(match).toMatchObject({ page: 1, start: 0, end: 3 })
    const crossing = await source.find('😀new', 0, false, edits)
    expect(crossing).toEqual({ page: 0, start: first.length - 2, end: first.length })
    const canceled = new AbortController()
    canceled.abort()
    await expect(source.find('tail', 0, true, edits, canceled.signal)).rejects.toMatchObject({ name: 'AbortError' })
    expect((await source.context(0, 0, ['ref'], edits)).definitionsAfter).toEqual(['[ref]: https://example.com/'])
  })

  it('preserves source markers and line endings which Muya normalized', () => {
    expect(applyRenderedWindowEdits(['- one\r\n- two\r\n'], '* one\n* two\n', '* changed\n* two\n', false))
      .toEqual(['- changed\r\n- two\r\n'])
  })

  it('maps a widening cell edit across disk pages without saving serializer padding', () => {
    const rows = Array.from({ length: 90 }, (_, i) => `| ${i} | 字😀 |`)
    const raw = ['| ID | 值 |\r\n| --- | --- |\r\n' + rows.slice(0, 50).join('\r\n') + '\r\n', rows.slice(50).join('\n') + '\n']
    const render = (width: number, changed = '') => [
      `| ID  | ${'值'.padEnd(width)} |`, `| --- | ${'-'.repeat(width)} |`,
      ...rows.map((_, i) => `| ${String(i).padEnd(3)} | ${('字😀' + (i === 65 ? changed : '')).padEnd(width)} |`)
    ].join('\n') + '\n'
    const before = render(5)
    const after = render(10, '新😀内容')
    expect(applyMarkdownEdits(raw.join('').replaceAll('\r\n', '\n'), renderedTextChanges(raw.join('').replaceAll('\r\n', '\n'), before))).toBe(before)
    expect(applyMarkdownEdits(before, renderedTextChanges(before, after))).toBe(after)
    expect(applyRenderedWindowEdits(raw, before, after, true, { row: 66, column: 1, text: '字😀新😀内容' }))
      .toEqual([raw[0], raw[1].replace('| 65 | 字😀 |', '| 65 | 字😀新😀内容 |')])
  })

  it('keeps repeated rows separate when Muya widens the table separator', () => {
    const header = '| identifier | description |\n'
    const sourceHeader = header + '| :--- | ---: |\n'
    const renderedHeader = header + '|:---------- | -----------:|\n'
    const sourceRow = '| 1 | 字😀 |\n'
    const renderedRow = '| 1          | 字😀        |\n'
    const source = sourceHeader + sourceRow.repeat(64)
    const before = renderedHeader + renderedRow.repeat(64)
    const diff = vi.spyOn(reversibleText, 'textChanges')
    try {
      const projection = renderedTextChanges(source, before)
      expect(applyMarkdownEdits(source, projection)).toBe(before)
      expect(diff).toHaveBeenCalledWith(sourceRow, renderedRow)
      expect(diff.mock.calls.flat().some(chunk => chunk.includes(renderedRow.repeat(2)))).toBe(false)
    } finally {
      diff.mockRestore()
    }

    const after = renderedHeader + renderedRow.repeat(31) + renderedRow.replace('😀', '  ') + renderedRow.repeat(32)
    const expected = sourceHeader + sourceRow.repeat(31) + sourceRow.replace('😀', '') + sourceRow.repeat(32)
    expect(applyRenderedWindowEdits([source], before, after, false, { row: 32, column: 1, text: '字' })).toEqual([expected])
    expect(applyRenderedWindowEdits([expected], after, before, false, { row: 32, column: 1, text: '字😀' })).toEqual([source])
    expect(applyRenderedWindowEdits([source], before, renderedHeader + renderedRow.repeat(63), false))
      .toEqual([sourceHeader + sourceRow.repeat(63)])
  })

  it('distinguishes reference definitions in nested prose from identical text in literals', () => {
    const parsed = (markdown: string) => parseMarkdownWithSourceOffsets(markdown, {}).state
    expect(hasReferenceDefinition(parsed('```python\nfor case in cases[:5]:\n[x]: /code\n```\n\n<div>\n[x]: /html\n</div>'))).toBe(false)
    expect(hasReferenceDefinition(parsed('> [q]: /quoted\n'))).toBe(true)
    expect(hasReferenceDefinition(parsed('- [l]: /listed\n'))).toBe(true)
  })

  it('keeps caret coordinates inside the editable body of continuation slices', () => {
    for (const [source, prefix, suffix, table, listDepth] of [
      ['line😀\n', '```js\n', '```\n', false, 0],
      ['| 65 | foo |\n', '| ID | Val |\n| --- | --- |\n', '', true, 0],
      ['    - item\n', '- parent\n\n  - prefix\n', '', false, 2]
    ] as const) {
      const map = viewportTextOffsets(source, prefix + source + suffix, table, listDepth, { opening: !!suffix, closing: !!suffix })
      expect(map.sourceOffset(0)).toBeUndefined()
      expect(map.renderedOffset(0)).toBe(prefix.length)
      for (let offset = 0; offset < source.length; offset++) expect(map.sourceOffset(map.renderedOffset(offset))).toBe(offset)
      if (suffix) expect(map.sourceOffset(prefix.length + source.length)).toBeUndefined()
    }
  })

  it('retains matching repeated rows and isolates a moved row in a long table projection', () => {
    const rows = Array.from({ length: 80 }, (_, i) => `> | ${i} | ${i % 2 ? 'a' : 'b'} |\n`)
    const repeated = '> | same | 字😀 |\n'.repeat(20)
    const before = rows.join('') + repeated
    const after = rows.at(-1) + rows.slice(0, -1).join('') + repeated
    const edits = renderedTextChanges(before, after)
    expect(applyMarkdownEdits(before, edits)).toBe(after)
    expect(edits.some(edit => edit.start > 0 && edit.start < before.indexOf(rows[78]))).toBe(false)
    const padded = before.replaceAll(' |', '      |')
    expect(applyMarkdownEdits(before, renderedTextChanges(before, padded))).toBe(padded)
  })

  it('maps an edit that crosses the boundary of two disk pages', () => {
    expect(applyRenderedWindowEdits(['one\n\n', 'two\n\n'], 'one\n\ntwo\n\n', 'combined\n\n', false))
      .toEqual(['combined', '\n\n'])
  })

  it('excludes synthetic nested quote fences while retaining the original quote markers on edited rows', () => {
    const before = '> > ~~~js\n> > before\n> > ~~~\n'
    const after = before.replace('before', 'after')
    expect(excludeSyntheticFenceLines(before, after, true, true)).toEqual(['> > before\n', '> > after\n'])
  })

  it('prepares a replacement that crosses the physical page boundary and can rebase its inverse after saving', async() => {
    const initial = 'x'.repeat(LARGE_FILE_PAGE_BYTES - 3) + 'MARKEREND' + 'z'.repeat(130000)
    await writeFile(pathname, initial)
    const info = await probeLargeMarkdown(pathname)
    if (!info) throw new Error('Expected a source document')
    const source = { pathname, ...info }
    const command = { kind: 'replace' as const, query: 'MARKEREND', replacement: '大😀', caseSensitive: true, wholeWord: false }
    const result = await prepareLargeFileEdit(source, '', command, [], new AbortController().signal)
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.count).toBe(1)
    expect(result.changes).toHaveLength(2)
    const draft = JSON.stringify({ version: source.baseline.fileVersion, pages: result.changes.map(change => [change.basis.index, change.edit]) })
    const { projection: saved } = await writeLargeFile(source, pathname, draft)
    expect(await readFile(pathname, 'utf8')).toBe(initial.replace(command.query, command.replacement))
    const fresh = await probeLargeMarkdown(pathname)
    if (!saved || !fresh) throw new Error('Expected a saved projection')
    const lastSource = { pathname, ...fresh }
    const history = await rebaseSavedPageHistory({
      undo: [{ page: 0, changes: result.changes.map(change => ({ index: change.basis.index, after: change.edit })) }],
      redo: [],
      pages: new Map(result.changes.map(change => [change.basis.index, change.basis]))
    }, saved, fresh.baseline.fileVersion, { encoding: fresh.encoding }, index => readLargeFileWindow(lastSource, index))
    await writeLargeFile(lastSource, pathname, JSON.stringify({
      version: fresh.baseline.fileVersion, pages: history.undo[0].changes.map(change => [change.index, change.before])
    }))
    expect(await readFile(pathname, 'utf8')).toBe(initial)
  })

  it('extends a moving disk window only across contiguous pages of the same version within the bound', () => {
    const memory = new MemoryMarkdownBuffer('a'.repeat(10 * LARGE_FILE_PAGE_BYTES), 'test')
    const pages = memory.pages(0, 10)
    const next = pages.slice(2, 5)
    expect(includeReadingPage(next, pages.slice(0, 4), 0, 1)).toEqual(pages.slice(0, 5))
    expect(includeReadingPage(next, pages.slice(3, 7), 6, -1)).toEqual(pages.slice(2, 7))
    expect(includeReadingPage(next, pages.slice(0, 4), 3, 1)).toBe(next)
    expect(includeReadingPage(next, [pages[0]], 0, 1)).toBe(next)
    expect(includeReadingPage(next, [{ ...pages[1], version: 'changed' }], 1, 1)).toBe(next)
    const distant = pages.slice(5, 8)
    expect(includeReadingPage(distant, pages.slice(0, 7), 0, 1)).toBe(distant)
    expect(includeReadingPage(next, pages.slice(0, 5), 0, 1)).toBe(next)
  })

  it('extends only the leading edge until the measured opposite boundary advances', () => {
    const state = Array.from({ length: 200 }, () => ({ name: 'paragraph' as const, text: 'row' }))
    const offsets = state.map((_, i) => i * 5)
    const select = (direction: number, retain: number) =>
      selectMarkdownViewport(state, offsets, 1000, offsets[80], 700, 25, 70, {
        scrollEdge: { direction, offset: offsets[direction > 0 ? 104 : 61], retain, remaining: 500, distance: 45 }
      })
    expect(select(1, 41).first).toBe(41)
    expect(select(1, 55).first).toBe(55)
    expect(select(1, 55).end).toBeGreaterThan(104)
    expect(select(-1, 121).end).toBe(121)
    expect(select(-1, 98).end).toBe(98)
    expect(select(-1, 98).first).toBeLessThan(61)
  })

  it.each(['![Photo](local.png)', '<img src="local.png">'])('budgets for unmeasured images while appending %s', text => {
    const state = Array.from({ length: 60 }, () => ({ name: 'paragraph' as const, text }))
    const offsets = state.map((_, i) => i * 32)
    const select = (mode: 'source' | 'rendered') =>
      selectMarkdownViewport(state, offsets, 1920, offsets[10], 700, 25, 70, {
        mode, scrollEdge: { direction: 1, offset: offsets[20], distance: 350 }
      })
    expect(select('rendered').end).toBe(22)
    expect(select('source').end).toBeGreaterThan(22)
  })

  it('keeps moderately tall complete tables together within the row, cell and byte budgets', () => {
    const clip = (rows: number, columns: number, value = 'x', endsDocument = true, maxRows = 60) => {
      const row = (cell: string) => '|' + (cell + '|').repeat(columns) + '\n'
      const text = row('Name') + row('---') + row(value).repeat(rows)
      const { state, offsets } = parseMarkdownWithSourceOffsets(text, {})
      return limitTableViewportRows({ first: 0, end: 1, startOffset: 0, endOffset: text.length },
        state, offsets, text, 0, '', maxRows, undefined, { endsDocument }).table
    }
    expect(clip(128, 4)).toBeUndefined()
    expect(clip(129, 4)).toBeDefined()
    expect(clip(120, 5)).toBeDefined()
    expect(clip(90, 2, '表'.repeat(130))).toBeDefined()
    expect(clip(100, 2, 'x', false)).toBeDefined()
    expect(clip(60, 12)).toBeUndefined()
  })

  it('limits rendering to complete blocks around the target', () => {
    const state = Array.from({ length: 120 }, () => ({ name: 'paragraph' as const, text: 'example '.repeat(10) }))
    const offsets = state.map((_, index) => index * 82)
    const range = selectMarkdownViewport(state, offsets, state.length * 82, offsets[60], 720, 24, 70)
    expect(range.first).toBeLessThan(60)
    expect(range.end).toBeGreaterThan(60)
    expect(range.end - range.first).toBeLessThan(25)
    expect(range.startOffset).toBe(offsets[range.first])
    expect(range.endOffset).toBe(offsets[range.end])
  })

  it('discounts long link destinations only while scrolling rendered paragraphs', () => {
    const link = '[short](https://example.test/' + 'path/'.repeat(29) + ')'
    const blocks = Array.from({ length: 120 }, () => ({ name: 'paragraph' as const, text: link }))
    const offsets = blocks.map((_, i) => i * (link.length + 2))
    const length = blocks.length * (link.length + 2)
    const scrollEdge = { offset: offsets[60], direction: 1, distance: 840 }
    const select = (mode: 'source' | 'rendered', scrolling: boolean) =>
      selectMarkdownViewport(blocks, offsets, length, offsets[50], 720, 24, 80, { mode, scrollEdge: scrolling ? scrollEdge : undefined })
    expect(select('rendered', false)).toEqual(select('source', false))
    expect(select('rendered', true).end).toBeGreaterThan(select('source', true).end)
    expect(select('rendered', true).end).toBeLessThan(95)
  })

  it('reserves space for large media without charging half a screen for each inline icon', () => {
    const icon = '![icon](data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==)'
    const range = (image: string) => {
      const markdown = ('Text ' + image + '\n\n').repeat(100)
      const { state, offsets } = parseMarkdownWithSourceOffsets(markdown, {})
      return selectMarkdownViewport(state, offsets, markdown.length, 0, 720, 24, 80)
    }
    expect(range(icon).end).toBeGreaterThanOrEqual(20)
    expect(range('![picture](data:image/png;base64,' + 'A'.repeat(5000) + ')').end).toBeLessThan(6)
  })

  it('maps partial-window edits without rewriting offscreen bytes', () => {
    const prefix = '# Outside\r\n\r\n'
    const prefixLength = '# Outside\n\n'.length
    const before = 'Alpha\nBeta\n\n'
    const after = 'Alpha!\nBeta\n\n'
    const result = applyRenderedRangeEdits(
      [prefix + 'Alpha\r\n', 'Beta\r\n\r\n# Untouched\r\n'],
      before, after, false, { startOffset: prefixLength, endOffset: prefixLength + before.length }
    )
    expect(result).toEqual({
      pages: [prefix + 'Alpha!\r\n', 'Beta\r\n\r\n# Untouched\r\n'],
      endOffset: prefixLength + after.length
    })
  })
})
