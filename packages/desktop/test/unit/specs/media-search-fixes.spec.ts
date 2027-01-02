// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { appendFileSync } from 'node:fs'
import type * as FsPromises from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { rgPath } from '@vscode/ripgrep'
import { runRipgrepTextSearch } from '../../../src/main/ipc/ripgrepTextSearch'
import {
  classifiedMedia, invalidateRipgrepFile, mediaSearchProjection, observeSearchFileChanges,
  rememberMediaClassification, searchFileVersion
} from '../../../src/main/ipc/ripgrepMediaCache'
import type { RipgrepTextResult } from '../../../src/shared/ripgrep'
import { SearchProjectionCache } from '../../../src/renderer/src/services/searchProjectionCache'
import { prepareSearchProjection, SEARCH_PROJECTION_MAX_UNITS } from '../../../src/shared/searchProjection'
import { prepareBufferedEdit } from '../../../src/shared/bufferedEdit'
import { applyMarkdownEdits } from '../../../src/shared/markdownEdits'
import { SearchMediaLimit } from '@muyajs/core/utils/searchMediaProjection'

const calls = vi.hoisted(() => ({ stat: 0, realpath: 0, ctimeShift: 0n }))
vi.mock('node:fs/promises', async importOriginal => {
  const fs = await importOriginal<typeof FsPromises>()
  return { ...fs,
    stat: async(...args: Parameters<typeof fs.stat>) => {
      calls.stat++
      const result = await Reflect.apply(fs.stat, fs, args)
      if (result && 'ctimeNs' in result && typeof result.ctimeNs === 'bigint') result.ctimeNs += calls.ctimeShift
      return result
    },
    realpath: async(...args: Parameters<typeof fs.realpath>) => {
      calls.realpath++
      return Reflect.apply(fs.realpath, fs, args)
    }
  }
})

const directories: string[] = []
async function fixture() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-search-fixes-'))
  directories.push(directory)
  return directory
}
afterEach(async() => {
  calls.ctimeShift = 0n
  for (const directory of directories.splice(0)) {
    if (path.dirname(directory) !== os.tmpdir() || !path.basename(directory).startsWith('autumnmark-search-fixes-'))
      throw new Error('Unexpected test directory')
    await rm(directory, { recursive: true, force: true })
  }
})

it('drops idle projection text without forgetting how to invalidate the file', async() => {
  const pathname = path.join(await fixture(), 'image.md')
  await writeFile(pathname, '![image](data:image/png;base64,AAAA)')
  const file = await searchFileVersion(pathname)
  const signal = new AbortController().signal
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const projection = await mediaSearchProjection(file, signal)
    vi.advanceTimersByTime(240_000)
    expect(await mediaSearchProjection(file, signal)).toBe(projection)
    vi.advanceTimersByTime(301_000)
    expect(classifiedMedia(file)).toBe(true)
    expect(await mediaSearchProjection(file, signal)).not.toBe(projection)
    invalidateRipgrepFile(pathname)
    expect(classifiedMedia(file)).toBeUndefined()
    vi.runOnlyPendingTimers()
  } finally {
    vi.useRealTimers()
  }
})

async function search(directory: string, query: string, regexp = false, publish?: (item: RipgrepTextResult) => void) {
  const results: RipgrepTextResult[] = []
  const status = await runRipgrepTextSearch(rgPath, [directory], query, { isRegexp: regexp, inclusions: ['*.md'] },
    new AbortController().signal, item => { results.push(item); publish?.(item) })
  return { results, status }
}

