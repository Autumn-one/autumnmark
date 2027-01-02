import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  handle: vi.fn(),
  run: vi.fn(),
  native: { id: 1, webContents: { mainFrame: {} } },
  app: { isPackaged: false }
}))

vi.mock('electron', () => ({
  app: mocks.app,
  ipcMain: { handle: mocks.handle },
  BrowserWindow: { fromWebContents: () => mocks.native }
}))
vi.mock('main_renderer/windows/base', () => ({ WindowType: { SETTINGS: 'settings' } }))
vi.mock('main_renderer/i18n', () => ({ t: (key: string) => key }))
vi.mock('main_renderer/windows/explorerMenus', () => ({
  explorerMenus: mocks.run,
  developmentStatus: { states: null }
}))
vi.mock('@/i18n', () => ({ t: (key: string) => key }))
vi.mock('@/util', () => ({
  get isWindows() { return process.platform === 'win32' },
  get isMac() { return process.platform === 'darwin' }
}))

import { registerSystemIntegration } from 'main_renderer/ipc/systemIntegration'
import type WindowManager from 'main_renderer/app/windowManager'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('Explorer settings', () => {
  it.each(['win32', 'linux', 'darwin'] as const)('gates routes, search and IPC on %s', async platform => {
    vi.stubGlobal('process', { ...process, platform })
    const { getCategory } = await import('@/prefComponents/sideBar/config')
    const { preferenceDefinitions, isPreferenceAvailable } = await import('@/prefComponents/registry')
    const available = platform === 'win32'
    expect(getCategory().map(category => category.label)).toEqual([
      'general', 'appearance', 'theme', 'editor', 'files', 'sync', 'markdown', 'images', 'keybindings', 'ai', 'study', 'translation', 'license'
    ])
    const definitions = ['integration-folders', 'integration-files'].map(key => preferenceDefinitions[key])
    expect(definitions.every(item => item.category === 'general' && item.platform === 'win')).toBe(true)
    expect(definitions.filter(isPreferenceAvailable)).toHaveLength(available ? 2 : 0)
    mocks.handle.mockClear()
    registerSystemIntegration({} as WindowManager)
    expect(mocks.handle).toHaveBeenCalledTimes(available ? 2 : 0)
  })

  it('provides every Explorer string in every locale', () => {
    const locales = import.meta.glob('../../../static/locales/*.json', { eager: true, import: 'default' })
    const sources = Object.entries(locales).filter(([file]) => !file.endsWith('.min.json'))
    expect(sources).toHaveLength(13)
    for (const [, data] of sources) {
      const locale = data as { integration: Record<string, string>; preferences: { categories: Record<string, string> } }
      const keys = ['open', 'folders', 'files', 'binary', 'add', 'tabs', 'hint', 'packaged', 'stale', 'repair', 'error']
      const values = [locale.preferences.categories.integration, ...keys.map(key => locale.integration[key])]
      for (const value of values) {
        expect(value?.trim()).toBeTruthy()
        expect(value).not.toMatch(/[{}\\]/)
      }
    }
  })

  it('rejects non-settings frames, development writes and unrecognized IPC values', async() => {
    vi.stubGlobal('process', { ...process, platform: 'win32' })
    let type = 'editor'
    mocks.handle.mockClear()
    registerSystemIntegration({ get: () => ({ type }) } as unknown as WindowManager)
    const handlers = Object.fromEntries(mocks.handle.mock.calls)
    const query = handlers['mt::integration::status']
    const set = handlers['mt::integration::set']
    const event = { sender: mocks.native.webContents, senderFrame: mocks.native.webContents.mainFrame }
    expect(() => set(event, 'files', true)).toThrow()
    type = 'settings'
    expect(() => query({ ...event, senderFrame: {} })).toThrow()
    expect(query(event)).toEqual({ states: null })
    expect(() => set(event, 'files', true)).toThrow()
    mocks.app.isPackaged = true
    expect(() => set(event, 'arbitrary', true)).toThrow()
    expect(() => set(event, 'code', true)).toThrow()
    expect(() => set(event, 'text', true)).toThrow()
    expect(() => set(event, 'files', 'yes')).toThrow()
    expect(mocks.run).not.toHaveBeenCalled()
    await set(event, 'files', true)
    expect(mocks.run).toHaveBeenCalledWith(process.execPath, 'integration.open', 'files', true)
  })
})
