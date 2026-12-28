// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const electron = vi.hoisted(() => ({
  ipcMain: { on: vi.fn(), emit: vi.fn() },
  nativeTheme: { shouldUseDarkColors: false },
  BrowserWindow: { fromWebContents: vi.fn() }
}))
vi.mock('electron', () => electron)
vi.mock('electron-log', () => ({ default: { warn: vi.fn() } }))
import Preference from '../../../src/main/preferences'
import { ThemeDonations } from '../../../src/main/preferences/themeDonations'
const profiles: string[] = []
afterEach(() => {
  profiles.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true }))
  vi.clearAllMocks()
})
it('broadcasts only a successfully persisted preference update', () => {
  const path = mkdtempSync(join(tmpdir(), 'mt-preference-broadcast-'))
  profiles.push(path)
  const preferences = new Preference({ preferencesPath: path })
  preferences.setItem('restoreEditors', false)
  expect(electron.ipcMain.emit).toHaveBeenCalledExactlyOnceWith('broadcast-preferences-changed', {
    restoreEditors: false
  })
  preferences.setItem('restoreEditors', 'invalid')
  expect(electron.ipcMain.emit).toHaveBeenCalledTimes(1)
  writeFileSync(join(path, 'preferences.json'), '{broken')
  const broken = new Preference({ preferencesPath: path })
  broken.setItem('restoreEditors', false)
  expect(electron.ipcMain.emit).toHaveBeenCalledTimes(1)
})

it('restricts the media destination to the settings main frame', () => {
  const path = mkdtempSync(join(tmpdir(), 'mt-preference-broadcast-'))
  profiles.push(path)
  const sender = { mainFrame: {} } as Electron.WebContents
  const preferences = new Preference({ preferencesPath: path }, source => source === sender)
  const update = electron.ipcMain.on.mock.calls.find(([channel]) => channel === 'mt::set-user-preference')?.[1]
  const patch = { imageRelativeDirectoryName: '../assets', imageRelativeDirectoryBase: 'folder' }
  update({ sender, senderFrame: {} }, patch)
  update({ sender: { mainFrame: sender.mainFrame }, senderFrame: sender.mainFrame }, patch)
  expect(preferences.getItem('imageRelativeDirectoryName')).toBe('assets')
  update({ sender, senderFrame: sender.mainFrame }, patch)
  expect(preferences.getAll()).toMatchObject(patch)
})

it('keeps donation rules in force through Star changes and preserves locked files', () => {
  const path = mkdtempSync(join(tmpdir(), 'mt-theme-permissions-'))
  profiles.push(path)
  const theme = {
    version: 1, id: 'local:light:paper', name: 'Paper', base: 'light', values: {},
    catalog: { id: 'test/paper', revision: 1, donationOnly: true }
  }
  const free = { ...theme, id: 'local:light:free', catalog: { id: 'test/free', revision: 1 } }
  writeFileSync(join(path, 'preferences.json'), JSON.stringify({ theme: theme.id, localThemes: [theme, free] }))
  const donations = new ThemeDonations('non-donor', { builtin: ['airmail'] })
  const preferences = new Preference({ preferencesPath: path }, undefined, donations)
  expect(preferences.update({ theme: 'airmail' }).status).toBe('failed')
  preferences.setThemeAccess(new Map(), true)
  expect(preferences.getAll()).toMatchObject({ theme: 'pine-ink', localThemes: [free] })
  expect(preferences.update({ theme: theme.id }).status).toBe('failed')
  expect(preferences.update({ localThemes: [free], theme: free.id }).status).toBe('persisted')
  preferences.setThemeAccess(new Map(), false)
  expect(preferences.getAll()).toMatchObject({ theme: 'pine-ink', localThemes: [] })
  preferences.setThemeAccess(new Map(), true)
  expect(preferences.getAll().localThemes).toEqual([free])
  const donor = new Preference({ preferencesPath: path }, undefined, new ThemeDonations('donor'))
  donor.setThemeAccess(new Map(), true)
  expect(donor.getAll().localThemes).toEqual([free, theme])
})
