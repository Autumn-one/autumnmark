import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import type { UtilityProcess } from 'electron'
import iconv from 'iconv-lite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef, reactive } from 'vue'
import { wordCount } from '@muyajs/core'
import { retryWordCount, useDocumentWordCount } from '@/services/wordCount'
import type { IFileState } from '@shared/types/files'
import { LARGE_FILE_PAGE_BYTES } from '@shared/largeFile'
import { createWordCounter, wordCounterBuilt } from '@shared/wordCount'
import { version, type LargeFileSource } from 'main_renderer/filesystem/pageSource'
import { scanDocument } from 'main_renderer/statistics/scan'
import { WordCountHost } from 'main_renderer/statistics/host'

const temporary: string[] = []
afterEach(async() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  for (const dir of temporary.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function fixture(bytes: Buffer, encoding: LargeFileSource['encoding'] = 'utf8', bom = false): Promise<LargeFileSource> {
  const dir = await mkdtemp(join(tmpdir(), 'am-words-'))
  temporary.push(dir)
  const pathname = join(dir, 'document.md')
  await writeFile(pathname, bytes)
  return { pathname, encoding, bom, baseline: version(await stat(pathname, { bigint: true })) }
}

it('requires the Rust build when explicitly testing WebAssembly or running in CI', () => {
  if (process.env.AM3_TEST_WASM === '1' || process.env.CI) expect(wordCounterBuilt).toBe(true)
})

describe.skipIf(!wordCounterBuilt)('Rust word counter', () => {
  it('agrees with Muya across arbitrary chunk and bucket boundaries', () => {
    for (const normalize of [true, false]) {
      const counter = createWordCounter(normalize)
      const samples = ['', '\n', '\r\n', '\r\n\n\n', 'a中b 中文', 'e\u0301 😄\n\n字\r\n\nz', 'a\n\nb\n\n\nc', '\n\n\n']
      samples.push('x\u0085y \t\n\v\f\r\xa0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u3000\ufeffx')
      for (const a of ['文', 'x', ' ', '\n', '\r', '\r\n', '\n\n']) {
        for (const b of ['文', 'x', ' ', '\n', '\r', '\r\n', '\n\n']) samples.push('a' + a + b + 'b')
      }
      for (const text of samples) {
        const expected = wordCount(normalize ? text.replace(/\r\n?/g, '\n') : text)
        for (let end = 0; end <= text.length; end++) {
          counter.reset()
          counter.text(text.slice(0, end))
          counter.merge()
          for (const c of text.slice(end)) counter.text(c)
          expect(counter.finish(), JSON.stringify([text, end, normalize])).toEqual(expected)
        }
      }
    }
  })

  it('merges summaries past 32-bit counts without allocating the input', () => {
    const counter = createWordCounter(true)
    counter.text('中'.repeat(65536))
    const sample = counter.summary.slice()
    for (let n = 0; n <= 65536; n++) {
      counter.summary.set(sample)
      counter.merge()
    }
    const size = 2 ** 32 + 65536
    expect(counter.finish()).toEqual({ word: size, character: size, all: size, paragraph: 1 })
  })

  it.each(['utf8', 'utf16le', 'utf16be', 'gb18030'] as const)('matches edited %s pages including a long line', async encoding => {
    const text = 'ab中'.repeat(42_000) + '\r\n\r\n你好\r\nabc'
    const bom = encoding !== 'gb18030'
    const source = await fixture(iconv.encode(text, encoding, { addBOM: bom }), encoding, bom)
    const { result } = await scanDocument({ source, edits: [[0, { start: 1, end: 2, text: ' x ' }]] }, undefined, vi.fn())
    expect(result).toEqual(wordCount(('a x ' + text.slice(2)).replace(/\r\n?/g, '\n')))
  })

  it('reuses unaffected buckets across edits and undo, and rejects a replaced source', async() => {
    const text = 'a'.repeat(LARGE_FILE_PAGE_BYTES * 5)
    const source = await fixture(Buffer.from(text))
    const progress = vi.fn()
    const initial = await scanDocument({ source, edits: [] }, undefined, progress)
    expect(progress).toHaveBeenCalledTimes(5)
    progress.mockClear()
    const changed = await scanDocument({ source, edits: [[3, { start: 0, end: 0, text: ' 中 ' }]] }, initial.cache, progress)
    expect(progress).toHaveBeenCalledTimes(1)
    expect(changed.result).toEqual({ word: 3, all: text.length + 3, character: text.length + 1, paragraph: 1 })
    const undone = await scanDocument({ source, edits: [] }, changed.cache, progress)
    expect(undone.result).toEqual(initial.result)
    await writeFile(source.pathname, 'replaced')
    await expect(scanDocument({ source, edits: [] }, initial.cache, progress)).rejects.toThrow()
  })

  it('handles projected images across boundaries without counting private marker metadata', async() => {
    const prefix = 'x'.repeat(LARGE_FILE_PAGE_BYTES - 55)
    const marker = Buffer.from('data:image/png;am-size=99;base64,~ami-' + '1'.repeat(64) + '~')
    const source = await fixture(Buffer.from(prefix + 'z'.repeat(1024) + ' end'))
    const start = prefix.length
    source.media = { size: start + marker.length + 4, ranges: [
      { start, end: start + marker.length, marker, diskEnd: start + 1024 }
    ] }
    const { result } = await scanDocument({ source, edits: [] }, undefined, vi.fn())
    expect(result).toEqual(wordCount(prefix + 'data:image/png;base64, end'))
  })

  it('keeps physical snapshot identity separate from the draft version', async() => {
    const disk = await fixture(Buffer.from('disk content'))
    const snapshot = await fixture(Buffer.from('archive replacement'))
    const initial = await scanDocument({ source: disk, edits: [] }, undefined, vi.fn())
    snapshot.baseline.diskVersion = snapshot.baseline.fileVersion
    snapshot.baseline.fileVersion = disk.baseline.fileVersion
    const { result } = await scanDocument({
      source: snapshot, edits: [[0, { start: 7, end: 7, text: '中' }]]
    }, initial.cache, vi.fn())
    expect(result).toEqual(wordCount('archive中 replacement'))
  })

  it('rejects malformed bytes rather than publishing partial counts', async() => {
    const source = await fixture(Buffer.from([97, 98, 255]))
    await expect(scanDocument({ source, edits: [] }, undefined, vi.fn())).rejects.toThrow()
  })
})

class TestChild extends EventEmitter {
  kill = vi.fn()
  postMessage = vi.fn()
}

describe('word count isolation', () => {
  it('stops active reads on save or reload and reclaims an idle process on quit', async() => {
    const source = await fixture(Buffer.from('text'))
    vi.useFakeTimers()
    const children: TestChild[] = []
    const host = new WordCountHost(async() => {
      const child = new TestChild()
      children.push(child)
      return child as unknown as UtilityProcess
    })
    const progress = vi.fn()
    const request = (id: string) => host.run({
      owner: 1, id, request: id, prepare: async() => ({ source, edits: [] }), progress
    })
    const first = request('saving')
    const second = request('queued')
    await vi.advanceTimersByTimeAsync(0)
    expect(children).toHaveLength(1)
    host.cancel(job => job.id === 'saving')
    expect(children[0].kill).toHaveBeenCalledOnce()
    expect(await first).toBeNull()
    await vi.advanceTimersByTimeAsync(0)
    children[0].emit('message', { bytes: 1, total: 4 })
    expect(progress).not.toHaveBeenCalled()
    children[1].emit('message', { result: wordCount('text'), cached: true })
    expect(await second).toMatchObject({ cached: true })
    expect(children[1].kill).not.toHaveBeenCalled()
    host.cancel(() => true)
    expect(children[1].kill).toHaveBeenCalledOnce()
  })

  it('terminates stalled and canceled children, tolerates crashes and retries in a fresh process', async() => {
    const source = await fixture(Buffer.from('小'))
    vi.useFakeTimers()
    const children: TestChild[] = []
    const host = new WordCountHost(async() => {
      const child = new TestChild()
      children.push(child)
      return child as unknown as UtilityProcess
    }, 1000)
    const request = () => host.run({
      owner: 7, id: 'a', request: 'r', prepare: async() => ({ source, edits: [] }), progress: vi.fn()
    })
    const stalled = request()
    await vi.advanceTimersByTimeAsync(900)
    children[0].emit('message', { bytes: 1, total: 3 })
    await vi.advanceTimersByTimeAsync(900)
    expect(children[0].kill).not.toHaveBeenCalled()
    children[0].emit('message', { bytes: 1, total: 3 })
    await vi.advanceTimersByTimeAsync(110)
    expect(await stalled).toBeNull()
    expect(children[0].kill).toHaveBeenCalledOnce()
    const crashed = request()
    await vi.advanceTimersByTimeAsync(1)
    children[1].emit('exit', 1)
    expect(await crashed).toBeNull()
    const canceled = request()
    await vi.advanceTimersByTimeAsync(1)
    host.cancel(job => job.owner === 7)
    expect(await canceled).toBeNull()
    const retried = request()
    await vi.advanceTimersByTimeAsync(1)
    children[2].emit('message', { result: wordCount('stale') })
    children[3].emit('message', { result: wordCount('小'), cached: false })
    expect(await retried).toEqual({ result: wordCount('小'), cached: false })
  })
})

it.skipIf(!wordCounterBuilt)('ignores stale results and does not restart a disk scan on scroll', async() => {
  vi.useFakeTimers()
  const pending: Array<(response: unknown) => void> = []
  const invoke = vi.fn((channel: string) => channel.endsWith('::word-count')
    ? new Promise(resolve => pending.push(resolve))
    : Promise.resolve())
  vi.stubGlobal('electron', { ipcRenderer: { invoke, on: () => vi.fn() } })
  const file = pagedFile('a')
  const active = ref(true)
  const scope = effectScope()
  try {
    scope.run(() => useDocumentWordCount(shallowRef(file), active))
    await vi.advanceTimersByTimeAsync(200)
    expect(pending).toHaveLength(1)
    file.markdown = 'window'
    file.bufferedDocumentComplete = true
    await nextTick()
    expect(invoke).toHaveBeenCalledTimes(1)
    file.largeFileEdits = 'changed'
    await nextTick()
    expect(invoke).toHaveBeenCalledWith('mt::large-file::cancel-word-count', 'a', expect.any(String))
    pending[0]({ result: wordCount('stale') })
    await vi.advanceTimersByTimeAsync(800)
    expect(file.wordCountState).toBe('pending')
    expect(file.wordCount.word).toBe(0)
    pending[1](null)
    await vi.advanceTimersByTimeAsync(0)
    expect(file.wordCountState).toBe('failed')
    retryWordCount(file)
    await nextTick()
    await vi.advanceTimersByTimeAsync(800)
    pending[2]({ result: wordCount('full document') })
    await vi.advanceTimersByTimeAsync(0)
    expect(file.wordCountState).toBe('ready')
    expect(file.wordCount.word).toBe(2)
  } finally {
    scope.stop()
  }
})

function pagedFile(id: string): IFileState {
  return reactive({
    id, largeFileSizeBytes: 1_000_000, largeFileEdits: '', largeFileVersion: 'version-' + id,
    markdown: '', wordCount: wordCount(''), isSaved: true
  } as IFileState)
}

describe.skipIf(!wordCounterBuilt)('counter lifecycle across tabs and panes', () => {
  it('reuses a completed result even when the child has no reusable bucket cache', async() => {
    vi.useFakeTimers()
    const invoke = vi.fn(async() => ({ result: wordCount('real text'), cached: false }))
    vi.stubGlobal('electron', { ipcRenderer: { invoke, on: () => vi.fn() } })
    const file = pagedFile('a')
    const pane = shallowRef(file)
    const active = ref(true)
    const scope = effectScope()
    try {
      scope.run(() => useDocumentWordCount(pane, active))
      await vi.advanceTimersByTimeAsync(200)
      active.value = false
      await nextTick()
      pane.value = pagedFile('b')
      await nextTick()
      pane.value = file
      active.value = true
      await nextTick()
      expect(file.wordCountState).toBe('ready')
      await vi.advanceTimersByTimeAsync(1000)
      expect(invoke).toHaveBeenCalledTimes(1)
      file.largeFileVersion = 'replacement'
      await nextTick()
      await vi.advanceTimersByTimeAsync(200)
      expect(invoke).toHaveBeenCalledTimes(2)
    } finally {
      scope.stop()
    }
  })

  it('clears pending progress on focus loss and updates a small inactive pane', async() => {
    vi.useFakeTimers()
    const invoke = vi.fn((key: string) => key.endsWith('::word-count') ? new Promise(() => {}) : Promise.resolve())
    vi.stubGlobal('electron', { ipcRenderer: { invoke, on: () => vi.fn() } })
    const pane = shallowRef(pagedFile('a'))
    const active = ref(true)
    const scope = effectScope()
    try {
      scope.run(() => useDocumentWordCount(pane, active))
      await vi.advanceTimersByTimeAsync(200)
      pane.value.wordCountProgress = 42
      active.value = false
      await nextTick()
      expect(pane.value.wordCountProgress).toBeUndefined()
      expect(pane.value.wordCountState).toBeUndefined()
      expect(invoke).toHaveBeenCalledWith('mt::large-file::cancel-word-count', 'a', expect.any(String))
      pane.value = reactive({ id: 'b', markdown: 'small pane' } as IFileState)
      await nextTick()
      expect(pane.value.wordCount).toEqual(wordCount('small pane'))
      pane.value.markdown = 'changed'
      await nextTick()
      expect(pane.value.wordCount).toEqual(wordCount('changed'))
    } finally {
      scope.stop()
    }
  })

  it('defers edits per slow document and never treats tab switches as retries', async() => {
    vi.useFakeTimers()
    const invoke = vi.fn(async() => {
      await new Promise(resolve => setTimeout(resolve, 3500))
      return { result: wordCount('slow'), cached: false }
    })
    vi.stubGlobal('electron', { ipcRenderer: { invoke, on: () => vi.fn() } })
    const a = pagedFile('a')
    const b = pagedFile('b')
    const pane = shallowRef(a)
    const scope = effectScope()
    try {
      scope.run(() => useDocumentWordCount(pane, ref(true)))
      await vi.advanceTimersByTimeAsync(4000)
      a.largeFileEdits = 'one'
      await nextTick()
      expect(a.wordCountState).toBe('deferred')
      retryWordCount(a)
      await nextTick()
      await vi.advanceTimersByTimeAsync(4000)
      expect(a.wordCountState).toBe('ready')
      a.largeFileEdits = 'two'
      await nextTick()
      pane.value = b
      await nextTick()
      await vi.advanceTimersByTimeAsync(4000)
      b.largeFileEdits = 'other'
      await nextTick()
      expect(b.wordCountState).toBe('deferred')
      pane.value = a
      await nextTick()
      await vi.advanceTimersByTimeAsync(5000)
      expect(a.wordCountState).toBe('deferred')
      expect(invoke).toHaveBeenCalledTimes(3)
    } finally {
      scope.stop()
    }
  })
})
