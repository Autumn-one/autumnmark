import type { Pen } from '../arcs/ink'
import type { Vec } from './brush'
import {
  tau,
  clamp,
  out,
  step,
  pulse,
  mix,
  fract,
  rand,
  xy,
  ink,
  cream,
  sparks,
  group,
  opacity,
  poly,
  path,
  disk,
  radial,
  gradient,
  glow,
  ribbon,
  curve,
  arc,
  embers,
  shock,
  stampGlyph,
  spinSeal,
  flare
} from './brush'
import { flame, blues, reds, coral, lava, blast } from './spells'

const { sin, cos, abs, PI, sqrt, atan2, min, max, floor } = Math
export const hues = [
  ['#311a31', '#98451b', '#e99532', '#ffe08a', '#fff7ce'],
  ['#071334', '#1229e1', '#008aff', '#37e4ff', '#f1ffff'],
  ['#082541', '#0a5990', '#0fb4c9', '#61ffeb', '#f0fffc'],
  ['#200a14', '#bc1600', '#ff5305', '#ffb814', '#fff7a7'],
  ['#273450', '#5686bc', '#9fd8ff', '#fff0bc', '#fffff9'],
  ['#291041', '#7235c1', '#ce7eff', '#85ffcb', '#fff4ff'],
  ['#102c32', '#109482', '#92df42', '#ffc932', '#feffcb'],
  ['#080713', '#61112a', '#ce3844', '#ff9c67', '#ffeacd'],
  ['#29071b', '#df3005', '#ff7800', '#ffc528', '#fffcd3']
]
const cubic = (a: number, b: number, d: number, e: number, u: number) => {
  const v = 1 - u
  return a * v * v * v + 3 * b * v * v * u + 3 * d * v * u * u + e * u * u * u
}
export const ease = (t: number) => 0.5 - 0.5 * cos(PI * clamp(t))
function inkEdge(
  c: Pen,
  pts: Vec[],
  w: number,
  colors: string[],
  f = 0.34,
  prof = (u: number) => sin(PI * u) ** 0.72
) {
  const [start, end] = [pts[0], pts[pts.length - 1]]
  ribbon(c, pts, w * 1.18, colors[0], f, prof)
  ribbon(c, pts, w, gradient(c, ...start, ...end, [colors[1], colors[2], colors[3]]), f, prof)
  ribbon(
    c,
    pts.map(([x, y], i) => [x, y - w * 0.12 * sin((i / (pts.length - 1)) * PI)]),
    w * 0.53,
    gradient(c, ...start, ...end, [colors[2], colors[3], colors[4]]),
    f * 0.83,
    prof
  )
  ribbon(c, pts, w * 0.132, colors[4], f * 0.88, prof)
}
export function glint(c: Pen, x: number, y: number, r: number, col: string, a = 0) {
  if (r < 0.1) return
  group(c, x, y, a, r, r, () => {
    glow(c, 0, 0, 2, col, 0.71)
    path(c, 'M-2 0Q-.09 -.04 0 -1Q.06 -.04 2 0Q.06 .07 0 1Q-.06 .05 -2 0', '#ffffdf')
  })
}
function gust(c: Pen, t: number, x: number, len: number, width: number, b: number, n = 46) {
  const h = hues[b]
  for (let i = 0; i < n; i++) {
    const f = fract(rand(i + 20) + t * (1.1 + rand(i + 16) * 1.5)),
      a = rand(i + 99)
    const u = x - f * len,
      v = (i % 2 ? 1 : -1) * width * (0.31 + a ** 2) * (0.46 + 0.87 * f)
    const r = sin(PI * f),
      o = rand(i + 91) ** 3
    opacity(c, r * 0.75, () => {
      const l = 14 + 125 * o
      poly(
        c,
        [
          [u - l, v * 1.11],
          [u - l * 0.12, v - r * (0.5 + o * 1.7)],
          [u, v]
        ],
        gradient(c, u - l, v, u, v, [h[1] + '00', h[2], h[4]])
      )
      if (i % 5 === 0) glint(c, u, v, r * 6, h[2])
    })
  }
}
function sweep(c: Pen, t: number, b: number, x: number, reach = 530) {
  const h = hues[b]
  group(c, x - reach * 0.48, 0, 0, 1, 0.36, () => glow(c, 0, 0, reach * 0.68, h[1], 0.46))
  gust(c, t, x, reach, 147, b)
  for (let i = 0; i < 5; i++) {
    const side = i % 2 ? 1 : -1
    const pts = curve(44, (u, k) => [
      x - reach * u,
      side * ((50 + 11 * i) * (1 - u) + sin(u * 8 + i + t * 9) * u * 49 + 5 * rand(k))
    ])
    const col = gradient(c, x, 0, x - reach, 0, [h[3], h[2] + '9c', h[2] + '00'])
    ribbon(c, pts, 12 - i * 1.2, col, 0.7)
  }
}
export function fragments(c: Pen, t: number, b: number, n = 70, r = 218, sy = 1) {
  const h = hues[b]
  for (let j = 0; j < n; j++) {
    const a = j * 2.4,
      f = step(0.26 * rand(j), 0.76 + 0.28 * rand(j + 50), t)
    if (!f || f >= 1) continue
    const d = r * (0.24 + 0.84 * rand(j * 9)) * out(f)
    const x = cos(a) * d,
      y = sy * (sin(a) * d + 79 * f * f)
    const k = (0.8 + rand(4 * j + 5) ** 3 * 9) * pulse(f, 0.16, 0.34)
    group(c, x, y, a + f * 6, k, k, () => {
      poly(
        c,
        [
          [-0.6, -1],
          [1, -0.4],
          [0.3, 1.45],
          [-1, 0.04]
        ],
        h[0]
      )
      poly(
        c,
        [
          [-0.6, -1],
          [1, -0.4],
          [-0.4, -0.3],
          [-1, 0.04]
        ],
        h[3]
      )
      poly(
        c,
        [
          [0.4, -0.32],
          [1, -0.4],
          [0.3, 1.45]
        ],
        h[2]
      )
    })
  }
}
function pressure(c: Pen, t: number, x: number, r: number, col: string, bend = 0.35) {
  if (t <= 0 || t >= 1) return
  const d = r * out(t * 1.2)
  opacity(c, (1 - t) ** 1.22, () =>
    group(c, x, 0, 0, bend, 1, () => {
      for (let i = 0; i < 4; i++) {
        arc(c, d * (1 - i * 0.06), -1.76, 0.96 * PI, 16 / (i + 1), i % 2 ? cream : col, 1, 0.54)
      }
      disk(c, 0, 0, d, col, 3)
    })
  )
}
function rushPoint(t: number) {
  return mix(-246, 216, 1 - (1 - clamp(t / 0.68)) ** 1.42)
}
function bloom(c: Pen, t: number, b: number, x: number, r = 144) {
  if (t < 0.53) return
  const v = step(0.53, 1, t)
  group(c, x, 0, 0, 1, 1, () => {
    glow(c, 0, 0, r * 1.15, hues[b][2], 0.92 * (1 - v))
    embers(c, v, 104, r * 1.6, hues[b].slice(2), 0.95, 32, 24)
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4
      const p = r * (0.45 + 0.82 * rand(i)) * out(v * 2)
      const color = gradient(c, 0, 0, ...xy(a, p), [cream, hues[b][2] + '00'])
      opacity(c, 1 - v, () =>
        poly(c, [xy(a - 0.075, p * 0.16), xy(a, p), xy(a + 0.075, p * 0.16)], color)
      )
    }
    pressure(c, v, 0, r * 1.46, hues[b][3], 0.66)
  })
}
function shukaku(c: Pen, t: number, j: number) {
  const h = hues[0]
  if (j === 0) {
    const x = rushPoint(t)
    sweep(c, t, 0, x)
    for (let i = 4; i >= 0; i--) {
      const a = 2.4 * i + t * 7
      const cx = x - i * 81,
        cy = i ? sin(a) * (51 + 12 * i) : 0,
        r = i ? 32 - i * 2 : 64
      const pts = curve(46, (u) => [cx - u * (200 + 194 * rand(i)), cy + u * 53 * sin(a - 2 * u)])
      inkEdge(c, pts, 1.12 * r, h, 1.29)
      group(c, cx, cy, a, r / 50, r / 50, () => {
        const body = curve(46, (u, k) => xy(u * tau, 49 + rand(k) * 7))
        poly(c, body, '#2e1625')
        disk(
          c,
          0,
          0,
          50,
          radial(c, -14, -17, 65, [
            [0, '#ffecb2'],
            [0.7, '#df9b42'],
            [1, '#703313']
          ])
        )
        for (let n = 0; n < 65; n++)
          disk(c, ...xy(n * 2.4, sqrt(rand(n)) * 50), rand(n + 16) * 2.4, '#99441590')
        path(c, 'M-50 0L-19 -9L-9 -16L0 -48L11 -15L46 -4L17 10L6 25L-3 48L-16 14Z', '#25172c')
        path(c, 'M-20 -1L-4 -7L0 -23L6 -5L21 -2L5 6L0 21L-6 7Z', '#ffcf57')
        arc(c, 56, 1, 3.2, 4, '#ffedb8')
      })
    }
    pressure(c, t * 1.35, x - 75, 174, h[3])
    bloom(c, t, 0, 196)
    return
  }
  if (j === 1) {
    const f = out(t * 2.6)
    glow(c, -89, 0, 243, h[2], 0.56)
    for (let i = 3; i >= 0; i--) {
      const pts = curve(81, (u, k) => {
        const q = (u - 0.5) * 2 * f
        return [-168 + f * (301 - 57 * i - 210 * q * q) + rand(k) * 4, 212 * q]
      })
      ribbon(c, pts, 87, '#271520', 0.6)
      ribbon(c, pts, 76, gradient(c, -170, 0, 147, 0, ['#7c3e24', '#d18d44', '#ffe9a2']), 0.42)
      ribbon(c, pts, 32, '#432839', 0.42)
      for (let z = 5; z < 76; z += 10) {
        const [x, y] = pts[z]
        group(c, x, y, (z - 40) * 0.029, 0.8, 0.8, () => {
          path(c, 'M-18 0 L-4 -7 0 -29 5 -6 17 0 5 7 0 26 -5 5Z', '#ffce72')
        })
      }
    }
    for (let i = 0; i < 7; i++) {
      const pts = curve(45, (u) => [
        -306 + u * 485,
        sin(i * 2.7 + u * 4 + t * 6) * 69 + 34 * (i - 3)
      ])
      ribbon(c, pts, 17, gradient(c, -300, 0, 180, 0, ['#a5430000', '#d58a38', '#ffc25f00']), 1.3)
    }
    pressure(c, t, 61, 255, '#ffd590', 0.49)
  } else {
    const f = out(t * 2.8) * (1 - ease((t - 0.71) / 0.29))
    for (let i = 0; i < 13; i++) {
      const v = i / 13,
        w = 222 * (1 - v)
      const y = 133 - 298 * v - 130 * (1 - out((t - 0.012 * i) * 4))
      const offset = (1 - f) * sin(i * 4.5) * 116
      group(c, offset, y, 0, f, 1, () => {
        poly(
          c,
          [
            [-w, 0],
            [0, 63 * (1 - v)],
            [0, 40 * (1 - v) - 26],
            [-w + 14, -26]
          ],
          '#251725'
        )
        poly(
          c,
          [
            [-w, 0],
            [2, 56 * (1 - v)],
            [0, 52 * (1 - v) - 24],
            [-w + 14, -26]
          ],
          gradient(c, -w, 0, 0, 0, ['#fff0b5', '#e8a755', '#96582f'])
        )
        poly(
          c,
          [
            [0, 56 * (1 - v)],
            [w, 0],
            [w - 14, -26],
            [0, 52 * (1 - v) - 24]
          ],
          gradient(c, 0, 0, w, 0, ['#422437', '#9a5026', '#e99b39'])
        )
        poly(
          c,
          [
            [-w, 0],
            [0, 55 * (1 - v)],
            [w, 0]
          ],
          '#ffdb6c',
          2.3
        )
        for (const a of [-1, 1]) {
          const k = w * (0.49 + 0.12 * sin(i * 1.42)),
            m = k - (15 - i) * sin(i + 1)
          poly(
            c,
            [
              [k * a, 55 * (1 - v) - k * 0.25],
              [m * a, 55 * (1 - v) - m * 0.25 - 12],
              [(m - 9) * a, 55 * (1 - v) - m * 0.25 - 23]
            ],
            ink,
            8
          )
        }
      })
    }
    if (f > 0.8)
      group(c, 0, 12, 0.09, f, f, () => {
        disk(c, 0, 0, 56, '#241321')
        disk(c, 0, 0, 49, '#ffc653', 3)
        stampGlyph(c, '封', 71, '#ffdc83')
      })
    group(c, 0, 124, 0, 1, 0.26, () => shock(c, t, 337, h[3]))
  }
  for (let i = 0; i < 462; i++) {
    const a = i * 2.4 + t * 3.8,
      r = 143 + rand(i + 2) * 140
    disk(c, cos(a) * r, sin(a) * r * 0.81, rand(i) * 3.2 + 0.65, h[1 + (i % 4)], 0, 1.45, a + 1.56)
  }
}
export function fireTongue(
  c: Pen,
  pts: Vec[],
  w: number,
  h: string[],
  time: number,
  k: number,
  mark = false
) {
  const prof = (u: number) => sin(PI * (0.12 + u * 0.88)) ** 0.8 * (0.81 + 0.5 * u)
  const base: Vec[] = pts.map(([x, y], z) => [x, y + sin(z * 0.29 + time * 8 + k) * 1.6])
  inkEdge(c, base, w, h, 0.28, prof)
  for (let n = 0; n < 6; n++) {
    const f = (n + 0.34) / 7
    const i = floor(f * (pts.length - 3)),
      [x, y] = pts[i],
      vec = pts[i + 2]
    const a = atan2(vec[1] - y, vec[0] - x),
      s = n % 2 ? 1 : -1
    const len = w * (0.51 + 0.73 * rand(n + k)) * (0.84 + 0.24 * cos(k + n * 1.7 + time * 19))
    group(c, x, y, a, len, len * s, () => {
      path(
        c,
        'M0 .16Q.44 .34 .61 .66Q.68 .84 1.19 1.06C.75 .91 .61 1 .39 .65L.44 .8Q.17 .38 0 .43Z',
        h[1]
      )
      path(c, 'M0 .19Q.44 .34 .61 .66L.94 .96Q.58 .88 .37 .57L.41 .7Q.18 .42 0 .38Z', h[2])
      path(c, 'M.11 .27Q.41 .41 .47 .56L.36 .47L.39 .56Z', h[3])
    })
  }
  if (mark) {
    const band = base.slice(floor(base.length * 0.18), floor(base.length * 0.81))
    ribbon(c, band, w * 0.21, h[0], 0.35)
    const [x, y] = band[floor(band.length * 0.54)]
    disk(c, x, y, w * 0.16, h[0])
    disk(c, x, y, w * 0.077, h[3])
  }
}
function blueFlare(c: Pen, t: number, j: number) {
  const h = hues[1]
  if (j === 0) {
    const x = rushPoint(t)
    sweep(c, t, 1, x)
    for (let n = -1; n <= 1; n++) {
      const p = out((t - 0.043 * (n + 1)) * 2.45)
      if (!p) continue
      const pts = curve(72, (u) => [
        mix(-295 + n * 52, 252 - n * 34, u * p),
        n * (77 - 33 * u) + 36 - 112 * sin(u * p * 3.22 - 0.48)
      ])
      inkEdge(c, pts, 52, h, 0.63)
      ribbon(c, pts, 18, ink, 0.37)
      ribbon(c, pts, 5, '#d9ffff')
      for (let m = 6; m < 68; m += 6) {
        const [a, b] = pts[m]
        group(c, a, b, -0.66, 1, 1, () =>
          flame(c, 0, 0, 27, rand(n + m * 4) * 65 + 27, t * 1.8, m + h.length, blues)
        )
      }
      glint(c, ...pts[pts.length - 1], 23, h[3], -0.5)
    }
    bloom(c, t, 1, 181)
  } else {
    const f = j === 1 ? out(t * 2.75) : 1 - ease((t - 0.16) * 1.23)
    glow(c, -38, 0, 275, '#134eff', 0.74)
    for (const d of [-1, 1]) {
      const pts = curve(85, (u) => {
        if (j === 2) {
          const a = u * 5 + 1.3 + t * 3.9
          return [155 * (1 - u) * f - 67 + cos(a) * 184 * u * f, d * 161 * sin(a) * u * f]
        }
        return [
          -228 + f * (467 * u - 43 * sin(u * 6.1) + d * 25),
          d * f * (sin(u * 4.9 + t * 2.3) * 91 + 23 * sin(u * 10 + t * 6) + 68 * u + 24)
        ]
      })
      fireTongue(c, pts, 67 * f + 12, h, t, d, true)
      if (j === 1) {
        for (let n = 0; n < 9; n++) {
          const [x, y] = pts[7 + n * 9]
          group(c, x, y, 0.99 * d + 0.43 * sin(t * 7 + n), 1, 1, () =>
            flame(c, 0, 0, 31, 62 + 49 * rand(n + d), t * 2.3, n, h.slice(1))
          )
        }
      }
    }
    if (j === 2) {
      const r = out(t * 3) * (1 - ease((t - 0.72) * 3.6))
      group(c, -64, 36, 0, r, r, () => {
        for (let k = -3; k < 4; k++) flame(c, k * 14, 0, 51, 155 - abs(k) * 23, t * 1.7, k, blues)
        disk(c, 0, -12, 34, '#d4ffff')
        glow(c, 0, -32, 74, '#4feaff', 0.86)
      })
    }
  }
  embers(c, t, 148, 277, blues.slice(1), 0.78, -58)
}
export function surf(c: Pen, t: number, x: number, y: number, size: number, sign: number) {
  group(c, x, y, sign * t * 0.3, size * sign, size, () => {
    const base =
      'M-194 87C-80 82 -103 -153 31 -123C124 -102 99 -37 73 -18C70 -73 14 -75 13 -9Q15 75 143 91Q13 120 -194 87'
    path(c, base, gradient(c, 0, 95, 0, -107, ['#062052', '#056db0', '#11dbc9', '#cffdfa']))
    for (let i = 0; i < 8; i++) {
      const pts = curve(43, (u) => [
        cubic(-181 + i * 28, -35 - i * 6, -76 + i * 5, 33, u),
        cubic(87, 44, -149 + i * 16, -105 + i * 7, u)
      ])
      ribbon(c, pts, 3 + rand(i) * 6, i % 3 ? '#86fff0' : '#133d81', 0.95)
    }
    path(
      c,
      'M-79 -39Q-26 -163 59 -114Q108 -96 110 -41L86 -62L94 -29L77 -45L71 -13Q55 -95 18 -55L22 -79L-3 -62L6 -89L-25 -65L-21 -81Z',
      '#eeffff'
    )
    for (let i = 0; i < 48; i++) {
      const u = fract(rand(i) + t * 0.86)
      const a = i * 1.93
      disk(
        c,
        38 + sin(a) * (75 + u * 83),
        -103 + cos(a) * 26 + 171 * u * (u - 0.81),
        0.5 + rand(i + 5) ** 3 * 5,
        '#eaffff'
      )
    }
  })
}
function ocean(c: Pen, t: number, j: number) {
  const h = hues[2],
    x = rushPoint(t)
  if (j === 0) {
    sweep(c, t, 2, x)
    for (const side of [-1, 1]) {
      group(c, x - 60, side * 22, side * 1.16, side * 0.88, 0.88, () => surf(c, t, 0, 0, 1, 1))
    }
    group(c, x, 0, t * 9, 1, 1, () => {
      const armor = curve(36, (q, k) => xy(q * tau, k % 3 === 1 ? 122 : 79))
      poly(c, armor, '#181530')
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6
        const left = xy(a - 0.26, 68),
          right = xy(a + 0.26, 68),
          top = xy(a, 117),
          base = xy(a, 65)
        poly(c, [left, top, base], '#bfd7d6')
        poly(c, [base, top, right], '#40566d')
        poly(c, [left, top], '#e3ffff', 2.5)
      }
      disk(
        c,
        0,
        0,
        72,
        radial(c, -13, -22, 99, [
          [0, '#98adb6'],
          [1, '#1a243b']
        ])
      )
      for (let n = 0; n < 6; n++) {
        const a = (n * PI) / 3
        poly(c, [xy(a - 0.52, 37), xy(a + 0.52, 37), xy(a, 72)], '#0f2039', 4)
        poly(c, [xy(a, 66), xy(a - 0.37, 48), xy(a + 0.21, 44)], '#649395')
      }
      disk(c, 0, 0, 28, '#213849')
      disk(c, 0, 0, 24, '#229a9d', 4)
    })
    pressure(c, t * 1.25, x - 104, 184, h[3])
    bloom(c, t, 2, 160)
  }
  if (j === 1) {
    const f = out(t * 3.6)
    surf(c, t, -138, 18, f, 1)
    group(c, -52, 0, PI / 2, 0.8, 1.09, () => coral(c, t))
    glint(c, -132, 0, 37, h[3])
  }
  if (j === 2) {
    const f = 1 - ease((t - 0.53) * 2.25),
      r = 141 * f
    group(c, -41, 0, t * 2, 1.27, 0.88, () => {
      glow(c, 0, 0, 229, h[1], 0.91)
      for (let k = 0; k < 6; k++) {
        const a = (k * tau) / 6 + t * 3
        const pts = curve(85, (u) => xy(a + u * 4.9, r * (0.11 + u * 1.17)))
        inkEdge(c, pts, 56 * f, ['#06365a', '#023775', '#087abc', '#08c9c8', '#ddfffb'], 0.36)
        group(c, ...pts[pts.length - 1], a + 0.9, 0.41 * f, 0.41 * f, () => surf(c, t, 0, 0, 1, -1))
      }
      disk(
        c,
        0,
        0,
        r * 0.4,
        radial(c, 0, 0, r * 0.4, [
          [0, '#020a20'],
          [0.68, '#081134ee'],
          [1, '#0d558400']
        ])
      )
    })
    embers(c, 1 - t, 166, 292, h.slice(2), 0.75, 0)
  }
}
export function basalt(c: Pen, x: number, y: number, r: number, t: number, hot: number) {
  if (r < 1) return
  const h = hues[3]
  group(c, x, y, t, r / 100, r / 100, () => {
    glow(c, 0, 0, 167, h[2], 0.63 * hot)
    disk(
      c,
      0,
      0,
      94,
      radial(c, 0, 0, 95, [
        [0, '#ffffae'],
        [0.73, '#ff8400'],
        [1, '#ff1e00']
      ])
    )
    const pts = curve(14, (u, i) => xy(u * tau, 88 + rand(i) * 23))
    const inner = curve(7, (u, i) => xy(u * tau + 0.16, 43 + rand(i) * 16))
    const crust = (piece: Vec[], i: number) => {
      const cx = piece.reduce((acc, p) => acc + p[0], 0) / piece.length
      const cy = piece.reduce((acc, p) => acc + p[1], 0) / piece.length
      const pts: Vec[] = piece.map(([a, b]) => [mix(cx, a, 1 - hot * 0.16), mix(cy, b, 1 - hot * 0.16)])
      poly(
        c,
        pts,
        gradient(c, cx, cy - 58, cx, cy + 38, ['#943411', '#3f1821', '#130f1c', '#140d17'])
      )
      poly(c, pts.slice(0, 3), i % 2 ? '#ff7923' : '#ffc42b', 2.5)
      poly(c, [pts[0], [cx, cy], pts[1]], '#872016b8')
    }
    for (let i = 0; i < 7; i++) {
      crust([inner[i], pts[2 * i], pts[2 * i + 1], pts[2 * i + 2], inner[(i + 1) % 7]], i)
      crust([inner[i], inner[(i + 1) % 7], [2, -9]], i)
    }
    if (hot > 0.55) glow(c, 0, 0, 34, '#ffe566', 0.9)
  })
}
function magma(c: Pen, t: number, j: number) {
  const h = hues[3]
  if (j === 0) {
    const x = rushPoint(t)
    sweep(c, t, 3, x)
    group(c, x, 0, -PI / 2, 1, 1, () => {
      for (let i = -6; i < 7; i++)
        flame(
          c,
          i * 12,
          0,
          54 + rand(i) * 52,
          (369 - abs(i) * 41) * (0.8 + rand(i + 14) * 0.32),
          t * 1.6,
          i,
          reds
        )
    })
    for (let i = 0; i < 15; i++) {
      const f = fract(rand(i) + t * 1.2)
      const r = (9 + 18 * rand(i + 3)) * sin(f * PI)
      basalt(c, x - f * 480, (77 + rand(i + 33) * 76) * sin(i * 4 + t * 6), r, i + t * 7, 0.8)
    }
    basalt(c, x, 0, 84 + sin(t * 22) * 7, t * 3, 0.9)
    pressure(c, t * 1.2, x - 94, 159, h[3])
    bloom(c, t, 3, 177, 210)
  }
  if (j === 1) {
    group(c, -38, 0, PI / 2, 0.79, 1.19, () => lava(c, t))
    for (let k = 0; k < 8; k++) {
      const f = step(k * 0.026, 0.95, t)
      basalt(c, -63 + 288 * out(f), sin(k * 1.9) * 172 * f, 28 * sin(PI * f), k + t * 4, 1)
    }
  }
  if (j === 2) {
    for (let n = 0; n < 9; n++) {
      const pts = curve(52, (u, k) => [
        -244 + u * 500,
        185 * sin(n * 3.78) * (1 - u) + 12 * sin(u * 13 + t * 9) + rand(k) * 8
      ])
      ribbon(c, pts, 18 * (1 - t), '#ff3f00', 1)
      ribbon(c, pts, 5 * (1 - t), '#ffcd49', 0.96)
    }
    const p = 1 - ease((t - 0.63) / 0.37)
    basalt(c, -26, 0, (103 + 49 * t) * p, t * 0.52, 1 - t)
    fragments(c, 1 - t, 3, 145, 288)
  }
  embers(c, t, 115, 308, sparks, 0.83, 36)
}
export function vapor(c: Pen, x: number, y: number, r: number, a: number) {
  if (r < 0.001) return
  group(c, x, y, a, r, r, () => {
    path(
      c,
      'M-1 .2Q-1.2 -.3 -.56 -.6Q-.22 -1.33 .4 -.75Q1.21 -.67 .91 .13Q.81 .73 .26 .69Q-.39 1.18 -.79 .4Z',
      gradient(c, 0, -0.8, 0, 0.8, ['#fffff8', '#c1d4e9', '#7897bdce', '#29315014'])
    )
    path(
      c,
      'M-.79 -.2C.27 -1.62 .73 -.03 .18 .25Q-.24 .44 -.23 -.07Q-.14 .17 .07 .03C.24 -.16 .04 -.69 -.79 -.2',
      '#ffffffbd'
    )
  })
}
function boil(c: Pen, t: number, j: number) {
  const x = j === 0 ? rushPoint(t) : j === 1 ? -182 + 291 * out(t * 1.26) : 184 - 410 * ease(t)
  const h = hues[4]
  if (j === 0) sweep(c, t, 4, x)
  if (j === 1) {
    for (const dir of [-1, 1]) {
      group(c, -149, 0, dir * 0.59, 1, dir, () => {
        const jet = curve(39, (u) => [u * 352 * out(t * 2.71), -sin(u * PI) * 52])
        inkEdge(c, jet, 58, h, 0.38)
        for (let z = 1; z < 5; z++) pressure(c, fract(t + z * 0.21), z * 60, 129 - z * 16, h[2])
        for (let z = 0; z < 19; z++) {
          const f = fract(rand(z) + t * 0.95)
          vapor(
            c,
            f * 236,
            sin(f * 6) * 53 + 29 * cos(z * 5),
            (0.9 + sin(z + t * 12) * 0.3) * (16 + 29 * sin(f * PI)),
            z + t * 3
          )
        }
        glint(c, ...jet[jet.length - 1], 22, h[3])
      })
    }
    return
  }
  const m = j === 2 ? -1 : 1
  group(c, x, 0, 0, m, 1, () => {
    for (let i = -2; i <= 2; i++) {
      const pts = curve(32, (v) => [-422 * v, i * (20 + v * 62) + sin(v * 8 + t * 8 + i) * 18 * v])
      ribbon(c, pts, 54, gradient(c, -387, 0, 0, 0, ['#53709300', '#8bafd5', '#ffffed']), 0.82)
      for (let z = 1; z < 11; z++) {
        const f = fract(z / 11 + rand(i) * 0.4 + t * 0.96),
          r = (25 + rand(z + i) * 38) * sin(f * PI)
        opacity(c, 0.91 * (1 - f * f), () =>
          vapor(c, -f * 380, i * (10 + f * 57) + 14 * sin(z), r, z + t * 3)
        )
      }
    }
    if (j !== 2)
      for (const k of [-1, 1]) {
        group(c, 0, k * 43, 0, 1, k, () => {
          path(c, 'M-166 -20Q-53 -49 129 32Q-63 -7 -175 43Z', '#354465')
          path(
            c,
            'M-171 -25Q-28 -49 134 34Q-33 -8 -182 39Z',
            gradient(c, -136, 0, 122, 0, ['#cedceb00', '#e9f6ff', '#ffffe5', '#e79a14'])
          )
          path(c, 'M-136 -9Q-26 -20 133 32Q-25 -10 -144 21Z', '#fffce6')
          glint(c, 119, 27, 17 + 6 * sin(t * 12), h[3])
        })
      }
    for (let k = 0; k < 4; k++)
      pressure(c, fract(t * 1.37 + k * 0.25), 78 - k * 80, 235, k % 2 ? h[2] : cream, 0.27)
  })
  if (j === 0) bloom(c, t, 4, 224)
  embers(c, t, 74, 281, h.slice(2), 0.81, 0)
}
export function film(c: Pen, x: number, y: number, r: number, a: number, decay = 0) {
  if (r < 1) return
  group(c, x, y, a, r / 100, r / 100, () => {
    c.save()
    c.beginPath()
    c.arc(0, 0, 99, 0, tau)
    if (decay > 0) {
      for (let i = 0; i < 12; i++) {
        const [u, v] = xy(i * 2.4, 92 * rand(i))
        c.moveTo(u + 61 * decay, v)
        c.arc(u, v, 61 * decay, 0, tau, true)
      }
      c.clip('evenodd')
    }
    disk(
      c,
      0,
      0,
      98,
      radial(c, -15, -23, 128, [
        [0, '#32114da8'],
        [0.61, '#8443be9c'],
        [0.81, '#d68bf6cc'],
        [0.94, '#9dffe7'],
        [1, '#7933e2']
      ])
    )
    disk(
      c,
      0,
      0,
      97,
      gradient(c, -85, -80, 82, 90, ['#ffc6ff', '#b780f7', '#adffeb', '#ffb8ef']),
      4
    )
    for (let i = 0; i < 9; i++)
      arc(c, 87 - rand(i) * 11, i * 2, 0.45 + rand(i + 40), 4, i % 2 ? '#9efff475' : '#ffa4ff88')
    path(c, 'M-81 -16C-72 -83 18 -97 18 -75C10 -59 -42 -86 -81 -16', '#faffff')
    path(c, 'M-33 73Q55 112 76 19Q63 98 -33 73', '#94ffe2')
    disk(c, -51, -42, 9, '#fff')
    disk(c, -29, -51, 4, '#ffebff')
    c.restore()
    glint(c, 72, 62, 15, '#ccffe0')
  })
}
function acid(c: Pen, t: number, j: number) {
  const x = j === 0 ? rushPoint(t) : j === 1 ? -225 + 210 * out(t * 2.5) : 65 - 224 * t
  const h = hues[5],
    p = j === 2 ? 1 - ease((t - 0.54) * 2.2) : out(t * 3.9)
  for (let i = 0; i < 26; i++) {
    const u = fract(rand(i + 1) + t * 0.72)
    glow(
      c,
      x + (j === 0 ? -316 : 209 * cos(i * 3.4)) * u,
      140 * sin(i * 2.36 + t) * u,
      99 + 0.6 * i,
      i % 2 ? '#984bdd' : '#38efc2',
      0.23 * sin(PI * u)
    )
  }
  if (j === 0) {
    for (let k = 0; k < 9; k++) {
      const pts = curve(46, (f) => [x - f * 443, sin(k + t * 7 + f * 6) * f * 111 + sin(k) * 32])
      ribbon(c, pts, 17, gradient(c, x, 0, x - 402, 0, ['#d796ff', '#99ffe2', '#71ffd500']), 0.29)
      const f = fract(t * 1.3 + rand(k))
      film(c, ...pts[floor(f * 46)], (12 + rand(k + 1) * 23) * sin(f * PI), f + k)
    }
    pressure(c, t * 1.2, x - 55, 138, h[3])
    bloom(c, t, 5, 193)
  } else {
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + 0.65 * t
      const [dx, dy] = xy(a, (143 + 12 * sin(i + t * 8)) * p)
      const pts = curve(32, (u) => [x + u * dx, dy * u + 43 * sin(u * PI)])
      ribbon(c, pts, 52 * p, '#9246b3', 0.17)
      ribbon(c, pts, 24 * p, '#e9caff', 0.13)
      film(c, x + dx, dy, p * (34 + 8 * sin(i + t * 5)), i * 0.48)
    }
  }
  const r = (j === 0 ? 68 : 106) * p
  film(c, x, 0, r, t - 0.68, j === 2 ? out(t * 1.4) : 0)
  if (j === 2) {
    for (let i = 0; i < 28; i++) {
      const a = i * 2.4,
        v = step(rand(i) * 0.56, 0.96, t)
      if (!v) continue
      const [dx, dy] = xy(a, (78 + 146 * v) * p)
      group(c, x + dx, dy, 0, 1, 1, () => {
        const k = (11 + 32 * rand(i)) * (0.58 + 0.73 * v)
        glow(c, 0, 0, k * 2, h[3], 0.42)
        disk(c, 0, 0, k, '#39175085')
        arc(c, k, a + 2, 4, 3, h[3], 1, 1.4)
      })
    }
  }
  embers(c, t, 64, 295, h.slice(2), 0.78, -43)
}
export function wing(
  c: Pen,
  x: number,
  y: number,
  rotation: number,
  s: number,
  sy: number,
  col: string
) {
  group(c, x, y, rotation, s, sy, () => {
    const d = 'M0 0C22 -48 137 -70 237 -46Q279 -33 236 8C155 73 43 34 0 0'
    const mesh = new Path2D(d)
    c.fillStyle = gradient(c, 0, -49, 0, 37, ['#fffbb6ee', '#ffc62edf', '#f88608bd', '#5b91078c'])
    c.fill(mesh)
    c.save()
    c.clip(mesh)
    for (let i = 0; i < 4; i++) {
      const yy = (i - 1.5) * 19
      const pts = curve(27, (u) => [u * 255, yy * sin(u * PI * 0.7) - 6 * u])
      poly(c, pts, '#43263ae6', 2)
      if (i === 3) continue
      for (let n = 2; n < 15; n++) {
        const a = n * 17
        const b = yy * sin((a / 255) * PI * 0.7) - (6 * a) / 255
        poly(
          c,
          [
            [a, b],
            [a - 10, b + 8],
            [a + 1, b + 19]
          ],
          '#674025a3',
          1.35
        )
      }
    }
    poly(
      c,
      [
        [2, 0],
        [90, -29],
        [148, -32],
        [262, -44]
      ],
      '#ffe999',
      2.7
    )
    c.restore()
    c.strokeStyle = col
    c.lineWidth = 3
    c.stroke(mesh)
    path(c, 'M6 0Q115 -69 249 -39Q118 -80 8 -19Z', '#fffde2')
  })
}
function dust(c: Pen, t: number, j: number) {
  const p = j === 0 ? rushPoint(t) : j === 1 ? -137 : 4 - t * 137
  const h = hues[6],
    f = j === 2 ? 1 - ease((t - 0.12) * 1.36) : out(t * 3.7)
  if (j === 0) sweep(c, t, 6, p)
  if (j === 2) {
    for (let k = 0; k < 225; k++) {
      const q = fract(t * 1.22 + rand(k + 67))
      const y = sin(k) * 201 * (0.55 + 0.45 * q)
      const x = 242 - q * 460 + 31 * cos(3 * k + q * 4)
      const size = (2 + rand(k * 4) * 10) * sin(q * PI)
      const col = h[2 + (k % 3)]
      opacity(c, sin(PI * q), () => {
        if (k % 6 === 0) glow(c, x, y, size * 3, col, 0.61)
        group(c, x, y, t * 7 + k, size * 1.3, size * 0.5, () =>
          poly(
            c,
            [
              [-1, 0],
              [0, -0.88],
              [1, 0],
              [0, 0.88]
            ],
            col
          )
        )
      })
    }
  }
  glow(c, p, 0, 237, h[1], 0.78)
  for (let i = 0; i < 3; i++)
    for (const dir of [-1, 1]) {
      const a = (0.18 + i * 0.46 + 0.11 * sin(t * 18 + i * 0.79)) * f + 0.05
      const s = (1.27 - 0.18 * i) * (0.81 + 0.19 * f)
      group(c, p, 0, j === 0 ? PI : 0, 1, dir, () => {
        wing(c, 0, 0, a, s, (0.78 + 0.19 * cos(i + t * 21)) * (0.29 + 0.71 * f), h[4])
      })
    }
  for (let k = 0; k < 3; k++) {
    const side = k === 2 ? 0 : k ? 1 : -1
    const pts = curve(58, (u) => [
      p + (j === 0 ? -1 : 1) * u * 382,
      side * 139 * sin(PI * u) + 18 * sin(u * 8 + t * 6)
    ])
    ribbon(c, pts, 3.7, '#afff97', 1.31)
  }
  const count = j === 2 ? 395 : 208
  for (let i = 0; i < count; i++) {
    const a = rand(i) * tau
    const u = fract(rand(i + 29) + t * (0.55 + rand(i + 85) * 0.6))
    const x = p + (j === 0 ? -1 : 1) * (295 + cos(a) * 160) * u
    const y = (j === 2 ? 1.28 : 1) * sin(a) * 183 * sqrt(u) + 18 * cos(t * 14 + i)
    const r = (1.35 + rand(i + 45) ** 2 * 6.7) * sin(u * PI)
    const col = h[2 + (i % 3)]
    if (i % 12 === 0) glint(c, x, y, r * 2.7, col, 0.46)
    else
      group(c, x, y, a + t * 8, r, 0.42 * r, () =>
        poly(
          c,
          [
            [-1, 0],
            [0, -1],
            [1, 0],
            [0, 1]
          ],
          col
        )
      )
  }
  glint(c, p, 0, 33, h[4])
  if (j === 0) bloom(c, t, 6, 216)
}
function tentacle(c: Pen, pts: Vec[], w: number) {
  const profile = (u: number) => (1 - u) ** 0.64 * (0.95 + 0.12 * sin(u * 5))
  ribbon(c, pts, w * 1.14, '#170c14', 0.06, profile)
  ribbon(
    c,
    pts,
    w,
    gradient(c, ...pts[0], ...pts[pts.length - 1], ['#281329', '#a73c49', '#ff754f']),
    0.07,
    profile
  )
  const edge = (f: number): Vec[] =>
    pts.map(([x, y], i) => {
      const a = pts[max(0, i - 1)],
        b = pts[min(pts.length - 1, i + 1)]
      const v = atan2(b[1] - a[1], b[0] - a[0])
      const s = w * f * profile(i / (pts.length - 1))
      return [x - s * sin(v), y + s * cos(v)]
    })
  ribbon(c, edge(-0.39), w * 0.096, '#ffb687', 0.26, profile)
  ribbon(c, edge(-0.17), w * 0.27, '#3d1426', 0.07, profile)
  const row = edge(0.21)
  for (let n = 6; n < row.length - 2; n += 5) {
    const [x, y] = row[n],
      r = profile(n / row.length) * w * 0.19
    const a = atan2(row[n + 1][1] - y, row[n + 1][0] - x)
    disk(c, x, y, r, '#ffc497', 0, r * 0.81, a)
    disk(c, x, y, r * 0.7, '#3d1523', 0, r * 0.52, a)
    disk(c, x, y, r * 0.33, '#a33e4a', 0, r * 0.25, a)
  }
}
function inkBurst(c: Pen, t: number, j: number) {
  const h = hues[7]
  glow(c, -39, 0, 242, '#ca2650', 0.42)
  if (j === 0) {
    const f = out(t * 2.3)
    gust(c, t, 234, 573, 134, 7)
    for (let i = 0; i < 3; i++) {
      const pts = curve(76, (u) => {
        const v = u * f
        return [
          -264 + 545 * v + sin(v * 10 + t * 8) * 20,
          92 * (i - 1) + 112 * sin(7 * v - t * 6.3 + i * 0.43) * (1 - v * 0.47)
        ]
      })
      ribbon(c, pts, 98 - i * 22, '#090710', 1.26)
      tentacle(c, pts, 77 - i * 12)
    }
    bloom(c, t, 7, 202)
  } else {
    const f = j === 1 ? out(t * 2.62) : 1 - ease((t - 0.14) * 1.54)
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1
      const a = (floor(i / 2) + 0.22) * 0.44
      const pts = curve(74, (u) => {
        const v = u * f
        if (j === 1)
          return [
            -229 + 451 * v - a * v * 72 + 54 * v * sin(v * 6 + t * 4 + i),
            s * (a * 123 * sin(v * 2.38) + 54 * sin(v * 5 + t * 4 + i * 0.14))
          ]
        const phi = (i * tau) / 8 + v * 2.89 + t * 1.23
        return [-25 + v * 278 * cos(phi), v * 202 * sin(phi)]
      })
      tentacle(c, pts, 54)
    }
    if (j === 2)
      group(c, -25, 0, 0, 1, 1, () => {
        for (let k = 0; k < 8; k++) {
          const pts = curve(34, (u) =>
            xy((k * PI) / 4 + u * 1.36 + t * 3, (1 - u) * (278 - 116 * t))
          )
          ribbon(c, pts, 33, ink, 1.22)
          ribbon(c, pts, 8, '#c64245', 0.72)
        }
        const k = out(t * 3) * (1 - ease((t - 0.73) * 3.69))
        disk(c, 0, 0, 109 * k, ink)
        spinSeal(c, 96 * k, t, h[3], h[2], '墨')
      })
  }
  for (let n = 0; n < 169; n++) {
    const u = fract(t * 0.61 + rand(n * 3))
    const x = sin(n) * u * 341,
      y = cos(n) * u * 248
    const r = (2 + rand(n + 2) ** 3 * 9) * sin(u * PI)
    disk(c, x, y, 2.5 * r, ink, 0, r, PI / 2 - n)
    if (n % 2 === 0) disk(c, x, y, r * 0.43, h[2])
  }
}
export function corona(c: Pen, x: number, y: number, r: number, t: number) {
  group(c, x, y, 0, r / 70, r / 70, () => {
    glow(c, 0, 0, 175, '#a745ff', 0.9)
    disk(
      c,
      0,
      0,
      79,
      radial(c, 0, 0, 79, [
        [0, '#09041e'],
        [0.82, '#3f1c80'],
        [0.92, '#fff1fd'],
        [0.96, '#9647ff'],
        [1, '#7430f300']
      ])
    )
    disk(
      c,
      0,
      0,
      71,
      radial(c, 5, -5, 76, [
        [0, '#080414'],
        [0.63, '#120626'],
        [0.85, '#290856'],
        [1, '#a445ff']
      ])
    )
    for (let i = 0; i < 16; i++) {
      const a = i * 2.397 + t * 5.4
      arc(
        c,
        49 + 19 * rand(i),
        a,
        0.6 + 1.8 * rand(i + 13),
        2.7,
        ['#6325ac', '#934bca', '#391164'][i % 3]
      )
      const pts = curve(17, (u, n) =>
        xy(a + u * 0.77, 72 + rand(n + i + floor(t * 17)) * 23 * sin(u * PI) ** 1.6)
      )
      poly(c, pts, i % 2 ? '#e6daff' : '#bb7bff', 1.5)
    }
    for (let i = 0; i < 4; i++) {
      const a = i * PI * 0.5 + t * 1.4
      glint(c, ...xy(a, 72), i === 0 ? 17 : 7, '#e8c3ff', a)
    }
  })
}
function bijuu(c: Pen, t: number, j: number) {
  const h = hues[8]
  if (j === 0) {
    const x = rushPoint(t)
    opacity(c, 1 - ease((t - 0.49) / 0.24), () => {
      sweep(c, t, 8, x)
      for (let k = -2; k <= 2; k++) {
        const pts = curve(56, (u) => [
          x - 38 - u * (460 - 48 * abs(k)),
          k * (32 + 20 * sin(u * 3)) + u * 22 * sin(u * 14 + k + t * 13)
        ])
        const ink = gradient(c, x, 0, x - 444, 0, ['#0b061a', '#401479', '#44164e00'])
        ribbon(c, pts, 61, ink, 0.55)
        ribbon(c, pts, 39, gradient(c, x, 0, x - 444, 0, ['#f1e5ff', '#9b57ff', '#dc495500']), 0.69)
        ribbon(c, pts, 10, '#fff0eb', 0.89)
      }
      for (const k of [-1, 1]) {
        const a = curve(60, (u) => [
          x - 107 - 303 * u,
          k * (59 + 91 * u + 17 * sin(11 * u + t * 6))
        ])
        fireTongue(c, a, 37, h, t, k)
      }
      for (let n = 0; n < 3; n++)
        pressure(
          c,
          fract(t * 1.21 + n * 0.32),
          x - 45 - n * 112,
          191 - n * 19,
          n % 2 ? '#fed380' : '#be83ff'
        )
      corona(c, x, 0, 75 * (1 - 0.86 * ease((t - 0.55) / 0.3)), t)
    })
    bloom(c, t, 8, 216, 177)
    if (t > 0.56) group(c, 202, 0, 0, 0.68, 0.68, () => blast(c, (t - 0.56) / 0.44))
    return
  }
  const f = j === 1 ? out(t * 2.51) : 1 - ease((t - 0.06) * 1.61)
  const anchor = j === 1 ? -227 : -11 - 138 * ease(t)
  glow(c, anchor, 0, 211, h[1], 0.82)
  for (const i of [-4, 4, -3, 3, -2, 2, -1, 1, 0]) {
    const d = i / 4
    const pts = curve(68, (u) => {
      if (j === 2) {
        const a = d * 2.36 + u * 1.61 + t * 3.2
        return [anchor + 277 * u * f * cos(a) + u * 92 * f, 212 * u * f * sin(a)]
      }
      const p = u * f
      const x = cubic(anchor, -162, 129 - 82 * abs(d), 265 - 182 * d * d, p)
      const y = cubic(0, d * 182, d * 279, d * 177, p)
      return [
        x + 15 * p * sin(p * 9 + t * 6 + i),
        y + (21 + 7 * sin(i)) * sin(u * 8 - t * 8 + i * 0.3) * p
      ]
    })
    fireTongue(c, pts, (45 + 10 * cos(t * 9 + i)) * f + 4, h, t, i, true)
    glint(c, ...pts[pts.length - 1], f * 6, h[3])
  }
  if (j === 1) {
    for (let n = 0; n < 2; n++)
      pressure(c, t * 1.33 - 0.2 * n, anchor + 98 + 57 * n, 244, h[3], 0.53)
    group(c, anchor + 37, 0, 0, f, f, () => {
      disk(c, 0, 0, 57, h[0])
      disk(c, 0, 0, 51, h[3], 5)
      const swirl = curve(92, (u) => xy(u * tau * 1.92 + t * 3, 45 * u))
      ribbon(c, swirl, 9, h[2])
      glint(c, 0, 0, 28, cream)
    })
  } else {
    const r = out(t * 2.21) * (1 - ease((t - 0.7) * 3.34))
    for (let m = 0; m < 130; m++) {
      const u = fract(t * 1.7 + rand(m + 43))
      const [dx, dy] = xy(m * 2.4 + u * u * 1.53, (72 + 185 * (1 - u)) * r, 0.82)
      const w = (1.2 + rand(m + 7) * 5.5) * r
      disk(c, anchor + dx, dy, w + 1, m % 5 ? '#9880f8' : '#ff79c2')
      disk(c, anchor + dx, dy, w, m % 5 ? '#120820' : '#ffebfb')
    }
    corona(c, anchor, 0, 75 * r, t)
    if (t > 0.77) group(c, anchor, 0, 0, 1, 1, () => flare(c, (t - 0.77) * 4.7, 111, '#d690ff'))
  }
  embers(c, j === 2 ? 1 - t : t, 144, 309, h.slice(2), 0.74, -12)
}
const channels = [shukaku, blueFlare, ocean, magma, boil, acid, dust, inkBurst, bijuu]
export function elemental(c: Pen, t: number, b: number, j: number) {
  channels[b](c, t, j)
}
export function pageSeal(c: Pen, t: number, b: number, opening: boolean) {
  const h = hues[b]
  const f = opening ? out(t * 1.78) : 1 - ease((t - 0.39) * 1.85)
  const shineColor = h[3]
  const power = opening ? 1 - ease((t - 0.09) * 3.1) : out(t * 2.8) * (1 - ease((t - 0.72) * 3.56))
  if (opening) {
    const y = [-39, -5, -28, -22, 33, 16, 2, -4, -8][b]
    opacity(c, out(t * 6), () =>
      group(c, 0, y, -PI / 2, b === 1 ? 0.74 : 0.88, 1.05, () => elemental(c, t, b, 1))
    )
    fragments(c, t, b, 121, 336, 0.75)
  } else {
    opacity(c, f, () => group(c, 0, 0, 0, 1.03, 1.03, () => elemental(c, t, b, 2)))
  }
  const r = opening ? 67 + 189 * out(t * 2.4) : 260 - 159 * out(t * 1.75)
  opacity(c, power, () =>
    group(c, 0, 0, 0, 1, 0.92, () => {
      disk(c, 0, 0, r, '#100a19b3')
      spinSeal(c, r, t * (opening ? -1.4 : 1.4), shineColor, h[2], '一二三四五六七八九'[b])
      for (let k = 0; k < 8; k++) {
        const phi = (k * PI) / 4 + 0.1 + t * (opening ? -1.4 : 1.4)
        group(c, ...xy(phi, r * 1.31), phi + PI / 2, 1, 1, () => {
          poly(
            c,
            [
              [-14, -32],
              [15, -32],
              [13, 32],
              [-14, 32]
            ],
            '#ffdb9f'
          )
          c.strokeStyle = '#bc3418'
          c.lineWidth = 1.7
          c.strokeRect(-11, -29, 22, 57)
          stampGlyph(c, '封', 22, '#b32a19')
          for (let n = 0; n < 4; n++) {
            const y = n % 2 ? 14 : -22
            const x = n < 2 ? 4 : -4
            poly(
              c,
              [
                [x - 2, y],
                [x + 3, y + 6],
                [x - 1, y + 4],
                [x, y + 10]
              ],
              '#9a2617',
              1.8
            )
          }
        })
      }
    })
  )
  const v = opening ? t * 1.51 : (t - 0.38) * 1.68
  shock(c, v, 346, h[2], 0.71)
  if (v > 0 && v < 0.55) flare(c, v * 1.92, opening ? 127 : 64, h[3])
  if (!opening) embers(c, 1 - t, 133, 336, h.slice(2), 0.73, 8)
}
