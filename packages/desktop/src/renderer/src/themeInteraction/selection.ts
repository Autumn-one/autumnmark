import { isDarkThemeId } from 'common/theme'
import { positionCanvas, responseCanvas } from './canvas'
import { designFor } from './designs'
import { unit } from './designs/motion'
import type { Scene } from '../themeExperience/registry'

interface Row {
  left: number
  right: number
  top: number
  bottom: number
}

export function selectedRows(rects: Row[], box: Row): Row[] {
  const rows: Row[] = []
  for (const r of rects) {
    const left = Math.max(box.left, r.left)
    const right = Math.min(box.right, r.right)
    if (right - left < 0.5 || r.bottom <= box.top || r.top >= box.bottom || r.bottom - r.top < 3)
      continue
    const previous = rows.at(-1)
    if (
      previous &&
      Math.abs(previous.top + previous.bottom - r.top - r.bottom) < 6 &&
      left <= previous.right + 1 &&
      right >= previous.left - 1
    ) {
      previous.left = Math.min(left, previous.left)
      previous.right = Math.max(right, previous.right)
    } else rows.push({ left, right, top: r.top, bottom: r.bottom })
  }
  return rows
}

// Whole paragraphs in a Range also report block boxes, including blank space after the text.
function textRects(range: Range, box: Row) {
  const root = range.commonAncestorContainer
  if (root.nodeType === Node.TEXT_NODE) return Array.from(range.getClientRects())
  const run = document.createRange()
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) => {
      if (!range.intersectsNode(node)) return NodeFilter.FILTER_REJECT
      if (!(node instanceof Element)) return NodeFilter.FILTER_ACCEPT
      if (node.matches('button, input, textarea, [aria-hidden="true"], .mu-hide, .mu-inline-image'))
        return NodeFilter.FILTER_REJECT
      if (node.parentElement?.classList.contains('mu-container')) {
        const rect = node.getBoundingClientRect()
        if (rect.bottom < box.top || rect.top > box.bottom) return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_SKIP
    }
  )
  const rects: DOMRect[] = []
  for (let node = walker.nextNode(); node && rects.length < 1600; node = walker.nextNode()) {
    run.selectNodeContents(node)
    if (node === range.startContainer) run.setStart(node, range.startOffset)
    if (node === range.endContainer) run.setEnd(node, range.endOffset)
    for (const rect of run.getClientRects()) {
      if (rect.top > box.bottom) break
      if (rect.bottom >= box.top) rects.push(rect)
    }
  }
  return rects
}

