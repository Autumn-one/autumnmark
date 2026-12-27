import { turn, unit, type Pen } from '../arcs/ink'
import { positionCanvas, responseCanvas, type Point } from '../canvas'
import { distance, type Loop, type Sample } from '../pointerPath'
import { flash, pearl, red, silver, violet } from './ink'

const { abs, atan2, hypot, min, max } = Math
const maxAge = 5200
const maxGap = 550

export interface CircleTrace extends Loop {
  progress: number
  trace: Point[]
}

export function appendSample(path: Sample[], sample: Sample) {
  const last = path.at(-1)
  if (last && sample.time - last.time > maxGap) path.length = 0
  else if (last && distance(sample, last) < 2.7) return
  while (path.length && sample.time - path[0].time > maxAge) path.shift()
  if (path.length >= 128) path.splice(0, path.length, ...path.filter((_, i) => i % 2 === 0))
  path.push(sample)
}

// Measure turning in ellipse coordinates so a shallow hand-drawn oval can still close.
// Try suffixes because the first samples often belong to a straight approach into the pane.
export function measureCircle(path: readonly Sample[], minSize = 35): CircleTrace | undefined {
  const end = path.at(-1)
  if (!end || path.length < 5) return
  let left = end.x
  let right = end.x
  let top = end.y
  let bottom = end.y
  let best: Omit<CircleTrace, 'trace'> | undefined
  let score = 0
  let start = 0
  for (let i = path.length - 2; i >= 0; i--) {
    const p = path[i]
    left = min(left, p.x)
    right = max(right, p.x)
    top = min(top, p.y)
    bottom = max(bottom, p.y)
    const rx = (right - left) / 2
    const ry = (bottom - top) / 2
    if (path.length - i < 5 || min(rx, ry) < max(minSize / 2, max(rx, ry) * 0.35)) continue
    const x = left + rx
    const y = top + ry
    const gap = hypot((p.x - end.x) / rx, (p.y - end.y) / ry)
    if (best && gap > 1.13 && path.length - i < max(14, path.length * 0.88)) continue
    let lastX = (p.x - x) / rx
    let lastY = (p.y - y) / ry
    let rotation = 0
    let total = 0
    let error = 0
    let inside = 0
    let length = 0
    let steps = 0
    let biggest = 0
    for (let j = i + 1; j < path.length; j++) {
      const u = (path[j].x - x) / rx
      const v = (path[j].y - y) / ry
      const span = Math.sqrt((u - lastX) ** 2 + (v - lastY) ** 2)
      if (span < 0.039 && j !== path.length - 1) continue
      const radius = Math.sqrt(u * u + v * v)
      const angle = atan2(lastX * v - lastY * u, lastX * u + lastY * v)
      if (radius < 0.48) inside++
      rotation += angle
      total += abs(angle)
      biggest = max(biggest, abs(angle))
      error += abs(radius - 1)
      length += span
      steps++
      lastX = u
      lastY = v
    }
    if (steps < 4 || biggest > 2.03 || inside > steps * 0.17 || !total) continue
    const sweep = abs(rotation)
    const purity = sweep / total
    const deviation = error / steps
    if (purity < 0.71 || deviation > 0.34 || sweep < 1.83 || sweep > 7.48) continue
    // Allow a small unclosed arc while rejecting zigzags, reversals and long scribbles.
    const complete =
      sweep >= 5.35 &&
      gap <= 0.93 &&
      purity > 0.78 &&
      deviation < 0.253 &&
      length + gap > 5.04 &&
      length + gap < 8.28
    const candidate =
      sweep * (purity - 0.57 * deviation) - 0.14 * gap + (0.11 * (path.length - i)) / path.length
    if (!complete && candidate <= score) continue
    best = {
      x,
      y,
      radius: (rx + ry) / 2,
      spin: Math.sign(rotation),
      origin: atan2(end.y - y, end.x - x),
      progress: complete ? 1 : min(0.98, sweep / 5.56)
    }
    score = candidate
    start = i
    if (complete) break
  }
  if (best) return { ...best, trace: path.slice(start) }
}

