import type { Pen } from '../arcs/ink'
import {
  pi,
  T,
  gold,
  teal,
  ivory,
  cut,
  out,
  smooth,
  rnd,
  layer,
  glow,
  path,
  arc,
  stamp,
  star,
  diamond,
  pupil,
  eye,
  band,
  bolt,
  motes,
  burst,
  wave,
  ribbon
} from './ink'
const { sin, cos } = Math

export const shiYiEffects = [
  'click',
  'context',
  'charge',
  'middle',
  'circle',
  'hover',
  'arrival',
  'departure',
  'combo',
  'stroke',
  'flick',
  'dwell',
  'wheel',
  'scene',
  'selection',
  'writing',
  'save',
  'reward'
] as const
export type ShiYiEffect = (typeof shiYiEffects)[number]

export function beam(c: Pen, s: number, u: number) {
  const b = 1.4 * s,
    y = 0.32 * s
  glow(c, 0, y, s * 0.79, gold, 0.38, 0.27)
  for (let i = 0; i < 6; i++) {
    const X = (i - 2.5) * s * 0.2
    bolt(c, 0, -b, X, y, s * 0.09, u * 1.65, i * 432, i % 2 ? gold : ivory)
  }
  layer(c, 1 - smooth((u - 0.22) * 1.86), () => {
    glow(c, 0, 0, s * 0.105, gold, 0.75, 15)
    c.fillStyle = ivory
    c.fillRect(-s * 0.017, -b * 3, s * 0.034, b * 3 + y)
    for (let i = 0; i < 19; i++) {
      const x = (rnd(i * 21) - 0.5) * s * 0.56
      path(
        c,
        [
          [x, y],
          [x, -b]
        ],
        i % 2 ? gold + '76' : ivory + '69',
        0.55 + rnd(i + 3)
      )
    }
  })
  stamp(c, 4, 0, y, s * 1.16, 0.99)
  for (let i = 0; i < 3; i++)
    wave(c, 0, y, s * (0.89 + 0.12 * i), u * 1.55 - i * 0.135, 0.18, i === 1 ? teal : gold)
  star(c, 0, y, s * 0.55, ivory)
  burst(c, 0, y, s * 1.02, u, 36, false, 0.61)
  motes(c, 0, y, s * 1.12, u, 146, 0.57)
}
export function technique(c: Pen, kind: ShiYiEffect, t: number, s: number, dir = 1) {
  if (t < 0 || t >= 1) return
  const H = s * 1.4,
    W = s * 1.5
  const fade = (1 - smooth((t - 0.7) / 0.3)) * smooth(t / 0.087)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= fade
  if (kind !== 'hover' && kind !== 'stroke' && kind !== 'selection' && kind !== 'writing')
    glow(c, 0, 0, s * 0.95, '#04746b', 0.16, 0.87)
  switch (kind) {
    case 'click': {
      const r = s * (0.15 + 0.74 * out(t * 3))
      glow(c, 0, 0, r, teal, 0.57, 0.082)
      wave(c, 0, 0, s * 0.78, t * 1.2, 0.56, teal)
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1
        bolt(c, 0, 0, side * r * 1.1, 0, s * 0.05, t, 322 * i + 8, teal)
        star(c, side * r * 0.83, 0, s * 0.075, ivory)
      }
      eye(c, 0, 0, r, 0.98)
      motes(c, 0, 0, s * 0.89, t, 110, 0.36)
      break
    }
    case 'context': {
      const d = 1 - out(t * 2.5)
      const r = s * (0.4 + d * 0.22)
      glow(c, 0, 0, s * 0.81, teal, 0.28)
      stamp(c, 2, 0, 0, s * 0.82, 0.92)
      pupil(c, -s * 0.046, 0, s * 0.091)
      pupil(c, s * 0.099, 0, s * 0.04)
      band(c, 0, 0, r * 1.1, 0.98, -t * 1.3, 0, 0.95)
      for (let i = 0; i < 2; i++) {
        const tilt = (i === 0 ? 1 : -1) * (0.54 + d * 0.84)
        band(c, 0, 0, r * 1.45, 0.235 + 0.11 * d, t * 1.5, tilt, 0.88, i === 0 ? teal : gold)
        for (let j = -1; j <= 1; j += 2) {
          const dx = j * cos(tilt),
            dy = j * sin(tilt)
          star(c, dx * r * 1.3, dy * r * 1.3, s * 0.08)
          path(
            c,
            [
              [dx * r, dy * r],
              [dx * r * 3, dy * r * 3]
            ],
            gold + '82',
            1
          )
        }
      }
      motes(c, 0, 0, s * 0.93, t, 105, 0.91, true, -1)
      break
    }
    case 'charge': {
      if (t < 0.46) {
        const q = t / 0.46,
          r = s * (0.19 + 0.2 * q),
          delta = s * (0.42 - 0.36 * smooth(q))
        stamp(c, 2, 0, 0, s * 0.85, 0.28 + 0.32 * q)
        band(c, 0, 0, r, 0.98, t * 9, 0.12, 0.8)
        band(c, 0, 0, r * 1.34, 0.36, -t * 12, -0.28, 0.8, teal)
        glow(c, 0, 0, s * 0.55, teal, 0.36, 0.24)
        for (let i = 0; i < 3; i++) bolt(c, -delta, 0, delta, 0, s * 0.145, t, i * 125, teal)
        motes(c, 0, 0, s, t * 1.8, 140, 1, true, 1)
        pupil(c, -delta, 0, s * 0.081)
        pupil(c, delta, 0, s * 0.041)
        star(c, 0, 0, s * 0.16 * smooth((q - 0.81) * 5), ivory)
      } else {
        const u = (t - 0.46) / 0.54
        beam(c, s, u)
        layer(c, (1 - u * 4) * 0.4, () => glow(c, 0, 0, s * 1.32, ivory))
      }
      break
    }
    case 'middle': {
      const y = s * 0.32
      for (let i = 0; i < 9; i++) {
        const u = (t - i * 0.064) * 3.15
        if (u < 0) continue
        const ox = i === 8 ? 0 : (i % 2 ? -1 : 1) * s * (0.68 - i * 0.071)
        const oy = y + s * (i - 8) * 0.058
        wave(c, ox, oy, s * (i === 8 ? 0.9 : 0.31), u, 0.26, i % 2 ? teal : gold)
        layer(c, 1 - u * 0.39, () => {
          diamond(c, ox, oy, s * 0.057, 0.16, gold)
          star(c, ox, oy, s * 0.098, ivory)
        })
        if (u < 1) motes(c, ox, oy, s * 0.3, u, 27, 0.46)
      }
      const u = cut((t - 0.43) / 0.57)
      layer(c, out((t - 0.41) * 6), () => {
        stamp(c, 1, 0, y, s * 1.054)
        glow(c, 0, y, s * 0.78, gold, 0.25, 0.11)
        band(c, 0, y, s * 0.62, 0.2, t * 0.9, 0, 0.63)
        wave(c, 0, y, s, u * 1.5, 0.22, ivory)
        burst(c, 0, y, s * 0.87, u, 27, false, 0.53)
        motes(c, 0, y, s, u, 118, 0.41)
      })
      break
    }
    case 'circle': {
      const r = s * (0.21 + 0.25 * out(t * 2.4))
      const d = t * 1.4 * dir
      stamp(c, 2, 0, 0, s * 1.09, 0.54)
      stamp(c, 3, 0, 0, s * 0.98, smooth((t - 0.07) * 4.6) * 0.92)
      band(c, 0, 0, r * 1.12, 1, d, 0, 0.92, gold, 64)
      band(c, 0, 0, r * 1.31, 0.54, -d, -0.24, 0.6, teal)
      for (let i = 0; i < 8; i++) {
        const k = (T * i) / 8 + d
        const X = cos(k) * r * 1.18,
          Y = sin(k) * r * 1.18
        diamond(c, X, Y, 0.039 * s, k + pi / 2, ivory)
        star(c, X, Y, 0.063 * s, ivory, k)
        layer(c, 0.39, () =>
          path(
            c,
            [
              [X, Y],
              [X * 1.46, Y * 1.46]
            ],
            gold,
            0.95
          )
        )
      }
      glow(c, 0, 0, r * 0.67, '#031b22', 0.78)
      eye(c, 0, 0, s * 0.6, smooth((t - 0.16) * 5))
      motes(c, 0, 0, s * 0.97, t, 176, 1, false, dir)
      if (t > 0.19) burst(c, 0, 0, s * 0.92, (t - 0.19) / 0.81, 26)
      break
    }
    case 'hover':
    case 'stroke': {
      const pts: number[][] = []
      const n = Math.floor(89 * cut(t * 1.24))
      for (let i = kind === 'hover' ? Math.max(0, n - 55) : 0; i < n; i++) {
        const q = i / 89
        pts.push([s * (q - 0.5) * 1.74, s * (0.17 * sin(q * 2.3 * pi) - q * 0.24 + 0.11)])
      }
      ribbon(c, pts, kind === 'stroke')
      break
    }
    case 'arrival': {
      const r = s * (0.22 + 0.33 * out(t * 1.94))
      glow(c, 0, 0, s * 0.9, teal, 0.22)
      band(c, 0, 0, r, 1, t * 0.75, 0, 0.84)
      stamp(c, 3, 0, 0, r * 1.87, 0.69)
      for (let i = -1; i <= 1; i += 2) {
        const x = i * s * (0.035 + 0.54 * smooth((t - 0.16) * 1.34))
        glow(c, x, 0, s * 0.083, gold, 0.8, 12)
        bolt(c, x, -H, x, H, s * 0.056, t, 9 * i, ivory)
        star(c, x, 0, s * 0.19, ivory)
        for (let j = 1; j <= 7; j++) {
          const d = x + i * j * 0.038 * s
          path(
            c,
            [
              [d, -H],
              [d, H]
            ],
            gold + '4c',
            0.58
          )
          diamond(c, d, cos(j * 0.65 + t * 4) * s * 0.58, s * 0.015, 0, ivory)
        }
      }
      glow(c, 0, 0, s * 0.91, teal, 0.49, 0.1)
      wave(c, 0, s * 0.42, s * 1.24, t, 0.17)
      motes(c, 0, 0, s, t, 166, 1)
      break
    }
    case 'departure': {
      const r = s * (0.68 - 0.65 * smooth(t))
      glow(c, 0, 0, s * 0.65, teal, 0.31)
      stamp(c, 2, 0, 0, s * 0.92, 1 - t)
      band(c, 0, 0, r, 0.46, -t * 2, 0.33, 0.86)
      band(c, 0, 0, r * 0.72, 1, t * 1.2, 0, 0.66, teal)
      burst(c, 0, 0, s * 1.01, t, 64, true)
      motes(c, 0, 0, s, t, 200, 1, true, -1)
      star(c, 0, 0, s * 0.47 * t, ivory)
      break
    }
    case 'combo': {
      for (let i = 0; i < 3; i++) {
        const u = t - i * 0.102
        if (u <= 0) continue
        const X = cos((T * i) / 3 - pi / 2) * s * 0.36,
          Y = sin((T * i) / 3 - pi / 2) * s * 0.36
        bolt(c, X, Y, 0, 0, s * 0.058, t, i * 7 + 6, teal)
        eye(c, X, Y, s * 0.43, out(u * 5))
        wave(c, X, Y, s * 0.39, u * 1.6, 0.42)
      }
      stamp(c, 5, 0, 0, s * 0.52, smooth((t - 0.26) * 5))
      motes(c, 0, 0, s, t, 90)
      break
    }
    case 'flick': {
      c.rotate(0)
      const L = s * 0.99 * out(t * 3.8)
      bolt(c, -L, 0, L, 0, s * 0.11, t, 23, teal)
      glow(c, 0, 0, L + 0.1, teal, 0.74, 0.065)
      path(
        c,
        [
          [-L, 0],
          [L, 0]
        ],
        ivory,
        2.4
      )
      burst(c, 0, 0, s * 1.15, t, 33, false, 0.41)
      star(c, L, 0, s * 0.32)
      motes(c, 0, 0, s, t, 105, 0.17)
      break
    }
    case 'dwell': {
      const z = s * 0.4 * (1 - t * 0.65)
      burst(c, 0, 0, s * 0.94, t, 36, true)
      stamp(c, 5, 0, 0, s * 0.87, smooth(t * 2.7))
      band(c, 0, 0, s * 0.48, 0.95, -t * 0.63, 0.32, 0.67, teal)
      for (let i = 0; i < 7; i++)
        bolt(c, 0, 0, z * cos((i * T) / 7), z * sin((i * T) / 7), s * 0.055, 0, i * 3, gold)
      wave(c, 0, 0, s * 0.64, (t - 0.35) * 2, 1)
      star(c, 0, 0, s * 0.28, ivory)
      break
    }
    case 'wheel': {
      for (let i = 0; i < 5; i++) {
        const q = (t + 0.12 * i) % 1,
          r = s * (0.44 + 0.31 * sin(pi * q))
        const Y = dir * s * (q - 0.5) * 1.15
        band(c, 0, Y, r, 0.19, t * 0.87 + i, 0, sin(pi * q) * 0.78, i % 2 === 0 ? teal : gold)
        glow(c, 0, Y, r, teal, 0.13, 0.19)
      }
      motes(c, 0, 0, s * 0.77, t, 95, 0.93, false, dir)
      break
    }
    case 'scene': {
      const q = smooth(t * 2.4)
      for (let i = -1; i <= 1; i += 2) {
        const Y = i * s * 0.31 * q
        bolt(c, -W, 0, W, 0, s * 0.18, t + 1, i * 21, teal)
        arc(c, 0, Y * 0.48, s * 1.37, s * 0.25 * q, gold, 1.85, i === 1 ? 0 : pi, i === 1 ? pi : T)
        star(c, i * s * 0.75, 0, s * 0.26, ivory)
      }
      glow(c, 0, 0, s * 1.36, teal, 0.38, 0.3)
      eye(c, 0, 0, s * 1.39, smooth(t * 5))
      burst(c, 0, 0, s * 1.09, t, 45)
      motes(c, 0, 0, s * 1.23, t, 170, 0.62)
      break
    }
    case 'selection': {
      const m = s * 0.66,
        v = (-1 + 2 * out(t * 1.65)) * m,
        h = s * 0.057
      c.fillStyle = '#43ddc947'
      c.fillRect(-m, -h, v + m, h * 2)
      for (let j = -1; j <= 1; j += 2) {
        path(
          c,
          [
            [-m, j * h],
            [v, j * h]
          ],
          gold,
          1.4
        )
        for (let u = -m; u < v; u += s * 0.069) diamond(c, u, j * h, s * 0.009, 0, teal)
      }
      eye(c, -m, 0, s * 0.15)
      eye(c, v, 0, s * 0.15)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = ivory
      c.font = '600 ' + s * 0.056 + 'px KaiTi,serif'
      c.fillText('一眼望尽来路，双瞳看破虚妄。', 0, 0)
      motes(c, v, 0, s * 0.29, t, 28, 0.48)
      break
    }
    case 'writing': {
      const Y = -s * 0.33 * t
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + s * 0.18 + 'px KaiTi,serif'
      c.fillStyle = ivory
      c.fillText('瞳', 0, Y)
      path(
        c,
        [
          [0, Y - s * 0.27],
          [s * 0.15, Y],
          [0, Y + s * 0.27],
          [-s * 0.15, Y],
          [0, Y - s * 0.27]
        ],
        gold,
        1.8
      )
      arc(c, 0, Y, s * 0.15, s * 0.15, teal, 1, t * T, t * T + 4.5)
      star(c, 0, Y + s * 0.25, s * 0.16)
      motes(c, 0, Y, s * 0.57, t, 65)
      break
    }
    case 'save': {
      const z = s * (0.16 + 0.2 * (1 - out(t * 2.4)))
      band(c, 0, 0, z * 1.98, 1, t, 0.08, 0.78)
      c.rotate(-0.104)
      glow(c, 0, 0, s * 0.49, '#ff3820', 0.42)
      c.globalCompositeOperation = 'source-over'
      c.fillStyle = '#921e14e8'
      c.fillRect(-z, -z, 2 * z, 2 * z)
      for (let i = 0; i <= 1; i++) {
        const d = z * (1 - i * 0.09)
        c.strokeStyle = ivory
        c.lineWidth = i ? 1 : 2
        c.strokeRect(-d, -d, 2 * d, 2 * d)
      }
      c.fillStyle = ivory
      c.font = 'bold ' + z * 0.79 + 'px KaiTi,serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('重瞳', 0, -z * 0.38)
      c.fillText('之印', 0, z * 0.41)
      c.globalCompositeOperation = 'lighter'
      wave(c, 0, 0, s * 0.66, (t - 0.22) * 1.7, 1)
      motes(c, 0, 0, s * 0.68, t, 90)
      break
    }
    case 'reward': {
      const q = out(t * 1.59)
      band(c, 0, 0, s * 0.38, 1, t, 0, 0.95)
      const a = [
          [-0.25 * s, 0],
          [-0.057 * s, 0.19 * s],
          [0.44 * s, -0.32 * s]
        ],
        b = [a[0]]
      if (q > 0.3) b.push(a[1])
      const i = q > 0.3 ? 1 : 0,
        u = i ? (q - 0.3) / 0.7 : q / 0.3
      const X = a[i][0] * (1 - u) + a[i + 1][0] * u,
        Y = a[i][1] * (1 - u) + a[i + 1][1] * u
      b.push([X, Y])
      path(c, b, teal + '55', 13)
      path(c, b, gold, 5)
      path(c, b, ivory, 2)
      star(c, X, Y, 0.16 * s)
      glow(c, X, Y, s * 0.16, teal, 0.8)
      motes(c, X, Y, s * 0.47, t, 87)
      break
    }
  }
  c.restore()
}
