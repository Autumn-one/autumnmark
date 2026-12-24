import type { Frame, Pen } from '../../themeInteraction/arcs/ink'

interface Pulse {
  age: number
}
const gusts = new WeakMap<Element, number>()
export function startGust(title: Element): void {
  gusts.set(title, performance.now())
}

const { sin, cos, PI, pow, abs, min, max, floor } = Math
const tau = PI * 2
const clamp = (x: number) => min(1, max(0, x))
const frac = (x: number) => x - floor(x)
const wrap = (x: number, w: number) => frac(x / w) * w
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3
const rnd = (i: number) => frac(sin(i * 142.135 + 1.255) * 43758.5453)
const rand = Array.from({ length: 500 }, (_, i) =>
  Array.from({ length: 10 }, (_, j) => rnd(i * 17 + j + 3))
)
function dot(c: Pen, x: number, y: number, r: number, col: string, a: number) {
  if (a < 0.005 || r <= 0) return
  c.globalAlpha = clamp(a)
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = col
  c.fill()
}

function line(
  c: Pen,
  x: number,
  y: number,
  x1: number,
  y1: number,
  size: number,
  col: string,
  a: number
) {
  if (a < 0.004) return
  c.lineWidth = size
  c.lineCap = 'round'
  c.globalAlpha = clamp(a)
  c.strokeStyle = col
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x1, y1)
  c.stroke()
}

function polygon(c: Pen, points: number[], color?: string | CanvasGradient, a = 1) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  if (color) {
    c.fillStyle = color
    c.globalAlpha = clamp(a)
    c.fill()
  }
}
const sprites = new Map<string, HTMLCanvasElement>()
function soft(c: Pen, x: number, y: number, rx: number, ry: number, color: string, a: number) {
  if (a < 0.003 || rx < 0.01 || ry < 0.01) return
  let cached = sprites.get(color)
  if (!cached) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const b = canvas.getContext('2d')
    if (!b) return
    const g = b.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [pos, al] of [
      [0, 'ff'],
      [0.22, 'c7'],
      [0.5, '68'],
      [0.78, '16'],
      [1, '00']
    ] as const)
      g.addColorStop(pos, color + al)
    b.fillStyle = g
    b.fillRect(0, 0, 128, 128)
    sprites.set(color, canvas)
    cached = canvas
  }
  c.globalAlpha = clamp(a)
  c.drawImage(cached, x - rx, y - ry, 2 * rx, 2 * ry)
}

function glint(c: Pen, x: number, y: number, r: number, a: number, color = '#deffff') {
  if (r < 0.01 || a < 0.004) return
  soft(c, x, y, r * 2, r * 2, color, 0.5 * a)
  soft(c, x, y, r * 2.4, 1.3, '#ffffff', a)
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.fillStyle = '#ffffff'
  c.globalAlpha = clamp(a)
  c.beginPath()
  for (let i = 0; i < 4; i++) {
    c.moveTo(0, 0)
    c.lineTo(0, -1)
    c.bezierCurveTo(0.07, -0.08, 0.07, -0.08, 1, 0)
    c.lineTo(0, 0)
    c.rotate(PI / 2)
  }
  c.fill()
  c.restore()
}

function mist(c: Pen, t: number, y: number, v: number, base = 1) {
  for (let i = 0; i < 21; i++) {
    const [x0, y0, z, s, p] = rand[i + 65]
    const x = wrap(x0 * 620 + t * (9 + z * 9) * v, 620) - 42
    const alpha = min(clamp((x + 40) / 125), clamp((555 - x) / 115))
    const yy = y + y0 * 46 - 23 + sin(t * 0.62 + p * tau) * 6
    soft(
      c,
      x,
      yy,
      80 + 140 * z,
      9 + 15 * s,
      '#ecfaff',
      alpha * base * (0.16 + z * 0.21) * clamp((x - 30) / 137) * clamp((340 - x) / 110)
    )
  }
}

function water(c: Pen, t: number, x0: number, y0: number, rx: number, ry: number, warm = false) {
  for (let i = 0; i < 53; i++) {
    const [a, b, d, s, z] = rand[82 + i]
    const x = x0 + rx * (a - 0.5) * 2 + 4 * sin(t * 0.9 + z * 60),
      y = y0 + ry * (b - 0.5) * 2 + sin(1.7 * t + a * 54) * 0.75
    const q = pow(0.5 + 0.5 * cos(t * (1.4 + z * 2.4) + d * 60), 4)
    soft(
      c,
      x,
      y,
      3 + 13 * s,
      0.46 + 0.65 * z,
      warm ? '#ffffb6' : '#d3fdff',
      q * (warm ? 0.96 : 0.82)
    )
    if (i % 8 === 0) glint(c, x, y, q * 3.2, q * 0.95)
  }
}

