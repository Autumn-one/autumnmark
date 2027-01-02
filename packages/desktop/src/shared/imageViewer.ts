const IMAGE_VIEWER_MIMES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  apng: 'image/apng',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  svg: 'image/svg+xml'
} as const

export type ImageViewerExtension = keyof typeof IMAGE_VIEWER_MIMES

export const IMAGE_VIEWER_EXTENSIONS: readonly ImageViewerExtension[] = Object.freeze(
  Object.keys(IMAGE_VIEWER_MIMES) as ImageViewerExtension[]
)

const TRANSPARENT_IMAGE_EXTENSIONS = new Set<string>([
  'png',
  'apng',
  'gif',
  'webp',
  'avif',
  'ico',
  'svg'
])

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base'
})

function extractExtension(pathname?: string | null): string {
  if (!pathname) return ''
  return /\.([a-z0-9]+)$/i.exec(pathname)?.[1]?.toLowerCase() ?? ''
}

export function imageViewerMime(pathname?: string | null): string {
  const ext = extractExtension(pathname)
  return ext && Object.hasOwn(IMAGE_VIEWER_MIMES, ext)
    ? IMAGE_VIEWER_MIMES[ext as ImageViewerExtension]
    : ''
}

export const isImageViewerPath = (pathname?: string | null): boolean =>
  imageViewerMime(pathname) !== ''

export function imageFormatLabel(pathname?: string | null): string {
  const ext = extractExtension(pathname)
  return ext && Object.hasOwn(IMAGE_VIEWER_MIMES, ext) ? ext.toUpperCase() : ''
}

export function isTransparentImagePath(pathname?: string | null): boolean {
  return TRANSPARENT_IMAGE_EXTENSIONS.has(extractExtension(pathname))
}

export function compareImageNames(a: string, b: string): number {
  const primary = naturalCollator.compare(a, b)
  if (primary !== 0) return primary
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export function formatImageFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${Math.round(bytes)} B`
}

export type ImageOpenResult =
  | { url: string; sizeBytes: number; mime: string; format: string }
  | { error: 'missing' | 'invalid' }

export interface ImageSiblingsResult {
  files: string[]
  index: number
}

export interface ImageNavigateResult {
  status: 'relocated' | 'switched' | 'unchanged' | 'missing' | 'invalid'
  id?: string
  pathname?: string
}

export type ImageBytesResult =
  | { ok: true; mime: string; data: Uint8Array }
  | { ok: false; error: string }

export interface ImageMetadata {
  format: string
  width: number | null
  height: number | null
  sizeBytes: number | null
}
