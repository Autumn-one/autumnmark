import type { Pen } from '../arcs/ink'
import { sandBone, sandTrail } from './gestures'
import { coffin, place, seal, strike } from './ink'

export const sandEffects = [
  'click', 'context', 'charge', 'release', 'middle', 'circle', 'hover', 'arrival',
  'departure', 'flick', 'stroke', 'combo', 'wheel', 'dwell', 'selection', 'writing'
] as const

export function paintSandEffect(c: Pen, kind: typeof sandEffects[number], t: number) {
  const phase = { t, a: t * 6, power: 1, i: 0, accent: '#b44326' }
  if (kind === 'click') coffin(c, t)
  else if (kind === 'context') strike(c, t, true)
  else if (kind === 'writing') {
    c.scale(2.2, 2.2)
    seal(c, t)
  } else if (kind === 'arrival' || kind === 'departure') {
    c.translate(0, 194)
    sandBone[kind](c, phase)
  } else if (kind === 'hover' || kind === 'stroke') {
    const path = Array.from({ length: 2 + Math.round(66 * t) }, (_, i) => ({
      x: i * 10 - 330, y: Math.sin(i * 0.1) * 70
    }))
    if (kind === 'hover') {
      sandTrail(c, path)
      return
    }
    for (let i = 1; i < path.length; i += 3) {
      const p = path[i]
      place(c, p.x, p.y, Math.atan2(p.y - path[i - 1].y, 10), 1.15)
      sandBone.stroke(c, { ...phase, i })
      c.restore()
    }
  } else if (kind === 'selection') {
    c.scale(3, 3)
    for (let i = 0; i < 5; i++) {
      place(c, (i - 2) * 40, 0)
      sandBone.selection(c, { ...phase, i, firstInRow: i === 0, lastInRow: i === 4 })
      c.restore()
    }
  } else {
    if (kind === 'wheel') c.rotate(Math.PI / 2)
    const scale = kind === 'release' || kind === 'combo' || kind === 'middle' ? 6.8 : 4
    c.scale(scale, scale)
    sandBone[kind](c, phase)
  }
}