function ring(
  c: Pen,
  x: number,
  y: number,
  r: number,
  tilt: number,
  col: string,
  a: number,
  wide = 1
) {
  if (a <= 0.004 || r <= 0.01) return
  c.globalAlpha = clamp(a)
  c.strokeStyle = col
  c.lineWidth = wide
  c.beginPath()
  c.ellipse(x, y, r, r * tilt, 0, 0, tau)
  c.stroke()
}

function snow(
  c: Pen,
  t: number,
  start: number,
  wind: number,
  heavy: boolean,
  strength: number,
  extra: number
) {
  const width = 600 - start
  const amount = floor((((heavy ? 187 : 134) * width) / 770) * strength)
  for (let i = 0; i < amount; i++) {
    const [a, b, d, e, f, g, h, s] = rand[i]
    const z = 0.17 + 0.83 * d * d
    const period = 224
    const speed = (16 + 36 * z + 12 * e) * (heavy ? 1.14 : 1)
    const v = frac(a + (t * speed) / period)
    const y = period * v - 12
    const x =
      start +
      wrap(
        b * (width + 30) +
          wind * t * (8 + 19 * z) +
          13 * sin(t * (0.65 + g) + e * 53) +
          extra * v * 56,
        width + 30
      ) -
      15
    const side = 0.33 + 0.67 * clamp((x - 65) / 128)
    const alpha = (0.68 + h * 0.38) * side * (0.77 + 0.23 * sin(t * 1.3 + s * 40))
    const r = 0.4 + z * z * (1.7 + f * 1.1)
    if (x < 210) soft(c, x + 0.5, y + 1, r * 1.9, r * 1.9, '#477f9d', 0.26 * alpha)
    if (d > 0.9) soft(c, x, y, r * 2.08, r * 2.3, '#ffffff', alpha * 1.14)
    else {
      line(c, x, y, x - 0.75 * z * wind, y - 1.12 * z, 1.72 * r, '#fcffff', alpha)
      if (z > 0.55) dot(c, x, y, r * 0.66, '#ffffff', alpha * 0.87)
    }
  }
}

