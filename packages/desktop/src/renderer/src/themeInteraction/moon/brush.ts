import type { Pen } from '../arcs/ink'

const { PI, sin, cos, min, max, hypot, sqrt } = Math
const tau = 2 * PI
export const sat = (x: number) => max(0, min(x, 1))
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u
export const norm = (t: number, a: number, b: number) => sat((t - a) / (b - a))
const curve = (x: number) => x * x * (3 - 2 * x)
export const rise = (t: number, a: number, b: number) => curve(norm(t, a, b))
export const out = (t: number, a: number, b: number) => 1 - (1 - norm(t, a, b)) ** 3
export const env = (t: number, a: number, b: number, g: number, h: number) =>
  rise(t, a, b) * (1 - rise(t, g, h))
export const fract = (x: number) => x - Math.floor(x)
export const r = (index: number) => fract(sin(index * 91.413 + 5.18) * 9138.17)
export function alpha(c: Pen, a: number) {
  c.globalAlpha = sat(a)
}

const flares = new Map<string, OffscreenCanvas>()
export function glow(
  c: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  a: number,
  ang = 0
) {
  if (a < 0.003 || min(rx, ry) <= 0) return
  let texture = flares.get(color)
  if (!texture && typeof OffscreenCanvas !== 'undefined') {
    const surface = new OffscreenCanvas(192, 192)
    const g = surface.getContext('2d')
    if (g) {
      const grad = g.createRadialGradient(96, 96, 0, 96, 96, 96)
      for (const [t, k] of [
        [0, 'ff'],
        [0.09, 'd0'],
        [0.23, '88'],
        [0.45, '3a'],
        [0.72, '0d'],
        [1, '00']
      ] as const)
        grad.addColorStop(t, color + k)
      g.fillStyle = grad
      g.fillRect(0, 0, 192, 192)
      flares.set(color, surface)
      texture = surface
    }
  }
  c.save()
  c.translate(x, y)
  c.rotate(ang)
  alpha(c, a)
  if (texture) c.drawImage(texture, -rx, -ry, rx * 2, ry * 2)
  else {
    c.fillStyle = color
    c.fillRect(-rx * 0.2, -ry * 0.2, rx * 0.4, ry * 0.4)
  }
  c.restore()
}
export function spark(
  c: Pen,
  x: number,
  y: number,
  size: number,
  color: string,
  a: number,
  ang = 0
) {
  glow(c, x, y, size * 2.4, size * 2.4, color, a * 0.36)
  glow(c, x, y, size * 1.7, max(1, size * 0.085), color, a, ang)
  glow(c, x, y, size * 0.11, size, color, a, ang)
  glow(c, x, y, size * 0.4, size * 0.4, '#fffefa', a)
}
export function line(
  c: Pen,
  x: number,
  y: number,
  x1: number,
  y1: number,
  color: string,
  w: number,
  a: number
) {
  if (a <= 0.005) return
  alpha(c, a)
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x1, y1)
  c.stroke()
}
export function spot(c: Pen, x: number, y: number, d: number, col: string, a: number) {
  if (a < 0.005) return
  alpha(c, a)
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, d, 0, tau)
  c.fill()
}
export function ellipse(
  c: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string,
  w: number,
  a: number,
  rot = 0,
  start = 0,
  arc = tau
) {
  if (a < 0.004 || min(rx, ry) <= 0) return
  alpha(c, a)
  c.strokeStyle = col
  c.lineWidth = w
  c.beginPath()
  c.ellipse(x, y, rx, ry, rot, start, start + arc)
  c.stroke()
}
export const warm = '#ff9a42',
  crimson = '#fd3c19',
  ice = '#52c6ff',
  ivory = '#fff4d2',
  cyan = '#7effff',
  lilac = '#a262ff'
