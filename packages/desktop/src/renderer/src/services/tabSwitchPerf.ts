type Trigger = 'click' | 'press' | 'shortcut' | 'programmatic'
interface Intent {
  id: string
  trigger: Trigger
  time: number
  down?: number
}

export interface TabSwitchSample {
  speculationStage?: 'parsed' | 'partial-dom' | 'dom'
  paneId: string
  trigger: Trigger
  pressToTriggerMs?: number
  prepareMs: number
  mountedMs: number
  cache: 'rendered' | 'parsed' | 'source' | 'cold'
  retainedNodes?: number
  seq: number
  toId: string
  fromId: string | null
  chars: number
  blocks: number
  historyLength: number
  firstVisit: boolean
  mode: 'wysiwyg' | 'source' | 'drawing'
  hotHit: boolean
  crossedDrawing: boolean
  flushMs: number
  editorMs: number
  tocMs: number
  scrollMs: number
  syncTotalMs: number
  raf1Ms: number
  raf2Ms: number
  /** Legacy alias for the second animation frame. It does not measure display presentation. */
  paintMs: number
  activationMs: Partial<Record<TabActivationStage, number>>
}

export type TabActivationStage = 'attach' | 'reading' | 'layout' | 'selection' | 'viewCapture'

interface ActiveTrace {
  speculationStage?: TabSwitchSample['speculationStage']
  intent: Intent
  paneId: string
  buffered: boolean
  cache: TabSwitchSample['cache']
  retainedNodes?: number
  tMounted: number
  seq: number
  toId: string
  fromId: string | null
  chars: number
  blocks: number
  historyLength: number
  firstVisit: boolean
  mode: 'wysiwyg' | 'source' | 'drawing'
  hotHit: boolean
  crossedDrawing: boolean
  t0: number
  tFlush: number
  tEditor: number
  tToc: number
  tScroll: number
  tSyncEnd: number
  activationMs: Partial<Record<TabActivationStage, number>>
}

const MAX_SAMPLES = 100
const visitedTabIds = new Set<string>()
const samples: TabSwitchSample[] = []
let seqCounter = 0
let active: ActiveTrace | null = null
const pending = new Map<string, Intent>()
const mounting = new Map<string, ActiveTrace>()

const isPerfEnabled = (): boolean => {
  if (typeof performance === 'undefined') return false
  if ((globalThis as { __AUTUMNMARK_TAB_PERF__?: boolean }).__AUTUMNMARK_TAB_PERF__) return true
  if (typeof window !== 'undefined' && window.marktext?.env?.debug) return true
  return Boolean(import.meta.env?.DEV)
}

const safeMark = (name: string): void => {
  try {
    performance.mark(name)
  } catch {
    // Ignore unsupported User Timing environments.
  }
}

const safeMeasure = (name: string, start: string, end: string): void => {
  try {
    performance.measure(name, start, end)
  } catch {
    // Ignore missing marks when a newer switch preempted an older trace.
  }
}

const hoverStats = { started: 0, cancelled: 0, disposed: 0, built: 0, paused: 0, buildMs: 0 }
const hoverMarks = new Set<string>()

export function recordTabHover(event: keyof typeof hoverStats, id: string, amount = 1): void {
  if (!isPerfEnabled()) return
  hoverStats[event] += amount
  Reflect.set(globalThis, '__tabHoverPerf', hoverStats)
  if (event === 'buildMs') return
  const name = `mt:tab-hover:${event}:${id}`
  if (hoverMarks.size >= MAX_SAMPLES) {
    const oldest = hoverMarks.values().next().value
    if (oldest) {
      performance.clearMarks(oldest)
      hoverMarks.delete(oldest)
    }
  }
  if (performance.getEntriesByName(name).length >= MAX_SAMPLES) performance.clearMarks(name)
  hoverMarks.add(name)
  safeMark(name)
}

export function markHoverAdoption(paneId: string, id: string, stage: TabSwitchSample['speculationStage']): void {
  const trace = mounting.get(paneId) ?? active
  if (trace?.paneId === paneId && trace.toId === id) trace.speculationStage = stage
}

