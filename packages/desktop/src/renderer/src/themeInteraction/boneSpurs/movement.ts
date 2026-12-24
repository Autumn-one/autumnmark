import { unit as clamp, ease, turn as tau, type Pen } from '../arcs/ink'
import {
  brush,
  deep,
  green,
  red,
  generator,
  smooth,
  thrown,
  shadow,
  streak,
  dot,
  type Curve,
  type Pair
} from './ink'
import { spike, chip, barbs } from './spurs'
import { camellia, redPetal } from './camellia'

const { PI, sin, cos, max, abs, sqrt, pow } = Math

export function rush(g: Pen, t: number) {
  const draw = ease(t / 0.33),
    tail = smooth((t - 0.26) / 0.74)
  g.globalAlpha *= smooth(t / 0.055) * (1 - smooth((t - 0.46) / 0.54))
  const point = (u: number, k: number): Pair => [-166 + 324 * u, 90 - 186 * u + k]
  const lances = []
  for (const [i, [offset, len, pad, thick, roll]] of [
    [0, 0.67, 0, 0.63, 0.54],
    [-37, 0.43, 0.23, 0.64, -0.48],
    [35, 0.35, 0.17, 0.53, 1.05]
  ].entries()) {
    const u = draw * (1 - pad) + tail * pad
    const back = max(0.004, u - len * (1 - tail))
    if (u < 0.01) continue
    const [x, y] = point(back, offset),
      [a, b] = point(u, offset)
    streak(g, ...point(tail * 0.92, offset), a, b, i ? 7 : 14, deep, 141 * i)
    streak(g, ...point(tail * 0.92, offset + 8), a, b + 6, i ? 1.8 : 3, red, 68)
    if (u > back) lances.push(spike(x, y, a, b, roll + 1.63 * t, 0.05, thick))
  }
  const rand = generator(327)
  for (let j = 0; j < 75; j++) {
    const u = rand(),
      h = (rand() - 0.5) * 127
    const [x, y] = point(u, h)
    if (u < tail || u > draw) continue
    dot(g, x, y, 0.45 + rand() * 4, j % 6 ? deep : red, rand() * 1.6, -0.54)
  }
  for (let i = 0; i < 6; i++) {
    const u = 0.18 + 0.105 * i
    const [x, y] = point(u, (i % 2 ? 1 : -1) * (23 + 18 * sin(i)))
    if (u < draw) lances.push(chip(x + t * 43, y, 6 + 0.5 * i, t * 1.9, i))
  }
  barbs(g, lances)
  const thread: Curve = (u) => [-157 + 300 * u, 95 - 193 * u + sin(u * 6.8 - t * 2) * 30]
  brush(g, thread, (u) => 2.55 * sin(PI * u), red, 78, tail, draw, false)
  for (const [u, k, r] of [
    [0.22, -74, 24],
    [0.46, 76, 32],
    [0.59, -68, 20],
    [0.77, 62, 26],
    [0.22, 40, 17]
  ]) {
    const [x, y] = point(u, k)
    redPetal(
      g,
      x + 54 * (t - 0.3),
      y + 41 * t,
      r * ease((draw - u) / 0.23),
      -0.35 + cos(5 * u) + t * 2,
      0.69
    )
  }
}

