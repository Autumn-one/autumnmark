import type { Pen } from '../arcs/ink'
import atlasUrl from './atlas.webp?inline'

let atlas: HTMLImageElement | undefined
export function prepareShiYi() {
  if (atlas || typeof Image === 'undefined') return
  const image = new Image()
  image.src = atlasUrl
  atlas = image
  image.decode().catch(() => {
    if (atlas === image) atlas = undefined
  })
}

export const pi = Math.PI,
  T = pi * 2
const { cos, sin, abs } = Math
export const gold = '#ffbe56',
  teal = '#45ffe2',
  ivory = '#fff2bc'
export const cut = (n: number) => Math.min(1, Math.max(0, n))
export const out = (n: number) => 1 - (1 - cut(n)) ** 3
export const smooth = (n: number) => cut(n) ** 2 * (3 - 2 * cut(n))
export const rnd = (n: number) => {
  const v = sin(n * 371.93 + 32.31) * 28593.322
  return v - Math.floor(v)
}
const arcRand = (i: number, j: number) => rnd(i * 21 + j)

// The last two coordinates pin each sprite at its optical center or point of impact.
const frames = [
  [0, 35, 510, 424, 250, 242],
  [514, 0, 502, 455, 768, 386],
  [1024, 0, 512, 453, 1278, 228],
  [0, 469, 510, 516, 255, 722],
  [516, 462, 504, 540, 767, 878],
  [1025, 468, 511, 526, 1291, 729]
]
export function layer(c: Pen, alpha: number, draw: () => void) {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha *= cut(alpha)
  draw()
  c.restore()
}
export function dot(c: Pen, x: number, y: number, r: number, col: string) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, Math.max(0.01, r), 0, T)
  c.fill()
}
export function glow(c: Pen, x: number, y: number, r: number, col: string, alpha = 1, scale = 1) {
  layer(c, alpha, () => {
    c.translate(x, y)
    c.scale(1, scale)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, col)
    g.addColorStop(0.27, col + '72')
    g.addColorStop(1, col + '00')
    c.fillStyle = g
    c.fillRect(-r, -r, r * 2, r * 2)
  })
}
export function path(c: Pen, points: number[][], col: string, lw = 1, fill = false) {
  c.beginPath()
  c.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1])
  if (fill) {
    c.fillStyle = col
    c.fill()
  } else {
    c.strokeStyle = col
    c.lineWidth = lw
    c.stroke()
  }
}
export function arc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  h: number,
  col: string,
  lw = 1,
  start = 0,
  end = T,
  rot = 0
) {
  c.beginPath()
  c.ellipse(x, y, Math.max(0.01, r), Math.max(0.01, h), rot, start, end)
  c.strokeStyle = col
  c.lineWidth = lw
  c.stroke()
}
export function stamp(c: Pen, id: number, x: number, y: number, size: number, a = 1) {
  const sheet = atlas
  if (!sheet?.naturalWidth || size <= 0) return
  layer(c, a, () => {
    const [sx, sy, sw, sh, cx, cy] = frames[id],
      k = size / 512
    c.globalCompositeOperation = 'screen'
    c.drawImage(sheet, sx, sy, sw, sh, x + (sx - cx) * k, y + (sy - cy) * k, sw * k, sh * k)
  })
}
export function star(c: Pen, x: number, y: number, r: number, col = ivory, rot = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  glow(c, 0, 0, r * 1.35, col, 0.42, 0.24)
  path(
    c,
    [
      [-r, 0],
      [-r * 0.055, -1],
      [0, -0.48 * r],
      [r * 0.055, -1],
      [r, 0],
      [r * 0.055, 1],
      [0, r * 0.48],
      [-r * 0.055, 1]
    ],
    col,
    1,
    true
  )
  c.restore()
}
export function diamond(c: Pen, x: number, y: number, s: number, angle: number, col: string) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  path(
    c,
    [
      [0, -s],
      [0.47 * s, 0],
      [0, s],
      [-0.47 * s, 0],
      [0, -s]
    ],
    col,
    1
  )
  path(
    c,
    [
      [0, -0.51 * s],
      [0.2 * s, 0],
      [0, 0.51 * s],
      [-0.2 * s, 0]
    ],
    col,
    1,
    true
  )
  c.restore()
}
export function pupil(c: Pen, x: number, y: number, r: number) {
  c.save()
  c.globalCompositeOperation = 'source-over'
  glow(c, x, y, r * 2, teal, 0.54)
  dot(c, x, y, r, '#020d13')
  arc(c, x, y, r, r, '#b1fff4', 1.05)
  dot(c, x - r * 0.35, y - r * 0.4, r * 0.14, '#fef9e0')
  c.restore()
}
export function eye(c: Pen, x: number, y: number, s: number, a = 1) {
  layer(c, a, () => {
    glow(c, x, y, s * 0.68, teal, 0.22, 0.3)
    stamp(c, 0, x, y, s)
    pupil(c, x - s * 0.028, y, s * 0.052)
    pupil(c, x + s * 0.07, y, s * 0.025)
  })
}
export function band(
  c: Pen,
  x: number,
  y: number,
  r: number,
  squash: number,
  offset: number,
  tilt: number,
  a = 1,
  col = gold,
  n = 40
) {
  layer(c, a, () => {
    c.translate(x, y)
    c.rotate(tilt)
    c.scale(1, squash)
    arc(c, 0, 0, r, r, col + '88', 1.1)
    for (let i = 0; i < 8; i++) {
      const u = (i * T) / 8 + offset
      arc(c, 0, 0, r * 0.938, r * 0.938, col, 1.15, u + 0.05, u + 0.73)
      arc(c, 0, 0, r * 1.028, r * 1.028, i % 2 ? col + '77' : ivory, 1.75, u, u + 0.42)
      const X = cos(u) * r,
        Y = sin(u) * r
      diamond(c, X, Y, r * 0.069, u + pi * 0.5, ivory)
      if (i % 2 === 0) star(c, X, Y, r * 0.091, col)
    }
    c.rotate(offset)
    for (let i = 0; i < n; i++) {
      c.rotate(T / n)
      if (i % (n / 8) === 0) continue
      const q = r * 0.026
      path(
        c,
        [
          [-q, r * 0.983],
          [-q, r * 0.954],
          [q, r * 0.954],
          [q, r * 0.985],
          [0, r * 0.985],
          [0, r * 0.971]
        ],
        col,
        0.94
      )
    }
  })
}
export function bolt(
  c: Pen,
  x: number,
  y: number,
  X: number,
  Y: number,
  k: number,
  time: number,
  seed: number,
  col = gold
) {
  const a = [[x, y]]
  const parts = Math.max(20, Math.ceil(Math.hypot(X - x, Y - y) / 11))
  for (let i = 1; i < parts; i++) {
    const u = i / parts,
      delta =
        k *
        ((rnd(i * 26 + seed + Math.floor(time * 11)) - 0.5) * 0.37 +
          0.37 * sin(14 * u + seed + time * 8) +
          0.21 * sin(51 * u + seed)) *
        sin(pi * u)
    a.push([x + (X - x) * u + delta, y + (Y - y) * u + delta * 0.72])
  }
  a.push([X, Y])
  path(c, a, col + '39', 5)
  path(c, a, col, 1.08)
}
export function motes(
  c: Pen,
  x: number,
  y: number,
  r: number,
  t: number,
  n = 90,
  sy = 1,
  reverse = false,
  side = 0
) {
  for (let i = 1; i <= n; i++) {
    const q = arcRand(i, 0),
      m = arcRand(i, 1),
      v = arcRand(i, 2),
      b = arcRand(i, 3)
    let age = cut((t - v * 0.24) * (1 + m * 0.5))
    if (!age || age === 1) continue
    if (reverse) age = 1 - age
    const d = (0.1 + 0.9 * out(age)) * (0.21 + b) * r,
      angle = T * q + side * age * (1.4 + m * 4)
    const X = x + cos(angle) * d,
      Y = y + sin(angle) * d * sy + (side ? 0 : age * age * r * 0.19)
    const l = (2 + 9 * v * v) * (1 - age) ** 2
    const col = m > 0.45 ? gold : teal
    layer(c, sin(pi * age) ** 0.65, () => {
      if (i % 11 === 0) star(c, X, Y, v * 11 + 3, col, angle)
      else
        path(
          c,
          [
            [X, Y],
            [X + cos(angle) * l, Y + sin(angle) * sy * l]
          ],
          col,
          0.5 + 1.7 * v
        )
    })
  }
}
export function crystal(
  c: Pen,
  x: number,
  y: number,
  s: number,
  a: number,
  z: number,
  lit: boolean
) {
  if (s < 0.001) return
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(s * (0.18 + 0.82 * abs(cos(z))), s)
  const A = [0, -1],
    B = [0.49, 0.1],
    C = [-0.09, 0.89],
    D = [-0.34, 0.36],
    E = [-0.17, -0.03]
  c.globalCompositeOperation = 'source-over'
  path(c, [A, B, C, D, A], '#072a31', 1, true)
  path(c, [A, B, E], '#1e867d', 1, true)
  path(c, [D, E, C], '#17c6b4', 1, true)
  path(c, [A, E, C, B, A], lit ? ivory : teal, 0.7 / s)
  path(c, [A, D, C], lit ? gold : '#41c8bb', 1.35 / s)
  path(c, [A, E, B], '#d3fffa', 0.65 / s)
  c.restore()
}
export function burst(
  c: Pen,
  x: number,
  y: number,
  r: number,
  t: number,
  n = 30,
  back = false,
  sy = 1
) {
  const h = back ? 1 - t : t
  for (let i = 1; i <= n; i++) {
    const u = cut(h * 1.18 - 0.17 * rnd(i * 67))
    if (u <= 0 || u >= 1) continue
    const a = T * rnd(i * 4) + 0.37 * u,
      d = (0.09 + 0.96 * (1 - (1 - u) ** 2)) * r * (0.33 + rnd(i * 8 + 13) * 0.74)
    const z = rnd(i * 8 + 6),
      s = (0.011 + 0.047 * z * z) * r
    layer(c, sin(pi * u) ** 0.42, () =>
      crystal(
        c,
        x + cos(a) * d,
        y + sy * sin(a) * d + u * u * r * 0.18,
        s,
        a + pi * 0.5 + u * (rnd(i * 62) - 0.5) * 7,
        u * 8 + i,
        i % 3 === 0
      )
    )
  }
}
export function wave(c: Pen, x: number, y: number, r: number, u: number, sy = 0.25, col = gold) {
  if (u <= 0 || u >= 1) return
  const R = r * (1 - (1 - u) ** 2)
  layer(c, 1 - u, () => {
    arc(c, x, y, R, R * sy, col, 1.8)
    arc(c, x, y, R * 0.95, R * 0.95 * sy, col + '9c', 0.8)
    arc(c, x, y, R, R * sy, col + '25', 10)
    for (let i = 0; i < 5; i++) {
      const a = (i * T) / 5 + u
      arc(c, x, y, R * 1.05, R * 1.05 * sy, ivory, 1.3, a, a + 0.43)
    }
  })
}
export function ribbon(c: Pen, pts: number[][], ink = false, percent = 1) {
  if (pts.length < 2) return
  const count = pts.length
  for (let i = 1; i < count; i++) {
    const [x, y] = pts[i - 1],
      [X, Y] = pts[i],
      a = Math.atan2(Y - y, X - x)
    const t = i / count,
      q = t * percent
    const b = ink ? 0 : sin(i * 0.28) * 6
    layer(c, q, () => {
      path(
        c,
        [
          [x, y],
          [X, Y]
        ],
        (ink ? gold : teal) + '22',
        12
      )
      path(
        c,
        [
          [x, y],
          [X, Y]
        ],
        ink ? gold : teal,
        ink ? 3.6 : 2
      )
      path(
        c,
        [
          [x, y + (ink ? 4 : sin((i - 1) * 0.28) * 6)],
          [X, Y + (ink ? 4 : b)]
        ],
        ink ? ivory : gold,
        1.3
      )
      if (ink && i % 6 === 0) diamond(c, X, Y, 11, a, gold)
      if (i % 3 === 0)
        dot(
          c,
          X + (rnd(i) - 0.5) * 18,
          Y + (rnd(i * 6) - 0.5) * 29,
          1.55,
          rnd(i) > 0.55 ? gold : teal
        )
    })
  }
  const [x, y] = pts[count - 1]
  glow(c, x, y, 21, teal, 0.6)
  star(c, x, y, 20, ivory)
}
