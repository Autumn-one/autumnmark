import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import {
  bone,
  burial,
  charge,
  dot,
  glow,
  gold,
  grove,
  ink,
  light,
  margin,
  mint,
  orange,
  pine,
  place,
  poly,
  ring,
  rnd,
  sandEye,
  shape,
  spine,
  strike
} from './ink'

export const sandBone: Design = {
  charge(c, { t, a }) {
    c.scale(0.26, 0.26)
    charge(c, t, a)
  },
  release(c, { t }) {
    c.scale(0.1, 0.1)
    burial(c, t)
  },
  combo(c, { t }) {
    c.scale(0.124, 0.124)
    strike(c, t, false)
  },
  middle(c, { t }) {
    c.scale(0.135, 0.135)
    grove(c, t)
  },
  circle(c, { t, a }) {
    c.scale(0.248, 0.248)
    ring(c, t, Math.sign(a))
  },
  dwell(c, { t, a }) {
    c.scale(0.29, 0.29)
    sandEye(c, t, a * 0.35)
  },
  arrival(c, { t }) {
    margin(c, t, true)
  },
  departure(c, { t }) {
    margin(c, t, false)
  },
  stroke(c, { t, a, i }) {
    c.scale(1, 0.55 + t * 0.3)
    poly(c, [-17, -2, 17, -2, 17, 2, -17, 2], pine)
    for (const x of [-8, 8]) {
      place(c, x, 0, 0.08 * Math.sin(i + a), 0.82)
      shape(c, 'M-8 -6L-5 -11L-9 -21L6 -10L10 -5L5 0L9 7L-8 8L-5 0Z', bone, ink)
      shape(c, 'M-8 -6L2 2L8 -1L5 2L8 7L-8 8L-5 0Z', mint)
      c.restore()
    }
  },
  wheel(c, { a, power }) {
    for (let j = 0; j < 29; j++) {
      const progress = (a / 5 + rnd(j)) % 1
      place(c, 48 - 96 * progress, rnd(j + 23) * 88 - 44, -0.2, 0.62 + power * 0.66)
      poly(c, [0, -1.1, 13, 0, 0, 1.1], orange)
      dot(c, 0, 0, 1.32, gold, 0.9)
      dot(c, 0, -0.4, 0.48, light)
      c.restore()
    }
  },
  flick(c, { t }) {
    for (let i = -4; i <= 4; i++) {
      place(c, -24 + t * 61 + rnd(i + 10) * 12, i * 7, i * 0.06)
      poly(c, [-28, 0, 0, -1.2, 0, 1.2], pine)
      spine(c, 0, 0, Math.PI / 2, 12 + 8 * rnd(i + 4), 3)
      c.restore()
    }
  },
  selection(c, { t, firstInRow, lastInRow }) {
    poly(c, [-20, -8, 20, -8, 20, 8, -20, 8], '#dfa95a44')
    poly(c, [-20, 7, 20, 7, 20, 8, -20, 8], orange)
    if (firstInRow) spine(c, -18, 7, 0.18, 15 * t, 3.6)
    if (lastInRow) spine(c, 18, 7, -0.25, 9 * t, 3)
  }
}

export function sandTrail(c: Pen, points: Point[]) {
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    const angle = Math.atan2(to.y - from.y, to.x - from.x)
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const weight = i / points.length
    place(c, from.x, from.y, angle)
    c.globalAlpha *= 0.25 + 0.75 * weight
    poly(c, [0, -1.6 * weight, length + 1, -weight, length + 1, 2 * weight, 0, weight], gold)
    for (let j = 0; j < 7; j++) {
      const seed = i * 18 + j
      const y = (rnd(seed) - 0.5) * (9 + (1 - weight) * 21)
      dot(
        c,
        rnd(seed + 270) * length,
        y,
        rnd(440 + seed) * 1.5 + 0.35,
        [gold, light, orange, bone][j % 4]
      )
    }
    if (i % 7 === 0) spine(c, 0, -2, Math.PI / 2, 8 + 8 * weight, 3)
    c.restore()
  }
  const tip = points.at(-1)
  if (tip) glow(c, tip.x, tip.y, 9)
}
