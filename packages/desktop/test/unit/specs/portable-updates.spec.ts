// @vitest-environment node
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { getEventListeners } from 'node:events'
import { chmod, copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  checkPortableUpdate, cleanupExpiredMacUpdates, downloadPortableUpdate, openMacUpdate, PortableArchiveInvalidError, preparePortableInstall
} from '../../../src/main/portableUpdates'

const net = vi.hoisted(() => ({ fetch: vi.fn() }))
const app = vi.hoisted(() => ({
  getPath: vi.fn<(name: string) => string>(),
  relaunch: vi.fn<(options: { execPath: string; args: string[] }) => void>()
}))
const shell = vi.hoisted(() => ({ openPath: vi.fn() }))
vi.mock('electron', () => ({ net, app, shell }))
vi.mock('../../../src/main/i18n', () => ({ t: (key: string) => key }))

const exec = promisify(execFile)
const expectedArchive = 'autumnmark-win-x64-0.25.0.zip'
const content = Buffer.from('portable archive')
const checksum = createHash('sha256').update(content).digest('hex')
let temp: string

beforeEach(async() => {
  net.fetch.mockReset()
  shell.openPath.mockReset()
  temp = await mkdtemp(path.join(os.tmpdir(), 'autumnmark-portable-test-'))
  app.getPath.mockReturnValue(temp)
  app.relaunch.mockReset()
})

afterEach(async() => {
  vi.unstubAllGlobals()
  await rm(temp, { recursive: true, force: true })
})

