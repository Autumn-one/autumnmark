import type { Point } from './canvas'

export interface Sample extends Point {
  time: number
}

export interface Loop extends Point {
  trace?: Point[]
  radius: number
  spin: number
  origin: number
}

export const loopWindowMs = 1900
const minLoopPoints = 6
const minLoopSize = 44
const minLoopAspect = 0.55
const maxOpenGapRatio = 0.42
const minCompactness = 0.72
const maxFillRatio = 0.92
const minClosedWinding = 5.8
const minOpenWinding = 5.7
const maxWinding = 7.4
const minWindingPurity = 0.85

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function wheelPixels(event: WheelEvent, viewport: HTMLElement) {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
    event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientHeight : 1
  return { dx: event.deltaX * unit, dy: event.deltaY * unit }
}

function angleStep(a: Point, b: Point, cx: number, cy: number) {
  const ax = a.x - cx
  const ay = a.y - cy
  const bx = b.x - cx
  const by = b.y - cy
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
}

function validWinding(signed: number, total: number, minTurn: number, spin: number) {
  const sweep = Math.abs(signed)
  return sweep >= minTurn && sweep <= maxWinding && total > 0 &&
    sweep >= total * minWindingPurity && Math.sign(signed) === spin
}

function segmentIntersection(a: Point, b: Point, c: Point, d: Point) {
  const rx = b.x - a.x
  const ry = b.y - a.y
  const sx = d.x - c.x
  const sy = d.y - c.y
  const denom = rx * sy - ry * sx
  if (Math.abs(denom) < 1e-6) return
  const qx = c.x - a.x
  const qy = c.y - a.y
  const t = (qx * sy - qy * sx) / denom
  const u = (qx * ry - qy * rx) / denom
  if (t < 0 || t > 1 || u < 0 || u > 1) return
  return { x: a.x + t * rx, y: a.y + t * ry, t, u }
}

// Fast sparse sampling can step across the loop start between frames; evaluate the exact closed sub-polygon.
function closedLoop(hit: Point, path: Sample[], start: number, end: number): Loop | undefined {
  let left = hit.x
  let right = hit.x
  let top = hit.y
  let bottom = hit.y
  let length = 0
  let twiceArea = 0
  let previous = hit
  for (let k = start + 1; k < end; k++) {
    const point = path[k]
    left = Math.min(left, point.x)
    right = Math.max(right, point.x)
    top = Math.min(top, point.y)
    bottom = Math.max(bottom, point.y)
    length += distance(previous, point)
    twiceArea += (previous.x - hit.x) * (point.y - hit.y) - (previous.y - hit.y) * (point.x - hit.x)
    previous = point
  }
  length += distance(previous, hit)
  const width = right - left
  const height = bottom - top
  const size = Math.min(width, height)
  if (size < minLoopSize || size < Math.max(width, height) * minLoopAspect || length <= 0) return
  const area = Math.abs(twiceArea) / 2
  const compactness = 4 * Math.PI * area / length ** 2
  if (compactness < minCompactness || area > width * height * maxFillRatio) return
  const cx = (left + right) / 2
  const cy = (top + bottom) / 2
  let signed = 0
  let total = 0
  previous = hit
  for (let k = start + 1; k < end; k++) {
    const point = path[k]
    const delta = angleStep(previous, point, cx, cy)
    signed += delta
    total += Math.abs(delta)
    previous = point
  }
  const closing = angleStep(previous, hit, cx, cy)
  signed += closing
  total += Math.abs(closing)
  const spin = Math.sign(twiceArea)
  if (!validWinding(signed, total, minClosedWinding, spin)) return
  return { x: cx, y: cy, radius: (width + height) / 4, spin, origin: Math.atan2(hit.y - cy, hit.x - cx) }
}

