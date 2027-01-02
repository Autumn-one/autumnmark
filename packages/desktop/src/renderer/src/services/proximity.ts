// Coordinates and distances are all in CSS pixels, including at non-integer zoom.
export function isWarmPointer(event: PointerEvent): boolean {
  return event.pointerType === 'mouse' && event.isPrimary && !event.ctrlKey && !event.altKey &&
    !event.metaKey && !event.shiftKey && (event.type === 'pointerdown' ? event.button === 0 : !event.buttons)
}

interface Candidate {
  distance: number
  started: () => boolean
  approach: () => void
  abandon: () => void
  rect?: DOMRect
}

function gap(rect: DOMRect, point: { clientX: number; clientY: number }): number {
  const x = Math.max(rect.left - point.clientX, point.clientX - rect.right, 0)
  const y = Math.max(rect.top - point.clientY, point.clientY - rect.bottom, 0)
  return Math.hypot(x, y)
}

const scopes = new WeakMap<HTMLElement, ReturnType<typeof createScope>>()

function createScope(scope: HTMLElement) {
  const candidates = new Map<HTMLElement, Candidate>()
  const listeners = new AbortController()
  const { signal } = listeners
  let bounds: DOMRect | undefined
  let previous: { clientX: number; clientY: number; timeStamp: number } | undefined

  function reset() {
    previous = undefined
    bounds = undefined
    for (const candidate of candidates.values()) candidate.rect = undefined
  }
  function abandon() {
    reset()
    for (const candidate of candidates.values()) candidate.abandon()
  }
  function move(event: PointerEvent) {
    if (!isWarmPointer(event) || document.hidden) {
      previous = undefined
      return
    }
    const last = previous
    const { clientX, clientY, timeStamp } = event
    previous = { clientX, clientY, timeStamp }
    if (!last || timeStamp - last.timeStamp > 250) return
    bounds ??= scope.getBoundingClientRect()
    let nearest: Candidate | undefined
    let best = Infinity
    for (const [target, candidate] of candidates) {
      // Moving within an already prepared row must not replace its window
      // just because the next row also falls within the approach radius.
      if (candidate.started()) {
        if (event.target instanceof Node && target.contains(event.target)) return
        continue
      }
      const rect = candidate.rect ??= target.getBoundingClientRect()
      if (Math.min(rect.bottom, bounds.bottom, window.innerHeight) <= Math.max(rect.top, bounds.top, 0) ||
          Math.min(rect.right, bounds.right, window.innerWidth) <= Math.max(rect.left, bounds.left, 0)) continue
      const distance = gap(rect, event)
      if (distance >= best || distance > candidate.distance || gap(rect, last) - distance < 1) continue
      if (!target.isConnected || target.closest(':disabled, [aria-disabled="true"], [inert], [hidden]') ||
          target.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) === false) continue
      nearest = candidate
      best = distance
    }
    nearest?.approach()
  }

  // Measure lazily, after the popup has been positioned. Never listen for
  // pointer movement outside this scope or poll layout on animation frames.
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(reset) : undefined
  observer?.observe(scope)
  scope.addEventListener('pointermove', move, { passive: true, signal })
  scope.addEventListener('pointerleave', abandon, { signal })
  scope.addEventListener('click', event => {
    for (const [target, candidate] of candidates) {
      if (event.target instanceof Node && !target.contains(event.target)) candidate.abandon()
    }
  }, { capture: true, signal })
  window.addEventListener('resize', reset, { signal })
  window.addEventListener('blur', abandon, { signal })
  document.addEventListener('scroll', reset, { capture: true, passive: true, signal })
  document.addEventListener('wheel', reset, { capture: true, passive: true, signal })
  for (const name of ['visibilitychange', 'pointercancel', 'dragstart']) {
    document.addEventListener(name, abandon, { capture: true, signal })
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') abandon()
    else previous = undefined
  }, { capture: true, signal })

  return {
    reset,
    add(target: HTMLElement, candidate: Candidate) {
      candidates.set(target, candidate)
      observer?.observe(target)
      return () => {
        candidates.delete(target)
        observer?.unobserve(target)
        if (!candidates.size) {
          listeners.abort()
          observer?.disconnect()
          scopes.delete(scope)
        }
        candidate.abandon()
      }
    }
  }
}

export function resetProximity(scope?: HTMLElement): void {
  if (scope) scopes.get(scope)?.reset()
}

export function trackProximity(scope: HTMLElement, target: HTMLElement, candidate: Candidate): () => void {
  let tracker = scopes.get(scope)
  if (!tracker) {
    tracker = createScope(scope)
    scopes.set(scope, tracker)
  }
  return tracker.add(target, candidate)
}
