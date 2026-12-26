import type { Design } from '../designs/motion'
import type { Point } from '../canvas'
import { smooth, unit, rand, TAU, type Pen } from '../../themeMotion/namek/timing'
import { shine, ion, zap, jet, shards, halo } from './plasma'
import { supernova } from './nova'

const { floor, sin, cos, PI, min, exp, sqrt } = Math

function current(c: Pen, t: number, force: number) {
  c.save()
  const progress = t * 8.7
  const n = floor(progress)
  const flicker = 0.58 + 0.39 * cos(progress * TAU)
  const end = 42 + force * 78
  const start = -45 - force * 68
  const lead = sin(t * 18) * 5
  const offset = 14 + force * 10
  jet(c, end - 5, lead, 41 + force * 26, end - start, -PI * 0.5, t, 0.57, 8)
  zap(c, start, 5, end, lead, 1.86 + force * 2.1, n, 0.96, false, 0)
  zap(c, start + 18, 6, end - 17, lead + 4, 1.48, n + 16, 0.54 + 0.26 * flicker, true, -1)
  zap(c, -13, 0, end + 14, -offset, 1.1, n + 81, force * 0.89, false, 1)
  zap(c, end - 8, lead, start - 18, offset, 0.83, 4 + n, flicker * 0.73, false, -1, true)
  zap(c, lead, 0, -42, -32 - 31 * force, 1.18, n + 11, 0.32 + force * 0.5, false, 1)
  zap(c, end * 0.49, lead, end * 0.43, 35 + 26 * force, 0.86, n + 5, 0.26 + 0.52 * flicker, false, 0)
  shine(c, end, lead, 12 + 8 * force, 0.97)
  ion(c, end, lead, 1.27, false)
  shards(c, end, 0, t * 1.74, 23, 117, PI, 0.95)
  shards(c, end, 0, t * 2.19, 12, 68, 0, TAU, false)
  c.restore()
}

function chargeAt(c: Pen, t: number, power: number, alpha: number, rest: boolean) {
  c.save()
  c.globalAlpha *= alpha
  const r = (rest ? 12 : 18) + power * (rest ? 7 : 21)
  const size = rest ? 0.55 : 1
  const n = floor(t * 7.7)
  const w = 9 + power * 15
  for (const side of [-1, 1]) {
    jet(c, side * r * 0.41, r * 1.33, 2.7 * r, 3.8 * r, side * 0.31, t, 0.92, side + 1)
    zap(
      c,
      side * r * 0.28,
      r,
      side * r * 0.98,
      -1.61 * r,
      1.67 * size,
      n + side * 13,
      0.61 + 0.23 * sin(17 * t),
      false,
      side
    )
  }
  halo(c, 0, 4, r + 0.6, 1.8 * t, t, 0.68, false, 7, 0.88)
  shine(c, 0, 0, w, 0.93, true)
  c.save()
  c.shadowBlur = 13
  c.shadowColor = '#ff8f01'
  c.beginPath()
  c.arc(0, 0, w * 0.36, 0, TAU)
  c.fillStyle = '#fffceb'
  c.fill()
  c.restore()
  ion(c, 0, 0, 0.94 + power * 0.49, true)
  shards(c, 0, 0, t * 0.87, 29, r * 2.74, -PI / 2, 2.64)
  c.restore()
}

function erupt(c: Pen, t: number, power: number, combo = false) {
  c.save()
  const sweep = 1 - (1 - unit(t * 1.28)) ** 3
  const r = (50 + power * 70) * sweep
  const n = floor(t * 11)
  c.globalAlpha *= 1 - smooth((t - 0.57) / 0.43)
  for (let i = 0; i < (combo ? 3 : 2); i++) {
    const side = i === 2 ? 0 : i * 2 - 1
    jet(
      c,
      side * 16,
      14,
      101 * power + 36,
      (99 + 48 * power) * sin(PI * t) ** 0.65,
      side * (0.3 + sweep * 0.55),
      t * 1.4,
      0.98,
      i * 2 + 7
    )
  }
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7 + rand(i * 13) * 0.31
    const reach = r * (0.79 + 0.37 * rand(i * 22))
    const x = cos(a),
      y = sin(a)
    zap(
      c,
      0.12 * r * x,
      0.12 * r * y,
      x * reach,
      y * reach,
      2 + (i % 3) * 0.46,
      n + 57 * i,
      (0.85 + 0.14 * sin(57 * t + i)) * (1 - t * 0.6),
      i % 3 === 1,
      0
    )
  }
  halo(c, 0, 0, r, -0.15, t, unit(1 - t * 1.32), true, 9, 0.33)
  shine(c, 0, 0, 39 * (1 - t), 1, true)
  ion(c, 0, 0, (1 - t) * 2.1, true)
  shards(c, 0, 0, t * 0.68, 54, r * 1.37, 0, TAU)
  c.restore()
}

