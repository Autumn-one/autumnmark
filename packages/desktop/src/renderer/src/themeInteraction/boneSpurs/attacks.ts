import { unit as clamp, ease, turn as tau, type Pen } from '../arcs/ink'
import {
  brush,
  mix,
  deep,
  green,
  red,
  light,
  smooth,
  thrown,
  scars,
  shadow,
  place,
  haze,
  streak,
  dot,
  type Curve,
  type Pair
} from './ink'
import { spike, fragments, barbs } from './spurs'
import { camellia, blade, falling, redPetal } from './camellia'

const { PI, sin, cos, max, min } = Math

export function flourish(g: Pen, t: number) {
  const fade = smooth(t * 21) * (1 - smooth((t - 0.61) / 0.39))
  if (!fade) return
  g.globalAlpha *= fade
  const blast = ease(t / 0.38)
  const drift = smooth((t - 0.47) / 0.53)
  const flower = ease((t - 0.19) / 0.29)
  const inkArc: Curve = (u) => {
    const a = 2.54 + 4.57 * u + 0.34 * (1 - blast) - 0.33 * drift
    const rad = (111 + 19 * cos(2.67 * a) + 17 * u) * blast
    return [rad * cos(a), rad * sin(a) * 0.84]
  }
  haze(g, 0, 21, 141, '#b9a56c46')
  brush(g, inkArc, (u) => 18 * sin(PI * u) ** 0.63 * (1 + 0.71 * sin(u * 13)), deep, 57, 0, blast)
  brush(
    g,
    (u) => {
      const [x, y] = inkArc(u)
      return [x * 1.13, y * 1.1]
    },
    (u) => 5 * sin(PI * u),
    green,
    31,
    0.12,
    0.77 * blast
  )
  brush(
    g,
    (u) => {
      const [x, y] = inkArc(u)
      return [x * 1.24, y * 1.19]
    },
    (u) => 2.4 * sin(PI * u),
    red,
    52,
    0,
    0.62 * blast,
    false
  )
  thrown(g, blast + 0.12 * drift, 762, 103, 65, 165, 0.98)
  thrown(g, blast, 769, 49, 65, 182, 1, -0.82, 0.66)
  scars(g, -5, 82, 121 * blast, 132)
  streak(g, -156, 121, 141, 46, 17, deep, 4, 0, blast, 14)
  streak(g, -109, 133, 138, -143, 8, green, 57, 0, blast)
  const list = fragments(16, ease((t - 0.15) / 0.49), 178, 161, 10)
  const roots = [
    [56, 52, -106, -88, 0.45, 0.23, 0.95],
    [-107, 69, -55, -73, -0.82, 0.17, 0.87],
    [39, 66, 146, -40, -0.21, 0.35, 0.95],
    [17, 81, -6, -125, 0.43, 0.31, 0.87],
    [-56, 90, 93, -157, 0.51, -0.19, 0.94],
    [-85, 110, 133, 8, -0.43, 0.22, 0.68]
  ]
  for (const [i, [x, y, bx, by, a, b, w]] of roots.entries()) {
    const p = ease((t - 0.013 * i) / (0.194 + i * 0.013))
    if (!p) continue
    const dx = bx - x,
      dy = by - y
    const u = x + dx * (p + drift * 0.095),
      v = y + dy * (p + drift * 0.095)
    streak(g, x - 4, y, u - 5, v, 4.1, deep, i * 412, 0, p)
    list.push(
      spike(
        x + dx * drift * 0.19,
        y + dy * drift * 0.19,
        u,
        v,
        a + 0.73 * (1 - p) - drift * 0.51,
        b,
        w
      )
    )
  }
  barbs(g, list)
  const thread: Curve = (u) => [-157 + 318 * u, 100 - 140 * u + 37 * sin(6.4 * u + 0.1 - t * 0.62)]
  brush(g, thread, (u) => 3.15 * sin(PI * u), red, 78, 0, blast, false)
  brush(
    g,
    (u) => {
      const [x, y] = thread(u)
      return [x, y + 11 * cos(u * 11)]
    },
    (u) => 1.15 * sin(PI * u),
    light,
    83,
    0.12,
    blast,
    false
  )
  place(g, -39, 67, -0.14, flower, flower, () => {
    blade(g, -10, 7, 70, -2.79, 0.75)
    blade(g, 14, 5, 70, 0.13, 0.83)
    blade(g, 0, 5, 62, 1.05, 0.57)
    shadow(g, 0, 5, 0, 62, 46, '#112c24d4')
    camellia(g, 0, 0, 0.59, -0.13 - 0.21 * drift, flower, drift)
  })
  falling(
    g,
    [
      [-135, -54, 24, -1.3, 1],
      [-47, -121, 26, 0.3, 1],
      [120, -109, 29, -0.54, 0.8],
      [141, -67, 21, 0.9, -1],
      [119, 80, 25, 1.4, 1],
      [19, 128, 32, -0.6, 0.91],
      [-117, 125, 25, 0.55, 0.74],
      [-143, 40, 19, -1, 0.9],
      [60, 43, 22, -1.2, -1],
      [68, -75, 18, 0.9, 1]
    ],
    ease((t - 0.126) / 0.46) + drift * 0.41,
    0.8
  )
}

