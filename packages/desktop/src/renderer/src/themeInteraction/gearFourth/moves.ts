import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { transformation } from './transformation'
import {
  PI,
  tau,
  clamp,
  range,
  ease,
  smooth,
  windowed,
  rnd,
  polar,
  ink,
  deep,
  red,
  ruby,
  gold,
  hot,
  silk,
  white,
  painter
} from './ink'

export const moves = {
  click: { name: '猿王枪', duration: 980 },
  context: { name: '大蛇炮', duration: 1460 },
  charge: { name: '大猿王枪', duration: 3220 },
  middle: { name: '四档变身', duration: 3280 },
  bazooka: { name: '狮子火箭炮', duration: 1540 },
  circle: { name: '黑曼巴', duration: 2270 },
  hover: { name: '蒸汽尾迹', duration: 1900 },
  arrival: { name: '四档', duration: 1830 },
  departure: { name: '解除四档', duration: 1510 },
  combo: { name: '猿群鸦炮', duration: 1710 },
  double: { name: '双重大蛇炮', duration: 1390 },
  flick: { name: '喷射大蛇炮', duration: 1040 },
  wheel: { name: '弹跳推进', duration: 1150 },
  dwell: { name: '武装色', duration: 1740 },
  stroke: { name: '蛇行', duration: 1880 },
  cobra: { name: '王蛇', duration: 2170 },
  reward: { name: '坦克反弹', duration: 1440 },
  selection: { name: '霸气缠绕', duration: 2080 },
  type: { name: '火星', duration: 1400 },
  save: { name: '落印', duration: 1600 },
  chapter: { name: '裂空', duration: 1140 }
}
export type Move = keyof typeof moves
const impacts: Partial<Record<Move, number>> = {
  click: 0.28,
  context: 0.48,
  charge: 0.589,
  bazooka: 0.37,
  circle: 0.65,
  combo: 0.65,
  double: 0.48,
  flick: 0.48,
  cobra: 0.53,
  reward: 0.38
}
interface Options {
  stage?: boolean
  dir?: number
  power?: number
  angle?: number
  phase?: number
  charge?: number
  points?: (Point & { life: number })[]
}

