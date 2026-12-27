import type { Frame, Pen } from '../arcs/ink'
import type { Design, Phase, Shape } from '../designs/motion'
import type { Point } from '../canvas'
import { hoveringFeather, spread, sweep, trailTime, veil, wheel } from './feathers'
import { coral, fade, flash, line, red, silver, violet } from './ink'
import { charge, combo, guard, impact, release, vermilionBird } from './spells'
import { fireCircle, moonCircle } from './circles'
import { smoothstep } from './halo'
import { sprite } from './sprites'

export const youjiTimes = {
  click: 520,
  context: 900,
  charge: 1100,
  release: 1400,
  middle: 2350,
  circle: 3680,
  reverseCircle: 3920,
  arrival: 1820,
  departure: 1400,
  hover: trailTime,
  wheel: 1400,
  dwell: 1900,
  combo: 1400,
  flick: 680,
  stroke: 720,
  selection: 720,
  type: 360
}

type Technique = keyof typeof youjiTimes
type Gesture = Exclude<Technique, 'click' | 'context' | 'selection' | 'stroke' | 'type' | 'hover'>
const { min, max } = Math

function page(
  c: Pen,
  kind: 'arrival' | 'departure',
  t: number,
  width: number,
  height: number,
  scale: number,
  edge: Point
) {
  const r = min(height, width * 0.61) * scale
  if (kind === 'arrival') spread(c, t, min(width * 0.476, r * 0.79))
  else veil(c, t, r, edge.x, edge.y)
}

function cast(c: Pen, kind: Gesture, phase: Phase) {
  const { t, a, power, i, flow, loopRadius } = phase
  const { width, height, x, y, scale } = phase.viewport ?? {
    width: 960,
    height: 460,
    x: 480,
    y: 230,
    scale: 1
  }
  const size = min(height, width * 0.61, 840) * scale
  if (size <= 0) return
  switch (kind) {
    case 'arrival':
    case 'departure':
      c.translate(width / 2 - x, height / 2 - y)
      page(c, kind, t, width, height, scale, { x: x - width / 2, y: y - height / 2 })
      break
    case 'charge':
      charge(c, t, min(166, size * 0.29), a * 0.86)
      break
    case 'release': {
      const left = x > width * 0.58
      const down = y < height * 0.35
      const reach = min(
        size * 0.92,
        width * 0.58,
        (left ? x : width - x) * 0.86,
        (down ? height - y : y) * 1.21
      )
      c.scale(left ? -1 : 1, down ? -1 : 1)
      release(c, t, reach, power)
      break
    }
    case 'middle': {
      const r = size * 0.398
      c.translate(
        max(r * 1.2, min(width - r * 1.2, x)) - x,
        (height / 2 - y) * 0.91 - height * 0.03
      )
      vermilionBird(c, t, r)
      break
    }
    case 'circle':
    case 'reverseCircle': {
      const limit = min(width * 0.41, height * 0.404, 460) * scale
      const radius = loopRadius ?? limit
      const target = min(limit, max(limit * 0.78, radius * 1.61))
      const growth = smoothstep(t, 0, 0.268)
      // Start at the traced center. Leave the rim enough room when the seal expands near a pane edge.
      const dx = max(target * 1.145, min(width - target * 1.145, x)) - x
      const dy = max(target * 1.11, min(height - target * 1.11, y)) - y
      c.translate(dx * growth, dy * growth)
      const r = min(radius, target) + max(0, target - radius) * growth
      if (kind === 'reverseCircle' || i < 0) moonCircle(c, r, t, a)
      else fireCircle(c, r, t, a)
      break
    }
    case 'wheel':
      wheel(c, t, min(width, height) * 0.91, a, flow ?? t)
      break
    case 'dwell':
      hoveringFeather(c, t, min(106, size * 0.23))
      break
    case 'combo':
      combo(c, t, min(186, size * 0.27))
      break
    case 'flick':
      sweep(c, t, min(width * 0.42, size * 0.77), a)
      break
  }
}

function gesture(kind: Gesture): Shape {
  return (c, phase) => {
    c.save()
    c.globalCompositeOperation = 'screen'
    cast(c, kind, phase)
    c.restore()
  }
}

