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

it('persists live refraction across restarts only through the consent flow', () => {
  const preferencesPath = mkdtempSync(join(tmpdir(), 'mt-glass-consent-'))
  profiles.push(preferencesPath)
  const preferences = new Preference({ preferencesPath })
  expect(preferences.getAll().glassRefractionEnabled).toBe(false)
  const bypass = preferences.update({ glassRefractionEnabled: true, theme: 'liquid-glass' })
  expect(bypass).toEqual({ status: 'failed', reason: 'invalid-data' })
  expect(preferences.getAll().glassRefractionEnabled).toBe(false)
  preferences.setGlassRefractionEnabled(true)
  expect(electron.ipcMain.emit).toHaveBeenCalledExactlyOnceWith('broadcast-preferences-changed', {
    glassRefractionEnabled: true
  })
  preferences.setItem('theme', 'light')
  const restarted = new Preference({ preferencesPath })
  expect(restarted.getAll()).toMatchObject({ theme: 'light', glassRefractionEnabled: true })
  restarted.setGlassRefractionEnabled(false)
  expect(new Preference({ preferencesPath }).getAll().glassRefractionEnabled).toBe(false)
})

it('masks glass during session restore and only persists fallbacks when Star access is lost', () => {
  const preferencesPath = mkdtempSync(join(tmpdir(), 'mt-glass-access-'))
  profiles.push(preferencesPath)
  const glass = { theme: 'liquid-glass', lightModeTheme: 'liquid-glass-light', darkModeTheme: 'liquid-glass' }
  const custom = { glassLightColor: '#112233', glassDarkColor: '#ddeeff', glassRefractionEnabled: true, glassDensity: 66 }
  const fallback = { theme: 'violet-diary', lightModeTheme: 'pine-ink', darkModeTheme: 'violet-diary' }
  writeFileSync(join(preferencesPath, 'preferences.json'), JSON.stringify({ ...glass, ...custom }))
  const preferences = new Preference({ preferencesPath })
  preferences.setThemeAccess(new Map(), false, true)
  expect(preferences.getAll()).toMatchObject({ ...fallback, ...custom })
  expect(preferences.update(glass).status).toBe('failed')
  expect(electron.ipcMain.emit).not.toHaveBeenCalled()
  preferences.setThemeAccess(new Map(), true)
  expect(preferences.getAll()).toMatchObject({ ...glass, ...custom })
  preferences.setThemeAccess(new Map(), false)
  expect(electron.ipcMain.emit).toHaveBeenLastCalledWith('broadcast-preferences-changed', expect.objectContaining(fallback))
  const restarted = new Preference({ preferencesPath })
  restarted.setThemeAccess(new Map(), true)
  expect(restarted.getAll()).toMatchObject({ ...fallback, ...custom })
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
