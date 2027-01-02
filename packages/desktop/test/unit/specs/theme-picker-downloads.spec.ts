import { shallowRef, reactive } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import type { LocalTheme } from '@shared/localTheme'
import { bindPluginState, setThemePlugins, type PluginState } from '@shared/themePlugin'
import { matchesTheme } from '@/prefComponents/theme/useThemeCatalog'
import { useOnlineThemes } from '@/components/themePicker/useOnlineThemes'

const stars = reactive({ canDownload: true })
vi.mock('@/store/stargazer', () => ({ useStargazerStore: () => stars }))

afterEach(() => {
  stars.canDownload = true
  setThemePlugins({ installed: [], missing: [] })
  vi.unstubAllGlobals()
})

function fixture() {
  bindPluginState(shallowRef<PluginState>({ installed: [], missing: [] }))
  const file = { path: 'art.png', bytes: 1, sha256: 'a'.repeat(64) }
  const plugin = {
    id: 'orchid', name: 'Orchid', author: 'North', keywords: 'Botanical', revision: 2, compatible: true,
    dark: true, api: 1, minAppVersion: '0.1.0', background: '#010203', manifest: file, preview: file
  }
  const paper = { id: 'orchid', name: 'Paper', base: 'light', author: 'South', revision: 2, compatible: true }
  const local: LocalTheme = {
    version: 1, id: 'local:light:12345678-1234-4567-8234-123456789012', base: 'light', name: 'Paper',
    catalog: { id: paper.id, revision: 2 }, values: {}
  }
  const library = shallowRef<LocalTheme[]>([])
  const plugins = { status: 'ready', plugins: [plugin] }
  const catalog = { status: 'ready', themes: [paper, { ...paper, id: 'future', compatible: false }] }
  const install = vi.fn(async(..._args: unknown[]): Promise<unknown> => ({}))
  const invoke = vi.fn(async(channel: string, ...args: unknown[]) => {
    if (channel === 'mt::theme::catalog') return structuredClone(catalog)
    if (channel === 'mt::theme::plugin-list') return structuredClone(plugins)
    return install(channel, ...args)
  })
  vi.stubGlobal('electron', { ipcRenderer: { invoke } })
  const downloads = useOnlineThemes(library, key => key)
  return { downloads, invoke, install, plugins, catalog, local, library, plugin, paper }
}

it('keeps installed downloads online and a custom copy local before and after catalog refresh', async() => {
  const { downloads, invoke, library, local, plugin, plugins, catalog } = fixture()
  const copy: LocalTheme = {
    version: 1, id: 'local:orchid:12345678-1234-4567-8234-123456789012',
    name: 'My Orchid', base: 'orchid', values: {}
  }
  setThemePlugins({ installed: [{ ...plugin, options: {} }], missing: [] })
  library.value = [local, copy]
  const localIds = () => downloads.localChoices.value.map(item => item.id)
  const downloaded = () => downloads.entries.value.filter(item => item.id).map(item => item.key)
  expect(localIds()).toContain('pine-ink')
  expect(localIds()).toContain(copy.id)
  expect(localIds()).not.toContain(plugin.id)
  expect(localIds()).not.toContain(local.id)
  expect(downloaded()).toEqual(['plugin:orchid', 'online:orchid'])
  expect(invoke).not.toHaveBeenCalled()
  await downloads.refresh()
  expect(downloaded()).toEqual(['plugin:orchid', 'online:orchid'])
  plugins.plugins = []
  catalog.themes = []
  await downloads.refresh()
  expect(downloaded()).toEqual(['plugin:orchid', 'online:orchid'])
  expect(downloads.missing.value).toEqual([])
  expect(downloads.updates.value.size).toBe(0)
  expect(downloads.entries.value.every(item => !item.ready)).toBe(true)
})