export function recordTabIntent(paneId: string, id: string, trigger: Trigger, time?: number, down?: number) {
  if (!isPerfEnabled()) return
  pending.set(paneId, { id, trigger, time: time ?? performance.now(), down })
}

export function cancelTabIntent(paneId: string, id?: string) {
  const intent = pending.get(paneId)
  if (intent && (!id || intent.id === id)) {
    pending.delete(paneId)
    safeMark('mt:tab-switch:cancelled')
  }
  const trace = mounting.get(paneId)
  if (trace && (!id || trace.toId === id)) {
    mounting.delete(paneId)
    safeMark(`mt:tab-switch:${trace.seq}:superseded`)
  }
}

export const startTabSwitchTrace = (meta: {
  paneId: string
  buffered: boolean
  toId: string
  fromId: string | null
  chars: number
  mode: 'wysiwyg' | 'source' | 'drawing'
  crossedDrawing: boolean
}): void => {
  const firstVisit = !visitedTabIds.has(meta.toId)
  visitedTabIds.add(meta.toId)
  if (!isPerfEnabled()) return

  const seq = ++seqCounter
  const now = performance.now()
  const request = pending.get(meta.paneId)
  pending.delete(meta.paneId)
  cancelTabIntent(meta.paneId)
  active = {
    paneId: meta.paneId,
    buffered: meta.buffered,
    cache: 'cold',
    tMounted: now,
    intent: request?.id === meta.toId ? request : { id: meta.toId, trigger: 'programmatic', time: now },
    seq,
    toId: meta.toId,
    fromId: meta.fromId,
    chars: meta.chars,
    blocks: 0,
    historyLength: 0,
    firstVisit,
    mode: meta.mode,
    hotHit: false,
    crossedDrawing: meta.crossedDrawing,
    t0: now,
    tFlush: now,
    tEditor: now,
    tToc: now,
    tScroll: now,
    tSyncEnd: now,
    activationMs: {}
  }
  safeMark(`mt:tab-switch:${seq}:start`)
}

export const getActivationTimer = () => {
  const trace = active
  if (!trace) return undefined
  return (stage: TabActivationStage, start: number) => {
    trace.activationMs[stage] = (trace.activationMs[stage] ?? 0) + performance.now() - start
  }
}

export const markTabPrewarmed = (id: string): void => {
  if (isPerfEnabled()) safeMark(`mt:tab-prewarm:${id}`)
}

export const measureMarkdownWorkerParse = (start: number): void => {
  if (!isPerfEnabled()) return
  const name = 'mt:markdown-worker:parse'
  if (performance.getEntriesByName(name).length >= MAX_SAMPLES) performance.clearMeasures(name)
  performance.measure(name, { start, end: performance.now() })
}

export const markTabSwitchFlush = (): void => {
  if (!active) return
  active.tFlush = performance.now()
  safeMark(`mt:tab-switch:${active.seq}:flush`)
}

export const markTabSwitchEditor = (details?: {
  hotHit?: boolean
  blocks?: number
  historyLength?: number
}): void => {
  if (!active) return
  active.tEditor = performance.now()
  if (details?.hotHit !== undefined) active.hotHit = details.hotHit
  if (active.hotHit) active.cache = active.mode === 'source' ? 'source' : 'rendered'
  if (details?.blocks !== undefined) active.blocks = details.blocks
  if (details?.historyLength !== undefined) active.historyLength = details.historyLength
  safeMark(`mt:tab-switch:${active.seq}:editor`)
}

export const markTabSwitchToc = (): void => {
  if (!active) return
  active.tToc = performance.now()
  safeMark(`mt:tab-switch:${active.seq}:toc`)
}

export const markTabSwitchScroll = (): void => {
  if (!active) return
  active.tScroll = performance.now()
  safeMark(`mt:tab-switch:${active.seq}:scroll`)
}

