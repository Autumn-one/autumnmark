import { focus, type Frame, type Pen } from '../arcs/ink'
import type { Design } from '../designs/motion'
import { coil, heaven, samsara, strike } from './combat'
import { blades, crossing, flick, soulFire, wind } from './movement'
import { flash, line, smooth } from './brush'

// The painted strokes span roughly 320 units. Fit them to the standard 100-unit gesture stage.
function scale(c: Pen, factor: number) {
  c.scale(factor, factor)
}

export const xianniHeaven: Design = {
  charge(c, { a, power }) {
    scale(c, 0.35)
    coil(c, a * 0.26, power)
  },
  release(c, { t, power }) {
    if (t < 0.18) {
      c.save()
      c.globalAlpha *= 1 - smooth(0, 0.18, t)
      scale(c, 0.23)
      coil(c, power * 1.1, power)
      c.restore()
    }
    scale(c, 0.31)
    strike(c, t)
  },
  circle(c, { a, t }) {
    scale(c, 0.32)
    samsara(c, t, a < 0 ? -1 : 1)
  },
  middle(c, { t }) {
    scale(c, 0.31)
    heaven(c, t)
  },
  combo(c, { t }) {
    scale(c, 0.29)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * 15, 3)
      c.rotate(side * 0.82 - 0.46)
      strike(c, t, true)
      c.restore()
    }
  },
  wheel(c, { a }) {
    scale(c, 0.22)
    wind(c, (1 - Math.cos(a)) / 2)
  },
  flick(c, { t }) {
    scale(c, 0.34)
    flick(c, t)
  },
  stroke(c, { power }) {
    line(c, [[0, 0], [32, 0]], '#b32913', 2.4, power)
    line(c, [[0, -0.8], [32, -0.8]], '#ffd15a', 1.1, power)
  },
  arrival(c, { t }) {
    scale(c, 0.25)
    crossing(c, true, t)
  },
  departure(c, { t }) {
    scale(c, 0.25)
    crossing(c, false, t)
  },
  dwell(c, { a, t }) {
    c.translate(0, -11)
    scale(c, 0.116 * (0.65 + t * 0.35))
    soulFire(c, (a * 260 / 1850) % 1)
  },
  selection(c, { t }) {
    c.fillStyle = '#edb34064'
    c.fillRect(-20, -10, 40 * t, 20)
    line(c, [[-20, 9], [0, 8.6], [20, 9]], '#c88216', 1.25)
    if (t < 1) flash(c, -20 + 40 * t, 9, 5)
  }
}

export function heavenWheel(c: Pen, frame: Frame) {
  const { kind, t, slot } = frame
  focus(c, frame)
  if (kind === 'click') {
    scale(c, 0.28)
    strike(c, t, true)
    return
  }
  scale(c, 0.29)
  if (kind === 'context' || (kind === 'scene' && slot === 3)) soulFire(c, t, true)
  else if (kind === 'double' || (kind === 'scene' && slot === 2)) blades(c, t)
  else if (kind === 'scene' && slot === 5) heaven(c, t)
  else if (kind === 'scene' && slot === 4) coil(c, t, t)
  else if (kind === 'scene') samsara(c, t)
  else soulFire(c, t)
}
