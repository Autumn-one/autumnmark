import { dot, ease, fill, glint, stroke, turn, unit, wash, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import { feather, fracture, line, ring, seed, sparks, white } from '../arcs/particles'
import { gather, gold, jade, judgment, seal, tenCaves } from './ink'

export function vermilion(c: Pen, t: number) {
  for (let i = 0; i < 4; i++) {
    const phase = unit(t * 1.65 - i * 0.19)
    if (phase === 0 || phase === 1) continue
    c.save()
    c.rotate(i * Math.PI / 2 + phase * 0.58)
    c.globalAlpha *= 1 - phase
    c.scale(ease(phase * 3), 1)
    fill(c, '#ff521b', 'M-41 13Q19 -25 188 23Q21 -4 -41 13Z')
    stroke(c, '#fff0ae', 2, 'M-41 13Q18 -19 180 22')
    for (let j = 0; j < 6; j++) {
      c.save()
      c.translate(77 + 11 * j, -9 - j * 4 + phase * 83)
      c.rotate(j * 0.18)
      feather(c, j % 2 ? '#ff7134' : '#ffbc55')
      c.restore()
    }
    sparks(c, phase, '#ff6c32', 86, 15)
    c.restore()
  }
}

export function shatter(c: Pen, t: number, reach: number) {
  const spread = ease(t * 1.45) * reach
  for (let j = 0; j < 13; j++) fracture(c, j * turn / 13, spread * (0.23 + seed(j) * 0.82), j, jade)
  for (let j = 0; j < 32; j++) {
    const a = j * 2.399
    const z = 0.22 + seed(j + 5) * 0.98
    c.save()
    c.translate(Math.cos(a) * spread * z * 0.81, Math.sin(a) * spread * z * 0.64 + t * t * reach * 0.36)
    c.rotate(a + t * 2 * (j % 3 - 1))
    const size = z * (0.36 + t * 0.6)
    c.scale(size, size)
    const shard = 'M-27 -24L17 -30 29 -4 16 24 -11 17Z'
    fill(c, '#183840', shard)
    stroke(c, j % 4 ? '#72c3d7' : gold, 1.7, shard)
    fill(c, '#081318', 'M-27 -24L-11 17 16 24 7 38 -16 26Z')
    stroke(c, '#ddad62', 1.6, 'M-17 -15L12 -19 19 -4 11 14M-10 -8L6 -11 9 4 -1 3 -3 -4')
    c.restore()
  }
  sparks(c, t, gold, reach * 0.78, 39)
  glint(c, 0, 0, 42 * (1 - t), jade)
}

export function arena(c: Pen, t: number) {
  c.save()
  c.scale(1, 0.44 + (1 - t) * 0.54)
  for (let i = 0; i < 3; i++) {
    seal(c, 9 + ease(t) * (62 + i * 49), (1 - t) * (i % 2 ? -1 : 1), i % 2 ? gold : jade, 12)
  }
  c.restore()
  glint(c, 0, 0, 49 * Math.sin(t * Math.PI), white)
}

export const twinShi: Design = {
  charge(c, { power, a }) {
    c.scale(0.3, 0.3)
    gather(c, power, a)
  },
  release(c, { t }) {
    c.scale(0.21, 0.21)
    judgment(c, t)
  },
  middle(c, { t }) {
    for (let j = 0; j < 9; j++) {
      const step = unit(t * 2.4 - j * 0.16)
      if (step === 0) continue
      const angle = (j + 1) * turn / 9
      const r = 34 - j * 3
      c.save()
      c.translate(r * Math.cos(angle), r * Math.sin(angle))
      c.scale(0.27, 0.19)
      c.globalAlpha *= 1 - step * 0.68
      for (let i = 0; i < 6; i++) fracture(c, i * turn / 6, 77 * ease(step), i + j, jade)
      ring(c, 0, 0, 44 * ease(step), jade, 2)
      wash(c, 0, 0, 28, '#69f6ffba')
      fill(c, white, 'M-15 -6L-3 -17 -4 17 -16 9ZM15 -6L3 -17 4 17 16 9Z')
      c.restore()
    }
  },
  circle(c, { t, a }) {
    c.scale(0.32, 0.32)
    tenCaves(c, t, a * 0.25)
  },
  combo(c, { t }) {
    c.scale(0.25, 0.25)
    vermilion(c, t)
  },
  stroke(c) {
    line(c, 0, 0, 32, 0, jade, 1.5)
    fill(c, '#1f5c6a', 'M0 -6L23 0 0 6 2 1 -7 0 2 -1Z')
    stroke(c, jade, 1.25, 'M0 -6L23 0 0 6')
  },
  flick(c, { t }) {
    fill(c, '#18363e', 'M-68 -4H26L42 -1 35 1 44 4H-68Z')
    stroke(c, gold, 1.5, 'M-68 -4H26L42 -1 35 1 44 4H-68Z')
    line(c, -53, 0, 32, 0, white)
    const spread = ease(t * 2)
    for (let i = 0; i < 15; i++) {
      c.save()
      c.translate(37 + spread * seed(i) * 62, (seed(i + 1) - 0.5) * 58 * spread)
      c.rotate(i * t)
      fill(c, gold, 'M0 -3L3 0 0 5 -2 2Z')
      c.restore()
    }
    glint(c, 37, 0, 13, white)
  },
  dwell(c, { t, a }) {
    c.scale(0.31, 0.31)
    const close = ease(t)
    for (let i = 0; i < 12; i++) fracture(c, i * turn / 12, 164 * (1 - close), i, jade)
    seal(c, 93 * close, -a * 0.32, jade, 8)
    wash(c, 0, 0, 83, '#69f6ff88')
    stroke(c, jade, 4, 'M0 -56L19 -16 9 3 16 26 0 50 -16 26 -9 3 -19 -16Z')
    glint(c, 0, 0, close * 31, white)
  },
  wheel(c, { a, power }) {
    for (let i = 0; i < 15; i++) {
      const progress = (a / turn + seed(i)) % 1
      c.save()
      c.translate(progress * 99 - 50, (seed(i + 13) - 0.5) * 71)
      c.rotate(-1.78)
      c.scale(1, 0.21)
      c.globalAlpha *= Math.sin(progress * Math.PI) * (0.65 + 0.35 * power)
      c.beginPath()
      c.arc(0, 0, 9 + 10 * progress, i - a, i + 4 - a)
      c.strokeStyle = i % 2 ? gold : jade
      c.lineWidth = 1.6
      c.stroke()
      wash(c, 0, 0, 19, '#69f6ff48')
      c.restore()
    }
  },
  arrival(c, { t }) {
    c.scale(0.28, 0.28)
    arena(c, t)
  },
  departure(c, { t }) {
    c.scale(0.24, 0.24)
    shatter(c, t, 177)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#68cbde44'
    c.fillRect(-20, -9, 40, 18)
    line(c, -20, 8, 20, 8, gold, 1.3)
    for (const x of [-10, 10]) {
      c.save()
      c.translate(x, 8)
      c.scale(1, 0.48 + t * 0.52)
      fill(c, jade, 'M0 -3L4 0 0 3 -4 0Z')
      c.restore()
    }
    if (firstInRow) glint(c, -18, 8, 6, white)
    if (lastInRow) glint(c, 18, 8, 6, white)
  }
}

export function featherTrail(c: Pen, points: Point[]) {
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    const weight = i / points.length
    c.save()
    c.globalAlpha *= weight
    line(c, from.x, from.y, to.x, to.y, gold, 1.3)
    line(c, from.x, from.y + 4, to.x, to.y + 4, jade, 0.7)
    c.translate(to.x, to.y + (seed(i + 7) - 0.5) * 28)
    if (i % 6 === 0) {
      c.rotate(Math.atan2(to.y - from.y, to.x - from.x) - 1.72)
      c.scale(0.32, 0.32)
      feather(c, gold)
    } else dot(c, 0, 0, seed(i) + 0.7, i % 2 ? gold : white)
    c.restore()
  }
}
