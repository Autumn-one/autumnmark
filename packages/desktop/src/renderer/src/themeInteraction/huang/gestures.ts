import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import { ease, glint, type Pen } from '../arcs/ink'
import { sprite } from './art'
import { blue, brush, gold, ivory } from './brush'
import { cast } from './techniques'

export function featherTrail(c: Pen, points: readonly Point[], sword = false) {
  const tip = points.at(-1)
  if (!tip) return
  const { line, mark } = brush(c, 0)
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1],
      end = points[i],
      f = i / points.length
    line(start.x, start.y, end.x, end.y, 7 * f, gold, 0.11 * f)
    line(start.x, start.y, end.x, end.y, 1.5 * f, gold, f)
    line(start.x, start.y + 4, end.x, end.y + 4, f, sword ? ivory : blue, f)
    if (i % 3 === 0) mark(end.x, end.y + 6 * Math.sin(i), 3 * f, ivory, f)
  }
  const from = points[Math.max(0, points.length - 5)]
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x)
  const offset = sword ? 47 : 23
  sprite(
    c,
    sword ? 'sword' : 'quill',
    tip.x - Math.cos(angle) * offset,
    tip.y - Math.sin(angle) * offset,
    offset * 2,
    1,
    sword ? angle : angle + 0.57
  )
  glint(c, tip.x, tip.y, 4, ivory)
}

export const huang: Design = {
  charge(c, { power, a }) {
    cast(c, 'heavensHand', 0.06 + 0.267 * power + 0.01 * Math.sin(a * 3), 114)
  },
  release(c, { t }) {
    cast(c, 'heavensHand', 0.345 + 0.655 * t, 102)
  },
  middle(c, { t }) {
    cast(c, 'thunder', t, 105)
  },
  combo(c, { t, power }) {
    cast(c, 'trueDragon', t, 95 + power * 16)
  },
  circle(c, { t, a }) {
    if (a < 0) c.scale(-1, 1)
    cast(c, 'kunpeng', t, 109)
  },
  wheel(c, { t, i }) {
    cast(c, 'tide', t, 108, i || 1)
  },
  dwell(c, { t }) {
    cast(c, 'supremeBone', t, 117)
  },
  flick(c, { t }) {
    cast(c, 'flyingSword', t, 165)
  },
  stroke(c, { path }) {
    featherTrail(
      c,
      path ?? [
        { x: 0, y: 0 },
        { x: 31, y: -5 }
      ],
      true
    )
  },
  arrival(c, { t }) {
    cast(c, 'caverns', t, 100)
  },
  departure(c, { t }) {
    cast(c, 'sever', t, 100)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    const { line, sigil } = brush(c, t)
    c.fillStyle = '#efc78126'
    c.fillRect(-20, -9, 40, 18)
    line(-20, 9, 40 * ease(t) - 20, 9, 1, gold)
    if (firstInRow) sigil(-20, 1, 8, 1, t * 4, 1, gold, 16)
    if (lastInRow) sigil(20, 1, 8, 1, -t * 4, 1, blue, 16)
  }
}
