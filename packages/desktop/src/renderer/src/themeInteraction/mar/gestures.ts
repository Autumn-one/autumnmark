import type { Design } from '../designs/motion'
import {
  azure,
  band,
  blade,
  bubbles,
  chain,
  charge,
  chessWind,
  clash,
  flare,
  gate,
  gem,
  shape,
  spark,
  summon
} from './ink'

// The stage spans 100 units. The artwork uses the larger, 3:1 cover coordinates.
export const marHeaven: Design = {
  charge(c, { t, a }) {
    c.scale(0.48, 0.48)
    c.rotate(0.06 * Math.sin(a))
    charge(c, t)
    if (t === 1) spark(c, -5, -9, 8 + 5 * Math.sin(a * 2))
  },
  release(c, { t, power }) {
    const size = 0.28 + 0.08 * power
    c.scale(size, size)
    flare(c, t)
  },
  middle(c, { t }) {
    c.scale(0.42, 0.42)
    bubbles(c, t)
  },
  combo(c, { t, power }) {
    c.scale(0.4, 0.4)
    clash(c, t, power === 1)
  },
  circle(c, { t, a }) {
    c.scale(0.5, 0.5)
    summon(c, t, Math.sign(a))
  },
  flick(c, { t }) {
    c.translate(36, 0)
    c.scale(0.4, 0.4)
    blade(c, t)
  },
  wheel(c, { t }) {
    c.scale(0.35, 0.35)
    chessWind(c, t)
  },
  dwell(c, { t }) {
    c.scale(0.5, 0.5)
    band(c, t)
  },
  stroke(c, { i }) {
    chain(c, (u) => ({ x: u * 32, y: 0 }), 2, 1)
    if (i % 3 === 1) spark(c, 14, -4, 6, '#75ddff')
  },
  arrival(c, { t }) {
    c.scale(0.55, 0.55)
    gate(c, t, false)
  },
  departure(c, { t }) {
    c.scale(0.55, 0.55)
    gate(c, t, true)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#b6e2ff70'
    c.fillRect(-20, -9, 40, 18)
    shape(c, [-20, 8, 20, 8], null, '#347ac9', 1.3)
    if (firstInRow) gem(c, -16, 7, 4, azure, -0.25)
    if (lastInRow) gem(c, 16, 7, 4, azure, 0.25)
    spark(c, 32 * (t - 0.5), 7, 4 * Math.sin(t * Math.PI), '#81efff')
  }
}
