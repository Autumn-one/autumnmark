import type { Pen } from '../arcs/ink'

export type Vec = [number, number]
type Paint = string | CanvasGradient
const { sin, cos, PI, atan2, min, max, floor } = Math

export const tau = 2 * PI
export const clamp = (v: number) => min(1, max(0, v))
export const out = (v: number) => 1 - (1 - clamp(v)) ** 3
export const step = (a: number, b: number, v: number) => clamp((v - a) / (b - a))
export const pulse = (v: number, a = 0.12, b = 0.66) => out(v / a) * (1 - step(b, 1, v) ** 2)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const fract = (x: number) => x - floor(x)
export const rand = (k: number) => fract(sin(k * 13.153 + 7.47) * 34987.7153)
export const xy = (a: number, r: number, s = 1): Vec => [r * cos(a), r * sin(a) * s]
export const ink = '#100d19'
export const cream = '#fff1be'
export const sparks = ['#ff5917', '#ffad33', '#fff2bb']

export function group(
  c: Pen,
  x: number,
  y: number,
  rotation: number,
  sx: number,
  sy: number,
  fn: () => void
) {
  c.save()
  c.translate(x, y)
  c.rotate(rotation)
  c.scale(sx, sy)
  fn()
  c.restore()
}
export function opacity(c: Pen, a: number, fn: () => void) {
  if (a <= 0) return
  const old = c.globalAlpha
  c.globalAlpha *= clamp(a)
  fn()
  c.globalAlpha = old
}
export function blend(c: Pen, kind: GlobalCompositeOperation, fn: () => void) {
  const old = c.globalCompositeOperation
  c.globalCompositeOperation = kind
  fn()
  c.globalCompositeOperation = old
}
export function poly(c: Pen, points: Vec[], color: Paint, width = 0) {
  c.beginPath()
  c.moveTo(...points[0])
  for (let j = 1; j < points.length; j++) c.lineTo(...points[j])
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
export function path(c: Pen, shape: string, color: Paint, w = 0) {
  const p = new Path2D(shape)
  if (w) {
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke(p)
  } else {
    c.fillStyle = color
    c.fill(p)
  }
}
export function disk(
  c: Pen,
  x: number,
  y: number,
  r: number,
  col: Paint,
  w = 0,
  ry = r,
  rot = 0,
  start = 0,
  end = tau
) {
  if (r <= 0 || ry <= 0) return
  c.beginPath()
  c.ellipse(x, y, r, ry, rot, start, end)
  if (w) {
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke()
  } else {
    c.fillStyle = col
    c.fill()
  }
}
export function radial(c: Pen, x: number, y: number, r: number, colors: [number, string][]) {
  const g = c.createRadialGradient(x, y, 0, x, y, max(0.01, r))
  for (const [k, col] of colors) g.addColorStop(k, col)
  return g
}
export function gradient(c: Pen, x1: number, y1: number, x2: number, y2: number, colors: string[]) {
  const g = c.createLinearGradient(x1, y1, x2, y2)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
export function glow(c: Pen, x: number, y: number, r: number, color: string, alpha = 1, ratio = 1) {
  if (alpha <= 0 || r <= 0.5) return
  opacity(c, alpha, () =>
    disk(
      c,
      x,
      y,
      r,
      radial(c, x, y, r, [
        [0, color],
        [0.3, color + '8c'],
        [1, color + '00']
      ]),
      0,
      r * ratio
    )
  )
}
export function shine(c: Pen, x: number, y: number, r: number, col: string) {
  glow(c, x, y, r * 2, col, 0.4)
  for (let k = 0; k < 4; k++)
    group(c, x, y, (k * PI) / 2, 1, 1, () => {
      poly(
        c,
        [
          [0, -r * 0.16],
          [r * (k % 2 ? 1 : 1.5), 0],
          [0, r * 0.16]
        ],
        col
      )
    })
  disk(c, x, y, r * 0.13, '#fffef8')
}
export function ribbon(
  c: Pen,
  points: Vec[],
  width: number,
  color: Paint,
  texture = 0,
  profile = (t: number) => sin(t * PI) ** 0.72
) {
  const left: Vec[] = [],
    right: Vec[] = []
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i],
      p = points[max(0, i - 1)],
      q = points[min(points.length - 1, i + 1)]
    const a = atan2(q[1] - p[1], q[0] - p[0]) + PI / 2
    const r = width * 0.5 * profile(i / (points.length - 1))
    const u = r * (1 + texture * (rand(i + 2) - 0.5)),
      v = r * (1 + texture * (rand(i * 3) - 0.5))
    left.push([x + u * cos(a), y + u * sin(a)])
    right.push([x - v * cos(a), y - v * sin(a)])
  }
  poly(c, [...left, ...right.reverse()], color)
}
export const curve = (n: number, fn: (u: number, k: number) => Vec) =>
  Array.from({ length: n + 1 }, (_, i) => fn(i / n, i))
