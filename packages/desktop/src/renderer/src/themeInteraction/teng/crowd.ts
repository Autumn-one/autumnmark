import type { Pen } from '../arcs/ink'
import { portrait, ready, sprite } from './sprites'
import {
  mix,
  random,
  linear,
  transform,
  alpha,
  ellipse,
  halo,
  path,
  polyline,
  stroke,
  light,
  silk
} from './brush'

const { sin, cos, abs, max, hypot, atan2 } = Math

export function bone(c: Pen, x: number, y: number, X: number, Y: number, r: number) {
  const len = hypot(X - x, Y - y)
  transform(c, x, y, 1, atan2(Y - y, X - x), () => {
    const d = new Path2D()
    d.moveTo(0, -r)
    d.bezierCurveTo(len * 0.27, -r * 1.4, len * 0.2, -r * 0.23, len * 0.73, -r * 0.68)
    d.quadraticCurveTo(len + r * 0.48, -r * 1.7, len, r * 0.35)
    d.bezierCurveTo(len - 0.3 * r, r * 1.6, len * 0.82, r * 0.69, len * 0.72, r * 0.58)
    d.quadraticCurveTo(len * 0.36, r * 0.31, 0, r)
    d.quadraticCurveTo(-r, r * 0.3, 0, -r)
    path(
      c,
      d,
      linear(c, 0, -r, 0, r, '#e98761', '#d9c2a2', '#866553', '#432a28', '#201317'),
      '#231416',
      0.98
    )
    stroke(
      c,
      polyline([
        [r * 0.4, -r * 0.5],
        [len * 0.6, -r * 0.23],
        [len - r * 0.14, -r * 0.8]
      ]),
      '#ffddae94',
      0.72
    )
    ellipse(c, 0, 0, r * 0.59, r * 0.82, '#3a1f22bb', 0.34)
  })
}
export function hand(
  c: Pen,
  x: number,
  y: number,
  s: number,
  mirrorX: number,
  rotation: number,
  curl: number,
  arm = 1
) {
  transform(
    c,
    x,
    y,
    s * mirrorX,
    rotation,
    () => {
      bone(c, -8, 93 * arm, -4, 5, 6.2)
      bone(c, 15, 99 * arm, 5, 6, 5.7)
      for (let i = 0; i < 5; i++) bone(c, -13 + i * 6, 7, -11 + i * 6, -5, 4.1)
      for (let i = 3; i >= -1; i--) {
        let X = i * 5 - 7,
          Y = 0
        const thumb = i < 0
        const a = thumb ? -1.17 : 0.24 * (i - 1.4)
        const len = thumb
          ? [35, 24, 17]
          : [42 - abs(i - 1) * 4, 31 - abs(i - 1) * 4, 20 - abs(i - 1) * 2, 14 - abs(i - 1)]
        for (let j = 0; j < len.length; j++) {
          const b = thumb
            ? a + j * (0.42 + curl * 0.35)
            : a + 0.065 * j * (i - 1.5) + (0.17 + curl * 0.96) * j * j * 0.29 - 0.09 * j
          const nx = X + sin(b) * len[j],
            ny = Y - cos(b) * len[j]
          bone(c, X, Y, nx, ny, thumb ? 6 - j : 5.45 - j * 0.78)
          if (j === len.length - 1) {
            path(
              c,
              polyline(
                [
                  [nx - 2, ny],
                  [nx + sin(b + 0.12) * 7, ny - cos(b + 0.12) * 7],
                  [nx + 2, ny + 1]
                ],
                true
              ),
              '#f0c095'
            )
          }
          X = nx
          Y = ny
        }
      }
    },
    s
  )
}
function drawBoneMask(c: Pen, jaw: number, fire: number) {
  const bone = linear(c, -34, -88, 41, 66, '#e0c3a2', '#a2826e', '#68433b', '#291820')
  const dark = '#160e16'
  transform(
    c,
    0,
    18,
    1,
    0,
    () => {
      path(c, 'M-49 0L-34 65Q0 94 34 65L49 0L30 41H-30Z', bone, dark, 3)
      for (let i = -4; i <= 4; i++) ellipse(c, i * 6, 46 - i * i * 0.3, 2.6, 6, '#c5a080')
    },
    jaw
  )
  path(c, 'M-62 1C-94 -138 94 -138 62 1L55 19L33 24L28 49H-28L-33 24L-55 19Z', bone, dark, 3)
  stroke(c, 'M-21 -97L-9 -73L-18 -60L-8 -41M-12 -71L12 -77L25 -65', '#472622', 2.5)
  path(c, 'M0 5L-12 30L0 26L12 30Z', dark)
  for (let i = -4; i <= 4; i++) ellipse(c, i * 6, 47 - i * i * 0.3, 2.6, 7, '#e3c5a2')
  for (const side of [-1, 1]) {
    const x = side * 28
    ellipse(c, x, -7, 21, 16, dark, -side * 0.32)
    alpha(c, fire, () => {
      halo(c, x, -6, 24, 18, '#fe2810')
      ellipse(c, x, -6, 6, 3, '#ffe5ba', -side * 0.25)
    })
  }
}

