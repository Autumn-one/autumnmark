import { describe, expect, it, vi } from 'vitest'
import { encodeCompactImage } from '../../../src/main/filesystem/compactImage/codec'
import type * as Zlib from 'node:zlib'
import type * as Fs from 'node:fs'
import type * as FsPromises from 'node:fs/promises'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { rgPath } from '@vscode/ripgrep'
import { runRipgrepTextSearch } from '../../../src/main/ipc/ripgrepTextSearch'
import { BufferedMarkdownSyntax, probeLargeMarkdown } from '../../../src/main/filesystem/largeFile'
import { DocumentSearchScanner } from '../../../src/shared/documentSearch'

const io = vi.hoisted(() => ({ streamed: 0, paged: 0, reads: 0, staging: 0, inflates: 0, onRead: undefined as (() => void) | undefined }))
vi.mock('node:zlib', async importOriginal => {
  const zlib = await importOriginal<typeof Zlib>()
  return { ...zlib, inflateRawSync: (...args: Parameters<typeof zlib.inflateRawSync>) => {
    io.inflates++
    return zlib.inflateRawSync(...args)
  } }
})
vi.mock('node:fs', async importOriginal => {
  const fs = await importOriginal<typeof Fs>()
  return { ...fs, createReadStream: (...args: Parameters<typeof fs.createReadStream>) => {
    const stream = fs.createReadStream(...args)
    stream.on('data', chunk => { io.streamed += chunk.length })
    return stream
  } }
})
vi.mock('node:fs/promises', async importOriginal => {
  const fs = await importOriginal<typeof FsPromises>()
  return { ...fs, mkdtemp: vi.fn((...args: Parameters<typeof fs.mkdtemp>) => {
    io.staging++
    return fs.mkdtemp(...args)
  }), open: async(...args: Parameters<typeof fs.open>) => {
    const file = await fs.open(...args)
    const read = file.read
    vi.spyOn(file, 'read').mockImplementation(async(...values) => {
      const result = await Reflect.apply(read, file, values)
      io.reads++
      io.paged += result.bytesRead
      io.onRead?.()
      return result
    })
    return file
  } }
})

