interface ParkedFrame {
  frame: HTMLIFrameElement
  html: string
  speculative: boolean
}

interface HydrationTask {
  host: HTMLElement
  run: () => void
  visible: boolean
}

interface PrewarmEntry {
  key: string
  renderHtml: () => string
}

type MoveBeforeParent = Element & {
  moveBefore?: (node: Node, child: Node | null) => void
}

// Covers all built-in themes plus custom local themes without evicting top cards on unmount.
const maxParkedFrames = 64
const visibleBatchSize = 4
const idleBatchSize = 4
const idleSliceBudgetMs = 12
const prewarmBatchSize = 2
const speculativeTtlMs = 15_000

const parked = new Map<string, ParkedFrame>()
const tasksByHost = new Map<HTMLElement, HydrationTask>()
const visibleQueue = new Set<HydrationTask>()
const idleQueue = new Set<HydrationTask>()
const visibleDrainWaiters = new Set<() => void>()
const prewarmQueue: PrewarmEntry[] = []

let parkingHost: HTMLDivElement | undefined
let observer: IntersectionObserver | undefined
let rafHandle: number | undefined
let idleHandle: number | undefined
let prewarmHandle: number | undefined
let speculativeTimer: number | undefined
let panelVisited = false
let cleanupRegistered = false

const supportsMoveBefore = (): boolean =>
  typeof Element !== 'undefined' && typeof (Element.prototype as MoveBeforeParent).moveBefore === 'function'

function moveInto(parent: Element, node: Node): void {
  const target = parent as MoveBeforeParent
  if (typeof target.moveBefore === 'function') {
    target.moveBefore(node, null)
  } else {
    parent.appendChild(node)
  }
}

function registerPageCleanup(): void {
  if (cleanupRegistered || typeof window === 'undefined') return
  cleanupRegistered = true
  window.addEventListener('pagehide', disposeAllThumbnailFrames, { once: true })
}

function ensureParkingHost(): HTMLDivElement {
  if (parkingHost?.isConnected) return parkingHost
  registerPageCleanup()
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.setAttribute('data-thumbnail-cache', '')
  host.inert = true
  // Keep realistic thumbnail dimensions so Blink lays out and shapes parked frames at target size.
  host.style.cssText =
    'position:fixed;left:-9999px;top:0;width:180px;height:144px;opacity:0;pointer-events:none;overflow:hidden;contain:strict'
  document.body.appendChild(host)
  parkingHost = host
  return host
}

function createThumbnailIframe(): HTMLIFrameElement {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-same-origin')
  frame.tabIndex = -1
  return frame
}

/**
 * Synchronously writes an isolated HTML document into an already-attached sandboxed iframe,
 * avoiding Chromium's asynchronous `srcdoc` navigation round-trip while enforcing the
 * document's CSP meta header.
 */
export function writeFrameDocument(frame: HTMLIFrameElement, html: string): void {
  try {
    const doc = frame.contentDocument
    if (doc) {
      doc.open()
      doc.write(html)
      doc.close()
      return
    }
  } catch {
    // Fall back to srcdoc if direct document access is unavailable.
  }
  frame.srcdoc = html
}

export function hasParkedFrame(key: string): boolean {
  if (!supportsMoveBefore()) return false
  const entry = parked.get(key)
  return Boolean(entry?.frame.isConnected)
}

/**
 * Moves a previously rendered thumbnail iframe into `host` without reloading it.
 * Returns `undefined` when no parked frame exists for `key` or atomic moves are unsupported.
 */
export function claimParkedFrame(key: string, html: string, host: HTMLElement): HTMLIFrameElement | undefined {
  if (!supportsMoveBefore()) return undefined
  const entry = parked.get(key)
  if (!entry) return undefined
  parked.delete(key)
  if (!entry.frame.isConnected) return undefined
  moveInto(host, entry.frame)
  if (entry.html !== html) writeFrameDocument(entry.frame, html)
  return entry.frame
}

