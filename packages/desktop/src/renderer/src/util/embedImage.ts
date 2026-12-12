import { findEmbeddedImages } from '@muyajs/core'
import { mimeFromImagePath } from '@shared/embeddedImage'
import { diskImageThreshold } from '@shared/diskImage'
import { LARGE_FILE_PAGE_BYTES, LARGE_FILE_RECOVERY_CHARS } from '@shared/largeFile'
import type { IFileState } from '@shared/types/files'
import { clipboardImagePath } from './clipboard'

export const isEmbeddedImageUrl = (text: string): boolean => {
  const image = findEmbeddedImages(text)[0]
  return !!image && image.src === text
}

export function toDataUrl(blob: Blob, kind: 'image' | 'video' = 'image'): Promise<string> {
  if (!blob.size || !blob.type.startsWith(kind + '/')) throw new Error('Invalid media file')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not encode media file'))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function stageImage(mime: string, chunks: AsyncIterable<Uint8Array>) {
  const ipc = window.electron.ipcRenderer
  const id = await ipc.invoke('mt::media::stage-image', { op: 'begin', mime })
  try {
    for await (const bytes of chunks) await ipc.invoke('mt::media::stage-image', { op: 'append', id, bytes })
    return await ipc.invoke('mt::media::stage-image', { op: 'finish', id })
  } catch (error) {
    await ipc.invoke('mt::media::stage-image', { op: 'cancel', id }).catch(() => {})
    throw error
  }
}

const chunkSize = 1024 * 1024

function imageMime(file: File) {
  return file.type.startsWith('image/') ? file.type.split(';')[0] : mimeFromImagePath(file.name)
}

async function* blobChunks(blob: Blob) {
  for (let pos = 0; pos < blob.size; pos += chunkSize)
    yield new Uint8Array(await blob.slice(pos, pos + chunkSize).arrayBuffer())
}

async function* base64Chunks(text: string, start: number) {
  for (let pos = start; pos < text.length; pos += chunkSize)
    yield Uint8Array.fromBase64(text.slice(pos, pos + chunkSize))
}

export async function embedImage(image: File | string, documentPath?: string | null, threshold = diskImageThreshold): Promise<string> {
  if (typeof image !== 'string') {
    const mime = imageMime(image)
    if (image.size < threshold) return toDataUrl(image.type === mime ? image : image.slice(0, image.size, mime))
    const pathname = window.electron.webUtils.getPathForFile(image)
    if (pathname && mimeFromImagePath(pathname)) return window.electron.ipcRenderer.invoke('mt::media::import-image', pathname)
    return stageImage(mime, blobChunks(image))
  }
  if (isEmbeddedImageUrl(image)) {
    const header = /^data:(image\/[\w.+-]+);base64,/i.exec(image)
    if (header && image.length - header[0].length >= Math.ceil(threshold / 3) * 4)
      return stageImage(header[1].toLowerCase(), base64Chunks(image, header[0].length))
    return image
  }
  if (/^https?:\/\//i.test(image)) return window.electron.ipcRenderer.invoke('mt::media::import-image', image)
  const path = /^file:\/\//i.test(image) ? clipboardImagePath(image) : image
  const absolute = documentPath ? window.path.resolve(window.path.dirname(documentPath), path) : path
  const type = mimeFromImagePath(absolute)
  if (!type || !window.path.isAbsolute(absolute)) throw new Error('Invalid image path')
  const { size } = await window.fileUtils.stat(absolute)
  if (size >= threshold) return window.electron.ipcRenderer.invoke('mt::media::import-image', absolute)
  const bytes = await window.fileUtils.readFile(absolute)
  if (typeof bytes === 'string') throw new Error('Expected image bytes')
  return toDataUrl(new Blob([new Uint8Array(bytes)], { type }))
}

// Prefer the original URL for formats such as animated GIFs. The clipboard may
// have changed by the time a download fails, so only use the captured bitmap.
export async function embedTransferredImage(
  image: File | string, tab?: Pick<IFileState, 'pathname' | 'largeFileEdits'> | null, fallbackBitmap?: File
): Promise<string> {
  const draft = tab?.largeFileEdits
  // Base64 uses four characters per three bytes. A page patch may also span existing edits on that page.
  const threshold = draft === undefined ? diskImageThreshold :
    Math.max(0, Math.floor((LARGE_FILE_RECOVERY_CHARS - draft.length - LARGE_FILE_PAGE_BYTES) / 4) * 3)
  const documentPath = tab?.pathname
  try {
    return await embedImage(image, documentPath, threshold)
  } catch (error) {
    if (typeof image === 'string' && fallbackBitmap?.size) return embedImage(fallbackBitmap, documentPath, threshold)
    if (typeof image === 'string' || !image.size || image.size >= threshold ||
        !(error instanceof DOMException) || error.name !== 'NotReadableError') throw error
    const bytes = new Uint8Array(await image.arrayBuffer())
    if (bytes.length !== image.size) throw error
    return 'data:' + imageMime(image) + ';base64,' + bytes.toBase64()
  }
}

export async function readClipboardImage(kind?: 'video'): Promise<File | string | undefined> {
  const input = await window.electron.clipboard.readImageInput(kind)
  if (!input) return
  if (typeof input === 'string') return input
  return new File([new Uint8Array(input.data)], kind ?? 'image', { type: input.mime })
}
