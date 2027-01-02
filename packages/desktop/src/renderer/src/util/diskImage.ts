import { compactPreviewSource, compactPreviewUrl, diskImageDirectory, diskImageInfo, diskImageReferences } from '@shared/diskImage'
import { mimeFromImagePath } from '@shared/embeddedImage'
import { encodeDirnameForUrl, localPathToFileUrl } from './fileUrl'

export function diskImagePath(src: string) {
  const info = diskImageInfo(src)
  if (info && !info.compact && window.electron.paths.userData) {
    return window.path.join(window.electron.paths.userData, diskImageDirectory, info.filename)
  }
}

export function diskImageUrl(src: string) {
  const info = diskImageInfo(src)
  if (info?.compact) return compactPreviewUrl(info.mime, info.compact)
  const path = diskImagePath(src)
  if (path) return new URL(localPathToFileUrl(encodeDirnameForUrl(path))).href
}

// External tools cannot ask Electron to resolve a deferred preview URL.
export async function materializeCompactImages(text: string) {
  const resolved = new Map<string, string>()
  for (const [marker] of text.matchAll(diskImageReferences())) {
    if (!diskImageInfo(marker)?.compact || resolved.has(marker)) continue
    const raw = await window.electron.ipcRenderer.invoke('mt::media::resolve-image', marker)
    resolved.set(marker, raw)
  }
  return resolved.size ? text.replace(diskImageReferences(), src => resolved.get(src) ?? src) : text
}

export function resolveDiskImagePreview(src: string) {
  const url = diskImageUrl(src)
  if (url) return { key: url, load: async() => url }
}

// Synchronous clipboard events and print need usable file URLs. The HTML writer
// receives the private reference so it can stream a portable data URL instead.
export function externalImageText(text: string) {
  return text.replace(diskImageReferences(), src => diskImageUrl(src) ?? src)
}

export function copyImageSource(src: string) {
  if (diskImageInfo(src)) return window.electron.ipcRenderer.invoke('mt::media::copy-image-base64', src)
  return window.electron.clipboard.writeText(src)
}

// A preview can stop after the first chunk. Copy and export still verify the entire attachment.
export async function diskImageBase64Prefix(marker: string, mime: string) {
  const ipc = window.electron.ipcRenderer
  const chunk = await ipc.invoke('mt::media::read-image', { op: 'begin', src: marker })
  if (!chunk) throw new Error('Missing image attachment')
  try {
    const bytes = new Uint8Array(chunk.bytes).subarray(0, 3072)
    return 'data:' + mime + ';base64,' + bytes.subarray(0, bytes.length - bytes.length % 3).toBase64()
  } finally {
    await ipc.invoke('mt::media::read-image', { op: 'cancel', id: chunk.id })
  }
}

// Clipboard and media viewer requests can carry a display URL instead of the original marker.
async function attachmentFromUrl(src: string) {
  if (src.startsWith('am-image:')) return compactPreviewSource(src)
  if (!src.startsWith('file:') || !src.includes('/' + diskImageDirectory + '/')) return
  const url = new URL(src)
  url.search = url.hash = ''
  const name = url.pathname.slice(url.pathname.lastIndexOf('/') + 1)
  const mime = mimeFromImagePath(name)
  const root = window.electron.paths.userData
  if (!root || !mime || !/^[a-f\d]{64}\.\w+$/.test(name)) return
  const path = window.path.join(root, diskImageDirectory, name)
  if (new URL(localPathToFileUrl(encodeDirnameForUrl(path))).href !== url.href) return
  const { size } = await window.fileUtils.stat(path)
  return 'data:' + mime + ';am-size=' + size + ';base64,~ami-' + name.slice(0, 64) + '~'
}

export async function diskImageFile(src: string) {
  const marker = await attachmentFromUrl(src) ?? src
  const info = diskImageInfo(marker)
  if (!info) return
  const ipc = window.electron.ipcRenderer
  const parts: Blob[] = []
  let chunk = await ipc.invoke('mt::media::read-image', { op: 'begin', src: marker })
  try {
    while (chunk) {
      parts.push(new Blob([new Uint8Array(chunk.bytes)]))
      chunk = await ipc.invoke('mt::media::read-image', { op: 'next', id: chunk.id })
    }
  } finally {
    if (chunk) await ipc.invoke('mt::media::read-image', { op: 'cancel', id: chunk.id }).catch(() => {})
  }
  const file = new File(parts, info.filename, { type: info.mime })
  if (!info.compact && file.size !== info.size) throw new Error('Incomplete image attachment')
  return file
}
