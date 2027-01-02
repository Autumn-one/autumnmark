// @vitest-environment node
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { chmod, copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  checkPortableUpdate, cleanupExpiredMacUpdates, downloadPortableUpdate, openMacUpdate, PortableArchiveInvalidError, preparePortableInstall
} from '../../../src/main/portableUpdates'
import { finishWindowsUpdate } from '../../../src/main/windowsUpdate'
import { disk } from '../../../src/main/updateFiles'

const message = vi.hoisted(() => vi.fn(async(_options: { detail: string }) => ({ response: 1 })))
const net = vi.hoisted(() => ({ fetch: vi.fn() }))
const app = vi.hoisted(() => ({
  getVersion: () => '0.25.0',
  getPath: vi.fn<(name: string) => string>(),
  relaunch: vi.fn<(options: { execPath: string; args: string[] }) => void>()
}))
const shell = vi.hoisted(() => ({ openPath: vi.fn() }))
vi.mock('electron', () => ({ net, app, shell, dialog: { showMessageBox: message } }))
vi.mock('../../../src/main/i18n', () => ({ t: (key: string) => key }))

const exec = promisify(execFile)
const expectedArchive = 'autumnmark-win-x64-0.25.0.zip'
const content = Buffer.from('portable archive')
const checksum = createHash('sha256').update(content).digest('hex')
let temp: string