describe('Apple Silicon updates', () => {
  it('checks the exact DMG again before opening it and rejects changed bytes', async() => {
    const archive = 'autumnmark-mac-arm64-0.30.25.dmg'
    const sums = [expectedArchive, archive + '.blockmap', archive.replace('arm64', 'x64'),
      archive.replace('.dmg', '.zip'), archive].map(name => checksum + '  ' + name).join('\n')
    net.fetch.mockResolvedValueOnce(new Response(sums)).mockResolvedValueOnce(new Response(content))
    const release = await checkPortableUpdate(() => true, undefined, 'dmg')
    expect(release).toEqual({ version: '0.30.25', archive, checksum })
    if (!release) throw new Error('Missing release')
    const download = await downloadPortableUpdate(release, vi.fn())
    expect(path.basename(path.dirname(download.directory))).toBe('autumnmark-mac-updates')
    expect(path.basename(download.directory)).toMatch(/^dmg-/)
    expect(shell.openPath).not.toHaveBeenCalled()
    shell.openPath.mockResolvedValueOnce('Unable to mount').mockResolvedValueOnce('')
    await expect(openMacUpdate(download, release)).rejects.toThrow('Unable to mount')
    await openMacUpdate(download, release)
    expect(shell.openPath).toHaveBeenCalledWith(download.archivePath)
    await writeFile(download.archivePath, Buffer.alloc(content.length))
    await expect(openMacUpdate(download, release)).rejects.toBeInstanceOf(PortableArchiveInvalidError)
    expect(shell.openPath).toHaveBeenCalledTimes(2)
  })

  it('rejects releases without a stable Apple Silicon disk image', async() => {
    net.fetch.mockResolvedValueOnce(new Response(checksum + '  autumnmark-mac-arm64-0.30.25-rc.1.dmg'))
    await expect(checkPortableUpdate(() => true, undefined, 'dmg')).rejects.toThrow('Missing release checksum')
  })

  it('cleans only expired app-owned DMG leftovers on startup without touching recent or unrelated files', async() => {
    const macRoot = path.join(temp, 'autumnmark-mac-updates')
    const unrelatedTemp = path.join(temp, 'autumnmark-download-unrelated')
    const expiredDmgDir = path.join(macRoot, 'dmg-expired')
    const expiredEmptyDir = path.join(macRoot, 'dmg-interrupted')
    const recentDmgDir = path.join(macRoot, 'dmg-recent')
    const unexpectedFileDir = path.join(macRoot, 'dmg-unexpected')
    const outsideTarget = path.join(temp, 'outside-target')

    await Promise.all([
      mkdir(unrelatedTemp, { recursive: true }),
      mkdir(expiredDmgDir, { recursive: true }),
      mkdir(expiredEmptyDir, { recursive: true }),
      mkdir(recentDmgDir, { recursive: true }),
      mkdir(unexpectedFileDir, { recursive: true }),
      mkdir(outsideTarget, { recursive: true })
    ])

    const expiredFile = path.join(expiredDmgDir, 'autumnmark-mac-arm64-0.30.25.dmg')
    const recentFile = path.join(recentDmgDir, 'autumnmark-mac-arm64-0.30.26.dmg')
    const unexpectedFile = path.join(unexpectedFileDir, 'notes.txt')
    const outsideFile = path.join(outsideTarget, 'autumnmark-mac-arm64-0.30.25.dmg')

    await Promise.all([
      writeFile(expiredFile, 'old dmg'),
      writeFile(recentFile, 'recent dmg'),
      writeFile(unexpectedFile, 'keep me'),
      writeFile(outsideFile, 'do not follow symlink')
    ])

    const now = Date.now()
    const expiredAt = new Date(now - 48 * 60 * 60 * 1000)
    const recentAt = new Date(now - 5 * 60 * 1000)
    await Promise.all([
      utimes(expiredFile, expiredAt, expiredAt),
      utimes(expiredDmgDir, expiredAt, expiredAt),
      utimes(expiredEmptyDir, expiredAt, expiredAt),
      utimes(recentFile, recentAt, recentAt),
      utimes(recentDmgDir, recentAt, recentAt),
      utimes(unexpectedFile, expiredAt, expiredAt),
      utimes(unexpectedFileDir, expiredAt, expiredAt)
    ])

    const linkDir = path.join(macRoot, 'dmg-linked')
    await symlink(outsideTarget, linkDir, process.platform === 'win32' ? 'junction' : 'dir')

    await cleanupExpiredMacUpdates(now)

    const remaining = (await readdir(macRoot)).sort()
    expect(remaining).toEqual(['dmg-linked', 'dmg-recent', 'dmg-unexpected'])
    expect(await readFile(recentFile, 'utf8')).toBe('recent dmg')
    expect(await readFile(unexpectedFile, 'utf8')).toBe('keep me')
    expect(await readFile(outsideFile, 'utf8')).toBe('do not follow symlink')
    expect(await readdir(temp)).toContain('autumnmark-download-unrelated')
  })

  it('refreshes the download directory mtime on openMacUpdate so an aged DMG survives immediate restart cleanup', async() => {
    const archive = 'autumnmark-mac-arm64-0.30.25.dmg'
    const release = { version: '0.30.25', archive, checksum }
    net.fetch.mockResolvedValueOnce(new Response(content))
    const download = await downloadPortableUpdate(release, vi.fn())

    const agedAt = new Date(Date.now() - 48 * 60 * 60 * 1000)
    await Promise.all([
      utimes(download.archivePath, agedAt, agedAt),
      utimes(download.directory, agedAt, agedAt)
    ])

    let resolveOpen!: (value: string) => void
    shell.openPath.mockImplementationOnce(() => new Promise<string>(resolve => {
      resolveOpen = resolve
    }))

    const opening = openMacUpdate(download, release)
    await vi.waitFor(() => expect(shell.openPath).toHaveBeenCalledExactlyOnceWith(download.archivePath))

    const handoffNow = Date.now()
    await cleanupExpiredMacUpdates(handoffNow)
    expect(await readFile(download.archivePath)).toEqual(content)

    resolveOpen('')
    await opening

    // After 24h from the latest handoff, startup cleanup removes the abandoned DMG directory.
    await cleanupExpiredMacUpdates(handoffNow + 25 * 60 * 60 * 1000)
    const macRoot = path.dirname(download.directory)
    expect(await readdir(macRoot)).toEqual([])
  })
})

