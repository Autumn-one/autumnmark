/// <reference types="electron-vite/node" />
import type { Worker } from 'node:worker_threads'
import { open } from 'node:fs/promises'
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
export function processImages(markdown: string, operation: ImageJob['operation']): Promise<ImageResult> {
  const job = queue.then(async() => {
    const result = await run({ markdown, operation })
    for (const [digest, key] of result.originals ?? []) {
      rememberOriginal(digest, key)
      if (operation === 'compactSource') rememberCompactImage(key, result.markdown)
    }
    return result
  })
  queue = job.then(() => {}, () => {})
  return job
}

export async function expandCompactImages(markdown: string): Promise<string> {
  if (!markdown.includes('am3:')) return markdown
  const result = await processImages(markdown, 'expand')
  return result.markdown
}

// A single byte scan can rule out all attachment types before decoding any pages.
// A match is only a hint. Markdown syntax still determines which URLs are active.
export async function hasCompactImages(pathname: string, encoding: string, checkBase64 = false, checkVideo = false) {
  const prefixes = ['am3:']
  if (checkBase64) prefixes.push('data:image/')
  if (checkVideo) prefixes.push('data:video/')
  const tokens = prefixes.map(prefix => {
    const token = Buffer.from(prefix, encoding === 'utf16le' || encoding === 'utf16be' ? 'utf16le' : 'utf8')
    if (encoding === 'utf16be') token.swap16()
    return token
  })
  const overlap = Math.max(...tokens.map(token => token.length)) - 1
  const block = Buffer.allocUnsafe(512 * 1024 + overlap)
  const file = await open(pathname, 'r')
  try {
    let carry = 0
    while (true) {
      const { bytesRead } = await file.read(block, carry, block.length - carry, null)
      if (!bytesRead) return false
      const bytes = block.subarray(0, carry + bytesRead)
      if (tokens.some(token => bytes.includes(token))) return true
      carry = Math.min(bytes.length, overlap)
      bytes.copy(block, 0, bytes.length - carry)
    }
  } finally {
    await file.close()
  }
}