function petal(
  c: Pen,
  x: number,
  y: number,
  r: number,
  theta: number,
  p: number,
  a: number,
  rose: boolean
) {
  if (a <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(theta)
  c.scale(r * (0.32 + 0.68 * abs(cos(p))), r)
  c.beginPath()
  c.moveTo(0, 1)
  c.bezierCurveTo(-0.48, 0.46, -1.14, -0.55, -0.35, -0.94)
  c.quadraticCurveTo(-0.1, -1.04, 0, -0.74)
  c.quadraticCurveTo(0.54, -1.4, 0.7, -0.39)
  c.quadraticCurveTo(0.75, 0.25, 0, 1)
  c.fillStyle = rose ? '#ffe2de' : '#fffdf2'
  c.globalAlpha = clamp(a)
  c.fill()
  c.fillStyle = rose ? '#dd8178' : '#ecb7a1'
  c.globalAlpha = clamp(a * 0.63)
  c.beginPath()
  c.moveTo(0, 1)
  c.quadraticCurveTo(0.69, 0.17, 0.61, -0.38)
  c.quadraticCurveTo(0.28, 0.11, 0, 1)
  c.fill()
  c.restore()
}

function forest(c: Pen, t: number, strength: number, extra: number) {
  c.save()
  for (let i = 0; i < 6; i++) {
    const x = 245 + 62 * i + 9 * sin(t * 0.66 + i * 2),
      w = 25 + i * 4
    const g = c.createLinearGradient(x, 0, x - 120, 200)
    g.addColorStop(0, '#fffbc9b3')
    g.addColorStop(0.7, '#fff9a92d')
    g.addColorStop(1, '#ffffe200')
    polygon(
      c,
      [x, -4, x + w, -4, x + w - 115, 210, x - 168, 210],
      g,
      0.22 + 0.18 * sin(i * 4.8 + t * 0.97)
    )
  }
  for (let i = 0; i < 46; i++) {
    const [a, b, d, e, g] = rand[200 + i]
    const x = 270 + a * 351 + cos(t * 1.45 + e * 4) * 6,
      y = b * 180 + sin(t * 1.21 + e * 3) * 2
    c.save()
    c.translate(x, y)
    c.rotate(e * tau + 0.34 * sin(t + d * 4))
    soft(c, 0, 0, 12 + 29 * d, 4 + 17 * g, '#153d35', 0.18 + 0.11 * sin(t * 0.91 + b * 20))
    c.restore()
  }
  c.globalCompositeOperation = 'screen'
  for (let i = 0; i < 34; i++) {
    const [a, b, d, e, f] = rand[65 + i]
    const x = 195 + 395 * b + 10 * sin(t * 0.94 + e * 6.2),
      y = 13 + 167 * a + 5 * cos(t + f * 6)
    soft(c, x, y, d * 22 + 5, d * 18 + 6, '#fff6a3', 0.19 + 0.18 * sin(t * 1.71 + 40 * f))
    dot(c, x + 8, y, 1.55 * d + 0.5, '#fffbc3', 0.41 + 0.4 * sin(t * 1.3 + f * 15))
  }
  c.restore()
  for (let i = 0; i < 29 * strength; i++) {
    const [a, b, d, e, f, g, h] = rand[45 + i]
    const v = frac(a + t * (0.113 + 0.095 * b))
    const x =
      143 + wrap(d * 490 - 130 * v + sin(t * 1.4 + e * tau) * (17 + 8 * b) - extra * v * 74, 492)
    const y = -11 + 224 * v + 4 * sin(t * 2 + g * tau)
    const alpha = clamp(v * 11) * clamp((1 - v) * 13) * clamp((x - 150) / 65) * (0.68 + 0.32 * h)
    petal(
      c,
      x,
      y,
      3.2 + 4.2 * f * f,
      g * 24 + sin(t * 1.52 + h * 4) * 1.25 + t * 0.59,
      t * 1.89 + e * tau,
      alpha,
      b > 0.45
    )
  }
}

function frost(
  c: Pen,
  x: number,
  y: number,
  r: number,
  phase: number,
  a: number,
  angle: number,
  ink: string
) {
  const u = ease(phase)
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (let i = 0; i < 6; i++) {
    c.rotate(PI / 3)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(r * u, 0)
    for (let n = 1; n <= 6; n++) {
      const q = n / 7.8
      const branch = clamp((u - q) * 4) * r * (0.27 - 0.16 * q) * (n % 2 ? 0.72 : 1)
      if (!branch) continue
      for (const s of [-1, 1]) {
        const b = q * r
        c.moveTo(b, 0)
        c.lineTo(b + 0.57 * branch, s * 0.84 * branch)
        c.moveTo(b + 0.3 * branch, s * 0.44 * branch)
        c.lineTo(b + 0.58 * branch, s * 0.44 * branch)
        c.moveTo(b + 0.33 * branch, s * 0.49 * branch)
        c.lineTo(b + 0.24 * branch, s * 0.78 * branch)
      }
    }
    c.globalAlpha = clamp(a)
    c.lineWidth = max(0.72, r * 0.021)
    c.strokeStyle = ink
    c.stroke()
  }
  c.restore()
}

function shard(
  c: Pen,
  x: number,
  y: number,
  len: number,
  angle: number,
  opacity: number,
  flip: number
) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  const w = len * (0.1 + 0.28 * abs(cos(flip)))
  polygon(c, [-w, 0, 0.18 * w, -len, 0.17 * w, len * 0.68], '#e8ffff', opacity)
  polygon(c, [0.18 * w, -len, w, 0.05 * len, 0.17 * w, len * 0.68], '#74c6e3', opacity * 0.81)
  line(c, 0.18 * w, -len, -w, 0, 0.52, '#f4ffff', opacity)
  c.restore()
}

const flare = (age: number, duration: number) =>
  age < 0 || age > duration ? 0 : Math.sin((PI * age) / duration) ** 0.76
const glitter = (t: number, cycle: number, phase: number) =>
  0.5 + 0.5 * cos((t * tau) / cycle + phase)