/**
 * Parks a live thumbnail iframe in the hidden host for instant reuse across route switches,
 * filters and searches, or destroys it when atomic moves are unavailable.
 */
export function parkFrame(key: string, frame: HTMLIFrameElement, html: string): void {
  if (!supportsMoveBefore() || !frame.isConnected) {
    frame.remove()
    return
  }
  const existing = parked.get(key)
  if (existing && existing.frame !== frame) existing.frame.remove()
  parked.delete(key)
  if (parked.size >= maxParkedFrames) {
    // Keep earlier (top-of-grid) cards parked when a full page unmounts top-to-bottom.
    frame.remove()
    return
  }
  moveInto(ensureParkingHost(), frame)
  parked.set(key, { frame, html, speculative: false })
}

export function createHydratedFrame(host: HTMLElement, html: string): HTMLIFrameElement {
  const frame = createThumbnailIframe()
  host.appendChild(frame)
  writeFrameDocument(frame, html)
  return frame
}

function ensureObserver(): IntersectionObserver | undefined {
  if (observer || typeof IntersectionObserver !== 'function') return observer
  observer = new IntersectionObserver(entries => {
    let promoted = false
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const task = tasksByHost.get(entry.target as HTMLElement)
      if (!task || task.visible) continue
      task.visible = true
      idleQueue.delete(task)
      visibleQueue.add(task)
      promoted = true
    }
    if (promoted) scheduleHydrationFlush()
  })
  return observer
}

function notifyVisibleDrained(): void {
  if (visibleQueue.size > 0 || visibleDrainWaiters.size === 0) return
  const waiters = Array.from(visibleDrainWaiters)
  visibleDrainWaiters.clear()
  for (const notify of waiters) notify()
}

function flushVisible(): void {
  rafHandle = undefined
  let count = 0
  for (const task of visibleQueue) {
    visibleQueue.delete(task)
    tasksByHost.delete(task.host)
    observer?.unobserve(task.host)
    if (task.host.isConnected) {
      task.run()
      count++
      if (count >= visibleBatchSize) break
    }
  }
  notifyVisibleDrained()
  scheduleHydrationFlush()
}

function flushIdle(): void {
  idleHandle = undefined
  if (visibleQueue.size > 0) {
    scheduleHydrationFlush()
    return
  }
  const started = performance.now()
  let count = 0
  for (const task of idleQueue) {
    idleQueue.delete(task)
    tasksByHost.delete(task.host)
    observer?.unobserve(task.host)
    if (task.host.isConnected) {
      task.run()
      count++
      if (count >= idleBatchSize || performance.now() - started >= idleSliceBudgetMs) break
    }
  }
  scheduleHydrationFlush()
}

function scheduleHydrationFlush(): void {
  if (visibleQueue.size > 0) {
    if (idleHandle !== undefined) {
      window.clearTimeout(idleHandle)
      idleHandle = undefined
    }
    if (rafHandle === undefined) rafHandle = window.requestAnimationFrame(flushVisible)
    return
  }
  if (idleQueue.size > 0 && idleHandle === undefined) {
    // Yield a frame between off-screen slices so scrolling and clicks stay responsive.
    idleHandle = window.setTimeout(flushIdle, 16)
  }
}

/**
 * Queues a card thumbnail for hydration, prioritizing viewport cards and
 * draining off-screen cards in bounded slices. Returns an unregister callback.
 */
export function scheduleThumbnailHydration(host: HTMLElement, run: () => void): () => void {
  const io = ensureObserver()
  const task: HydrationTask = { host, run, visible: !io }
  tasksByHost.set(host, task)
  if (task.visible) {
    visibleQueue.add(task)
  } else {
    idleQueue.add(task)
    io?.observe(host)
  }
  scheduleHydrationFlush()
  return () => {
    tasksByHost.delete(host)
    visibleQueue.delete(task)
    idleQueue.delete(task)
    observer?.unobserve(host)
    notifyVisibleDrained()
  }
}

