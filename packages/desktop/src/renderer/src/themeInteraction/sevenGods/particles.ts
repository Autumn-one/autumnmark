import type { Pen } from '../arcs/ink'

const { sin, cos, abs, min, max, pow } = Math
export const TAU = Math.PI * 2
export const clamp = (v: number, a = 0, b = 1) => max(a, min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
export const smooth = (v: number, a = 0, b = 1) => {
  const q = ramp(v, a, b)
  return q * q * (3 - 2 * q)
}
export const rise = (v: number, a = 0, b = 1) => 1 - pow(1 - ramp(v, a, b), 3)
export const gate = (v: number, a: number, b: number, c: number, d: number) =>
  smooth(v, a, b) * (1 - smooth(v, c, d))
export const hash = (i: number) => {
  const k = sin(i * 712.1353 + 45.35) * 28491.531
  return k - Math.floor(k)
}
export const gold = '#ffac40',
  ice = '#30ffd6',
  cream = '#fff1b5',
  red = '#ff351c'

const glows = new Map<string, HTMLCanvasElement>()

export function offscreen(w: number, h: number, paint: (g: Pen) => void) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w)
  el.height = Math.ceil(h)
  const pen = el.getContext('2d')
  if (!pen) throw new Error('Missing battle surface')
  paint(pen)
  return el
}

export function scope(g: Pen, op: number, fn: () => void) {
  if (op <= 0.0001) return
  g.save()
  g.globalAlpha *= clamp(op)
  fn()
  g.restore()
}

export function grad(
  g: Pen,
  x: number,
  y: number,
  x2: number,
  y2: number,
  stops: [number, string][]
) {
  const r = g.createLinearGradient(x, y, x2, y2)
  stops.forEach(([at, col]) => r.addColorStop(at, col))
  return r
}

export function polygon(
  g: Pen,
  data: number[],
  fill: string | CanvasGradient | null,
  line?: string,
  w = 1
) {
  g.beginPath()
  for (let i = 0; i < data.length; i += 2) g.lineTo(data[i], data[i + 1])
  if (fill) {
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }
  if (line) {
    g.strokeStyle = line
    g.lineWidth = w
    g.stroke()
  }
}

export function glow(g: Pen, x: number, y: number, rx: number, ry: number, col = gold, op = 1) {
  if (rx <= 0.05 || ry <= 0.05 || op < 0.002) return
  if (typeof CanvasRenderingContext2D === 'undefined') return
  let b = glows.get(col)
  if (!b) {
    b = offscreen(196, 196, (g) => {
      const a = g.createRadialGradient(98, 98, 0, 98, 98, 98)
      for (const [p, s] of [
        [0, 'ff'],
        [0.1, 'c6'],
        [0.24, '70'],
        [0.47, '29'],
        [0.7, '0e'],
        [1, '00']
      ] as const)
        a.addColorStop(p, col + s)
      g.fillStyle = a
      g.fillRect(0, 0, 196, 196)
    })
    glows.set(col, b)
  }
  const old = g.globalAlpha
  g.globalAlpha *= clamp(op)
  g.drawImage(b, x - rx, y - ry, rx * 2, ry * 2)
  g.globalAlpha = old
}

export function star(g: Pen, x: number, y: number, n: number, col: string, a: number) {
  glow(g, x, y, n * 1.7, n * 0.72, col, a * 0.7)
  glow(g, x, y, n * 2.4, n * 0.036, cream, a)
  glow(g, x, y, n * 0.07, n * 0.75, cream, a * 0.93)
  glow(g, x, y, n * 0.35, n * 0.18, '#ffffff', a)
}

export function arc(
  g: Pen,
  x: number,
  y: number,
  r: number,
  from: number,
  to: number,
  col: string,
  w = 1,
  sy = 1,
  rot = 0
) {
  if (r <= 0 || w <= 0) return
  g.beginPath()
  g.ellipse(x, y, r, r * sy, rot, from, to)
  g.strokeStyle = col
  g.lineWidth = w
  g.stroke()
}

export function ring(
  g: Pen,
  t: number,
  radius: number,
  squash: number,
  rot: number,
  col: string,
  n: number,
  seed = 16
) {
  for (let i = 0; i < n; i++) {
    const k = seed + i * 34,
      a = k * 3.43 + t * (0.3 + hash(k) * 2.2),
      r = radius * (0.85 + hash(k + 1) * 0.31)
    const l = 0.12 + hash(k + 2) * 1.98
    scope(g, 0.16 + hash(k + 3) * 0.66, () => {
      arc(g, 0, 0, r, a, a + l, col, 0.4 + hash(k + 4) * 1.6, squash, rot)
      if (i % 4 === 0) {
        const x = r * cos(a + l),
          y = r * squash * sin(a + l)
        glow(g, x * cos(rot) - y * sin(rot), x * sin(rot) + y * cos(rot), 19, 10, col, 0.92)
      }
    })
  }
}