export function coil(g: Pen, power: number, clock: number, release = -1) {
  const r = max(0, release),
    pulse = sin(clock / 147)
  const p = clamp(power),
    fire = ease(r / 0.27),
    travel = smooth(r / 0.42)
  const fade = clamp(clock / 88) * (1 - smooth((r - 0.49) / 0.51))
  if (!fade) return
  g.globalAlpha *= fade
  const scale = 0.4 + 0.6 * ease(p) + 0.026 * pulse
  const a = 0.63 + (0.34 - 0.34 * p) + fire * 0.26
  const x = sin(a),
    y = -cos(a)
  const s = scale * (1 - 0.12 * fire)
  const pos = (u: number, v: number): Pair => [x * u - y * v, y * u + x * v]
  const lineAt = (
    o: number,
    h: number,
    k: number,
    c: string,
    w: number,
    low: number,
    high: number
  ) => streak(g, ...pos(o, k), ...pos(h, k), w, c, 724, low, high)
  haze(g, 0, 0, 117 * s, '#d7a36b74')
  thrown(g, 1.23 - 0.32 * p + 0.52 * fire, 16, 47, 70, 149, 0.85)
  lineAt(-151, 131, -5, deep, 14, 0.15 * smooth(r * 4), ease(p * 2.8 + 0.09))
  lineAt(-146, 105, 36, green, 3, 0, ease(p * 2.3 + 0.2))
  lineAt(-143, 111, -29, deep, 5.5, 0, ease(p * 2))
  const phase = (clock * 0.006) % tau
  const orbit: Curve = (u) => {
    const b = 2.35 * tau * u + phase
    const rad = 78 - 36 * p + 8 * sin(u * 8 + phase) + fire * 39
    return pos((-127 + 240 * u) * s + cos(b) * rad * 0.38, sin(b) * rad)
  }
  const binding = 1 - smooth((r - 0.04) / 0.3)
  brush(g, orbit, (u) => 2.83 * sin(PI * u) ** 0.45, red, 76, 1 - binding, 1, false)
  const collection = fragments(9, 0.89 - 0.39 * p + 0.62 * fire, 323)
  const base = -118 * s + fire * 37 + travel * 168
  const tip = 143 * s + fire * 45 + travel * 46
  if (base < tip - 1) {
    collection.push(
      spike(
        ...pos(base, 0),
        ...pos(tip, 0),
        0.3 + 0.46 * sin(clock / 397) - 0.69 * fire,
        -0.26 + 0.11 * p,
        1.08 - 0.28 * fire
      )
    )
  }
  barbs(g, collection, 1 - smooth(r / 0.41))
  for (let j = -2; j < 5; j++) {
    const left = (tau * j - phase - PI / 2) / (tau * 2.35)
    const u0 = max(1 - binding, left),
      u1 = min(1, left + 0.5 / 2.35)
    if (u0 >= u1) continue
    brush(g, orbit, (u) => 3.7 * sin(PI * u) ** 0.45, '#9e1d15', 93, u0, u1, false)
    brush(
      g,
      (u) => {
        const point = orbit(u)
        return [point[0], point[1] - 1]
      },
      (u) => 1.08 * sin(PI * u),
      light,
      33,
      u0,
      u1,
      false
    )
  }
  for (let i = 0; i < 6; i++) {
    const u = (i * 0.17 + 0.52 + clock / 3400) % 1,
      b = u * tau
    const radius = 121 - 20 * p + 72 * fire
    redPetal(g, cos(b) * radius, sin(b) * radius, 15 + 10 * sin(i * 4.1), b + 0.83, 0.72)
  }
  if (release < 0) return
  const slash = ease(r / 0.21),
    end = smooth((r - 0.24) / 0.64)
  const launch = (u: number, v: number): Pair => [mix(-165, 170, u), mix(117, -134, u) + v]
  for (const [k, c, w] of [
    [0, deep, 29],
    [-17, green, 7],
    [13, red, 4],
    [1, '#fcf3d9', 4]
  ] as const) {
    streak(g, ...launch(0, k), ...launch(1, k), w, c, k * 921 + 41, end, slash)
  }
  const chips = fragments(17, ease(r / 0.47), 784, 162)
  for (let i = 0; i < 2; i++) {
    const u = clamp(1.1 * slash - 0.13 * i - 0.09)
    const low = clamp(u - 0.44 + 0.34 * end)
    if (low < u)
      chips.push(
        spike(...launch(low, i * 44 - 24), ...launch(u, i * 44 - 24), 0.56 + i * 0.52, 0.3, 0.72)
      )
  }
  barbs(g, chips)
  thrown(g, ease(r / 0.36), 761, 72, 30, 159, 1, -0.67, 1.21)
  thrown(g, ease(r / 0.36), 844, 38, 28, 165, 1, 2.4, 1.12)
}

