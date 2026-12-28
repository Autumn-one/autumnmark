import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { app, BrowserWindow, ipcMain, nativeTheme, net, protocol, type IpcMainInvokeEvent } from 'electron'
import { themeBaseId } from 'common/theme'
import { getNativeThemeSource, resolveThemeBackground } from '../app/nativeTheme'
import { onInternalChannel } from '../utils/internalIpc'
import { bundledBases } from '@shared/localTheme'
import { pluginId, setThemePlugins, type PluginState } from '@shared/themePlugin'
import type Accessor from '../app/accessor'
import { WindowType } from '../windows/base'
import { requireModelWindow } from './aiModels'
import type { StargazerService } from './githubStargazer'
import { PluginStore } from './pluginStore'

const scheme = 'am-theme'

function page(script: string) {
  const nonce = randomBytes(18).toString('base64')
  const policy = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'; object-src 'none'; sandbox allow-scripts`
  // No page script runs until the embedding pane supplies its own private port.
  const html = `<!doctype html><meta charset="utf-8"><style>html,body{background:transparent!important;margin:0;overflow:hidden}</style>
    <div id="gallery"></div><script nonce="${nonce}">
    addEventListener('message', event => {
      if(event.source !== parent || !event.ports[0] || !event.data || event.data.api !== 1) return
      const port = event.ports[0]
      const send = (type, value) => port.postMessage({type,value})
      window.themePlugin = {...event.data, send, listen(fn) { port.onmessage = e => fn(e.data) }}
      const tag = document.createElement('script')
      tag.nonce = '${nonce}'
      tag.textContent = ${JSON.stringify(script).replaceAll('<', '\\u003c')}
      document.body.append(tag)
    }, {once:true})
    </script>`
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
    'Content-Security-Policy': policy, 'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), display-capture=(), clipboard-read=(), clipboard-write=()',
    'X-Content-Type-Options': 'nosniff'
  } })
}