export function electricTrail(c: Pen, points: readonly Point[], t: number, ghost: boolean) {
  if (!points.length) return
  c.save()
  const tail = points[points.length - 1]
  let previous = points[0]
  for (let j = 1; j < points.length; j++) {
    const q = points[j]
    const size = j / (points.length - 1)
    const dist = Math.hypot(q.x - previous.x, q.y - previous.y)
    if (dist < 21 && j !== points.length - 1) continue
    zap(
      c,
      previous.x,
      previous.y,
      q.x,
      q.y,
      (ghost ? 1 : 1.86) * (0.44 + 0.8 * size),
      j * 3 + floor(t * 8),
      0.27 + 0.73 * size,
      !ghost && j % 5 === 0,
      (j % 3) - 1,
      true
    )
    if (dist > 27 && !ghost) {
      jet(c, q.x, q.y, 18, 35 * size, 0.33, t, 0.83, j % 4)
    }
    previous = q
  }
  shine(c, tail.x, tail.y, ghost ? 6 : 12, 0.9, true)
  ion(c, tail.x, tail.y, ghost ? 0.48 : 0.89, false)
  c.restore()
}

function launch(c: Pen, t: number, seconds: number, kind: 'flick' | 'arrival' | 'departure') {
  const leaving = kind === 'departure'
  const length = kind === 'flick' ? 216 : 169
  const p = 1 - (1 - t) ** 2.8
  const tail = length * min(1, p + 0.2) * (1 - p * 0.44)
  if (leaving) c.rotate(PI)
  c.translate(-length * (1 - p), 0)
  const n = floor(seconds * 8)
  jet(c, 0, 0, leaving ? 77 : 57, tail, -PI * 0.5, seconds, leaving ? 0.96 : 0.66)
  zap(c, -tail, 3, 4, 0, 2.5, n, 0.97, leaving)
  zap(c, -tail * 0.72, -8, -1, -2, 1.45, n + 14, 0.85, !leaving, 1)
  shine(c, 0, 0, 17, 0.92, leaving)
  ion(c, 0, 0, 1.26, leaving)
  shards(c, 0, 0, seconds * 1.1, 16, 107, PI, 1.16, leaving)
}

export const namekAwakening: Design = {
  circle: supernova,
  wheel(c, { a, power }) {
    current(c, a * 0.26, power)
  },
  charge(c, { a, t }) {
    chargeAt(c, a * 0.26, smooth(t), 1, false)
  },
  release(c, { t, power }) {
    erupt(c, t, 0.57 + 0.43 * power)
  },
  dwell(c, { a }) {
    const seconds = a * 0.26
    chargeAt(c, seconds, 0.58 + 0.21 * sin(seconds * 4), 1, true)
  },
  combo(c, { a, t, power }) {
    if (t < 0.46) {
      const wave = (t * 3) / 0.46
      const p = wave - floor(wave)
      const burst = floor(wave)
      chargeAt(c, a * 0.26, burst * 0.3, 0.79, false)
      halo(c, 0, 0, 21 + 54 * p, p * 2, a * 0.26, 1 - p * 0.6, burst % 2 === 0, 7, 0.8)
    } else {
      erupt(c, (t - 0.46) / 0.54, power === 1 ? 1 : 0.78, true)
    }
  },
  middle(c, { t, a }) {
    const n = floor(a * 0.26 * 8)
    const flash = t < 0.16 ? 0.38 : 0.11 + exp(-((t - 0.22) ** 2) / 0.009) + 0.66 * exp(-((t - 0.43) ** 2) / 0.003)
    const end = -167 * (1 - smooth(t * 5))
    zap(c, 54, -167, 0, end, 4.8, n, flash, false, 1)
    zap(c, -43, -167, 0, end, 2.3, n + 41, flash * 0.87, true, -1)
    if (t <= 0.16) return
    const p = (t - 0.16) / 0.84
    jet(c, 0, 18, 114, 119 * (1 - p), 0.17, a * 0.26, 0.9)
    halo(c, 0, 0, 13 + 129 * sqrt(p), -0.1, a * 0.26, 1 - p, false, 10, 0.32)
    shine(c, 0, 0, 39 * (1 - p), flash, true)
    ion(c, 0, 0, 1.95 * (1 - p), true)
    shards(c, 0, 0, p * 0.71, 42, 110, -1.54, 3.6)
  },
  flick(c, { a, t }) {
    launch(c, t, a * 0.26, 'flick')
  },
  arrival(c, { a, t }) {
    launch(c, t, a * 0.26, 'arrival')
  },
  departure(c, { a, t }) {
    launch(c, t, a * 0.26, 'departure')
  },
  stroke(c, { a, path }) {
    electricTrail(
      c,
      path ?? [
        { x: -20, y: 0 },
        { x: 20, y: 0 }
      ],
      a * 0.26,
      false
    )
  },
  selection(c, { a, t, i, lastInRow }) {
    const x = -20 + 40 * smooth(t)
    zap(c, -20, 9, x, 9, 1.14, i + floor(a * 2.1), 0.86, true, 0, true)
    if (lastInRow || t < 1) {
      jet(c, x, 11, 19, 21, 0.19, a * 0.27, 0.82)
      shine(c, x, 9, 5, 0.88, false)
    }
  }
}