export function selectionArt(
  host: HTMLElement,
  id: string,
  scene: Scene,
  full: boolean,
  available: () => boolean,
  paused: () => boolean,
  signal: AbortSignal
) {
  const design = designFor(id)
  if (!design) return
  const draw = design.selection
  const forcedColors = window.matchMedia('(forced-colors: active)')
  const resize = new ResizeObserver(refresh)
  let frame = 0
  let dirty = false
  let start = 0
  let pen: CanvasRenderingContext2D | undefined
  let bounds = new DOMRect()
  let fromRight = false
  let rows: Row[] = []
  let births: number[] = []

  function clear() {
    cancelAnimationFrame(frame)
    frame = 0
    dirty = false
    host.removeAttribute('data-selection-art')
    pen?.canvas.remove()
    pen = undefined
    rows = []
    births = []
    resize.disconnect()
  }

  function measure(now: number) {
    rows = []
    const selection = document.getSelection()
    if (!selection?.rangeCount || selection.isCollapsed ||
      !host.contains(selection.anchorNode) || !host.contains(selection.focusNode)) return
    const range = selection.getRangeAt(0)
    const anchor = range.startContainer instanceof Element
      ? range.startContainer : range.startContainer.parentElement
    const container = anchor?.closest('.mu-container')
    if (!container || !container.contains(range.endContainer)) return
    const box = host.getBoundingClientRect()
    const left = Math.max(box.left, 0)
    const top = Math.max(box.top, 0)
    const width = Math.min(box.right, window.innerWidth) - left
    const height = Math.min(box.bottom, window.innerHeight) - top
    if (width <= 0 || height <= 0) return
    const viewport = new DOMRect(left, top, width, height)
    const next = selectedRows(textRects(range, viewport), viewport)
    if (!next.length) return
    const backwards = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset
    fromRight = backwards !== (getComputedStyle(container).direction === 'rtl')
    if (backwards) next.reverse()
    if (bounds.width !== width || bounds.height !== height || bounds.top !== top || bounds.left !== left) {
      pen?.canvas.remove()
      pen = undefined
      bounds = viewport
    }
    if (!pen) {
      pen = responseCanvas(width, height, 'selection', 2000000, host)
      if (!pen) return
      pen.canvas.dataset.design = scene.effect
      // Keep the text ink visible even over an opaque illustration, code block or table.
      pen.canvas.style.mixBlendMode = isDarkThemeId(id) ? 'lighten' : 'darken'
      pen.canvas.style.zIndex = '1'
      positionCanvas(pen, bounds, left, top)
      pen.translate(-left, -top)
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      resize.observe(host)
      resize.observe(container)
      start = now
    }
    pen.canvas.dataset.direction = backwards ? 'backward' : 'forward'
    rows = next
  }

  function paint(now: number) {
    frame = 0
    if (!available() || forcedColors.matches || (id === 'haku' && host.closest('[data-haku-wind-only]'))) {
      clear()
      return
    }
    if (dirty) {
      dirty = false
      measure(now)
    }
    if (!pen || !rows.length) {
      clear()
      return
    }
    const c = pen
    c.clearRect(bounds.left, bounds.top, bounds.width, bounds.height)
    const opacity = full ? 1 : 0.84
    const still = paused()
    const firstNew = births.length
    let index = 0
    let growing = false
    for (const row of rows) {
      const width = row.right - row.left
      const height = row.bottom - row.top
      const pitch = Math.min(64, Math.max(28, height * 2))
      const edge = fromRight ? row.right : row.left
      const extent = height * 0.89
      c.save()
      c.translate(edge, row.top + height / 2)
      c.scale(fromRight ? -1 : 1, 1)
      c.beginPath()
      c.rect(0, -extent, width, extent * 2)
      c.clip()
      for (let x = 0; x < width; x += pitch) {
        if (index >= firstNew) births[index] = now + Math.min(115, (index - firstNew) * 12)
        const t = still ? 1 : unit((now - births[index]) / 235)
        if (t < 1) growing = true
        const span = id === 'kimimaro' ? pitch : Math.min(width - x, pitch)
        c.save()
        c.translate(x + span / 2, 0)
        c.scale(span / 40, height / 20)
        c.globalAlpha = opacity * (0.42 + t * 0.58)
        draw(c, {
          t, a: (now - start) / 270, i: index, power: opacity, accent: scene.primary,
          firstInRow: x === 0, lastInRow: x + pitch >= width
        })
        c.restore()
        index++
      }
      const mask = c.createLinearGradient(0, -height / 2, 0, height / 2)
      mask.addColorStop(0, '#000')
      mask.addColorStop(0.18, '#000c')
      mask.addColorStop(0.36, '#0006')
      mask.addColorStop(0.65, '#0006')
      mask.addColorStop(0.85, '#000c')
      mask.addColorStop(1, '#000')
      c.globalCompositeOperation = 'destination-in'
      c.fillStyle = mask
      c.fillRect(0, -extent, width, extent * 2)
      c.restore()
    }
    births.length = index
    // Hide the native highlight only once its replacement has actually painted.
    host.toggleAttribute('data-selection-art', true)
    if (growing) frame = requestAnimationFrame(paint)
  }

  function refresh() {
    if (signal.aborted) return
    const selection = document.getSelection()
    if (!selection || selection.isCollapsed || !host.contains(selection.anchorNode)) {
      if (pen || frame) clear()
      return
    }
    dirty = true
    if (!frame) frame = requestAnimationFrame(paint)
  }

  const capture = { capture: true, passive: true, signal }
  document.addEventListener('selectionchange', refresh, { signal })
  document.addEventListener('scroll', refresh, capture)
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('focus', refresh, { signal })
  window.addEventListener('resize', refresh, { signal })
  forcedColors.addEventListener('change', refresh, { signal })
  const body = id === 'haku' ? host.closest('.document-body') : null
  if (body) {
    const wind = new MutationObserver(refresh)
    wind.observe(body, { attributeFilter: ['data-haku-wind-only'] })
    signal.addEventListener('abort', () => wind.disconnect(), { once: true })
  }
  refresh()
  return { reset: clear, refresh }
}