function streak(
  c: Pen,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  phase: number,
  size: number,
  alpha: number,
  warm = false
) {
  const fade = flare(phase, 1)
  if (!fade) return
  const x = ax + (bx - ax) * phase,
    y = ay + (by - ay) * phase
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(by - ay, bx - ax))
  const r = Math.min(Math.hypot(bx - ax, by - ay) * 0.52, size * 2.3)
  soft(c, 0, 0, r, 2.5, warm ? '#fff5b7' : '#d9ffff', alpha * fade)
  line(c, -r * 0.43, 0, r * 0.43, 0, 0.81, '#ffffff', alpha * fade)
  c.restore()
  glint(c, x, y, size * fade, alpha * fade, warm ? '#ffebb8' : '#bcf8ff')
}

function shinePolygon(c: Pen, pts: number[], x: number, tint: string, alpha: number, width = 28) {
  c.save()
  polygon(c, pts)
  c.clip()
  const g = c.createLinearGradient(x - width, 0, x + width, 16)
  g.addColorStop(0, tint + '00')
  g.addColorStop(0.36, tint + '6e')
  g.addColorStop(0.465, '#ffffffda')
  g.addColorStop(0.51, tint + '53')
  g.addColorStop(0.62, tint + '79')
  g.addColorStop(1, tint + '00')
  c.globalAlpha = clamp(alpha)
  c.fillStyle = g
  c.fillRect(0, 0, 600, 200)
  c.restore()
}

function porcelain(c: Pen, t: number, front: boolean, bursts: Pulse[]) {
  const a = front ? [379, 26, 447, 23, 450, 58, 378, 60] : [376, 18, 443, 21, 448, 63, 375, 58]
  const k = frac(t / 6.6 + 0.07)
  if (k < 0.36) shinePolygon(c, a, 305 + (202 * k) / 0.36, '#e5fbff', 0.56, 14)
  const edge = front
    ? [
      [464, 95],
      [466, 73],
      [477, 54],
      [492, 44],
      [506, 42],
      [521, 48],
      [534, 63],
      [541, 83],
      [539, 105],
      [533, 122],
      [525, 137]
    ]
    : [
      [477, 147],
      [478, 125],
      [486, 107],
      [498, 98],
      [514, 94],
      [529, 96],
      [542, 105],
      [552, 118],
      [556, 137],
      [553, 153],
      [545, 173]
    ]
  function rim(v: number, alpha: number) {
    if (v <= 0 || v >= 1) return
    const u = (edge.length - 1) * v,
      n = floor(u),
      p = frac(u)
    const [x, y] = edge[n],
      [rx, ry] = edge[n + 1]
    glint(c, x + p * (rx - x), y + p * (ry - y), (5 + 6 * alpha) * sin(v * PI), alpha)
    for (let j = 0; j <= n; j++) {
      const [x0, y0] = edge[j],
        [x1, y1] = edge[j + 1]
      const f = j === n ? p : 1
      line(
        c,
        x0,
        y0,
        x0 + f * (x1 - x0),
        y0 + f * (y1 - y0),
        1.25,
        '#f2ffff',
        sin(v * PI) * alpha * clamp(1 - (u - j) / 4.5)
      )
    }
  }
  rim(frac((t + 1.42) / 5.9) * 2.25, 0.66)
  for (const e of bursts) rim(e.age / 1.16, 0.98)
}

