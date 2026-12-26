import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import {
  amber,
  arc,
  bolt,
  crimson,
  ease,
  glow,
  ivory,
  jadeLight,
  local,
  paintLight,
  seal,
  specks,
  star,
  token
} from './brush'
import {
  coldCores,
  divineSense,
  dragonWard,
  farewell,
  furnace,
  goldenCore,
  silkTrail,
  swordStrike,
  tide
} from './spells'

export const timing = {
  charge: 1100,
  release: 1730,
  middle: 3600,
  circle: 2910,
  combo: 1570,
  dwell: 2250,
  arrival: 1780,
  departure: 2130,
  flick: 1160,
  click: 930,
  double: 1050,
  context: 1760,
  type: 460,
  save: 1200,
  reward: 970
}

export function danxinTrail(c: Pen, points: Point[]) {
  silkTrail(c, points, performance.now(), false)
}

export function mistGate(c: Pen, entering: boolean, width: number, height: number, t: number) {
  const size = Math.min(width / 960, height / 450)
  local(c, width / 2, height / 2, 0, size, 1, () => {
    if (entering) tide(c, t * timing.arrival, t, 1, true)
    else farewell(c, t * timing.departure, 365, -110)
  })
}

// The picker and the pointer share a 100-unit stage. The fast moving trails use viewport coordinates.
export const danxin: Design = {
  charge(c, { a, power }) {
    c.scale(1 / 6, 1 / 6)
    coldCores(c, Math.abs(a) * 260, power)
  },
  release(c, { t, a, power }) {
    c.scale(1 / 6, 1 / 6)
    goldenCore(c, t * timing.release, power, a * 260)
  },
  middle(c, { t }) {
    c.scale(1 / 6, 1 / 6)
    swordStrike(c, t * timing.middle)
  },
  circle(c, { t, a }) {
    c.scale(1 / 6, 1 / 6)
    dragonWard(c, t * timing.circle, a < 0 ? -1 : 1)
  },
  combo(c, { t }) {
    c.scale(1 / 7, 1 / 7)
    divineSense(c, t * timing.combo, true)
  },
  dwell(c, { t }) {
    c.scale(0.52, 0.52)
    furnace(c, t * timing.dwell)
  },
  arrival(c, { t }) {
    c.translate(-50, -23)
    mistGate(c, true, 100, 46, t)
  },
  departure(c, { t }) {
    c.translate(-50, -23)
    mistGate(c, false, 100, 46, t)
  },
  flick(c, { t }) {
    const x = 42 - 108 * (1 - ease(t))
    bolt(c, x - 75, 0, x, 0, 0.77, Math.floor(t * 14), 0.8, crimson, 3)
    token(c, 'sword', x - 32, 0, 67, -Math.PI / 2, 1)
    star(c, x, 0, 5, crimson)
    specks(c, t, 32, 39, amber, 47)
  },
  stroke(c, { path, a, i }) {
    if (path) {
      silkTrail(c, path, a * 260, true)
      return
    }
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(14, Math.sin(i) * 4, 32, 0)
    paintLight(c, jadeLight, 1)
    star(c, 18, 3, 4, amber)
  },
  wheel(c, { t, a, power }) {
    c.rotate(-Math.PI / 2)
    c.scale(0.17, 0.17)
    tide(c, a * 260, 0.2 + 0.6 * t, 1, false)
    arc(c, 90 + power * 20, ivory, 2, 0.9, a, 1.5)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    const reach = 20 * ease(t)
    c.beginPath()
    c.moveTo(-reach, 9)
    c.lineTo(reach, 9)
    paintLight(c, jadeLight, 0.62)
    glow(c, 0, 6, 32, jadeLight, 0.22, 0.24)
    for (const side of [-1, 1]) {
      if (side < 0 ? !firstInRow : !lastInRow) continue
      local(c, side * 20, 6, 0, 0.046, 1, () => seal(c, 236, t * side * 2))
      star(c, side * 20, 6, 3, ivory)
    }
  }
}
