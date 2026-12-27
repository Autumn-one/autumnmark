import type { Frame, Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design, Shape } from '../designs/motion'
import { moves, playFrame, type Move } from './moves'
import { painter, red, gold, silk, ease, smooth, range } from './ink'

const covers: readonly Move[] = ['click', 'charge', 'reward', 'circle', 'cobra']
export const gearDurations = {
  charge: 1050,
  release: 1580,
  circle: moves.circle.duration,
  middle: moves.middle.duration,
  combo: moves.combo.duration,
  wheel: moves.wheel.duration,
  flick: moves.flick.duration,
  dwell: moves.dwell.duration,
  arrival: 650,
  departure: 650
}
export const pageTimes = { open: 1170, leave: 845 }
export function coverMove(slot = 1): Move {
  return covers[slot - 1] ?? 'click'
}

export const gearPreviews = (Object.keys(moves) as Move[]).map((id) => ({
  label: 'experience.gearFourthEffects.' + id,
  duration: moves[id].duration,
  paint(c: Pen, t: number) {
    playFrame(c, id, t, 0, 0, 0.61, 960, 460, { stage: true })
  }
}))

function paneScale(width: number, height: number) {
  return Math.max(0.32, Math.min(width / 1160, height / 713, 1.55))
}

export function gearReaction(c: Pen, f: Frame) {
  const { t, width, height, origin, kind, slot, full } = f
  const id = kind === 'scene' ? coverMove(slot) : kind
  const size = paneScale(width, height)
  const scale =
    kind === 'save' ? 0.48 : kind === 'reward' ? 0.44 : kind === 'click' ? size * 0.52 : size
  const aim = kind === 'scene' ? { x: width / 2, y: height / 2 } : origin
  playFrame(c, id, t, aim.x, aim.y, scale * (full ? 1 : 0.69), width, height)
}

export function gearWriting(
  c: Pen,
  kind: 'type' | 'chapter' | 'open' | 'leave',
  t: number,
  width: number,
  height: number
) {
  if (kind === 'type' || kind === 'chapter') {
    const size = kind === 'type' ? 0.29 : width / 540
    playFrame(c, kind, t, width / 2, height / 2, size, width, height)
    return
  }
  playFrame(
    c,
    kind === 'open' ? 'arrival' : 'departure',
    t,
    width / 2,
    height / 2,
    paneScale(width, height),
    width,
    height
  )
}

export function gearTrail(c: Pen, points: readonly Point[], drag = false) {
  const trail = points.slice(-48)
  if (trail.length < 2) {
    const tip = trail[0]
    if (tip) painter(c).light(tip.x, tip.y, 14, red)
    return
  }
  const scale = drag ? 0.64 : 0.46
  playFrame(c, drag ? 'stroke' : 'hover', 0.5, 0, 0, scale, 0, 0, {
    points: trail.map(({ x, y }, i) => ({
      x: x / scale,
      y: y / scale,
      life: 1 - i / (trail.length - 1)
    }))
  })
}

function gesture(kind: keyof typeof gearDurations | 'bazooka'): Shape {
  return (c, f) => {
    const { width, height, scale } = f.viewport ?? { width: 600, height: 400, scale: 1 }
    const { t, i, a, power } = f
    const size = paneScale(width, height) * scale
    if (kind === 'middle') {
      // Draw the first pull at the pointer, then center the burst even in a narrow split pane.
      const pull = smooth(range(t, 0, 0.23))
      const x = (width / 2 - (f.viewport?.x ?? width / 2)) * pull
      const y = (height / 2 - (f.viewport?.y ?? height / 2)) * pull
      const zoom = Math.min(width / 823, height / 682, 1.6) * scale
      playFrame(c, kind, t, x, y, zoom, width, height)
    } else if (kind === 'arrival' || kind === 'departure') {
      const { wave, vapor, at, end } = painter(c)
      const angle = f.viewport ? Math.atan2(height / 2 - f.viewport.y, width / 2 - f.viewport.x) : 0
      at(0, 0, angle, size, 1 - t)
      wave(146 * ease(t), 0.65, 0, 9, kind === 'arrival' ? red : silk)
      for (let j = -1; j <= 1; j++) vapor(0, 0, j * 0.37, 0.2 + ease(t) * 0.65, t, 1, j || 1)
      end()
    } else if (kind === 'charge') {
      playFrame(c, 'charge', 0.075 + 0.379 * t, 0, 0, size, width, height, {
        charge: t,
        phase: a,
        power: t
      })
    } else if (kind === 'release') {
      playFrame(c, 'charge', 0.46 + 0.54 * t, 0, 0, size, width, height, { power })
    } else if (kind === 'wheel') {
      const progress = f.flow === undefined ? t : f.flow % 1
      playFrame(c, 'wheel', progress, 0, 0, 0.43, width, height, { dir: i })
    } else {
      const weight = kind === 'dwell' ? 0.32 : kind === 'flick' ? 0.61 : 1
      playFrame(c, kind, t, 0, 0, size * weight, width, height, {
        dir: i,
        angle: kind === 'flick' ? a : 0
      })
    }
  }
}
export const leoBazooka = { duration: moves.bazooka.duration, draw: gesture('bazooka') }

export const gearFourth: Design = {
  charge: gesture('charge'),
  release: gesture('release'),
  wheel: gesture('wheel'),
  flick: gesture('flick'),
  circle: gesture('circle'),
  dwell: gesture('dwell'),
  middle: gesture('middle'),
  combo: gesture('combo'),
  arrival: gesture('arrival'),
  departure: gesture('departure'),
  stroke(c, f) {
    gearTrail(
      c,
      f.path ?? [
        { x: -11, y: 0 },
        { x: 11, y: 0 }
      ],
      true
    )
  },
  selection(c, f) {
    const { lance, brush } = painter(c)
    brush(-20, 8, 0, 41 * ease(f.t), 3.6, red, f.i)
    lance(-19, 7, -0.025, 37, 1.2, gold)
    if (f.lastInRow) lance(11, 10, -0.65, 10, 2.8, silk)
  }
}
