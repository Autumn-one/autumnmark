import { shallowRef } from 'vue'
import { bindPluginState, themePlugin, type InstalledPlugin, type PluginState } from '@shared/themePlugin'
import { featuredPack } from '@/util/featuredPacks'
import { isCue, type Cue } from './registry'
import { coverBounds, coverSelector, touchesHeading } from '../themeCovers/library'
import { wheelPixels } from '../themeInteraction/pointerPath'

export const plugins = shallowRef<PluginState>({ installed: [], missing: [] })
bindPluginState(plugins)

export const coverLayoutEvent = 'am-cover-layout-change'

const links = new Set<string>()
type Layer = 'background' | 'motion' | 'interaction' | 'gallery'
interface Attach {
  layer: Layer
  settings?: object
  locale?: string
  slot?: number
  compare?: boolean
  close?: () => void
  preview?: boolean
  play?: (cue: Cue) => void
  active?: () => boolean
}

export function pluginFrame(host: HTMLElement, plugin: InstalledPlugin, input: Attach) {
  const { id, revision, options } = plugin
  const { layer } = input
  const gallery = layer === 'gallery'
  // The sample scrolls its whole document. Gesture coordinates must stay in the visible viewport.
  const previewInteraction = layer === 'interaction' && host.tagName === 'MAIN'
  const frame = document.createElement('iframe')
  frame.sandbox.add('allow-scripts')
  frame.referrerPolicy = 'no-referrer'
  frame.src = `am-theme://effects/${id}/${revision}`
  frame.title = plugin.name
  frame.dataset.pluginLayer = layer
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;'
  if (previewInteraction) frame.style.position = 'fixed'
  if (!gallery) {
    frame.style.pointerEvents = 'none'
    frame.style.zIndex = layer === 'background' ? '-1' : layer === 'motion' ? '1' : '100'
    frame.tabIndex = -1
    frame.inert = true
    frame.setAttribute('aria-hidden', 'true')
  }
  const events = new AbortController()
  const { signal } = events
  const capture = { capture: true, passive: true, signal }
  const { port1, port2 } = new MessageChannel()
  const send = (type: string, value?: unknown) => port1.postMessage({ type, value })
  const link = options.link
  port1.onmessage = ({ data }) => {
    if (signal.aborted || !data || themePlugin(id)?.revision !== revision) return
    if (data.type === 'cue' && isCue(data.value)) input.play?.(data.value)
    if (data.type === 'close' && gallery) input.close?.()
    if (data.type === 'link' && link && typeof data.value === 'boolean') {
      if (data.value) links.add(link)
      else links.delete(link)
    }
  }
  frame.addEventListener('load', async() => {
    try {
      const pack = await featuredPack(id)
      if (signal.aborted || pack.revision !== revision) return
      frame.contentWindow?.postMessage({
        api: 1, id, layer, preview: input.preview, dark: plugin.dark, locale: input.locale ?? document.documentElement.lang, slot: input.slot, compare: input.compare,
        settings: input.settings ? JSON.parse(JSON.stringify(input.settings)) : {},
        linked: link ? links.has(link) : false, media: pack.media, css: pack.css
      }, '*', [port2])
      layout()
      if (layer === 'interaction') reportProgress()
    } catch {
      dispose()
      input.close?.()
    }
  }, { once: true, signal })
  host.append(frame)

  const body = host.closest('.document-body') ?? host
  let headings: HTMLElement[] = []
  let dirty = true
  let pending = 0
  const observer = new MutationObserver(records => {
    if (records.some(touchesHeading)) dirty = true
    schedule()
  })
  const resize = new ResizeObserver(schedule)
  function rect(box: DOMRect, bounds: DOMRect) {
    return [box.x - bounds.x, box.y - bounds.y, box.width, box.height]
  }
  function layout() {
    pending = 0
    if (gallery || signal.aborted) return
    if (previewInteraction) {
      const { left, width } = host.getBoundingClientRect()
      frame.style.left = left + 'px'
      frame.style.width = width + 'px'
    } else {
      frame.style.transform = `translate(${host.scrollLeft}px, ${host.scrollTop}px)`
    }
    const bounds = frame.getBoundingClientRect()
    if (dirty) {
      headings = Array.from(host.querySelectorAll<HTMLElement>(coverSelector))
      dirty = false
    }
    const visible = []
    for (const heading of headings) {
      const box = heading.getBoundingClientRect()
      if (box.top > bounds.bottom + 128) break
      if (box.bottom < bounds.top - 128) continue
      const text = heading.querySelector('.mu-content')?.getBoundingClientRect() ?? box
      visible.push({ box: rect(box, bounds), art: rect(coverBounds(heading), bounds), text: rect(text, bounds),
        slot: Number(getComputedStyle(heading).getPropertyValue('--am-slot')) || 1 })
      if (visible.length === 64) break
    }
    const width = getComputedStyle(host).getPropertyValue('--editor-area-width').trim()
    const editorWidth = /^\d{1,4}(?:\.\d+)?(?:px|ch|em|rem|%)$/.test(width) ? width :
      (host.querySelector('.mu-container')?.getBoundingClientRect().width ?? bounds.width) + 'px'
    send('layout', { headings: visible, editorWidth, wind: body.hasAttribute('data-wind-only') })
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(layout)
  }
  function reportProgress() {
    // A buffered pane already reports progress across the entire file, independent of its loaded slice.
    if (body.classList.contains('large-file-document')) return
    const viewport = previewInteraction ? document.documentElement :
      host.querySelector(':scope > :is(.editor-component, .split-preview)')
    if (viewport) send('progress', viewport.scrollTop / Math.max(1, viewport.scrollHeight - viewport.clientHeight))
  }
  function selection() {
    const current = document.getSelection()
    const bounds = frame.getBoundingClientRect()
    const range = current?.rangeCount && host.contains(current.anchorNode) && host.contains(current.focusNode) ? current.getRangeAt(0) : undefined
    const rows = range ? Array.from(range.getClientRects()).filter(row => row.bottom >= bounds.top && row.top <= bounds.bottom)
      .slice(0, 256).map(row => rect(row, bounds)) : []
    send('selection', { rows, collapsed: !range || range.collapsed })
  }
  function forward(event: Event) {
    const target = event.target
    // Scrolling moves descendants past a stationary pointer without crossing the pane boundary.
    if ((event.type === 'pointerenter' || event.type === 'pointerleave') && target !== host) return
    if (!(target instanceof Element) || target.closest('iframe,button,input:not(.mu-task-list-checkbox),textarea,select,video,audio')) return
    const wheel = event instanceof WheelEvent ? wheelPixels(event, frame) : undefined
    if (!wheel && target.closest('a,.mu-inline-image,.mu-link')) return
    const pointer = event instanceof MouseEvent ? event : undefined
    const bounds = frame.getBoundingClientRect()
    const line = target.closest('h1,h2,h3,h4,h5,h6,blockquote,.mu-block-quote,.mu-task-list-checkbox')
    if (event.type === 'input' || event.type === 'compositionend') selection()
    send('event', {
      name: event.type, active: input.active?.() ?? true, x: pointer ? pointer.clientX - bounds.x : 0,
      y: pointer ? pointer.clientY - bounds.y : 0, buttons: pointer?.buttons, button: pointer?.button,
      shift: pointer?.shiftKey, modified: pointer && (pointer.altKey || pointer.metaKey || pointer.ctrlKey),
      detail: pointer?.detail, device: event instanceof PointerEvent ? event.pointerType : 'mouse',
      dx: wheel?.dx ?? 0, dy: wheel?.dy ?? 0,
      kind: line?.tagName, checked: line instanceof HTMLInputElement && line.checked,
      box: line ? rect(line.getBoundingClientRect(), bounds) : undefined
    })
  }
  if (!gallery) {
    resize.observe(host)
    const column = host.querySelector('.mu-container')
    if (column) resize.observe(column)
    observer.observe(host, { childList: true, subtree: true, characterData: true })
    observer.observe(body, { attributes: true, attributeFilter: ['data-wind-only'] })
    body.addEventListener(coverLayoutEvent, schedule, { signal })
    document.addEventListener('scroll', event => {
      if (event.target !== document && (!(event.target instanceof Node) || !host.contains(event.target))) return
      layout()
      if (layer === 'interaction') reportProgress()
      send('scroll')
    }, capture)
    const types = layer === 'interaction'
      ? ['pointerdown','pointerup','pointermove','pointerover','pointerenter','pointerleave','pointercancel','mousedown','mouseup',
        'click','auxclick','dblclick','contextmenu','wheel','change','dragstart','input','beforeinput','compositionstart','compositionend']
      : ['pointermove','pointerover','click','input','beforeinput','compositionstart','compositionend']
    for (const type of types) host.addEventListener(type, forward, capture)
    if (layer === 'interaction') document.addEventListener('selectionchange', selection, { signal })
    window.addEventListener('blur', () => send('blur'), { signal })
  }
  function dispose() {
    events.abort()
    resize.disconnect()
    observer.disconnect()
    cancelAnimationFrame(pending)
    port1.close()
    port2.close()
    frame.remove()
  }
  return { send, dispose, frame }
}
