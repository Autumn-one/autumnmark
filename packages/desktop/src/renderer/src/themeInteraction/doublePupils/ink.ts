import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { stamps } from './stamps'

const PI = Math.PI,
  tau = 2 * PI,
  { sin, cos, min, max, abs, hypot, pow } = Math
const gold = '#ffb345',
  honey = '#ffe0a0',
  teal = '#16e8ee',
  ice = '#affff8',
  white = '#fffcea',
  magenta = '#dc88ff'
const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x))
const fract = (x: number) => x - Math.floor(x)
const rnd = (i: number) => fract(sin(i * 78.233 + 38.87) * 43758.5453)
const out = (t: number) => 1 - pow(1 - clamp(t), 3)
const ease = (t: number) => 0.5 - 0.5 * cos(PI * clamp(t))
const fade = (t: number, a = 0.12, b = 0.63) => ease(t / a) * (1 - ease((t - b) / (1 - b)))
export const techniques = [
  'click',
  'right',
  'charge',
  'middle',
  'circle',
  'move',
  'enter',
  'leave',
  'combo',
  'drag',
  'flick',
  'dwell',
  'wheel',
  'mend',
  'eclipse',
  'heading',
  'type',
  'select',
  'save',
  'task',
  'allDone',
  'focus',
  'quote',
  'chapter'
] as const
export type Technique = (typeof techniques)[number]

function glow(c: Pen, x: number, y: number, r: number, color: string, alpha = 1, sy = 1) {
  if (r <= 0.05 || alpha < 0.002) return
  c.save()
  c.globalAlpha *= clamp(alpha)
  c.translate(x, y)
  c.scale(1, sy)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, color)
  g.addColorStop(0.24, color + '95')
  g.addColorStop(0.58, color + '2d')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(-r, -r, r * 2, r * 2)
  c.restore()
}

function stroke(c: Pen, color: string, w = 1, a = 1) {
  const old = c.globalAlpha
  c.globalAlpha *= clamp(a)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
  c.globalAlpha = old
}

export function segment(
  c: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  color: string,
  w = 1,
  a = 1
) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  stroke(c, color, w, a)
}

function arc(c: Pen, r: number, color: string, w = 1, a = 1, start = 0, end = tau, h = 1) {
  if (r < 0.1) return
  c.beginPath()
  c.ellipse(0, 0, r, r * h, 0, start, end)
  stroke(c, color, w, a)
}

export function flare(c: Pen, x: number, y: number, r: number, col = teal, a = 1, angle = 0) {
  if (r < 0.1 || a <= 0.002) return
  c.save()
  c.globalAlpha *= clamp(a)
  c.translate(x, y)
  c.rotate(angle)
  glow(c, 0, 0, r, col, 0.82, 0.034)
  glow(c, 0, 0, r * 0.3, col, 0.64)
  glow(c, 0, 0, r * 0.14, white, 1, 0.22)
  glow(c, 0, 0, r * 0.09, white, 0.85, 2.1)
  c.restore()
}

export function prism(
  c: Pen,
  x: number,
  y: number,
  r: number,
  a: number,
  col: string,
  wide = 0.34
) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.beginPath()
  c.moveTo(0, -r)
  c.lineTo(r * wide, 0)
  c.lineTo(0, r)
  c.lineTo(-r * wide, 0)
  c.closePath()
  c.fillStyle = col + '55'
  c.fill()
  stroke(c, col, 0.95, 0.96)
  segment(c, 0, -r, 0, r, white, 0.72, 0.7)
  c.restore()
}

function wheel(c: Pen, r: number, turn: number, col = gold, opacity = 1, n = 12) {
  if (r < 1 || opacity <= 0.005) return
  c.save()
  c.rotate(turn)
  c.globalAlpha *= clamp(opacity)
  arc(c, r, col, 1.4, 0.92)
  arc(c, r * 0.954, col, 0.62, 0.96)
  arc(c, r * 0.817, col, 0.8, 0.85)
  arc(c, r * 1.025, col, 0.5, 0.65)
  const u = tau / n
  for (let i = 0; i < n; i++) {
    c.rotate(u)
    arc(c, 0.87 * r, col, 2, 0.6, 0.07, u - 0.07)
    arc(c, 1.064 * r, col, 0.85, 0.9, 0.045, u - 0.045)
    prism(c, r * 0.944, 0, r * (i % 3 ? 0.074 : 0.16), PI / 2, col, i % 3 ? 0.42 : 0.26)
    c.beginPath()
    for (let j = 1; j < 8; j++) {
      const a = (u * j) / 8,
        h = r * (j === 4 ? 0.8 : j % 2 ? 0.915 : 0.89)
      c.moveTo(cos(a) * r * 0.947, sin(a) * r * 0.947)
      c.lineTo(cos(a) * h, sin(a) * h)
    }
    stroke(c, col, 0.85, 0.88)
    if (i % 3 === 0) flare(c, r, 0, r * 0.23, col, 0.74, PI / 2)
  }
  c.restore()
}

