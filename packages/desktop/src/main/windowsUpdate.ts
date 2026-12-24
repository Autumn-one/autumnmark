import { createHash, randomBytes } from 'node:crypto'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { app, dialog, shell } from 'electron'
import log from 'electron-log'
import { GITHUB_REPO_URL } from '@shared/brand'
import { t } from './i18n'
import type { PortableDownload, PortableRelease } from './portableUpdates'
import { checkAppArchive, discardPortableFiles, disk } from './updateFiles'
import { stageWindowsArchive } from './windowsArchive'

const fs = disk.promises
const helperName = 'AutumnMarkUpdater.exe'
const prefix = '.autumnmark-update-'
const noncePattern = /^[a-f0-9]{32}$/
const versionPattern = /^\d+\.\d+\.\d+$/
const cleanupOrder = [helperName, 'confirmed', 'phase.tmp', 'phase', 'plan.json']
const recoverablePhases = new Set(['applying', 'launching', 'rolling_back', 'rolled_back', 'unconfirmed'])

interface Plan {
  nonce: string
  executable: string
  version: string
  pid: number
}

async function checkDirectory(directory: string): Promise<void> {
  const info = await fs.lstat(directory)
  const target = await fs.realpath(directory)
  if (!info.isDirectory() || info.isSymbolicLink() || directory !== target) throw new Error('Unsafe update directory')
}

async function fingerprint(file: string, signal: AbortSignal): Promise<string> {
  const hash = createHash('sha256')
  for await (const bytes of disk.createReadStream(file, { signal })) hash.update(bytes)
  return hash.digest('hex')
}

async function setPhase(work: string, phase: 'preparing' | 'ready'): Promise<void> {
  const temp = path.join(work, 'phase.tmp')
  await fs.writeFile(temp, phase, { flag: 'wx' })
  await fs.rename(temp, path.join(work, 'phase'))
}

export async function preparePortableInstall(
  download: PortableDownload, release: PortableRelease, signal: AbortSignal
) {
  signal.throwIfAborted()
  const root = await fs.realpath(path.dirname(process.execPath))
  const executable = path.basename(process.execPath)
  const userData = await fs.realpath(app.getPath('userData'))
  const resources = path.join(root, 'resources')
  const asar = path.join(resources, 'app.asar')
  const helper = path.join(resources, helperName)
  if (!versionPattern.test(release.version) || !/\.exe$/i.test(executable) || root === userData) {
    throw new Error('Invalid portable installation')
  }
  await checkDirectory(resources)
  await checkAppArchive(asar)
  await checkAppArchive(helper)
  const original = await fingerprint(asar, signal)
  const nonce = randomBytes(16).toString('hex')
  const work = path.join(root, prefix + nonce)
  const staged = path.join(work, 'staged')
  const target = path.join(work, helperName)
  const plan: Plan = { nonce, executable, version: release.version, pid: process.pid }
  await fs.mkdir(work)
  try {
    await fs.writeFile(path.join(work, 'plan.json'), JSON.stringify(plan), { flag: 'wx' })
    await setPhase(work, 'preparing')
    const digest = await stageWindowsArchive(download, release, staged, executable, signal)
    const entries = await fs.readdir(staged, { withFileTypes: true })
    for (const entry of entries) {
      const destination = path.join(root, entry.name)
      const relative = path.relative(destination, userData)
      if (!relative || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) {
        throw new Error('The update would replace user data')
      }
      const info = await fs.lstat(destination).catch(error => {
        if (error.code !== 'ENOENT') throw error
      })
      if (info && (info.isSymbolicLink() || info.isDirectory() !== entry.isDirectory())) {
        throw new Error('Unexpected entry in application directory')
      }
    }
    await fs.copyFile(helper, target, disk.constants.COPYFILE_EXCL)
    await setPhase(work, 'ready')
    signal.throwIfAborted()
    return {
      cancel: () => discardPortableFiles(work),
      apply: () => {
        // Keep trusted inputs outside of the writable staging tree. Only the quit event hands off.
        app.relaunch({
          execPath: target,
          args: [nonce, release.version, executable, userData, original, digest, String(plan.pid)]
        })
      }
    }
  } catch (error) {
    discardPortableFiles(work)
    throw error
  }
}

async function readPlan(work: string): Promise<Plan> {
  await checkDirectory(work)
  const file = path.join(work, 'plan.json')
  await checkAppArchive(file)
  const plan: Plan = JSON.parse(await fs.readFile(file, 'utf8'))
  if (!noncePattern.test(plan.nonce) || path.basename(work) !== prefix + plan.nonce ||
      plan.executable.toLowerCase() !== path.basename(process.execPath).toLowerCase() || !versionPattern.test(plan.version) ||
      !Number.isSafeInteger(plan.pid) || plan.pid < 1) {
    throw new Error('Unrecognized portable update')
  }
  return plan
}

