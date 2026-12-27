import type { Frame, Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design, Phase } from '../designs/motion'
import { battlefield, beam, dragon, fireWave, light, pupil, ring } from './battlefield'

export { prepareMadara } from './battlefield'

export const durations = {
  click: 840,
  context: 1400,
  release: 2350,
  middle: 1620,
  circle: 2490,
  hover: 1800,
  arrival: 1430,
  departure: 1400,
  double: 1310
}

export type MadaraEffect = keyof typeof durations
export const madaraEffects = Object.keys(durations) as MadaraEffect[]
export const chargeTime = 580

export function paintMadara(
  c: Pen,
  kind: MadaraEffect,
  t: number,
  width: number,
  height: number,
  x = width / 2,
  y = height / 2,
  power = 1
) {
  const stage = battlefield(c, width, height)
  switch (kind) {
    case 'click':
      stage.flareEye(t, x, y)
      break
    case 'context':
      stage.counter(t, x, y)
      break
    case 'release':
      stage.meteor(t, x, y, power)
      break
    case 'middle':
      stage.blade(t, x, y)
      break
    case 'circle':
      stage.moon(t, x, y)
      break
    case 'hover':
      stage.fireTrail(t)
      break
    case 'arrival':
      stage.fire(t)
      break
    case 'departure':
      stage.limbo(t, x, y)
      break
    case 'double':
      stage.blade(t, x, y, true)
      break
  }
}

export function replayMadara(c: Pen, kind: MadaraEffect, t: number) {
  const { width, height } = c.canvas
  if (kind === 'arrival') {
    const scale = Math.min(width / 115, height / 100)
    c.scale(scale, scale)
    fireWave(c, t)
    return
  }
  c.translate(-width / 2, -height / 2)
  if (kind === 'release') {
    const elapsed = t * (durations.release + chargeTime)
    if (elapsed < chargeTime) {
      battlefield(c, width, height).charge(elapsed / chargeTime, width / 2, height / 2, elapsed)
      return
    }
    t = (elapsed - chargeTime) / durations.release
  }
  paintMadara(c, kind, t, width, height)
}

export function madaraResponse(c: Pen, { kind, t, width, height, origin }: Frame) {
  if (kind === 'scene') {
    paintMadara(c, 'click', t, width, height, origin.x, origin.y)
  } else if (kind === 'save' || kind === 'reward') {
    const size = Math.min(21, height * 0.36)
    c.translate(kind === 'save' ? width * (0.1 + t * 0.8) : width / 2, height / 2)
    light(c, 0, 0, size * 2.4, size * 1.8, '#ff3918')
    c.scale(size, size)
    pupil(c, 'eye', t * Math.PI)
  } else paintMadara(c, kind, t, width, height)
}

function cast(kind: MadaraEffect) {
  return (c: Pen, { viewport, t, power }: Phase) => {
    const { x, y, width, height } = viewport ?? { x: 50, y: 50, width: 100, height: 100 }
    c.translate(-x, -y)
    paintMadara(c, kind, t, width, height, x, y, power)
  }
}

export const madara: Design = {
  release: cast('release'),
  circle(c, { viewport, t, path, i, a }) {
    const { x, y, width, height } = viewport ?? { x: 50, y: 50, width: 100, height: 100 }
    c.translate(-x, -y)
    battlefield(c, width, height).moon(t, x, y, path, i || 1, a)
  },
  middle: cast('middle'),
  combo: cast('double'),
  arrival(c, { t }) {
    fireWave(c, t)
  },
  departure: cast('departure'),
  charge(c, { t, a }) {
    battlefield(c, 126, 126).charge(t, 0, 0, a * 260)
  },
  dwell(c, { a }) {
    light(c, 0, 0, 38, 38, '#ff2415', 0.42)
    const radius = 14 + Math.sin(a) * 1.4
    c.scale(radius, radius)
    pupil(c, 'eye', a * 0.42)
  },
  stroke(c, { t, i }) {
    light(c, 0, 0, 17, 6, '#ef3118', 0.78)
    beam(c, -12, 0, 8, Math.sin(i + t) * 3, 1.5, '#ffb462')
  },
  wheel(c, { a, power }) {
    for (let i = 0; i < 3; i++) {
      const start = a + (i * Math.PI * 2) / 3
      ring(c, 16 + 12 * power + i * 3, '#ff513c', 1.25, start, start + 1.5)
      ring(c, 14 + 12 * power + i * 3, '#ffcc9b', 0.52, start, start + 0.6)
    }
  },
  flick(c, { t }) {
    const x = 38 * t
    beam(c, x - 62, 0, x, 0, 1.4, '#ff6a1b')
    light(c, x, 0, 25, 12, '#fd4b0c')
    dragon(c, x, 0, 0, 42, 1)
  },
  selection(c, { t, lastInRow }) {
    beam(c, -20, 8, 20, 8, 1.3, '#f24839')
    light(c, 0, 8, 21, 3, '#db1006', 0.56)
    if (lastInRow) {
      c.translate(15, 5)
      c.scale(4.5, 4.5)
      pupil(c, 'eye', t * 2)
    }
  }
}

export function dragonTrail(c: Pen, marks: { point: Point; born: number }[], full: boolean, now: number) {
  const last = marks.length - 1
  if (last < 1) return
  const size = full ? 1 : 0.68
  c.lineCap = 'round'
  for (let i = 1; i <= last; i++) {
    const { point: { x, y }, born } = marks[i]
    const prev = marks[i - 1].point
    const strength = i / last
    const width = strength * size
    beam(c, x, y, prev.x, prev.y, width * 10, '#ff260434')
    beam(c, x, y, prev.x, prev.y, width * 4, '#f53b13')
    beam(c, x, y, prev.x, prev.y, width * 1.3, '#ffeb9c')
    light(c, x, y, 15, 15, '#ff3509', strength * 0.57)
    // Anchor each ember to its sample so it keeps rising when older points expire.
    const age = (now - born) / 1000
    const drift = Math.sin(born * 0.13)
    const dx = drift * age * 61 * size
    const dy = age * (62 + 41 * Math.cos(born)) * size
    beam(c, x + dx, y - dy, x + dx * 0.8, y - dy * 0.75, width * 1.7, '#ffb455')
  }
  const { x, y } = marks[last].point
  const from = marks[Math.max(0, last - 3)].point
  dragon(c, x, y, Math.atan2(y - from.y, x - from.x), 72 * size, 1)
}
