import type { ObjectDirective } from 'vue'
import { isMac } from './util'
import './assets/styles/tooltip.css'

type TooltipValue = string | boolean | null | undefined
const hoverDelay = isMac ? 1500 : 500
const hints = new WeakMap<HTMLElement, { text: string; top: boolean }>()

// Each renderer owns one pending or visible hint, including controls in teleports.
interface ActiveHint {
  target: HTMLElement
  timer: number
  listeners: AbortController
  popover?: HTMLElement
}
let active: ActiveHint | undefined

function dismiss() {
  if (!active) return
  window.clearTimeout(active.timer)
  active.listeners.abort()
  active.popover?.remove()
  active = undefined
}

function show() {
  if (!active) return
  const { target } = active
  const hint = hints.get(target)
  if (!hint || !target.isConnected || !target.matches(':hover') || target.matches('select:open')) {
    dismiss()
    return
  }
  const popover = document.createElement('div')
  popover.className = 'mt-icon-tooltip'
  popover.popover = 'manual'
  popover.role = 'tooltip'
  popover.textContent = hint.text
  popover.classList.toggle('above', hint.top)
  document.body.append(popover)
  popover.showPopover({ source: target })
  active.popover = popover
}

function schedule(target: HTMLElement) {
  dismiss()
  const listeners = new AbortController()
  const options = { capture: true, signal: listeners.signal }
  window.addEventListener('pointerdown', dismiss, options)
  window.addEventListener('keydown', dismiss, options)
  window.addEventListener('scroll', event => {
    if (event.target instanceof Node && event.target.contains(target)) dismiss()
  }, options)
  window.addEventListener('blur', dismiss, { signal: listeners.signal })
  active = { target, listeners, timer: window.setTimeout(show, hoverDelay) }
}

function enter(event: PointerEvent) {
  const target = event.currentTarget
  if (event.pointerType === 'touch' || event.buttons) return
  if (target instanceof HTMLElement && hints.has(target)) schedule(target)
}

function leave(event: PointerEvent) {
  if (active?.target === event.currentTarget) dismiss()
}

function update(el: HTMLElement, value: TooltipValue, top: boolean) {
  const text = value === undefined || value === true ? el.ariaLabel : value
  if (!text) {
    hints.delete(el)
    if (active?.target === el) dismiss()
    return
  }
  if (hints.get(el)?.text === text) return
  hints.set(el, { text, top })
  if (active?.target === el && active.popover) active.popover.textContent = text
}

/** Bare v-tooltip uses the control's aria-label. Pass a string for extra detail or false to suppress it. */
export const tooltip: ObjectDirective<HTMLElement, TooltipValue, 'top'> = {
  mounted(el, { value, modifiers }) {
    update(el, value, !!modifiers.top)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
  },
  updated(el, { value, oldValue, modifiers }) {
    update(el, value, !!modifiers.top)
    // Disabling a group can move the hint from a child to its already-hovered parent.
    if (oldValue === false && hints.has(el) && el.matches(':hover')) schedule(el)
  },
  beforeUnmount(el) {
    el.removeEventListener('pointerenter', enter)
    el.removeEventListener('pointerleave', leave)
    if (active?.target === el) dismiss()
  }
}