beforeEach(async() => {
  message.mockClear()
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
  const system = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
  const helperName = 'AutumnMarkUpdater.exe'
  const release = { version: '0.25.0', archive: expectedArchive, checksum }
  let build: string
  let helper: string
  let editor: string

  beforeAll(async() => {
    build = await mkdtemp(path.join(os.tmpdir(), 'AutumnMark build '))
    helper = path.join(build, 'out', helperName)
    editor = path.join(build, 'fixture.exe')
    const require = createRequire(import.meta.url)
    const { beforePack } = require('../../../build/buildUpdater.cjs')
    const { developerEnvironment } = require('../../../build/windows/buildUpdater.cjs')
    beforePack({ electronPlatformName: 'win32', packager: { projectDir: build } })
    const fixture = path.resolve(__dirname, '../fixtures/portableEditor.cpp')
    await exec('cl.exe', ['/nologo', '/std:c++20', '/EHsc', '/MT', '/Fe:' + editor, fixture, '/link', '/SUBSYSTEM:WINDOWS'],
      { cwd: build, env: developerEnvironment(), windowsHide: true })
  }, 180_000)

  afterAll(async() => {
    if (build) await rm(build, { recursive: true, force: true })
  })

  function usePortableApp(root: string, executable: string, pid = 2147483647): void {
    app.getPath.mockReturnValue(path.join(root, 'autumnmark-user-data'))
    vi.stubGlobal('process', Object.create(process, {
      execPath: { value: path.join(root, executable) },
      pid: { value: pid }
    }))
  }

  async function existingApp(executable = 'autumnmark-editor.exe', binary = path.join(system, 'ping.exe')) {
    const root = path.join(temp, 'AutumnMark [便携版]')
    const profile = path.join(root, 'autumnmark-user-data')
    await mkdir(path.join(root, 'resources'), { recursive: true })
    await mkdir(profile)
    await writeFile(path.join(profile, 'preferences.json'), '{}')
    await writeFile(path.join(root, 'resources', 'app.asar'), 'old version')
    await copyFile(helper, path.join(root, 'resources', helperName))
    await copyFile(binary, path.join(root, executable))
    await writeFile(path.join(root, 'notes.md'), 'personal')
    usePortableApp(root, executable)
    return { root, profile }
  }

  async function archive(archiveExecutable = 'autumnmark-editor.exe', extra?: string) {
    const pkg = path.join(temp, 'replacement')
    const archivePath = path.join(temp, expectedArchive)
    const resources = path.join(pkg, 'resources')
    await mkdir(resources, { recursive: true })
    await writeFile(path.join(resources, 'app.asar'), 'new version')
    await copyFile(helper, path.join(resources, helperName))
    await writeFile(path.join(pkg, 'autumnmark-editor_wer.dll'), 'Windows error reporting')
    await copyFile(editor, path.join(pkg, archiveExecutable))
    await writeFile(path.join(pkg, 'future-runtime_2.dll'), 'next runtime')
    if (extra) {
      await mkdir(path.dirname(path.join(pkg, extra)), { recursive: true })
      await writeFile(path.join(pkg, extra), 'unexpected')
    }
    await exec(path.join(system, 'tar.exe'), ['-a', '-c', '-f', archivePath, '-C', pkg, ...await readdir(pkg)], { windowsHide: true })
    const digest = createHash('sha256').update(await readFile(archivePath)).digest('hex')
    return { directory: temp, archivePath, checksum: digest }
  }

  async function prepare(archiveExecutable?: string) {
    const download = await archive(archiveExecutable)
    const install = await preparePortableInstall(download, { ...release, checksum: download.checksum }, new AbortController().signal)
    expect(app.relaunch).not.toHaveBeenCalled()
    install.apply()
    const [{ execPath, args }] = app.relaunch.mock.calls[0]
    expect(path.basename(execPath)).toBe(helperName)
    expect(args[0]).toMatch(/^[a-f0-9]{32}$/)
    vi.unstubAllGlobals()
    return { execPath, args, work: path.dirname(execPath) }
  }

  it('cleans up a canceled preparation without applying or losing the cached download', async() => {
    const { root } = await existingApp()
    const download = await archive()
    const controller = new AbortController()
    const stop = vi.spyOn(disk.promises, 'copyFile').mockImplementationOnce(async() => { controller.abort() })
    try {
      await expect(preparePortableInstall(download, { ...release, checksum: download.checksum }, controller.signal))
        .rejects.toMatchObject({ name: 'AbortError' })
    } finally {
      stop.mockRestore()
    }
    expect((await readdir(root)).filter(name => name.startsWith('.autumnmark-update-'))).toEqual([])
    expect((await readFile(download.archivePath)).length).toBeGreaterThan(0)
    expect(app.relaunch).not.toHaveBeenCalled()
  })

  it.each(['missing', 'changed', 'superseded'])('rejects a %s ZIP before extraction', async problem => {
    const { root } = await existingApp()
    const archivePath = path.join(temp, expectedArchive)
    if (problem !== 'missing') await writeFile(archivePath, problem === 'changed' ? 'changed' : content)
    const latest = problem === 'superseded' ? { ...release, checksum: 'a'.repeat(64) } : release
    await expect(preparePortableInstall({ directory: temp, archivePath, checksum }, latest, new AbortController().signal))
      .rejects.toBeInstanceOf(PortableArchiveInvalidError)
    expect((await readdir(root)).filter(name => name.startsWith('.autumnmark-update-'))).toEqual([])
    expect(app.relaunch).not.toHaveBeenCalled()
  })

  it.each(['resources/nsis-installed', 'notes.md', 'personal.txt', 'other.exe', 'data/extra.dll', 'autumnmark.exe'])('rejects invalid archive entry %s', async extra => {
    const { root } = await existingApp()
    const download = await archive(undefined, extra)
    await expect(preparePortableInstall(download, { ...release, checksum: download.checksum }, new AbortController().signal)).rejects.toThrow()
    expect(await readFile(path.join(root, 'notes.md'), 'utf8')).toBe('personal')
  })

  it('protects a profile in a directory that would be replaced', async() => {
    const { root } = await existingApp()
    app.getPath.mockReturnValue(path.join(root, 'resources'))
    await expect(prepare()).rejects.toThrow('user data')
    expect(app.relaunch).not.toHaveBeenCalled()
  })

  it('does not displace a personal folder named after a new runtime file', async() => {
    const { root } = await existingApp()
    const folder = path.join(root, 'future-runtime_2.dll')
    await mkdir(folder)
    await writeFile(path.join(folder, 'personal.md'), 'keep')
    await expect(prepare()).rejects.toThrow('Unexpected entry')
    expect(await readFile(path.join(folder, 'personal.md'), 'utf8')).toBe('keep')
  })

  it('rejects Windows path aliases, traversal and links before writing archive entries', async() => {
    const { root } = await existingApp()
    const download = await archive(undefined, 'resources/file.txt')
    const source = await readFile(download.archivePath)
    const original = Buffer.from('resources/file.txt')
    for (const invalid of ['resources/../x.txt', 'resources/file:ads', 'resources/file.   ', 'resources/COM1.txt', 'resources/symlink!']) {
      const bytes = Buffer.from(source)
      let offset = bytes.indexOf(original)
      expect(offset).toBeGreaterThan(0)
      while (offset !== -1) {
        if (invalid.endsWith('!')) {
          if (bytes.readUInt32LE(offset - 46) === 0x02014b50) bytes.writeUInt32LE(0xa0000000, offset - 8)
        } else {
          expect(invalid.length).toBe(original.length)
          bytes.write(invalid, offset)
        }
        offset = bytes.indexOf(original, offset + original.length)
      }
      await writeFile(download.archivePath, bytes)
      const digest = createHash('sha256').update(bytes).digest('hex')
      await expect(preparePortableInstall({ ...download, checksum: digest }, { ...release, checksum: digest },
        new AbortController().signal)).rejects.toThrow()
    }
    expect(await readFile(path.join(root, 'resources', 'app.asar'), 'utf8')).toBe('old version')
  }, 20_000)

  it('only cleans abandoned staging owned by this copy', async() => {
    const { root } = await existingApp()
    const { work } = await prepare()
    usePortableApp(root, 'autumnmark-editor.exe')
    const phase = path.join(work, 'phase')
    await finishWindowsUpdate()
    expect(await readFile(phase, 'utf8')).toBe('ready')
    const expired = new Date(Date.now() - 48 * 60 * 60 * 1000)
    await utimes(phase, expired, expired)
    const notes = path.join(work, 'notes.md')
    await writeFile(notes, 'keep')
    await finishWindowsUpdate()
    expect(await readFile(notes, 'utf8')).toBe('keep')
    await rm(notes)
    await finishWindowsUpdate('f'.repeat(32))
    await expect(readdir(work)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(message).not.toHaveBeenCalled()
  })

  it('retries removal of a busy helper before removing its recovery metadata', async() => {
    const { root } = await existingApp()
    const { work, execPath } = await prepare()
    usePortableApp(root, 'autumnmark-editor.exe')
    await rm(path.join(work, 'staged'), { recursive: true })
    await writeFile(path.join(work, 'phase'), 'completed')
    const unlink = vi.spyOn(disk.promises, 'unlink')
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { code: 'EBUSY' }))
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { code: 'EPERM' }))
    try {
      await finishWindowsUpdate()
      expect(unlink.mock.calls.map(call => call[0])).toEqual([
        execPath, execPath, execPath, path.join(work, 'phase'), path.join(work, 'plan.json')
      ])
      await expect(readdir(work)).rejects.toMatchObject({ code: 'ENOENT' })
    } finally {
      unlink.mockRestore()
    }
  })

  it.each(['autumnmark-editor.exe', 'autumnmark.exe', 'Custom AutumnMark.exe'])('requires a matching startup receipt for %s', async executable => {
    const { root, profile } = await existingApp(executable)
    const docs = path.join(temp, 'documents')
    const oldFile = path.join(root, 'resources', 'obsolete')
    await mkdir(docs)
    await writeFile(path.join(docs, 'linked.md'), 'linked document')
    await symlink(docs, path.join(root, 'resources', 'linked-documents'), 'junction')
    await writeFile(oldFile, 'obsolete')
    await chmod(oldFile, 0o444)
    const { execPath, args, work } = await prepare(executable.startsWith('Custom') ? 'autumnmark.exe' : undefined)
    if (executable.startsWith('Custom')) args[2] = executable.toUpperCase()
    expect(await readFile(path.join(root, 'resources', 'app.asar'), 'utf8')).toBe('old version')
    const options = { cwd: root, windowsHide: true, timeout: 25_000 }
    const lingering = executable === 'autumnmark-editor.exe' ? exec(path.join(root, executable), ['-n', '3', '127.0.0.1'], options) : undefined
    const running = exec(execPath, args, { ...options, cwd: path.join(root, 'resources') })
    const completed = expect(running).resolves.toMatchObject({ stdout: '' })
    await vi.waitFor(async() => {
      expect(Number(await readFile(path.join(profile, 'started'), 'utf8'))).toBeGreaterThan(0)
    }, { timeout: 12000 })
    expect(await readFile(path.join(work, 'phase'), 'utf8')).toBe('launching')
    expect(await readFile(path.join(work, 'backup', 'resources', 'app.asar'), 'utf8')).toBe('old version')
    const pid = Number(await readFile(path.join(profile, 'started'), 'utf8'))
    usePortableApp(root, args[2], pid)
    await finishWindowsUpdate(args[0])
    await Promise.all([lingering, completed])
    await expect(readFile(path.join(root, '.autumnmark-update.lock'))).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(path.join(root, 'future-runtime_2.dll'), 'utf8')).toBe('next runtime')
    await expect(readdir(work)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(path.join(root, 'resources', 'app.asar'), 'utf8')).toBe('new version')
    expect(await readFile(path.join(root, 'autumnmark-editor_wer.dll'), 'utf8')).toBe('Windows error reporting')
    expect(await readFile(path.join(root, executable))).toEqual(await readFile(editor))
    expect(await readFile(path.join(root, 'notes.md'), 'utf8')).toBe('personal')
    expect(await readFile(path.join(docs, 'linked.md'), 'utf8')).toBe('linked document')
    expect(await readFile(path.join(profile, 'preferences.json'), 'utf8')).toBe('{}')
  }, 30_000)

  it('rolls back when the new process exits before confirming startup', async() => {
    // Rollback relaunches the old binary with editor arguments. The helper exits immediately
    // for those arguments, while Windows ping can wait indefinitely for console input.
    const { root, profile } = await existingApp('autumnmark-editor.exe', helper)
    await writeFile(path.join(profile, 'crash'), '')
    const { execPath, args, work } = await prepare()
    await expect(exec(execPath, args, { cwd: root, windowsHide: true })).rejects.toMatchObject({ code: 1 })
    expect(await readFile(path.join(work, 'phase'), 'utf8')).toBe('rolled_back')
    expect(await readFile(path.join(root, 'resources', 'app.asar'), 'utf8')).toBe('old version')
    expect(await readFile(path.join(root, 'autumnmark-editor.exe'))).toEqual(await readFile(helper))
    expect(await readFile(path.join(profile, 'preferences.json'), 'utf8')).toBe('{}')
  }, 20_000)

  it.each(['staged', 'original', 'installed'])('stops before replacing files when %s changed after preparation', async problem => {
    const { root } = await existingApp()
    const { execPath, args, work } = await prepare()
    const target = problem === 'staged' ? path.join(work, 'staged') : root
    await writeFile(path.join(target, 'resources', problem === 'installed' ? 'nsis-installed' : 'app.asar'), 'modified')
    await expect(exec(execPath, args, { cwd: root, windowsHide: true })).rejects.toMatchObject({ code: 1 })
    expect(await readFile(path.join(work, 'phase'), 'utf8')).toBe('ready')
    usePortableApp(root, 'autumnmark-editor.exe')
    await finishWindowsUpdate()
    expect(message).not.toHaveBeenCalled()
    await expect(readdir(path.join(work, 'backup'))).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(path.join(root, 'autumnmark-editor.exe'))).toEqual(await readFile(path.join(system, 'ping.exe')))
  })

  it('keeps interrupted, old and linked backups and only advises recovery once', async() => {
    const { root } = await existingApp()
    const { work } = await prepare()
    usePortableApp(root, 'autumnmark-editor.exe')
    const legacy = path.join(root, '.autumnmark-update-XxYy12')
    const linked = path.join(root, '.autumnmark-update-' + 'a'.repeat(32))
    await mkdir(path.join(legacy, 'backup'), { recursive: true })
    await symlink(legacy, linked, 'junction')
    await writeFile(path.join(work, 'phase'), 'applying')
    await mkdir(path.join(work, 'backup'))
    await writeFile(path.join(work, 'backup', 'notes.md'), 'keep')
    await finishWindowsUpdate('b'.repeat(32))
    expect(message).toHaveBeenCalledOnce()
    await finishWindowsUpdate()
    expect(message).toHaveBeenCalledOnce()
    const detail = message.mock.calls[0][0].detail
    const canonicalRoot = await realpath(root)
    expect(detail).toContain(path.join(canonicalRoot, path.basename(work)))
    expect(detail).toContain(path.join(canonicalRoot, path.basename(legacy)))
    expect(detail).not.toContain(path.join(canonicalRoot, path.basename(linked)))
    expect(await readFile(path.join(work, 'backup', 'notes.md'), 'utf8')).toBe('keep')
  })
})
