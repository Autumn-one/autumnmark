// @vitest-environment node
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { chmod, cp, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import parseArgs from '../../../src/main/cli/parser'
import { bundleForExecutable, canInstallMacUpdate, confirmMacUpdate, hasArm64Slice, prepareMacInstall } from '../../../src/main/macUpdate'

const app = vi.hoisted(() => ({ isPackaged: true, getPath: vi.fn(), getVersion: () => '1.2.3' }))
vi.mock('electron', () => ({ app }))
vi.mock('../../../src/main/i18n', () => ({ t: () => '' }))

it('accepts the internal nonce without treating it as a document', () => {
  const args = parseArgs(['--update-confirm=abc', '--user-data-dir=/My Profile', 'notes.md'], false)
  expect(args._).toEqual(['notes.md'])
  expect(args['--update-confirm']).toBe('abc')
})

it('recognizes arm64 thin, fat and fat64 images and rejects malformed headers', () => {
  expect(hasArm64Slice(Buffer.from('cffaedfe0c000001', 'hex'))).toBe(true)
  expect(hasArm64Slice(Buffer.from('cffaedfe07000001', 'hex'))).toBe(false)
  for (const [magic, stride] of [[0xcafebabe, 20], [0xcafebabf, 32]]) {
    const fat = Buffer.alloc(8 + 2 * stride)
    fat.writeUInt32BE(magic)
    fat.writeUInt32BE(2, 4)
    fat.writeUInt32BE(0x0100000c, 8 + stride)
    expect(hasArm64Slice(fat)).toBe(true)
    expect(hasArm64Slice(fat.subarray(0, -1))).toBe(false)
  }
  expect(hasArm64Slice(Buffer.alloc(6))).toBe(false)
})

it('only permits a real bundle outside mounted images and translocation paths', () => {
  const suffix = '/My Editor.app/Contents/MacOS/AutumnMark'
  expect(bundleForExecutable('/Applications' + suffix)).toBe('/Applications/My Editor.app')
  for (const prefix of ['/Volumes/Installer', '/private/var/folders/x/AppTranslocation/abc/d']) {
    expect(() => bundleForExecutable(prefix + suffix)).toThrow()
  }
  expect(() => bundleForExecutable('/Applications/AutumnMark')).toThrow()
})

const exec = promisify(execFile)
const run = (file: string, args: string[]) => exec(file, args, { timeout: 65_000 })

describe.runIf(process.platform === 'darwin')('native macOS installer', () => {
  let root: string
  let target: string
  let resources: string
  let helper: string

  beforeEach(async() => {
    root = await realpath(await mkdtemp(path.join(os.tmpdir(), 'mac update-')))
    app.getPath.mockReturnValue(root)
    target = path.join(root, 'Renamed.app')
    resources = path.join(target, 'Contents/Resources')
    helper = path.join(resources, 'AutumnMarkUpdater')
    await mkdir(resources, { recursive: true })
    await mkdir(path.join(target, 'Contents/MacOS'))
    await run(process.execPath, ['build/mac/buildUpdater.cjs', helper])
    await writeFile(path.join(resources, 'app.asar'), 'original')
    await writeFile(path.join(target, 'Contents/Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
      <plist version="1.0"><dict>
        <key>CFBundleIdentifier</key><string>io.github.autumn-one.autumnmark</string>
        <key>CFBundleShortVersionString</key><string>1.2.3</string>
        <key>CFBundlePackageType</key><string>APPL</string>
        <key>CFBundleExecutable</key><string>AutumnMark</string>
        <key>LSUIElement</key><true/>
      </dict></plist>`)
    const fixture = path.join(root, 'fixture.m')
    await writeFile(fixture, `#import <AppKit/AppKit.h>
      int main(void) {
        @autoreleasepool {
          [NSApplication sharedApplication];
          [NSApp finishLaunching];
          NSString *nonce = nil;
          for (NSString *arg in NSProcessInfo.processInfo.arguments) {
            if ([arg hasPrefix:@"--update-confirm="]) nonce = [arg substringFromIndex:17];
          }
          if (!nonce || [NSProcessInfo.processInfo.arguments containsObject:@"--user-data-dir=/fail"]) return 1;
          NSString *parent = NSBundle.mainBundle.bundlePath.stringByDeletingLastPathComponent;
          NSString *file = [parent stringByAppendingFormat:@"/.autumnmark-update-%@/confirmed", nonce];
          [[@"1.2.3:" stringByAppendingString:nonce] writeToFile:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
          [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:3]];
        }
        return 0;
      }`)
    await run('/usr/bin/xcrun', ['clang', '-arch', 'arm64', '-arch', 'x86_64', '-fobjc-arc', '-framework', 'AppKit',
      fixture, '-o', path.join(target, 'Contents/MacOS/AutumnMark')])
    await run('/usr/bin/codesign', ['--force', '-s', '-', target])
    vi.stubGlobal('process', Object.create(process, {
      execPath: { value: path.join(target, 'Contents/MacOS/AutumnMark') },
      resourcesPath: { value: resources },
      arch: { value: 'arm64' }
    }))
  }, 60_000)

  afterEach(async() => {
    vi.unstubAllGlobals()
    await rm(root, { force: true, recursive: true })
  })

  it('mounts a real image, copies a signed application, detaches and cleans up a cancellation', async() => {
    expect(await canInstallMacUpdate()).toBe(true)
    await chmod(target, 0o555)
    try {
      expect(await canInstallMacUpdate()).toBe(false)
    } finally {
      await chmod(target, 0o755)
    }
    const archive = 'autumnmark-mac-arm64-1.2.3.dmg'
    const archivePath = path.join(root, archive)
    const source = path.join(root, 'image')
    await cp(target, path.join(source, 'AutumnMark.app'), { recursive: true })
    await run('/usr/bin/hdiutil', ['create', '-srcfolder', source, '-fs', 'APFS', '-volname', 'Updater Test', archivePath])
    const checksum = createHash('sha256').update(await readFile(archivePath)).digest('hex')
    const install = await prepareMacInstall({ directory: root, archivePath, checksum },
      { archive, checksum, version: '1.2.3' }, new AbortController().signal)
    expect((await readdir(root)).some(name => name.startsWith('autumnmark-mount-'))).toBe(false)
    install.cancel()
    expect((await readdir(root)).some(name => name.startsWith('.autumnmark-update-'))).toBe(false)
  }, 90_000)

  it('preserves an attach failure and removes the unused mount point', async() => {
    const archive = 'autumnmark-mac-arm64-1.2.3.dmg'
    const archivePath = path.join(root, archive)
    const payload = 'not a disk image'
    await writeFile(archivePath, payload)
    const checksum = createHash('sha256').update(payload).digest('hex')
    const before = await readdir(root)
    const preparation = prepareMacInstall({ directory: root, archivePath, checksum },
      { archive, checksum, version: '1.2.3' }, new AbortController().signal)
    await expect(preparation).rejects.toMatchObject({ cmd: expect.stringContaining('hdiutil attach') })
    expect((await readdir(root)).sort()).toEqual(before.sort())
  }, 75_000)

  it.each(['success', 'failure', 'concurrent'])('protects the installed copy on %s', async(mode) => {
    const nonce = randomBytes(16).toString('hex')
    const directory = path.join(root, '.autumnmark-update-' + nonce)
    const staged = path.join(directory, 'AutumnMark.app')
    const installer = path.join(directory, 'AutumnMarkUpdater')
    await mkdir(directory, { mode: 0o700 })
    await cp(target, staged, { recursive: true })
    await cp(helper, installer)
    const identity = async(file: string) => {
      const stat = await lstat(file, { bigint: true })
      return stat.dev + ':' + stat.ino
    }
    const old = await identity(target)
    const next = await identity(staged)
    if (mode === 'concurrent') {
      await confirmMacUpdate(nonce)
      expect(await readFile(path.join(directory, 'confirmed'), 'utf8')).toBe('1.2.3:' + nonce)
    }
    const operation = exec(installer, [target, '99999999', '1.2.3', nonce, mode === 'concurrent' ? '0:0' : old,
      next, mode === 'failure' ? '/fail' : '', ''], { cwd: directory, timeout: 65_000 })
    const result = await operation.then(({ stderr }) => ({ code: 0, stderr }),
      (error: { code: number; stderr: string }) => error)
    expect(result.code, result.stderr).toBe(mode === 'success' ? 0 : 1)
    if (mode === 'success') {
      expect(await identity(target)).toBe(next)
      await expect(lstat(directory)).rejects.toMatchObject({ code: 'ENOENT' })
    } else {
      if (mode === 'failure') expect(result.stderr).toContain('rollback completed')
      expect(await identity(target)).toBe(old)
      expect(await identity(staged)).toBe(next)
    }
  }, 75_000)
})
