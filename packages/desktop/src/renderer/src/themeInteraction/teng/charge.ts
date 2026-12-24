import type { Pen } from '../arcs/ink'
import { sprite } from './sprites'
import { shatter } from './fragments'
import {
  tau,
  clamp,
  mix,
  phase,
  ramp,
  ease,
  envelope,
  random,
  linear,
  transform,
  alpha,
  halo,
  path,
  polyline,
  stroke,
  light,
  spark,
  bolt,
  silk,
  drift
} from './brush'
import { skull, bone, hand } from './crowd'
import { impact } from './impact'

const { sin, cos, PI, floor, hypot, atan2 } = Math

function vortex(c: Pen, t: number, twist: number, full: number, shrink: number) {
  for (let branch = 0; branch < 3; branch++) {
    const base = t * 1.75 + (tau * branch) / 3
    const ps = []
    const pos = (u: number): [number, number] => {
      const a = base + twist * u
      const r = 58 + u * 167
      return [r * cos(a), r * 0.73 * sin(a) + u * 26]
    }
    for (let i = 0; i < 36; i++) ps.push(pos(i / 35))
    const edge = ps.map(([x, y], i): [number, number] => [
      x * (1.08 - 0.0018 * i),
      y * (1.09 - 0.0018 * i)
    ])
    path(
      c,
      polyline(ps.concat(edge.reverse()), true),
      linear(c, ...ps[0], ...ps[35], '#cc332033', '#ed392b85', '#ff460e00')
    )
    stroke(c, polyline(ps), linear(c, ...ps[0], ...ps[35], '#ffeab1', '#e8372577', '#ff220900'), 1)
    for (let m = 0; m < 4; m++) {
      const q = 1 - ((t * 0.9 + m / 4 + 0.078 * branch) % 1)
      const [x, y] = pos(q)
      const [X, Y] = pos(q + 0.22)
      alpha(c, sin(PI * q) ** 0.65 * 0.99 * (1 - shrink), () => {
        silk(c, x, y, X, Y, 10, t, m, 24, true)
        skull(
          c,
          x,
          y,
          0.115 + (0.13 + 0.05 * full) * q,
          -0.4 + 0.65 * cos(base + q * twist),
          branch * 7 + m,
          0.65,
          0.96,
          0.86
        )
      })
    }
  }
}
function scatter(c: Pen, dt: number, p: number) {
  const u = clamp(dt / 0.94)
  for (let i = 0; i < 35; i++) {
    const age = phase(dt, random(i * 89) * 0.087, 0.62 + random(i + 43) * 0.4)
    if (age <= 0 || age >= 1) continue
    const a = ((i % 5) * tau) / 5 - 0.27 + (0.5 - random(i + 17)) * 0.45
    const e = 1 - (1 - age) ** 2.7
    const dist = (66 + 241 * random(i + 34)) * (0.75 + 0.32 * p) * e
    const side = 0.65 * (1 - e) * sin(a * 7) + 0.2 * sin(i)
    const x = dist * cos(a + side),
      y = dist * sin(a + side) * 0.79 + 96 * age * age
    alpha(c, envelope(age, 0, 0.12, 0.38, 0.89), () => {
      silk(c, x, y, x * 0.32, y * 0.32, 14, dt, i * 6, 18, true)
      if (i % 3 === 0)
        light(
          c,
          polyline([
            [x * 0.58, y * 0.58],
            [x, y]
          ]),
          0.69,
          0.52
        )
      const k = (0.095 + 0.28 * random(i * 36 + 11)) * sin(PI * age) ** 0.61
      if (i % 4 !== 0)
        skull(c, x, y, k, sin(i) * age * 4.8, i + 15, 0.47 + age * 0.45, 1 - age * 0.44, 0.94)
      else bone(c, x, y, x + 24 * cos(7 * age + i), y + 24 * sin(7 * age + i), 3)
    })
  }
  for (let i = 0; i < 3; i++)
    transform(c, 0, 0, 0.39 + 0.27 * ease(u / 0.16), (tau * i) / 3 + 0.11, () =>
      shatter(c, clamp(u * 1.34), false)
    )
  impact(c, dt, 202, false)
}
export function charge(c: Pen, x: number, y: number, k: number, p: number, t: number, dt: number) {
  const collapse = dt < 0 ? 0 : ramp(dt, 0, 0.166)
  const burst = dt - 0.166
  const scale = (0.53 + 0.43 * p) * k
  transform(c, x, y, scale, 0, () => {
    if (burst > 0) {
      alpha(c, 1 - ramp(burst, 0.12, 0.64), () => halo(c, 0, 0, 207, 187, '#e0261480'))
      scatter(c, burst, p)
      return
    }
    const size = 1 - 0.94 * collapse
    const turn = t * 2.15 + collapse * 1.2
    transform(c, 0, 0, size, 0.048 * sin(t * 4) - collapse * 0.14, () => {
      halo(c, 0, 5, 190, 215, '#120b11f9')
      halo(c, 0, -40, 148, 172, '#ef2117a6')
      alpha(c, 0.68 + 0.32 * p, () => vortex(c, t, 2.56, p, collapse))
      const order = []
      const rows = 8
      for (let j = 0; j < rows; j++) {
        const count = 4 + j
        const r = 15 + j * 12
        const height = 22 + j * 0.85
        const y = -115 + 26 * j
        for (let i = 0; i < count; i++) {
          const id = j * 17 + i
          const a = (i * tau) / count + turn + 0.73 * j
          const depth = sin(a)
          const rise = ease(phase(p, -0.15 + (7 - j) * 0.104, 0.23 + (7 - j) * 0.104))
          if (rise <= 0.006) continue
          const arm = r + (1 - rise) * 132
          const xx = arm * cos(a - 1.54 * (1 - rise)),
            yy = y * rise + depth * (arm * 0.22) + 3 * sin(id + t * 9) + (1 - rise) * 42
          const tilt = 0.41 * cos(a) + 0.28 * sin(id * 3 + t * 6) + (1 - rise) * 1.2
          const z = (height + 3.5 * depth) / 139
          order.push({ xx, yy, z, tilt, id, rise, depth, j })
        }
      }
      const top = 56 - 188 * p
      const anchor = 76
      const ring = (front: boolean) => {
        for (let i = 0; i < 2; i++) {
          const ps = []
          for (let j = 0; j < 28; j++) {
            const q = j / 27,
              r = 27 + 97 * q
            const a = q * 4.47 + turn * 0.75 + PI * i
            ps.push([r * cos(a), mix(top, anchor, q) + 23 * sin(a)])
          }
          for (let j = 1; j < ps.length; j++) {
            const dep = sin((j / 27) * 4.47 + turn * 0.75 + PI * i)
            if (dep > 0 !== front) continue
            const [x0, y0] = ps[j - 1],
              [x1, y1] = ps[j]
            const w = hypot(x1 - x0, y1 - y0)
            transform(c, (x0 + x1) / 2, (y0 + y1) / 2, 1, atan2(y1 - y0, x1 - x0), () => {
              sprite(c, j % 2 ? 'rim' : 'link', -w * 0.82, -4.7, w * 1.64, 9.4)
            })
            if (p > 0.62) light(c, polyline([ps[j - 1], ps[j]]), 0.65, 0.48)
          }
        }
      }
      ring(false)
      alpha(c, phase(p, 0.11, 0.88), () => {
        path(
          c,
          polyline(
            [
              [-114, 83],
              [0, top],
              [109, 75],
              [23, 94],
              [-55, 86]
            ],
            true
          ),
          linear(c, 0, top, 0, 91, '#210d14', '#0c090c')
        )
        for (const m of [-1, 1]) {
          hand(
            c,
            m * (72 + 9 * sin(t * 6 + m)),
            top * 0.42 + 23,
            0.51,
            -m,
            m * (0.38 + 0.17 * sin(t * 7 + m)),
            0.42 + 0.4 * sin(t * 11 + m),
            1.36
          )
        }
      })
      order.sort((a, b) => a.depth - b.depth - 0.074 * (a.j - b.j))
      for (const { xx, yy, z, tilt, id, rise, depth, j } of order) {
        const s = rise * (0.72 + 0.28 * p)
        const fire = clamp((depth + 0.7) * 0.53 + 0.47 * p + 0.28 * sin(t * 12 - j + id))
        alpha(c, s, () => {
          halo(c, xx, yy + 6, 109 * z, 121 * z, '#190c11e3')
          skull(c, xx, yy, z, tilt, id, 0.52 + 0.39 * cos(t * 11 + id), fire, 0.57 + 0.34 * depth)
        })
      }
      ring(true)
      const voltage = clamp(0.27 + 0.71 * p)
      for (const m of [-1, 1]) {
        const X = m * (109 + 4 * cos(t * 6)),
          Y = 89
        bolt(c, 0, top - 25, X, Y, floor(t * 8) + 109 * m, 0.075, 32, 1, voltage * 1.25)
        alpha(c, voltage, () => bolt(c, X, Y, 0, 122, m * 10 + floor(t * 9), 0.16, 18, 0, 1.06))
      }
      const belt = new Path2D()
      belt.ellipse(0, 86, 143, 32, 0, 0, tau)
      light(c, belt, 1.2, voltage)
      spark(c, 0, top - 25, 7 + 7 * p)
      spark(c, 0, 122, 4 + 6 * p)
      drift(c, 0, 48, t, 154, 58)
    })
    alpha(c, 0.6 * collapse + 0.3 * ramp(p, 0.8, 1), () => spark(c, 0, 1, 28, -0.11))
  })
}
