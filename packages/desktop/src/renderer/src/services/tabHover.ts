import { recordTabHover } from './tabSwitchPerf'
import { onDocumentCacheCleanup } from './editorDocumentCache'
import { hasTabPress } from './tabPress'

const START_MS = 30
const RENDER_MS = 75
const GRACE_MS = 250
export const HOVER_SLICE_MS = 4
export const HOVER_BUILD_LIMIT_MS = 20

export interface TabHover {
  paneId?: string
  signal: AbortSignal
  readonly resourceSignal: AbortSignal
  readonly pressing: boolean
  claimed: boolean
  ready: boolean
  whenStable: (work: () => void) => void
}

type Handler = (id: string, hover: TabHover) => void
const handlers = new Set<Handler>()
let current: Hover | undefined
let lastMiss = -Infinity
export let isTabDragging = false

export function isTabNavigationKey(event: Event): boolean {
  if (!(event instanceof KeyboardEvent) || !(event.ctrlKey || event.metaKey || event.altKey)) return false
  return ['Control', 'Meta', 'Alt', 'Shift', 'Tab', 'PageUp', 'PageDown', '[', ']'].includes(event.key) ||
    event.code === 'BracketLeft' || event.code === 'BracketRight' || /^Digit[0-9]$/.test(event.code)
}

onDocumentCacheCleanup(id => {
  if (current?.id === id) cancelTabHover()
})

class Hover implements TabHover {
  private readonly work = new AbortController()
  private readonly listeners = new AbortController()
  private readonly startTimer: ReturnType<typeof setTimeout>
  private renderTimer: ReturnType<typeof setTimeout>
  private resources = new AbortController()
  private expiry?: ReturnType<typeof setTimeout>
  private render?: () => void
  private stable = false
  private started = false
  claimed = false
  ready = false
  readonly signal = this.work.signal

  get resourceSignal(): AbortSignal { return this.resources.signal }

  get pressing(): boolean {
    return this.claimed && this.paneId !== undefined && hasTabPress(this.paneId, this.id)
  }

  private runStable = () => {
    this.stable = true
    const render = this.render
    this.render = undefined
    render?.()
  }

  constructor(readonly id: string, readonly paneId?: string) {
    this.signal.addEventListener('abort', () => this.resources.abort(), { once: true })
    const options = { capture: true, passive: true, signal: this.listeners.signal }
    document.addEventListener('keydown', event => {
      if (!isTabNavigationKey(event)) cancelTabHover()
    }, options)
    for (const name of ['beforeinput', 'compositionstart', 'wheel', 'pointercancel', 'visibilitychange']) {
      document.addEventListener(name, cancelTabHover, options)
    }
    window.addEventListener('blur', cancelTabHover, { signal: this.listeners.signal })
    window.addEventListener('pointerdown', event => {
      const tab = event.target instanceof Element ? event.target.closest<HTMLElement>('.editor-tabs li[data-id], .opened-file[data-id]') : null
      const pane = tab?.closest<HTMLElement>('[data-pane-id]')?.dataset.paneId
      // PRESS_TAB runs after capture and transfers the work to the press cancellation signal.
      if (tab?.dataset.id !== id || (paneId && pane !== paneId) || event.button > 0 ||
        event.isPrimary === false || (event.pointerType && event.pointerType !== 'mouse') ||
        (event.target instanceof Element && event.target.closest('button'))) cancelTabHover()
    }, options)

    const backoff = performance.now() - lastMiss < GRACE_MS ? RENDER_MS : 0
    this.startTimer = setTimeout(() => {
      this.started = true
      recordTabHover('started', id)
      for (const handler of handlers) handler(id, this)
    }, START_MS + backoff)
    this.renderTimer = setTimeout(this.runStable, RENDER_MS + backoff)
  }

  whenStable(work: () => void): void {
    if ((this !== current && !this.pressing) || this.signal.aborted || this.expiry !== undefined) return
    if (this.stable) work()
    else this.render = work
  }

  leave(): void {
    if (this.expiry !== undefined) return
    this.resources.abort()
    if (!this.ready) {
      cancelTabHover()
      return
    }
    clearTimeout(this.renderTimer)
    this.expiry = setTimeout(cancelTabHover, GRACE_MS)
  }

  resume(): void {
    if (this.expiry === undefined) return
    clearTimeout(this.expiry)
    this.expiry = undefined
    this.resources = new AbortController()
    if (!this.stable) this.renderTimer = setTimeout(this.runStable, RENDER_MS)
  }

  finish(claimed: boolean, press?: AbortSignal): void {
    this.listeners.abort()
    clearTimeout(this.startTimer)
    clearTimeout(this.renderTimer)
    clearTimeout(this.expiry)
    this.claimed = claimed
    if (claimed) {
      lastMiss = -Infinity
      if (press) {
        press.addEventListener('abort', () => this.work.abort(), { once: true })
        this.runStable()
      }
    } else {
      if (this.started) {
        lastMiss = performance.now()
        recordTabHover('cancelled', this.id)
      }
      this.work.abort()
    }
    this.render = undefined
  }
}

export function onTabHover(handler: Handler): () => void {
  handlers.add(handler)
  return () => {
    handlers.delete(handler)
    if (!handlers.size) {
      cancelTabHover()
      lastMiss = -Infinity
    }
  }
}

export function notifyTabHover(id: string, paneId?: string): void {
  if (isTabDragging || !handlers.size || document.hidden) return
  if (current?.id === id && current.paneId === paneId) {
    current.resume()
    return
  }
  cancelTabHover()
  current = new Hover(id, paneId)
}

export function enterTabHover(event: PointerEvent, id: string, paneId: string | undefined, selected: boolean): void {
  if (event.target instanceof Element && event.target.closest('button')) return
  if (event.pointerType !== 'mouse' || event.buttons || event.altKey || event.ctrlKey || event.metaKey ||
    event.shiftKey || !paneId || selected) {
    cancelTabHover()
    return
  }
  notifyTabHover(id, paneId)
}

export function leaveTabHover(id: string): void {
  if (current?.id === id) current.leave()
}

export function cancelTabHover(): void {
  const hover = current
  current = undefined
  hover?.finish(false)
}

export function claimTabHover(paneId: string, id: string, press?: AbortSignal): void {
  const hover = current
  if (!hover) return
  current = undefined
  hover.finish(hover.id === id && hover.paneId === paneId, press)
}

export function setHoverDragging(value: boolean): void {
  isTabDragging = value
  if (value) cancelTabHover()
}

export function hoverInPane(paneId?: string): boolean {
  return !!current && current.paneId === paneId
}
