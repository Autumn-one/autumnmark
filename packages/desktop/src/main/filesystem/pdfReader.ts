import { createHash } from 'node:crypto'
import { open, stat, type FileHandle } from 'node:fs/promises'
import { Readable } from 'node:stream'
import type { Stats } from 'node:fs'

function identity(info: Stats) {
  if (!info.isFile()) throw new Error('Expected a regular file')
  const { dev, ino, size, mtimeMs, ctimeMs } = info
  return {
    exists: true as const,
    sizeBytes: size,
    mtimeMs,
    fileVersion: createHash('sha256').update(JSON.stringify([dev, ino, size, mtimeMs, ctimeMs])).digest('hex')
  }
}

export async function pdfBaseline(path: string) {
  return identity(await stat(path))
}

async function inspect(file: FileHandle) {
  const version = identity(await file.stat())
  const head = Buffer.alloc(1024)
  const { bytesRead } = await file.read(head, 0, head.length, 0)
  if (!head.subarray(0, bytesRead).includes('%PDF-')) throw new Error('Invalid PDF')
  return version
}

export async function pdfVersion(path: string) {
  await pdfBaseline(path)
  const file = await open(path, 'r')
  try {
    return (await inspect(file)).fileVersion
  } finally {
    await file.close()
  }
}

function byteRange(value: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim())
  if (!match || (!match[1] && !match[2])) return
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  if (start <= end) return { start, end }
}

export async function pdfResponse(request: Request, path: string, version: string, signal: AbortSignal): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
  const file = await open(path, 'r')
  let streaming = false
  try {
    const { sizeBytes: size, fileVersion } = await inspect(file)
    // A replacement must not supply the later ranges of a previously opened PDF.
    if (signal.aborted || fileVersion !== version) return new Response(null, { status: 410 })
    const range = request.headers.get('Range')
    const span = range === null ? { start: 0, end: size - 1 } : byteRange(range, size)
    if (!span) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    const { start, end } = span
    const headers = new Headers({
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    })
    if (range) headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
    const options = { headers, status: range ? 206 : 200 }
    if (request.method === 'HEAD') return new Response(null, options)
    const stream = file.createReadStream({ start, end, signal })
    streaming = true
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, options)
  } finally {
    if (!streaming) await file.close()
  }
}