function floorRing(c: Pen, r: number, t: number, col = gold, opacity = 1, y = 0, h = 0.24) {
  c.save()
  c.translate(0, y)
  c.scale(1, h)
  wheel(c, r, t, col, opacity)
  c.restore()
}

function bolt(
  c: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  seed: number,
  col: string,
  p = 1,
  w = 1,
  chaos = 0.12
) {
  const dx = u - x,
    dy = v - y
  const len = hypot(dx, dy)
  if (len < 1 || p <= 0) return
  const points = [[x, y]]
  let id = seed * 9007
  function branch(ax: number, ay: number, bx: number, by: number, power: number, depth: number) {
    if (!depth) {
      points.push([bx, by])
      return
    }
    id++
    const z = (rnd(id) - 0.5) * power
    const mx = (ax + bx) * 0.5 + (by - ay) * z,
      my = (ay + by) * 0.5 - (bx - ax) * z
    branch(ax, ay, mx, my, power * 0.92, depth - 1)
    branch(mx, my, bx, by, power * 0.92, depth - 1)
  }
  branch(x, y, u, v, chaos * 2.34, clamp(Math.round(Math.log2(len / 5)), 2, 7))
  c.beginPath()
  for (const [a, b] of points) c.lineTo(a, b)
  stroke(c, col, w * 16, p * 0.042)
  stroke(c, col, w * 6.2, p * 0.118)
  stroke(c, col, w * 2.8, p * 0.34)
  stroke(c, white, w, p * 0.85)
  if (len > 88) {
    const count = points.length - 1
    c.beginPath()
    for (const q of [0.28, 0.67]) {
      const [a, b] = points[Math.floor(count * q)]
      let ax = a,
        ay = b
      c.moveTo(a, b)
      id++
      const side = rnd(id) < 0.5 ? -1 : 1
      for (let j = 0; j < 8; j++) {
        const t = 0.012 + 0.025 * rnd(id + 1)
        const z = 0.052 * (rnd(id + 2) - 0.09) * side
        id += 2
        ax += dx * t + dy * z
        ay += dy * t - dx * z
        c.lineTo(ax, ay)
      }
    }
    stroke(c, col, w * 2.2, p * 0.24)
    stroke(c, white, w * 0.58, p * 0.7)
  }
}

function burst(c: Pen, t: number, r: number, n = 80, col = gold, seed = 8, flat = 1, gravity = 0) {
  if (t <= 0 || t >= 1) return
  c.save()
  c.globalAlpha *= 1 - ease((t - 0.34) / 0.66)
  for (let i = 0; i < n; i++) {
    const a = rnd(i + seed) * tau,
      d = rnd(i + 207) * 0.94 + 0.07,
      k = out(t * (0.67 + d * 0.43)),
      v = 0.5 + 1.5 * rnd(i + 823)
    const l = r * d * k,
      x = cos(a) * l,
      y = sin(a) * l * flat + gravity * t * t
    const m = (0.002 + d * 0.047 * (1 - t)) * r * v
    const color = i % 4 ? col : white
    segment(c, x, y, x + cos(a) * m, y + sin(a) * m * flat, color, v, 0.83)
    if (i % 7 === 0) glow(c, x, y, v * 5, col, 0.75)
    if (i % 11 === 0) prism(c, x, y, v * 3, a + t * 6, color, 0.53)
  }
  c.restore()
}

function rifts(c: Pen, t: number, r: number, col: string, n = 10, flat = 1) {
  for (let i = 0; i < n; i++) {
    const a = (tau * (i + 0.4 * rnd(i))) / n,
      d = r * (0.55 + 0.47 * rnd(i + 56)) * out(t * 3.3)
    bolt(c, 0, 0, d * cos(a), d * sin(a) * flat, i + 18, col, fade(t, 0.04, 0.29), 1.15, 0.18)
  }
}