function snowbank(
  c: Pen,
  t: number,
  start: number,
  front: boolean,
  strength: number,
  extra: number,
  bursts: Pulse[]
) {
  mist(c, t, 147, 0.88, 0.88)
  water(c, t, 135, 188, 100, 8)
  for (let i = 0; i < 4; i++) {
    const q = frac(t * 0.29 + rand[30 + i][4])
    ring(
      c,
      [188, 117, 242, 73][i],
      [187, 183, 192, 193][i],
      19 * q,
      0.19,
      '#f8ffff',
      0.73 * sin(PI * q),
      0.74
    )
  }
  porcelain(c, t, front, bursts)
  snow(c, t, start, -0.72, false, strength, extra * 0.61)
}
const panes: [number[], number, number][] = [
  [[205, 118, 224, 101, 235, 106, 216, 152, 187, 175], 216, 142],
  [[238, 78, 273, 63, 287, 78, 274, 110, 252, 121, 215, 145], 248, 109],
  [[258, 112, 282, 47, 314, 34, 299, 91, 271, 106], 281, 80],
  [[284, 104, 306, 16, 333, 1, 370, 15, 365, 46, 338, 61, 309, 90], 326, 47],
  [[503, 103, 509, 19, 534, 9, 547, 20, 520, 90], 519, 48],
  [[526, 115, 560, 13, 585, 0, 600, 9, 580, 102], 565, 83]
]
function ice(c: Pen, t: number, strength: number, bursts: Pulse[]) {
  for (let i = 0; i < panes.length; i++) {
    const [pts, x, y] = panes[i]
    const p = frac(0.85 + t * 0.204 - 0.072 * i)
    let bright = 0.12 + 0.21 * glitter(t, 3.5, i)
    for (const e of bursts) {
      const f = e.age - 0.055 * (5 - i)
      bright += 0.62 * flare(f, 1.33)
      if (f > 0 && f < 0.92) shinePolygon(c, pts, x - 124 + (199 * f) / 0.92, '#9bebfa', 0.92, 32)
    }
    shinePolygon(c, pts, x - 140 + 229 * p, '#d4ffff', 0.54)
    c.save()
    polygon(c, pts)
    c.clip()
    soft(c, x, y, 66, 102, '#93efff', min(0.66, bright))
    const sprout = frac(t * 0.158 + 0.24 * i)
    frost(
      c,
      x - 7,
      y + 18,
      18 + i * 2,
      sprout * 1.43,
      (0.53 + min(0.44, bright * 0.58)) * clamp(5 - 5 * sprout),
      0.18 * i,
      '#e7ffff'
    )
    c.restore()
    const v = frac(t * 0.26 - 0.13 * i)
    streak(c, pts[0], pts[1], pts[2], pts[3], v, 11, 0.95)
    glint(c, pts[2], pts[3], 13 * glitter(t, 3.2, i * 1.7) ** 4, 0.82)
  }
  for (let i = 0; i < 39 * strength; i++) {
    const [a, b, d, e, g] = rand[i + 290],
      v = frac(t * (0.08 + 0.083 * e) + a)
    const x = 196 + 402 * b + sin(t * 1.37 + e * 5) * 5,
      y = 194 - v * 194
    const k = sin(PI * v) * (0.5 + 0.5 * sin(t * 2.7 + d * 51))
    glint(c, x, y, (g * 6 + 1) * k, k * 0.92)
  }
  const p = glitter(t, 3.25, 0) ** 2
  soft(c, 435, 100, 20, 27, '#92ffff', 0.19 + 0.25 * p)
  glint(c, 434, 98, 3 + p * 6, 0.73)
}

