import type { Pen } from '../arcs/ink'
export const pi = Math.PI
export const tau = pi * 2
const { sin, cos, pow, atan2, min, max } = Math
let seed = 8763
const samples = Array.from({ length: 8192 }, () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
})
export const noise = (i: number) => samples[(i + 8192) & 8191]
export const sat = (n: number) => max(0, min(1, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ramp = (v: number, a: number, b: number) => sat((v - a) / (b - a))
export const ease = (t: number) => 1 - pow(1 - sat(t), 3)
export const smooth = (t: number) => sat(t) ** 2 * (3 - 2 * sat(t))
export const envelope = (t: number, a: number, b: number, d = 0.13) =>
  ramp(t, a, a + d) * ramp(t, b, b - d)
export const violet = '#d6a4ff',
  lilac = '#ae6bff',
  pale = '#fff5ff',
  fire = '#ff6232',
  sun = '#ffcb75',
  blue = '#85e6ff'

const bloom = new Map<string, OffscreenCanvas>()
export function ink(c: Pen) {
  const arc = (
    x: number,
    y: number,
    rad: number,
    color: string | CanvasGradient,
    width = 1,
    a = 1,
    sy = 1,
    tilt = 0,
    start = 0,
    end = tau
  ) => {
    if (a <= 0 || rad <= 0) return
    c.beginPath()
    c.ellipse(x, y, rad, rad * sy, tilt, start, end)
    c.strokeStyle = color
    c.lineWidth = width
    c.globalAlpha = sat(a)
    c.stroke()
  }
  function ball(
    x: number,
    y: number,
    rad: number,
    color: string | CanvasGradient,
    a = 1,
    sy = 1,
    rot = 0
  ) {
    if (a <= 0 || rad <= 0) return
    c.beginPath()
    c.ellipse(x, y, rad, rad * sy, rot, 0, tau)
    c.globalAlpha = sat(a)
    c.fillStyle = color
    c.fill()
  }

  function glow(x: number, y: number, rad: number, color: string, a = 1, sy = 1, rot = 0) {
    if (a <= 0 || rad <= 0 || typeof OffscreenCanvas === 'undefined') return
    let sprite = bloom.get(color)
    if (!sprite) {
      const b = new OffscreenCanvas(256, 256)
      const k = b.getContext('2d')
      if (!k) return
      const gradient = k.createRadialGradient(128, 128, 0, 128, 128, 128)
      for (const [s, o] of [
        [0, 'ff'],
        [0.11, 'ac'],
        [0.32, '58'],
        [0.62, '1e'],
        [1, '00']
      ] as const)
        gradient.addColorStop(s, color + o)
      k.fillStyle = gradient
      k.fillRect(0, 0, 256, 256)
      sprite = b
      bloom.set(color, b)
    }
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.globalAlpha = sat(a)
    c.globalCompositeOperation = 'lighter'
    c.drawImage(sprite, -rad, -rad * sy, rad * 2, rad * sy * 2)
    c.restore()
  }
  function path(
    points: number[][],
    color: string | CanvasGradient,
    width = 0,
    a = 1,
    close = false
  ) {
    if (a <= 0 || !points.length) return
    c.globalAlpha = sat(a)
    c.beginPath()
    points.forEach(([x, y], i) => {
      if (!i) c.moveTo(x, y)
      else c.lineTo(x, y)
    })
    if (close) c.closePath()
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  function ray(x: number, y: number, angle: number, len: number, size: number, col: string, a = 1) {
    const ax = cos(angle),
      ay = sin(angle)
    path(
      [
        [x + ax * len, y + ay * len],
        [x - ay * size, y + ax * size],
        [x - ax * size * 1.5, y - ay * size * 1.5],
        [x + ay * size, y - ax * size]
      ],
      col,
      0,
      a
    )
  }
  function rune(str: string, x: number, y: number, size: number, col: string, a = 1, rot = 0) {
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + size + 'px KaiTi,STKaiti,SimSun,serif'
    c.fillStyle = col
    c.globalAlpha = sat(a)
    c.fillText(str, 0, 1)
    c.restore()
  }
  function ripple(x: number, y: number, radius: number, a: number, col = violet, sy = 1) {
    ball(x, y, radius, col, 0.72 * a, sy)
    for (let i = 1; i <= 5; i++)
      arc(x, y, (radius * i) / 5, '#1d1127', max(0.9, radius / 39), a, sy)
    ball(x, y, radius * 0.12, '#130c23', a, sy)
    arc(x, y, radius, pale, 1.3, a, sy)
    glow(x, y, radius * 1.8, lilac, 0.32 * a, sy)
  }
  function rock(x: number, y: number, s: number, rot: number, i: number, a = 1, hot = false) {
    if (s < 0.12 || a <= 0) return
    const points: number[][] = []
    for (let k = 0; k < 6; k++) {
      const theta = rot + (k * tau) / 6,
        rad = (0.58 + noise(k + i * 13) * 0.65) * s
      points.push([x + rad * cos(theta), y + rad * sin(theta) * 0.84])
    }
    path(points, hot ? '#311729' : '#160f24', 0, a)
    path(
      [points[2], points[3], points[4], points[5], [x + s * 0.12, y - s * 0.03]],
      hot ? '#9d433e' : '#5f4a74',
      0,
      a
    )
    path([points[3], points[4], [x + s * 0.12, y - s * 0.03]], hot ? '#d67849' : '#968299', 0, a)
    path(points, '#120e1f', max(0.5, s * 0.083), a, true)
    path(points.slice(3, 6), hot ? sun : '#e6cdff', max(0.6, s * 0.075), a)
  }
  function bolt(
    x: number,
    y: number,
    xx: number,
    yy: number,
    col: string,
    a: number,
    i: number,
    n = 14,
    dev = 8
  ) {
    const p: number[][] = []
    const theta = atan2(yy - y, xx - x)
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        off = (noise(i * 37 + j) - 0.5) * dev * 2 * sin(pi * u)
      p.push([mix(x, xx, u) - off * sin(theta), mix(y, yy, u) + off * cos(theta)])
    }
    path(p, col, 4, 0.25 * a)
    path(p, pale, 1.1, a)
  }
  function flash(x: number, y: number, s: number, col: string, a: number) {
    glow(x, y, 240 * s, col, a)
    glow(x, y, 480 * s, col, a * 0.9, 0.08)
    glow(x, y, 210 * s, pale, a, 0.027)
    glow(x, y, 70 * s, pale, a)
  }
  function sparks(
    x: number,
    y: number,
    t: number,
    count: number,
    dist: number,
    col: string,
    gravity = 0,
    flat = 1,
    offset = 0
  ) {
    for (let i = 0; i < count; i++) {
      const j = i + offset,
        l = sat(t * (0.9 + noise(j + 64) * 0.6) - noise(j + 11) * 0.16),
        angle = noise(j + 67) * tau
      const d = ease(l) * dist * (0.3 + noise(j + 822) * 0.85)
      const xx = x + cos(angle) * d,
        yy = y + sin(angle) * d * flat + gravity * l * l
      const a = envelope(l, 0, 1, 0.25)
      const rad = (0.35 + noise(j + 97) * 1.65) * (1 - l * 0.55)
      if (i % 4 === 0) glow(xx, yy, rad * 8, col, a * 0.8)
      ray(xx, yy, angle + pi, rad * (4 + 22 * (1 - l) ** 2), rad, i % 3 ? col : pale, a)
    }
  }
  function fog(x: number, y: number, rad: number, t: number, i: number, a: number, hot = false) {
    if (a <= 0 || rad < 0.8) return
    const color = hot ? '#eb7943' : '#c6bada'
    const rot = i * 1.41 + t * 0.35
    const pts: number[][] = []
    for (let k = 0; k <= 60; k++) {
      const v = (k * tau) / 60,
        z = v + rot
      const d =
        rad *
        (1.02 +
          0.13 * sin(5 * v - i) +
          0.16 * cos(3 * v + i * 3) +
          0.08 * sin(v * 9 + t * 4) +
          0.044 * sin(16 * v))
      pts.push([x + d * cos(z), y + d * sin(z) * 0.81])
    }
    const base = c.createLinearGradient(x, y - rad, x, y + rad)
    base.addColorStop(0, hot ? '#ffb750' : '#faf1fe')
    base.addColorStop(0.3, hot ? '#dc6347' : '#cfc4da')
    base.addColorStop(0.7, hot ? '#722f37' : '#7c718c')
    base.addColorStop(1, hot ? '#221321' : '#35253b')
    path(pts, base, 0, a * 0.93)
    const first = Math.floor((60 * ((pi - (rot % tau) + tau) % tau)) / tau)
    const cap = pts.slice(first, first + 27)
    if (cap.length < 27) cap.push(...pts.slice(0, 27 - cap.length))
    path(cap, hot ? sun : pale, max(0.65, rad * 0.049), a * 0.9)
    path(
      cap.slice(5, 18).map(([px, py]) => [x + (px - x) * 0.78, y + (py - y) * 0.76]),
      hot ? '#ffcc65' : '#fffadc',
      rad * 0.084,
      0.43 * a
    )
    for (let j = 0; j < 3; j++) {
      const q = rot + j * 2
      const xx = x + cos(q) * rad * 0.71,
        yy = y + sin(q) * rad * 0.57
      const R = rad * (0.27 + 0.28 * noise(i + j * 87))
      ball(xx, yy, R, base, a * 0.69)
      arc(xx, yy, R, hot ? sun : pale, rad * 0.031, a * 0.74, 1, q, -1.1, 1.2)
    }
    glow(x, y, rad * 1.5, color, 0.14 * a)
  }

  return { arc, ball, glow, path, ray, rune, ripple, rock, bolt, flash, sparks, fog }
}