describe('Windows portable releases', () => {
  it('finds only the ZIP for the Windows portable edition and checks its version', async() => {
    const sums = `${checksum}  ${expectedArchive.replace('.zip', '-setup.exe')}\r\n${checksum}  ${expectedArchive}\r\n`
    const isNewer = vi.fn(() => true)
    net.fetch.mockResolvedValueOnce(new Response(sums)).mockResolvedValueOnce(new Response(sums))
    expect(await checkPortableUpdate(isNewer)).toEqual({ version: '0.25.0', archive: expectedArchive, checksum })
    expect(isNewer).toHaveBeenCalledWith('0.25.0')
    expect(await checkPortableUpdate(() => false)).toBeNull()
  })

  it('requires a matching checksum before passing the archive to the installer', async() => {
    const release = { version: '0.25.0', archive: expectedArchive, checksum }
    const report = vi.fn()
    net.fetch.mockResolvedValueOnce(new Response(content, { headers: { 'Content-Length': String(content.length) } }))
    net.fetch.mockResolvedValueOnce(new Response('corrupt archive'))
    const download = await downloadPortableUpdate(release, report)
    const { archivePath } = download
    expect(download.checksum).toBe(checksum)
    expect(await readFile(archivePath)).toEqual(content)
    expect(report).toHaveBeenCalledWith(expect.objectContaining({ transferred: content.length, total: content.length }))
    expect(net.fetch).toHaveBeenCalledWith(expect.stringContaining(`/releases/download/v0.25.0/${expectedArchive}`), expect.anything())
    await expect(downloadPortableUpdate(release, report)).rejects.toThrow('checksum mismatch')
  })

  it('aborts a portable download and removes its incomplete archive', async() => {
    const release = { version: '0.25.0', archive: expectedArchive, checksum }
    const cancellation = new AbortController()
    net.fetch.mockImplementation(async(_url, { signal }: { signal: AbortSignal }) => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(content)
        signal.addEventListener('abort', () => controller.error(signal.reason), { once: true })
      }
    })))

    const download = downloadPortableUpdate(release, vi.fn(), cancellation.signal)
    await vi.waitFor(() => expect(net.fetch).toHaveBeenCalledOnce())
    cancellation.abort()
    await expect(download).rejects.toMatchObject({ name: 'AbortError' })
    expect(net.fetch.mock.calls[0][1].signal.aborted).toBe(true)
    expect(await readdir(temp)).toEqual([])
  })
})