function flushPrewarm(): void {
  prewarmHandle = undefined
  if (!supportsMoveBefore() || document.hidden) {
    prewarmQueue.length = 0
    return
  }
  const host = ensureParkingHost()
  let count = 0
  while (prewarmQueue.length > 0 && count < prewarmBatchSize) {
    const item = prewarmQueue.shift()
    if (!item) break
    if (hasParkedFrame(item.key)) continue
    if (parked.size >= maxParkedFrames) break
    const html = item.renderHtml()
    const frame = createThumbnailIframe()
    host.appendChild(frame)
    writeFrameDocument(frame, html)
    parked.set(item.key, { frame, html, speculative: !panelVisited })
    count++
  }
  if (prewarmQueue.length > 0) {
    prewarmHandle = window.requestAnimationFrame(flushPrewarm)
  }
}

/**
 * Gently pre-renders a small set of top theme thumbnails into the hidden parking host
 * across animation frames during sidebar pointer approach so clicking Theme moves them in on frame 1.
 */
export function prewarmParkedFrames(entries: PrewarmEntry[]): void {
  if (!supportsMoveBefore() || typeof document === 'undefined' || document.hidden) return
  cancelPrewarmFrames()
  window.clearTimeout(speculativeTimer)
  for (const entry of entries) {
    if (hasParkedFrame(entry.key)) continue
    prewarmQueue.push(entry)
  }
  if (prewarmQueue.length > 0) {
    prewarmHandle = window.requestAnimationFrame(flushPrewarm)
  }
}

export function cancelPrewarmFrames(): void {
  prewarmQueue.length = 0
  if (prewarmHandle !== undefined) {
    window.cancelAnimationFrame(prewarmHandle)
    prewarmHandle = undefined
  }
}

export function abandonSpeculativeFrames(): void {
  cancelPrewarmFrames()
  if (panelVisited) return
  window.clearTimeout(speculativeTimer)
  speculativeTimer = window.setTimeout(() => {
    if (panelVisited) return
    for (const [key, entry] of parked) {
      if (!entry.speculative) continue
      entry.frame.remove()
      parked.delete(key)
    }
  }, speculativeTtlMs)
}

export function markThemePanelActive(): void {
  panelVisited = true
  cancelPrewarmFrames()
  window.clearTimeout(speculativeTimer)
  speculativeTimer = undefined
}

/**
 * Runs `callback` after the first paint and once any currently queued viewport
 * thumbnails have hydrated, preventing off-screen DOM expansion from delaying them.
 */
export function afterVisibleThumbnails(callback: () => void): () => void {
  let frame: number | undefined
  let timer: number | undefined
  let active = true
  const run = () => {
    if (!active) return
    active = false
    callback()
  }
  frame = window.requestAnimationFrame(() => {
    frame = undefined
    timer = window.setTimeout(() => {
      timer = undefined
      if (!active) return
      if (visibleQueue.size === 0) {
        run()
        return
      }
      visibleDrainWaiters.add(run)
    }, 0)
  })
  return () => {
    active = false
    if (frame !== undefined) window.cancelAnimationFrame(frame)
    if (timer !== undefined) window.clearTimeout(timer)
    visibleDrainWaiters.delete(run)
  }
}

export function disposeAllThumbnailFrames(): void {
  cancelPrewarmFrames()
  window.clearTimeout(speculativeTimer)
  speculativeTimer = undefined
  if (rafHandle !== undefined) {
    window.cancelAnimationFrame(rafHandle)
    rafHandle = undefined
  }
  if (idleHandle !== undefined) {
    window.clearTimeout(idleHandle)
    idleHandle = undefined
  }
  observer?.disconnect()
  observer = undefined
  tasksByHost.clear()
  visibleQueue.clear()
  idleQueue.clear()
  visibleDrainWaiters.clear()
  for (const entry of parked.values()) entry.frame.remove()
  parked.clear()
  parkingHost?.remove()
  parkingHost = undefined
  panelVisited = false
}
