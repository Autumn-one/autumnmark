import { execFile, type ExecFileException } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, rmSync } from 'node:fs'
import { lstat, mkdir, mkdtemp, readdir, realpath, rmdir, unlink, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Transform } from 'node:stream'
import { promisify } from 'node:util'
import { app, net, shell } from 'electron'
import log from 'electron-log'
import { GITHUB_REPO_URL } from '@shared/brand'
import type { UpdateProgress } from '@shared/types/ipc'
import { t } from './i18n'
import updateScript from './windowsPortableUpdate.ps1?raw'

export interface PortableRelease {
  version: string
  archive: string
  checksum: string
}

export interface PortableDownload {
  directory: string
  archivePath: string
  checksum: string
}

export class PortableArchiveInvalidError extends Error {}

const execFileAsync = promisify(execFile)
const MAC_DMG_TEMP_ROOT = 'autumnmark-mac-updates'
const MAC_DMG_DIR_PREFIX = 'dmg-'
const MAC_DMG_DIR_PATTERN = /^dmg-[A-Za-z0-9_-]+$/
const MAC_DMG_ARCHIVE_PATTERN = /^autumnmark-mac-arm64-(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}\.dmg$/
// Keep handed-off disk images across a quick restart while clearing abandoned copies later.
const MAC_DMG_EXPIRY_MS = 24 * 60 * 60 * 1000

const ensureMacDmgRoot = async(): Promise<string> => {
  const root = path.join(app.getPath('temp'), MAC_DMG_TEMP_ROOT)
  try {
    const stat = await lstat(root)
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error('Unexpected macOS update temp directory')
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    await mkdir(root, { recursive: true, mode: 0o700 })
  }
  return root
}

export async function cleanupExpiredMacUpdates(
  now = Date.now(),
  maxAgeMs = MAC_DMG_EXPIRY_MS
): Promise<void> {
  const root = path.join(app.getPath('temp'), MAC_DMG_TEMP_ROOT)
  let rootStat
  try {
    rootStat = await lstat(root)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
    log.warn('[updates] failed to inspect macOS update temp root')
    return
  }
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) return

  let entries: string[]
  try {
    entries = await readdir(root)
  } catch {
    log.warn('[updates] failed to list macOS update temp root')
    return
  }

  for (const entry of entries) {
    if (!MAC_DMG_DIR_PATTERN.test(entry)) continue
    const entryPath = path.join(root, entry)
    try {
      const entryStat = await lstat(entryPath)
      if (entryStat.isSymbolicLink() || !entryStat.isDirectory()) continue

      const children = await readdir(entryPath)
      const filesToRemove: string[] = []
      let newestMtimeMs = entryStat.mtimeMs
      let safeToRemove = true

      for (const child of children) {
        if (!MAC_DMG_ARCHIVE_PATTERN.test(child)) {
          safeToRemove = false
          break
        }
        const childPath = path.join(entryPath, child)
        const childStat = await lstat(childPath)
        if (childStat.isSymbolicLink() || !childStat.isFile()) {
          safeToRemove = false
          break
        }
        if (childStat.mtimeMs > newestMtimeMs) newestMtimeMs = childStat.mtimeMs
        filesToRemove.push(childPath)
      }

      if (!safeToRemove || now - newestMtimeMs < maxAgeMs) continue
      for (const filePath of filesToRemove) await unlink(filePath)
      await rmdir(entryPath)
    } catch {
      log.warn('[updates] skipped cleanup for macOS update temp entry')
    }
  }
}

export async function checkPortableUpdate(
  isNewer: (version: string) => boolean,
  signal?: AbortSignal,
  format: 'zip' | 'dmg' = 'zip'
): Promise<PortableRelease | null> {
  const timeout = AbortSignal.timeout(30_000)
  const response = await net.fetch(`${GITHUB_REPO_URL}/releases/latest/download/SHA256SUMS.txt`, {
    cache: 'no-store',
    credentials: 'omit',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout
  })
  if (!response.ok) throw new Error(`Release checksums returned HTTP ${response.status}`)

  const sums = await response.text()
  const pattern = format === 'dmg'
    ? /^([a-f0-9]{64}) {2}(autumnmark-mac-arm64-((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2})\.dmg)\r?$/m
    : /^([a-f0-9]{64}) {2}(autumnmark-win-x64-((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2})\.zip)\r?$/m
  const match = pattern.exec(sums)
  if (!match) throw new Error('Missing release checksum for ' + format)
  const [, checksum, archive, version] = match
  return isNewer(version) ? { version, archive, checksum } : null
}

