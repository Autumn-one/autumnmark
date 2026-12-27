import type { Frame, Pen, Reaction } from '../arcs/ink'
import type { Design } from '../designs/motion'
import type { Point } from '../canvas'
import { coverSelector } from '../../themeCovers/library'
import { disk, fract, glow, poly, rand } from './brush'
import { glint } from './motion'
import { fullCharge, renderEffect } from './stage'

export { addGlow } from './stage'

// Slot one is the default cover (Kurama). The first nine drawings are indexed by tail count minus one.
export const beastIndex = (slot: number) => slot >= 2 && slot <= 9 ? slot - 2 : 8
export const coverSlot = (beast: number) => beast === 8 ? 1 : beast + 2

export function chapterSlot(host: HTMLElement, y?: number): number {
  const headings = host.querySelectorAll<HTMLElement>(coverSelector)
  if (!headings.length) {
    const container = host.querySelector('.mu-container')
    return container ? Number(getComputedStyle(container).getPropertyValue('--bijuu-first')) || 1 : 1
  }
  const top = y ?? host.getBoundingClientRect().top + 48
  let index = 0
  let end = headings.length
  while (index + 1 < end) {
    const mid = (index + end) >> 1
    if (headings[mid].getBoundingClientRect().top <= top) index = mid
    else end = mid
  }
  return Number(getComputedStyle(headings[index]).getPropertyValue('--am-slot')) || 1
}

export const effects = {
  circle: 0, click: 1, double: 2, middle: 3, wheel: 4, dwell: 5, hover: 6,
  context: 7, release: 8, open: 9, leave: 10, arrival: 11, departure: 12, flick: 13,
  combo: 14, selection: 15, type: 16
} as const
export type Effect = keyof typeof effects
export const durations: Record<Effect, number> = {
  circle: 2400, click: 1260, double: 1880, middle: 1940, wheel: 1580, dwell: 2200,
  hover: 2200, context: 1770, release: 3300, open: 1900, leave: 1590, arrival: 1700,
  departure: 1570, flick: 1470, combo: 2100, selection: 1450, type: 1060
}
export const techniques = Object.keys(effects) as Effect[]
export const chapterGestures: Effect[] = ['flick', 'arrival', 'departure', 'open', 'leave']

const casts: Record<Exclude<Reaction, 'scene'>, Effect> = {
  click: 'click', double: 'double', context: 'context', hover: 'hover', save: 'type', reward: 'circle'
}

export function bijuuReaction(c: Pen, frame: Frame) {
  const { width, height, t, kind, slot } = frame
  const beast = beastIndex(slot)
  const cover = kind === 'scene'
  const id = cover ? beast : effects[casts[kind]]
  const scale = cover ? Math.min(width / 1050, height / 510) : Math.min(width, height) / 590
  renderEffect(c, id, t, width * (cover ? 0.66 : 0.5), height / 2, scale, { beast })
}

export function scaleTrail(c: Pen, points: readonly Point[], time: number) {
  points.forEach(({ x, y }, i) => {
    const previous = points[i - 1]
    const life = (i + 1) / points.length
    c.save()
    c.globalAlpha *= life
    if (previous && Math.hypot(x - previous.x, y - previous.y) < 140) {
      const d = Math.sin(life * 4) * 5
      poly(c, [[x, y + d], [previous.x, previous.y + d]], '#edc65b', 1.6)
      poly(c, [[x, y - d], [previous.x, previous.y - d]], '#a7e379', 1)
    }
    for (let k = 0; k < 4; k++) {
      const seed = x + 3 * y + k
      const f = fract(rand(seed) + time * .52)
      const dx = x + (rand(seed + 12) - .5) * (42 - life * 33)
      const dy = y + (f - .5) * (53 - life * 41)
      const tone = ['#ffc266','#c0e179','#ffefad','#96e7cd'][k]
      if (!k) glow(c, dx, dy, 11, tone, .62)
      if (k === 2 && rand(seed) > .7) glint(c, dx, dy, 5, tone)
      else disk(c, dx, dy, 1 + rand(seed + 5) * 2.5, tone, 0, 1.2, f * 5)
    }
    c.restore()
  })
}

export const bijuu: Design = {
  charge(c, { t, a }) {
    c.scale(.16, .16)
    fullCharge(c, t, a * .26)
  },
  release(c, { t }) {
    renderEffect(c, effects.release, .58 + .42 * t, 0, 0, .144)
  },
  middle(c, { t }) {
    renderEffect(c, effects.middle, t, 0, 0, .16)
  },
  combo(c, { t }) {
    renderEffect(c, effects.combo, t, 0, 0, .113)
  },
  circle(c, { t, a }) {
    renderEffect(c, effects.circle, t, 0, 0, .18, { spin: Math.sign(a) || 1 })
  },
  arrival(c, { t, i }) {
    renderEffect(c, effects.arrival, t, 0, 0, .15, { beast: i })
  },
  departure(c, { t, i }) {
    renderEffect(c, effects.departure, t, 0, 0, .15, { beast: i })
  },
  flick(c, { t, i }) {
    renderEffect(c, effects.flick, t, 0, 0, .14, { beast: i })
  },
  wheel(c, { t, a }) {
    renderEffect(c, effects.wheel, t, 0, 0, .15, { dir: Math.sign(a) || 1 })
  },
  dwell(c, { t }) {
    renderEffect(c, effects.dwell, t, 0, 0, .17)
  },
  stroke(c, { t }) {
    const dy = Math.sin(t * 5) * 3
    poly(c, [[0, 0], [18, dy], [32, 0]], '#ffe698', 2)
    glint(c, 18, dy, 3, '#e5ff8f')
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#ee8a36a6'
    c.fillRect(-20, -10, 40, 20)
    for (const side of [-1, 1]) {
      poly(c, [[-20, side * 9], [0, side * 10], [20, side * 9]], '#ffc358', 1.5)
      const x = side * 17
      if (side === -1 ? firstInRow !== false : lastInRow !== false) {
        glint(c, x, 0, t * 5, '#ffae54')
      }
    }
  }
}