function iceWave(c: Pen, age: number) {
  const f = clamp(age * 5) * clamp((1.94 - age) * 1.36)
  const q = ease(age * 1.5)
  soft(c, 435, 100, 49, 54, '#affdff', f * 0.52)
  for (let i = 0; i < 2; i++) {
    const u = (age - i * 0.14) / 1.1
    if (u <= 0 || u >= 1) continue
    const r = ease(u) * (i ? 75 : 127)
    const path = []
    for (let j = 0; j < 6; j++)
      path.push(435 + cos((j * PI) / 3 + 0.11) * r, 101 + sin((j * PI) / 3 + 0.11) * r)
    polygon(c, path)
    c.strokeStyle = '#dbffff'
    c.lineWidth = 1.25
    c.globalAlpha = clamp(1.05 - u)
    c.stroke()
    for (let j = 0; j < 6; j++) glint(c, path[j * 2], path[j * 2 + 1], 6 * (1 - u), 0.86 * (1 - u))
  }
  for (let i = 0; i < 7; i++) {
    const delay = i * 0.067
    const s = clamp((age - delay) * 1.82)
    if (s === 0) continue
    const x = [319, 361, 547, 234, 274, 571, 199][i],
      y = [50, 141, 115, 99, 75, 39, 154][i]
    const r = [34, 29, 42, 23, 26, 32, 27][i]
    frost(c, x, y, r, s, 0.85 * f, i * 0.53, '#ecffff')
  }
  for (let i = 0; i < 27; i++) {
    const [a, b, d, e, k] = rand[260 + i],
      v = clamp((age - b * 0.11) / (1.02 + 0.68 * k))
    const len = (47 + 129 * d) * ease(v)
    const x = 435 + cos(a * tau) * len,
      y = 102 + sin(a * tau) * len * 0.74 + 46 * v * v - 22 * v
    const alpha = (1 - v * v) * clamp(v * 12)
    shard(c, x, y, (6 + 12 * k) * (1 - 0.65 * v), a * tau + 1.6 + v * 2, alpha, e + v * 6)
  }
  glint(c, 435, 101, 18 * (1 - q), 1 - q)
}
const senbon: [number, number, number, number][] = [
  [280, 115, 188, 33],
  [264, 120, 167, 56],
  [264, 128, 167, 84]
]
function needles(c: Pen, t: number, strength: number) {
  for (let i = 0; i < 3; i++) {
    const pts = senbon[i],
      p = frac(t * 0.345 - i * 0.103 + 0.04) * 2.25
    streak(c, ...pts, p, 10, 0.95)
    glint(c, pts[2], pts[3], 7 * glitter(t, 2.9, -2.13 * i) ** 6, 0.91)
  }
  const n = frac(t * 0.172 + 0.21)
  if (n < 0.27)
    shinePolygon(
      c,
      [373, 54, 415, 52, 420, 70, 376, 74],
      282 + (145 * n) / 0.27,
      '#d4faff',
      0.59,
      12
    )
  for (let i = 0; i < 57 * strength; i++) {
    const [a, b, d, e, f, r] = rand[i + 41]
    const s = frac(a + t * (0.27 + r * 0.34))
    const x = 624 - 534 * s,
      y = b * 221 - 18 + 79 * s + sin(e * tau + t * 2.5) * 5
    const alpha = clamp((x - 142) / 104) * (0.41 + e * 0.37)
    if (i % 6 === 0)
      shard(c, x, y, 1.9 + 3.8 * f, e * 32 + t * (r - 0.5) * 8, alpha, t * 3 + a * 22)
    else line(c, x, y, x + 3 + e * 16, y - 1 - e * 3, 0.52 + d * 0.68, '#f7ffff', alpha)
  }
}

function volley(c: Pen, age: number) {
  for (let i = 0; i < 3; i++) {
    const [ax, ay, bx, by] = senbon[i]
    const v = (age - 0.11 * i) / 0.75
    if (v < 0 || v > 1) continue
    const phase = v * (1.8 - 0.8 * v)
    const dx = bx - ax,
      dy = by - ay
    const x = ax + dx * phase * 1.71,
      y = ay + dy * phase * 1.71
    const a = clamp(v * 10) * clamp((1 - v) * 2)
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(dy, dx))
    const width = 94 * clamp(v * 3.8)
    const g = c.createLinearGradient(0, 0, -width, 0)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.42, '#c6f7ff')
    g.addColorStop(1, '#54beeb00')
    soft(c, -width * 0.48, 0, width * 0.95, 6.2, '#69dafa', a * 0.84)
    polygon(c, [1, 0, -width, -1.75, -width, 1.75], g, a)
    line(c, 0, 0, -width * 0.74, 0, 0.78, '#ffffff', a)
    glint(c, 0, 0, 11, a)
    c.restore()
  }
  for (let i = 0; i < 32; i++) {
    const [b, d, e, f, g] = rand[i + 148],
      v = clamp((age - 0.1 - (i % 3) * 0.11) / (1.2 - 0.33 * b))
    const [, , bx, by] = senbon[i % 3]
    const x = bx - (22 + 82 * d) * ease(v) + 9 * f,
      y = by + (e - 0.55) * ease(v) * 95 + 29 * v * v
    const a = clamp(v * 7) * (1 - v * v)
    shard(c, x, y, 3.5 + 8 * g, 5 * f + v * 3, a * 0.9, 4 * v + b)
  }
}