export async function downloadPortableUpdate(
  release: PortableRelease,
  report: (progress: UpdateProgress) => void,
  cancellation?: AbortSignal
): Promise<PortableDownload> {
  const isMacDmg = release.archive.endsWith('.dmg')
  const directory = isMacDmg
    ? await mkdtemp(path.join(await ensureMacDmgRoot(), MAC_DMG_DIR_PREFIX))
    : await mkdtemp(path.join(app.getPath('temp'), 'autumnmark-download-'))
  const archivePath = path.join(directory, release.archive)
  try {
    const url = `${GITHUB_REPO_URL}/releases/download/v${release.version}/${release.archive}`
    const timeout = AbortSignal.timeout(60 * 60_000)
    const signal = cancellation ? AbortSignal.any([cancellation, timeout]) : timeout
    const response = await net.fetch(url, { credentials: 'omit', signal })
    if (!response.ok || !response.body) throw new Error(`Update download returned HTTP ${response.status}`)

    const total = Number(response.headers.get('content-length')) || 0
    const hash = createHash('sha256')
    let transferred = 0
    let lastReport = performance.now()
    let lastTransferred = 0
    const track = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        hash.update(chunk)
        transferred += chunk.length
        const now = performance.now()
        const elapsed = now - lastReport
        if (elapsed >= 250 || transferred === total) {
          const bytesPerSecond = elapsed > 0 ? (transferred - lastTransferred) * 1000 / elapsed : 0
          report({ transferred, total, bytesPerSecond })
          lastTransferred = transferred
          lastReport = now
        }
        callback(null, chunk)
      }
    })
    await pipeline(response.body, track, createWriteStream(archivePath, { flags: 'wx' }), { signal })
    if (hash.digest('hex') !== release.checksum) throw new Error('Update checksum mismatch')
    return { directory, archivePath, checksum: release.checksum }
  } catch (error) {
    discardPortableFiles(directory)
    throw error
  }
}

export async function verifyMacUpdate(
  download: PortableDownload,
  release: PortableRelease
): Promise<void> {
  // A cached DMG can sit on disk for hours between the background download and confirmation.
  try {
    if (path.basename(download.archivePath) !== release.archive || !release.archive.endsWith('.dmg'))
      throw new Error('Unexpected disk image')
    const digest = createHash('sha256')
    for await (const chunk of createReadStream(download.archivePath)) digest.update(chunk)
    if (digest.digest('hex') !== release.checksum) throw new Error('Disk image checksum mismatch')
  } catch (error) {
    throw new PortableArchiveInvalidError('Disk image missing or changed', { cause: error })
  }
}

export async function openMacUpdate(download: PortableDownload, release: PortableRelease): Promise<void> {
  await verifyMacUpdate(download, release)
  // Refresh the download directory mtime before handing off so startup expiry counts from the latest open.
  try {
    const touched = new Date()
    await utimes(download.directory, touched, touched)
  } catch {
    log.warn('[updates] failed to refresh macOS DMG handoff timestamp')
  }
  const failure = await shell.openPath(download.archivePath)
  if (failure) throw new Error(failure)
}

export function discardPortableFiles(directory: string): void {
  try {
    rmSync(directory, { recursive: true, force: true })
  } catch (error) {
    log.warn('Portable update cleanup failed:', error)
  }
}

export async function preparePortableInstall(download: PortableDownload, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const root = await realpath(path.dirname(process.execPath))
  const directory = await mkdtemp(path.join(root, '.autumnmark-update-'))
  const script = path.join(directory, 'update.ps1')
  const options = { cwd: root, windowsHide: true }
  const powershell = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script]
  try {
    await writeFile(script, updateScript, { flag: 'wx' })
    const userData = await realpath(app.getPath('userData'))
    await writeFile(path.join(directory, 'update.json'), JSON.stringify({
      archive: download.archivePath,
      checksum: download.checksum,
      executable: path.basename(process.execPath),
      parentPid: process.pid,
      userData,
      restartArgs: `--user-data-dir "${userData.replace(/\\+$/, '$&$&')}"`,
      failureMessage: t('updates.installFailed'),
      title: t('updates.title')
    }), { flag: 'wx' })
    signal?.throwIfAborted()
    const preparation = execFileAsync(powershell, args, options)
    // Wait for the helper to release its files before removing the staging directory.
    const abort = (): void => { preparation.child.kill() }
    signal?.addEventListener('abort', abort, { once: true })
    try {
      await preparation
    } catch (error) {
      signal?.throwIfAborted()
      if ((error as ExecFileException).code === 42) {
        throw new PortableArchiveInvalidError('Portable ZIP missing or changed', { cause: error })
      }
      throw error
    } finally {
      signal?.removeEventListener('abort', abort)
    }
    signal?.throwIfAborted()
    return {
      cancel: () => discardPortableFiles(directory),
      apply: () => {
        // Windows PowerShell can exit without running the script when spawned detached.
        app.relaunch({
          execPath: powershell,
          args: ['-WindowStyle', 'Hidden', ...args, '-Apply']
        })
      }
    }
  } catch (error) {
    discardPortableFiles(directory)
    throw error
  }
}
