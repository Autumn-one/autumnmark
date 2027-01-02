import type { ObjectDirective } from 'vue'
import { isWarmPointer, trackProximity } from './proximity'

export type Prepare = () => void | Promise<unknown>
export interface ProximityPrewarm {
  prepare: Prepare
  distance: number
  /** Defaults to the parent, for example the popup containing a menu row. */
  scope?: HTMLElement
  /** Release only unused work. A primary press or click takes ownership. */
  cleanup?: () => void
}

// Only the current pointer target can own a pending timer. Once started, the
// resource (module, window, etc.) owns reuse and expiry, including during click.
let current: { target: HTMLElement; started: boolean; stop: () => void } | undefined

export function cancelIntent(target?: HTMLElement): void {
  if (!current || (target && current.target !== target)) return
  current.stop()
  current = undefined
}

export function prepareNow(prepare: Prepare): void {
  // A failed prediction must not suppress the ordinary click path.
  try { void prepare()?.catch(() => {}) } catch { /* best effort */ }
}

export function warmPointer(event: PointerEvent, prepare?: Prepare): void {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement) || !prepare) return
  if (!isWarmPointer(event)) return cancelIntent(target)
  const press = event.type === 'pointerdown'
  if (current?.target === target && (!press || current.started)) return
  cancelIntent()
  const listeners = new AbortController()
  const stop = () => cancelIntent(target)
  const options = { capture: true, signal: listeners.signal }
  const run = () => {
    if (current?.target !== target) return
    if (!target.isConnected || document.hidden || target.closest(':disabled, [aria-disabled="true"], [inert]')) return stop()
    current.started = true
    prepareNow(prepare)
  }
  const timer = press ? undefined : window.setTimeout(run, 30)
  current = { target, started: false, stop() { window.clearTimeout(timer); listeners.abort() } }
  target.addEventListener('pointerleave', stop, { signal: listeners.signal })
  for (const name of ['scroll', 'wheel', 'pointercancel', 'dragstart', 'keydown', 'visibilitychange']) {
    document.addEventListener(name, stop, options)
  }
  window.addEventListener('blur', stop, { signal: listeners.signal })
  if (press) run()
}

type Intent = Prepare | ProximityPrewarm
interface Binding {
  options: Intent
  start: Prepare
  commit?: () => void
  dispose?: () => void
}

const bindings = new WeakMap<HTMLElement, Binding>()
function pointer(event: PointerEvent) {
  const binding = bindings.get(event.currentTarget as HTMLElement)
  if (event.type === 'pointerdown' && isWarmPointer(event)) binding?.commit?.()
  warmPointer(event, binding?.start)
}

function proximityBinding(target: HTMLElement, options: ProximityPrewarm): Binding {
  const { prepare, distance, cleanup, scope = target.parentElement } = options
  if (!scope || !Number.isFinite(distance) || distance <= 0) return { options, start: prepare }
  let started = false
  let committed = false
  const commit = () => { committed = true }
  const start = () => {
    if (started) return
    started = true
    prepareNow(prepare)
  }
  const abandon = () => {
    cancelIntent(target)
    const unused = started && !committed
    started = committed = false
    if (unused && cleanup) prepareNow(cleanup)
  }
  const stop = trackProximity(scope, target, { distance, started: () => started, approach: start, abandon })
  const claimClick = () => { if (started) commit() }
  target.addEventListener('click', claimClick, true)
  return {
    options: { ...options },
    start,
    commit,
    dispose() {
      target.removeEventListener('click', claimClick, true)
      stop()
    }
  }
}

function bind(target: HTMLElement, value?: Intent) {
  const binding = bindings.get(target)
  const old = binding?.options
  if (old === value) return
  if (old && value && typeof old !== 'function' && typeof value !== 'function' &&
    old.prepare === value.prepare && old.distance === value.distance && old.scope === value.scope &&
    old.cleanup === value.cleanup) return
  cancelIntent(target)
  binding?.dispose?.()
  if (value) {
    bindings.set(target, typeof value === 'function' ? { options: value, start: value } : proximityBinding(target, value))
    // Ignore controls that appear under a stationary cursor.
    target.addEventListener('pointermove', pointer)
    target.addEventListener('pointerdown', pointer)
  } else {
    bindings.delete(target)
    target.removeEventListener('pointermove', pointer)
    target.removeEventListener('pointerdown', pointer)
  }
}

export const vPrewarm: ObjectDirective<HTMLElement, Intent | undefined> = {
  mounted: (target, binding) => bind(target, binding.value),
  updated: (target, binding) => bind(target, binding.value),
  beforeUnmount: target => bind(target)
}