function sunset(c: Pen, t: number, pulses: Pulse[]) {
  let warmth = 0.28 + 0.44 * glitter(t, 5.65, -0.82)
  for (const e of pulses) warmth += 0.66 * flare(e.age, 2)
  warmth = min(warmth, 1.21)
  c.save()
  c.globalCompositeOperation = 'screen'
  soft(c, 460.5, 51, 96, 55, '#ff8f47', warmth * 0.61)
  soft(c, 460.5, 51, 111, 4.7, '#ffe098', 0.11 + warmth * 0.42)
  soft(c, 460.5, 51, 25 + warmth * 10, 25 + warmth * 10, '#ffdd89', 0.5 + 0.32 * warmth)
  for (let i = 0; i < 5; i++) {
    c.save()
    c.translate(460.5, 51)
    c.rotate(1.02 + i * 0.27 + 0.05 * sin(t * 0.61))
    const g = c.createLinearGradient(8, 0, 128, 0)
    g.addColorStop(0, '#ffcf80a3')
    g.addColorStop(1, '#ffe3aa00')
    polygon(c, [0, 0, 128, -7 - i, 128, 5 + i], g, 0.09 + warmth * (0.19 + 0.1 * cos(i + 1.7 * t)))
    c.restore()
  }
  c.restore()
  water(c, t, 453, 142, 13, 14, true)
  water(c, t, 161, 174, 46, 8, true)
  soft(c, 454, 147, 17, 45, '#ffb888', 0.3 * warmth)
  for (const e of pulses) {
    for (let i = 0; i < 29; i++) {
      const [b, d, g, h] = rand[i + 44],
        v = clamp((e.age - d * 0.32) / (1.62 + 0.48 * b)),
        a = sin(v * PI)
      const x = 456 + (h - 0.5) * 145 * ease(v) + 7 * sin(i + v * 4)
      const y = 177 - 129 * v * b - 44 * v + 12 * g
      soft(c, x, y, 4 + 3 * g, 4 + 3 * g, '#ffbf66', a * 0.86)
      dot(c, x, y, 0.8 + 0.9 * h, '#fff9d9', a)
    }
    for (let j = 0; j < 8; j++) {
      const x = [414, 423, 477, 489, 436, 472, 404, 385][j],
        y = [167, 175, 171, 181, 181, 195, 190, 197][j]
      const a = flare(e.age - 0.11 * j, 0.93)
      soft(c, x, y, 13, 5, '#ffc36b', 0.71 * a)
      glint(c, x, y, 6 * a, 0.81 * a, '#ffe4bc')
    }
  }
}

function interaction(
  c: Pen,
  x: number,
  y: number,
  age: number,
  slot: number,
  bg = false,
  scale = 1
) {
  if (age < 0 || age > 2.15) return
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const warm = slot === 2 || slot === 5
  const color = warm ? '#ffebad' : '#acfbff'
  const ink = bg ? '#34829b' : '#fbffff'
  const p = clamp(age / 1.54),
    q = 1 - p
  const a = clamp(age * 12) * q ** 0.85
  const z = ease(age * 1.68)
  soft(c, 0, 0, 70 * z, 49 * z, bg ? '#95d9ef' : color, 0.54 * a)
  if (slot === 2 && !bg) {
    soft(c, 0, 0, 98 * z, 83 * z, '#ffeab3', a * 0.52)
    for (let i = 0; i < 16; i++) {
      const angle = i * 2.4
      const r = (28 + 48 * rand[i][2]) * ease(age * 1.22)
      glint(c, r * cos(angle), 0.71 * r * sin(angle) - age * 26, 6, a, '#fffbcc')
    }
  }
  if (bg || slot === 1 || slot === 5) {
    for (let i = 0; i < 3; i++) {
      const v = (age - i * 0.155) / 1.6
      if (v > 0 && v < 1) {
        const r = (1 - (1 - v) ** 2) * 98 + 3
        ring(c, 0, 1.35, r, 0.33, bg ? '#a3c4cc' : '#236081', 0.48 * (1 - v), 1.2)
        ring(c, 0, 0, r, 0.33, ink, 0.95 * (1 - v), 1.24)
      }
    }
  }
  if (slot === 1 || bg) {
    frost(c, 0, 0, 31 * z, age * 1.8, a, age * 0.36 - 0.21, ink)
    glint(c, 0, 0, a * 25, a, color)
  }
  for (let i = 0; i < (bg ? 13 : 26); i++) {
    const [b, d, e, f, g, h] = rand[i + 158]
    const v = clamp((age - 0.12 * h) / (1.12 + 0.81 * e))
    const angle = b * tau
    const len = (27 + 72 * d) * ease(v * 1.2)
    const xx = cos(angle) * len,
      yy = sin(angle) * len * 0.75 + 62 * v * v - 32 * v
    const alpha = (1 - v * v) * clamp(v * 14)
    if (slot === 2) {
      petal(c, xx, yy, (4 + 5 * g) * (1 - v * 0.55), angle + 5 * v, g * 5 + 4 * v, alpha, f < 0.65)
    } else {
      glint(c, xx, yy, (3 + 6 * g) * alpha, alpha, color)
      dot(c, xx, yy, 1.55, ink, alpha)
    }
  }
  c.restore()
}

