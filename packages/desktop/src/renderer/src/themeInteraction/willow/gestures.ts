import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import { dot, ease, glint, oval, turn, unit, wash, type Pen } from '../arcs/ink'
import { arc, gold, grove, jade, leaf, scatter, sprite } from './art'
import { willowTransition } from './scenes'

export function willowTrail(c: Pen, points: Point[]) {
  const last = points.at(-1)
  if (!last) return
  c.lineCap = 'round'
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1]
    const end = points[i]
    const fraction = i / points.length
    const angle = Math.atan2(end.y - start.y, end.x - start.x)
    c.save()
    c.globalAlpha *= fraction
    c.beginPath()
    c.moveTo(start.x, start.y)
    c.lineTo(end.x, end.y)
    c.strokeStyle = gold
    c.lineWidth = 0.45 + fraction
    c.stroke()
    if (i % 5 === 0) leaf(c, end.x, end.y, 11 * fraction, angle + Math.sin(i) * 0.75)
    else dot(c, end.x, end.y + Math.sin(i) * 4, 1.1 * fraction, jade)
    c.restore()
  }
  const anchor = points[Math.max(0, points.length - 5)]
  const angle = Math.atan2(last.y - anchor.y, last.x - anchor.x)
  const size = Math.min(54, Math.hypot(last.y - anchor.y, last.x - anchor.x) * 1.5)
  sprite(c, 'trail', last.x - Math.cos(angle) * size / 2, last.y - Math.sin(angle) * size / 2, size, angle + 0.5)
  glint(c, last.x, last.y, 5, gold)
}

export const willow: Design = {
  charge(c, { power, a }) {
    const pulse = 1 + 0.04 * Math.sin(a * 4)
    const orbit = 49 - 21 * power
    wash(c, 0, 0, 44 * pulse, '#91ef9c65')
    for (let i = 0; i < 3; i++) {
      const angle = a + turn * i / 3
      arc(c, orbit, angle, 1.58, 0.86)
      leaf(c, orbit * Math.cos(angle), orbit * Math.sin(angle), 11, angle + 1.6)
    }
    sprite(c, 'seed', 0, 0, (72 + 76 * power) * pulse)
    scatter(c, 1 - a % 1, 51, 29, -a * 0.3)
  },
  release(c, { t, power }) {
    const expand = ease(t * 1.8)
    wash(c, 0, 0, 37 * expand, '#ffe2829a')
    sprite(c, 'nova', 0, 0, 112 * expand, t * 0.13)
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4
      const r = (17 + (i % 5) * 4 + t * 10) * expand
      leaf(c, Math.cos(a) * r, Math.sin(a) * r, (6 + 7 * power) * (1 - t), a + t)
    }
    scatter(c, t, 56, 45, t * 0.24)
    glint(c, 0, 0, 26 * (1 - t) ** 2, '#ffffda')
  },
  middle(c, { t }) {
    const scale = ease(t * 2.5)
    sprite(c, 'worlds', 0, 0, 99 * scale, 0.2 * (1 - scale))
    for (let i = -1; i <= 1; i++) {
      const x = i * 25 * scale
      const y = -i * 12 * scale
      const pulse = unit(t * 2.7 - (i + 1) * 0.6)
      wash(c, x, y, 18, '#b7eb9d38')
      glint(c, x - 4, y - 8, Math.sin(pulse * Math.PI) * 9, gold)
    }
  },
  circle(c, { t, a }) {
    grove(c, t, a * 0.25)
  },
  combo(c, { t, power }) {
    const reach = ease(t * 2.8)
    sprite(c, 'blades', 34 * (reach - 1), 24 * (1 - reach), 99 * reach)
    if (power === 1 && t > 0.25) {
      c.save()
      c.scale(-1, 1)
      sprite(c, 'blades', 0, 0, 98 * ease((t - 0.25) * 3))
      c.restore()
    }
    for (let i = -1; i <= 1; i++) glint(c, 75 * reach - 37, 24 - 44 * reach + 10 * i, 5, gold)
    scatter(c, t, reach * 47, 25)
  },
  stroke(c, { t, i }) {
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(14, Math.sin(i) * 3, 32, 0)
    c.strokeStyle = gold
    c.lineWidth = 1.2
    c.stroke()
    leaf(c, 9, 0, 18, (i % 2 ? 0.9 : -0.7) + 0.12 * t)
    if (i % 3 === 0) dot(c, 21, 12 + t * 4, 1.65, gold)
  },
  flick(c, { t }) {
    const lead = 113 * ease(t * 1.45) - 68
    sprite(c, 'dart', lead - 51, 0, 112)
    glint(c, lead, -3, 9, '#fffce3')
    for (let i = 0; i < 10; i++) {
      const x = lead - i * 6
      dot(c, x, (1 - t) * Math.sin(i * 6.9) * i * 2.3, 0.8, gold)
    }
  },
  dwell(c, { t, a }) {
    const swing = Math.sin(a * 0.67)
    sprite(c, 'dew', 0, -8 + swing, 86 * ease(t * 4), swing * 0.04)
    glint(c, 5, 13 + swing, 3 + swing, gold)
    oval(c, 5, 24, 14 + 6 * swing, 2.4, '#f4d38995', 0.7)
  },
  wheel(c, { a, power }) {
    c.rotate(-Math.PI / 2)
    sprite(c, 'wind', 0, 0, 108 + 27 * power)
    for (let i = 0; i < 12; i++) {
      const p = (a / turn + i / 12) % 1
      const phase = p * turn * 2 + i
      leaf(c, Math.cos(phase) * (9 + p * 16), 79 * p - 41, 5 + power * 4, phase)
    }
  },
  arrival(c, { t }) {
    c.translate(-50, -16)
    willowTransition(c, true, 100, 32, t)
  },
  departure(c, { t }) {
    c.translate(-50, -16)
    willowTransition(c, false, 100, 32, t)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#64ce9838'
    c.fillRect(-20, -9, 40, 18)
    c.fillStyle = gold
    c.fillRect(-20, 8, 40 * ease(t), 0.82)
    if (firstInRow && lastInRow) sprite(c, 'rule', 0, 8, 43)
    if (firstInRow) leaf(c, -20, 8, 9, -0.38)
    if (lastInRow) leaf(c, 20, 8, 9, Math.PI + 0.42)
  }
}
