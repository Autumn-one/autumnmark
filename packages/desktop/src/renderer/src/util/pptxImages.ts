/// <reference lib="esnext.typedarrays" />
import type { PptxRenderedDiagram } from '@shared/types/pptxExport'
import { compactPreviewSource, diskImageInfo } from '@shared/diskImage'
import { pptxImagePath, pptxLocalImageMime, pptxNativeMime } from '@shared/pptxImages'
import { diskImageFile } from './diskImage'
import { rasterizeImage } from './clipboard'
import { encodeDirnameForUrl, localPathToFileUrl } from './fileUrl'

export async function svgToPngDataUrl(
  markup: string,
  width: number,
  height: number,
  background?: string
): Promise<PptxRenderedDiagram> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('SVG failed to load'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  })

  const scale = Math.min(background ? 2 : 3, 8192 / Math.max(width, height), Math.sqrt(1.6e7 / (width * height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not obtain 2D canvas context')
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height
  }
}

const native = /^image\/(?:png|apng|jpg|jpeg|gif)$/i

async function readImageSource(src: string, documentPath?: string | null) {
  const marker = compactPreviewSource(src) ?? src
  const info = diskImageInfo(marker)
  if (info) {
    if (native.test(info.mime)) return
    const file = await diskImageFile(marker)
    if (!file) return
    return { data: new Uint8Array(await file.arrayBuffer()), mime: file.type }
  }
  const data = /^data:(image\/[\w.+-]+)[;,]/i.exec(src)
  if (data) {
    if (native.test(data[1]) && /^data:[^,]+;base64,/i.test(src)) return
    return { url: src }
  }
  let url = src
  if (!/^(https?:\/\/|am3:)/i.test(src)) {
    const mime = pptxLocalImageMime(src)
    if (!mime || native.test(mime)) return
    if (!/^file:\/\//i.test(src)) {
      const path = pptxImagePath(src)
      if (!documentPath && !window.path.isAbsolute(path)) return
      const absolute = documentPath ? window.path.resolve(window.path.dirname(documentPath), path) : path
      url = localPathToFileUrl(encodeDirnameForUrl(absolute))
    }
  }
  const result = await window.electron.clipboard.readImageSource(url)
  if (!result.ok) return
  return { data: new Uint8Array(result.data), mime: result.mime }
}

// Without intrinsic dimensions Chromium falls back to a 300×150 viewport. Supply a viewport
// in the original aspect ratio and enough pixels for the full slide width.
async function viewBoxPicture(url: string) {
  const comma = url.indexOf(',')
  const payload = url.slice(comma + 1)
  const markup = /;base64$/i.test(url.slice(0, comma))
    ? new TextDecoder().decode(Uint8Array.fromBase64(payload))
    : decodeURIComponent(payload)
  const root = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement
  const viewBox = root.getAttribute('viewBox')
  if (root.localName !== 'svg' || !viewBox || root.hasAttribute('width') || root.hasAttribute('height')) return
  const [, , w, h] = viewBox.trim().split(/[\s,]+/).map(Number)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return
  const scale = 512 / Math.max(w, h)
  const width = w * scale
  const height = h * scale
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  const image = await svgToPngDataUrl(new XMLSerializer().serializeToString(root), width, height)
  return image.dataUrl
}

async function preparePicture(src: string, documentPath?: string | null) {
  const source = await readImageSource(src, documentPath)
  if (!source) return
  let url = source.url
  if (!url && source.data) {
    const mime = pptxNativeMime(source.data)
    if (mime) {
      url = 'data:' + mime + ';base64,' + source.data.toBase64()
      const image = new Image()
      image.src = url
      await image.decode()
      return url
    }
    const head = new TextDecoder().decode(source.data.subarray(0, 1024))
    const type = /<svg(?:\s|>)/i.test(head) ? 'image/svg+xml' : source.mime.split(';')[0]
    url = 'data:' + type + ';base64,' + source.data.toBase64()
  }
  if (!url) return
  if (/^data:image\/svg\+xml[;,]/i.test(url)) {
    const sized = await viewBoxPicture(url)
    if (sized) return sized
  }
  const png = await rasterizeImage(url, 'image/png')
  return 'data:image/png;base64,' + png.toBase64()
}

export async function preparePptxImages(sources: string[], documentPath?: string | null) {
  const results: Record<number, string> = {}
  const queue = sources.entries()
  async function worker() {
    for (const [index, src] of queue) {
      try {
        const url = await preparePicture(src, documentPath)
        if (url) results[index] = url
      } catch {
        // The slide writer keeps a short caption for unreadable or unsupported images.
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, sources.length) }, worker))
  return results
}
