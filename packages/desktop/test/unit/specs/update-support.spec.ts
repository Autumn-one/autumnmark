import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const files = vi.hoisted(() => new Set<string>())
const app = vi.hoisted(() => ({ isPackaged: false }))
vi.mock('electron', () => ({ app }))
vi.mock('common/filesystem', () => ({ isFile: (pathname: string) => files.has(pathname) }))
vi.mock('../../../src/main/menu/actions/help', () => ({}))
vi.mock('../../../src/main/menu/actions/marktext', () => ({}))
vi.mock('../../../src/main/i18n', () => ({ t: (key: string) => key }))
import marktextMenu from '../../../src/main/menu/templates/marktext'
import { isPortableUpdatable, isUpdatable } from '../../../src/main/utils/isUpdatable'

describe('installed update support', () => {
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')
  const arch = Object.getOwnPropertyDescriptor(process, 'arch')
  const resourcesPath = Object.getOwnPropertyDescriptor(process, 'resourcesPath')

  beforeEach(() => {
    files.clear()
    app.isPackaged = false
    vi.stubEnv('APPIMAGE', '')
    Object.defineProperty(process, 'platform', { configurable: true, value: 'win32' })
    Object.defineProperty(process, 'arch', { configurable: true, value: 'x64' })
    Object.defineProperty(process, 'resourcesPath', { configurable: true, value: '/app/resources' })
  })

  afterEach(() => {
    if (platform) Object.defineProperty(process, 'platform', platform)
    if (arch) Object.defineProperty(process, 'arch', arch)
    if (resourcesPath) Object.defineProperty(process, 'resourcesPath', resourcesPath)
    else Reflect.deleteProperty(process, 'resourcesPath')
    vi.unstubAllEnvs()
  })

  it('enables a Windows installation only when update metadata and its marker exist', () => {
    files.add(path.join(process.resourcesPath, 'app-update.yml'))
    expect(isUpdatable()).toBe(false)
    files.add(path.join(process.resourcesPath, 'nsis-installed'))
    expect(isUpdatable()).toBe(true)
    files.delete(path.join(process.resourcesPath, 'app-update.yml'))
    expect(isUpdatable()).toBe(false)
  })

  it('requires the app manifest inside the archive before offering portable updates', () => {
    app.isPackaged = true
    files.add(path.join(process.resourcesPath, 'app.asar'))
    files.add(path.join(process.resourcesPath, 'app-update.yml'))
    expect(isPortableUpdatable()).toBe(false)
    expect(isUpdatable()).toBe(false)
  })

  it('uses portable updates for a packaged Windows archive with or without installer metadata', () => {
    files.add(path.join(process.resourcesPath, 'app.asar', 'package.json'))
    expect(isUpdatable()).toBe(false)
    app.isPackaged = true
    expect(isUpdatable()).toBe(true)
    files.add(path.join(process.resourcesPath, 'app-update.yml'))
    expect(isPortableUpdatable()).toBe(true)
    files.add(path.join(process.resourcesPath, 'nsis-installed'))
    expect(isPortableUpdatable()).toBe(false)
    expect(isUpdatable()).toBe(true)
  })

  it('does not mistake bundled file-association icons for an installed application', () => {
    files.add(path.join(process.resourcesPath, 'app-update.yml'))
    files.add(path.join(process.resourcesPath, 'md.ico'))
    files.add(path.join(process.resourcesPath, 'icons', 'md.ico'))
    expect(isUpdatable()).toBe(false)
  })

  it('offers disk image updates only for packaged Apple Silicon builds on macOS', () => {
    Object.defineProperty(process, 'platform', { configurable: true, value: 'darwin' })
    app.isPackaged = true
    expect(isUpdatable()).toBe(false)
    Object.defineProperty(process, 'arch', { configurable: true, value: 'arm64' })
    expect(isUpdatable()).toBe(true)
    expect(isPortableUpdatable()).toBe(false)
    app.isPackaged = false
    expect(isUpdatable()).toBe(false)
  })

  it('disables the Mac menu item on unsupported builds', () => {
    Object.defineProperty(process, 'platform', { configurable: true, value: 'darwin' })
    app.isPackaged = true
    const menu = () => marktextMenu({ getAccelerator: vi.fn() } as unknown as Parameters<typeof marktextMenu>[0])
    expect(menu().submenu).toContainEqual(expect.objectContaining({ label: 'menu.marktext.checkUpdates', enabled: false }))
    Object.defineProperty(process, 'arch', { configurable: true, value: 'arm64' })
    expect(menu().submenu).toContainEqual(expect.objectContaining({ label: 'menu.marktext.checkUpdates', enabled: true }))
  })

  it('supports AppImages with update metadata', () => {
    Object.defineProperty(process, 'platform', { configurable: true, value: 'linux' })
    vi.stubEnv('APPIMAGE', '/app/marktext.AppImage')
    expect(isUpdatable()).toBe(false)
    files.add(path.join(process.resourcesPath, 'app-update.yml'))
    expect(isUpdatable()).toBe(true)
  })
})
