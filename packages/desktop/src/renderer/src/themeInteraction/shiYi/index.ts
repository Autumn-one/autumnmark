import type { Frame, Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import { diamond, gold, ivory, path, ribbon, rnd, star, teal } from './ink'
import { technique } from './techniques'

export const shiYi: Design = {
  charge(c, { power, a }) {
    technique(c, 'charge', 0.036 + 0.413 * power + 0.007 * Math.sin(a * 3), 80)
  },
  release(c, { t }) {
    technique(c, 'charge', 0.46 + t * 0.54, 58)
  },
  middle(c, { t }) {
    technique(c, 'middle', t, 60)
  },
  circle(c, { t, a }) {
    technique(c, 'circle', t, 77, a < 0 ? -1 : 1)
  },
  combo(c, { t }) {
    technique(c, 'combo', t, 69)
  },
  stroke(c, { power }) {
    path(
      c,
      [
        [0, 0],
        [32, 0]
      ],
      gold,
      2.7 * power
    )
    path(
      c,
      [
        [0, 3],
        [32, 3]
      ],
      ivory,
      0.9
    )
    diamond(c, 15, 0, 6, Math.PI / 2, teal)
  },
  flick(c, { t }) {
    technique(c, 'flick', t, 108)
  },
  dwell(c, { t }) {
    technique(c, 'dwell', t, 84)
  },
  wheel(c, { t }) {
    c.rotate(-Math.PI / 2)
    technique(c, 'wheel', t, 67)
  },
  arrival(c, { t }) {
    technique(c, 'arrival', t, 70)
  },
  departure(c, { t }) {
    technique(c, 'departure', t, 66)
  },
  selection(c, { firstInRow, lastInRow, a }) {
    c.fillStyle = '#238e854d'
    c.fillRect(-20, -10, 40, 20)
    for (const y of [-9, 9]) {
      path(
        c,
        [
          [-20, y],
          [20, y]
        ],
        gold,
        1
      )
      diamond(c, 0, y, 2.6, Math.PI / 2, teal)
    }
    if (firstInRow) star(c, -17, 0, 7, ivory, a)
    if (lastInRow) star(c, 17, 0, 7, ivory, -a)
  }
}

export function jadeTrail(c: Pen, points: readonly Point[]) {
  ribbon(
    c,
    points.map(({ x, y }) => [x, y])
  )
}

export function shiYiResponse(c: Pen, { width, height, t, kind, full }: Frame) {
  if (kind === 'scene') {
    c.translate(width * 0.65, height * 0.52)
    technique(c, 'scene', t, Math.min(height * 0.92, width * 0.38) * (full ? 1 : 0.76))
    return
  }
  c.translate(width / 2, height / 2)
  const effect = kind === 'double' ? 'combo' : kind === 'hover' ? 'click' : kind
  const scale = effect === 'context' ? 0.63 : effect === 'click' ? 0.5 : 0.72
  technique(c, effect, t, Math.min(width, height) * scale)
}

export function shiYiPage(c: Pen, enter: boolean, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  technique(c, enter ? 'arrival' : 'departure', t, Math.min(width, height) * 0.62)
}

export function shiYiLetter(c: Pen, width: number, height: number, t: number) {
  c.translate(width / 2, height * 0.6)
  technique(c, 'writing', t, 68)
}

export function jadeDust(c: Pen, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 1; i <= (full ? 38 : 16); i++) {
    const phase = (rnd(i) + seconds * (0.044 + rnd(i + 7) * 0.06)) % 1
    const x = width * rnd(i * 17) + 8 * Math.sin(seconds + i)
    c.globalAlpha = Math.sin(phase * Math.PI) * 0.64
    star(c, x, height * (1 - phase), 1 + rnd(i * 11) * 4, i % 3 ? gold : teal, i + seconds * 0.23)
  }
  c.restore()
}
