import { unit, turn as TAU, type Pen } from '../arcs/ink'
import { arc, line, flash as flare, glow, smooth, red, silver, violet, pearl as white } from './ink'

const { sin, cos, hypot, min, max, PI } = Math

export function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Keep particle paths reproducible when seeking in the gallery or skipping frames in a busy pane.
const rng = random(11233)
export const stars = Array.from({ length: 310 }, () => ({
  a: TAU * rng(),
  p: rng(),
  v: rng(),
  u: rng(),
  w: rng(),
  q: rng(),
  s: rng()
}))
export const rose = '#ff6256',
  amber = '#ff9b38',
  gold = '#ffe0a0',
  indigo = '#7352ff',
  ice = '#a4cbff',
  plum = '#e9a1ff'
const colorHot = [red, gold, amber, rose, white, amber],
  colorCold = [violet, silver, ice, plum, white, indigo]

export const phase = (t: number, start: number, end: number) => unit((t - start) / (end - start))
export const smoothstep = (t: number, start: number, end: number) => smooth(phase(t, start, end))
export const pulse = (t: number, start: number, rise: number, fall: number, end: number) =>
  smoothstep(t, start, rise) * (1 - smoothstep(t, fall, end))

export function burst(
  g: Pen,
  r: number,
  u: number,
  warm: boolean,
  n = 124,
  aspect = 0.76,
  spin = 0.45
) {
  if (u <= 0 || u >= 1) return
  const colors = warm ? colorHot : colorCold
  for (let i = 0; i < n; i++) {
    const s = stars[i],
      t = unit((u - 0.095 * s.p) * (1.08 + s.w * 0.25)),
      a = s.a + spin * t
    if (t <= 0 || t >= 1) continue
    const z = (s.q - 0.35) * min(0.85, t * 1.38),
      perspective = 1 / (1 - z)
    const lum = pulse(t, 0, 0.095, 0.46, 0.98) * (0.35 + s.q * 0.67)
    const reach = r * (0.22 + s.u * 0.87) * perspective * (1 - (1 - t) ** 2)
    const x = reach * cos(a),
      y = reach * sin(a) * aspect + (warm ? -0.32 : 0.64) * r * t * t
    const len = r * (0.015 + s.v * 0.083) * (1 - t) * perspective
    const col = colors[i % 6]
    line(
      g,
      x,
      y,
      x - len * cos(a),
      y - len * sin(a) * aspect,
      (0.48 + s.q * 1.24) * perspective,
      col,
      lum
    )
    if (s.w > 0.64) glow(g, x, y, r * (0.018 + 0.025 * s.q), col, lum * 0.85)
    if (s.v > 0.95) flare(g, x, y, r * 0.05, lum, col, s.a)
  }
}
export function strand(
  g: Pen,
  r: number,
  time: number,
  count: number,
  col: string,
  a: number,
  dx = 0,
  dy = 0,
  flat = 1,
  dir = 1
) {
  if (a <= 0.001) return
  g.save()
  g.translate(dx, dy)

  for (let i = 0; i < count; i++) {
    const s = stars[i + 151],
      z = dir * (time + s.a)
    const radius = r * (0.965 + s.w * 0.066)
    const length = (0.1 + s.p * 0.46) * PI * dir
    arc(g, radius, z, -length, col, a * (0.39 + 0.5 * s.u), 0.47 + s.v * 0.65, flat)
    const x = cos(z) * radius,
      y = sin(z) * radius * flat
    if (i % 5 === 0) flare(g, x, y, r * 0.09, a * 0.96, col, z)
    else glow(g, x, y, r * 0.022, col, a * 0.76)
  }
  g.restore()
}
export function ripple(
  g: Pen,
  x: number,
  y: number,
  r: number,
  t: number,
  color: string,
  a: number
) {
  for (let i = 0; i < 5; i++) {
    const p = (t + i * 0.2) % 1
    const fade = a * sin(p * PI) ** 1.3
    arc(
      g,
      r * (0.15 + p),
      0,
      TAU,
      i % 2 ? color : white,
      fade * 0.54,
      0.45 + (1 - p) * 1.13,
      0.123,
      x,
      y
    )
    if (i % 2 === 1) strand(g, r * (0.15 + p), -t * TAU + i, 8, color, fade, x, y, 0.125)
  }
  glow(g, x, y, r * 1.12, color, a * 0.57, 0.094)
}
export function glyphOrbit(g: Pen, r: number, time: number, a: number, col: string, dir = 1) {
  if (a <= 0.002) return
  g.save()
  g.rotate(dir * time)
  g.globalAlpha *= unit(a)
  arc(g, r, 0, TAU, col, 0.65, 0.85)
  arc(g, r * 1.039, 0, TAU, col, 0.58, 1.18)
  for (let i = 0; i < 48; i++) {
    const z = (TAU * i) / 48,
      s = cos(z),
      l = sin(z)
    const inner = i % 6 === 0 ? 0.935 : i % 3 === 0 ? 0.965 : 0.986
    line(
      g,
      s * r * inner,
      l * r * inner,
      s * r * 1.03,
      l * r * 1.03,
      i % 3 ? 0.65 : 1.15,
      i % 3 ? col : white,
      i % 3 ? 0.56 : 0.86
    )
    if (i % 3 === 0) arc(g, r * 1.072, z + 0.05, TAU / 16 - 0.1, col, 0.68, 0.75)
    if (i % 6 === 0) {
      g.save()
      g.rotate(z)
      g.beginPath()
      g.moveTo(r * 0.905, 0)
      g.lineTo(r * 1.02, -r * 0.03)
      g.lineTo(r * 1.122, 0)
      g.lineTo(r * 1.02, r * 0.03)
      g.closePath()
      g.strokeStyle = col
      g.lineWidth = 0.85
      g.stroke()
      flare(g, r * 1.02, 0, r * 0.12, 0.96, white)
      g.restore()
    }
  }
  g.restore()
}
export function flame(g: Pen, r: number, t: number, seed: number, a: number, warm = true) {
  if (a <= 0.003 || r <= 0) return
  const sign = warm ? 1 : -1
  const seedPoint = stars[seed + 29]
  const start = seedPoint.a + t * sign * (1.2 + 0.2 * seedPoint.q),
    len = -sign * (1.05 + 0.88 * seedPoint.p)
  const h = (1.05 + 0.62 * seedPoint.u) * r
  const pts: { x: number; y: number; w: number }[] = []
  for (let i = 0; i <= 53; i++) {
    const u = i / 53,
      z = start + len * u
    const d = r * (0.7 + 0.46 * u + 0.113 * sin(4.5 * u + seedPoint.v * TAU) + seedPoint.s * 0.23)
    const X = d * cos(z),
      Y = d * sin(z),
      Z = 0.88 * d * sin(z + seedPoint.s * TAU)
    const perspective = 1 / (1 - (0.19 * Z) / h)
    pts.push({
      x: X * perspective,
      y: (Y * (0.65 + 0.28 * seedPoint.u) + Z * (0.18 + 0.28 * seedPoint.p)) * perspective,
      w: sin(PI * u) ** 1.3 * (0.01 + 0.049 * seedPoint.v) * r * perspective
    })
  }
  g.save()
  const weight = g.globalAlpha
  for (let layer = 0; layer < 4; layer++) {
    const col = warm ? [red, rose, amber, gold][layer] : [indigo, violet, plum, silver][layer]
    const half = [1.98, 1.12, 0.32, 0.07][layer]
    const shift = [0, -0.33, 0.04, 0.21][layer]
    g.beginPath()
    // Walk the two offset sides in opposite directions to form a single tapered ribbon.
    for (const side of [-1, 1]) {
      for (let i = 0; i < pts.length; i++) {
        const j = side === 1 ? pts.length - 1 - i : i,
          p = pts[j],
          u = pts[max(0, j - 1)],
          v = pts[min(pts.length - 1, j + 1)]
        const f = ((side * half + shift) * p.w) / max(0.01, hypot(v.x - u.x, v.y - u.y))
        g.lineTo(p.x - (v.y - u.y) * f, p.y + (v.x - u.x) * f)
      }
    }
    g.closePath()
    const grad = g.createLinearGradient(
      pts[0].x,
      pts[0].y,
      pts[pts.length - 1].x,
      pts[pts.length - 1].y
    )
    grad.addColorStop(0, col + '4d')
    grad.addColorStop(0.31, col)
    grad.addColorStop(0.74, col + '84')
    grad.addColorStop(1, col + '00')
    g.fillStyle = grad
    g.globalAlpha = weight * a * [0.075, 0.21, 0.5, 0.96][layer]
    g.fill()
    if (layer === 2) {
      for (let j = 2; j < pts.length - 3; j += 2) {
        const p = pts[j],
          s = stars[j + seed]
        glow(g, p.x, p.y + s.q * p.w, p.w * 1.9 + 2, col, a * 0.13 * sin((j * PI) / 53))
        if (s.q > 0.49)
          line(g, p.x, p.y + p.w * 0.44, pts[j + 1].x, pts[j + 1].y + p.w * 0.34, 0.54, white, 0.72)
      }
    }
  }
  g.restore()
  glow(g, pts[0].x, pts[0].y, 0.086 * r, warm ? gold : silver, a)
}