// Scan backwards so the approach to the circle doesn't count as part of the loop.
export function circleIn(path: Sample[], keepTrace = false, windowMs = loopWindowMs): Loop | undefined {
  const n = path.length
  const end = path[n - 1]
  if (!end || n < minLoopPoints) return
  const prevEnd = path[n - 2]
  const segLeft = Math.min(prevEnd.x, end.x)
  const segRight = Math.max(prevEnd.x, end.x)
  const segTop = Math.min(prevEnd.y, end.y)
  const segBottom = Math.max(prevEnd.y, end.y)
  let left = end.x
  let right = end.x
  let top = end.y
  let bottom = end.y
  let length = 0
  let twiceArea = 0
  let best: (Loop & { gapRatio: number }) | undefined
  let traceStart = 0
  for (let i = n - 2; i >= 0; i--) {
    const a = path[i]
    const b = path[i + 1]
    if (end.time - a.time > windowMs) break
    if (i <= n - minLoopPoints &&
      Math.max(a.x, b.x) >= segLeft && Math.min(a.x, b.x) <= segRight &&
      Math.max(a.y, b.y) >= segTop && Math.min(a.y, b.y) <= segBottom) {
      const hit = segmentIntersection(a, b, prevEnd, end)
      if (hit) {
        const edges = (hit.t < 1 ? 1 : 0) + (n - 3 - i) + (hit.u > 0 ? 1 : 0)
        if (edges >= 5) {
          const closed = closedLoop(hit, path, i, n - 1)
          if (closed) {
            if (keepTrace) closed.trace = [hit, ...path.slice(i + 1, n - 1)]
            return closed
          }
        }
      }
    }
    left = Math.min(left, a.x)
    right = Math.max(right, a.x)
    top = Math.min(top, a.y)
    bottom = Math.max(bottom, a.y)
    length += distance(a, b)
    twiceArea += (a.x - end.x) * (b.y - end.y) - (a.y - end.y) * (b.x - end.x)
    const width = right - left
    const height = bottom - top
    const size = Math.min(width, height)
    if (size < minLoopSize || n - i < minLoopPoints || size < Math.max(width, height) * minLoopAspect) continue
    const gap = distance(a, end)
    const gapRatio = gap / size
    if (gapRatio > maxOpenGapRatio) continue
    // A circle has compactness 1. Reversals and figure eights cancel signed area and winding.
    const area = Math.abs(twiceArea) / 2
    const compactness = 4 * Math.PI * area / (length + gap) ** 2
    if (compactness < minCompactness || area > width * height * maxFillRatio) continue
    const cx = (left + right) / 2
    const cy = (top + bottom) / 2
    let signed = 0
    let total = 0
    for (let k = i; k < n - 1; k++) {
      const delta = angleStep(path[k], path[k + 1], cx, cy)
      signed += delta
      total += Math.abs(delta)
    }
    const spin = Math.sign(twiceArea)
    if (!validWinding(signed, total, minOpenWinding, spin)) continue
    if (!best || gapRatio < best.gapRatio) {
      traceStart = i
      best = { x: cx, y: cy, radius: (width + height) / 4, spin, gapRatio, origin: Math.atan2(a.y - cy, a.x - cx) }
    }
  }
  if (!best) return
  const loop: Loop = { x: best.x, y: best.y, radius: best.radius, spin: best.spin, origin: best.origin }
  if (keepTrace) loop.trace = path.slice(traceStart)
  return loop
}

export function flickFrom(path: Sample[], speed = 1.9) {
  const end = path.at(-1)
  if (!end) return
  let length = 0
  for (let i = path.length - 2; i >= 0; i--) {
    const start = path[i]
    const elapsed = end.time - start.time
    if (elapsed > 85) break
    length += distance(start, path[i + 1])
    const span = distance(start, end)
    if (span >= 105 && span > elapsed * speed && span >= length * 0.97) return start
  }
}

export function nextCombo(previous: (Sample & { count: number }) | undefined, point: Sample) {
  const consecutive = previous && point.time - previous.time <= 380 && distance(previous, point) <= 32
  return { ...point, count: consecutive && previous.count < 5 ? previous.count + 1 : 1 }
}