describe('ripgrep review regressions', () => {
  it('continues the same batch after each saturated file', async() => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'a.md'), 'needle\n'.repeat(601))
    await writeFile(path.join(directory, 'b.md'), 'needle '.repeat(601))
    await writeFile(path.join(directory, 'c.md'), 'needle')
    const { results, status } = await search(directory, 'needle')
    expect(results.map(item => item.matches.length).sort((a, b) => a - b)).toEqual([1, 500, 500])
    expect(status).toMatchObject({ limited: true, reasons: ['result-count'] })
  })

  it('rejects invalid ripgrep regexes even with no candidates or roots', async() => {
    const directory = await fixture()
    await expect(search(directory, '[unclosed', true)).rejects.toThrow(/regex|unclosed/i)
    await writeFile(path.join(directory, 'a.md'), 'needle')
    await expect(search(directory, '[unclosed', true)).rejects.toThrow(/regex|unclosed/i)
    await expect(runRipgrepTextSearch(rgPath, [], '[unclosed', { isRegexp: true },
      new AbortController().signal, () => {})).rejects.toThrow(/regex|unclosed/i)
    expect(await runRipgrepTextSearch(rgPath, [], 'needle', {}, new AbortController().signal, () => {}))
      .toEqual({ limited: false, reasons: [], invalidatedPaths: [] })
  })

  it('maps raw invalid UTF-8 bytes and trims only the preview record terminator', async() => {
    const directory = await fixture()
    await writeFile(path.join(directory, 'a.md'), Buffer.concat([Buffer.from([0xff]), Buffer.from('中文😀 needle tail\r\n')]))
    const { results } = await search(directory, 'needle')
    expect(results[0].matches[0]).toEqual({ range: [[0, 6], [0, 12]], preview: { before: '�中文😀 ', match: 'needle', after: ' tail' } })
  })

  it('does not restat unmatched warm candidates and observes changes without fake eviction events', async() => {
    const directory = await fixture()
    const missed = path.join(directory, 'miss.md')
    await writeFile(path.join(directory, 'hit.md'), 'needle')
    await writeFile(missed, 'body')
    await search(directory, 'absent')
    calls.stat = calls.realpath = 0
    expect((await search(directory, 'absent')).status.limited).toBe(false)
    expect(calls.stat).toBe(2)
    expect(calls.realpath).toBe(2)
    const delayed = await search(directory, 'needle', false, () => invalidateRipgrepFile(missed))
    expect(delayed.status.limited).toBe(false)
    const changed = await search(directory, 'needle', false, () => {
      appendFileSync(missed, ' needle')
      invalidateRipgrepFile(missed)
    })
    expect(changed.status.reasons).toContain('file-changed')
    expect(changed.status.invalidatedPaths).toContain(missed)
  })

  it('invalidates cached projections through deleted junction aliases and path casing', async() => {
    const directory = await fixture()
    const target = path.join(directory, 'target')
    const alias = path.join(directory, 'alias')
    await mkdir(target)
    await symlink(target, alias, process.platform === 'win32' ? 'junction' : 'dir')
    const pathname = path.join(alias, 'note.md')
    await writeFile(pathname, 'needle data:image/png;base64,YQ==')
    const file = await searchFileVersion(pathname)
    const physical = await searchFileVersion(path.join(target, 'note.md'))
    const events = vi.fn()
    const stop = observeSearchFileChanges(events)
    try {
      const first = await mediaSearchProjection(physical, new AbortController().signal)
      expect(events).not.toHaveBeenCalled()
      invalidateRipgrepFile(process.platform === 'win32' ? pathname.toUpperCase() : pathname)
      expect(classifiedMedia(file)).toBeUndefined()
      const second = await mediaSearchProjection(file, new AbortController().signal)
      expect(second).not.toBe(first)
      expect(events).toHaveBeenCalledTimes(1)
      await rm(pathname)
      invalidateRipgrepFile(pathname)
      expect(classifiedMedia(file)).toBeUndefined()
    } finally { stop() }
  })

  it('ignores ctime-only changes on Windows while retaining them on other platforms', async() => {
    const directory = await fixture()
    const pathname = path.join(directory, 'a.md')
    await writeFile(pathname, 'text')
    const before = await searchFileVersion(pathname)
    rememberMediaClassification(before, false)
    calls.ctimeShift = 1000000n
    const after = await searchFileVersion(pathname)
    expect(after.version === before.version).toBe(process.platform === 'win32')
  })
})

describe('search projection lifetime', () => {
  it('reuses one IPC result per revision including stream fallbacks, and rejects cancelled loads', async() => {
    const cache = new SearchProjectionCache()
    const signal = new AbortController().signal
    const revision = { documentId: 'a', version: '1', edits: '' }
    const load = vi.fn(async() => ({ kind: 'stream' as const }))
    const first = await cache.get(revision, signal, load)
    expect(await cache.get(revision, signal, load)).toBe(first)
    expect(load).toHaveBeenCalledTimes(1)
    await cache.get({ ...revision, version: '2' }, signal, load)
    await cache.get({ ...revision, snapshot: 'archive' }, signal, load)
    await cache.get({ ...revision, edits: 'changed' }, signal, load)
    expect(load).toHaveBeenCalledTimes(4)
    const cancelled = new AbortController()
    let release!: (value: { kind: 'stream' }) => void
    const pending = cache.get(revision, cancelled.signal, () => new Promise(resolve => { release = resolve }))
    cancelled.abort()
    const current = await cache.get({ ...revision, documentId: 'b' }, signal, load)
    release({ kind: 'stream' })
    await expect(pending).rejects.toThrow()
    expect(await cache.get({ ...revision, documentId: 'b' }, signal, load)).toBe(current)
    cache.clear()
    await cache.get(revision, signal, load)
    expect(load).toHaveBeenCalledTimes(6)
  })

  it('falls back only on body capacity and streams Replace All past that capacity without altering media', async() => {
    const chunks = Array.from({ length: SEARCH_PROJECTION_MAX_UNITS / (256 * 1024) + 1 }, () => 'x'.repeat(256 * 1024))
    chunks.push('中文😀 need', 'le\r\n![label](data:image/png;base64,bmVlZGxl) needle')
    expect(await prepareSearchProjection(chunks)).toEqual({ kind: 'stream' })
    const pages = chunks.map((text, index) => ({ text, index, count: chunks.length, startByte: 0, endByte: 0, sizeBytes: 0, version: 'test' }))
    const result = await prepareBufferedEdit({ kind: 'replace', query: 'needle', replacement: 'done', caseSensitive: true, wholeWord: false },
      pages.length, index => pages[index], new Map(), [], text => text.length, new AbortController().signal)
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('Expected successful edit')
    expect(result.count).toBe(2)
    for (const { basis, edit } of result.changes) {
      if (edit) pages[basis.index].text = applyMarkdownEdits(pages[basis.index].text, [edit])
    }
    expect(pages.slice(-2).map(page => page.text).join('')).toBe('中文😀 done\r\n![label](data:image/png;base64,bmVlZGxl) done')
    await expect(prepareSearchProjection(['data:image/' + 'a'.repeat(9000)])).rejects.toThrow(SearchMediaLimit)
  })

  it('aborts replacement after a late malformed header without modifying its source pages', async() => {
    const chunks = ['needle before\n', 'data:image/' + 'a'.repeat(9000)]
    const pages = chunks.map((text, index) => ({ text, index, count: chunks.length, startByte: 0, endByte: 0, sizeBytes: 0, version: 'test' }))
    await expect(prepareBufferedEdit({ kind: 'replace', query: 'needle', replacement: 'done', caseSensitive: true, wholeWord: false },
      pages.length, index => pages[index], new Map(), [], text => text.length, new AbortController().signal)).rejects.toThrow(SearchMediaLimit)
    expect(pages.map(page => page.text)).toEqual(chunks)
  })
})
