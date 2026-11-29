import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LARGE_FILE_PAGE_BYTES } from '@shared/largeFile'
import { findInLargeFile, probeLargeMarkdown, readLargeFilePage, writeLargeFile } from 'main_renderer/filesystem/largeFile'
import { applyRenderedWindowEdits, pageTextEdit, preservePageLineEndings } from '@/components/editorWithTabs/largeFileText'

describe('large-file pages', () => {
  let directory: string
  let pathname: string

  beforeEach(async() => {
    directory = await mkdtemp(path.join(tmpdir(), 'autumnmark-large-file-'))
    pathname = path.join(directory, 'document.md')
  })

  afterEach(async() => {
    await rm(directory, { recursive: true, force: true })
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

    const copy = path.join(directory, 'edited.md')
    await writeLargeFile(source, copy, edits)
    expect(await readFile(copy, 'utf8')).toBe('\uFEFF' + first.replace('Heading', '更新') + second)
    await writeFile(pathname, '# External revision\n')
    await expect(writeLargeFile(source, pathname, edits)).rejects.toThrow('changed on disk')
    expect(await readFile(pathname, 'utf8')).toBe('# External revision\n')
  })

  it('keeps the original line endings outside the edit', () => {
    expect(preservePageLineEndings('a\r\nb\nc\r\nd', 'a\nb\nB\nc\nd', false)).toBe('a\r\nb\nB\r\nc\r\nd')
  })

  it('keeps a surrogate pair intact in a localized edit', () => {
    expect(pageTextEdit('a😀b', 'a😁b')).toEqual({ start: 1, end: 3, text: '😁' })
  })

  it('preserves source markers and line endings which Muya normalized', () => {
    expect(applyRenderedWindowEdits(['- one\r\n- two\r\n'], '* one\n* two\n', '* changed\n* two\n', false))
      .toEqual(['- changed\r\n- two\r\n'])
  })

  it('maps an edit that crosses the boundary of two disk pages', () => {
    expect(applyRenderedWindowEdits(['one\n\n', 'two\n\n'], 'one\n\ntwo\n\n', 'combined\n\n', false))
      .toEqual(['combined', '\n\n'])
  })
})
