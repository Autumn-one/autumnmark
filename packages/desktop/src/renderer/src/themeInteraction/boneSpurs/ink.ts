import { unit as clamp, turn as tau, type Pen } from '../arcs/ink'

const { sin, cos, abs, atan2, round, min, max, pow, PI } = Math

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const green = '#103d36',
  deep = '#092e29',
  red = '#b6281a',
  light = '#e65f38'
export type Pair = [number, number]
export type Curve = (t: number) => Pair
type Paint = string | CanvasGradient

// Keep the bristles and ink flecks in the same places as a gesture advances.
export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

export function place(
  g: Pen,
  x: number,
  y: number,
  a: number,
  w: number,
  h: number,
  draw: () => void,
  alpha = 1
) {
  if (alpha <= 0 || abs(w * h) < 0.000001) return
  g.save()
  g.translate(x, y)
  g.rotate(a)
  g.scale(w, h)
  g.globalAlpha *= clamp(alpha)
  draw()
  g.restore()
}

export function path(g: Pen, d: string | Path2D, fill: Paint | null, stroke?: Paint, width = 1) {
  const p = typeof d === 'string' ? new Path2D(d) : d
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
  if (stroke) {
    g.lineWidth = width
    g.strokeStyle = stroke
    g.stroke(p)
  }
}

export function line(g: Pen, d: string | Path2D, color: Paint, width = 1) {
  path(g, d, null, color, width)
}

export function dot(g: Pen, x: number, y: number, r: number, col: Paint, h = r, rot = 0) {
  if (r <= 0 || h <= 0) return
  g.beginPath()
  g.ellipse(x, y, r, h, rot, 0, tau)
  g.fillStyle = col
  g.fill()
}

export function gradient(g: Pen, x: number, y: number, u: number, v: number, ...colors: string[]) {
  const grad = g.createLinearGradient(x, y, u, v)
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
  return grad
}

export function haze(g: Pen, x: number, y: number, r: number, col: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, col)
  grad.addColorStop(1, col.slice(0, 7) + '00')
  dot(g, x, y, r, grad)
}

export function brush(
  g: Pen,
  point: Curve,
  width: (t: number) => number,
  color: string,
  seed: number,
  from = 0,
  to = 1,
  rough = true
) {
  if (to - from < 0.007) return
  const r = generator(seed)
  const n = rough ? 58 : 86,
    points: number[][] = []
  for (let i = 0; i <= n; i++) {
    const t = mix(from, to, i / n)
    const [x, y] = point(t)
    const [u, v] = point(t + 0.0001)
    const a = atan2(v - y, u - x)
    points.push([
      x,
      y,
      -sin(a),
      cos(a),
      width(t) * min(1, (n - i) * 0.22 + 0.055, (i + 0.18) * 0.19)
    ])
  }
  const band = (
    offset: number,
    w: number,
    col: string,
    opacity: number,
    jitter: number,
    lo: number,
    hi: number
  ) => {
    g.beginPath()
    const f = r() * tau
    for (const side of [1, -1]) {
      for (let i = lo; i <= hi; i++) {
        const j = side === 1 ? i : hi + lo - i
        const [x, y, a, b, thick] = points[j]
        const d =
          thick *
          (offset + side * w * 0.5 + (r() - 0.5) * jitter + sin(f + j * 0.21) * jitter * 0.55)
        g.lineTo(x + a * d, y + b * d)
      }
    }
    g.save()
    g.globalAlpha *= opacity
    g.fillStyle = col
    g.fill()
    g.restore()
  }
  if (rough) band(0, 1.6, color, 0.14, 0.29, 0, n)
  band(0, 0.89, color, 0.96, rough ? 0.169 : 0, 0, n)
  if (rough) {
    for (let i = 0; i < 19; i++) {
      const lo = round(r() ** 1.6 * 41),
        hi = min(n, lo + 5 + round(r() * 48))
      const off = (r() - 0.5) * 2.16
      band(off, 0.013 + r() * 0.067, i % 6 ? color : '#fcf6de', 0.25 + r() * 0.61, 0.055, lo, hi)
    }
  }
}

export function thrown(
  g: Pen,
  s: number,
  randSeed: number,
  n: number,
  inner: number,
  outer: number,
  alpha = 1,
  axis = 0,
  span = tau
) {
  const r = generator(randSeed)
  for (let i = 0; i < n; i++) {
    const angle = axis + span * (r() - 0.5) + s * 0.31
    const rad = mix(inner, outer, r()) * s
    const w = 0.31 + pow(r(), 4) * 2.2
    const axisY = sin(angle) * rad
    g.save()
    g.globalAlpha *= clamp(alpha) * (0.31 + r() * 0.65)
    dot(g, cos(angle) * rad, axisY, w, i % 5 ? deep : red, w * (1 + 2 * r()), angle - 1.4)
    g.restore()
  }
}

export function shadow(
  g: Pen,
  x: number,
  y: number,
  a: number,
  w: number,
  h: number,
  col = '#112f29aa'
) {
  place(g, x, y, a, w, h, () => haze(g, 0, 0, 1, col))
}

export function streak(
  g: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  width: number,
  ink = deep,
  seed = 29,
  from = 0,
  to = 1,
  bend = 0
) {
  brush(
    g,
    (t) => [mix(x, u, t), mix(y, v, t) + sin(t * PI) * bend],
    (t) => width * pow(max(0, sin(PI * t)), 0.72),
    ink,
    seed,
    from,
    to,
    width > 3
  )
}

export function scars(g: Pen, x: number, y: number, r: number, seed: number) {
  const rand = generator(seed)
  place(g, x, y, -0.15, r, r, () => {
    dot(g, 0, 0, 1, '#1e382ebc', 0.14)
    for (let i = 0; i < 19; i++) {
      const a = rand() * tau,
        d = 0.3 + rand() * 1.1
      const X = cos(a) * d,
        Y = sin(a) * d * 0.36
      const k = 0.1 + rand() * 0.08
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(X * 0.32, Y * 0.4 - k * 0.3)
      g.lineTo(X * 0.43, Y * 0.4)
      g.lineTo(X * 0.65, Y * 0.81)
      g.lineTo(X * 0.72, Y * 0.76)
      g.lineTo(X, Y)
      g.lineTo(X * 0.74, Y * 0.8)
      g.lineTo(X * 0.65, Y * 0.85)
      g.lineTo(X * 0.36, Y * 0.45 + k * 0.24)
      g.closePath()
      g.fillStyle = i % 6 ? '#0d302ab2' : '#ac3126ae'
      g.fill()
    }
  })
}
