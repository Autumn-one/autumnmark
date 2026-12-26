import type { Design, Phase } from '../designs/motion'
import {
  arrival,
  arrow,
  combo,
  departure,
  dwell,
  erupt,
  fireline,
  gather,
  ribbon,
  star,
  summon,
  wind
} from './paint'
import { sprite } from './sprites'

export const duration = {
  charge: 1100,
  release: 1910,
  middle: 1600,
  circle: 3050,
  combo: 1850,
  flick: 1000,
  dwell: 2350,
  wheel: 1690,
  arrival: 2450,
  departure: 2150
}

function viewport(phase: Phase) {
  return phase.viewport ?? { width: 1080, height: 770, scale: 1, x: 540, y: 385 }
}

export const fireMulberry: Design = {
  charge(c, { power, a }) {
    gather(c, power, a)
  },
  release(c, { t, power }) {
    erupt(c, t, power)
  },
  middle(c, { t }) {
    arrow(c, t, -0.49)
  },
  circle(c, { t, i, power }) {
    summon(c, t, i || 1, 186 + 88 * power)
  },
  combo(c, { t, power }) {
    combo(c, t, power === 1 ? 5 : 3)
  },
  flick(c, { t, a }) {
    c.translate(-300 * Math.cos(a), -300 * Math.sin(a))
    arrow(c, t, a, true)
  },
  stroke(c, { t, a, path, power }) {
    if (path) ribbon(c, path, a, true, power, 1 - t)
    else
      fireline(
        c,
        [
          [0, 0],
          [16, 3 * Math.sin(a)],
          [32, 0]
        ],
        2,
        1 - t
      )
  },
  dwell(c, { t }) {
    dwell(c, t)
  },
  wheel(c, phase) {
    const { width, height } = viewport(phase)
    wind(c, phase.t, phase.i || 1, width, height)
  },
  arrival(c, phase) {
    const { width, height } = viewport(phase)
    arrival(c, phase.t, width, height)
  },
  departure(c, phase) {
    const { width, height } = viewport(phase)
    departure(c, phase.t, width, height)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#ba4b394d'
    c.fillRect(-20, -9, 40, 18)
    fireline(
      c,
      [
        [-20, 8],
        [-6, 7],
        [8, 9],
        [20, 8]
      ],
      0.86,
      t
    )
    for (const side of [-1, 1]) {
      if (side < 0 ? firstInRow : lastInRow) {
        sprite(c, 'blossom', side * 13, 7, 14 * t, 0.5)
        star(c, side * 13, 7, 6, t)
      }
    }
  }
}