export function flash(c: Pen, x: number, y: number, col: string, p: number, size = 1) {
  glow(c, x, y, 680 * size, 29 * size, col, p * 0.74)
  glow(c, x, y, 430 * size, 4 * size, '#fff6df', p)
  glow(c, x, y, 175 * size, 109 * size, col, p * 0.85)
  spark(c, x, y, 59 * size, ivory, p)
}
export function bolt(
  c: Pen,
  x: number,
  y: number,
  x2: number,
  y2: number,
  k: number,
  col: string,
  a: number,
  dev = 1,
  w = 1,
  fork = true
) {
  if (a <= 0.01) return
  const path = new Path2D()
  path.moveTo(x, y)
  const len = hypot(x2 - x, y2 - y)
  if (len < 1) return
  const splitX = (r(k + 1) - 0.5) * len * 0.115,
    splitY = (r(k + 28) - 0.5) * len * 0.115
  for (let i = 1; i <= 31; i++) {
    const u = i / 31,
      s = sqrt(sin(PI * u)) * dev
    const n =
      (r(k + i * 3) - 0.5) * len * 0.031 +
      sin(k + u * 20) * len * 0.013 +
      cos(u * 10 + k) * len * 0.022
    const X = lerp(x, x2, u) + s * (splitX + (n * (y2 - y)) / len),
      Y = lerp(y, y2, u) + s * (splitY - (n * (x2 - x)) / len)
    path.lineTo(X, Y)
    if (fork && i % 9 === 3) {
      bolt(
        c,
        X,
        Y,
        X + (x2 - x) * 0.17 + 50 * (r(i + k) - 0.5),
        Y + (y2 - y) * 0.15 + 90 * (r(i + k + 1) - 0.5),
        k + 71 + i,
        col,
        a * 0.64,
        1,
        0.64,
        false
      )
    }
  }
  for (const [size, opa, ink] of [
    [10, 0.075, col],
    [3, 0.38, col],
    [1, 0.95, col],
    [0.45, 0.83, ivory]
  ] as const) {
    alpha(c, a * opa)
    c.lineWidth = w * size
    c.strokeStyle = ink
    c.stroke(path)
  }
}
export function comet(
  c: Pen,
  x: number,
  y: number,
  dx: number,
  dy: number,
  v: number,
  color: string,
  a: number
) {
  line(c, x, y, x - dx, y - dy, color, v * 2.5, a * 0.15)
  line(c, x, y, x - dx * 0.67, y - dy * 0.67, color, v, a * 0.64)
  line(c, x, y, x - dx * 0.18, y - dy * 0.18, '#fff6e9', v * 0.72, a)
}
export function ring(
  c: Pen,
  x: number,
  y: number,
  rad: number,
  ratio: number,
  color: string,
  p: number,
  k: number,
  t: number
) {
  for (let j = 0; j < 14; j++) {
    const start = r(k + j) * tau + t * (j % 2 ? 1.1 : -0.82)
    ellipse(
      c,
      x,
      y,
      rad + j * 1.2,
      (rad + j * 2) * ratio,
      j % 3 ? color : ivory,
      j % 4 ? 0.8 : 2,
      p * (0.15 + 0.64 * r(k + 45 + j)),
      0,
      start,
      0.22 + r(j + 212) * 1.3
    )
  }
  glow(c, x - rad, y, 71, 5, color, 0.75 * p)
  glow(c, x + rad, y, 71, 5, color, 0.75 * p)
}
export function reflect(c: Pen, x: number, y: number, col: string, a: number, t: number, w = 1) {
  glow(c, x, y, 240 * w, 34, col, 0.38 * a)
  for (let j = 0; j < 105; j++) {
    const u = r(j + 212),
      yy = y + u * 105,
      d = (r(j + 108) - 0.5) * (340 - 258 * u) + 16 * sin(j + 4 * t)
    const l = (2 + 17 * r(j + 578)) * w
    line(
      c,
      x + d * w - l,
      yy,
      x + d * w + l,
      yy,
      j % 8 ? col : ivory,
      0.4 + r(j) * 1.7,
      a * (1 - u) * (0.33 + 0.26 * cos(j * 2 + 9 * t))
    )
  }
}
export function rock(
  c: Pen,
  x: number,
  y: number,
  s: number,
  ang: number,
  a: number,
  k: number,
  col: string
) {
  if (a < 0.01 || s < 0.4) return
  c.save()
  c.translate(x, y)
  c.rotate(ang)
  c.scale(s, s)
  c.globalCompositeOperation = 'source-over'
  alpha(c, a)
  c.beginPath()
  for (let i = 0; i < 7; i++) {
    const v = 0.57 + 0.51 * r(k + 45 * i)
    c.lineTo(v * cos((tau * i) / 7), 0.75 * v * sin((tau * i) / 7))
  }
  c.closePath()
  c.fillStyle = '#0b0b1a'
  c.fill()
  c.clip()
  for (let j = 0; j < 5; j++) {
    alpha(c, a * [0.87, 0.69, 0.62, 0.48, 0.67][j])
    c.fillStyle = [col, '#372d41', '#1a1929', '#030818', '#1a192b'][j]
    c.beginPath()
    c.moveTo(-0.28, 0.16)
    c.lineTo(-1.5 + j * 0.54, -1.35)
    c.lineTo(-0.62 + j * 0.65, -1.2)
    c.fill()
  }
  c.restore()
}
export function debris(
  c: Pen,
  x: number,
  y: number,
  t: number,
  amt: number,
  col: string,
  a: number,
  gravity = 750
) {
  if (t <= 0 || a < 0.01) return
  for (let j = 0; j < amt; j++) {
    const u = j + 420,
      vel = (0.12 + 0.88 * r(u)) ** 0.7
    const theta = -PI * 0.5 + (r(u + 270) - 0.5) * 3.15
    const dx = vel * (1180 + 480 * r(j + 751)) * cos(theta),
      dy = vel * 755 * sin(theta)
    const xx = x + t * dx,
      yy = y + dy * t + gravity * t * t * 0.5
    const size = (1 + 12 * r(j + 149) ** 4) * vel
    if (yy > y + 70 || xx > 1500 || xx < -60) continue
    if (j % 6 === 0 && col !== '#7deaff')
      rock(c, xx, yy, size * 1.8, theta + t * (r(j + 16) - 0.5) * 17, a, j + 830, col)
    else {
      comet(
        c,
        xx,
        yy,
        dx * 0.022,
        (dy + gravity * t) * 0.022,
        0.61 + size * 0.16,
        col,
        a * (0.42 + r(j + 434) * 0.58)
      )
      if (j % 7 === 0) glow(c, xx, yy, size * 1.8 + 4, size * 1.8 + 4, col, a * 0.64)
    }
  }
}
export function threads(
  c: Pen,
  x: number,
  y: number,
  time: number,
  theta: number,
  rad: number,
  ratio: number,
  n: number,
  col: string,
  opacity: number,
  sign = 1,
  bend = 1,
  tilt = 0
) {
  if (opacity < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  for (let j = 0; j < n; j++) {
    const k = j * 19 + 321,
      v = r(k),
      q = theta + 0.5 * (v - 0.5) + 0.07 * sin(k + time * 5)
    c.beginPath()
    for (let i = 0; i <= 46; i++) {
      const u = i / 46,
        radial = rad * (0.14 + u * (0.8 + 0.36 * v + 0.028 * sin(j * 8 + u * 4 + time * 5)))
      const angle = q + sign * (u * bend * 3.1 + 0.31 * sin(time * 2 + v * 6 + u * 4))
      const xx = radial * cos(angle),
        yy = ratio * radial * sin(angle)
      c.lineTo(xx, yy)
      if (i === 0) c.moveTo(xx, yy)
    }
    alpha(c, opacity * (0.1 + 0.34 * r(j + 876)))
    c.strokeStyle = j % 9 ? col : ivory
    c.lineWidth = j % 11 === 0 ? 3 : 0.42 + r(k + 2)
    c.stroke()
  }
  c.restore()
}
