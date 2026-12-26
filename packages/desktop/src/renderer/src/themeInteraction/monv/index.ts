import type { Frame, Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design, Phase, Shape } from '../designs/motion'
import { brush, clamp, fract, rand, wave, type Vertex } from './brush'
import { charge, domain, edge, flowers, pearlSeal, release, sun, tap, wheel } from './spells'

const { sin, cos, PI } = Math

export const spellTiming = {
  charge: 1100,
  release: 1520,
  middle: 2640,
  circle: 3890,
  combo: 2400,
  dwell: 2360,
  flick: 1240,
  arrival: 1690,
  departure: 1860,
  wheel: 1540
}

function motif(radius: number, paint: Shape): Shape {
  return (c, phase) => {
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.scale(50 / radius, 50 / radius)
    paint(c, phase)
    c.restore()
  }
}

export function rainbowTrail(c: Pen, points: readonly Point[], drag = false) {
  const { line, glow, petal, flare, gold, rose, pearl } = brush(c)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    const a = Math.atan2(to.y - from.y, to.x - from.x)
    const f = i / points.length
    const segment: Vertex[] = [
      [from.x, from.y],
      [to.x, to.y]
    ]
    line(segment, 9 * f, rose, 0.18 * f)
    line(segment, 2.2 * f, gold, f)
    const offset = (p: Point): Vertex => {
      const r = sin((p.x + p.y) / 21) * (drag ? 9 : 5)
      return [p.x + r * sin(a), p.y - r * cos(a)]
    }
    line([offset(from), offset(to)], 1.4, drag ? gold : rose, f)
    const n = points.length - i
    const shift = (rand(n) - 0.5) * 69 * (1 - f)
    glow(to.x + shift * sin(a), to.y - shift * cos(a), 5, gold, f)
    if (n % 7 === 0) {
      if (drag)
        line(
          [
            [to.x - 8, to.y],
            [to.x, to.y + 6],
            [to.x + 8, to.y],
            [to.x, to.y - 6]
          ],
          1.3,
          pearl,
          f,
          true
        )
      else petal(to.x + shift, to.y + 22 * (1 - f), a + f * 3, 4 + f * 3, n + f, rose, f)
    }
  }
  const last = points.at(-1)
  if (last) flare(last.x, last.y, drag ? 16 : 10, gold)
  c.restore()
}

function stroke(c: Pen, phase: Phase) {
  if (phase.path?.length) rainbowTrail(c, phase.path, true)
  else
    rainbowTrail(
      c,
      [
        { x: 0, y: 0 },
        { x: 32, y: 0 }
      ],
      true
    )
}

function selection(c: Pen, { t, firstInRow, lastInRow }: Phase) {
  const { at, band, line, glow, gold, rose } = brush(c)
  c.fillStyle = '#dd7ba537'
  c.fillRect(-20, -10, 40, 20)
  for (const side of [-1, 1]) {
    line(
      [
        [-20, side * 9],
        [20, side * 9]
      ],
      0.8,
      gold,
      0.73
    )
    if (side < 0 ? firstInRow : lastInRow) {
      at(side * 14, 0, 0, 1, () => {
        glow(0, 0, 12, rose, 0.72)
        band(5 + 3 * (1 - t), side * t, 6, gold, 0.92, 0)
      })
    }
  }
}

function flick(c: Pen, { t }: Phase) {
  const { beam, gold, rose, ice, sparks, flare } = brush(c)
  for (let i = -2; i <= 2; i++) {
    beam(t - i * 0.032, 0, 610, i === 0 ? gold : i < 0 ? ice : rose, i * 27, 3.3, -305, i * 8)
  }
  flare(0, 0, 38, gold, wave(t))
  sparks(t, 70, 302, rose, 0.69)
}

export function jietianGate(c: Pen, entering: boolean, width: number, height: number, t: number) {
  c.save()
  c.translate(width / 2, height / 2)
  c.globalCompositeOperation = 'lighter'
  edge(c, t, entering, width, height)
  c.restore()
}

function curtain(entering: boolean): Shape {
  return (c, { t, viewport }) => {
    const { width, height } = viewport ?? { width: 440, height: 260 }
    jietianGate(c, entering, width, height, t)
  }
}

export const monv: Design = {
  charge: motif(235, (c, f) => charge(c, f.power, f.a * 0.26)),
  release: motif(490, (c, f) => release(c, f.t, f.power)),
  middle: motif(425, (c, f) => sun(c, f.t)),
  circle: motif(333, (c, f) => domain(c, f.t, f.i || 1)),
  combo: motif(294, (c, f) => pearlSeal(c, f.t)),
  dwell: motif(170, (c, f) => pearlSeal(c, f.t, true)),
  flick: motif(342, flick),
  stroke,
  selection,
  arrival: curtain(true),
  departure: curtain(false),
  wheel(c, { t, i, viewport }) {
    const { width, height } = viewport ?? { width: 102, height: 152 }
    wheel(c, t, width, height, i || 1)
  }
}

export function writingPetal(c: Pen, width: number, height: number, t: number) {
  const { petal, glow, rose, gold } = brush(c)
  c.translate(width / 2, height / 2)
  petal(t * 18, -21 * t, t * 3, 7, t * 2, rose, wave(t))
  glow(4, -6, 7, gold, wave(t))
}

export function coverSparks(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number
) {
  const { glow, petal, gold, rose } = brush(c, slot === 2)
  c.clearRect(0, 0, width, height)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < (full ? 32 : 14); i++) {
    const f = fract(seconds * (0.073 + 0.04 * rand(i)) + rand(i + 11))
    const x = width * (0.05 + rand(i) * 0.48 + sin(i + seconds * 0.6) * 0.035)
    const y = height * (1 - f)
    const r = height * (0.01 + rand(i + 4) * 0.015)
    glow(x, y, r, gold, wave(f) * 0.82)
    if (i % 6 === 0) petal(x, y, sin(i + seconds), r, seconds + i, rose, wave(f) * 0.86)
  }
  c.restore()
}

export function jietianResponse(c: Pen, { kind, t, width, height, origin, slot }: Frame) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  if (kind === 'scene') {
    c.translate(width * 0.31, height * 0.52)
    const scale = height / 575
    c.scale(scale, scale)
    if (slot === 2) flowers(c, t, true)
    else release(c, t)
  } else {
    c.translate(origin.x, origin.y)
    if (kind === 'context') {
      c.scale(height / 600, height / 600)
      flowers(c, t)
    } else if (kind === 'save' || kind === 'double') {
      c.scale(height / 555, height / 555)
      pearlSeal(c, t)
    } else if (kind === 'reward') {
      const { petal, sparks, gold, rose } = brush(c)
      const radius = height * 0.26
      for (let i = 0; i < 8; i++) {
        const a = (PI * i) / 4 + t
        petal(cos(a) * radius * t, sin(a) * radius * t, a, radius * 0.42, t, rose, wave(t))
      }
      sparks(t, 54, radius * 1.6, gold)
    } else {
      const scale = height / 310
      c.scale(scale, scale)
      tap(c, clamp(t))
    }
  }
  c.restore()
}
