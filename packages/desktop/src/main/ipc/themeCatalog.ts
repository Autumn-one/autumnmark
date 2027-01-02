import type { StargazerService } from './githubStargazer'
import { registerThemePlugins } from './themePlugins'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { app as electron, BrowserWindow, ipcMain, nativeTheme, net, type WebContents } from 'electron'
import { isCatalogThemeId, localThemeList, themeSelectionPatch, type LocalTheme } from '@shared/localTheme'
import type Accessor from '../app/accessor'
import { WindowType } from '../windows/base'
import { requireModelWindow } from './aiModels'
import { ThemeCatalogDownload } from './themeCatalogDownload'
import { FeaturedThemes } from './featuredThemes'

export const registerThemeCatalog = (app: Accessor, access: StargazerService): void => {
  const plugins = registerThemePlugins(app, access)
  const { donations } = app.preferences
  const featured = new FeaturedThemes(
    path.join(app.paths.userDataPath, 'featured-themes'),
    (url, options) => net.fetch(url, options),
    electron.isPackaged ? undefined : path.join(electron.getAppPath(), 'src/renderer/src'),
    (id, revision, updated) => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.webContents.isDestroyed()) {
          window.webContents.send('mt::theme::featured-updated', id, revision, updated)
        }
      }
    }
  )
  ipcMain.handle('mt::theme::featured-status', (event, refresh: boolean) => {
    requireModelWindow(app, event, WindowType.EDITOR, WindowType.SETTINGS, WindowType.STUDIO)
    return featured.status(refresh === true)
  })
  ipcMain.handle('mt::theme::featured-pack', (event, id: string, revision?: number) => {
    requireModelWindow(app, event, WindowType.EDITOR, WindowType.SETTINGS, WindowType.STUDIO)
    if (plugins.has(id)) {
      access.requireInstalled()
      return plugins.pack(id)
    }
    donations.requireBase(id)
    return featured.load(id, revision)
  })
  ipcMain.handle('mt::theme::featured-track', (event, id: string, name: string) => {
    requireModelWindow(app, event, WindowType.EDITOR, WindowType.SETTINGS, WindowType.STUDIO)
    if (plugins.has(id)) {
      access.requireInstalled()
      return plugins.sound(id, name)
    }
    donations.requireBase(id)
    return featured.track(id, name)
  })

  const catalog = new ThemeCatalogDownload(
    path.join(app.paths.userDataPath, 'theme-catalog-autumnmark-theme.json'),
    MARKTEXT_VERSION,
    (url, options) => net.fetch(url, options),
    donations
  )

  let owner: WebContents | undefined
  ipcMain.handle('mt::theme::claim-audio', event => {
    requireModelWindow(app, event, WindowType.EDITOR, WindowType.SETTINGS, WindowType.STUDIO)
    if (!BrowserWindow.fromWebContents(event.sender)?.isFocused()) return false
    if (owner && !owner.isDestroyed() && owner !== event.sender) owner.send('mt::theme::silence')
    owner = event.sender
    return true
  })

  ipcMain.handle('mt::theme::catalog', async(event, refresh: unknown) => {
    requireModelWindow(app, event, WindowType.SETTINGS, WindowType.EDITOR)
    const guard = await access.authorizeDownload()
    const snapshot = await catalog.list(refresh === true)
    guard()
    return snapshot
  })

  const findRelease = async(id: unknown, revision: unknown, requireFresh = false) => {
    if (!isCatalogThemeId(id)) throw new Error('Invalid theme request')
    const snapshot = await catalog.list(false)
    if (requireFresh && snapshot.status !== 'ready') throw new Error('Theme catalog unavailable')
    const entry = snapshot.themes.find(item => item.id === id && item.revision === revision && item.compatible)
    if (!entry) throw new Error('Theme version unavailable')
    donations.requireCatalog(entry)
    return entry
  }

  ipcMain.handle('mt::theme::sounds', async(event, id: unknown, revision: unknown) => {
    requireModelWindow(app, event, WindowType.SETTINGS, WindowType.EDITOR)
    const guard = await access.authorizeDownload()
    const entry = await findRelease(id, revision)
    guard()
    const sounds = await catalog.soundPack(entry)
    guard()
    return sounds
  })

  ipcMain.handle('mt::theme::preview', async(event, id: unknown, revision: unknown) => {
    requireModelWindow(app, event, WindowType.SETTINGS)
    const guard = await access.authorizeDownload()
    const entry = await findRelease(id, revision)
    guard()
    const pack = await catalog.download(entry)
    guard()
    return pack
  })

  ipcMain.handle('mt::theme::install', async(event, id: unknown, revision: unknown, apply: unknown) => {
    const source = requireModelWindow(app, event, WindowType.SETTINGS, WindowType.EDITOR)
    const editor = source === WindowType.EDITOR
    if (typeof apply !== 'boolean' || (editor && apply)) throw new Error('Invalid theme request')
    const guard = await access.authorizeDownload()
    const entry = await findRelease(id, revision, editor)
    guard()
    const installedBeforeDownload = localThemeList(app.preferences.getAll().localThemes)
      .find(item => item.catalog?.id === entry.id)
    const downloaded = (installedBeforeDownload?.catalog?.revision ?? 0) < entry.revision
      ? await catalog.download(entry)
      : undefined

    guard()
    // Re-read after the download because another request or Studio may have saved themes meanwhile.
    const prefs = app.preferences.getAll()
    const library = localThemeList(prefs.localThemes)
    const existing = library.find(item => item.catalog?.id === entry.id)
    if (existing && existing.base !== entry.base) throw new Error('Theme base changed')
    const replacement: LocalTheme | undefined = downloaded && (existing?.catalog?.revision ?? 0) < entry.revision
      ? {
        version: downloaded.version,
        id: existing?.id ?? `local:${entry.base}:${randomUUID()}`,
        name: entry.name,
        base: entry.base,
        ...(downloaded.experience ? { experience: downloaded.experience } : {}),
        ...(downloaded.soundPack ? { soundPack: downloaded.soundPack } : {}),
        values: downloaded.values,
        css: downloaded.css,
        catalog: {
          id: entry.id, revision: entry.revision,
          ...(entry.donationOnly !== undefined ? { donationOnly: entry.donationOnly } : {})
        }
      }
      : undefined
    const theme = replacement ?? existing
    if (!theme) throw new Error('Theme version unavailable')
    donations.requireCatalog(entry, theme.experience)
    if (replacement || apply) {
      const result = app.preferences.update({
        ...(replacement ? { localThemes: [...library.filter(item => item.id !== theme.id), theme] } : {}),
        ...(apply ? themeSelectionPatch(prefs, theme.id, nativeTheme.shouldUseDarkColors) : {})
      }, entry)
      if (result.status !== 'persisted') return null
    }
    return app.preferences.getAll()
  })
}