// Ambient and click canvases are independent. Only erase from the current layer,
// before the cloth is painted behind the snow.
function protectFaces(c: Pen, slot: number) {
  c.save()
  c.globalCompositeOperation = 'destination-out'
  const front = slot !== 6
  const protect = [
    [],
    [
      front ? [415, 86, 53, 49] : [417, 92, 58, 51],
      front ? [505, 105, 32, 25] : [517, 144, 32, 25]
    ],
    [[414, 68, 38, 35]],
    [
      [442, 84, 28, 23],
      [437, 109, 11, 18],
      [514, 69, 13, 17],
      [571, 82, 17, 23]
    ],
    [[401, 94, 44, 34]],
    [
      [416, 38, 16, 17],
      [493, 59, 13, 15]
    ]
  ]
  for (const [x, y, rx, ry] of protect[slot === 6 ? 1 : slot]) {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    const g = c.createRadialGradient(0, 0, 0.58, 0, 0, 1.15)
    g.addColorStop(0, '#ffffffff')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.globalAlpha = 1
    c.fillRect(-1.2, -1.2, 2.4, 2.4)
    c.restore()
  }
  c.restore()
}

export function drawWeather(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  heading: Element,
  windOnly: boolean
): number {
  const time = gusts.get(heading)
  const age = time === undefined ? Infinity : (performance.now() - time) / 1000
  const gust = sin(PI * clamp((age - 0.08) / 1.84))
  if (windOnly) return gust
  const pulses = age < 2.25 ? [{ age }] : []
  const strength = full ? 1 : 0.54
  c.save()
  if (slot === 1 || slot === 6) snowbank(c, seconds, 0, slot === 1, strength, gust, pulses)
  else if (slot === 2) {
    forest(c, seconds, strength, gust)
    glint(c, 396, 85, 2.7 + 2.4 * sin(seconds * 1.95), 0.71, '#ffef9a')
  } else if (slot === 3) ice(c, seconds, strength, pulses)
  else if (slot === 4) needles(c, seconds, strength)
  else {
    sunset(c, seconds, pulses)
    mist(c, seconds, 109, -0.59, 0.28)
    snow(c, seconds, 0, 0.98, true, strength, gust * 0.42)
  }
  protectFaces(c, slot)
  c.restore()
  return gust
}

export function frostResponse(c: Pen, { slot, kind, t, width, height, origin, full }: Frame): void {
  const age = t * 2.25
  if (kind !== 'scene') {
    if (kind === 'context') {
      frost(c, origin.x, origin.y, width * 0.32, t * 2, 1, t * 0.75, '#357c9e')
    } else if (kind === 'double') {
      for (let j = 0; j < 12; j++) {
        const a = j * PI / 6 + t
        const r = width * 0.34 * ease(t * 2)
        shard(c, origin.x + cos(a) * r, origin.y + sin(a) * r, width * 0.17, a, 0.96, t * 4 + j)
      }
      glint(c, origin.x, origin.y, 24 * sin(PI * t), 0.9, '#4e9fc0')
    } else if (kind === 'hover') {
      frost(c, origin.x, origin.y, 9, t * 3, 1, t, '#347e9e')
    } else if (kind === 'save') glint(c, width * t, height / 2, 22, sin(PI * t))
    else interaction(c, origin.x, origin.y, age, 1, true, full ? 0.75 : 0.47)
    return
  }
  c.save()
  c.scale(width / 600, height / 200)
  if (slot === 1 || slot === 6) {
    const [mx, my] = slot === 1 ? [535, 66] : [549, 114]
    const q = flare(age, 1.65)
    soft(c, mx, my, 38, 32, '#8debff', 0.53 * q)
    frost(c, mx, my, 26, age * 1.5, 0.85 * q, -0.14, '#f3ffff')
    glint(c, mx, my, 11 * q, q)
    interaction(c, 250, 162, age, 1, false, 0.71)
  } else if (slot === 2) interaction(c, 395, 86, age, 2, false, 0.92)
  else if (slot === 3) iceWave(c, age)
  else if (slot === 4) volley(c, age)
  else interaction(c, 300, 153, age, 5, false, 0.63)
  protectFaces(c, slot)
  c.restore()
}