export function skull(
  c: Pen,
  x: number,
  y: number,
  k: number,
  angle: number,
  key: number,
  mouth: number,
  fire: number,
  shade = 1
) {
  if (k < 0.006) return
  const id = Math.abs(Math.round(key)) % 18,
    { cap, chin, dx, sx } = portrait(id)
  const wide = 0.92 + random(id * 17) * 0.18
  transform(
    c,
    x,
    y,
    k * wide,
    angle,
    () => {
      const h = 1 + 0.4 * mouth
      c.translate(0, -9 * mouth)
      if (!ready()) {
        drawBoneMask(c, h, fire)
        return
      }
      path(
        c,
        polyline(
          [
            [dx - 46, 4],
            [dx + 49, 6],
            [dx + 30, 71 * h],
            [dx - 23, 81 * h]
          ],
          true
        ),
        '#110b10'
      )
      if (id !== 12 && id !== 4)
        transform(
          c,
          0,
          18,
          1,
          0,
          () => {
            sprite(c, chin, -108, -132, 216, 257.333)
          },
          h
        )
      sprite(c, cap, -108, -114, 216, 257.333)
      if (shade < 0.99) alpha(c, 1 - shade, () => halo(c, -11, 2, 127, 151, '#130c13ed'))
      if (fire > 0.04)
        alpha(c, fire, () => {
          c.globalCompositeOperation = 'lighter'
          const radius = 31 + 13 * fire
          for (const s of [-1, 1]) {
            const xx = dx + s * 27 * sx
            sprite(c, 'eye', xx - radius, -radius - 2, radius * 2, radius * 2)
          }
        })
    },
    k
  )
}
// The first four skulls anchor the raised hands and the two chains.
export const formation: [x: number, y: number, scale: number, angle: number, seed: number][] = [
  [-3, -111, 0.36, -0.23, 1],
  [45, -73, 0.37, 0.36, 7],
  [-61, -58, 0.39, -0.37, 3],
  [1, -21, 0.51, 0.08, 8],
  [-95, -10, 0.26, -0.55, 6],
  [92, -18, 0.29, 0.51, 11],
  [-135, 52, 0.3, -0.67, 16],
  [139, 81, 0.28, 0.47, 10],
  [-76, 43, 0.46, -0.22, 5],
  [72, 39, 0.45, 0.39, 2],
  [7, 73, 0.36, -0.24, 9],
  [-171, 120, 0.25, -0.63, 4],
  [-116, 111, 0.33, 0.39, 15],
  [-51, 112, 0.39, -0.47, 13],
  [51, 117, 0.37, 0.15, 17],
  [107, 109, 0.33, -0.22, 0],
  [164, 133, 0.26, 0.64, 12],
  [-32, -81, 0.25, 0.18, 0],
  [77, -48, 0.21, -0.48, 12]
]
export function mound(c: Pen, x: number, y: number, k: number, opacity: number) {
  alpha(c, opacity, () => sprite(c, 'mound', x - 297.5 * k, y - 167.5 * k, 595 * k, 365 * k))
}
export function chain(
  c: Pen,
  x: number,
  y: number,
  X: number,
  Y: number,
  bend: number,
  weight: number,
  heat: number
) {
  const n = max(3, Math.round(hypot(X - x, Y - y) / (11 * weight)))
  const ps = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    ps.push([mix(x, X, u), mix(y, Y, u) + 4 * u * (1 - u) * bend])
  }
  stroke(c, polyline(ps), '#180e11', 4 * weight)
  for (let i = 0; i < n; i++) {
    const [xx, yy] = ps[i],
      [xx2, yy2] = ps[i + 1]
    transform(c, (xx + xx2) * 0.5, (yy + yy2) * 0.5, weight, atan2(yy2 - yy, xx2 - xx), () => {
      sprite(c, i % 2 ? 'rim' : 'link', -9, -5.4, 18, 10.8)
    })
  }
  if (heat > 0) light(c, polyline(ps), 0.77, heat)
}
export function banner(
  c: Pen,
  x: number,
  y: number,
  s: number,
  angle: number,
  t: number,
  side: number
) {
  transform(
    c,
    x,
    y,
    s * side,
    angle,
    () => {
      path(c, 'M-2 12L-1 -146L2 -146L3 9Z', '#251416', '#ae6142', 0.7)
      path(
        c,
        'M-6 -140L0 -161L6 -140L0 -132Z',
        linear(c, -6, 0, 6, 0, '#38181b', '#efa66f', '#611d20')
      )
      const base = (v: number, u: number) =>
        -134 + u * 31 + sin(9 * u - 5 * t) * 7 * u + sin(17 * u + 6 * t) * 4 * u + v * (49 - 11 * u)
      for (let i = 0; i < 7; i++) {
        const w = [126, 106, 84, 112, 98, 69, 91][i]
        const a = [],
          b = []
        for (let j = 0; j <= 27; j++) {
          const u = j / 27
          a.push([w * u, base(i / 7, u)])
          b.push([w * u, base((i + 1.2) / 7, u) - 4 * u ** 8])
        }
        path(
          c,
          polyline(a.concat(b.reverse()), true),
          linear(c, 0, 0, w, 0, '#310f14', '#6c181b', '#411318', '#48121561')
        )
        if (i === 0 || i === 6) stroke(c, polyline(a), '#ea603da1', 0.79)
      }
      stroke(c, 'M6 -128L6 -91M10 -127L10 -94', '#d67242a7', 1)
      path(c, 'M22 -115L29 -126L36 -112L30 -99Z', '#260e14', '#ad5137', 1)
      stroke(c, 'M24 -114L29 -119L34 -111M28 -117L30 -105', '#cc7446', 1.35)
    },
    s
  )
}
export function wisps(
  c: Pen,
  x: number,
  y: number,
  k: number,
  t: number,
  sign: number,
  count = 15
) {
  transform(c, x, y, k, 0, () => {
    for (let i = 0; i < count; i++) {
      const m = i % 2 ? 1 : -1,
        q = 40 + random(i + 14) * 131
      const X = m * (q * 0.67 + 49 * random(i + 72))
      silk(
        c,
        X,
        102,
        -26 + X * 1.3 + 52 * sin(i + t * 2.3),
        sign * (84 + random(i * 7 + 18) * 126),
        13 + 16 * random(i),
        t,
        i + 15,
        11 + 20 * random(i + 42),
        i % 3 !== 0
      )
    }
  })
}
export function clutch(
  c: Pen,
  x: number,
  y: number,
  s: number,
  m: number,
  turn: number,
  grip: number,
  arm = 1
) {
  transform(
    c,
    x,
    y,
    s * m,
    turn,
    () => {
      bone(c, -7, -6, -17, arm * 69, 6.4)
      bone(c, 6, -4, -3, arm * 70, 6.1)
      for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 12,
          b = -39 + 3 * abs(i - 1.4) + 3 * sin(i)
        bone(c, (i - 1.5) * 4, 1, a, b, 5.7)
        bone(c, a, b, a + 2, b + 17 + 2 * grip, 4.9)
        bone(c, a + 2, b + 17 + 2 * grip, a - 1, b + 31, 4.2)
        bone(c, a - 1, b + 31, a - 5 * grip, b + 42 - 5 * grip, 3.6)
      }
      bone(c, -8, -4, -30, -23, 6)
      bone(c, -30, -23, -35, -8, 5)
    },
    s
  )
}