function eyeAt(c: Pen, x: number, y: number, r: number, p: number, brightness = 1) {
  if (p < 0.01 || r < 1) return
  c.save()
  c.translate(x, y)
  c.globalAlpha *= clamp(brightness)
  if (p < 0.995) {
    c.beginPath()
    c.moveTo(-r, 0)
    c.quadraticCurveTo(0, -r * p * 1.05, r, 0)
    c.quadraticCurveTo(0, r * p * 1.05, -r, 0)
    c.clip()
  }
  const stamp = stamps().pupils
  if (stamp) c.drawImage(stamp, -r, -r * 0.485, r * 2, r)
  else {
    arc(c, r * 0.9, teal, 2, 1, 0, tau, 0.36)
    wheel(c, r * 0.32, 0, gold)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * r * 0.1, 0)
      arc(c, r * 0.07, honey, 2)
      c.restore()
    }
  }
  c.restore()
}

function darken(c: Pen, r: number, a: number) {
  c.save()
  c.globalCompositeOperation = 'source-over'
  glow(c, 0, 0, r, '#010716', a)
  glow(c, 0, 0, r * 0.71, '#000411', a)
  c.restore()
}

function reveal(c: Pen, t: number, r: number, col = teal) {
  const e = out(t * 3.6),
    p = fade(t, 0.23, 0.56)
  darken(c, r * 1.82, p * 0.96)
  glow(c, 0, 0, r * 1.32, col, 0.1 * p, 0.72)
  flare(c, 0, 0, r * 1.36, ice, fade(t, 0.068, 0.085) * (1 - ease((t - 0.08) * 4)), -0.055)
  eyeAt(c, 0, 0, r * (0.9 + 0.1 * e), p)
  burst(c, t, r * 1.38, 68, col, 4, 0.55)
  if (t > 0.34) burst(c, (t - 0.34) / 0.66, r, 42, gold, 17, 0.92)
}

function bind(c: Pen, t: number, r: number) {
  const p = fade(t, 0.19, 0.72),
    k = out(t * 3.6)
  darken(c, r * 2.1, p)
  c.save()
  c.rotate(0.14 + ease(t) * 0.22)
  for (let j = 0; j < 8; j++) {
    c.rotate(PI / 4)
    const end = r * (1.21 + 0.86 * abs(cos(0.14 + ease(t) * 0.22 + ((j + 1) * PI) / 4))),
      from = r * (0.43 + 1.34 * (1 - k))
    const d = r * 0.102
    segment(c, from, 0, end, 0, teal, 11, 0.13)
    for (let i = 0; from + i * d * 0.82 < end; i++) {
      const x = from + i * d * 0.82
      c.save()
      c.translate(x, 0)
      c.scale(1, 0.23 + abs(sin((i * PI) / 2 + t * 7)) * 0.77)
      c.beginPath()
      c.roundRect(-d * 0.61, -d * 0.29, d * 1.22, d * 0.58, d * 0.29)
      stroke(c, '#c37222', d * 0.15, 0.91)
      stroke(c, honey, d * 0.045, 0.96)
      c.restore()
    }
    flare(c, from, 0, r * 0.32, gold, p)
  }
  c.restore()
  wheel(c, r * (0.81 + 0.27 * (1 - k)), t * 0.65, gold, p, 16)
  wheel(c, r * 0.63, -t * 1.1, teal, p * 0.81, 12)
  if (t > 0.18) {
    const f = (t - 0.18) / 0.82
    eyeAt(c, 0, 0, r * 0.94, fade(f, 0.22, 0.74))
    burst(c, f, r * 1.5, 84, gold)
    if (f > 0.62) rifts(c, (f - 0.62) / 0.38, r * 1.45, teal, 8)
  }
}

