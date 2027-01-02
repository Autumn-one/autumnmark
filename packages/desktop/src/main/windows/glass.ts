import { app, BrowserWindow, dialog, ipcMain, nativeTheme, powerMonitor, screen } from 'electron'
import type { IpcMainInvokeEvent, WebContents } from 'electron'
import log from 'electron-log'
import { glassTheme } from 'common/theme'
import type { GlassStatus } from '@shared/types/ipc'
import type { UserPreferences } from '@shared/types/preferences'
import { resolveThemeBackground } from '../app/nativeTheme'
import { t } from '../i18n'
import { SystemBackdrop, type HostLayer } from './systemBackdrop'
import { hasGlassEngine, loadGlassEngine, type GlassEngine } from './glassEngine'

type Material = 'mica' | 'acrylic' | 'none'

const REBIND_DELAY_MS = 200
const RETRY_MS = [500, 1800]
const FIRST_FRAME_TIMEOUT_MS = 12000
const STABLE_FRAME_MS = 30000

// Codes shared with build/windows/glass/lib.rs. Older DLLs report -1 for all failures.
const engineFailure = new Map([
  [-1, 'render failure'], [-2, 'different graphics adapter'], [-3, 'unsupported display'],
  [-4, 'device removed'], [-5, 'engine stopped'], [-6, 'capture denied']
])

function monitorKey(win: BrowserWindow): string {
  const { id, scaleFactor, rotation, bounds } = screen.getDisplayMatching(win.getBounds())
  return [id, scaleFactor, rotation, bounds.x, bounds.y, bounds.width, bounds.height].join('/')
}

interface Surface {
  win: BrowserWindow
  settings: boolean
  host: HostLayer
  monitor?: string
  waiting?: { timer: ReturnType<typeof setTimeout>; moving: boolean }
  attempts: number
  fallback?: 'displayFallback' | 'windowFallback'
  supported: boolean
  normal: Material
  material: Material
  color: string
  frame?: { handle: bigint; started: number; ready: boolean }
  loaded: boolean
  preview?: boolean
  status?: GlassStatus
}

export function supportsBackdrop(custom: boolean): boolean {
  return custom && process.platform === 'win32' && Number(process.getSystemVersion().split('.')[2]) >= 22621
}

export class GlassWindows {
  private readonly windows = new Map<number, Surface>()
  private theme = ''
  private glass: ReturnType<typeof glassTheme>
  private density = 62
  private frost = 32
  private frostPreview?: { owner: Surface; value: number }
  private strength = 82
  private background = ''
  private engine?: GlassEngine
  private loading?: Promise<void>
  private refractionEnabled = false
  private failed = false
  private confirming = false
  private generation = 0
  private locked = false
  private sleeping = false
  private readonly system = new SystemBackdrop(() => this.updateAll())
  private stopping = false
  private poll?: ReturnType<typeof setInterval>

  constructor(
    private readonly isSettings: (sender: WebContents) => boolean,
    private readonly saveRefraction: (enabled: boolean) => void,
    private readonly canUseGlass: () => boolean
  ) {}

  private get enabled(): boolean {
    return this.refractionEnabled && !!this.glass && !this.failed
  }

  private get renderer(): GlassEngine {
    if (!this.engine) throw new Error('Glass engine unavailable')
    return this.engine
  }