it('keeps the two sources distinct, including when only one is offline', async() => {
  const { downloads, invoke, plugins, catalog, local, library, plugin } = fixture()
  expect(invoke).not.toHaveBeenCalled()
  await downloads.refresh()
  expect(downloads.missing.value.map(item => item.key)).toEqual(['plugin:orchid', 'online:orchid'])
  expect(matchesTheme(downloads.entries.value[0], 'botanical', '')).toBe(true)
  expect(matchesTheme(downloads.entries.value[1], 'south', '')).toBe(true)
  library.value = [local]
  setThemePlugins({ installed: [{ ...plugin, revision: 1, options: {} }], missing: [] })
  expect([...downloads.updates.value.keys()]).toEqual(['orchid'])
  library.value = [{ ...local, catalog: { id: 'orchid', revision: 1 } }]
  plugins.status = 'cached'
  await downloads.refresh()
  expect([...downloads.updates.value.keys()]).toEqual([local.id])
  catalog.status = 'cached'
  plugins.status = 'ready'
  await downloads.refresh()
  expect([...downloads.updates.value.keys()]).toEqual(['orchid'])
  expect(downloads.missing.value).toHaveLength(0)
})

it('serializes appended items, skips duplicates and stops after the current install', async() => {
  const { downloads, install } = fixture()
  await downloads.refresh()
  let finish!: () => void
  install.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve }))
  const batch = downloads.enqueue(['plugin:orchid'])
  await downloads.enqueue(['plugin:orchid', 'online:orchid', 'online:orchid'])
  expect(downloads.queue.value).toEqual(['online:orchid'])
  expect(install).toHaveBeenCalledTimes(1)
  downloads.stop()
  expect(downloads.running.value).toBe(true)
  finish()
  await batch
  expect(downloads.completed.value).toBe(1)
  expect(downloads.running.value).toBe(false)
  expect(downloads.stopped.value).toBe(true)
  expect(install).toHaveBeenCalledTimes(1)
})

it('continues on failure, refreshes failed revisions and never applies a downloaded theme', async() => {
  const { downloads, install, plugin } = fixture()
  await downloads.refresh()
  install.mockRejectedValueOnce(new Error('outdated'))
  await downloads.enqueue(downloads.entries.value.map(item => item.key))
  expect(install.mock.calls).toEqual([
    ['mt::theme::plugin-install', 'orchid', 2],
    ['mt::theme::install', 'orchid', 2, false]
  ])
  expect(downloads.failed.value).toEqual(['plugin:orchid'])
  plugin.revision = 3
  await downloads.enqueue(downloads.failed.value)
  expect(install).toHaveBeenLastCalledWith('mt::theme::plugin-install', 'orchid', 3)
  expect(downloads.failed.value).toEqual([])
})

it('rechecks installed revisions before dispatch and treats a rejected preference write as a failure', async() => {
  const { downloads, install, library, local } = fixture()
  await downloads.refresh()
  install.mockImplementationOnce(async() => { library.value = [local] })
  await downloads.enqueue(['plugin:orchid', 'online:orchid'])
  expect(install).toHaveBeenCalledTimes(1)
  expect(downloads.total.value).toBe(1)
  expect(downloads.completed.value).toBe(downloads.total.value)
  await downloads.enqueue(['online:orchid', 'online:future', 'plugin:delisted'])
  expect(downloads.total.value).toBe(0)
  expect(downloads.failed.value).toEqual([])
  expect(install).toHaveBeenCalledTimes(1)
  library.value = []
  install.mockResolvedValueOnce(null)
  await downloads.enqueue(['online:orchid'])
  expect(downloads.total.value).toBe(1)
  expect(downloads.failed.value).toEqual(['online:orchid'])
})

it('drops both catalogs and pending jobs when authorization is lost mid-download', async() => {
  const { downloads, install } = fixture()
  await downloads.refresh()
  let finish!: () => void
  install.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve }))
  const batch = downloads.enqueue(['plugin:orchid', 'online:orchid'])
  stars.canDownload = false
  expect(downloads.entries.value).toEqual([])
  expect(downloads.queue.value).toEqual([])
  expect(downloads.running.value).toBe(false)
  finish()
  await batch
  expect(install).toHaveBeenCalledTimes(1)
  expect(downloads.completed.value).toBe(0)
})
