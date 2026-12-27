import type { Frame, Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design, Shape } from '../designs/motion'
import { gravity } from './gravity'
import { blue, ink, ramp, violet } from './ink'
import { paths } from './paths'
import { summon } from './summon'

export const sixPathTimes = {
  click: 1250,
  context: 1550,
  charge: 860,
  release: 2490,
  middle: 2130,
  circle: 2750,
  wheel: 1900,
  arrival: 2350,
  departure: 2170,
  hover: 2250,
  dwell: 2400,
  selection: 1670,
  flick: 1070,
  stroke: 1520,
  type: 1080,
  combo: 2980
}

type Effect = keyof typeof sixPathTimes
type PaneEffect = Exclude<Effect, 'click' | 'context' | 'hover' | 'selection' | 'stroke' | 'type'>
const chargeFraction = sixPathTimes.charge / (sixPathTimes.charge + sixPathTimes.release)

function technique(c: Pen, kind: Effect, t: number, room: number, spin = 1) {
  switch (kind) {
    case 'click':
      gravity(c).pulse(0, 0, t)
      break
    case 'context':
      gravity(c).attract(0, 0, t)
      break
    case 'charge':
      gravity(c).star(0, 0, t * chargeFraction, room)
      break
    case 'release':
      gravity(c).star(0, 0, chargeFraction + t * (1 - chargeFraction), room)
      break
    case 'middle':
      summon(c).launch(0, 0, t)
      break
    case 'circle':
      summon(c).summon(0, 0, t, spin)
      break
    case 'wheel':
      summon(c).shield(0, 0, t)
      break
    case 'arrival':
      paths(c).restore(0, 0, t)
      break
    case 'departure':
      paths(c).spirit(0, 0, t)
      break
    case 'hover':
      paths(c).rainfall(0, 0, t)
      break
    case 'dwell':
      paths(c).vision(0, 0, t)
      break
    case 'selection':
      paths(c).spirit(0, 0, t, true)
      break
    case 'flick':
      paths(c).blades(0, 0, t, false)
      break
    case 'stroke':
      paths(c).blades(0, 0, t, true)
      break
    case 'type':
      paths(c).rainfall(0, 0, t, true)
      break
    case 'combo':
      gravity(c).pulse(0, 0, t, true)
      break
  }
}

function pane(kind: PaneEffect): Shape {
  return (c, { viewport, t, a, power, i, flow }) => {
    const { width, height, x, y, scale } = viewport ?? {
      width: 960,
      height: 460,
      x: 480,
      y: 230,
      scale: 1
    }
    const edge = kind === 'arrival' || kind === 'departure'
    const strength = kind === 'release' ? 0.8 + power * 0.2 : 1
    const zoom = Math.min(1.35, width / 650, height / 465) * scale * strength
    if (zoom <= 0) return
    c.save()
    if (edge) c.translate(width / 2 - x, height * 0.54 - y)
    if (kind === 'flick') c.rotate(a + Math.PI / 4)
    c.scale(zoom, zoom)
    const phase = kind === 'charge' && t >= 1 ? 0.96 + 0.04 * Math.cos(a * 2) : t
    if (kind === 'wheel') c.rotate((flow ?? t) * i * 1.4)
    technique(c, kind, phase, y / zoom, i || 1)
    c.restore()
  }
}

export const sixPaths: Design = {
  charge: pane('charge'),
  release: pane('release'),
  circle: pane('circle'),
  middle: pane('middle'),
  arrival: pane('arrival'),
  departure: pane('departure'),
  combo: pane('combo'),
  flick: pane('flick'),
  wheel: pane('wheel'),
  dwell: pane('dwell'),
  stroke(c, { path, t, power }) {
    const start = path?.[0] ?? { x: -100, y: 20 }
    const end = path?.at(-1) ?? { x: 100, y: -20 }
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    const size = Math.min(1, Math.max(0.32, length / 260)) * power
    c.translate((start.x + end.x) / 2, (start.y + end.y) / 2)
    c.rotate(Math.atan2(end.y - start.y, end.x - start.x))
    c.scale(size, size)
    technique(c, 'stroke', t * 0.56, 0)
  },
  selection(c, { t, power, firstInRow, lastInRow }) {
    const { path, glow } = ink(c)
    for (const side of [-1, 1]) {
      const y = side * 10
      path(
        [
          [-20, y],
          [20, y]
        ],
        blue,
        1,
        t * power
      )
      glow(0, y, 24, blue, t * 0.47, 0.2)
      if (side < 0 ? firstInRow : lastInRow) {
        path(
          [
            [side * 16, -10],
            [side * 20, -10],
            [side * 20, 10],
            [side * 16, 10]
          ],
          violet,
          1.7,
          t
        )
      }
    }
  }
}

export function sixPathTrail(
  c: Pen,
  marks: { point: Point; born: number }[],
  now: number,
  full: boolean
) {
  const { water } = paths(c)
  const { glow, path } = ink(c)
  let last = -Infinity
  for (const [index, { point, born }] of marks.entries()) {
    const age = ramp(now - born, 0, 655)
    const prior = marks[index - 1]
    if (prior && born - prior.born < 105) {
      path(
        [
          [prior.point.x, prior.point.y],
          [point.x, point.y]
        ],
        violet,
        1.6,
        (1 - age) * 0.55
      )
    }
    if (born - last > 64) {
      water(point.x, point.y, age, full ? 0.5 : 0.32)
      last = born
    }
    glow(point.x, point.y, 8, violet, 0.6 * (1 - age))
  }
}

export function sixPathResponse(
  c: Pen,
  frame: Pick<Frame, 't' | 'width' | 'height' | 'origin' | 'full'> & {
    kind: Frame['kind'] | 'open' | 'leave' | 'type' | 'memory'
  }
) {
  const { kind, width, height, origin, t, full } = frame
  const center = kind === 'open' || kind === 'leave'
  const x = center ? width / 2 : origin.x
  const y = center ? height * 0.54 : origin.y
  c.translate(x, y)
  if (kind === 'save' || kind === 'reward' || kind === 'type' || kind === 'hover') {
    const scale = Math.min(width, height) / 215
    c.scale(scale, scale)
    paths(c).water(0, 0, t, 1.35, kind !== 'hover')
    return
  }
  const size = center
    ? Math.min(1.35, width / 650, height / 465) * (full ? 1 : 0.72)
    : Math.min(width, height) / (kind === 'memory' ? 390 : kind === 'double' ? 480 : 710)
  c.scale(size, size)
  const effect = {
    open: 'arrival',
    leave: 'departure',
    scene: 'click',
    double: 'dwell',
    memory: 'selection',
    context: 'context',
    click: 'click'
  } as const
  technique(c, effect[kind], t, y / size)
}

const order: Effect[] = [
  'click',
  'context',
  'charge',
  'middle',
  'circle',
  'wheel',
  'arrival',
  'departure',
  'hover',
  'dwell',
  'selection',
  'flick',
  'stroke',
  'type',
  'combo'
]

export const sixPathPreviews = order.map((kind) => ({
  label: 'experience.sixPathsEffects.' + kind,
  duration: kind === 'charge' ? sixPathTimes.charge + sixPathTimes.release : sixPathTimes[kind],
  paint(c: Pen, t: number) {
    const size = Math.min(c.canvas.width / 960, c.canvas.height / 460)
    c.scale(size, size)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    if (kind === 'charge') {
      c.translate(0, 70)
      gravity(c).star(0, 0, t, 300)
    } else technique(c, kind, t, 230)
  }
}))