export function gate(g: Pen, t: number, leaving: boolean) {
  const reach = leaving ? smooth(t / 0.72) : ease(t / 0.37)
  const recoil = leaving ? 0 : smooth((t - 0.5) / 0.5)
  const fade = smooth(t / 0.09) * (1 - smooth((t - 0.61) / 0.39))
  const x = leaving ? 147 : -147
  if (fade === 0) return
  g.globalAlpha *= fade
  const power = reach - recoil
  const parts = []
  const impact = leaving ? ease((t - 0.14) / 0.5) : ease(t / 0.38)
  const origin = leaving ? 143 : -138
  shadow(g, origin, 0, 0, 41, 91, '#34573d37')
  if (leaving) {
    const retreat = smooth((t - 0.055) / 0.56)
    const hit = ease(t / 0.32)
    const split = ease((t - 0.15) / 0.36)
    const a = -122 + 259 * retreat
    const b = -17 + 159 * hit
    streak(g, -167, 46, 146, -8, 18, deep, 674, retreat, hit, 16)
    streak(g, -156, -17, 135, -3, 4.8, green, 316, retreat, hit, 27)
    streak(g, -119, 72, 142, -8, 2.9, red, 55, retreat, hit, 4)
    if (b > a + 5) parts.push(spike(a, 26 * (1 - retreat), b, -8, 0.49 + 0.45 * reach, 0.18, 0.86))
    for (let i = 0; i < 8; i++) {
      const ang = 1.75 + i * 0.39
      const length = split * (41 + 24 * abs(cos(i * 5)))
      streak(
        g,
        144,
        -8,
        144 + length * cos(ang),
        -8 + length * sin(ang),
        i % 3 ? 1.6 : 3.1,
        i % 2 ? red : deep,
        65 + i
      )
    }
  } else {
    for (let j = 0; j < 3; j++) {
      const y = [0, -36, 37][j]
      const p = max(0, ease((t - 0.052 * j) / 0.316) - recoil)
      const k = [240, 147, 111][j]
      const dx = origin + j * 11
      const end = dx + k * p
      const ey = y + [9, -21, 23][j] * p
      streak(g, x, y, end, ey, j ? 8 : 16, deep, 178 * j + 3, 0, 1, j * 3 - 2)
      streak(g, x, y + 6, end, ey + 6, 2.4, red, 21, 0, 1, 6)
      if (end - dx > 5)
        parts.push(
          spike(
            dx,
            y,
            end,
            ey,
            [0.46, -0.48, 0.8][j] + 0.56 * t,
            0.08 * (j - 1),
            [0.79, 0.77, 1][j]
          )
        )
    }
  }
  const rand = generator(leaving ? 918 : 488)
  const chips = leaving ? 27 : 9
  for (let i = 0; i < 91; i++) {
    const X = origin + (leaving ? -1 : 1) * pow(rand(), 1.41) * (leaving ? 222 : 143) * impact
    const Y = (rand() - 0.5) * 158 * (0.35 + 0.65 * impact)
    if (i < chips)
      parts.push(chip(X, Y, (5 + (leaving ? 17 : 9) * rand()) * impact, t * 5 + i * 0.2, i))
    else dot(g, X, Y, 0.3 + rand() ** 3 * 5, i % 4 ? deep : red, rand() * 1.6, -0.25 + rand() * 0.5)
  }
  barbs(g, parts)
  const flight: Curve = (u) => [
    -146 + 293 * u,
    leaving ? -55 + 60 * u + 26 * sin(7.9 * u - 2.2 * t) : 23 - 43 * u - 27 * sin(7.9 * u - 2.2 * t)
  ]
  brush(
    g,
    flight,
    (u) => 3.17 * sqrt(sin(u * PI)),
    red,
    17,
    leaving ? power * 0.7 : 0,
    leaving ? 1 : power,
    false
  )
  for (let j = 0; j < 6; j++) {
    const p = leaving ? clamp(0.11 + j * 0.105 + 0.46 * reach) : clamp(0.05 + j * 0.16) * power
    const X = -138 + 280 * p,
      Y = (j % 2 ? -1 : 1) * (32 + 32 * abs(cos(j * 3.95))) * (leaving ? 1 - 0.47 * reach : 1)
    redPetal(g, X, Y, 12 + 12 * rand(), (j % 2 ? -1 : 1) * 0.38 + t * 2, 0.67)
  }
}

export function orbit(g: Pen, t: number, angle: number, dwell: boolean) {
  const p = ease(t / 0.41),
    tail = dwell ? 0 : smooth((t - 0.54) / 0.46)
  const pulse = dwell ? 0.07 * sin(angle) : 0
  const r = (dwell ? 86 : 117) * (p + 0.2 * tail + pulse)
  const ring: Curve = (u) => [r * cos(u * tau), r * sin(u * tau)]
  g.globalAlpha *= smooth(t / 0.09) * (1 - tail)
  brush(g, ring, (u) => 2 + 5 * sin(u * PI), deep, 532, 0, p)
  brush(
    g,
    (u) => {
      const [x, y] = ring(u)
      return [x * 1.13, y * 1.13]
    },
    () => 1.96,
    red,
    84,
    0.08,
    p,
    false
  )
  const count = dwell ? 3 : 8,
    parts = []
  for (let j = 0; j < count; j++) {
    const a = (j * tau) / count + angle * (dwell ? 0.09 : 0.36)
    const b = a + (dwell ? 1.92 : 0.88)
    const rad = 0.77 * r
    parts.push(spike(cos(a) * rad, sin(a) * rad, cos(b) * r, sin(b) * r, 0.56 * sin(a), 0.22, 0.96))
    redPetal(g, cos(b) * r * 1.21, sin(b) * r * 1.21, 21, b, 0.8)
  }
  barbs(g, parts)
  if (dwell) camellia(g, 0, 0, p * 0.47, angle * 0.05, p, tail)
  thrown(g, p, 68, 46, 82, 145, 0.88)
}

export function wheel(g: Pen, phase: number) {
  g.rotate(PI / 2)
  const parts = []
  const spine: Curve = (u) => [51 * sin(u * 6.8 + phase), 127 - 255 * u]
  brush(g, spine, (u) => 19 * sin(PI * u), deep, 82)
  brush(
    g,
    (u) => [54 * sin(u * 6.8 + phase + 0.51), 127 - 255 * u],
    () => 2.6,
    red,
    23,
    0,
    1,
    false
  )
  for (let j = 0; j < 5; j++) {
    const u = j * 0.184
    const [x, y] = spine(u)
    const [a, b] = spine(u + 0.22)
    parts.push(spike(x, y, a, b - 26, 0.61 * cos(j + phase), 0.07, 1.08))
    redPetal(g, x - 24, y - 9, 19, -phase + j, 0.64)
  }
  barbs(g, parts)
  thrown(g, 1, 49, 61, 36, 131, 0.57)
}
