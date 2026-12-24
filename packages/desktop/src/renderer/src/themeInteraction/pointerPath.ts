import type { Point } from './canvas'

export interface Sample extends Point {
  time: number
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// Scan backwards so the approach to the circle doesn't count as part of the loop.
export function circleIn(path: Sample[]) {
  const end = path.at(-1)
  if (!end || path.length < 10) return
  let left = end.x
  let right = end.x
  let top = end.y
  let bottom = end.y
  let length = 0
  let twiceArea = 0
  for (let i = path.length - 2; i >= 0; i--) {
    const a = path[i]
    const b = path[i + 1]
    if (end.time - a.time > 1900) break
    left = Math.min(left, a.x)
    right = Math.max(right, a.x)
    top = Math.min(top, a.y)
    bottom = Math.max(bottom, a.y)
    length += distance(a, b)
    twiceArea += (a.x - end.x) * (b.y - end.y) - (a.y - end.y) * (b.x - end.x)
    const width = right - left
    const height = bottom - top
    const size = Math.min(width, height)
    if (size < 48 || path.length - i < 10 || size < Math.max(width, height) * 0.62) continue
    const gap = distance(a, end)
    if (gap > size * 0.2) continue
    // A circle has compactness 1. Reversals and figure eights cancel signed area.
    const area = Math.abs(twiceArea) / 2
    const compactness = 4 * Math.PI * area / (length + gap) ** 2
    if (compactness < 0.78 || area > width * height * 0.92) continue
    return { x: (left + right) / 2, y: (top + bottom) / 2, radius: (width + height) / 4, spin: Math.sign(twiceArea) }
  }
}

export function flickFrom(path: Sample[]) {
  const end = path.at(-1)
  if (!end) return
  let length = 0
  for (let i = path.length - 2; i >= 0; i--) {
    const start = path[i]
    const elapsed = end.time - start.time
    if (elapsed > 85) break
    length += distance(start, path[i + 1])
    const span = distance(start, end)
    if (span >= 105 && span > elapsed * 1.9 && span >= length * 0.97) return start
  }
}

export function nextCombo(previous: (Sample & { count: number }) | undefined, point: Sample) {
  const consecutive = previous && point.time - previous.time <= 380 && distance(previous, point) <= 32
  return { ...point, count: consecutive && previous.count < 5 ? previous.count + 1 : 1 }
}
