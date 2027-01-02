import { mimeFromImagePath } from './embeddedImage'

export function pptxImagePath(src: string): string {
  const path = src.split(/[?#]/, 1)[0]
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

export function pptxLocalImageMime(src: string) {
  if (/^[a-z][\w+.-]*:/i.test(src) && !/^(?:file:\/\/|[a-z]:[\\/])/i.test(src)) return ''
  return mimeFromImagePath(pptxImagePath(src))
}

export function pptxNativeMime(bytes: Uint8Array) {
  if (bytes.length < 10) return ''
  const header = String.fromCharCode(...bytes.subarray(0, 8))
  if (header === '\x89PNG\r\n\x1a\n') return 'image/png'
  if (header.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (/^GIF8[79]a/.test(header)) return 'image/gif'
  return ''
}
