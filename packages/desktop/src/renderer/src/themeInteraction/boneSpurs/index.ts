import type { Design } from '../designs/motion'
import type { Pen } from '../arcs/ink'
import { clicks, coil, flourish } from './attacks'
import { redPetal } from './camellia'
import { deep, red } from './ink'
import { gate, orbit, rush, wheel } from './movement'
import { drawBone, spike } from './spurs'

// The illustrations use a 360-unit square. Pointer stages have a radius of 50.
function stage(g: Pen, size = 1) {
  const scale = (size * 100) / 360
  g.scale(scale, scale)
}

export const kimimaro: Design = {
  middle(g, { t }) {
    stage(g, 1.05)
    flourish(g, t)
  },
  charge(g, { power, a }) {
    stage(g, 1.1)
    coil(g, power, a * 260)
  },
  release(g, { power, t, a }) {
    stage(g, 0.8)
    coil(g, power, 1100 * power + a * 68, t)
  },
  combo(g, { t }) {
    stage(g)
    clicks(g, t, 'combo')
  },
  arrival(g, { t }) {
    stage(g, 1.05)
    gate(g, t, false)
  },
  departure(g, { t }) {
    g.rotate(Math.PI)
    stage(g, 1.05)
    gate(g, t, true)
  },
  flick(g, { t }) {
    // Align the leading needle's tip at (158, -96) with the flight endpoint.
    g.translate(40, 0)
    g.rotate(Math.atan2(96, 158))
    g.scale(0.26, 0.26)
    g.translate(-158, 96)
    rush(g, t)
  },
  wheel(g, { a }) {
    stage(g)
    wheel(g, a)
  },
  circle(g, { t, a }) {
    stage(g, 1.18)
    orbit(g, t, a, false)
  },
  dwell(g, { t, a }) {
    stage(g)
    orbit(g, t, a, true)
  },
  stroke(g, { i, power }) {
    const side = i % 2 ? -1 : 1
    g.fillStyle = deep
    g.fillRect(0, -0.95, 32, 1.9)
    drawBone(g, spike(0, 0, 14, side * 26 * power, 0.51, 0.27, 1.36))
    if (i % 3 === 0) redPetal(g, 11, -side * 10, 12, -0.55, 0.8)
  },
  selection(g, { t, i }) {
    g.fillStyle = '#9eba9d'
    g.fillRect(-20, -10, 40, 20)
    for (const side of [-1, 1]) {
      const index = i * 2 + side
      const x = side * 10
      const rise = 7 + t * (6 + 3 * Math.sin(index * 4))
      drawBone(g, spike(x, side, x - 4, side * rise, 0.6 * Math.sin(index), 0.1, 1.7))
      if (index % 3 === 0) redPetal(g, x + 6, side * 9, 6, -0.7, 0.8)
    }
  }
}

export function trailSpur(g: Pen, size: number) {
  g.scale(size, size)
  g.fillStyle = red
  g.fillRect(-1, -0.65, 20, 1.3)
  drawBone(g, spike(0, 0, 16, -13, 0.46, 0.13, 1.34))
}