describe('media search cache IO', () => {
  it('measures compact frames without inflating them and reuses the column map for warm queries', async() => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-projection-'))
    try {
      const file = path.join(directory, 'mapped.md')
      const n = 12 * 1024 ** 2 + 1
      const url = encodeCompactImage(Buffer.alloc(n, 0x2a), 'image/png')
      await writeFile(file, '\ufeff![pic](' + url + ') target other', 'utf16le')
      const marker = 'data:image/png;am-size=' + n + ';base64,~ami-' + '0'.repeat(64) + '~'
      const text = '![pic](' + marker + ') target other'
      for (const pattern of ['target', 'other']) {
        io.streamed = io.paged = io.inflates = 0
        const positions: number[] = []
        const result = await runRipgrepTextSearch(rgPath, [directory], pattern, { inclusions: ['*.md'] },
          new AbortController().signal, group => positions.push(...group.matches.map(m => m.range[0][1])))
        expect(result.limited).toBe(false)
        expect(positions).toEqual([text.indexOf(pattern)])
        expect(io.inflates).toBe(0)
        if (pattern === 'other') expect(io.streamed + io.paged).toBe(0)
      }
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }, 30_000)

  it('stops a cancelled cold build without cancelling a concurrent consumer or caching partial data', async() => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-search-bench-'))
    const pathname = path.join(directory, 'note.md')
    const cleanup = async() => {
      if (path.dirname(directory) !== os.tmpdir() || !path.basename(directory).startsWith('autumnmark-search-bench-'))
        throw new Error('Unexpected benchmark directory')
      await rm(directory, { recursive: true, force: true })
    }
    let syntax: BufferedMarkdownSyntax | undefined
    try {
      await writeFile(pathname, `before data:video/mp4;base64,${'a'.repeat(12 * 1024 ** 2)}== after needle`)
      const info = await probeLargeMarkdown(pathname, true, false)
      if (!info) throw new Error('Missing source')
      syntax = new BufferedMarkdownSyntax({ pathname, ...info })
      const controller = new AbortController()
      io.paged = 0
      io.onRead = () => { io.onRead = undefined; controller.abort() }
      await expect(syntax.searchProjection('', controller.signal)).rejects.toThrow()
      expect(io.paged).toBeLessThan(1024 ** 2)
      io.paged = 0
      io.reads = 0
      const cancelled = new AbortController()
      const old = syntax.searchProjection('', cancelled.signal)
      const failed = expect(old).rejects.toThrow()
      const current = syntax.searchProjection('', new AbortController().signal)
      cancelled.abort()
      await failed
      const completed = await current
      expect(completed.kind).toBe('snapshot')
      expect(io.paged).toBeGreaterThan(12 * 1024 ** 2)
      expect(io.reads).toBeLessThan(30)
      io.paged = 0
      expect(await syntax.searchProjection('')).toBe(completed)
      expect(io.paged).toBe(0)
    } finally {
      io.onRead = undefined
      syntax?.dispose()
      await cleanup()
    }
  })

  it('reuses projections before source IO and keeps result payloads independent of media size', async() => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-search-bench-'))
    const cleanup = async() => {
      if (path.dirname(directory) !== os.tmpdir() || !path.basename(directory).startsWith('autumnmark-search-bench-'))
        throw new Error('Unexpected benchmark directory')
      await rm(directory, { recursive: true, force: true })
    }
    const rows: object[] = []
    try {
      for (const kind of ['image/png', 'video/mp4']) {
        for (const mib of [2, 12]) {
          const pathname = path.join(directory, 'note.md')
          await writeFile(pathname, `# needle\n\n![needle](data:${kind};base64,${'a'.repeat(mib * 1024 ** 2)}) after needle\n`)
          for (const phase of ['cold', 'warm']) {
            io.streamed = 0
            io.staging = 0
            let resultBytes = 0
            let count = 0
            const started = performance.now()
            const status = await runRipgrepTextSearch(rgPath, [directory], 'needle', { inclusions: ['*.md'] },
              new AbortController().signal, result => {
                resultBytes += Buffer.byteLength(JSON.stringify(result))
                count += result.matches.length
              })
            expect(status.limited).toBe(false)
            expect(count).toBe(3)
            expect(io.staging).toBe(0)
            expect(resultBytes).toBeLessThan(1500)
            if (phase === 'warm') expect(io.streamed).toBe(0)
            else expect(io.streamed).toBeGreaterThan(mib * 1024 ** 2)
            rows.push({ route: 'ripgrep', kind, mib, phase, ms: Math.round(performance.now() - started), projectionReadBytes: io.streamed, resultBytes })
          }
          const info = await probeLargeMarkdown(pathname, true, false)
          if (!info) throw new Error('Missing source')
          const syntax = new BufferedMarkdownSyntax({ pathname, ...info })
          try {
            for (const phase of ['cold', 'warm']) {
              io.paged = 0
              const started = performance.now()
              const projection = await syntax.searchProjection('')
              if (projection.kind !== 'snapshot') throw new Error('Expected a cached snapshot')
              const snapshot = projection.snapshot
              const scanner = new DocumentSearchScanner({ query: 'needle', caseSensitive: true, wholeWord: false, regexp: false },
                { start: 0, context: 0, index: 0 }, undefined, snapshot.spans)
              expect(scanner.scan(snapshot.text, true).count).toBe(3)
              if (phase === 'warm') expect(io.paged).toBe(0)
              else expect(io.paged).toBeGreaterThan(mib * 1024 ** 2)
              rows.push({ route: 'document', kind, mib, phase, ms: Math.round(performance.now() - started), sourceReadBytes: io.paged,
                snapshotBytes: Buffer.byteLength(JSON.stringify(snapshot)) })
            }
          } finally { syntax.dispose() }
        }
      }
      console.log('MEDIA_SEARCH_CACHE_METRICS ' + JSON.stringify(rows))
    } finally {
      await cleanup()
    }
  }, 60_000)
})