export function paintTrace(c: Pen, loop: CircleTrace, strength: number) {
  const { trace, spin, progress } = loop
  const end = trace[trace.length - 1]
  const hue = spin > 0 ? '#ffb870' : silver
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(trace[0].x, trace[0].y)
  for (let i = 1; i < trace.length; i++) {
    const last = trace[i - 1]
    const p = trace[i]
    c.quadraticCurveTo(last.x, last.y, (last.x + p.x) / 2, (last.y + p.y) / 2)
  }
  c.lineTo(end.x, end.y)
  if (progress === 1) c.closePath()
  const color = spin > 0 ? red : violet
  for (const [tint, width, alpha] of [
    [color, 14, 0.09],
    [color, 6, 0.33],
    [hue, 2.8, 0.85],
    [pearl, 1.1, 1]
  ] as const) {
    c.strokeStyle = tint
    c.lineWidth = width
    c.globalAlpha = strength * alpha
    c.stroke()
  }
  flash(c, end.x, end.y, 24, 0.95, hue)
  if (progress > 0.6) flash(c, trace[0].x, trace[0].y, 18, 0.8, hue)
  c.translate(loop.x, loop.y)
  c.globalAlpha = strength
  c.beginPath()
  c.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + spin * progress * turn, spin < 0)
  c.strokeStyle = hue
  c.lineWidth = 2
  c.stroke()
  c.fillStyle = pearl
  c.font = '600 11px system-ui'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText((spin > 0 ? '↻ ' : '↺ ') + Math.floor(progress * 100) + '%', 0, 0)
}

export function circleTracker(host: HTMLElement, full: boolean) {
  const path: Sample[] = []
  let layer: { pen: Pen; area: DOMRect } | undefined
  let current: CircleTrace | undefined
  let updated = 0
  let frame = 0

  function reset() {
    path.length = 0
    cancelAnimationFrame(frame)
    frame = 0
    current = undefined
    layer?.pen.canvas.remove()
    layer = undefined
  }

  function render(now: number) {
    frame = 0
    if (!current || !layer) return
    const age = now - updated
    const done = current.progress === 1
    const opacity = 1 - unit((age - (done ? 0 : 210)) / (done ? 490 : 340))
    if (opacity <= 0) {
      layer.pen.canvas.remove()
      layer = undefined
      current = undefined
      return
    }
    const { area, pen } = layer
    pen.clearRect(0, 0, area.width, area.height)
    pen.save()
    pen.translate(-area.left, -area.top)
    paintTrace(pen, current, opacity * (full ? 1 : 0.73))
    pen.restore()
    frame = requestAnimationFrame(render)
  }

  function show(loop: CircleTrace) {
    current = loop
    updated = performance.now()
    if (!layer) {
      const bounds = host.getBoundingClientRect()
      const left = max(0, bounds.left)
      const top = max(0, bounds.top)
      const area = new DOMRect(
        left,
        top,
        min(innerWidth, bounds.right) - left,
        min(innerHeight, bounds.bottom) - top
      )
      if (area.width <= 0 || area.height <= 0) return
      const pen = responseCanvas(area.width, area.height, 'circle-trace', 1100000)
      if (!pen) return
      pen.canvas.dataset.design = 'youji'
      pen.canvas.style.mixBlendMode = 'screen'
      positionCanvas(pen, bounds, area)
      layer = { pen, area }
    }
    layer.pen.canvas.dataset.direction = loop.spin > 0 ? 'clockwise' : 'counterclockwise'
    if (!frame) frame = requestAnimationFrame(render)
  }

  function follow(samples: readonly Sample[], cast: (loop: Loop) => void) {
    for (const p of samples) appendSample(path, p)
    const loop = measureCircle(path)
    if (!loop) return
    show(loop)
    if (loop.progress === 1) {
      path.splice(0, path.length - 1)
      cast(loop)
    }
  }

  return {
    reset,
    follow,
    breakPath() {
      path.length = 0
    }
  }
}