export function arc(
  c: Pen,
  r: number,
  start: number,
  length: number,
  w: number,
  color: string,
  squash = 1,
  fuzz = 0.25
) {
  ribbon(
    c,
    curve(54, (t) => xy(start + t * length, r, squash)),
    w,
    color,
    fuzz
  )
}
export function embers(
  c: Pen,
  t: number,
  n: number,
  r: number,
  cols = sparks,
  sy = 1,
  gravity = 55,
  seed = 0
) {
  for (let i = 1; i <= n; i++) {
    const k = i + seed,
      a = rand(k) * tau,
      v = rand(k + 90),
      f = step(rand(k + 120) * 0.24, 0.62 + rand(k + 212) * 0.46, t)
    if (f === 0 || f === 1) continue
    const d = (0.06 + out(f)) * (0.25 + 0.78 * v) * r
    const x = d * cos(a),
      y = d * sin(a) * sy + gravity * f * f
    const size = (0.6 + rand(k * 8) ** 3 * 2.5) * (1 - f ** 2)
    opacity(c, pulse(f, 0.16, 0.46), () => {
      const col = cols[i % cols.length]
      if (i % 9 === 0) glow(c, x, y, 15, col, 0.53)
      disk(c, x, y, size * (1 + (1 - f) * v * 6), size > 2 ? cream : col, 0, size, a)
    })
  }
}
export function shock(c: Pen, t: number, r: number, col: string, sy = 1) {
  if (t <= 0 || t >= 1) return
  const radius = r * (0.05 + 0.95 * out(t * 0.86))
  opacity(c, (1 - t) ** 1.4, () => {
    group(c, 0, 0, 0, 1, sy, () => {
      disk(
        c,
        0,
        0,
        radius,
        radial(c, 0, 0, radius, [
          [0, col + '00'],
          [0.72, col + '00'],
          [0.96, col + '27'],
          [1, col + '99']
        ])
      )
      disk(c, 0, 0, radius, col, 1.8)
      for (let i = 0; i < 9; i++) {
        const sign = i % 2 ? 1 : -1
        arc(
          c,
          radius * (0.86 + 0.22 * rand(i)),
          i * 2 + t * sign,
          1.4 * sign,
          3 + rand(i + 20) * 9,
          i % 3 ? col : '#fff8da',
          1,
          0.94
        )
      }
    })
  })
}
export function stampGlyph(c: Pen, char: string, r: number, col: string) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '400 ' + r + 'px BijuuBrush, KaiTi, serif'
  c.fillStyle = col
  c.fillText(char, 0, r * 0.05)
}
export function spinSeal(c: Pen, r: number, rot: number, col: string, tone: string, mark: string) {
  group(c, 0, 0, rot, r / 150, r / 150, () => {
    disk(c, 0, 0, 150, col, 2.5)
    disk(c, 0, 0, 143, col, 1)
    disk(c, 0, 0, 105, col, 3.4)
    disk(c, 0, 0, 99, col, 1)
    for (let j = 0; j < 8; j++) {
      group(c, 0, 0, (j * PI) / 4, 1, 1, () => {
        path(
          c,
          'M-7 -108 L0 -118 L7 -108 L3 -108 L0 -112 L-3 -108 Z M-4 -142 L0 -130 L4 -142Z',
          col
        )
        for (let k = 0; k < 3; k++) {
          const y = -137 + k * 10
          if (j & (1 << k))
            poly(
              c,
              [
                [16, y],
                [70 + k * -5, y + 16]
              ],
              col,
              4
            )
          else {
            poly(
              c,
              [
                [16, y],
                [32, y + 4]
              ],
              col,
              4
            )
            poly(
              c,
              [
                [43, y + 8],
                [65 - k * 4, y + 15]
              ],
              col,
              4
            )
          }
        }
        const d = 145
        poly(
          c,
          [
            [-5, -d],
            [0, -d - 15],
            [5, -d],
            [0, -d + 10]
          ],
          col
        )
        path(c, 'M0 -72Q18 -66 15 -86Q14 -97 1 -98Q-21 -92 -7 -68Q1 -56 20 -60Q-4 -61 0 -72Z', tone)
        disk(c, 4, -84, 5, col)
      })
    }
    disk(c, 0, 0, 57, tone, 3)
    for (let k = 0; k < 3; k++) arc(c, 68, (k * tau) / 3 + 0.2, 2, 4, col)
  })
  stampGlyph(c, mark, r * 0.62, col)
}
export function flare(c: Pen, t: number, r: number, color: string) {
  opacity(c, 1 - clamp(t), () => {
    glow(c, 0, 0, r, color, 0.8)
    disk(c, 0, 0, r * 2.5, color, 0, 3)
    disk(c, 0, 0, r * 1.7, '#fffbe8', 0, 1.6)
    shine(c, 0, 0, r * 0.34, '#fffbd8')
  })
}
