import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { access, copyFile, lstat, mkdir, mkdtemp, open, realpath, rmdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { app } from 'electron'
import log from 'electron-log'
import { APP_ID, APP_NAME } from '@shared/brand'
import parseArgs from './cli/parser'
import { t } from './i18n'
import {
  discardPortableFiles, verifyMacUpdate, type PortableDownload, type PortableRelease
} from './portableUpdates'
import { checkAppArchive } from './updateFiles'
import { isMacDmgUpdatable } from './utils/isUpdatable'

const exec = promisify(execFile)
const helperName = 'AutumnMarkUpdater'
const bundleName = APP_NAME + '.app'
const cpuArm64 = 0x0100000c
const stagingPrefix = '.autumnmark-update-'

export function hasArm64Slice(header: Buffer): boolean {
  if (header.length < 8) return false
  if (header.readUInt32LE() === 0xfeedfacf) return header.readUInt32LE(4) === cpuArm64
  const magic = header.readUInt32BE()
  if (magic !== 0xcafebabe && magic !== 0xcafebabf) return false
  const stride = magic === 0xcafebabe ? 20 : 32
  const count = header.readUInt32BE(4)
  if (8 + stride * count > header.length) return false
  for (let i = 0; i < count; i++) {
    if (header.readUInt32BE(8 + stride * i) === cpuArm64) return true
  }
  return false
}

export function bundleForExecutable(executable: string): string {
  const target = path.posix.resolve(executable, '../../..')
  if (!target.endsWith('.app') || executable !== path.posix.join(target, 'Contents', 'MacOS', APP_NAME) ||
    target.startsWith('/Volumes/') || target.includes('/AppTranslocation/')) {
    throw new Error('Unsupported application location')
  }
  return target
}

const currentBundle = async(): Promise<string> => bundleForExecutable(await realpath(process.execPath))

const writableBundle = async(): Promise<string> => {
  if (!isMacDmgUpdatable()) throw new Error('Unsupported build')
  const target = await currentBundle()
  await access(path.dirname(target), constants.W_OK | constants.X_OK)
  await access(target, constants.W_OK | constants.X_OK)
  await access(path.join(target, 'Contents', 'Info.plist'))
  await checkAppArchive(path.join(target, 'Contents', 'Resources', 'app.asar'))
  await access(path.join(process.resourcesPath, helperName), constants.X_OK)
  return target
}

export async function canInstallMacUpdate(): Promise<boolean> {
  try {
    await writableBundle()
    return true
  } catch {
    return false
  }
}

async function checkBundle(bundle: string, version: string, signal: AbortSignal): Promise<void> {
  const contents = path.join(bundle, 'Contents')
  const executable = path.join(contents, 'MacOS', APP_NAME)
  const plist = path.join(contents, 'Info.plist')
  await checkAppArchive(path.join(contents, 'Resources', 'app.asar'))
  for (const file of [executable, plist]) {
    const resolved = await realpath(file)
    if (resolved !== file) throw new Error('Unexpected bundle link')
  }
  const options = { timeout: 30_000, signal }
  const { stdout } = await exec('/usr/bin/plutil', ['-convert', 'json', '-o', '-', plist], options)
  const info = JSON.parse(stdout)
  if (info.CFBundleIdentifier !== APP_ID || info.CFBundleShortVersionString !== version ||
    info.CFBundleExecutable !== APP_NAME) throw new Error('Unexpected macOS application')
  await access(executable, constants.X_OK)
  const binary = await open(executable, 'r')
  try {
    const { buffer, bytesRead } = await binary.read(Buffer.alloc(4096))
    if (!hasArm64Slice(buffer.subarray(0, bytesRead))) throw new Error('Missing ARM64 executable')
  } finally {
    await binary.close()
  }
  await exec('/usr/bin/codesign', ['--verify', executable], options)
}

const diskImage = async(args: string[], signal?: AbortSignal): Promise<void> => {
  const operation = exec('/usr/bin/hdiutil', args, { timeout: 60_000, signal })
  operation.child.stdin?.end()
  await operation
}

async function isMounted(mount: string): Promise<boolean> {
  try {
    const [point, parent] = await Promise.all([lstat(mount), lstat(path.dirname(mount))])
    return point.dev !== parent.dev
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

async function detach(mount: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!await isMounted(mount)) break
    try {
      await diskImage(attempt === 2 ? ['detach', '-force', mount] : ['detach', mount])
    } catch (error) {
      if (attempt === 2 && await isMounted(mount)) throw error
      await delay(300)
    }
  }
  if (await isMounted(mount)) throw new Error('Disk image still mounted')
  try {
    await rmdir(mount)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

async function stageBundle(archive: string, staged: string, signal: AbortSignal): Promise<void> {
  const mount = await mkdtemp(path.join(app.getPath('temp'), 'autumnmark-mount-'))
  try {
    await diskImage(['attach', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', mount, archive], signal)
    const source = path.join(mount, bundleName)
    const stat = await lstat(source)
    if (!stat.isDirectory()) throw new Error('Missing application in disk image')
    await exec('/usr/bin/ditto', [source, staged], { timeout: 120_000, signal })
  } catch (error) {
    // An interrupted attach can leave a live mount. Keep the original failure for the caller.
    await detach(mount).catch(() => log.warn('[updates] disk image cleanup failed'))
    throw error
  }
  await detach(mount)
}

async function bundleIdentity(bundle: string): Promise<string> {
  const stat = await lstat(bundle, { bigint: true })
  if (!stat.isDirectory()) throw new Error('Invalid application directory')
  return stat.dev + ':' + stat.ino
}

export async function prepareMacInstall(download: PortableDownload, release: PortableRelease, signal: AbortSignal) {
  signal.throwIfAborted()
  await verifyMacUpdate(download, release)
  signal.throwIfAborted()
  const target = await writableBundle()
  const original = await bundleIdentity(target)
  const nonce = randomBytes(16).toString('hex')
  const directory = path.join(path.dirname(target), stagingPrefix + nonce)
  const staged = path.join(directory, bundleName)
  const helper = path.join(directory, helperName)
  await mkdir(directory, { mode: 0o700 })
  try {
    await stageBundle(download.archivePath, staged, signal)
    await checkBundle(staged, release.version, signal)
    await copyFile(path.join(process.resourcesPath, helperName), helper, constants.COPYFILE_EXCL)
    await access(helper, constants.X_OK)
    await exec('/usr/bin/codesign', ['--verify', helper], { timeout: 30_000, signal })
    const userData = parseArgs()['--user-data-dir']
    const args = [
      target, String(process.pid), release.version, nonce, original, await bundleIdentity(staged),
      userData ? path.resolve(userData) : '', t('updates.installFailed')
    ]
    signal.throwIfAborted()
    return {
      cancel: () => discardPortableFiles(directory),
      apply: () => {
        const child = spawn(helper, args, { cwd: directory, detached: true, stdio: 'ignore' })
        child.on('error', () => log.warn('[updates] macOS installer could not start'))
        child.unref()
      }
    }
  } catch (error) {
    discardPortableFiles(directory)
    throw error
  }
}

export async function confirmMacUpdate(nonce: string): Promise<void> {
  if (!/^[a-f0-9]{32}$/.test(nonce)) return
  const target = await currentBundle()
  const directory = path.join(path.dirname(target), stagingPrefix + nonce)
  const stat = await lstat(directory)
  if (!stat.isDirectory() || stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0) return
  await writeFile(path.join(directory, 'confirmed'), app.getVersion() + ':' + nonce, { flag: 'wx' })
}