async function readPhase(work: string): Promise<string> {
  const file = path.join(work, 'phase')
  await checkAppArchive(file)
  return fs.readFile(file, 'utf8')
}

async function confirmStartup(root: string, nonce: string): Promise<void> {
  if (!noncePattern.test(nonce)) return
  const work = path.join(root, prefix + nonce)
  const plan = await readPlan(work)
  const phase = await readPhase(work)
  if (phase !== 'launching' || plan.version !== app.getVersion()) return
  await checkDirectory(path.join(work, 'backup'))
  await checkAppArchive(path.join(work, helperName))
  await fs.writeFile(path.join(work, 'confirmed'), [plan.version, nonce, process.pid].join(':'), { flag: 'wx' })
}

async function updaterActive(root: string): Promise<boolean> {
  try {
    const lock = await fs.open(path.join(root, '.autumnmark-update.lock'), 'r')
    await lock.close()
    return false
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ENOENT'
  }
}

async function unlinkAfterExit(file: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.unlink(file)
      return
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException
      if (code === 'ENOENT') return
      if (attempt >= 20 || !['EBUSY', 'EPERM', 'EACCES'].includes(code ?? '')) throw error
      await delay(150)
    }
  }
}

async function inspectUpdate(work: string): Promise<string | undefined> {
  await checkDirectory(work)
  const entries = await fs.readdir(work, { withFileTypes: true })
  // Older script-based updates have no plan. Any backup takes precedence over cleanup.
  const backup = entries.find(entry => entry.name.toLowerCase() === 'backup')
  if (backup) return work
  const plan = await readPlan(work)
  const phase = await readPhase(work)
  if (recoverablePhases.has(phase)) return work
  const pending = phase === 'preparing' || phase === 'ready'
  if (pending) {
    const info = await fs.stat(path.join(work, 'phase'))
    if (Date.now() - info.mtimeMs < 24 * 60 * 60 * 1000) return
    try {
      process.kill(plan.pid, 0)
      return
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') return
    }
  } else if (phase !== 'completed') return

  for (const entry of entries) {
    if (entry.isSymbolicLink()) return
    if (entry.name === 'staged' && pending && entry.isDirectory()) {
      await checkDirectory(path.join(work, 'staged'))
    } else if (!entry.isFile() || !cleanupOrder.includes(entry.name)) return
  }
  // The lock can be released before the image is unmapped. Keep the plan for another startup if deletion fails.
  const names = new Set(entries.map(entry => entry.name))
  if (names.has('staged')) await fs.rm(path.join(work, 'staged'), { recursive: true })
  for (const name of cleanupOrder) {
    if (names.has(name)) await unlinkAfterExit(path.join(work, name))
  }
  await fs.rmdir(work)
}

export async function finishWindowsUpdate(nonce?: string): Promise<void> {
  const root = await fs.realpath(path.dirname(process.execPath))
  if (nonce) {
    try {
      await confirmStartup(root, nonce)
    } catch {
      log.warn('[updates] unable to confirm portable startup')
    }
  }
  // The native helper owns the exclusive lock through rollback or backup cleanup.
  for (let attempt = 0; attempt < 120; attempt++) {
    const busy = await updaterActive(root)
    if (!busy) break
    if (attempt === 119) return
    await delay(250)
  }
  const folders = await fs.readdir(root, { withFileTypes: true })
  const interrupted: string[] = []
  for (const folder of folders) {
    if (!folder.isDirectory() || !/^\.autumnmark-update-(?:[A-Za-z0-9]{6}|[a-f0-9]{32})$/.test(folder.name)) continue
    const work = path.join(root, folder.name)
    try {
      const leftover = await inspectUpdate(work)
      if (leftover && !disk.existsSync(path.join(work, 'notified'))) interrupted.push(leftover)
    } catch {
      log.warn('[updates] skipped unrecognized or busy portable update folder')
    }
  }
  if (!interrupted.length) return
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    title: t('updates.title'),
    message: t('updates.interrupted'),
    detail: interrupted.join('\n'),
    buttons: [t('updates.manualDownload'), t('titleBar.close')],
    cancelId: 1, defaultId: 1
  })
  if (response === 0) await shell.openExternal(GITHUB_REPO_URL + '/releases/latest')
  for (const work of interrupted) {
    await checkDirectory(work)
    await fs.writeFile(path.join(work, 'notified'), '', { flag: 'wx' })
  }
}
