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
  allowed: () => boolean,
  signal: AbortSignal
) {
  const design = designFor(id)
  if (!design) return
  const draw = design.selection
  let down = false
  let dirty = false
  let frame = 0
  let lastChange = 0
  let start = 0
  let pen: CanvasRenderingContext2D | undefined
  let bounds = new DOMRect()
  let backwards = false
  let fromRight = false
  let rows: Row[] = []
  let births = new Map<string, number>()

  function clear() {
    cancelAnimationFrame(frame)
    frame = 0
    dirty = false
    pen?.canvas.remove()
    pen = undefined
    rows = []
    births.clear()
  }

  function measure(now: number) {
    const selection = document.getSelection()
    if (
      !selection?.rangeCount ||
      selection.isCollapsed ||
      !host.contains(selection.anchorNode) ||
      !host.contains(selection.focusNode)
    )
      return
    const range = selection.getRangeAt(0)
    const anchor =
      range.startContainer instanceof Element
        ? range.startContainer
        : range.startContainer.parentElement
    const container = anchor?.closest('.mu-container')
    if (!container || !container.contains(range.endContainer)) return
    const box = host.getBoundingClientRect()
    const left = Math.max(box.left, 0)
    const top = Math.max(box.top, 0)
    const width = Math.min(box.right, window.innerWidth) - left
    const height = Math.min(box.bottom, window.innerHeight) - top
    if (width <= 0 || height <= 0) return
    bounds = new DOMRect(left, top, width, height)
    rows = selectedRows(textRects(range, bounds), bounds)
    backwards =
      selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset
    fromRight = backwards !== (getComputedStyle(container).direction === 'rtl')
    if (backwards) rows.reverse()
    if (!rows.length) return
    if (!pen) {
      pen = responseCanvas(width, height, 'selection', 2000000)
      if (!pen) return
      pen.canvas.dataset.design = scene.effect
      positionCanvas(pen, bounds, left, top)
      pen.translate(-left, -top)
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      start = now
    }
    pen.canvas.dataset.direction = backwards ? 'backward' : 'forward'
    lastChange = now
  }

  function paint(now: number) {
    frame = 0
    if (!allowed() || (id === 'haku' && host.closest('[data-haku-wind-only]'))) {
      clear()
      return
    }
    if (dirty) {
      dirty = false
      rows = []
      measure(now)
    }
    const age = now - lastChange
    if (!pen || !rows.length || (!down && age >= 780)) {
      clear()
      return
    }
    const c = pen
    c.clearRect(bounds.left, bounds.top, bounds.width, bounds.height)
    const next = new Map<string, number>()
    const opacity = (full ? 0.86 : 0.68) * (down ? 1 : unit((780 - age) / 340))
    let index = 0
    for (const row of rows) {
      const width = row.right - row.left
      const height = row.bottom - row.top
      const pitch = Math.min(64, Math.max(28, height * 2))
      const edge = fromRight ? row.right : row.left
      c.save()
      c.translate(edge, row.top + height / 2)
      c.scale(fromRight ? -1 : 1, 1)
      c.beginPath()
      c.rect(0, -height / 2, width, height)
      c.clip()
      for (let x = 0; x < width && index < 1200; x += pitch) {
        const key = row.top + '/' + edge + '/' + x
        const birth = births.get(key) ?? now + Math.min(165, index * 12) * (down ? 0.25 : 1)
        next.set(key, birth)
        const t = unit((now - birth) / 210)
        const scale = Math.min(width, pitch) / 40
        c.save()
        c.translate(x + scale * 20, 0)
        c.scale(scale, height / 20)
        c.globalAlpha = opacity * (0.34 + t * 0.66)
        draw(c, { t, a: (now - start) / 270, i: index, power: opacity, accent: scene.primary })
        c.restore()
        index++
      }
      // Preserve contrast through the middle of the glyphs, leaving the growing edges in full detail.
      const mask = c.createLinearGradient(0, -height / 2, 0, height / 2)
      mask.addColorStop(0, '#000')
      mask.addColorStop(0.18, '#000c')
      mask.addColorStop(0.36, '#0005')
      mask.addColorStop(0.65, '#0005')
      mask.addColorStop(0.85, '#000c')
      mask.addColorStop(1, '#000')
      c.globalCompositeOperation = 'destination-in'
      c.fillStyle = mask
      c.fillRect(0, -height / 2, width, height)
      c.restore()
    }
    births = next
    // Leave a held selection painted without running an idle animation loop.
    if (!down || age < 410) frame = requestAnimationFrame(paint)
  }

  function refresh() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(paint)
  }

  function reset() {
    down = false
    clear()
  }
  const capture = { capture: true, passive: true, signal }
  document.addEventListener(
    'pointerdown',
    (event) => {
      reset()
      down = event.button === 0 && event.target instanceof Element && host.contains(event.target)
    },
    capture
  )
  document.addEventListener(
    'pointerup',
    () => {
      if (!down) return
      down = false
      if (pen) {
        lastChange = performance.now()
        if (!frame) frame = requestAnimationFrame(paint)
      }
    },
    capture
  )
  document.addEventListener('selectionchange', refresh, { signal })
  document.addEventListener(
    'scroll',
    () => {
      if (down) refresh()
      else clear()
    },
    capture
  )
  document.addEventListener('pointercancel', reset, capture)
  window.addEventListener('blur', reset, { signal })
  window.addEventListener('resize', reset, { signal })
  return { reset }
}