// Midpoint displacement keeps the main arc and its forks fixed between lightning ticks.
export function bolt(
  g: Pen,
  x: number,
  y: number,
  endX: number,
  endY: number,
  noise: number,
  seed: number,
  col: string,
  w = 1
) {
  const dx = endX - x,
    dy = endY - y,
    d = max(1, Math.hypot(dx, dy))
  const p = [x, y],
    rough = min(d * 0.15, noise)
  function branch(
    u: number,
    v: number,
    q: number,
    r: number,
    level: number,
    amp: number,
    i: number,
    out: number[]
  ) {
    if (level === 0) {
      out.push(q, r)
      return
    }
    const a = hash(i) * 0.42 + 0.29
    const m = mix(u, q, a) + amp * (hash(3 * i + 4) - 0.5) * 1.76,
      n = mix(v, r, a) + amp * (hash(5 * i + 3) - 0.5) * 1.76
    branch(u, v, m, n, level - 1, amp * 0.56, i * 2 + 7, out)
    branch(m, n, q, r, level - 1, amp * 0.53, i * 2 + 8, out)
  }
  branch(x, y, endX, endY, 6, rough, seed * 51 + 4, p)
  polygon(g, p, null, col + '10', w * 12)
  polygon(g, p, null, col + '28', w * 5)
  polygon(g, p, null, col + 'ac', w * 2.3)
  polygon(g, p, null, '#fff5d2', w)
  for (let i = 0; i < 5; i++) {
    const j = 12 + i * 22,
      x0 = p[j],
      y0 = p[j + 1],
      h = rough * (hash(j + seed) - 0.5) * 4.5
    const b = [x0, y0]
    branch(
      x0,
      y0,
      x0 + dx * 0.165 + (h * dy) / d,
      y0 + dy * 0.165 - (h * dx) / d,
      4,
      rough * 0.57,
      100 * i + seed,
      b
    )
    polygon(g, b, null, col + 'b8', 0.84 * w)
  }
}

// Each particle uses a stable seed so its position depends on time rather than the frame rate.
export function burst(
  g: Pen,
  t: number,
  x: number,
  y: number,
  col: string,
  count: number,
  dist: number,
  seed: number,
  flat = 1,
  gravity = 0,
  angle: number | null = null
) {
  if (t < 0 || t > 1.4) return
  for (let i = 0; i < count; i++) {
    const k = i * 17.88 + seed,
      u = clamp((t - hash(k) * 0.12) / (0.45 + hash(k + 1) * 0.79))
    if (u <= 0 || u >= 1) continue
    const a = angle == null ? hash(k + 2) * TAU : angle + (hash(k + 2) - 0.5) * 2.52
    const r = dist * (0.2 + pow(hash(k + 3), 1.5)) * rise(u),
      l = (0.018 + hash(k + 4) ** 4 * 0.35) * dist * (1 - u) ** 3
    const tipx = x + cos(a) * r,
      tipy = y + sin(a) * r * flat + gravity * u * u
    scope(g, (1 - u ** 2) * (0.3 + hash(k + 5)), () => {
      const color = i % 4 === 0 ? cream : col
      polygon(
        g,
        [tipx - l * cos(a), tipy - l * flat * sin(a) - gravity * u * 0.12, tipx, tipy],
        null,
        color,
        hash(k + 6) * 2.2 + 0.4
      )
      if (i % 3 === 0) glow(g, tipx, tipy, 9, 7, col, 0.88)
    })
  }
}

export function chip(
  g: Pen,
  x: number,
  y: number,
  s: number,
  theta: number,
  q: number,
  i: number,
  col: string
) {
  g.save()
  g.translate(x, y)
  g.rotate(theta)
  g.scale(s * max(0.12, abs(cos(q))), s)
  const h = 0.25 + hash(i) * 0.7
  polygon(
    g,
    [0, -1, h * 0.55, -0.35, h * 0.24, 0.54, -0.19, 1, -h * 0.5, -0.28],
    i % 4 === 1 ? '#0e181b' : col + '85',
    col,
    0.04
  )
  polygon(g, [0, -1, -h * 0.5, -0.28, -0.19, 1, 0.03, 0.31], i % 3 === 1 ? '#233332' : '#fff2c3c7')
  polygon(g, [0, -1, h * 0.55, -0.35, 0.03, 0.31], i % 3 === 1 ? '#2b3938' : '#ffeeda')
  g.restore()
}

export function flareDust(g: Pen, t: number, color: string, wide: number, op: number) {
  scope(g, op, () => {
    const alpha = g.globalAlpha
    for (let i = 0; i < 134; i++) {
      const a = hash(i + 4) * TAU + t * 0.022,
        r = hash(i + 2) * wide,
        n = hash(i * 42)
      const x = r * cos(a),
        y = ((hash(131 + i) * 1000 + 1600 - t * (13 + n * 43)) % 850) - 425
      const life = 0.5 + 0.48 * sin(t * 2 + i)
      if (i % 13 === 0) glow(g, x, y, 8, 7, color, life * 0.65)
      g.fillStyle = i % 4 ? color : cream
      g.globalAlpha = alpha * life * 0.84
      g.fillRect(x, y, 0.38 + n * 1.6, 0.7 + n * 2.2)
    }
  })
}

export function washRing(g: Pen, t: number, r: number, y: number, sy: number, col: string, s = 1) {
  if (t < 0 || t > 1) return
  scope(g, (1 - t) ** 1.4, () => {
    const v = r * rise(t)
    g.translate(0, y)
    arc(g, 0, 0, v, 0, TAU, col, 3 * s, sy)
    arc(g, 0, 0, v * 0.99, 0, TAU, cream, 1.6 * s, sy)
    arc(g, 0, 0, v * 0.965, 0, TAU, col + '26', 6 * s, sy)
    ring(g, 1 - t, v, sy, 0, col, 14)
  })
}