export function charge(c: Pen, power: number, r: number, clock: number) {
  const q = power
  darken(c, r * 1.75, q * 0.87)
  glow(c, 0, 0, r * 0.94, gold, 0.52 * q)
  wheel(c, r * (1.1 - 0.4 * q), clock * 0.72, gold, 0.48 + q * 0.5)
  wheel(c, r * (0.55 - 0.17 * q), -clock * 1.66, ice, 0.92)
  floorRing(c, r * (0.6 + q * 0.4), clock * 1.17, honey, q, -r * 0.87)
  floorRing(c, r * 1.1, -clock * 0.9, gold, q, r * 0.75)
  for (let i = 0; i < 90; i++) {
    const d = 1 - fract(clock * 0.84 + rnd(i)),
      a = i * 2.4 + d * 3.3 + clock
    const l = r * d * d * (1.4 + rnd(i + 2) * 0.69)
    const x = l * cos(a),
      y = l * sin(a)
    segment(
      c,
      x,
      y,
      l * 0.96 * cos(a - 0.075),
      l * 0.96 * sin(a - 0.075),
      i % 3 ? gold : ice,
      1.5,
      1 - d * d
    )
    if (i % 4 === 0) glow(c, x, y, 6, honey, 0.93)
  }
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4 + clock * 0.72
    bolt(
      c,
      0,
      0,
      cos(a) * r * 0.72,
      sin(a) * r * 0.72,
      i + Math.floor(clock * 10),
      gold,
      q,
      1.15,
      0.21
    )
  }
  prism(c, 0, 0, r * (0.17 + 0.17 * q), 0, honey)
  flare(c, 0, 0, r * (0.62 + q * 0.86), gold, 0.95)
  glow(c, 0, 0, r * 0.24, white, q)
}

function judgement(c: Pen, t: number, r: number) {
  const p = fade(t, 0.053, 0.42),
    k = out(t * 5.5),
    col = '#ff7c1a'
  const length = r * 2.2
  darken(c, r * 2.6, p)
  glow(c, 0, 0, r * 2.2, col, 0.39 * p)
  floorRing(c, r * 1.14, k * 1.74, honey, p, -r * 0.92)
  floorRing(c, r * 0.72, -k * 2.7, gold, p, -r * 0.77)
  for (let i = 0; i < 6; i++) {
    const x = sin(i * 12.1 + 16) * r
    bolt(
      c,
      0,
      0,
      x,
      -r * (1.1 + rnd(i) * 0.56),
      Math.floor(t * 11) + i * 155,
      gold,
      p * 0.95,
      1.36,
      0.14
    )
  }
  const s = r * (0.136 + 0.03 * sin(t * 39)) * p
  if (s > 0.01) {
    const g = c.createLinearGradient(-s * 3.8, 0, s * 3.8, 0)
    for (const [pos, color] of [
      [0, '#f53c0000'],
      [0.29, '#f9841266'],
      [0.38, '#ffbc24db'],
      [0.45, '#fff8b5'],
      [0.5, '#ffffff'],
      [0.55, '#fff6bc'],
      [0.62, '#ffbf40e6'],
      [0.75, '#f4821040'],
      [1, '#ef460000']
    ] as const)
      g.addColorStop(pos, color)
    c.fillStyle = g
    c.fillRect(-s * 3.8, -length, s * 7.6, length)
    for (let i = 0; i < 34; i++) {
      const x = (rnd(i) - 0.5) * s * 6,
        y = -fract(t * 2 + rnd(i + 1)) * length
      segment(c, x, y, x, y - length * rnd(i + 34) * 0.38, honey, 0.5 + 2 * rnd(i + 9), 0.72)
    }
  }
  flare(c, 0, 0, r * 2.5, gold, p)
  flare(c, 0, 0, r * 1.2, white, p, -0.13)
  floorRing(c, r * 1.5 * k, t * 2.6, gold, fade(t, 0.1, 0.52), 0, 0.21)
  rifts(c, t, r * 2, gold, 12, 0.28)
  for (let i = 0; i < 3; i++) {
    const q = (t - i * 0.082) * 1.35
    if (q > 0 && q < 1)
      arc(
        c,
        out(q) * r * 2.24,
        i % 2 ? gold : honey,
        4 * (1 - q) + 0.2,
        fade(q, 0.1, 0.38),
        0,
        tau,
        0.21
      )
  }
  burst(c, t, r * 1.85, 154, gold, 4, 0.7, 100)
  if (t > 0.16) burst(c, (t - 0.16) / 0.84, r * 1.35, 90, col, 107, 0.92, 150)
}