export function registerThemePlugins(accessor: Accessor, access: StargazerService) {
  const { donations } = accessor.preferences
  const store = new PluginStore(path.join(accessor.paths.userDataPath, 'theme-plugins'), MARKTEXT_VERSION,
    (url, init) => net.fetch(url, init), donations)
  const installedIds = () => new Map(store.list().map(plugin => [plugin.id, plugin.dark]))
  // Hide protected selections during asynchronous keychain restore without overwriting them.
  accessor.preferences.setThemeAccess(installedIds(), false, true)
  let allowed: boolean | undefined
  const tones = new Map<string, boolean>()
  const snapshot = (): PluginState => {
    const prefs = accessor.preferences.getAll()
    const darkBase = themeBaseId(prefs.darkModeTheme)
    const ids = new Set([themeBaseId(prefs.theme), themeBaseId(prefs.lightModeTheme), darkBase])
    const installed = allowed
      ? store.list().filter(item => !donations.blocked('plugin', item.id, item.donationOnly))
      : []
    for (const item of installed) tones.set(item.id, item.dark)
    if (Array.isArray(prefs.localThemes)) {
      for (const local of prefs.localThemes) {
        if (local?.base) ids.add(local.base)
        if (local?.experience) ids.add(local.experience)
      }
    }
    const missing = [...ids].filter(id => pluginId(id) && !bundledBases.includes(id) && !store.has(id))
      .map(id => ({ id, dark: tones.get(id) ?? id === darkBase }))
    return { installed, missing }
  }
  let state = snapshot()
  setThemePlugins(state)
  function publish(next: PluginState) {
    state = next
    setThemePlugins(state)
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.webContents.isDestroyed()) win.webContents.send('mt::theme::plugins-changed', state)
    }
  }
  const refreshAccess = (): void => {
    if (allowed === undefined) return
    const previous = state.installed
    publish(snapshot())
    accessor.preferences.setThemeAccess(installedIds(), allowed)
    const visible = new Set(state.installed.map(plugin => plugin.id))
    const revoked = previous.filter(plugin => !visible.has(plugin.id))
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.webContents.isDestroyed()) continue
      for (const plugin of revoked) win.webContents.send('mt::theme::featured-updated', plugin.id, 0, true)
    }
  }
  const synchronize = (): void => {
    const enabled = access.canUseInstalled()
    if (enabled === allowed) return
    if (allowed === undefined && !enabled && access.getState().phase === 'checking') return
    allowed = enabled
    refreshAccess()
  }
  access.onAccessChange(synchronize)
  donations.onChange = refreshAccess
  void app.whenReady().then(async() => {
    await access.initialize()
    synchronize()
  })
  onInternalChannel('broadcast-preferences-changed', (change: Record<string, unknown>) => {
    if (!['theme', 'lightModeTheme', 'darkModeTheme', 'localThemes'].some(key => key in change)) return
    const next = snapshot()
    if (JSON.stringify(next.missing) !== JSON.stringify(state.missing)) publish(next)
  })
  ipcMain.on('mt::theme::plugins', event => {
    event.returnValue = event.senderFrame === event.sender.mainFrame ? state : null
  })
  const requireThemePicker = (event: IpcMainInvokeEvent) => requireModelWindow(accessor, event, WindowType.SETTINGS, WindowType.EDITOR)
  ipcMain.handle('mt::theme::plugin-list', async event => {
    requireThemePicker(event)
    const guard = await access.authorizeDownload()
    const catalog = await store.catalog()
    guard()
    return catalog
  })
  ipcMain.handle('mt::theme::plugin-preview', async(event, id: string, revision: number) => {
    requireThemePicker(event)
    if (store.hasRevision(id, revision)) {
      access.requireInstalled()
      return store.preview(id, revision)
    }
    const guard = await access.authorizeDownload()
    const preview = await store.preview(id, revision)
    guard()
    return preview
  })
  function updateWindows() {
    const prefs = accessor.preferences.getAll()
    nativeTheme.themeSource = getNativeThemeSource(prefs)
    const background = resolveThemeBackground(prefs.theme, prefs.localThemes)
    for (const window of accessor.windowManager.windows.values()) window.setThemeBackgroundColor(background)
  }
  async function change(id: string, revision?: number) {
    const guard = revision !== undefined ? await access.authorizeDownload() : undefined
    await store.change(id, revision, guard)
    guard?.()
    refreshAccess()
    updateWindows()
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.webContents.isDestroyed()) continue
      win.webContents.send('mt::theme::featured-updated', id, revision ?? 0, true)
    }
  }
  ipcMain.handle('mt::theme::plugin-install', (event, id: string, revision: number) => {
    requireThemePicker(event)
    if (!Number.isSafeInteger(revision)) throw new Error('Invalid plugin revision')
    return change(id, revision)
  })
  ipcMain.handle('mt::theme::plugin-remove', (event, id: string) => {
    requireModelWindow(accessor, event, WindowType.SETTINGS)
    return change(id)
  })
  app.on('web-contents-created', (_, contents) => {
    contents.on('will-frame-navigate', event => {
      if (event.frame?.url.startsWith(scheme + ':') || event.initiator?.url.startsWith(scheme + ':') ||
        (event.isMainFrame && event.url.startsWith(scheme + ':'))) event.preventDefault()
    })
  })
  void app.whenReady().then(() => {
    protocol.handle(scheme, async request => {
      const match = /^am-theme:\/\/effects\/([a-z0-9-]+)\/(\d+)$/.exec(request.url)
      if (match && request.method === 'GET') {
        try {
          access.requireInstalled()
          const source = await store.script(match[1], Number(match[2]))
          access.requireInstalled()
          donations.requirePlugin({ id: match[1] })
          return page(source)
        } catch {
          return new Response(null, { status: 410 })
        }
      }
      return new Response(null, { status: 404 })
    })
  })
  return store
}
