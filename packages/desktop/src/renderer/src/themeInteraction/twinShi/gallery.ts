import type { Pen } from '../arcs/ink'
import { featherTrail, twinShi } from './gestures'
import { arenaTransition, boneGlyph, duelResponse } from './scenes'

export const duelEffects = [
  'click', 'context', 'charge', 'middle', 'circle', 'hover', 'combo', 'stroke', 'flick',
  'dwell', 'wheel', 'arrival', 'departure', 'scene', 'selection', 'writing', 'save', 'reward'
] as const

export function paintDuelEffect(c: Pen, kind: typeof duelEffects[number], t: number) {
  const phase = { t, a: t * 6, power: 1, i: 0, accent: '#ffba45' }
  if (kind === 'arrival' || kind === 'departure') {
    c.translate(-480, -230)
    arenaTransition(c, kind === 'arrival', 960, 460, t)
  } else if (kind === 'writing') {
    c.scale(4, 4)
    boneGlyph(c, 0, 0, t)
  } else if (kind === 'hover' || kind === 'stroke') {
    const points = Array.from({ length: 2 + Math.round(66 * t) }, (_, i) => ({
      x: i * 10 - 330, y: Math.sin(i * 0.1) * 70
    }))
    if (kind === 'hover') {
      featherTrail(c, points)
      return
    }
    for (let i = 1; i < points.length; i += 3) {
      c.save()
      c.translate(points[i].x, points[i].y)
      c.rotate(Math.atan2(points[i].y - points[i - 1].y, 10))
      twinShi.stroke(c, { ...phase, i })
      c.restore()
    }
  } else if (kind === 'selection') {
    c.scale(3, 3)
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate((i - 2) * 40, 0)
      twinShi.selection(c, { ...phase, i, firstInRow: i === 0, lastInRow: i === 4 })
      c.restore()
    }
  } else if (kind === 'click' || kind === 'context' || kind === 'scene' || kind === 'save' || kind === 'reward') {
    if (kind === 'scene') c.translate(-960 * 0.67, -460 * 0.52)
    const size = kind === 'save' ? 380 : 760
    duelResponse(c, {
      kind, t, width: kind === 'scene' ? 960 : size, height: kind === 'scene' ? 460 : size,
      origin: { x: 0, y: 0 }, full: true, slot: 1, step: 0, side: 1
    })
  } else if (kind === 'charge') {
    c.scale(4, 4)
    if (t < 0.38) twinShi.charge(c, { ...phase, power: t / 0.38 })
    else twinShi.release(c, { ...phase, t: (t - 0.38) / 0.62 })
  } else {
    if (kind === 'wheel') c.rotate(Math.PI / 2)
    if (kind === 'flick') c.translate(-60, 0)
    c.scale(4, 4)
    twinShi[kind](c, phase)
  }
}