function hoof(c: Pen, t: number, r: number) {
  const power = fade(t, 0.15, 0.61)
  const k = out(t * 3.5)
  darken(c, 2.2 * r, power)
  glow(c, 0, -r * 0.2, r * 1.48, teal, 0.3 * power)
  c.save()
  c.translate(-r * 0.31, r * 0.35)
  for (let i = 0; i < 9; i++) {
    const u = (t - i * 0.069) / 0.44
    if (u <= 0 || u >= 1) continue
    const color = i % 2 ? teal : gold
    const distance = r * out(u) * (1.06 + i * 0.129)
    arc(c, distance, color, 5 * (1 - u), 1 - u, 0, tau, 0.23)
    arc(c, distance * 0.935, honey, 1.3, 1 - u, 0, tau, 0.23)
    flare(c, 0, 0, r * 1.45, color, fade(u, 0.06, 0.1), 0.03)
    if (i % 3 === 0) burst(c, u, r * 1.46, 56, color, i + 11, 0.38, 20)
  }
  floorRing(c, r * 1.25 * k, t * 1.21, teal, power)
  rifts(c, t, r * 1.7, teal, 9, 0.25)
  if (t > 0.47) rifts(c, (t - 0.47) / 0.53, r * 1.92, gold, 12, 0.24)
  c.restore()
  c.save()
  c.globalAlpha *= power
  const stamp = stamps().qilin
  if (stamp) c.drawImage(stamp, -r * 0.69, -r * 0.715, r * 1.83, r * 1.22)
  c.restore()
  if (t > 0.34) burst(c, (t - 0.34) / 0.66, r * 1.53, 65, teal, 48, 0.52, -50)
}

function eclipse(c: Pen, t: number, r: number) {
  const k = fade(t, 0.29, 0.72)
  darken(c, 2 * r, k)
  glow(c, 0, 0, r * 1.3, '#ed4902', 0.68 * k, 0.7)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(side * r * (0.263 + (1 - k) * 0.62), 0)
    const u = r * 0.24
    glow(c, 0, 0, u * 1.67, gold, 0.9)
    for (let j = 0; j < 95; j++) {
      c.rotate(tau / 95)
      const l = 1.13 + rnd(j + 19) * 0.64 * (0.7 + sin(t * 23 + j) * 0.29)
      segment(c, u, 0, u * l, 0, j % 4 ? '#ff8126' : honey, 1.2, 0.78)
    }
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#040511'
    c.beginPath()
    c.arc(0, 0, u, 0, tau)
    c.fill()
    c.globalCompositeOperation = 'lighter'
    arc(c, u, white, 2.5, 1)
    arc(c, u * 1.05, gold, 1.2, 1)
    flare(c, cos(t * 7) * u, sin(t * 7) * u, u, honey, 0.91, t * 7 + PI / 2)
    c.restore()
  }
  for (let i = 0; i < 5; i++) {
    c.beginPath()
    c.moveTo(-r * 1.42, 0)
    c.quadraticCurveTo(0, r * (0.82 + i * 0.082) * k, r * 1.42, 0)
    c.quadraticCurveTo(0, -r * (0.82 + i * 0.082) * k, -r * 1.42, 0)
    stroke(c, i % 2 ? honey : gold, i === 1 ? 2.3 : 0.77, 0.94)
  }
  burst(c, t, r * 1.6, 66, gold, 4, 0.74)
  if (t > 0.75) flare(c, 0, 0, r * 2, white, ease((t - 0.75) * 5))
}

function realm(c: Pen, t: number, r: number) {
  const k = out(t * 3.5),
    alpha = fade(t, 0.12, 0.77)
  darken(c, r * 2.5, alpha)
  wheel(c, r * 0.84 * k, t, teal, alpha)
  wheel(c, r * 1.08 * k, -t * 0.96, gold, alpha, 16)
  wheel(c, r * 1.26 * k, t * 0.28, honey, alpha * 0.54, 24)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8 + t * 1.34
    const x = cos(a) * r * k * 1.04,
      y = sin(a) * r * k * 1.04
    if (t > 0.42)
      bolt(
        c,
        x,
        y,
        0,
        0,
        Math.floor(t * 18) + i * 11,
        i % 2 ? teal : gold,
        fade((t - 0.42) / 0.58, 0.25, 0.38),
        1.13,
        0.15
      )
    c.save()
    c.translate(x, y)
    darken(c, r * 0.43, alpha)
    eyeAt(c, 0, 0, r * 0.27, fade(t, 0.24, 0.65))
    c.restore()
  }
  eyeAt(c, 0, 0, r * 0.91, fade(t, 0.38, 0.61))
  if (t > 0.59) {
    const p = (t - 0.59) / 0.41
    flare(c, 0, 0, r * 2.5, teal, fade(p, 0.2, 0.62))
    rifts(c, p, r * 2.2, teal, 16)
    burst(c, p, r * 2.1, 130, gold, 69)
    arc(c, out(p) * r * 2, ice, 4 * (1 - p) + 0.2, 1 - p)
  }
}

