import type { Point } from '../canvas'
import { unit as sat, ease as out, turn as tau, type Pen } from '../arcs/ink'
import {
  fire,
  gold,
  spot,
  halo,
  line,
  poly,
  flash,
  burst,
  ray,
  lightning,
  ribbon,
  silk,
  mix,
  ramp,
  smooth,
  rand,
  type Curve
} from './brush'
import { fog } from './textures'

const { sin, cos, pow, max, floor, PI: pi } = Math
export function crossing(c: Pen, inward: boolean, t: number) {
  const randEdge = rand(473)
  const open = smooth(0.03, 0.67, t)
  const lead = out(ramp(0.07, 0.64, t))
  const spark = sin(pi * t) ** 0.75
  const converge = smooth(0.02, 0.52, t)
  if (inward) {
    halo(c, 0, 0, 124, '#fca52d', 0.52, 1.14)
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(1, sign)
      const distance = 24 + open * (sign > 0 ? 90 : 116)
      const bend = sign > 0 ? -1 : 0.82
      fog(c, -14, distance * 0.83, 126, 152, 0.95 - 0.27 * open, -0.36 * bend)
      fog(c, -41, distance * 0.99, 113, 140, 0.74, -0.48)
      fog(c, 15, distance * 0.47, 96, 102, 0.46, -0.26, true)
      for (let i = 0; i < 6; i++) {
        const x = sin(i * 5.2) * 27 + 12 * sign - 21
        const y = distance * (i * 0.22 + 0.25)
        fog(c, x, y, 48 + randEdge() * 39, 64 + randEdge() * 40, 0.55, i * 0.5)
      }
      const guide = silk(46 * bend - 16, distance + 42, -94 * bend, distance, 35 * bend, 38, 2, 0)
      ribbon(
        c,
        guide,
        (u) => 6 * sin(pi * u) ** 0.7,
        ['#142438', '#495364', '#72614f', '#bc7236', '#fdc253'],
        419,
        0.78,
        0.93
      )
      for (let j = 0; j < 6; j++) {
        const s = randEdge()
        const arc = silk(
          -51 + j * 8 + 11 * sign,
          distance + 49 - j * 9,
          (s * 91 - 44) * bend,
          46 + distance * 0.42,
          -72 * s + 35,
          14,
          3,
          0
        )
        ribbon(c, arc, (u) => (j === 1 ? 3.2 : 1.03) * sin(pi * u), gold, 550 + j, 0.84, 0.63)
      }
      const plume = silk(-92, distance * 0.82, -32, distance + 57, -50, 3, 1, 0)
      ribbon(c, plume, (u) => 3.9 * sin(pi * u), gold, 777, 0.85, 0.64)
      lightning(
        c,
        -6,
        2,
        31 * bend - 13,
        distance + 49,
        2.75,
        315 + sign + floor(5 * t),
        2,
        gold,
        0.225
      )
      lightning(c, -19, 16, -76, 50 + 26 * sign, 1.72, 204 + sign, 1, fire, 0.21)
      for (let j = 0; j < 48; j++) {
        const k = (j * 0.618 + t * 0.77) % 1
        const [x, y] = guide(1 - k)
        const dx = (randEdge() - 0.5) * 57,
          dy = (randEdge() - 0.5) * 23
        const r = 0.52 + randEdge() ** 2 * 2.1
        spot(c, x + dx, y + dy, r, j % 3 === 0 ? fire[2] : gold[2 + (j % 3)], sin(pi * k))
        if (j % 16 === 0) flash(c, x + dx, y + dy, 10 * sin(pi * k))
      }
      c.restore()
    }
    const x = -69 + lead * 166
    const from = -135 + smooth(0.34, 0.88, t) * 226
    const light = silk(from, 22, -13, -22, 21, 11, x, 0)
    ribbon(c, light, (u) => 5.3 * sin(u * pi), gold, 536, 1, 0.75)
    halo(c, x * 0.33, 0, 164, '#ffbf2b', 0.86, 0.094)
    ray(
      c,
      Array.from({ length: 37 }, (_, i) => light(i / 36)),
      '#fffde4',
      3.1,
      0.98
    )
    burst(c, t * 1.48, 62, 152, 92, 0, 0.78, gold, 0.54)
    flash(c, x, 0, 31 * spark)
    flash(c, 0, 0, 80 * spark, 0.007)
    return
  }
  const threadLength = 153 * (1 - smooth(0.12, 0.79, t))
  const tail = -18 - 119 * open
  const heat = sin(pi * sat(t * 1.11)) ** 0.72
  fog(c, -7, 5, 94, 151, 0.57 * heat, -0.52)
  halo(c, 0, 0, 88, '#ff9e2b', 0.65 * heat)
  for (let j = 0; j < 8; j++) {
    const a = j * 1.79
    const wave = sin(a + t * 3)
    const curve = silk(
      threadLength,
      14 * wave,
      threadLength * 0.52,
      48 * wave,
      -4,
      0,
      tail * (0.5 + 0.5 * randEdge()),
      -38 + 95 * wave
    )
    ribbon(
      c,
      curve,
      (u) => (j === 1 ? 9 : 2.5) * sin(pi * u),
      j === 1 ? fire : gold,
      370 + j,
      0.78 * (1 - t * 0.69),
      0.57
    )
  }
  for (let i = 0; i < 151; i++) {
    const u = sat((t - randEdge() * 0.4) * 1.62)
    const rad = 24 + randEdge() * 151
    const a = (randEdge() - 0.5) * 2.92
    const r = rad * (1 - (1 - u) ** 1.74)
    const x = -cos(a) * r - 12 * sin(pi * u) * sin(9 * a)
    const y = sin(a) * r + 29 * pow(u, 2)
    const size = (0.7 + randEdge() ** 3 * 3.8) * sin(pi * u) ** 0.55
    if (size < 0.08) continue
    c.save()
    c.translate(x, y)
    c.rotate(-a + u * (i % 3 === 1 ? 4.7 : 1))
    c.globalAlpha *= smooth(0.97, 0.61, u)
    if (i % 6 === 0) halo(c, 0, 0, 4 * size, '#ff9e1b', 0.68)
    const color = i % 6 === 1 ? '#ba2d19' : gold[i % 4]
    poly(
      c,
      [
        [-size * 2, 0],
        [size * 0.44, -size * 0.89],
        [size * 1.9, 0],
        [size * 0.46, size * 0.68]
      ],
      color
    )
    poly(
      c,
      [
        [-size * 2, 0],
        [size * 0.44, -size * 0.89],
        [size * 1.85, 0]
      ],
      '#ffe89b',
      0.74
    )
    if (i % 23 === 0) flash(c, 0, 0, 12)
    c.restore()
  }
  flash(c, -12 * converge, 0, 54 * heat, -0.13)
}
export function lightThread(c: Pen, points: Point[], fat = 1) {
  if (points.length < 2) return
  c.save()
  for (let i = 1; i < points.length; i++) {
    const { x, y } = points[i],
      { x: u, y: v } = points[i - 1]
    const p = i / (points.length - 1),
      strength = sin(p * pi * 0.87) ** 0.88
    const size = (0.48 + strength * 1.55) * fat
    line(
      c,
      [
        [u, v],
        [x, y]
      ],
      '#e59622',
      size * 3,
      0.15 * strength
    )
    line(
      c,
      [
        [u, v],
        [x, y]
      ],
      '#b97413',
      size,
      0.79 * strength
    )
    line(
      c,
      [
        [u, v],
        [x, y]
      ],
      '#fff1ab',
      size * 0.49,
      0.99 * strength
    )
    const offset = (k: number) => sin(k * 8) * sin(pi * k) * 6.7 * fat
    line(
      c,
      [
        [u, v + offset((i - 1) / (points.length - 1))],
        [x, y + offset(p)]
      ],
      '#ce4020',
      0.55 * fat,
      0.71 * strength
    )
    if (i % 4 === 1) spot(c, x, y + sin(i * 2) * 5.5 * fat, 0.89 * fat, '#df801d', strength)
  }
  const end = points[points.length - 1]
  flash(c, end.x, end.y, 10 * fat, -0.23)
  c.restore()
}
export function soulFire(c: Pen, t: number, shield = false) {
  const q = out(t * 1.8)
  const a = sin(t * tau)
  c.save()
  c.translate(0, a * 6)
  halo(c, 0, -3, 83, '#ffa537', 0.48)
  for (let j = 0; j < 7; j++) {
    const v = sin(j * 2.17 + t * tau),
      s = j % 2 ? -1 : 1
    const f = silk(
      -4,
      38,
      s * (44 + 14 * v),
      25,
      3 + s * 11,
      -42 + 25 * v,
      s * (13 + 25 * v),
      -60 - a * 13 + 16 * v
    )
    ribbon(
      c,
      f,
      (k) => pow(sin(k * pi), 0.93) * (j > 3 ? 2 : 10),
      j % 3 ? gold : fire,
      820 + j,
      0.81,
      0.46
    )
  }
  const seed = rand(77)
  for (let j = 0; j < 38; j++) {
    const step = (seed() + t) % 1
    const x = (seed() - 0.5) * 105 + 13 * sin(step * 7)
    spot(c, x, 60 - 155 * step, seed() * 2, fire[2 + (j % 3)], sin(pi * step))
  }
  halo(c, 0, 7, 36, '#ffc32b', 0.78)
  spot(c, 0, 9, 20, '#f68415', 0.88)
  halo(c, 0, 6, 20, '#fff6d8', 1, 1.38, 0, 'lighter')
  flash(c, 0, 7, 32 + 5 * a)
  c.restore()
  if (shield) {
    c.save()
    c.scale(0.72 + 0.28 * q, 0.72 + 0.28 * q)
    for (let i = 0; i < 2; i++) {
      const g: Curve = (k) => [86 * cos(i * pi + k * 2.64 + t), 86 * sin(i * pi + k * 2.64 + t)]
      ribbon(c, g, (k) => 6 * sin(k * pi), gold, 51 + i, 0.95, 0.97)
      const f = silk(-106, 18, 32, -1, 71, 14, 107, -54)
      ribbon(c, f, (k) => 3 * sin(k * pi), gold, 71 + i, 0.9, 0.6)
      c.rotate(pi)
    }
    c.restore()
  }
}
export function blades(c: Pen, t: number) {
  const q = out(t * 1.8)
  for (const j of [-1, 1]) {
    c.save()
    c.rotate(-pi / 2 + j * 0.64)
    const pos = q * 255 - 128
    ribbon(
      c,
      silk(-127, -4, -66, 15, 56, 20, pos, -29),
      (u) => sin(pi * u) * 7,
      j > 0 ? fire : gold,
      87 + j
    )
    line(
      c,
      [
        [-108, 4],
        [8, 8],
        [pos, -29]
      ],
      '#fff8cf',
      1.8
    )
    c.restore()
  }
  burst(c, t, 48, 93)
  flash(c, 0, 6, 62, -0.14)
}
export function flick(c: Pen, t: number) {
  const flight = smooth(0, 0.63, t)
  const end = -111 + 217 * flight
  const start = mix(-147, end - 5, smooth(0.36, 0.87, t))
  c.save()

  const f = silk(start, -12, mix(start, end, 0.32), 53, mix(start, end, 0.75), -19, end, 0)
  ribbon(c, f, (k) => 12 * sin(pi * k) * flight, fire, 533, 0.92, 1.05)
  for (let j = 0; j < 5; j++) {
    const path = []
    for (let k = 0; k < 28; k++) {
      const [x, y] = f(k / 27)
      path.push([x, y + (4 - j) * 9 * sin((pi * k) / 27)])
    }
    ray(c, path, gold[j], 2.9)
  }
  c.translate(end, 0)
  burst(c, max(0, (t - 0.4) * 1.87), 78, 89, 46, pi, 2.8, gold, 0.75)
  flash(c, 0, 0, 37)
  c.restore()
}
export function wind(c: Pen, t: number) {
  const q = out(t * 1.8)
  const start = -147 + 70 * smooth(0.6, 1, t)
  const end = -126 + 266 * q
  const wind = silk(start, 33, -61, -96, 18, 83, end, -27)
  for (const side of [-1, 1]) fog(c, side * 90 * q, -8 * side, 177, 79, 0.49, -0.25)
  ribbon(c, wind, (k) => 11 * pow(sin(k * pi), 0.73), gold, 104)
  for (let i = 0; i < 4; i++) {
    const f = silk(start, 30 + i * 6, -96, -56 - i * 16, 19, 69 + i * 11, end, -11 - i * 8)
    ribbon(c, f, (k) => sin(k * pi) * 1.5, gold, 40 + i, 0.78, 0.36)
  }
  burst(c, t, 56, 163, 92, 0.05, tau, gold, 0.25)
  flash(c, ...wind(0.89), 24)
}
