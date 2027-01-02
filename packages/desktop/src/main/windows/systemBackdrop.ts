import type { BrowserWindow } from 'electron'
import log from 'electron-log'
import { hasGlassEngine, loadHostBackdrop, type HostBackdrop } from './glassEngine'

export interface HostLayer {
  handle?: bigint
  frost?: number | null
  timer?: ReturnType<typeof setTimeout>
  failures: number
  availableAt: number
}

// A queued rf-glass detach can still own the non-topmost composition target for a few frames.
const SLOT_DELAY_MS = 80
const MAX_ATTEMPTS = 15

export class SystemBackdrop {
  private api?: HostBackdrop
  private loadStarted = false
  private stopped = false

  constructor(private readonly redraw: () => void) {}

  private load(): void {
    if (this.loadStarted || this.stopped || !hasGlassEngine()) return
    this.loadStarted = true
    void loadHostBackdrop().then(api => {
      if (this.stopped) return
      this.api = api
      this.redraw()
    }).catch(error => log.warn('Host backdrop unavailable, using Acrylic', error))
  }

  prepare(layer: HostLayer, win: BrowserWindow, update: () => void): void {
    if (this.stopped || layer.handle !== undefined || layer.timer || layer.failures >= MAX_ATTEMPTS) return
    if (!this.api) {
      this.load()
      return
    }
    const delay = layer.availableAt - Date.now()
    if (delay > 0) {
      this.wait(layer, delay, update)
      return
    }
    try {
      const handle = win.getNativeWindowHandle().readBigInt64LE()
      const result = this.api.attach(handle)
      if (result < 0) throw new Error('HRESULT 0x' + (result >>> 0).toString(16))
      layer.handle = handle
      layer.failures = 0
    } catch (error) {
      layer.failures++
      if (layer.failures === MAX_ATTEMPTS) {
        log.warn(`[glass ${win.id}] Host target unavailable, using Acrylic`, error)
        return
      }
      this.wait(layer, SLOT_DELAY_MS, update)
    }
  }

  private wait(layer: HostLayer, delay: number, update: () => void): void {
    layer.timer = setTimeout(() => {
      layer.timer = undefined
      update()
    }, delay)
  }

  setFrost(layer: HostLayer, value: number): void {
    if (layer.handle === undefined || !this.api?.frost || layer.frost === null || layer.frost === value) return
    try {
      const result = this.api.frost(layer.handle, value)
      if (result < 0) throw new Error('HRESULT 0x' + (result >>> 0).toString(16))
      layer.frost = value
    } catch (error) {
      // Leave the original system brush intact and retry only on the next attachment.
      layer.frost = null
      log.warn('Host backdrop blur unavailable', error)
    }
  }

  release(layer: HostLayer): void {
    clearTimeout(layer.timer)
    layer.timer = undefined
    layer.failures = 0
    if (layer.handle === undefined) return
    const handle = layer.handle
    layer.handle = undefined
    layer.frost = undefined
    try {
      const result = this.api?.detach(handle)
      if (result) log.warn('Host backdrop detach failed', result)
    } catch (error) {
      log.warn('Host backdrop detach failed', error)
    }
  }

  afterRefraction(layer: HostLayer): void {
    layer.availableAt = Date.now() + SLOT_DELAY_MS
  }

  reset(shutdown: boolean): void {
    this.stopped = shutdown
    try {
      const result = this.api?.reset(shutdown)
      if (result) log.warn('Host backdrop reset failed', result)
    } catch (error) {
      log.warn('Host backdrop reset failed', error)
    }
  }
}