function passage(c: Pen, t: number, r: number, enter: boolean) {
  const f = enter ? t : 1 - t,
    k = out(f * 1.32),
    p = fade(t, 0.17, 0.62)
  darken(c, r * 2.2, p * 0.96)
  glow(c, 0, 0, r * 1.54, teal, p * 0.24)
  wheel(c, r * k, f * 0.84, gold, p, 16)
  wheel(c, r * k * 0.82, -f * 0.62, teal, p)
  flare(c, 0, 0, r * 1.9, enter ? teal : gold, 0.33 * p, PI * 0.5)
  const span = r * 0.7 * ease(f * 1.31)
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(dir * span, 0)
    for (let i = 0; i < 4; i++)
      segment(
        c,
        i * dir * 6,
        -r * 1.6,
        i * dir * 6,
        r * 1.6,
        i % 2 ? gold : teal,
        i === 0 ? 2.8 : 0.7,
        p
      )
    for (let j = -3; j <= 3; j++) prism(c, 0, j * r * 0.31, r * 0.105, 0, j % 2 ? honey : ice)
    flare(c, 0, 0, r * 1.6, enter ? teal : gold, p * 0.64, PI / 2)
    c.restore()
  }
  if (enter) eyeAt(c, 0, 0, r * 0.72, fade(f, 0.38, 0.51))
  else {
    c.save()
    c.scale(0.69, 0.69)
    eclipse(c, t, r)
    c.restore()
  }
  burst(c, f, r * 1.72, 108, enter ? teal : gold)
  if (!enter) flare(c, 0, 0, r * 2.2, honey, fade(t, 0.8, 0.87))
}

function mend(c: Pen, t: number, r: number) {
  const k = ease((t - 0.14) / 0.67),
    cols = [teal, '#ffb260', magenta, '#ff82bd', '#76adff']
  darken(c, r * 1.75, fade(t))
  rifts(c, 1 - t, r * 1.26, '#ddaaff', 10)
  for (let i = 0; i < 5; i++) {
    c.save()
    c.rotate((i * tau) / 5 + k * 3.5)
    const col = cols[i]
    const x = r * (0.93 - 0.87 * k)
    c.beginPath()
    c.moveTo(x, 0)
    c.bezierCurveTo(x, -r * 0.48, r * 0.64, -r * 0.7, r * 0.82, -r * 0.83)
    stroke(c, col, 19, 0.13)
    stroke(c, col, 3, 0.74)
    stroke(c, white, 0.92, 0.87)
    glow(c, x, 0, r * 0.24, col)
    prism(c, x, 0, r * 0.16, k * 5 + i, col, 0.8)
    c.restore()
  }
  flare(c, 0, 0, r * 1.5, honey, fade(t, 0.74, 0.79))
  if (t > 0.69) burst(c, (t - 0.69) / 0.31, r * 1.3, 68, magenta, 81)
}

export function ribbon(c: Pen, points: readonly Point[], drag = false, a = 1) {
  const n = points.length
  if (n < 2) return
  c.save()
  c.globalAlpha *= a
  for (let j = 1; j < n; j++) {
    const p = points[j - 1],
      q = points[j],
      t = j / n,
      w = t * (drag ? 5 : 2.6)
    const dx = q.x - p.x,
      dy = q.y - p.y,
      len = hypot(dx, dy) || 1
    if (len > 180) continue
    const h = t * (drag ? 6 : 3.3),
      x = (dy * h) / len,
      y = (-dx * h) / len
    segment(c, p.x, p.y, q.x, q.y, teal, w * 4, t * 0.113)
    segment(c, p.x + x, p.y + y, q.x + x, q.y + y, ice, w, t * 0.94)
    segment(c, p.x - x, p.y - y, q.x - x, q.y - y, gold, w * 0.64, t)
    if (j % 4 === 0) prism(c, p.x + sin(j) * 11, p.y + cos(j) * 8, 3 * t + 1, j, honey)
    if (j % 2 === 1) {
      const sway = (1 - t) * (drag ? 48 : 29)
      glow(
        c,
        p.x + sin(j) * sway,
        p.y + cos(j * 9) * sway,
        4.5 * t + 1.5,
        j % 3 ? gold : teal,
        t * 0.87
      )
    }
    if (drag && j % 5 === 0) bolt(c, p.x, p.y, q.x + y * 3, q.y + x * 3, j, teal, t, 0.8, 0.32)
  }
  const last = points[n - 1]
  flare(c, last.x, last.y, drag ? 55 : 29, ice)
  eyeAt(c, last.x, last.y, drag ? 24 : 17, 1, 0.88)
  c.restore()
}

