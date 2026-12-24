import { unit as sat, turn as tau, type Pen } from '../arcs/ink'

const { sin, cos, pow, floor, max, min, hypot, PI: pi } = Math
export type Curve = (t: number) => [number, number]

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ramp = (a: number, b: number, x: number) => sat((x - a) / (b - a))
export const smooth = (a: number, b: number, x: number) => {
  const t = ramp(a, b, x)
  return t * t * (3 - 2 * t)
}
// The same seed keeps splashes and branches in place as the stroke moves between frames.
export function rand(seed: number) {
  let n = seed | 0
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}
export const inks = ['#14233b', '#30283a', '#344159', '#77524a']
export const gold = ['#85340a', '#ce690d', '#fcac29', '#ffe18a', '#fffbd1']
export const fire = ['#540e24', '#9d1420', '#dd2016', '#ff621a', '#ffd568']
export function spot(c: Pen, x: number, y: number, r: number, colour: string, alpha = 1) {
  c.save()
  c.globalAlpha *= sat(alpha)
  c.fillStyle = colour
  c.beginPath()
  c.arc(x, y, max(0.01, r), 0, tau)
  c.fill()
  c.restore()
}
export function halo(
  c: Pen,
  x: number,
  y: number,
  r: number,
  col: string,
  alpha = 1,
  aspect = 1,
  rot = 0,
  mode: GlobalCompositeOperation = 'source-over'
) {
  if (alpha <= 0 || r < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.scale(1, aspect)
  c.globalAlpha *= sat(alpha)
  c.globalCompositeOperation = mode
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, col)
  g.addColorStop(0.25, col + 'b0')
  g.addColorStop(0.6, col + '3a')
  g.addColorStop(1, col + '00')
  c.fillStyle = g
  c.fillRect(-r, -r, r * 2, r * 2)
  c.restore()
}
export function line(c: Pen, points: number[][], col: string, w: number, a = 1) {
  if (!points.length || w <= 0 || a <= 0) return
  c.save()
  c.globalAlpha *= sat(a)
  c.strokeStyle = col
  c.lineWidth = w
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.beginPath()
  for (const p of points) c.lineTo(p[0], p[1])
  c.stroke()
  c.restore()
}
export function poly(c: Pen, points: number[][], col: string, a = 1) {
  c.save()
  c.globalAlpha *= sat(a)
  c.fillStyle = col
  c.beginPath()
  for (const xy of points) c.lineTo(xy[0], xy[1])
  c.fill()
  c.restore()
}
export function flash(c: Pen, x: number, y: number, size: number, angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  halo(c, 0, 0, size * 0.65, '#ff6511', 0.65)
  halo(c, 0, 0, size, '#ffad22', 0.97, 0.13, 0, 'screen')
  halo(c, 0, 0, size * 0.33, '#ffcf40', 0.95, 1, 0, 'lighter')
  for (let i = 0; i < 2; i++) {
    const l = size * (i ? 0.43 : 1)
    poly(
      c,
      [
        [-l, 0],
        [-l * 0.07, -0.75],
        [0, -2.5],
        [l * 0.07, -0.75],
        [l, 0],
        [l * 0.07, 0.75],
        [0, 2.5],
        [-l * 0.07, 0.75]
      ],
      '#ffffe9',
      0.93
    )
    c.rotate(pi / 2)
  }
  halo(c, 0, 0, size * 0.2, '#fffad2', 1)
  c.restore()
}
export function burst(
  c: Pen,
  t: number,
  num: number,
  length: number,
  seed = 2,
  angle = 0,
  spread = tau,
  tint = gold,
  flat = 1,
  shards = false
) {
  const next = rand(seed)
  for (let i = 0; i < num; i++) {
    const a = angle + (next() - 0.5) * spread
    const p = sat(t * (0.75 + next() * 0.5) - next() * 0.23)
    const r = (0.28 + 0.72 * next()) * (1 - pow(1 - p, 2.1)) * length
    const w = (0.35 + pow(next(), 3) * 2.1) * (1 - p * 0.42)
    const l = w * (0.9 + next() * 7) * (1.3 - p)
    const x = r * cos(a),
      y = r * sin(a) * flat + p * p * 12
    const col = tint[floor(next() * tint.length)]
    const alpha = smooth(0, 0.08, p) * smooth(1, 0.56, p)
    if (alpha <= 0) continue
    c.save()
    c.globalAlpha *= alpha
    c.translate(x, y)
    c.rotate(a + p * (shards ? 5 : 0))
    if (shards && i % 3 === 0) {
      poly(
        c,
        [
          [-0.6 * l, -w * 0.6],
          [l * 0.2, -w * 1.45],
          [l, 0],
          [l * 0.1, w * 1.18]
        ],
        inks[i % 4]
      )
      poly(
        c,
        [
          [-0.6 * l, -w * 0.6],
          [l * 0.2, -w * 1.45],
          [l, 0],
          [l * 0.15, -w * 0.73]
        ],
        '#f5ac3d'
      )
    } else {
      if (i % 5 === 1) halo(c, 0, 0, w * 5, '#ffa011', 0.52)
      poly(
        c,
        [
          [-l, 0],
          [0, -w * 0.6],
          [w * 1.7, 0],
          [0, w * 0.6]
        ],
        col
      )
      if (i % 3 === 0) spot(c, 0, 0, 0.57 * w, '#ffffd8')
    }
    c.restore()
  }
}
export function ray(c: Pen, points: number[][], col: string, w: number, opacity = 1) {
  const left = [],
    right = []
  for (let j = 0; j < points.length; j++) {
    const [x, y] = points[j]
    const a = points[max(0, j - 1)],
      b = points[min(j + 1, points.length - 1)]
    const u = j / (points.length - 1)
    const r = w * sin(pi * u) ** 0.66 * (0.94 + 0.15 * cos(j * 1.611))
    const k = (0.5 * r) / max(0.001, hypot(b[0] - a[0], b[1] - a[1]))
    const dx = (b[1] - a[1]) * k,
      dy = (a[0] - b[0]) * k
    left.push([x - dx, y - dy])
    right.push([x + dx, y + dy])
  }
  poly(c, left.concat(right.reverse()), col, opacity)
}
export function lightning(
  c: Pen,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  seed: number,
  level = 1,
  pal = fire,
  bend = 0.14
) {
  const next = rand(seed)
  const points = [[x1, y1]]
  function segment(x: number, y: number, u: number, v: number, n: number) {
    if (n === 0) {
      points.push([u, v])
      return
    }
    const d = (next() - 0.5) * bend * 2
    const mx = (x + u) / 2 + (v - y) * d
    const my = (y + v) / 2 - (u - x) * d
    segment(x, y, mx, my, n - 1)
    segment(mx, my, u, v, n - 1)
  }
  segment(x1, y1, x2, y2, level ? 5 : 3)
  const w = max(0.18, width)
  if (level > 0) {
    ray(c, points, pal[3], w * 5, 0.095)
    ray(c, points, pal[2], w * 2.1, 0.24)
  }
  ray(c, points, pal[1], w * 1.48, 0.98)
  ray(c, points, pal[3], w * 0.87, 1)
  ray(c, points, '#fffacb', max(0.15, w * 0.37), 0.98)
  if (level <= 0) return
  for (let j = 0; j < 3; j++) {
    const k = floor((0.15 + j * 0.21 + next() * 0.18) * 32)
    const [x, y] = points[k]
    const side = (j % 2 ? 1 : -1) * (next() * 0.25 + 0.17)
    lightning(
      c,
      x,
      y,
      x + (x2 - x) * 0.56 + (y2 - y1) * side,
      y + (y2 - y) * 0.56 - (x2 - x1) * side,
      w * 0.36,
      seed * 3 + 17 * j,
      level - 1,
      pal,
      0.21
    )
  }
}
// Sample the centreline once. Each bristle shares its normals and tapers independently.
export function ribbon(
  c: Pen,
  fn: Curve,
  width: (t: number) => number,
  colors: string[],
  seed: number,
  amount = 1,
  bristle = 1
) {
  const next = rand(seed)
  const points: number[][] = [],
    normals: number[][] = []
  for (let i = 0; i <= 36; i++) {
    const u = i / 36
    const [x, y] = fn(u)
    const [a, b] = fn(u + 0.001)
    const f = width(u) / max(0.00001, hypot(a - x, b - y))
    points.push([x, y])
    normals.push([(y - b) * f, (a - x) * f])
  }
  const edge = (k: number, d: number) => [
    points[k][0] + normals[k][0] * d,
    points[k][1] + normals[k][1] * d
  ]
  for (let j = 0; j < 15 * bristle; j++) {
    const body = j < 4
    const shift = body ? -0.41 + j * 0.29 : next() * 2.3 - 1.15
    const rough = (next() - 0.5) * (body ? 0.13 : 0.65)
    const start = body ? 1 : floor(next() * 17)
    const end = body ? 36 : floor(25 + next() * 11)
    const wide = body ? 0.52 : 0.013 + next() ** 4 * 0.14
    const front = [],
      back = []
    for (let k = start; k <= end; k++) {
      const spread = sin(pi * ((k - start) / (end - start))) ** 0.63
      const jitter = (next() - 0.5) * (0.015 + bristle * 0.039)
      const s = shift + rough * sin((k + j) * 0.125) + jitter
      const dim = wide * (0.75 + 0.4 * next()) * spread
      front.push(edge(k, s + dim))
      back.push(edge(k, s - dim))
    }
    const col = body ? colors[j % colors.length] : colors[floor(next() * colors.length)]
    poly(c, front.concat(back.reverse()), col, amount * (body ? 0.91 : 0.48 + next() * 0.48))
  }
  for (let j = 0; j < 30 * bristle; j++) {
    const k = 2 + floor(next() * 32)
    const direction = next()
    const [x, y] = edge(k, (direction < 0.5 ? -1 : 1) * (0.35 + next() * 1.28))
    const size = (0.14 + next() ** 5 * 1.45) * bristle
    spot(c, x, y, size, colors[j % colors.length], amount * next())
  }
}
export function silk(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): Curve {
  return (t) => {
    const b = 1 - t
    return [
      b ** 3 * x0 + 3 * b * b * t * x1 + 3 * b * t * t * x2 + t ** 3 * x3,
      b ** 3 * y0 + 3 * b * b * t * y1 + 3 * b * t * t * y2 + t ** 3 * y3
    ]
  }
}