describe.skipIf(process.platform !== 'win32')('portable Windows replacement', () => {
  const windows = process.env.SystemRoot ?? 'C:\\Windows'
  const powershell = path.join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')

  function usePortableApp(root: string, executable: string): void {
    app.getPath.mockReturnValue(path.join(root, 'autumnmark-user-data'))
    // Simulate an exited parent so the helper doesn't wait for the test runner.
    vi.stubGlobal('process', Object.create(process, {
      execPath: { value: path.join(root, executable) },
      pid: { value: 2147483647 }
    }))
  }

  async function existingApp(): Promise<string> {
    const root = path.join(temp, 'portable')
    await mkdir(path.join(root, 'resources'), { recursive: true })
    await mkdir(path.join(root, 'autumnmark-user-data'))
    await writeFile(path.join(root, 'resources', 'app.asar'), 'old version')
    usePortableApp(root, 'autumnmark-editor.exe')
    return root
  }

  it('closes the staging helper before cleaning up an interrupted preparation', async() => {
    const root = await existingApp()
    const archivePath = path.join(temp, expectedArchive)
    await writeFile(archivePath, content)
    const controller = new AbortController()
    const preparation = preparePortableInstall({ directory: temp, archivePath, checksum }, controller.signal)
    const interrupted = expect(preparation).rejects.toMatchObject({ name: 'AbortError' })
    await vi.waitFor(() => expect(getEventListeners(controller.signal, 'abort')).toHaveLength(1))
    controller.abort()
    await interrupted
    expect(await readdir(root)).toEqual(['autumnmark-user-data', 'resources'])
    expect(await readFile(archivePath)).toEqual(content)
    expect(app.relaunch).not.toHaveBeenCalled()
  }, 15_000)

  it.each(['missing', 'changed'])('rejects a %s download before extraction and removes staging', async problem => {
    const root = await existingApp()
    const archivePath = path.join(temp, expectedArchive)
    if (problem === 'changed') await writeFile(archivePath, 'changed contents')
    const preparation = preparePortableInstall({ directory: temp, archivePath, checksum })
    await expect(preparation).rejects.toBeInstanceOf(PortableArchiveInvalidError)
    expect(await readdir(root)).toEqual(['autumnmark-user-data', 'resources'])
    expect(app.relaunch).not.toHaveBeenCalled()
  }, 15_000)

  it.each([
    { archiveExecutable: 'autumnmark-editor.exe', executable: 'autumnmark-editor.exe' },
    { archiveExecutable: 'autumnmark-editor.exe', executable: 'autumnmark.exe' },
    { archiveExecutable: 'autumnmark.exe', executable: 'Custom AutumnMark.exe' }
  ])('replaces $executable from $archiveExecutable after exit and preserves user files', async({ archiveExecutable, executable }) => {
    const root = path.join(temp, 'AutumnMark [便携版]')
    const userData = path.join(root, 'autumnmark-user-data')
    const documents = path.join(temp, 'documents')
    const otherDocuments = path.join(temp, 'other-documents')
    const replacement = path.join(temp, 'replacement')
    const archive = path.join(temp, expectedArchive)
    const oldFile = path.join(root, 'resources', 'old-runtime-file')
    const lingeringProcess = executable === 'autumnmark-editor.exe'
    await Promise.all([
      mkdir(path.join(root, 'resources'), { recursive: true }),
      mkdir(userData, { recursive: true }),
      mkdir(documents),
      mkdir(otherDocuments),
      mkdir(path.join(replacement, 'resources'), { recursive: true })
    ])
    await Promise.all([
      writeFile(path.join(root, 'resources', 'app.asar'), 'old version'),
      writeFile(oldFile, 'obsolete'),
      copyFile(path.join(windows, 'System32', 'ping.exe'), path.join(root, executable)),
      writeFile(path.join(root, 'notes.md'), 'portable document'),
      writeFile(path.join(documents, 'linked.md'), 'linked document'),
      symlink(documents, path.join(root, 'resources', 'linked-documents'), 'junction'),
      writeFile(path.join(otherDocuments, 'other.md'), 'other document'),
      symlink(otherDocuments, path.join(root, 'resources', 'other-link'), 'junction'),
      writeFile(path.join(userData, 'preferences.json'), '{}'),
      writeFile(path.join(replacement, 'resources', 'app.asar'), 'new version'),
      copyFile(path.join(windows, 'System32', 'where.exe'), path.join(replacement, archiveExecutable))
    ])
    await chmod(oldFile, 0o444)
    const options = { cwd: root, windowsHide: true, timeout: 15_000 }
    await exec(path.join(windows, 'System32', 'tar.exe'), ['-a', '-c', '-f', archive, '-C', replacement, archiveExecutable, 'resources'], options)
    usePortableApp(root, executable)
    const digest = createHash('sha256').update(await readFile(archive)).digest('hex')
    const install = await preparePortableInstall({ directory: temp, archivePath: archive, checksum: digest })
    vi.unstubAllGlobals()
    expect(app.relaunch).not.toHaveBeenCalled()
    expect(await readFile(path.join(root, 'resources', 'app.asar'), 'utf8')).toBe('old version')
    install.apply()
    expect(app.relaunch).toHaveBeenCalledOnce()
    const [{ execPath, args }] = app.relaunch.mock.calls[0]
    expect(execPath).toBe(powershell)
    expect(args.slice(-3)).toEqual(['-File', expect.stringMatching(/update\.ps1$/), '-Apply'])
    const workspace = path.dirname(args[args.length - 2])
    const config = JSON.parse(await readFile(path.join(workspace, 'update.json'), 'utf8'))
    expect(config.restartArgs).toBe(`--user-data-dir "${await realpath(userData)}"`)
    const child = lingeringProcess ? exec(path.join(root, executable), ['-n', '5', '127.0.0.1'], options) : undefined
    const [, helper] = await Promise.all([child, exec(execPath, args, { ...options, cwd: path.join(root, 'resources') })])
    const remaining = await readdir(workspace, { recursive: true }).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
    })
    expect(remaining, helper.stdout + helper.stderr).toBeUndefined()
    expect(await readFile(path.join(root, 'resources', 'app.asar'), 'utf8')).toBe('new version')
    expect(await readFile(path.join(root, executable))).toEqual(await readFile(path.join(replacement, archiveExecutable)))
    await expect(readFile(path.join(root, 'resources', 'old-runtime-file'))).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(path.join(root, 'notes.md'), 'utf8')).toBe('portable document')
    expect(await readFile(path.join(documents, 'linked.md'), 'utf8')).toBe('linked document')
    expect(await readFile(path.join(otherDocuments, 'other.md'), 'utf8')).toBe('other document')
    expect(await readFile(path.join(userData, 'preferences.json'), 'utf8')).toBe('{}')
  }, 30_000)
})