function accent(c: Pen, kind: Technique | 'release', t: number, r: number, angle: number) {
  const k = out(t * 2.4),
    p = fade(t, 0.17, 0.53)
  if (kind === 'flick' || kind === 'combo') {
    for (let i = 0; i < (kind === 'flick' ? 1 : 3); i++) {
      const q = clamp((t - i * 0.14) * 1.33)
      if (!q || q === 1) continue
      c.save()
      c.rotate(kind === 'flick' ? angle : -0.79 + i * 0.84)
      c.globalAlpha *= fade(q, 0.09, 0.51)
      const x = (out(q * 2) * 2 - 1) * r
      flare(c, x, 0, r * 0.6, teal)
      c.beginPath()
      c.moveTo(-r, 0)
      c.quadraticCurveTo(0, -r * 0.23, x, 0)
      stroke(c, teal, 13, 0.21)
      stroke(c, ice, 3.4, 0.98)
      stroke(c, white, 1, 0.96)
      bolt(c, -r * 0.8, 0, x, 0, 17, teal, 1, 1, 0.085)
      burst(c, q, r, 37, honey, i + 35, 0.28)
      c.restore()
    }
  } else if (kind === 'wheel') {
    for (let i = 0; i < 6; i++) {
      c.save()
      c.translate(0, (fract(t + i / 6) - 0.5) * r * 1.47)
      arc(
        c,
        (0.51 + i * 0.12) * r,
        i % 2 ? teal : gold,
        1.7,
        p,
        angle + t * 6 + i,
        angle + t * 6 + i + 4.4,
        0.23
      )
      c.restore()
    }
    burst(c, t, r * 0.84, 41, teal, 11, 0.7, r * 0.25)
  } else if (kind === 'dwell' || kind === 'focus') {
    if (kind === 'focus') {
      for (let i = 0; i < 3; i++) {
        const u = clamp(t * 1.7 - i * 0.23)
        arc(c, r * (1.52 - 0.9 * out(u)), i % 2 ? gold : ice, 1.1, fade(u))
      }
    }
    wheel(c, r * (1.26 - 0.46 * k), t, teal, p)
    wheel(c, r * (0.78 - 0.31 * k), -t, gold, p)
    eyeAt(c, 0, 0, r * 0.88, p)
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2)
      prism(c, r * (1.4 - 0.81 * k), 0, r * 0.17, PI / 2, honey)
    }
  } else if (kind === 'save' || kind === 'task') {
    const save = kind === 'save'
    darken(c, r * 1.22, p)
    wheel(c, r * (1.28 - 0.52 * k), -0.43 * (1 - k), gold, p)
    if (save) eyeAt(c, 0, 0, r * 0.93, fade(t, 0.21, 0.72))
    else {
      c.beginPath()
      c.moveTo(-r * 0.4, 0)
      c.lineTo(-r * 0.12, r * 0.28)
      c.lineTo(r * 0.43, -r * 0.32)
      stroke(c, ice, r * 0.063, p)
    }
    if (t > 0.19) burst(c, (t - 0.19) / 0.81, r * 1.27, 52, save ? gold : teal)
  } else if (kind === 'type') {
    for (let j = 0; j < 3; j++) {
      const f = clamp(t * 1.4 - 0.18 * j)
      c.save()
      c.translate((j - 1) * r * 0.42, -r * f * 0.66)
      c.globalAlpha *= fade(f)
      prism(c, 0, 0, r * 0.23, 0.21, honey)
      glow(c, 0, 0, r * 0.25, teal, 0.82)
      segment(c, -r * 0.17, 0, r * 0.17, 0, ice, 1, 0.94)
      c.restore()
    }
    burst(c, t, r * 0.76, 14, teal)
  } else if (kind === 'select') {
    const x = r * (2 * out(t * 1.5) - 1)
    c.fillStyle = '#12697896'
    c.fillRect(-r, -r * 0.25, r + x, r * 0.5)
    c.font = '500 ' + Math.floor(r * 0.24) + 'px "Autumn Serif",SimSun,serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#f2f0d9'
    c.fillText('一 眸 双 瞳', 0, 0)
    segment(c, -r, r * 0.25, x, r * 0.25, gold, 1.7)
    for (const u of [-r, x]) prism(c, u, r * 0.25, r * 0.091, 0, teal)
    flare(c, x, r * 0.25, r * 0.47, honey, p)
  } else {
    const x = (ease(t * 1.22) * 2 - 1) * r
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      for (let j = 0; j <= 70; j++) {
        const d = j / 35 - 1,
          y = sin(d * 5 + i + t * 8) * sin((j * PI) / 70) * r * (kind === 'quote' ? 0.087 : 0.03)
        c.lineTo(d * r, y)
      }
      stroke(c, i === 1 ? gold : i === 2 ? ice : teal, 1.4, p)
    }
    flare(c, x, 0, r * 0.4, kind === 'quote' ? teal : gold, p)
    if (kind === 'heading') prism(c, x, 0, r * 0.105, 0, teal)
    for (const dir of [-1, 1]) prism(c, dir * r, 0, r * 0.066, PI / 2, honey)
  }
}

