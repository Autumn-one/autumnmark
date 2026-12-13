import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { isUint8Array } from 'node:util/types'
import { clipboard, type WebContents } from 'electron'
import log from 'electron-log'
import { diskImageInfo } from '@shared/diskImage'
import type { CompactImageSource, DiskImageReadRequest, MediaUploadRequest } from '@shared/types/ipc'
import { copyFileWithContentHash, writeFileChunks } from '../filesystem'
import { beginDiskImage, readCompactSource, readDiskImage, resolveDiskImage } from '../filesystem/diskImage'
import { beginDiskVideo } from '../filesystem/diskVideo'
import { encodeInWorker } from '../filesystem/compactImage/streamWorker'
import { processImages } from '../filesystem/imageStorage'

type PendingTransfer = { busy: boolean } & (
  { kind: 'image' | 'video'; upload: Awaited<ReturnType<typeof beginDiskImage>> } | { reader: ReturnType<typeof readDiskImage> }
)

const pending = new WeakMap<WebContents, Map<string, PendingTransfer>>()

function transfersFor(sender: WebContents) {
  const active = pending.get(sender)
  if (active) return active
  const transfers = new Map<string, PendingTransfer>()
  pending.set(sender, transfers)
  // A reload replaces the owner of the Blob even if the WebContents survives.
  const discard = () => {
    sender.off('destroyed', discard)
    sender.off('render-process-gone', discard)
    sender.off('did-start-loading', discard)
    pending.delete(sender)
    for (const entry of transfers.values()) {
      const close = 'upload' in entry ? entry.upload.dispose() : entry.reader.return(undefined)
      void close.catch(error => log.warn('Media transfer cleanup failed', error))
    }
    transfers.clear()
  }
  sender.once('destroyed', discard)
  sender.once('render-process-gone', discard)
  sender.once('did-start-loading', discard)
  return transfers
}

export async function stageMedia(sender: WebContents, kind: 'image' | 'video', request: MediaUploadRequest): Promise<string> {
  if (request.op === 'begin') {
    const uploads = transfersFor(sender)
    const upload = kind === 'video' ? await beginDiskVideo(request.mime) : await beginDiskImage(request.mime)
    if (sender.isDestroyed() || pending.get(sender) !== uploads) {
      await upload.dispose()
      throw new Error('Media upload interrupted')
    }
    const id = randomUUID()
    uploads.set(id, { kind, upload, busy: false })
    return id
  }
  const uploads = pending.get(sender)
  const entry = uploads?.get(request.id)
  if (!uploads || !entry || !('upload' in entry) || entry.kind !== kind || entry.busy) throw new Error('Invalid or busy media upload')
  if (request.op === 'append') {
    entry.busy = true
    try {
      if (!isUint8Array(request.bytes)) throw new Error('Invalid media data')
      await entry.upload.append(request.bytes)
      return request.id
    } catch (error) {
      uploads.delete(request.id)
      await entry.upload.dispose()
      throw error
    } finally {
      entry.busy = false
    }
  }
  uploads.delete(request.id)
  try {
    if (request.op === 'finish') return await entry.upload.finish()
    if (request.op === 'cancel') return ''
    throw new Error('Invalid media upload operation')
  } finally {
    await entry.upload.dispose()
  }
}

/** Only a successful end of stream confirms the digest. Renderers must not publish partial data. */
export async function readImageChunk(sender: WebContents, request: DiskImageReadRequest) {
  if (!['begin', 'next', 'cancel'].includes(request.op)) throw new Error('Invalid image read operation')
  const transfers = request.op === 'begin' ? transfersFor(sender) : pending.get(sender)
  if (!transfers || sender.isDestroyed()) throw new Error('Image transfer interrupted')
  const id = request.op === 'begin' ? randomUUID() : request.id
  if (request.op === 'begin') transfers.set(id, { reader: readDiskImage(request.src), busy: false })
  const entry = transfers.get(id)
  if (!entry || !('reader' in entry) || entry.busy) throw new Error('Invalid or busy image read')
  if (request.op === 'cancel') {
    transfers.delete(id)
    await entry.reader.return(undefined)
    return null
  }
  entry.busy = true
  try {
    const result = await entry.reader.next()
    if (transfers.get(id) !== entry) throw new Error('Image transfer interrupted')
    if (result.done) {
      transfers.delete(id)
      return null
    }
    return { id, bytes: result.value }
  } catch (error) {
    transfers.delete(id)
    throw error
  } finally {
    entry.busy = false
  }
}

export async function saveDiskImage(src: string, target: string, mode: 'file' | 'asset') {
  const marker = await resolveDiskImage(src)
  const info = diskImageInfo(marker)
  if (!info || !isAbsolute(target)) throw new Error('Invalid image source or target')
  if (mode === 'asset') {
    await mkdir(target, { recursive: true })
    return copyFileWithContentHash(info.filename, target, readDiskImage(marker))
  }
  if (mode !== 'file') throw new Error('Unsupported image destination')
  await writeFileChunks(target, readDiskImage(marker), undefined, undefined, { minimumBytes: info.size })
  return target
}

export async function copyImageBase64(src: string): Promise<boolean> {
  const info = diskImageInfo(src)
  if (!info) return false
  try {
    const parts = ['data:' + info.mime + ';base64,']
    let tail = Buffer.alloc(0)
    for await (const chunk of readDiskImage(src)) {
      const bytes = tail.length ? Buffer.concat([tail, chunk]) : chunk
      const end = bytes.length - bytes.length % 3
      parts.push(bytes.toString('base64', 0, end))
      tail = Buffer.from(bytes.subarray(end))
    }
    if (tail.length) parts.push(tail.toString('base64'))
    await clipboard.writeText(parts.join(''))
    return true
  } catch {
    return false
  }
}

export async function compactImageSource(src: string, signal?: AbortSignal): Promise<CompactImageSource | null> {
  // Laying out a long run of mixed Unicode scripts can block Chromium for seconds.
  // Keep the full payload out of the textarea and retrieve it only on explicit copy.
  const limit = 4096
  const cached = diskImageInfo(src)
  if (!cached) {
    const result = await processImages(src, 'compactSource', signal)
    if (!result.changed) return null
    return { text: result.markdown.slice(0, limit), truncated: result.markdown.length > limit }
  }

  let text = ''
  async function* bytes() {
    for await (const chunk of readDiskImage(src)) {
      signal?.throwIfAborted()
      yield chunk
    }
  }
  const source = cached.compact ? readCompactSource(src) : encodeInWorker(bytes(), cached.mime)
  for await (const part of source) {
    signal?.throwIfAborted()
    if (text.length + part.length > limit) return { text: text + part.slice(0, limit - text.length), truncated: true }
    text += part
  }
  return { text, truncated: false }
}

export async function copyCompactImage(src: string): Promise<void> {
  const cached = diskImageInfo(src)
  if (!cached) {
    const result = await processImages(src, 'compactSource')
    if (!result.changed) throw new Error('Invalid image reference')
    await clipboard.writeText(result.markdown)
    return
  }
  const parts = []
  const source = cached.compact ? readCompactSource(src) : encodeInWorker(readDiskImage(src), cached.mime)
  for await (const part of source) parts.push(part)
  await clipboard.writeText(parts.join(''))
}
