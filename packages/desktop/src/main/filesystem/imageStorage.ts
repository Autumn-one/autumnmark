/// <reference types="electron-vite/node" />
import type { Worker } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import type { BigIntStats } from 'node:fs'
import { open, type FileHandle } from 'node:fs/promises'
import { diskImageThreshold } from '@shared/diskImage'
import type { ImageJob, ImageResult } from './imageTransform'
import { rememberCompactImage, rememberOriginal } from './compactImage/reuse'

let worker: Worker | undefined
let queue = Promise.resolve()

async function run(job: ImageJob): Promise<ImageResult> {
  if (!process.versions.electron) {
    const { transformImages } = await import('./imageTransform')
    return transformImages(job)
  }
  if (!worker) {
    const { default: createWorker } = await import('./imageWorker?nodeWorker')
    const created = createWorker({})
    created.once('exit', () => {
      if (worker === created) worker = undefined
    })
    worker = created
  }
  const current = worker
  return new Promise<ImageResult>((resolve, reject) => {
    function cleanup() {
      current.off('message', done)
      current.off('error', fail)
      current.off('exit', exit)
      current.unref()
    }
    function done(result: ImageResult | { error: string }) {
      cleanup()
      if ('error' in result) reject(new Error(result.error))
      else resolve(result)
    }
    function fail(error: Error) {
      cleanup()
      if (worker === current) worker = undefined
      reject(error)
    }
    function exit() {
      fail(new Error('Image worker exited before conversion finished'))
    }
    current.once('message', done)
    current.once('error', fail)
    current.once('exit', exit)
    current.ref()
    try {
      current.postMessage(job)
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}

// Only one document crosses the worker boundary at a time, even during folder imports.
export async function processImages(markdown: string, operation: ImageJob['operation'], signal?: AbortSignal): Promise<ImageResult> {
  signal?.throwIfAborted()
  const job = queue.then(async() => {
    signal?.throwIfAborted()
    const result = await run({ markdown, operation })
    signal?.throwIfAborted()
    for (const [digest, key] of result.originals ?? []) {
      rememberOriginal(digest, key)
      if (operation === 'compactSource') rememberCompactImage(key, result.markdown)
    }
    return result
  })
  queue = job.then(() => {}, () => {})
  if (!signal) return job
  // The worker may still be busy with a save. Release the queued text and let
  // the caller close its file without waiting for that save to finish.
  return new Promise<ImageResult>((resolve, reject) => {
    const abort = () => {
      markdown = ''
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
    void job.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}

export async function expandCompactImages(markdown: string): Promise<string> {
  if (!markdown.includes('am3:')) return markdown
  const result = await processImages(markdown, 'expand')
  return result.markdown
}

function mediaPrefix(prefix: string, encoding: string): Buffer {
  const token = Buffer.from(prefix, encoding === 'utf16le' || encoding === 'utf16be' ? 'utf16le' : 'utf8')
  if (encoding === 'utf16be') token.swap16()
  return token
}

export function mediaPrefixes(encoding: string, checkVideo: boolean): Buffer[] {
  const tokens = [mediaPrefix('am3:', encoding)]
  if (checkVideo) tokens.push(mediaPrefix('data:video/', encoding))
  return tokens
}

// Count whole blocks as an upper bound on Base64 bytes. A small cover alone
// should not force a gigabyte of ordinary Markdown through the image parser.
export async function hasCompactImages(
  pathname: string, encoding: string, checkBase64 = false, checkVideo = false,
  onFullScan?: (file: FileHandle, before: BigIntStats, sha256: string) => Promise<void>
) {
  const tokens = mediaPrefixes(encoding, checkVideo)
  const image = mediaPrefix('data:image/', encoding)
  const newline = mediaPrefix('\n', encoding)
  const overlap = image.length - 1
  const block = Buffer.allocUnsafe(512 * 1024 + overlap)
  const file = await open(pathname, 'r')
  try {
    const digest = onFullScan ? createHash('sha256') : undefined
    const before = digest ? await file.stat({ bigint: true }) : undefined
    let carry = 0
    let possibleBytes = 0
    let continued = false
    while (true) {
      const { bytesRead } = await file.read(block, carry, block.length - carry, null)
      if (!bytesRead) {
        if (before && digest && onFullScan) await onFullScan(file, before, digest.digest('hex'))
        return false
      }
      digest?.update(block.subarray(carry, carry + bytesRead))
      const bytes = block.subarray(0, carry + bytesRead)
      if (tokens.some(token => bytes.includes(token))) return true
      if (checkBase64) {
        const start = bytes.lastIndexOf(image)
        if (start >= 0 || continued) {
          possibleBytes += bytes.length
          if (possibleBytes >= diskImageThreshold) return true
          continued = bytes.indexOf(newline, start < 0 ? carry : start) < 0
        }
      }
      carry = Math.min(bytes.length, overlap)
      bytes.copy(block, 0, bytes.length - carry)
    }
  } finally {
    await file.close()
  }
}
