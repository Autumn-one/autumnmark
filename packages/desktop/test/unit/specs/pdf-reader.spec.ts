// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pdfResponse, pdfVersion, pdfBaseline } from 'main_renderer/filesystem/pdfReader'
import { DocumentRegistry } from 'main_renderer/applicationState/documentRegistry'
import { createFileLocation } from 'main_renderer/applicationState/identity'
import { dirtyRecord } from '../fixtures/startupState'
import { isPdfPath, pdfPage } from '@shared/pdf'
import { isCodePath, usesSourceView } from '@shared/sourceView'

describe('read-only PDF files', () => {
  const data = Buffer.from('\uFEFF  %PDF-1.7\n0123456789\n%%EOF')
  let folder: string
  let path: string
  let version: string
  beforeEach(async() => {
    folder = await mkdtemp(join(tmpdir(), 'am-reader-'))
    path = join(folder, '笔记 #1.PDF')
    await writeFile(path, data)
    version = await pdfVersion(path)
  })
  afterEach(async() => {
    await rm(folder, { recursive: true, force: true })
  })

  function read(range?: string, method = 'GET', signal = new AbortController().signal) {
    const request = new Request('am-pdf://reader/document.pdf', { method, headers: range ? { Range: range } : {} })
    return pdfResponse(request, path, version, signal)
  }

  it('keeps PDFs out of source mode and accepts only a positive page number', () => {
    expect(isPdfPath(path)).toBe(true)
    expect(isPdfPath('note.pdf.md')).toBe(false)
    expect(isCodePath(path)).toBe(false)
    expect(usesSourceView({ pathname: path, readOnly: true }, true)).toBe(false)
    expect(pdfPage('page=13')).toBe(13)
    for (const value of ['page=0', 'page=1&zoom=500', 'page=-1', 'javascript:alert(1)'])
      expect(pdfPage(value)).toBeUndefined()
  })

  it('verifies a regular file and a PDF header near the start', async() => {
    await expect(pdfVersion(folder)).rejects.toThrow()
    await writeFile(path, ' '.repeat(1024) + '%PDF-1.7')
    await expect(pdfVersion(path)).rejects.toThrow()
    await writeFile(path, '<script>bad()</script>')
    await expect(pdfVersion(path)).rejects.toThrow()
  })

  it('serves only the chosen representation, with a known length and no HTML sniffing', async() => {
    const response = await read()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/pdf')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('accept-ranges')).toBe('bytes')
    expect(Buffer.from(await response.arrayBuffer())).toEqual(data)
    const head = await read(undefined, 'HEAD')
    expect(head.body).toBeNull()
    expect(head.headers.get('content-length')).toBe(String(data.length))
    const post = await read(undefined, 'POST')
    expect(post.status).toBe(405)
  })

  it.each([
    ['bytes=0-4', 0, 4],
    ['bytes=12-', 12, data.length - 1],
    ['bytes=-6', data.length - 6, data.length - 1],
    ['bytes=8-9999', 8, data.length - 1]
  ] as const)('streams a single range %s', async(range, start, end) => {
    const response = await read(range)
    expect(response.status).toBe(206)
    expect(response.headers.get('content-range')).toBe(`bytes ${start}-${end}/${data.length}`)
    expect(response.headers.get('content-length')).toBe(String(end - start + 1))
    expect(Buffer.from(await response.arrayBuffer())).toEqual(data.subarray(start, end + 1))
  })

  it('rejects invalid ranges and stops serving old URLs after revocation or replacement', async() => {
    for (const range of ['bytes=-', 'bytes=-0', 'bytes=2-1', 'bytes=0-1,4-8', 'bytes=99-']) {
      const response = await read(range)
      expect(response.status).toBe(416)
      expect(response.headers.get('content-range')).toBe('bytes */' + data.length)
    }
    const canceled = await read(undefined, 'GET', AbortSignal.abort())
    expect(canceled.status).toBe(410)
    await writeFile(path, '%PDF-1.7\nChanged')
    const changed = await read('bytes=3-7')
    expect(changed.status).toBe(410)
  })

  it('keeps checkpoint metadata read-only and rejects recovery text for a PDF', async() => {
    const registry = new DocumentRegistry()
    const { document, ownerWindowId } = dirtyRecord()
    const baseline = await pdfBaseline(path)
    const pdf = { ...document, readOnly: true, resource: { kind: 'file' as const, location: createFileLocation(path), pendingCreation: false },
      content: { kind: 'disk' as const, baseline } }
    registry.register(ownerWindowId, pdf, '')
    const metadata = { id: pdf.id, content: pdf.content, saveFormat: pdf.saveFormat, readOnly: true, view: null }
    expect(registry.prepare(ownerWindowId, metadata).entry.snapshot.content).toEqual(pdf.content)
    expect(() => registry.prepare(ownerWindowId, { ...metadata, readOnly: false })).toThrow()
    expect(() => registry.prepare(ownerWindowId, metadata, { documentId: pdf.id, contentRevision: 1, markdown: 'x' })).toThrow()
  })
})
