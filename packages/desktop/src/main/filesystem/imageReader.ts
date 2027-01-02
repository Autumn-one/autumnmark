import { createHash } from 'node:crypto'
import { open, readdir, readFile, realpath, stat } from 'node:fs/promises'
import type { Stats } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import {
  compareImageNames,
  imageFormatLabel,
  imageViewerMime,
  isImageViewerPath,
  type ImageSiblingsResult
} from '@shared/imageViewer'

export const MAX_IMAGE_COPY_BYTES = 50 * 1024 * 1024

function identity(info: Stats) {
  if (!info.isFile()) throw new Error('Expected a regular file')
  const { dev, ino, size, mtimeMs, ctimeMs } = info
  return {
    exists: true as const,
    sizeBytes: size,
    mtimeMs,
    fileVersion: createHash('sha256')
      .update(JSON.stringify([dev, ino, size, mtimeMs, ctimeMs]))
      .digest('hex')
  }
}

export async function imageBaseline(pathname: string) {
  return identity(await stat(pathname))
}

export async function imageFileInfo(pathname: string) {
  const mime = imageViewerMime(pathname)
  if (!mime) throw new Error('Unsupported image format')
  const file = await open(pathname, 'r')
  try {
    const version = identity(await file.stat())
    if (version.sizeBytes <= 0) throw new Error('Empty image file')
    return {
      ...version,
      mime,
      format: imageFormatLabel(pathname)
    }
  } finally {
    await file.close()
  }
}

export async function imageResponse(
  request: Request,
  pathname: string,
  version: string,
  mime: string,
  signal: AbortSignal
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405 })
  }
  const file = await open(pathname, 'r')
  let streaming = false
  try {
    const { sizeBytes, fileVersion } = identity(await file.stat())
    if (signal.aborted || sizeBytes <= 0 || fileVersion !== version) {
      return new Response(null, { status: 410 })
    }
    const headers = new Headers({
      'Content-Length': String(sizeBytes),
      'Content-Type': mime,
      'Content-Disposition': 'inline',
      'Content-Security-Policy': "default-src 'none'",
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    })
    if (request.method === 'HEAD') return new Response(null, { headers, status: 200 })
    const stream = file.createReadStream({ signal })
    streaming = true
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
      headers,
      status: 200
    })
  } finally {
    if (!streaming) await file.close()
  }
}

export async function readImageFileBytes(pathname: string): Promise<{ mime: string; data: Uint8Array }> {
  const info = await imageFileInfo(pathname)
  if (info.sizeBytes > MAX_IMAGE_COPY_BYTES) {
    throw new Error('Image too large')
  }
  const data = await readFile(pathname)
  if (data.byteLength <= 0) throw new Error('Empty image file')
  if (data.byteLength > MAX_IMAGE_COPY_BYTES) throw new Error('Image too large')
  return { mime: info.mime, data }
}

async function isNavigableSiblingSymlink(realDir: string, candidate: string): Promise<boolean> {
  try {
    const realCandidate = await realpath(candidate)
    if (path.dirname(realCandidate) !== realDir || !isImageViewerPath(realCandidate)) {
      return false
    }
    const info = await stat(realCandidate)
    return info.isFile()
  } catch {
    return false
  }
}

export async function listSiblingImages(pathname: string): Promise<ImageSiblingsResult> {
  const dir = path.dirname(pathname)
  const currentName = path.basename(pathname)
  const realDir = await realpath(dir)
  const entries = await readdir(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    if (!isImageViewerPath(entry.name)) continue
    if (entry.isFile()) {
      files.push(entry.name)
    } else if (entry.isSymbolicLink()) {
      const target = path.join(dir, entry.name)
      const navigable = await isNavigableSiblingSymlink(realDir, target)
      if (navigable) files.push(entry.name)
    }
  }
  files.sort(compareImageNames)
  let index = files.indexOf(currentName)
  if (index === -1) {
    const lower = currentName.toLowerCase()
    index = files.findIndex(name => name.toLowerCase() === lower)
  }
  return { files, index }
}

export async function resolveSiblingImagePath(
  currentPath: string,
  targetName: string
): Promise<string | null> {
  if (
    typeof targetName !== 'string' ||
    !targetName ||
    targetName === '.' ||
    targetName === '..' ||
    /[/\\]/.test(targetName) ||
    path.basename(targetName) !== targetName ||
    !isImageViewerPath(targetName)
  ) {
    return null
  }
  const dir = path.dirname(currentPath)
  const candidate = path.join(dir, targetName)
  if (path.dirname(candidate) !== dir) return null
  const [realDir, realCandidate] = await Promise.all([realpath(dir), realpath(candidate)])
  if (path.dirname(realCandidate) !== realDir || !isImageViewerPath(realCandidate)) {
    return null
  }
  const info = await stat(realCandidate)
  if (!info.isFile()) return null
  return candidate
}
