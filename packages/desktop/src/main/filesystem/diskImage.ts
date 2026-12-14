import { app } from 'electron'
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import log from 'electron-log'
import { compactReference, diskImageDirectory, diskImageInfo, diskImageReferences } from '@shared/diskImage'
import { embeddedImageExtension, mimeFromImagePath } from '@shared/embeddedImage'
import { decodeInWorker } from './compactImage/streamWorker'
import { originalImageKey, rememberOriginal } from './compactImage/reuse'

const directory = () => join(app.getPath('userData'), diskImageDirectory)
const chunkSize = 768 * 1024
let startupCleanup = Promise.resolve()

async function list(folder: string) {
  try {
    return await readdir(folder, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return []
  }
}

async function retainReferences(pathname: string, unused: Set<string>) {
  let tail = ''
  for await (const bytes of createReadStream(pathname, { highWaterMark: chunkSize })) {
    // Only ASCII markers matter. Buffered history can use either UTF-16 byte order.
    const block = tail + bytes.toString('latin1').replaceAll('\0', '')
    for (const match of block.matchAll(diskImageReferences())) {
      const info = diskImageInfo(match[0])
      if (info) unused.delete(info.compact ? info.compact + '.am3' : info.filename)
    }
    // A complete marker is shorter than 256 characters even with the longest accepted MIME.
    tail = block.slice(-256)
  }
}

async function removeUnusedImages() {
  const folder = directory()
  const unused = new Set<string>()
  for (const entry of await list(folder)) {
    if (!entry.isFile()) continue
    const name = entry.name
    if (/^[a-f\d-]{36}\.tmp$/.test(name) || (/^[a-f\d]{64}\.\w+$/.test(name) && (name.endsWith('.am3') || mimeFromImagePath(name)))) {
      unused.add(name)
    }
  }
  if (!unused.size) return
  for (const [root, extension] of [['recovery', '.json'], ['buffered-edit-history', '.md']]) {
    const parent = join(app.getPath('userData'), root)
    for (const sub of await list(parent)) {
      if (!sub.isDirectory()) continue
      const records = join(parent, sub.name)
      for (const record of await list(records)) {
        if (!record.isFile() || !record.name.endsWith(extension)) continue
        await retainReferences(join(records, record.name), unused)
        if (!unused.size) return
      }
    }
  }
  for (const name of unused) await rm(join(folder, name), { force: true })
}

export function cleanDiskImagesOnStartup() {
  // Undo stacks can still own references after a document has been saved or closed.
  if (app.hasSingleInstanceLock()) {
    startupCleanup = removeUnusedImages().catch(error => log.warn('Image attachment cleanup failed', error))
  }
  return startupCleanup
}

/** The caller owns the temporary file and must dispose it on both success and failure. */
export async function beginDiskImage(mime: string) {
  if (typeof mime !== 'string' || !/^image\//i.test(mime)) throw new Error('Unsupported image format')
  mime = mime.toLowerCase()
  const extension = embeddedImageExtension(mime)
  await startupCleanup
  const folder = directory()
  await mkdir(folder, { recursive: true })
  const temporary = join(folder, randomUUID() + '.tmp')
  const file = await open(temporary, 'wx', 0o600)
  const hash = createHash('sha256')
  let size = 0
  return {
    async append(bytes: Uint8Array) {
      await file.writeFile(bytes)
      hash.update(bytes)
      size += bytes.byteLength
    },
    async finish() {
      if (!Number.isSafeInteger(size) || !size) throw new Error('Invalid image size')
      const digest = hash.digest('hex')
      await file.sync()
      await file.close()
      // Atomic replacement also repairs an earlier damaged cache entry for these bytes.
      await rename(temporary, join(folder, digest + '.' + extension))
      return 'data:' + mime + ';am-size=' + size + ';base64,~ami-' + digest + '~'
    },
    async dispose() {
      await file.close()
      await rm(temporary, { force: true })
    }
  }
}

export async function storeDiskImage(input: AsyncIterable<Uint8Array>, mime: string): Promise<string> {
  const image = await beginDiskImage(mime)
  try {
    for await (const bytes of input) await image.append(bytes)
    return await image.finish()
  } finally {
    await image.dispose()
  }
}

const stagedVersions = new Map<string, string>()

async function version(pathname: string) {
  const file = await stat(pathname, { bigint: true }).catch(() => undefined)
  if (file?.isFile()) return [file.dev, file.ino, file.size, file.mtimeNs, file.ctimeNs].join('/')
}

// Recovery and undo can outlive the original pathname, including after Save As.
// Keep the encoded source independent of files that the user can move or replace.
export async function stageCompactImage(input: AsyncIterable<string>, mime: string, digest: string) {
  if (!/^[a-f\d]{64}$/.test(digest)) throw new Error('Invalid compact image digest')
  await startupCleanup
  const folder = directory()
  const destination = join(folder, digest + '.am3')
  const last = stagedVersions.get(destination)
  const current = last ? await version(destination) : undefined
  const hash = createHash('sha256')
  if (last && current === last) {
    for await (const part of input) hash.update(part, 'utf16le')
    if (hash.digest('hex') !== digest) throw new Error('Compact image changed while opening')
    return compactReference(mime, digest)
  }
  await mkdir(folder, { recursive: true })
  const temporary = join(folder, randomUUID() + '.tmp')
  const file = await open(temporary, 'wx', 0o600)
  try {
    for await (const part of input) {
      const bytes = Buffer.from(part, 'utf16le')
      hash.update(bytes)
      await file.writeFile(bytes)
    }
    if (hash.digest('hex') !== digest) throw new Error('Compact image changed while opening')
    await file.close()
    await rename(temporary, destination)
    const staged = await version(destination)
    if (stagedVersions.size >= 4096) {
      const oldest = stagedVersions.keys().next().value
      if (oldest) stagedVersions.delete(oldest)
    }
    if (staged) stagedVersions.set(destination, staged)
    if (!originalImageKey(digest)) rememberOriginal(digest, 'am3/' + digest)
    return compactReference(mime, digest)
  } catch (error) {
    await file.close()
    await rm(temporary, { force: true })
    throw error
  }
}

export async function* readCompactSource(src: string) {
  const digest = diskImageInfo(src)?.compact
  if (!digest) throw new Error('Invalid compact image reference')
  await startupCleanup
  const hash = createHash('sha256')
  const stream = createReadStream(join(directory(), digest + '.am3'), { highWaterMark: chunkSize, encoding: 'utf16le' })
  for await (const text of stream) {
    hash.update(text, 'utf16le')
    yield text as string
  }
  if (hash.digest('hex') !== digest) throw new Error('Compact image checksum mismatch')
}

const pending = new Map<string, Promise<string>>()
const decoded = new Map<string, string>()
// One decoder worker handles all tabs. Bound the number of records waiting
// for it when a document displays a grid of images.
let decodeQueue = Promise.resolve()

async function decodeAttachment(src: string, digest: string, mime: string) {
  const cached = decoded.get(src)
  const image = cached && diskImageInfo(cached)
  if (image) {
    const current = await stat(join(directory(), image.filename)).catch(() => undefined)
    if (current?.size === image.size) return cached
    decoded.delete(src)
  }
  async function* bytes() {
    for await (const part of decodeInWorker(readCompactSource(src))) {
      if (part.mime !== mime) throw new Error('Compact image type mismatch')
      yield part.bytes
    }
  }
  const marker = await storeDiskImage(bytes(), mime)
  const key = diskImageReferences().exec(marker)?.[3]
  if (key) rememberOriginal(digest, mime + '/' + key)
  if (decoded.size >= 4096) {
    const oldest = decoded.keys().next().value
    if (oldest) decoded.delete(oldest)
  }
  decoded.set(src, marker)
  return marker
}

export async function resolveDiskImage(src: string): Promise<string> {
  const info = diskImageInfo(src)
  if (!info) throw new Error('Invalid image reference')
  if (!info.compact) return src
  const active = pending.get(src)
  if (active) return active
  const digest = info.compact
  const request = decodeQueue.then(() => decodeAttachment(src, digest, info.mime))
  decodeQueue = request.then(() => {}, () => {})
  pending.set(src, request)
  try {
    return await request
  } finally {
    pending.delete(src)
  }
}

export async function imagePreviewPath(src: string) {
  const marker = await resolveDiskImage(src)
  const info = diskImageInfo(marker)
  if (!info) throw new Error('Invalid image reference')
  return join(directory(), info.filename)
}

export async function importDiskImage(pathname: string): Promise<string> {
  const mime = mimeFromImagePath(pathname)
  if (!mime || !isAbsolute(pathname)) throw new Error('Unsupported image file')
  async function* source() {
    const file = await open(pathname, 'r')
    try {
      const before = await file.stat()
      if (!before.isFile()) throw new Error('Expected a local image file')
      yield* file.createReadStream({ highWaterMark: chunkSize, autoClose: false })
      const after = await file.stat()
      if (before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw new Error('Image changed during import')
    } finally {
      await file.close()
    }
  }
  return storeDiskImage(source(), mime)
}

/** Consumers must exhaust the stream before committing output. A short read cannot verify the digest. */
export async function* readDiskImage(src: string): AsyncGenerator<Buffer> {
  const marker = await resolveDiskImage(src)
  const info = diskImageInfo(marker)
  if (!info) throw new Error('Invalid image reference')
  await startupCleanup
  const file = join(directory(), info.filename)
  const hash = createHash('sha256')
  let size = 0
  for await (const chunk of createReadStream(file, { highWaterMark: chunkSize })) {
    size += chunk.length
    if (size > info.size) throw new Error('Embedded image size mismatch')
    hash.update(chunk)
    yield chunk as Buffer
  }
  if (size !== info.size) throw new Error('Embedded image size mismatch')
  if (hash.digest('hex') !== info.filename.slice(0, 64)) throw new Error('Embedded image checksum mismatch')
}
