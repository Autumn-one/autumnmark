import type { Pen } from '../arcs/ink'
import { alpha, clamp, mix, polyline, random, ramp, stroke, transform } from './brush'
import { ready, sprite } from './sprites'

type Pair = [number, number]

// A shard is the part of the artwork closest to one seed. Cutting along shared
// bisectors keeps the pieces aligned until the instant the sword breaks.
function cell([x, y]: Pair, centers: Pair[], width: number, height: number) {
  let polygon: Pair[] = [
    [-width, -height],
    [width, -height],
    [width, height],
    [-width, height]
  ]
  for (const [cx, cy] of centers) {
    const dx = cx - x,
      dy = cy - y
    if (!dx && !dy) continue
    const offset = ([a, b]: Pair) => (a - (x + cx) / 2) * dx + (b - (y + cy) / 2) * dy
    const clipped: Pair[] = []
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        b = polygon[(i + 1) % polygon.length]
      const p = offset(a),
        q = offset(b)
      if (p <= 0) clipped.push(a)
      if (p * q < 0) clipped.push([mix(a[0], b[0], p / (p - q)), mix(a[1], b[1], p / (p - q))])
    }
    polygon = clipped
  }
  return polyline(polygon, true)
}

function fracture(blade: boolean) {
  const w = blade ? 110 : 100,
    h = blade ? 222 : 125,
    seed = blade ? 775 : 810
  const centers = Array.from({ length: blade ? 121 : 64 }, (_, i): Pair => [
    (random(seed + 13 * i) * 2 - 1) * w,
    (random(seed + i * 33 + 9) * 2 - 1) * h
  ])
  const pieces = centers.map(([x, y], i) => ({
    x,
    y,
    i,
    clip: cell([x, y], centers, w, h),
    angle: blade
      ? Math.atan2(y * 0.29, x * 1.5 + 24 * Math.sin(i)) + Math.sin(i * 13) * 0.53
      : Math.atan2(y, x) + 0.51 * Math.cos(i)
  }))
  const sheet = document.createElement('canvas')
  sheet.width = w * 4
  sheet.height = h * 4
  const pen = sheet.getContext('2d')
  if (pen) {
    pen.scale(2, 2)
    pen.translate(w, h)
    sprite(pen, blade ? 'sword' : 'skull', -w, -h, w * 2, h * 2)
    pen.globalCompositeOperation = 'source-atop'
    for (const part of pieces) {
      stroke(pen, part.clip, '#ff5c38', 2.6)
      stroke(pen, part.clip, '#fff2c8', 0.87)
    }
  }
  return { sheet, pieces, w, h }
}

const fragments = new Map<boolean, ReturnType<typeof fracture>>()
export function shatter(c: Pen, progress: number, blade: boolean) {
  if (!ready() || progress >= 1) return
  let cut = fragments.get(blade)
  if (!cut) {
    cut = fracture(blade)
    fragments.set(blade, cut)
  }
  const { sheet, pieces, w, h } = cut
  for (const { x, y, i, clip, angle } of pieces) {
    const t = clamp(progress - 0.06 * random(i + 73))
    const distance = (1 - Math.exp(-t * 4.5)) * (0.2 + random(i * 7)) * (blade ? 457 : 274)
    const X = x + distance * Math.cos(angle),
      Y = y + distance * Math.sin(angle) * 0.7 + t * t * 128
    const z = (1 - ramp(t, 0.3, 0.99)) * (1 + Math.sin(i) * t * 0.7)
    if (z <= 0) continue
    alpha(c, 1 - ramp(t, 0.28 + 0.12 * random(i), 0.66 + random(i - 3) * 0.34), () => {
      transform(
        c,
        X,
        Y,
        z * Math.cos(progress * 11 * random(i + 9)),
        t * (random(i) * 14 - 7),
        () => {
          c.translate(-x, -y)
          c.clip(clip)
          c.drawImage(sheet, -w, -h, w * 2, h * 2)
        },
        z
      )
    })
  }
}