  start(prefs: UserPreferences): void {
    this.refractionEnabled = prefs.glassRefractionEnabled === true
    this.refresh(prefs)
    ipcMain.handle('mt::glass::refraction', (event, enabled: unknown) => this.toggle(event, enabled))
    if (process.platform !== 'win32') return
    nativeTheme.on('updated', () => this.updateAll())
    powerMonitor.on('lock-screen', () => {
      this.locked = true
      this.updateAll()
    })
    powerMonitor.on('unlock-screen', () => {
      this.locked = false
      this.updateAll()
    })
    powerMonitor.on('suspend', () => {
      this.sleeping = true
      this.updateAll()
    })
    powerMonitor.on('resume', () => {
      this.sleeping = false
      this.updateAll()
    })
    const topology = () => {
      for (const surface of this.windows.values()) this.displayChanged(surface, 'topology')
    }
    screen.on('display-metrics-changed', topology)
    screen.on('display-added', topology)
    screen.on('display-removed', topology)
    app.on('child-process-gone', (_event, details) => {
      if (details.type !== 'GPU') return
      for (const surface of this.windows.values()) this.system.release(surface.host)
      this.system.reset(false)
      if (this.enabled) this.fail(new Error(details.reason))
      else this.updateAll()
    })
    app.on('before-quit', event => {
      this.generation++
      if (!event.defaultPrevented) {
        this.refractionEnabled = false
        this.updateAll()
      }
    })
    app.once('will-quit', () => {
      this.stopping = true
      this.generation++
      for (const id of this.windows.keys()) this.release(id)
      this.system.reset(true)
    })
  }

  refresh(prefs: UserPreferences): void {
    const themeChanged = this.theme !== prefs.theme
    if (themeChanged) this.generation++
    const wasDark = this.glass?.dark
    const previousFrost = this.currentFrost
    if (themeChanged || this.frost !== prefs.glassFrost) this.frostPreview = undefined
    this.theme = prefs.theme
    this.glass = this.canUseGlass() ? glassTheme(prefs.theme, prefs) : undefined
    this.density = prefs.glassDensity
    this.frost = prefs.glassFrost
    const lookChanged = this.strength !== prefs.glassRefraction || previousFrost !== this.currentFrost
    this.strength = prefs.glassRefraction
    this.background = resolveThemeBackground(prefs.theme, prefs.localThemes, prefs)
    if (this.enabled && this.engine) {
      if (lookChanged || themeChanged) this.applyLook()
      if (wasDark !== this.glass?.dark) {
        for (const surface of this.windows.values()) this.refreshDisplay(surface)
      }
    }
    this.updateAll()
  }

