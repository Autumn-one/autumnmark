import type { Pen } from '../arcs/ink'
import { sprite } from './sprites'

const { sin, cos, PI, abs, min, max, floor, pow, hypot, atan2 } = Math

export interface Viewport {
  width: number
  height: number
}
type Stop = string | [number, string]
type Ink = string | CanvasGradient

export const tau = 2 * PI
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const phase = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const ramp = (t: number, a: number, b: number) => smooth(phase(t, a, b))
export const ease = (t: number) => 1 - (1 - clamp(t)) ** 3
export const envelope = (t: number, a: number, b: number, c: number, d: number) =>
  ramp(t, a, b) * (1 - ramp(t, c, d))
export function random(seed: number) {
  const x = sin(seed * 398.7334 + 7.319) * 41713.875
  return x - floor(x)
}
function grade(g: CanvasGradient, colors: Stop[]) {
  colors.forEach((v, i) => {
    if (typeof v === 'string') g.addColorStop(i / (colors.length - 1), v)
    else g.addColorStop(v[0], v[1])
  })
  return g
}
export function linear(c: Pen, x: number, y: number, xx: number, yy: number, ...v: Stop[]) {
  return grade(c.createLinearGradient(x, y, xx, yy), v)
}
function radial(c: Pen, x: number, y: number, r: number, ...v: Stop[]) {
  return grade(c.createRadialGradient(x, y, 0, x, y, r), v)
}
export function transform(
  c: Pen,
  x: number,
  y: number,
  scale: number,
  angle: number,
  f: () => void,
  ys = scale
) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, ys)
  f()
  c.restore()
}
export function alpha(c: Pen, a: number, f: () => void) {
  if (a <= 0) return
  c.save()
  c.globalAlpha *= clamp(a)
  f()
  c.restore()
}
export function rect(c: Pen, x: number, y: number, w: number, h: number, col: Ink) {
  c.fillStyle = col
  c.fillRect(x, y, w, h)
}
export function ellipse(c: Pen, x: number, y: number, w: number, h: number, col: Ink, a = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, a, 0, tau)
  c.fillStyle = col
  c.fill()
}
export function halo(c: Pen, x: number, y: number, w: number, h: number, col: string, a = 0) {
  if (w <= 0 || h <= 0) return
  transform(
    c,
    x,
    y,
    w,
    a,
    () => rect(c, -1, -1, 2, 2, radial(c, 0, 0, 1, col, col.slice(0, 7) + '00')),
    h
  )
}
export function path(c: Pen, d: Path2D | string, fill: Ink | null, line?: Ink, b = 1) {
  const p = typeof d === 'string' ? new Path2D(d) : d
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.lineWidth = b
    c.strokeStyle = line
    c.stroke(p)
  }
  return p
}
export function polyline(pts: number[][], close = false) {
  const p = new Path2D()
  for (const [x, y] of pts) p.lineTo(x, y)
  if (close) p.closePath()
  return p
}
export function stroke(c: Pen, d: Path2D | string, col: Ink, width: number) {
  path(c, d, null, col, width)
}
export function light(c: Pen, d: Path2D | string, width = 1, v = 1) {
  alpha(c, v, () => {
    c.globalCompositeOperation = 'lighter'
    if (width > 1.3) stroke(c, d, '#ff1d0908', width * 22)
    stroke(c, d, '#e3060b10', width * 12)
    stroke(c, d, '#ff140d23', width * 6.8)
    stroke(c, d, '#ff110f74', width * 2.9)
    stroke(c, d, '#ff735ce8', width * 1.38)
    stroke(c, d, '#fff3ca', width * 0.62)
  })
}
export function spark(c: Pen, x: number, y: number, r: number, angle = 0) {
  if (r <= 0.05) return
  c.save()
  c.globalCompositeOperation = 'lighter'
  halo(c, x, y, r * 2.8, r * 2.8, '#ff161185')
  halo(c, x, y, r * 5.8, r * 0.17, '#ff3527d5', angle)
  halo(c, x, y, r * 0.85, r * 0.72, '#ff9864f0')
  ellipse(c, x, y, r * 0.4, r * 0.2, '#fff8d9', angle)
  c.restore()
}
export function bolt(
  c: Pen,
  x: number,
  y: number,
  X: number,
  Y: number,
  seed: number,
  bend = 0.1,
  n = 22,
  branches = 0,
  thick = 1
) {
  const dx = X - x,
    dy = Y - y,
    l = hypot(dx, dy)
  if (l < 1) return
  const pts = []
  const steps = n >= 16 ? n * 2 : n
  for (let i = 0; i <= steps; i++) {
    const u = i / steps,
      k = sin(u * PI) ** 0.55
    let o = 0
    for (let f = 2; f <= steps * 1.2; f *= 2) {
      const v = u * f,
        idx = floor(v),
        s = seed + f * 97
      o += mix(random(idx + s) - 0.5, random(idx + 1 + s) - 0.5, v % 1) * 2.3 * (2 / f) ** 0.73
    }
    o *= k * bend
    const v = u + (((random(seed - i * 4) - 0.5) * 1.76) / steps) * k
    const xx = x + dx * v - dy * o,
      yy = y + dy * v + dx * o
    pts.push([xx, yy])
    if (branches && i > 1 && i < steps * 0.85 && i % 13 === 5) {
      const a = atan2(dy, dx) + (random(seed + i * 34) > 0.5 ? -1 : 1) * (0.34 + random(i - seed))
      const d = l * (0.08 + 0.23 * random(i - seed))
      alpha(c, 0.5, () =>
        bolt(c, xx, yy, xx + d * cos(a), yy + d * sin(a), seed + 33 * i, 0.165, 12, 0, thick * 0.43)
      )
    }
  }
  light(c, polyline(pts), thick)
}
export function silk(
  c: Pen,
  x: number,
  y: number,
  X: number,
  Y: number,
  wind: number,
  t: number,
  seed: number,
  w: number,
  dark = false
) {
  const points = [],
    edge = [],
    n = 32,
    dx = X - x,
    dy = Y - y,
    len = max(1, hypot(dx, dy))
  for (let j = 0; j <= n; j++) {
    const u = j / n,
      k = sin(u * PI) ** 0.7
    const f =
      k *
      wind *
      (sin(6.6 * u - t * 4 + seed) +
        0.42 * sin(u * 11 - t * 3 + seed * 0.62) +
        0.17 * sin(u * 19 - t * 7))
    const b = w * pow(1 - u, 0.83) * (0.57 + 0.32 * sin(10 * u + seed + t * 4)) * min(1, 7 * u)
    const xx = x + dx * u + (dy * f) / len,
      yy = y + dy * u - (dx * f) / len
    points.push([xx, yy])
    edge.push([xx + (dy * b) / len, yy - (dx * b) / len])
  }
  const shade = dark
    ? ['#120d118e', '#0d090cba', '#240f1740', '#1b0e1100']
    : ['#fc4b2b52', '#90151293', '#f32d222e', '#ff291100']
  path(c, polyline(points.concat(edge.reverse()), true), linear(c, x, y, X, Y, ...shade))
  stroke(
    c,
    polyline(points),
    linear(
      c,
      x,
      y,
      X,
      Y,
      ...(dark ? ['#70332e91', '#27121500'] : ['#ff9c6991', '#fc2a1bad', '#ff130800'])
    ),
    0.29 + w * 0.032
  )
}
export function drift(
  c: Pen,
  x: number,
  y: number,
  t: number,
  s: number,
  amount: number,
  dir = -1,
  seed = 0
) {
  const n = amount
  for (let i = 0; i < n; i++) {
    const j = i + seed,
      a = random(j + 70) * tau,
      u = (t * (0.63 + random(j + 7) * 0.4) + random(j + 89)) % 1
    const d = s * (0.26 + random(j + 5)) * (0.3 + 0.7 * u),
      b = random(j + 171) ** 2
    const X = x + d * cos(a) + s * 0.14 * sin(a + u * 5),
      Y = y + d * 0.65 * sin(a) + dir * u * s
    alpha(c, sin(PI * u) * (0.5 + b * 0.5), () => {
      ellipse(
        c,
        X,
        Y,
        b * 3 + 0.63,
        b * 0.91 + 0.31,
        i % 4 === 1 ? '#f9c48b' : '#ff5231',
        a + u + t
      )
      if (b > 0.61) halo(c, X, Y, b * 10, b * 8, '#f827158f')
    })
  }
}
export function fissure(c: Pen, x: number, y: number, w: number, rot: number, t: number) {
  if (w < 2) return
  transform(c, x, y, 1, rot, () => {
    halo(c, 0, 0, w * 1.2, w * 0.28, '#d22216a5')
    const pts: [number, number][] = []
    for (let i = 0; i <= 36; i++)
      pts.push([
        w * (i / 18 - 1),
        sin(i * 0.8 + t * 3.5) * w * 0.034 + (0.5 - random(i + 37)) * w * 0.057
      ])
    path(
      c,
      polyline(
        [
          ...pts,
          ...pts
            .slice()
            .reverse()
            .map(([a, b]) => [a, b + w * 0.1 * (1 - abs(a) / w)])
        ],
        true
      ),
      '#0c090c'
    )
    light(c, polyline(pts), 1.55, 0.82)
    for (let i = 0; i < 4; i++) {
      const j = i * 7 + 6
      alpha(c, 0.65, () =>
        bolt(
          c,
          ...pts[j],
          pts[j][0] + (i % 2 ? 1 : -1) * w * 0.22,
          (i % 2 ? 1 : -1) * w * 0.31,
          7 * i + 3,
          0.18,
          9,
          0,
          0.76
        )
      )
    }
  })
}
export function fog(c: Pen, x: number, y: number, w: number, t: number, n: number) {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.88 + random(i * 7)) % 1
    const r = 71 + u * (68 + 104 * random(i - 15))
    alpha(c, 0.88 * sin(PI * u), () =>
      transform(
        c,
        x + (random(i + 8) - 0.5) * w + 23 * sin(t * 3 + i),
        y - u * 84,
        r,
        t + i,
        () => {
          sprite(c, 'smoke', -0.5, -0.5, 1, 1)
        }
      )
    )
  }
}