export function paint(
  c: Pen,
  kind: Technique | 'release',
  t: number,
  x: number,
  y: number,
  r: number,
  angle = 0
) {
  if (t <= 0 || t >= 1 || r < 1) return
  c.save()
  c.translate(x, y)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= fade(t, 0.046, 0.715)
  switch (kind) {
    case 'chapter':
      wheel(c, r * 0.68, -t * 0.73, gold, fade(t))
      reveal(c, t, r)
      if (t > 0.43) rifts(c, (t - 0.43) / 0.57, r * 1.36, teal, 6, 0.65)
      break
    case 'click':
      reveal(c, t, r)
      break
    case 'right':
      bind(c, t, r)
      break
    case 'charge':
      if (t < 0.43) charge(c, t / 0.43, r * 0.81, t * 3.3)
      else judgement(c, (t - 0.43) / 0.57, r)
      break
    case 'release':
      judgement(c, t, r)
      break
    case 'middle':
    case 'allDone':
      hoof(c, t, r)
      break
    case 'eclipse':
      eclipse(c, t, r)
      break
    case 'mend':
      mend(c, t, r)
      break
    case 'circle':
      realm(c, t, r)
      break
    case 'enter':
    case 'leave':
      passage(c, t, r, kind === 'enter')
      break
    case 'move':
    case 'drag': {
      const points: Point[] = []
      for (let i = 0; i < 63; i++) {
        const u = clamp(t * 1.38 - (62 - i) * 0.0071)
        points.push({
          x: (2 * u - 1) * r * 1.41,
          y: sin(u * 7.6) * r * 0.41 + cos(u * 3) * r * 0.16
        })
      }
      c.scale(1.13, 1.13)
      ribbon(c, points, kind === 'drag')
      const pt = points[points.length - 1]
      eyeAt(c, pt.x, pt.y, r * 0.16, fade(t), 0.88)
      break
    }
    default:
      accent(c, kind, t, r, angle)
  }
  c.restore()
}

export function jadeLights(
  c: Pen,
  slot: number,
  s: number,
  full: boolean,
  width: number,
  height: number
) {
  c.clearRect(0, 0, width, height)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < (full ? 78 : 32); i++) {
    const u = fract(rnd(i) + s * (0.014 + 0.031 * rnd(i + 3))),
      x = (u * 0.85 + 0.02) * width
    const y = height * fract(rnd(i + 30) - s * (0.028 + rnd(i) * 0.049))
    if (slot === 1 && x > width * 0.56 && x < width * 0.81 && y < height * 0.73) continue
    const col = i % 4 ? honey : ([ice, teal, gold, magenta, gold][slot - 1] ?? ice),
      r = rnd(i + 91) * 2.3 + 0.5
    c.globalAlpha = (0.53 + sin(s * 1.57 + i) * 0.43) * sin(PI * u)
    segment(c, x, y, x + r * 1.96, y - r * 0.97, col, r * 0.55)
    glow(c, x, y, r * 3.4, col, 0.49)
  }
  c.globalAlpha = 0.66
  for (let i = 0; i < 3; i++) {
    const u = (i * tau) / 3 + s * 0.25
    flare(
      c,
      (0.225 + cos(u) * 0.118) * width,
      (0.5 + sin(u) * 0.354) * height,
      width * 0.029,
      gold,
      0.77,
      u
    )
  }
  c.restore()
}