export const youji: Design = {
  charge: gesture('charge'),
  release: gesture('release'),
  middle: gesture('middle'),
  circle: gesture('circle'),
  arrival: gesture('arrival'),
  departure: gesture('departure'),
  wheel: gesture('wheel'),
  dwell: gesture('dwell'),
  combo: gesture('combo'),
  flick: gesture('flick'),
  stroke(c, { path, power, t }) {
    const points = path ?? [
      { x: -112, y: 30 },
      { x: 112, y: -30 }
    ]
    const end = points.at(-1)
    if (!end) return
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1]
      const q = points[i]
      line(c, p.x, p.y, q.x, q.y, 4.2, red, 0.47 * power)
      line(c, p.x, p.y, q.x, q.y, 1.3, silver, 0.86 * power)
    }
    const start = points[max(0, points.length - 6)]
    const angle = Math.atan2(end.y - start.y, end.x - start.x)
    sprite(c, 'feather', end.x, end.y, 85 * power, 0.63 + t * 0.37, angle + 0.75, 0.12, 0.89)
    flash(c, end.x, end.y, 30 * power, 0.9, silver, angle)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.save()
    c.fillStyle = '#943951'
    c.globalAlpha *= 0.54 * t
    c.fillRect(-20, -10, 40, 20)
    c.restore()
    line(c, -20, 9, 20, 9, 1.5, coral, t)
    if (firstInRow) sprite(c, 'feather', -12, 5, 21, t, 2.55)
    if (lastInRow) sprite(c, 'feather', 12, 5, 21, t, -0.34)
  }
}

type Response = Pick<Frame, 'width' | 'height' | 'origin' | 'full' | 't'> & {
  kind: Frame['kind'] | 'open' | 'leave' | 'type'
}

export function youjiResponse(c: Pen, { width, height, origin, kind, full, t }: Response) {
  const scale = full ? 1 : 0.72
  c.globalCompositeOperation = 'screen'
  if (kind === 'open' || kind === 'leave') {
    c.translate(width / 2, height / 2)
    page(c, kind === 'open' ? 'arrival' : 'departure', t, width, height, scale, {
      x: width * 0.48,
      y: 0
    })
    return
  }
  if (kind === 'save') {
    c.translate(width * t, height / 2)
    sweep(c, t, min(148, width), 0)
    return
  }
  c.translate(origin.x, origin.y)
  switch (kind) {
    case 'context': {
      const size = min(268 * scale, width * 0.48, height * 0.48)
      c.scale(origin.x < size ? 1 : -1, origin.y < size ? -1 : 1)
      guard(c, t, size)
      break
    }
    case 'type':
      impact(c, t, 23 * scale)
      break
    case 'reward':
    case 'double':
      hoveringFeather(c, t, min(width, height) * 0.36)
      break
    case 'scene':
      impact(c, t, min(125, height * 0.4) * scale)
      break
    case 'click':
    case 'hover':
      impact(c, t, min(width, height) * 0.36)
      break
  }
}

function preview(c: Pen, kind: Technique, t: number) {
  switch (kind) {
    case 'click':
    case 'type':
      impact(c, t, kind === 'click' ? 157 : 60)
      break
    case 'context':
      c.translate(-193, 125)
      guard(c, t, 360)
      break
    case 'hover':
      sweep(c, t, 600, -0.09)
      break
    case 'selection':
      line(c, -160, 0, 160, 0, 2, coral, fade(t))
      for (const side of [-1, 1]) {
        sprite(c, 'feather', 152 * side, -25, 144, fade(t), side < 0 ? 2.55 : -0.34)
        flash(c, 160 * side, 0, 51, fade(t), violet)
      }
      break
    case 'stroke':
      youji.stroke(c, {
        t,
        power: 1,
        a: 0,
        i: 0,
        accent: coral,
        path: [
          { x: -155, y: 64 },
          { x: -100 + 300 * t, y: 49 - 100 * t }
        ]
      })
      break
    default: {
      const x = kind === 'release' || kind === 'charge' ? 334 : 480
      const y = kind === 'release' || kind === 'charge' ? 305 : 230
      c.translate(x - 480, y - 230)
      const circle = kind === 'circle' || kind === 'reverseCircle'
      const a = circle ? -0.67 : kind === 'flick' ? -0.3 : kind === 'wheel' ? t : t * 4
      cast(c, kind, {
        viewport: { x, y, width: 960, height: 460, scale: 1 },
        t,
        i: 1,
        a,
        power: 1,
        accent: coral
      })
    }
  }
}

export const youjiPreviews = (Object.keys(youjiTimes) as Technique[]).map((kind) => ({
  label: 'experience.youjiEffects.' + kind,
  duration: youjiTimes[kind],
  paint(c: Pen, t: number) {
    c.globalCompositeOperation = 'screen'
    c.lineCap = 'round'
    preview(c, kind, t)
  }
}))

export const compareCircles = {
  label: 'experience.youjiCompare',
  duration: youjiTimes.reverseCircle,
  paint(c: Pen, t: number) {
    c.globalCompositeOperation = 'screen'
    c.lineCap = 'round'
    c.save()
    c.translate(-225, -12)
    fireCircle(c, 151, t, -0.67)
    c.restore()
    c.translate(225, -12)
    moonCircle(c, 151, t, -0.67)
  }
}
