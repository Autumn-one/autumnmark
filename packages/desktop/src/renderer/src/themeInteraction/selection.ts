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
      previous.top = Math.min(previous.top, r.top)
      previous.bottom = Math.max(previous.bottom, r.bottom)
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
  let pending = false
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
      pen.canvas.style.zIndex = '1'
      positionCanvas(pen, bounds, viewport)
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
    if (!available() || forcedColors.matches) {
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
    // The theme's native highlight owns the entire text box, including its foreground color.
    for (const row of rows) {
      const width = row.right - row.left
      const height = row.bottom - row.top
      const band = Math.min(5, height / 4)
      const pitch = Math.min(32, Math.max(16, height))
      const edge = fromRight ? row.right : row.left
      c.save()
      c.translate(edge, row.bottom + band / 2)
      c.scale(fromRight ? -1 : 1, 1)
      c.beginPath()
      c.rect(0, -band / 2, width, band)
      c.clip()
      for (let x = 0; x < width; x += pitch) {
        if (index >= firstNew) births[index] = now + Math.min(115, (index - firstNew) * 12)
        const t = still ? 1 : unit((now - births[index]) / 235)
        if (t < 1) growing = true
        const span = Math.min(width - x, pitch)
        c.save()
        c.translate(x + span / 2, 0)
        c.scale(span / 40, band / 20)
        c.globalAlpha = opacity * (0.42 + t * 0.58)
        draw(c, {
          t, a: (now - start) / 270, i: index, power: opacity, accent: scene.primary,
          firstInRow: x === 0, lastInRow: x + pitch >= width
        })
        c.restore()
        index++
      }
      c.restore()
    }
    // An adjacent line can enter the band. Clear whole backing pixels to avoid
    // leaving a translucent seam on fractional text edges at scaled resolutions.
    c.save()
    c.resetTransform()
    const sx = c.canvas.width / bounds.width
    const sy = c.canvas.height / bounds.height
    for (const row of rows) {
      const left = Math.floor((row.left - bounds.left) * sx)
      const top = Math.floor((row.top - bounds.top) * sy)
      const right = Math.ceil((row.right - bounds.left) * sx)
      const bottom = Math.ceil((row.bottom - bounds.top) * sy)
      c.clearRect(left, top, right - left, bottom - top)
    }
    c.restore()
    births.length = index
    if (growing) frame = requestAnimationFrame(paint)
  }

  function refresh() {
    if (signal.aborted) return
    const selection = available() && !forcedColors.matches ? document.getSelection() : null
    if (!selection || selection.type !== 'Range' || !host.contains(selection.anchorNode)) {
      if (pen || frame) clear()
      return
    }
    dirty = true
    if (!frame) frame = requestAnimationFrame(paint)
  }

  function refreshDocument() {
    if (signal.aborted) return
    if (pen || frame) {
      refresh()
      return
    }
    if (pending || !available() || forcedColors.matches) return
    // Coalesce mount, focus and document changes until Vue has finished replacing the active page.
    pending = true
    queueMicrotask(() => {
      pending = false
      refresh()
    })
  }

  const capture = { capture: true, passive: true, signal }
  document.addEventListener('selectionchange', refresh, { signal })
  document.addEventListener('scroll', refresh, capture)
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('focus', refresh, { signal })
  window.addEventListener('resize', refresh, { signal })
  forcedColors.addEventListener('change', refresh, { signal })
  refreshDocument()
  return { reset: clear, refresh: refreshDocument }
}