// All coordinates below are local to the strike. The caller chooses the scale in CSS pixels.
export function playFrame(
  c: Pen,
  id: Move,
  time: number,
  x0: number,
  y0: number,
  scale: number,
  width: number,
  height: number,
  opts: Options = {}
) {
  const art = painter(c)
  const {
    at,
    end,
    shape,
    fill,
    oval,
    lance,
    light,
    poly,
    burst,
    rays,
    vapor,
    wave,
    steamRing,
    crescent,
    arcBolt,
    tube,
    punch,
    palm,
    strike,
    word,
    brush
  } = art
  const t = clamp(time),
    dir = opts.dir || 1,
    pow = opts.power ?? 1
  const W = width / scale,
    H = height / scale
  const step = Math.floor(t * 13)
  const stage = opts.stage
  at(x0, y0, 0, scale)
  if (id === 'middle') {
    transformation(c, art, t, W, H)
    end()
    return
  }
  const impactAt = impacts[id]
  if (impactAt != null && t > impactAt) {
    const kick = (1 - range(t, impactAt, impactAt + 0.16)) ** 3 * (id === 'charge' ? 31 : 14)
    c.translate(kick * Math.sin(t * 149), kick * Math.cos(t * 204))
  }
  function shade(n: number, col = deep) {
    at(0, 0, 0, 1, n * (stage ? 1 : 0.88))
    fill(-W, -H, W * 2, H * 2, col)
    end()
  }
  const caption = (a = 0.25, b = 0.8, size = 74, x = -247, y = 149) => {
    if (!stage) return
    const k = windowed(t, a - 0.1, a, b, b + 0.13)
    if (k === 0) return
    word(moves[id].name, x + 44 * (1 - k), y, size * (1 + 0.21 * (1 - k)), k)
  }
  function recoil(u: number, az = 0, sz = 1, flip = 1) {
    if (u < 0 || u >= 1) return
    const z = smooth(range(u, 0.15, 0.31)),
      out = ease(range(u, 0.46, 1))
    const k = windowed(u, 0, 0.065, 0.52, 0.87)
    at(0, 0, az, sz * flip, 1, sz)
    if (u >= 0.28) strike((u - 0.28) / 0.72, 453, 1.1, 28)
    const x = -((1 - z) * (165 + 64 * ease(u * 6)) + out * 574)
    const y = out * 166
    at(0, 0, 0, 1, k)
    const start = stage ? 780 : Math.max(780, W * 1.24)
    tube([-start, start * 0.147, x, y], 112 + z * 32)
    for (let i = 0; i < 4; i++) {
      const q = 1 - i * 0.15
      at(x - (70 + i * (24 + z * 55)), y + 9 * i, -0.11, 1)
      wave(96 * q * (1 + z * 0.54), 0.37, 1.65, 13 * q, i % 2 ? red : silk)
      end()
    }
    if (u > 0.16 && u < 0.42) {
      for (let i = 3; i > 0; i--) punch(x - i * 49, y + 5 * i, -0.15, 1.18 - i * 0.12, z, 0.19)
    }
    punch(x, y, -0.16, 1.03 + z * 0.59 + 0.055 * Math.sin(u * 53) * (1 - out), z)
    end()
    if (u > 0.28 && u < 0.93) {
      const v = range(u, 0.28, 0.93)
      steamRing(v, 181 + 164 * ease(v), 0.86 * (1 - v), 4)
    }
    end()
  }
  function snake(u: number, flip: number, dy = 0, pair = false) {
    const travel = ease(range(u, 0, 0.83)) * 0.24 + 0.76 * range(u, 0, 0.49) ** 1.26
    const z = clamp(travel + range(u, 0.49, 0.56) * 0.1)
    const pts =
      id === 'flick'
        ? [-931, 202, -462, -86, -371, 94, -149, -41, -41, dy]
        : [-908, 70, -398, -165, -296, 147, -144, -91, -41, dy]
    if (!stage) pts[0] = -Math.max(952, W * 1.1)
    at(0, 0, -0.07, flip, windowed(u, 0, 0.06, 0.62, 0.9), 1)
    for (let i = 1; i < 4; i++) {
      const f = i / 4
      if (f >= z) continue
      const x = pts[2 * i],
        y = pts[2 * i + 1]
      const k = clamp((z - f) * 1.85 + 0.08 + range(u, 0.52, 0.98))
      at(x, y, 0, 1, 1 - k * 0.97)
      wave(62 + 77 * k, 0.48, i % 2 ? -0.33 : 0.2, 14, white)
      vapor(-19, 0, i % 2 ? -2.22 : 2.8, 0.65 + u * 0.26, k, 1 - k)
      arcBolt(i % 2 ? -1.4 : 1.34, 170, 8, i + step)
      burst(k, 193, 28, 11 * i)
      end()
    }
    const spread = pair ? 42 : 59
    const [x, y] = tube(pts, spread + 0.48 * spread * z, z, range(u, 0.59, 0.88))
    const a = [-0.44, 1.16, -1.05, 0.31][Math.min(3, Math.floor(z * 4))]
    punch(x, y, a * 0.83, 0.34 + z ** 3 * (pair ? 0.56 : 0.94), z)
    end()
  }
  if (id === 'click') {
    shade(0.51 * windowed(t, 0, 0.16, 0.38, 0.79))
    if (stage) rays(t, 426, 94, 2, windowed(t, 0.08, 0.21, 0.42, 0.91))
    recoil(t, -0.28)
    caption(0.36, 0.64)
  }
  if (id === 'context' || id === 'double' || id === 'flick') {
    const pair = id === 'double'
    shade(0.68 * windowed(t, 0, 0.19, 0.57, 0.93))
    rays(t, 449, 122, 12, windowed(t, 0.21, 0.52, 0.56, 0.87))
    at(0, 0, opts.angle || 0)
    if (t >= 0.48) strike((t - 0.48) / 0.52, pair ? 415 : 355, 1.15)
    if (pair) snake(t, -1, -58, true)
    snake(t, 1, pair ? 45 : 0, pair)
    end()
    caption(0.53, 0.79, 68, 196, 168)
  }
  if (id === 'charge') {
    const q = opts.charge ?? (stage || opts.power === undefined ? clamp(t / 0.46) : pow),
      a = opts.phase ?? t * 10
    const impact = range(t, 0.46, 1),
      j = range(impact, 0, 0.284)
    const z = smooth(j),
      out = ease(range(impact, 0.43, 0.87)),
      k = 1 - out
    shade((0.21 + 0.67 * q) * windowed(t, 0, 0.08, 0.74, 0.98))
    at(0, 0, -0.31, 0.72 + pow * 0.28)
    rays(0.48 - q * 0.35, 487, 171, 21, 0.94 * windowed(t, 0, 0.3, 0.72, 0.98))
    light(0, 0, 512, red, 0.21 + 0.31 * q)
    if (impact > 0.225) {
      const u = range(impact, 0.225, 1)
      if (u < 0.36) shade(0.33 * (1 - u / 0.36), '#ff4617')
      strike(u, 615, 1.95, 73)
      steamRing(0.27 + u, 0.44 * 590 + ease(u) * 207, (1 - u) * 0.9, 8)
    }
    at((1 - z) * (-q * 73) + Math.sin(a * 32) * q * 2 - out * 577, out * 133, 0, 1, k)
    tube([stage ? -1060 : -Math.max(1060, W * 1.25), 120, 0, 0], 199 + 112 * z)
    for (let i = 0; i < 4; i++) {
      const u = range(q, i * 0.23, i * 0.23 + 0.3)
      at(-110 - i * (92 - u * 64 + z * 63), 12 + i * 4, 0, 1, 0.34 + 0.66 * u)
      wave(139 + i * 13 + z * 35 + u * 24, 0.48, PI / 2, 18 + 11 * u, i % 2 ? white : red)
      end()
    }
    for (let i = 0; i < 7; i++)
      arcBolt(a * 0.24 + (i * tau) / 7, 245 + q * 175, (5 + q * 9) * k, i + Math.floor(a * 4))
    punch(0, 0, -0.06, 1.33 + q * 0.42 + z * 1.16, 1 - q + z * q)
    end()
    end()
    if (impact < 0.23) {
      for (let i = 0; i < 4; i++) {
        const p = clamp((q - 0.23 * i) * 4)
        crescent(207 + 6 * Math.sin(a * 4), 1, (i * PI) / 2 + a * 0.14, 1.46, 5, '#652330')
        crescent(
          207 + 6 * Math.sin(a * 4),
          1,
          (i * PI) / 2 + a * 0.14,
          1.46 * p,
          9,
          p === 1 ? hot : red
        )
      }
      steamRing(a * 0.17, 235 + 35 * (1 - q), 0.9, 5)
      for (let i = 0; i < 55; i++) {
        const b = rnd(i + 8) * tau,
          d = 1 - ((rnd(i) + a * 0.68) % 1)
        lance(...polar(b, 178 + d * d * 457), b + PI, d * 86, 4 * d, i % 2 ? hot : red)
      }
      word(q >= 0.999 ? '蓄满' : Math.floor(q * 100) + '%', 5, 254, 49, 1, -0.04, hot)
    }
    caption(0.64, 0.847, 79, 185, 228)
  }
  if (id === 'bazooka') {
    const punchTime = smooth(range(t, 0.21, 0.4)),
      u = range(t, 0.37, 1)
    shade(0.69 * windowed(t, 0, 0.23, 0.49, 0.9))
    rays(t, 520, 111, 61, windowed(t, 0.12, 0.27, 0.47, 0.88))
    if (u > 0) {
      strike(u, 510, 1.3)
      wave(102 + 480 * ease(u), 0.63, -0.14, 19 * (1 - u), gold)
    }
    const retreat = ease(range(t, 0.55, 0.85))
    const spread = 391 - 200 * punchTime + 247 * retreat
    if (t > 0.38) wave(169 + ease(u) * 449, 0.45, -0.13, 18 * (1 - u), silk)
    for (const s of [-1, 1]) {
      at(spread * s, 38 - 63 * punchTime + 166 * retreat, 0, s, windowed(t, 0, 0.17, 0.54, 0.81), 1)
      for (let i = 0; i < 3; i++) {
        at(32 + i * 15, 135 + i * 41, 0.28, 1)
        wave(146 + i * 21, 0.35, 0, 15 - i * 3, i === 1 ? red : silk)
        end()
      }
      if (t > 0.29) {
        const u = range(t, 0.29, 0.76)
        at(0, 30, 0, 1, 1 - u)
        wave(165 + ease(u) * 166, 0.88, 0.19, 14, gold)
        arcBolt(-1.25, 214 + u * 144, 9, step)
        end()
      }
      end()
    }
    for (const s of [-1, 1]) {
      at(spread * s, 38 - 63 * punchTime + 166 * retreat, 0, s, windowed(t, 0, 0.17, 0.54, 0.81), 1)
      palm(punchTime, retreat, Math.max(642, H * 1.4))
      if (t > 0.41) {
        const k = range(t, 0.41, 0.8)
        at(7, 49, 0, 1, 1 - k)
        crescent(171 + 211 * k, 0.77, -0.52 + k, 2.54, 8 * (1 - k), white)
        burst(k, 274, 37, 25, -1.39, 3.6)
        end()
      }
      end()
    }
    light(0, 54, 111, '#ff7418', windowed(t, 0.29, 0.38, 0.43, 0.56))
    caption(0.44, 0.69, 62, -24, 231)
  }
  if (id === 'circle' || id === 'combo') {
    const spin = id === 'circle'
    shade(0.81 * windowed(t, 0, 0.17, 0.72, 0.98))
    rays(t, 530, 112, 77, 0.84 * windowed(t, 0.18, 0.35, 0.71, 0.95))
    const n = spin ? 14 : 6
    if (spin) {
      at(0, 0, dir * t * 2, 1, windowed(t, 0, 0.15, 0.65, 0.88))
      for (let i = 0; i < 8; i++)
        crescent(
          252 + i * 18,
          0.93,
          i * 0.84,
          dir * (1.42 + rnd(i)),
          i % 3 ? 8 : 23,
          [red, ink, white, gold][i % 4],
          i
        )
      steamRing(t, 308, 0.88, 7, dir)
      end()
    }
    for (let i = 0; i < n; i++) {
      const u = (t - (0.52 * i) / (n - 1)) / 0.43
      if (u <= 0 || u >= 1) continue
      const a = spin
        ? dir * ((tau * i) / 7 + 0.37 + 0.24 * Math.floor(i / 7))
        : i % 2
          ? PI + 0.77 - i * 0.26
          : -0.57 + i * 0.26
      at(0, 0, a, 1, windowed(u, 0, 0.13, 0.61, 0.96))
      const f = ease(range(u, 0.03, 0.7))
      const x = spin ? 128 + 35 * Math.sin(u * 8) : 83
      const pts = spin
        ? [940, -130 * dir, 440, dir * 118, 311, dir * -58, x, 0]
        : [928, -80, 330, 0, x, 0]
      if (!stage) pts[0] = Math.max(940, Math.hypot(W, H))
      const [xx, yy] = tube(pts, 39 + f * 21, f, range(u, 0.58, 1))
      at(x - 4, 0, 0, 1)
      if (u > 0.35) strike(range(u, 0.35, 1), 160, 0.36, 22 * i)
      end()
      punch(xx, yy, PI - 0.13, 0.32 + f * (spin ? 0.4 : 0.54), f)
      end()
    }
    if (t > 0.65) strike(range(t, 0.65, 1), 527, 1.6, 41)
    caption(0.43, 0.79, 66, 0, spin ? 5 : 155)
  }
  if (id === 'hover' || id === 'stroke') {
    const pts =
      opts.points ||
      Array.from({ length: 59 }, (_, i) => {
        const u = t * 1.62 - 0.92 + 0.011 * i
        return { x: 485 * Math.sin(u * 4.67), y: 165 * Math.sin(u * 9.24 + 0.5), life: 1 - i / 60 }
      })
    const drag = id === 'stroke'
    if (pts.length > 1) {
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i],
          b = pts[i - 1],
          f = clamp(1 - p.life)
        const w = drag ? 29 : 17
        at(0, 0, 0, 1, smooth(f * 1.66))
        const lift = p.life ** 2 * (stage ? 137 : 66)
        const a = Math.atan2(p.y - b.y, p.x - b.x)
        if (drag) tube([b.x, b.y, p.x, p.y], w * f + 3)
        else {
          const dx = p.x - b.x,
            dy = p.y - b.y
          c.lineCap = 'round'
          const l = Math.hypot(dx, dy)
          at(p.x, p.y - lift, a, 1)
          for (const [col, width, off] of [
            ['#ff1b3155', 1.75, 0],
            [red, 0.87, 0],
            [ink, 0.55, 0],
            [silk, 0.17, -0.28]
          ] as const) {
            c.strokeStyle = col
            c.lineWidth = (0.1 + f * w) * width
            c.beginPath()
            c.moveTo(-l, off * f * w)
            c.lineTo(1, off * f * w)
            c.stroke()
          }
          end()
        }
        if (i % 7 === 1) lance(p.x, p.y - lift * 1.3 - 7, -1.1, 7 + 14 * rnd(i), 3, gold)
        if (i % 10 === 1)
          vapor(p.x, p.y - lift - 6, a - 0.63, (stage ? 2.4 : 1) * (0.105 + p.life * 0.22), t, 0.8)
        end()
      }
      const p = pts[pts.length - 1]
      light(p.x, p.y, 45, red, 1 - p.life)
      if (stage) {
        shape('M' + p.x + ' ' + p.y + 'l10 38 7 -15 16 -2Z', white, ink, 1.5)
      }
    }
    caption(0.19, 0.78, 60, -214, 196)
  }
  if (id === 'arrival') {
    const k = t
    const v = smooth(range(k, 0.12, 0.84))
    shade(0.95 * (1 - v))
    for (const side of [-1, 1]) {
      at(0, 0, 0, side, 1, 1)
      const x = -84 + v * (W * 0.59 + 205)
      poly(
        [x - 82, -H, W, -H, W, H, x + 95, H, x + 27, 131, x + 55, 114, x - 13, -47, x + 4, -59],
        ink
      )
      for (let i = 0; i < 106; i++) {
        const y = (rnd(i) - 0.5) * H * 1.4
        const w = 19 + rnd(i * 11) ** 2 * 253
        lance(
          x - w * 0.42 + y * 0.12,
          y,
          -0.1,
          w * 4,
          4 + rnd(i * 7) * 44,
          [deep, '#37091a', ink, '#620d1d', deep][i % 5]
        )
      }
      at(x, -8, 1.38, 1)
      arcBolt(0, H * 0.76, 22, step + 9)
      arcBolt(PI, H * 0.78, 22, step + 3)
      end()
      end()
    }
    at(0, 0, 0, 1, windowed(t, 0, 0.17, 0.75, 1))
    const r = 75 + 452 * ease(range(k, 0.18, 0.9))
    rays(k, 386, 109, 14, 0.82)
    for (let i = 0; i < 5; i++)
      crescent(
        r * (1 - 0.109 * i),
        0.9,
        i * 1.49 + k,
        2.4,
        10 + i * 2,
        [red, white, gold, ink, silk][i]
      )
    steamRing(k, r * 0.84, 0.97, 8, 1)
    light(0, 0, r * 0.85, '#ff4024', 0.68)
    burst(range(t, 0.17, 1), 632, 137, 31)
    const a = windowed(t, 0.12, 0.32, 0.64, 0.87)
    word('四档', 0, -8, 168 * (0.5 + 0.65 * a), a, -0.115)
    end()
  }
  if (id === 'departure') {
    const z = ease(range(t, 0, 0.76)),
      d = smooth(range(t, 0.58, 1))
    shade(0.45 * z + 0.55 * d)
    at(0, 0, -0.13, 1, windowed(t, 0, 0.14, 0.69, 0.99))
    for (let i = 0; i < 5; i++) {
      const k = range(t, i * 0.046, 0.76 + i * 0.05)
      at(0, (-169 + 80 * i) * (1 - k) + 83 * k, -0.14, 1)
      wave(526 * (1 - k) ** 1.11 + 46, 0.25 + i * 0.032, -0.16, 7 + i * 3, i % 2 ? red : hot)
      end()
    }
    for (let i = 0; i < 110; i++) {
      const a = rnd(31 * i) * tau
      const r = (61 + 510 * rnd(8 * i)) * (1 - t * 0.9)
      lance(...polar(a, r), a + PI, 30 + 77 * rnd(7 * i), 4, i % 3 ? ruby : gold)
    }
    for (const sign of [-1, 1]) {
      at(0, 0, 0, sign, 1, 1)
      for (let i = 0; i < 6; i++) {
        const k = range(t, 0.11 + i * 0.063, 0.74 + i * 0.047)
        vapor(
          53 + 350 * k,
          68 - 54 * i - 119 * k,
          0.39 - i * 0.18,
          (0.78 + i * 0.28) * ease(k),
          t,
          1 - k ** 4,
          i % 2 ? 1 : -1
        )
      }
      end()
    }
    word('解除四档', 0, 38, 90 * (1 - 0.31 * t), windowed(t, 0.12, 0.33, 0.62, 0.85), 0.03)
    end()
    for (let i = 0; i < 45; i++) {
      const m = smooth(range(t, 0.57 + rnd(i) * 0.24, 0.94 + rnd(i) * 0.06))
      if (m > 0) brush(-W * 0.8, H * (i / 44 - 0.58), -0.08, W * 1.94 * m, H * 0.062, deep, i)
    }
  }
  if (id === 'wheel') {
    for (let i = 0; i < 4; i++) {
      const f = range(t, i * 0.13, i * 0.13 + 0.61)
      at((i - 1.6) * 47, dir * (i - 1.5) * 116, -0.24, 1, windowed(f, 0, 0.1, 0.44, 1))
      wave(204 * ease(f), 0.27, 0, 18 * (1 - f), i % 2 ? red : silk)
      for (let j = 0; j < 12; j++)
        lance(-87 + j * 15, 0, -dir * 1.44, 220 * rnd(j) * f, 6 * (1 - f), j % 2 ? gold : silk)
      burst(f, 223, 27, i, dir * 1.69, 1.4)
      end()
    }
    caption(0.35, 0.72, 65, -210, 166)
  }
  if (id === 'dwell') {
    const k = windowed(t, 0, 0.34, 0.57, 1)
    at(0, 0, -0.5 + t, 0.6 + k * 0.52, k)
    oval(0, 0, 99, 99, deep, ruby, 6)
    for (let i = 0; i < 9; i++) {
      at(0, 0, (tau * i) / 9, 1)
      shape(
        'M-53 80 Q-79 146 -12 162 Q26 184 -11 214 Q63 188 -9 136 Q-28 112 -11 94 Q-22 138 39 149 Q-4 121 26 88Z',
        ink,
        red,
        3
      )
      crescent(87, 1, 0.53, 1.14, 7, red)
      end()
    }
    wave(109 + 76 * k, 0.87, -t * 2, 7, red)
    light(0, 0, 63, red, 0.8)
    end()
    caption(0.28, 0.71, 56, 0, 223)
  }
  if (id === 'cobra') {
    const u = ease(range(t, 0, 0.69)),
      f = range(t, 0.53, 1)
    shade(0.77 * windowed(t, 0, 0.23, 0.69, 1))
    rays(t, 411, 159, 44, 0.82 * windowed(t, 0.21, 0.51, 0.69, 0.94))
    at(0, 0, -0.14, 1, windowed(t, 0, 0.21, 0.71, 0.94))
    const pts: number[] = []
    for (let i = 0; i <= 84; i++) {
      const a = i / 84
      pts.push(
        -827 + 903 * a + 195 * Math.sin(4 * PI * a),
        166 * (1 - a) + 185 * Math.sin(3 * PI * a)
      )
    }
    const [x, y] = tube(pts, 79, u, range(t, 0.66, 1), gold)
    if (f > 0) strike(f, 562, 1.46)
    at(x, y, -0.14, 0.33 + u * 0.98)
    for (let i = 0; i < 23; i++)
      lance(-38, 0, PI + (rnd(i) - 0.5) * 2.17, 154 + 328 * rnd(i * 4), 43, [red, gold, hot][i % 3])
    for (const side of [-1, 1]) {
      at(0, 0, 0, side, 1, 1)
      shape(
        'M0 -146 Q-92 -142 -127 -173 Q-117 -140 -99 -125 C-232 -92 -157 61 -102 87 L-110 51 Q-66 147 0 149',
        ruby,
        hot,
        6
      )
      shape(
        'M-8 -111 Q-137 -135 -163 -58 L-123 -77 Q-149 -48 -106 32 Q-127 -53 -76 -48 Q-49 -42 -8 -111 M-87 71 Q-68 110 -2 121 L-4 145 Q-72 129 -87 71',
        gold
      )
      shape('M0 -22 Q-96 -58 -84 14 Q-59 105 0 118', ink, red, 4)
      shape('M-93 -91 Q-31 -73 -24 -48 Q-68 -47 -93 -91', white)
      shape('M-77 -28 L-47 -20 Q-68 11 -42 57 Q-82 24 -77 -28', white, gold, 2)
      lance(-63, -73, 0, 181, 6, hot)
      end()
    }
    punch(36, 71, 0.16, 0.63 + f, 0.86)
    end()
    end()
    caption(0.47, 0.77, 81, -258, 112)
  }
  if (id === 'reward') {
    const z = smooth(range(t, 0.27, 0.51)),
      f = range(t, 0.44, 1)
    at(0, 0, -0.26, 1, windowed(t, 0, 0.22, 0.62, 0.98))
    const w = 104 + 122 * z
    oval(-34, 0, w, 204, '#230719ee', red, 10)
    for (let i = 0; i < 4; i++)
      crescent(204 - i * 19, w / 204, PI / 2, 2.8, 17 - i * 3, [red, ruby, gold, white][i])
    at(w - 8 + 530 * f * f + 600 * (1 - smooth(t / 0.33)), 0, 0, 1)
    oval(0, 0, 58, 56, ink, red, 8)
    wave(59, 1, t * 6, 7, white)
    end()
    end()
    if (t > 0.34) strike(range(t, 0.34, 1), 367, 0.73)
    caption(0.42, 0.68, 67, -91, 180)
  }
  if (id === 'selection' || id === 'type' || id === 'chapter') {
    const label =
      id === 'selection' ? '海风越过王之高地。' : id === 'type' ? '武装色，硬化。' : '弹跳人'
    const k = windowed(t, 0, 0.19, 0.78, 1)
    const z = ease(range(t, 0.03, 0.74))
    at(0, 0, 0, 1, k)
    if (stage) {
      c.font = '56px GearBrush, KaiTi, serif'
      c.fillStyle = silk
      c.textBaseline = 'middle'
      c.fillText(id === 'type' ? label.slice(0, Math.floor(z * label.length)) : label, -217, -22)
    }
    const x = stage ? -217 + z * label.length * 56 : 0
    if (id !== 'type') {
      brush(stage ? -222 : -259, 18, -0.02, (stage ? label.length * 58 : 514) * z, 15, red)
      lance(stage ? -222 : -235, 22, -0.02, 523 * z, 5, gold)
    }
    at(x, 9, 0, 1)
    burst((t * 3) % 1, 104, 31, Math.floor(t * 3), -0.91, 2.66)
    vapor(0, 0, -0.61, 0.41, t, 0.93)
    light(0, 0, 69, red, 0.94)
    end()
    end()
    caption(0.21, 0.82, 59, 0, 167)
  }
  if (id === 'save') {
    const k = windowed(t, 0.07, 0.25, 0.69, 1),
      z = 1 + 2 * (1 - ease(t / 0.24))
    if (t > 0.19) strike(range(t, 0.19, 1), 280, 0.58)
    at(0, 0, -0.2, z, k)
    fill(-91, -91, 182, 182, '#9e0f18')
    c.strokeStyle = hot
    c.lineWidth = 5
    c.strokeRect(-83, -83, 166, 166)
    c.font = '78px GearBrush, KaiTi, serif'
    c.textAlign = 'center'
    c.fillStyle = hot
    c.fillText('航海', 0, -6)
    c.fillText('手记', 0, 67)
    for (let i = 0; i < 144; i++)
      fill(rnd(i) * 176 - 89, rnd(i + 5) * 176 - 89, rnd(i + 12) * 6, 2, '#30091196')
    end()
    caption(0.27, 0.72, 49, 0, 176)
  }
  end()
}