export function clicks(g: Pen, t: number, kind: 'spikes' | 'forest' | 'context' | 'combo') {
  const p = ease(t * 3.3),
    tail = smooth((t - 0.53) / 0.47)
  g.globalAlpha *= smooth(t / 0.07) * (1 - tail)
  const parts = []
  if (kind === 'spikes') {
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7 + t * 0.42
      const r = 23 + 24 * tail
      const far = r + 90 * p
      parts.push(
        spike(cos(a) * r, sin(a) * r, cos(a) * far, sin(a) * far, 0.51 * sin(j), 0.16, 0.97)
      )
      redPetal(g, cos(a + 0.32) * far * 0.76, sin(a + 0.32) * far * 0.76, 22, a + 0.21, 0.74)
    }
    camellia(g, 0, 0, 0.32 * p, 0.31, p, tail)
  } else if (kind === 'forest') {
    dot(g, 25, -47 * p, 36 * p, '#b83b2abf')
    scars(g, 0, 64, 116 * p, 243)
    for (const [j, [x, y, b, c]] of [
      [-104, 66, -144, -10],
      [38, 59, -16, -97],
      [93, 73, 129, -32],
      [-38, 71, -67, -72],
      [-49, 68, 76, -115],
      [46, 63, 92, -7]
    ].entries()) {
      const k = ease((t - 0.036 * j) * 3.7)
      parts.push(spike(x, y, mix(x, b, k), mix(y, c, k), sin(j * 7) * 0.65, 0.18, 0.75))
    }
    streak(g, -146, 82, 141, 52, 7, deep, 346, 0, p)
  } else if (kind === 'context') {
    for (let j = 0; j < 4; j++) {
      const v = j % 2 === 0 ? 1 : -1
      const y = j < 2 ? -50 : 49
      const x = v * 111
      parts.push(spike(x, y, x - v * 156 * p, y + v * 49 * p, 0.43, 0.2, 0.94))
      streak(g, x, y + 9, x - v * 164 * p, y + v * 49 * p, 4, red, 52)
    }
  } else {
    for (let j = 0; j < 3; j++) {
      const k = ease((t - j * 0.115) / 0.19)
      if (k === 0) continue
      const y = (j - 1) * 39,
        x = j % 2 === 0 ? -1 : 1
      const a = 125 * x,
        b = -119 * x
      streak(g, a, y + 76, b, y - 68, 13, deep, 221, 0, k)
      streak(g, a, y + 93, b, y - 55, 3, red, 56, 0, k)
      parts.push(
        spike(
          a * 0.7,
          y + 47,
          mix(a * 0.7, b, k),
          mix(y + 47, y - 68, k),
          0.43 - 0.59 * j,
          0.1,
          0.57
        )
      )
    }
  }
  thrown(g, p, 75, 63, 49, 147, 0.81)
  barbs(g, parts)
}
