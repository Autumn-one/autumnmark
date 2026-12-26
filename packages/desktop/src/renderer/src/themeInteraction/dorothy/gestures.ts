import { ease, glint, oval, stroke, trace, turn, wash } from '../arcs/ink'
import type { Design } from '../designs/motion'
import { bead, blue, gold, gust, light, pink, portal, scatter } from './magic'

const { sin, cos, PI } = Math

export const dorothy: Design = {
  charge(c, { t, a }) {
    light(c, 'charge', 0, 0, 90, a * 0.45)
    for (let i = 0; i < 4; i++) {
      const angle = i * PI / 2 + a * (1 + t)
      const radius = 45 - t * 28
      gust(c, angle / turn, radius, i * 0.64, i % 2 ? blue : pink)
      bead(c, cos(angle) * radius, sin(angle) * radius, 2.4 + t)
    }
    wash(c, 0, 0, 7 + t * 13, '#fff3eaca')
    glint(c, 0, 0, 6 + t * (6 + sin(a * 4)), '#ffffff')
  },
  release(c, { t, power }) {
    const rise = ease(3.5 * t)
    const size = (0.55 + power * 0.45) * rise
    c.translate(0, 23 - size * 22)
    light(c, 'tornado', 0, -2, 91 * size)
    for (let i = 0; i < 7; i++) {
      const p = (t * 1.7 + i / 7) % 1
      c.save()
      c.translate(3 * sin(p * turn), (22 - 48 * p) * size)
      gust(c, t * 3 + p, (8 + 35 * p) * size, -0.18, i % 2 ? pink : blue, 0.24)
      c.restore()
    }
    oval(c, 0, 24 * size, 52 * ease(t), 12 * ease(t), gold, 1.6 - t)
    scatter(c, t, 51, 32)
  },
  circle(c, { t, a }) {
    const radius = 30 + 4 * ease(t * 4)
    light(c, 'crest', 0, 0, 96)
    for (let i = 0; i < 3; i++) gust(c, a * 0.31 + i / 3, radius + i * 3.5, i, i === 1 ? gold : blue, 1)
    for (let i = 0; i < 9; i++) {
      const angle = a * 0.56 + i * turn / 9
      c.save()
      c.rotate(angle)
      c.translate(radius, 0)
      c.scale(0.78 + 0.5 * sin(a * 5 + i), 1)
      stroke(c, i % 2 ? '#c88aff' : '#a9edff', 0.65, 'M0 0L7 -2L6 1L16 -4')
      c.restore()
    }
    scatter(c, t, 57, 46, true)
  },
  middle(c, { t }) {
    const p = t * 2 - 1
    light(c, 'broom', -p * 20, p * 9, 78)
    oval(c, 0, 0, 5 + t * 10, 32 * ease(3 * t), gold, 1.1)
    scatter(c, t, 53, 23)
  },
  combo(c, { t, power }) {
    const count = power === 1 ? 5 : 3
    if (count === 5) light(c, 'fan', 0, 0, 88 * ease(t * 3))
    for (let i = 0; i < count; i++) {
      const a = (i - (count - 1) / 2) * 0.52
      const d = 42 * ease(t * 4 - i * 0.18)
      const x = sin(a) * d
      const y = 23 - cos(a) * d
      c.beginPath()
      c.moveTo(0, 23)
      c.lineTo(x, y)
      trace(c, pink, 0.65)
      oval(c, x, y, 5.6, 6.4, gold, 1)
      bead(c, x, y - 5, 2.7)
    }
  },
  flick(c, { t }) {
    const x = 80 * ease(t * 2) - 88
    light(c, 'dagger', x, 0, 103)
    glint(c, x + 46, 0, 7, '#ffffff')
    stroke(c, blue, 1.4, 'M-62 -3L25 0L-46 4')
  },
  wheel(c, { a, power }) {
    for (let i = 0; i < 2; i++) {
      c.beginPath()
      for (let x = -36; x <= 36; x++) {
        const y = sin(x * 0.12 - a * 2 + i * PI) * (4 + power * 9)
        c.lineTo(x, y)
      }
      trace(c, i ? pink : blue, 1 + power)
      glint(c, 36, sin(4.32 - a * 2 + i * PI) * (4 + power * 9), 3, gold)
    }
    scatter(c, a / turn, 30, 9)
  },
  dwell(c, { t }) {
    c.translate(0, -4 * sin(t * PI))
    light(c, 'hat', 0, 0, 71, -0.12 * sin(t * turn))
    glint(c, 21, -17, 5, gold)
    wash(c, 0, 4, 28, '#a68bff48')
  },
  stroke(c, { i }) {
    for (let j = 0; j < 4; j++) {
      oval(c, 4 + j * 8, 0, 5, j % 2 ? 1.2 : 2.7, gold, 1)
    }
    bead(c, 0, 0, 3.1)
    if (i % 2) glint(c, 2, -3, 3, '#ffffff')
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#63356b52'
    c.fillRect(-20, -9, 40, 18)
    stroke(c, gold, 0.94, 'M-20 9H20')
    if (firstInRow) bead(c, -18, 9, 2.5)
    if (lastInRow) bead(c, 18, 9, 2.5)
    glint(c, -20 + t * 40, 9, sin(t * PI) * 4, '#fffce8')
  },
  arrival(c, { t }) {
    c.translate(-50, -34)
    portal(c, true, 100, 68, t)
  },
  departure(c, { t }) {
    c.translate(-50, -34)
    portal(c, false, 100, 68, t)
  }
}
