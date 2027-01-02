import { embeddedImageExtension } from './embeddedImage'

export const diskImageThreshold = 8 * 1024 * 1024
export const diskImageDirectory = 'image-attachments'

// The editor and recovery records use these references only while a file is staged.
// Markdown writers must replace them with the complete image before committing.
export const diskImageReferences = () =>
  /data:(image\/[\w.+-]{1,64});(?:am-size|am-compact)=([1-9]\d{0,15})(?:;am-store=(?:compact|base64))?;base64,~ami-([a-f\d]{64})~/gi

// Keep a single occurrence's storage choice in the editor's undoable reference.
// The writer consumes the hint before serializing the attachment.
export function withImageStorage(src: string, storage: 'base64' | 'compact') {
  if (!diskImageInfo(src)) throw new Error('Expected a staged image')
  return src.replace(/(?:;am-store=(?:compact|base64))?;base64,/i, ';am-store=' + storage + ';base64,')
}

export function imageStorageOverride(src: string) {
  if (src.includes(';am-store=compact;')) return 'compact'
  if (src.includes(';am-store=base64;')) return 'base64'
}

// The compact reference identifies the encoded bytes. Its decoded size and
// checksum are available only after the first preview or binary operation.
export function compactReference(mime: string, digest: string) {
  return 'data:' + mime + ';am-compact=1;base64,~ami-' + digest + '~'
}

export function diskImageInfo(src: string) {
  if (!src.endsWith('~')) return
  const match = diskImageReferences().exec(src)
  if (!match || match[0] !== src) return
  const size = Number(match[2])
  if (!Number.isSafeInteger(size)) return
  const mime = match[1].toLowerCase()
  try {
    const filename = match[3].toLowerCase() + '.' + embeddedImageExtension(mime)
    if (src.toLowerCase().includes(';am-compact=')) {
      if (size !== 1) return
      return { filename, mime, size: 0, compact: match[3].toLowerCase() }
    }
    return { filename, mime, size, compact: undefined }
  } catch {
    return
  }
}

export function compactPreviewUrl(mime: string, digest: string) {
  return 'am-image://image-attachments/' + digest + '/' + encodeURIComponent(mime)
}

export function compactPreviewSource(url: string) {
  const match = /^am-image:\/\/image-attachments\/([a-f\d]{64})\/(image%2F[\w.+%-]{1,80})$/i.exec(url)
  if (!match) return
  try {
    const src = compactReference(decodeURIComponent(match[2]), match[1])
    if (diskImageInfo(src)?.compact) return src
  } catch {
    return
  }
}
