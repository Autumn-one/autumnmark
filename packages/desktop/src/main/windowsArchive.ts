import { createHash } from 'node:crypto'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { crc32 } from 'node:zlib'
import { fromBufferPromise, type Entry } from 'yauzl'
import { disk, PortableArchiveInvalidError } from './updateFiles'
import type { PortableDownload, PortableRelease } from './portableUpdates'

const fs = disk.promises
const metadata = new Set([
  'LICENSE', 'LICENSE.electron.txt', 'LICENSES.chromium.html', 'version', 'vk_swiftshader_icd.json'
])
const runtimeFile = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:dll|pak|bin|dat)$/i
const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i

function entryName(entry: Entry, executable: string): string {
  const directory = entry.fileName.endsWith('/')
  const name = directory ? entry.fileName.slice(0, -1) : entry.fileName
  const parts = name.split('/')
  const kind = entry.externalFileAttributes >>> 28
  if (parts.some(part => !part || /[. ]$|[<>:"\\|?*]/.test(part) || reserved.test(part) ||
      [...part].some(char => char.charCodeAt(0) < 32)) ||
    (entry.externalFileAttributes & 0x400) || (kind && kind !== (directory ? 4 : 8)) ||
    entry.isEncrypted() || (directory && entry.uncompressedSize !== 0)) {
    throw new Error('Unsafe portable ZIP entry')
  }
  if (!directory && (name === 'autumnmark-editor.exe' || name === 'autumnmark.exe')) return executable
  if (parts[0] === 'resources' || parts[0] === 'locales') {
    if ((!directory && parts.length === 1) || name.toLowerCase() === 'resources/nsis-installed') {
      throw new Error('Invalid portable package')
    }
  } else if (directory || (!metadata.has(name) && !runtimeFile.test(name))) {
    throw new Error('Unexpected top-level portable file')
  }
  return name
}

async function verifiedZip(download: PortableDownload, release: PortableRelease, signal: AbortSignal) {
  try {
    if (release.archive !== 'autumnmark-win-x64-' + release.version + '.zip' ||
        path.basename(download.archivePath) !== release.archive || download.checksum !== release.checksum) {
      throw new Error('Portable release changed')
    }
    const stat = await fs.lstat(download.archivePath)
    if (!stat.isFile() || stat.size > 512 * 1024 * 1024) throw new Error('Invalid archive size')
    // A cached ZIP may have changed since download. Extract from the exact bytes verified here.
    const bytes = await fs.readFile(download.archivePath, { signal })
    const hash = createHash('sha256').update(bytes).digest('hex')
    if (hash !== release.checksum) throw new Error('Portable checksum mismatch')
    return await fromBufferPromise(bytes, { strictFileNames: true })
  } catch (cause) {
    signal.throwIfAborted()
    throw new PortableArchiveInvalidError('Portable ZIP missing or changed', { cause })
  }
}

export async function stageWindowsArchive(
  download: PortableDownload, release: PortableRelease, staged: string, executable: string, signal: AbortSignal
): Promise<string> {
  const zip = await verifiedZip(download, release, signal)
  const records = new Map<string, string>()
  const names = new Set<string>()
  let total = 0
  try {
    if (zip.entryCount > 50000) throw new Error('Too many portable ZIP entries')
    await fs.mkdir(staged)
    for await (const entry of zip.eachEntry()) {
      signal.throwIfAborted()
      const name = entryName(entry, executable)
      const key = name.toLowerCase()
      total += entry.uncompressedSize
      if (names.has(key) || total > 2 * 1024 ** 3) throw new Error('Invalid portable ZIP contents')
      names.add(key)
      const directory = entry.fileName.endsWith('/')
      const parts = name.split('/')
      if (!directory) parts.pop()
      let parent = ''
      for (const part of parts) {
        parent = parent ? parent + '/' + part : part
        if (records.has(parent)) continue
        await fs.mkdir(path.join(staged, parent))
        records.set(parent, '-')
      }
      if (directory) continue
      const hash = createHash('sha256')
      let crc = 0
      const verify = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          hash.update(chunk)
          crc = crc32(chunk, crc)
          callback(null, chunk)
        }
      })
      const source = await zip.openReadStreamPromise(entry)
      const destination = disk.createWriteStream(path.join(staged, name), { flags: 'wx' })
      await pipeline(source, verify, destination, { signal })
      if (crc !== entry.crc32) throw new PortableArchiveInvalidError('Portable ZIP entry is damaged')
      records.set(name, hash.digest('hex'))
    }
  } finally {
    zip.close()
  }

  for (const file of [executable, 'resources/app.asar', 'resources/AutumnMarkUpdater.exe']) {
    const hash = records.get(file)
    if (!hash || hash === '-') throw new Error('Incomplete portable application')
  }
  const digest = createHash('sha256')
  for (const name of [...records.keys()].sort()) digest.update(records.get(name) + ' ' + name + '\n')
  return digest.digest('hex')
}
