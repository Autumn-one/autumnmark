import { cos, ease, fill, oval, sin, stroke, turn, type Design } from '../designs/motion'
import { blade, cell, ivory, membrane, nerve, rust, teal } from './ink'
import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'

function edge(c: Pen, amount: number, phase: number, retreat: boolean) {
  c.translate(-43, 0)
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.26
    const length = 71 + sin(i * 13) * 13
    const color = i % 2 ? rust : teal
    nerve(c, angle, length, amount, phase + i, color)
    if (retreat) cell(c, length * amount * cos(angle), length * amount * sin(angle), 3.7, phase, color)
  }
}

export const parasyte: Design = {
  charge(c, { a, t }) {
    for (let i = 0; i < 4; i++) {
      c.save()
      c.rotate(i * turn / 4 + a * 0.36)
      fill(c, i % 2 ? '#e28461e0' : '#efbd83e0', 'M0 -5C47 -18 47 25 22 38Q44 10 0 0Z')
      stroke(c, '#763627', 0.8, 'M0 -5C47 -18 47 25 22 38Q44 10 0 0')
      stroke(c, ivory, 1.1, 'M0 -3Q41 -10 30 25')
      c.restore()
    }
    cell(c, 0, 0, 7 + t * 5 + sin(a), a, teal)
  },
  release(c, { t, a, power }) {
    const open = ease(t * 2.8)
    for (const side of [0, Math.PI]) {
      blade(c, side + (1 - open) * 0.7, (42 + power * 12) * open)
      nerve(c, side + 0.33, 24, open, a, teal)
    }
    cell(c, 0, 0, 4, a, rust)
  },
  combo(c, { t, a, power }) {
    const blades = power === 1 ? 5 : 3
    for (let i = 0; i < blades; i++) {
      const angle = i * turn / blades + a * 0.31
      nerve(c, angle, 12, 1, a, rust)
      blade(c, angle, 46 * ease(t * 3))
    }
  },
  middle(c, { t, a }) {
    for (let i = 0; i < 3; i++) {
      membrane(c, i * turn / 6 + sin(a), ease(t * 3), a + i, i === 1 ? rust : teal)
    }
  },
  dwell(c, { t, a }) {
    for (let i = 0; i < 4; i++) nerve(c, i * turn / 4 + 0.25, 35, ease(t * 4), a * 0.32 + i, rust)
    membrane(c, -0.31, 0.54 * ease(t * 5), a * 0.7, rust)
  },
  flick(c, { t }) {
    c.translate(-35 + ease(t * 1.6) * 21, 6)
    blade(c, 0, 56)
    fill(c, rust, 'M-73 0Q-40 6 12 -3Q-20 7 -73 0')
  },
  wheel(c, { a, power }) {
    for (let i = -1; i <= 1; i++) {
      c.save()
      c.translate(7 * sin(a + i), i * 6)
      c.scale(0.55 + power * 0.5, 0.72)
      const color = i ? rust : teal
      fill(c, color, 'M-22 0C-3 -12 7 10 25 0Q12 10 1 2Q-8 -4 -22 0')
      cell(c, 13, 3, 1.7, a + i, color)
      c.restore()
    }
  },
  circle(c, { t, a }) {
    const radius = 40 * ease(t * 3)
    c.rotate(a * 0.26)
    for (const side of [-1, 1]) {
      c.beginPath()
      for (let j = 0; j <= 96; j++) {
        const angle = j * turn / 96
        const r = radius + 3.2 * sin(angle * 6 - a) * side
        c.lineTo(r * cos(angle), r * sin(angle))
      }
      c.strokeStyle = side === 1 ? rust : teal
      c.lineWidth = 1.2
      c.stroke()
    }
    for (let i = 0; i < 6; i++) {
      const theta = i * turn / 6 + a / 6
      cell(c, radius * cos(theta), radius * sin(theta), 5.2, a + i, i % 2 ? rust : teal)
    }
  },
  stroke(c, { i, a }) {
    fill(c, rust, 'M-3 -3Q6 -6 16 -3T35 -3V3Q25 6 16 3T-3 3Z')
    stroke(c, '#ffca99', 1.5, 'M-3 -1Q6 -4 16 -1T35 -1')
    cell(c, 15, 0, 3, a + i, '#72241e')
  },
  arrival(c, { t, a }) {
    edge(c, ease(t * 2), a, false)
  },
  departure(c, { t, a }) {
    edge(c, 1 - ease(t * 0.84), a, true)
  },
  selection(c, { a, t, i }) {
    c.fillStyle = '#ec9c6140'
    c.fillRect(-20, -9, 40, 18)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, side)
      stroke(c, rust, 0.75, 'M-20 -8Q-10 -6 0 -8T20 -8')
      c.scale(t, 1)
      fill(c, rust, 'M-6 -8Q1 -12 12 -12Q5 -11 -1 -8Z')
      oval(c, -6, -8, 2.2, 1.3, rust, 0.65)
      cell(c, -6, -8, 1.2, a + i, rust)
      c.restore()
    }
  }
}

export function nerveTrail(c: Pen, points: Point[]) {
  if (!points.length) return
  if (points.length === 1) {
    cell(c, points[0].x, points[0].y, 3, 1, rust)
    return
  }
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    c.beginPath()
    c.moveTo(from.x, from.y)
    c.lineTo(to.x, to.y)
    c.strokeStyle = rust
    c.lineWidth = 0.35 + 2 * sin(i / points.length * Math.PI)
    c.stroke()
  }
  const middle = Math.floor(points.length / 2)
  const { x, y } = points[middle]
  const prev = points[middle - 1]
  const angle = Math.atan2(y - prev.y, x - prev.x)
  c.translate(x, y)
  nerve(c, angle - 0.56, 22, 1, 1.3, rust)
  nerve(c, angle + 0.67, 16, 1, 3, teal)
  cell(c, 0, 0, 3, 1, rust)
}