export const finishTabSwitchSync = (): void => {
  const trace = active
  if (!trace) return
  trace.tSyncEnd = performance.now()
  safeMark(`mt:tab-switch:${trace.seq}:sync-end`)
  safeMeasure(
    `mt:tab-switch:${trace.seq}:sync`,
    `mt:tab-switch:${trace.seq}:start`,
    `mt:tab-switch:${trace.seq}:sync-end`
  )
  active = null
  mounting.set(trace.paneId, trace)
  if (!trace.buffered) markTabMounted(trace.paneId, trace.toId)
}

export function markBufferedEditor(
  paneId: string, id: string, cache: TabSwitchSample['cache'], blocks = 0, retainedNodes?: number
) {
  const trace = mounting.get(paneId)
  if (trace?.toId !== id) return
  trace.cache = cache
  // Existing probes count a prewarmed parse as a hit. Use cache for the stricter DOM reuse metric.
  trace.hotHit = cache !== 'cold'
  trace.blocks = blocks
  trace.retainedNodes = retainedNodes
  trace.tEditor = performance.now()
  trace.tToc = trace.tEditor
  safeMark(`mt:tab-switch:${trace.seq}:editor`)
}

export function markTabMounted(paneId: string, id: string) {
  const trace = mounting.get(paneId)
  if (!trace || trace.toId !== id || typeof requestAnimationFrame !== 'function') return
  trace.tMounted = performance.now()
  if (trace.buffered) trace.tScroll = trace.tMounted
  safeMark(`mt:tab-switch:${trace.seq}:mounted`)
  // Frame callbacks bound the renderer work. Presentation is measured separately in browser traces.
  requestAnimationFrame(() => {
    if (mounting.get(paneId) !== trace) return
    const tRaf1 = performance.now()
    safeMark(`mt:tab-switch:${trace.seq}:raf1`)
    requestAnimationFrame(() => {
      if (mounting.get(paneId) !== trace) return
      mounting.delete(paneId)
      const tPaint = performance.now()
      safeMark(`mt:tab-switch:${trace.seq}:paint`)
      safeMeasure(
        `mt:tab-switch:${trace.seq}:total-to-paint`,
        `mt:tab-switch:${trace.seq}:start`,
        `mt:tab-switch:${trace.seq}:paint`
      )
      const sample: TabSwitchSample = {
        speculationStage: trace.speculationStage,
        paneId,
        trigger: trace.intent.trigger,
        pressToTriggerMs: trace.intent.down === undefined ? undefined : trace.intent.time - trace.intent.down,
        prepareMs: Math.max(0, trace.t0 - trace.intent.time),
        mountedMs: trace.tMounted - trace.intent.time,
        cache: trace.cache,
        retainedNodes: trace.retainedNodes,
        seq: trace.seq,
        toId: trace.toId,
        fromId: trace.fromId,
        chars: trace.chars,
        blocks: trace.blocks,
        historyLength: trace.historyLength,
        firstVisit: trace.firstVisit,
        mode: trace.mode,
        hotHit: trace.hotHit,
        crossedDrawing: trace.crossedDrawing,
        flushMs: Math.max(0, trace.tFlush - trace.t0),
        editorMs: Math.max(0, trace.tEditor - trace.tFlush),
        tocMs: Math.max(0, trace.tToc - trace.tEditor),
        scrollMs: Math.max(0, trace.tScroll - trace.tToc),
        syncTotalMs: Math.max(0, trace.tSyncEnd - trace.t0),
        raf1Ms: Math.max(0, tRaf1 - trace.t0),
        raf2Ms: Math.max(0, tPaint - trace.t0),
        paintMs: Math.max(0, tPaint - trace.t0),
        activationMs: trace.activationMs
      }
      samples.push(sample)
      if (samples.length > MAX_SAMPLES) samples.shift()
      ;(globalThis as { __tabSwitchPerfSamples?: TabSwitchSample[] }).__tabSwitchPerfSamples = samples
    })
  })
}

export const forgetTabSwitchVisit = (id: string): void => {
  visitedTabIds.delete(id)
  for (const [pane, intent] of pending) if (intent.id === id) cancelTabIntent(pane, id)
  for (const [pane, trace] of mounting) if (trace.toId === id) cancelTabIntent(pane, id)
}

export const getTabSwitchPerfSamples = (): readonly TabSwitchSample[] => samples
