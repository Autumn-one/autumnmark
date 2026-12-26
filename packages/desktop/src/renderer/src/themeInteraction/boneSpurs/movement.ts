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
  mix,
  textureShadow,
  sparkle
} from './ink'
import { spike, chip, barbs, dart, fragment } from './spurs'
import { camellia, redPetal } from './camellia'

const { PI, sin, cos, max, min, abs, sqrt, pow, round } = Math

export function spear(g: Pen, t: number) {
  const thrust = ease(t / 0.334)
  const tail = smooth((t - 0.26) / 0.71)
  const fracture = smooth((t - 0.42) / 0.57)
  const fade = smooth(t / 0.057) * (1 - smooth((t - 0.57) / 0.43))
  if (fade <= 0) return
  g.save()
  g.globalAlpha *= fade
  const x = -166 + 188 * thrust + 38 * fracture
  const len = 253 * (1 - 0.29 * fracture)
  const deploy = thrust * 0.3 + 0.7
  const end = x + len * 0.495,
    back = x - len * 0.5
  const streakEnd = min(151, end)
  for (let j = 0; j < 7; j++) {
    const offset = [0, -31, 23, 6, 41, -47, 12][j]
    const target = streakEnd - [15, 41, 49, 72, 106, 123, 25][j]
    const source = -169 + tail * 146 + 5 * j
    if (target <= source) continue
    streak(
      g,
      source,
      offset,
      target,
      offset * 0.48,
      [19, 6, 5, 7, 1.9, 1.7, 2.1][j],
      [deep, green, green, red, red, deep, '#ac6930'][j],
      45 + j,
      0,
      1,
      -4 + j
    )
  }
  const wind: Curve = (u) => [mix(-160, 103, u) + 47 * tail, -8 + 31 * sin(u * 6.74 - t * 3.7)]
  brush(g, wind, (u) => 3.51 * sin(u * PI), red, 899, tail, 0.86, false)
  const rand = generator(197)
  for (let i = 0; i < 63; i++) {
    const u = rand()
    const d = (rand() - 0.5) * (142 - 62 * u)
    const X = -159 + u * 290 + 91 * tail
    if (X > end || X < -168 + tail * 117) continue
    dot(g, X, d, 1 + rand() * 6, i % 6 ? deep : red, rand() * 1.91, 0)
  }
  for (let i = 0; i < 13; i++) {
    const u = rand()
    const v = (i % 2 === 0 ? -1 : 1) * (21 + rand() * 32)
    const X = back - 51 + u * 202 + 54 * tail
    const a = -0.8 + 0.5 * sin(i * 6.2) + t * 5
    if (i % 3 === 0) redPetal(g, X, v, 14 + 10 * rand(), a, 0.77)
    else fragment(g, X, v, 7 + 12 * rand(), a, i)
  }
  g.save()
  g.globalAlpha *= 1 - fracture * 0.87
  shadow(g, x - 19, 3, 0, len * 0.61, 39, '#3f241594')
  textureShadow(g, 4, 2.2, '#241a0fc4')
  const idx = round(clamp(t * 1.6) * 5)
  dart(g, x, len, idx, deploy)
  g.restore()
  const ribbons: Curve = (u) => [
    x + len * (-0.42 + 0.65 * u) + 9 * cos(12 * u - t * 4),
    sin(12 * u - 4 * t) * (28 - 16 * u)
  ]
  for (let j = -1; j < 3; j++) {
    const l = (j * tau + t * 4 - PI / 2) / 12
    brush(g, ribbons, (u) => 3.2 * (1 - u), red, 11, max(l, 0.042), min(l + PI / 12, 1), false)
  }
  const flash = clamp(1 - abs(t - 0.33) / 0.16)
  sparkle(g, end - 8, 0, flash * 13, -0.2)
  if (fracture > 0) {
    for (let i = 0; i < 10; i++)
      fragment(
        g,
        end - 53 - 111 * rand() * fracture,
        (rand() - 0.5) * 155 * fracture,
        fracture * (17 + 8 * rand()),
        i * 0.64 + t * 9,
        i
      )
  }
  g.restore()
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

export function dwell(g: Pen, t: number, angle: number) {
  const p = ease(t / 0.41)
  const r = 86 * (p + 0.07 * sin(angle))
  const ring: Curve = (u) => [r * cos(u * tau), r * sin(u * tau)]
  g.globalAlpha *= smooth(t / 0.09)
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
  const count = 3,
    parts = []
  for (let j = 0; j < count; j++) {
    const a = (j * tau) / count + angle * 0.09
    const b = a + 1.92
    const rad = 0.77 * r
    parts.push(spike(cos(a) * rad, sin(a) * rad, cos(b) * r, sin(b) * r, 0.56 * sin(a), 0.22, 0.96))
    redPetal(g, cos(b) * r * 1.21, sin(b) * r * 1.21, 21, b, 0.8)
  }
  barbs(g, parts)
  camellia(g, 0, 0, p * 0.47, angle * 0.05, p)
  thrown(g, p, 68, 46, 82, 145, 0.88)
}