  track(win: BrowserWindow, kind: 'editor' | 'settings' | 'studio', supported: boolean): void {
    const id = win.id
    const surface: Surface = {
      win, supported, settings: kind === 'settings', attempts: 0, host: { failures: 0, availableAt: 0 },
      normal: kind === 'editor' && supported ? 'mica' : 'none',
      material: 'none', color: this.background, loaded: false
    }
    this.windows.set(id, surface)
    const update = () => {
      if (this.windows.has(id)) this.update(surface)
    }
    if (kind === 'editor') {
      win.webContents.ipc.on('mt::glass::preview', (event, preview: unknown) => {
        if (event.senderFrame !== win.webContents.mainFrame || typeof preview !== 'boolean') return
        if (preview && !this.canUseGlass()) return
        surface.preview = preview
        update()
      })
    } else if (surface.settings) {
      win.webContents.ipc.on('mt::glass::preview-frost', (event, value: unknown) => {
        if (event.senderFrame !== win.webContents.mainFrame || !this.isSettings(win.webContents)) return
        if (value === null) {
          this.endFrostPreview(surface)
          return
        }
        if (!surface.status?.adjustableFrost || !win.isVisible() || typeof value !== 'number' ||
          !Number.isInteger(value) || value < 0 || value > 100) return
        this.frostPreview = { owner: surface, value }
        this.updateFrost()
      })
    }
    win.webContents.on('did-finish-load', () => {
      surface.loaded = true
      surface.status = undefined
      update()
    })
    const unload = () => {
      surface.loaded = false
      surface.preview = false
      this.stopLayers(surface)
      if (!surface.settings) this.publishSettings()
    }
    win.webContents.on('render-process-gone', unload)
    win.webContents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
      if (mainFrame && !inPlace) unload()
    })
    win.on('show', update)
    win.on('hide', update)
    win.on('restore', update)
    win.on('minimize', update)
    win.on('enter-full-screen', update)
    win.on('leave-full-screen', update)
    win.on('move', () => this.displayChanged(surface, 'move'))
    win.on('moved', () => this.displayChanged(surface, 'moved'))
    win.on('resize', () => this.displayChanged(surface, 'move'))
    win.once('closed', () => this.release(id))
    update()
  }

  release(id: number): void {
    const surface = this.windows.get(id)
    if (!surface) return
    this.windows.delete(id)
    this.stopLayers(surface)
    if (!this.windows.size) this.generation++
    else if (!this.stopping) this.publishSettings()
  }

  private stopLayers(surface: Surface): void {
    this.cancelRecovery(surface)
    this.detach(surface)
    this.system.release(surface.host)
    this.endFrostPreview(surface)
  }

  private displayChanged(surface: Surface, event: 'move' | 'moved' | 'topology'): void {
    const { win } = surface
    if (!surface.monitor || win.isDestroyed()) return
    let key: string
    try {
      key = monitorKey(win)
    } catch (error) {
      this.recover(surface, 'display lookup', -1, error)
      return
    }
    if (surface.monitor !== key) {
      // A swap chain keeps the old monitor's final image until a new capture produces a frame.
      this.cancelRecovery(surface)
      this.detach(surface)
      this.system.release(surface.host)
      surface.monitor = key
      this.schedule(surface, REBIND_DELAY_MS, true)
    } else if (surface.waiting?.moving) {
      surface.waiting.timer.refresh()
    } else if (event !== 'move') {
      this.refreshDisplay(surface)
    }
  }

  private refreshDisplay(surface: Surface): void {
    const glass = this.glass
    if (!surface.frame || !glass || surface.win.isDestroyed()) return
    try {
      const result = this.renderer.refresh(surface.frame.handle, glass.dark)
      if (result < 0) this.recover(surface, 'refresh', result)
    } catch (error) {
      this.recover(surface, 'refresh', -1, error)
    }
  }

  private blocked(surface: Surface): GlassStatus['reason'] {
    if (!surface.supported) return 'unsupported'
    if (nativeTheme.prefersReducedTransparency || nativeTheme.shouldUseHighContrastColors || nativeTheme.inForcedColorsMode) return 'system'
    if (this.locked || this.sleeping || surface.win.isFullScreen()) return 'paused'
  }

  private async toggle(event: IpcMainInvokeEvent, enabled: unknown): Promise<void> {
    const { sender, senderFrame } = event
    const win = BrowserWindow.fromWebContents(sender)
    const surface = win && this.windows.get(win.id)
    if (typeof enabled !== 'boolean' || !senderFrame || senderFrame !== sender.mainFrame ||
      !surface || !this.isSettings(sender) || !this.glass) throw new Error('invalidRequest')
    if (!enabled) {
      this.generation++
      this.refractionEnabled = false
      this.failed = false
      this.updateAll()
      this.saveRefraction(false)
      return
    }
    if (this.confirming || this.blocked(surface) || !win.isVisible() || !win.isFocused() || !hasGlassEngine()) return
    if (!this.refractionEnabled) {
      const generation = this.generation
      this.confirming = true
      try {
        const { response } = await dialog.showMessageBox(win, {
          type: 'question', title: t('glass.enable'), message: t('glass.enable'), detail: t('glass.consent'),
          buttons: [t('common.cancel'), t('glass.enable')], defaultId: 0, cancelId: 0, noLink: true
        })
        if (response !== 1 || generation !== this.generation || win.isDestroyed() || !win.isVisible() ||
          sender.isDestroyed() || sender.mainFrame !== senderFrame || !this.isSettings(sender) || this.blocked(surface)) return
        this.saveRefraction(true)
        this.refractionEnabled = true
      } finally {
        this.confirming = false
      }
    }
    this.failed = false
    for (const item of this.windows.values()) {
      if (item.fallback) this.cancelRecovery(item)
    }
    if (this.engine) this.applyLook()
    this.updateAll()
    await this.loading
  }

  private async loadEngine(): Promise<void> {
    try {
      this.engine = await loadGlassEngine()
    } catch (error) {
      if (this.enabled && !this.stopping) this.fail(error)
      return
    } finally {
      this.loading = undefined
    }
    // The applied theme, strength and visible windows may all have changed during the load.
    if (!this.enabled || this.stopping) return
    this.applyLook()
    this.updateAll()
  }

  private get currentFrost(): number {
    return this.frostPreview?.value ?? this.frost
  }

  private endFrostPreview(surface: Surface): void {
    if (this.frostPreview?.owner !== surface) return
    this.frostPreview = undefined
    this.updateFrost()
  }

  // A drag only changes existing brushes. Loading an engine or attaching a window requires the normal update path.
  private updateFrost(): void {
    if (this.enabled && this.engine) this.applyLook()
    for (const surface of this.windows.values()) this.system.setFrost(surface.host, this.currentFrost)
  }

  private applyLook(): void {
    try {
      const result = this.renderer.look(this.strength, this.currentFrost)
      if (result < 0) throw new Error('Invalid glass parameters')
    } catch (error) {
      this.fail(error)
    }
  }

  private fail(error: unknown): void {
    log.warn('Glass refraction stopped', error)
    this.generation++
    this.failed = true
    this.updateAll()
  }

  private detach(surface: Surface): void {
    const frame = surface.frame
    if (!frame) return
    surface.frame = undefined
    this.system.afterRefraction(surface.host)
    try {
      const result = this.renderer.detach(frame.handle)
      if (result < 0) log.warn('Glass detach failed')
    } catch (error) {
      log.warn('Glass detach failed', error)
    }
    if (![...this.windows.values()].some(item => item.frame)) {
      clearInterval(this.poll)
      this.poll = undefined
    }
  }

  private cancelRecovery(surface: Surface): void {
    clearTimeout(surface.waiting?.timer)
    surface.waiting = undefined
    surface.monitor = undefined
    surface.fallback = undefined
    surface.attempts = 0
  }

  private schedule(surface: Surface, delay: number, moving: boolean): void {
    clearTimeout(surface.waiting?.timer)
    const timer = setTimeout(() => {
      if (surface.waiting?.timer !== timer) return
      surface.waiting = undefined
      this.update(surface)
    }, delay)
    surface.waiting = { timer, moving }
    this.update(surface)
  }

  private recover(surface: Surface, operation: string, code: number, error?: unknown): void {
    const reason = engineFailure.get(code) ?? 'native failure'
    log.warn(`[glass ${surface.win.id}] ${operation}: ${reason} (${code}), attempt ${surface.attempts + 1}`, error ?? '')
    this.detach(surface)
    if (code === -4 || code === -6) {
      this.fail(new Error(reason))
      return
    }
    const delay = RETRY_MS[surface.attempts]
    if (code === -2 || code === -3) {
      surface.fallback = 'displayFallback'
    } else if (delay !== undefined) {
      surface.attempts++
      this.schedule(surface, delay, false)
      return
    } else {
      surface.fallback = 'windowFallback'
    }
    this.update(surface)
  }

  // Attach queues work on the render thread. Only a presented frame proves that capture started.
  private checkFrames(): void {
    const now = Date.now()
    for (const item of this.windows.values()) {
      const { frame, win } = item
      if (!frame || win.isDestroyed()) continue
      let result: number
      try {
        result = this.renderer.state(frame.handle)
      } catch (error) {
        this.recover(item, 'state', -1, error)
        continue
      }
      if (result < 0) {
        this.recover(item, 'render', result)
        continue
      }
      if (result === 0) {
        // The engine defers its first frame while another window completely covers this one.
        if (frame.ready || !win.isFocused()) frame.started = now
        if (frame.ready) {
          frame.ready = false
          this.publish(item)
        }
        if (now - frame.started > FIRST_FRAME_TIMEOUT_MS) this.recover(item, 'first frame timeout', -1)
      } else if (!frame.ready) {
        frame.ready = true
        frame.started = now
        this.publish(item)
      } else if (now - frame.started >= STABLE_FRAME_MS) {
        item.attempts = 0
      }
    }
  }

  private updateAll(): void {
    for (const surface of this.windows.values()) this.update(surface)
  }

  private material(surface: Surface, next: Material): void {
    if (surface.material !== next) {
      surface.win.setBackgroundMaterial(next)
      surface.material = next
      // Electron resets the WebContents background to white on 'none'.
      surface.color = ''
    }
    if (next === 'none' && surface.color !== this.background) {
      surface.win.setBackgroundColor(this.background)
      surface.color = this.background
    }
  }

  private update(surface: Surface): void {
    const { win } = surface
    if (this.stopping || win.isDestroyed() || this.windows.get(win.id) !== surface) return
    if (!this.canUseGlass()) surface.preview = false
    const glass = this.glass
    const active = (!!glass || !!surface.preview) && !this.blocked(surface)
    const visible = active && surface.loaded && win.isVisible() && !win.isMinimized()
    if (!visible) this.endFrostPreview(surface)
    // A preview can use a system backdrop, but cannot start a capture session.
    const requested = visible && !!glass && this.enabled
    if (requested && !this.engine && !this.loading && hasGlassEngine()) {
      this.loading = this.loadEngine()
    }
    if (!requested) this.cancelRecovery(surface)
    const capture = requested && !!this.engine && !surface.waiting && !surface.fallback
    if (!capture) this.detach(surface)
    if (!visible || capture || surface.waiting) this.system.release(surface.host)

    try {
      if (capture) {
        this.material(surface, 'mica')
        if (!surface.frame) {
          surface.monitor = monitorKey(win)
          const handle = win.getNativeWindowHandle().readBigInt64LE()
          surface.frame = { handle, started: Date.now(), ready: false }
          const result = this.renderer.attach(handle, glass.dark)
          if (result < 0) {
            this.recover(surface, 'attach', result)
            return
          }
          this.poll ??= setInterval(() => this.checkFrames(), 500)
        }
      } else {
        if (visible && !surface.waiting) {
          this.system.prepare(surface.host, win, () => this.update(surface))
          this.system.setFrost(surface.host, this.currentFrost)
        }
        const systemMaterial = surface.host.handle === undefined ? 'acrylic' : 'mica'
        this.material(surface, active ? systemMaterial : surface.normal)
      }
    } catch (error) {
      if (capture) {
        this.recover(surface, 'attach', -1, error)
        return
      }
      log.warn('System backdrop unavailable', error)
      this.system.release(surface.host)
      surface.supported = false
      surface.normal = 'none'
      this.material(surface, 'none')
    }
    this.publish(surface)
    if (!surface.settings) this.publishSettings()
  }

  private publishSettings(): void {
    for (const item of this.windows.values()) {
      if (item.settings) this.publish(item)
    }
  }

  private recovery(): GlassStatus['recovery'] {
    let retrying = false
    for (const item of this.windows.values()) {
      if (item.fallback) return item.fallback
      if (item.waiting && !item.waiting.moving) retrying = true
    }
    if (retrying) return 'reconnecting'
  }

  private publish(surface: Surface): void {
    const { win, frame } = surface
    if (!surface.loaded || win.isDestroyed() || win.webContents.isDestroyed()) return
    const showGlass = !!this.glass || !!surface.preview
    if (!showGlass && !surface.status) return
    const reason = this.blocked(surface)
    let material: GlassStatus['surface'] = 'solid'
    if (showGlass && !reason) {
      if (frame) material = frame.ready ? 'refraction' : 'starting'
      else material = surface.host.handle !== undefined ? 'host' : 'acrylic'
    }
    const status: GlassStatus = {
      surface: material,
      reason: reason ?? (this.failed ? 'failed' : !hasGlassEngine() ? 'unavailable' : undefined),
      recovery: surface.settings && this.enabled ? this.recovery() : undefined,
      enabled: this.enabled && !!this.engine,
      adjustableFrost: frame ? this.engine?.adjustableFrost : typeof surface.host.frost === 'number',
      density: this.density
    }
    if (JSON.stringify(status) !== JSON.stringify(surface.status)) win.webContents.send('mt::glass::status', status)
    surface.status = showGlass ? status : undefined
  }
}
