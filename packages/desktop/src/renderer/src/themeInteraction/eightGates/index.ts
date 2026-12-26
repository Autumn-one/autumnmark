import type { Frame, Pen } from '../arcs/ink'
import type { Design, Phase, Shape } from '../designs/motion'
import type { Point } from '../canvas'
import { gateBrush, hi, red, gold, rand, range, windowed } from './ink'
import { techniques } from './techniques'

export const gateDurations = {
  charge: 610,
  release: 1660,
  middle: 1840,
  circle: 2180,
  combo: 990,
  arrival: 1670,
  departure: 1610,
  flick: 925,
  dwell: 1690,
  wheel: 1360
}

export type GateGesture = keyof typeof gateDurations

function elephant(
  art: ReturnType<typeof techniques>,
  x: number,
  y: number,
  size: number,
  t: number,
  step: number
) {
  if (step === 4) {
    art.shade(0.61 * windowed(t, 0, 0.1, 0.62, 1))
    for (let j = 0; j < 4; j++) art.fist(x, y, Math.min(1, t + 0.34 - 0.044 * j), j, 0.7)
    const impact = range(t, 0.05, 0.98)
    art.speed(x, y, impact, '#f7391386', 79)
    art.sparks(x, y, size * 0.69, 167, impact, red, 9)
    art.brokenRing(
      x,
      y,
      size * 0.553 * (1 - (1 - impact) ** 3),
      0.93,
      -impact * 3,
      hi,
      1 - impact,
      1.7
    )
  }
  art.fist(x, y, t, step)
  art.lettering(2, t, x - size * 0.27, y + size * 0.2, size * 0.244, '壹贰叁肆伍'[step], '#db3119')
}

// A 1,200-unit stage keeps the brush lettering and pressure waves in proportion
// across editor panes, thumbnail previews and high-DPI displays.
function stage(c: Pen, width: number, height: number, strength: number) {
  const scale = width / 1200
  c.scale(scale, scale)
  const size = (Math.min(width, height) / scale) * strength
  return { art: techniques(c, 1200, height / scale, size), size, scale }
}

function gesture(kind: GateGesture): Shape {
  return (c, f) => {
    const box = f.viewport ?? { x: 50, y: 50, width: 100, height: 100, scale: 1 }
    c.save()
    c.translate(-box.x, -box.y)
    const strength = kind === 'release' ? 0.68 + f.power * 0.32 : 1
    const { art, size, scale } = stage(c, box.width, box.height, box.scale * strength)
    const x = box.x / scale
    const y = box.y / scale
    switch (kind) {
      case 'charge':
        art.charge(x, y, f.t, f.a * 0.26)
        break
      case 'release':
        art.night(x, y, f.t)
        break
      case 'middle':
        art.peacock(x, y, f.t)
        break
      case 'circle':
        art.unseal(x, y, f.t, f.i || 1)
        break
      case 'combo':
        elephant(art, x, y, size, f.t, Math.round(f.power * 4))
        break
      case 'arrival':
        art.opening(f.t)
        break
      case 'departure':
        art.extinguish(f.t)
        break
      case 'flick':
        art.kick(x, y, f.t, f.a)
        break
      case 'wheel': {
        const flow = f.flow ?? f.t
        const swirl = f.flow === undefined ? (f.i || 1) * f.t : f.a
        art.cyclone(x, y, f.t, swirl, flow)
        break
      }
      case 'dwell':
        art.heartbeat(x, y, f.t)
        break
    }
    c.restore()
  }
}

export function steamTrail(c: Pen, points: readonly Point[], now: number) {
  const { glow, dart, path } = gateBrush(c, 480, 480, 480)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const power = i / points.length
    const lift = (1 - power) * 18
    const y = b.y - lift + Math.sin(b.x * 0.04 + now * 0.007) * lift * 0.28
    const width = power * (2 + Math.min(4, Math.hypot(b.x - a.x, b.y - a.y) / 6))
    path([a.x, a.y - lift, b.x, y], '#f71b0d6b', width * 2.6)
    path([a.x, a.y - lift, b.x, y], red, width)
    path([a.x, a.y - lift, b.x, y], hi, width * 0.23)
    if (i % 2) dart(b.x, y - lift * rand(i), -1.07, width * 1.6, width * 0.3, gold)
  }
  const tip = points.at(-1)
  if (tip) glow(tip.x, tip.y, 17, red, 0.88)
}

function stroke(c: Pen, f: Phase) {
  steamTrail(
    c,
    f.path ?? [
      { x: -9, y: 2 },
      { x: 9, y: 0 }
    ],
    f.a * 260
  )
}

export const eightGates: Design = {
  charge: gesture('charge'),
  release: gesture('release'),
  middle: gesture('middle'),
  circle: gesture('circle'),
  combo: gesture('combo'),
  arrival: gesture('arrival'),
  departure: gesture('departure'),
  flick: gesture('flick'),
  wheel: gesture('wheel'),
  dwell: gesture('dwell'),
  stroke,
  selection(c, f) {
    const { dart, path } = gateBrush(c, 40, 20, 20)
    const offset = Math.sin(f.a + f.i) * 1.6
    path([-20, 8, -4, 6 + offset, 20, 8], red, 1.4)
    dart(-13, 6 + offset, -0.16, 19, 1.4, gold)
    if (f.lastInRow) dart(14, 8, -1.28, 12, 2, hi)
  }
}

export function gateReaction(c: Pen, frame: Frame) {
  const { width, height, origin, full, kind, t } = frame
  const { art, size, scale } = stage(c, width, height, full ? 1 : 0.78)
  const x = origin.x / scale
  const y = origin.y / scale
  if (kind === 'context') art.noon(x, y, t)
  else if (kind === 'scene') art.night(x, y, t)
  else if (kind === 'click' || kind === 'double') {
    elephant(art, x, y, size, t, kind === 'click' ? 0 : 1)
  } else if (kind === 'save') {
    const px = (width * t) / scale
    art.glow(px, y, size * 1.3, red, 0.65)
    art.sparks(px, y, size * 2.1, 22, t, gold, 5)
  } else {
    const radius = size * (0.06 + t * 0.32)
    art.brokenRing(x, y, radius, 0.78, t * 4, red, 1 - t, 2)
    art.sparks(x, y, size * 0.52, 51, t, gold, 2, -0.36)
  }
}

export function gateTransition(c: Pen, arrival: boolean, width: number, height: number, t: number) {
  const { art } = stage(c, width, height, 1)
  if (arrival) art.opening(t)
  else art.extinguish(t)
}
