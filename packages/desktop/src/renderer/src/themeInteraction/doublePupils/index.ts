import type { Frame, Pen } from '../arcs/ink'
import type { Design, Shape } from '../designs/motion'
import { charge, flare, paint, prism, ribbon, segment, type Technique } from './ink'

export { techniques } from './ink'

// Keep fine chains and lightning at their illustration weight on the 50-unit gesture stage.
function seal(kind: 'charge' | 'release' | 'middle' | 'circle' | 'combo' | 'dwell' | 'enter' | 'leave'): Shape {
  return (c, { t, a, power }) => {
    c.save()
    c.scale(0.25, 0.25)
    if (kind === 'charge') {
      c.globalCompositeOperation = 'lighter'
      charge(c, power, 200, a * 0.26)
    } else {
      const radius = kind === 'enter' || kind === 'leave' ? 144 : 200
      paint(c, kind, t, 0, 0, radius)
    }
    c.restore()
  }
}

export const doublePupils: Design = {
  charge: seal('charge'),
  release: seal('release'),
  middle: seal('middle'),
  circle: seal('circle'),
  combo: seal('combo'),
  dwell: seal('dwell'),
  arrival: seal('enter'),
  departure: seal('leave'),
  flick: (c, { t }) => paint(c, 'flick', t, 0, 0, 78),
  wheel: (c, { t }) => paint(c, 'wheel', t, 0, 0, 42),
  stroke(c, { path, power }) {
    c.globalCompositeOperation = 'lighter'
    ribbon(
      c,
      path ?? [
        { x: -12, y: 0 },
        { x: 12, y: 0 }
      ],
      true,
      power
    )
  },
  selection(c, { firstInRow, lastInRow, t }) {
    segment(c, -20, 9, 20, 9, '#ffd590', 1.25)
    if (firstInRow) prism(c, -18, 8, 5, 0, '#73e8dd')
    if (lastInRow) prism(c, 18, 8, 5, 0, '#73e8dd')
    flare(c, t * 40 - 20, 9, 10, '#ffc467', 0.75)
  }
}

const seals = [
  ['chapter', 0.42, 0.5, 0.61],
  ['middle', 0.68, 0.6, 0.69],
  ['release', 0.71, 0.73, 0.68],
  ['mend', 0.685, 0.43, 0.48],
  ['eclipse', 0.6, 0.26, 0.54]
] as const

const responses = {
  click: ['click', 0.34],
  context: ['right', 0.26],
  double: ['mend', 0.37],
  save: ['save', 0.38],
  reward: ['task', 0.38],
  hover: ['move', 0.26]
} as const

export function doublePupilsResponse(c: Pen, { kind, t, width, height, slot }: Frame) {
  if (kind === 'scene') {
    const [effect, x, y, size] = seals[slot - 1] ?? seals[0]
    paint(c, effect, t, x * width, y * height, size * height)
    return
  }
  const [effect, size] = responses[kind]
  paint(c, effect, t, width / 2, height / 2, Math.min(width, height) * size)
}

export type Writing = 'open' | 'leave' | 'type' | 'chapter' | 'quote' | 'allDone' | 'focus'

export function paintWriting(c: Pen, kind: Writing, t: number, width: number, height: number) {
  const effect = kind === 'open' ? 'enter' : kind === 'chapter' ? 'heading' : kind
  const rule = kind === 'chapter' || kind === 'quote'
  const radius = rule ? width * 0.47 : Math.min(height, width) * 0.36
  paint(c, effect, t, width / 2, height / 2, radius)
}

export function paintPreview(c: Pen, kind: Technique, t: number) {
  const radius = kind === 'circle' ? 151 : kind === 'right' ? 174 : 191
  paint(c, kind, t, 0, kind === 'charge' ? 42 : 0, radius, -0.32)
}
