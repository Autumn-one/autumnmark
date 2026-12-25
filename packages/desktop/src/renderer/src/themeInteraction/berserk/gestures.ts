import { dot, ease, fill, glint, oval, stroke, unit, wash, type Pen } from '../arcs/ink'
import { feather, fracture, line, seed, white } from '../arcs/particles'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import { barrel, blast, blood, brand, cut, eclipse, ember, steel } from './ink'

function projectile(c: Pen, t: number, knife: boolean) {
  if (t <= 0) return
  c.save()
  const x = ease(t * 1.65) * (knife ? 72 : 109)
  c.translate(x, 0)
  const trail = c.createLinearGradient(-58, 0, 0, 0)
  trail.addColorStop(0, '#fed8a100')
  trail.addColorStop(1, '#ffe2be')
  line(c, -58, 0, 0, 0, trail, 1.2)
  const shape = knife
    ? 'M-38 -1L-26 -1 -24 -5 -20 -4 0 0 -20 4 -24 5 -26 1 -38 1Z'
    : 'M-48 0L-57 -4 -46 -3 -43 -1 -9 -1 -11 -4 0 0 -11 4 -9 1 -43 1 -46 3 -57 4Z'
  fill(c, '#726151', shape)
  stroke(c, '#fee7c5', 0.85, shape)
  line(c, -22, 0, 0, 0, white, 0.8)
  if (t > 0.25) {
    wash(c, 0, 0, 11, '#eb4016ad')
    glint(c, 0, 0, 6, white)
  }
  c.restore()
}

export function counter(c: Pen, t: number) {
  cut(c, t, 0.9, steel)
  if (t > 0.18) cut(c, (t - 0.18) / 0.82, -0.76, ember)
}

export function nightfall(c: Pen, t: number, opening: boolean) {
  const spread = ease(opening ? t : 1 - t)
  const shadow = c.createLinearGradient(0, -30, 0, 121)
  shadow.addColorStop(0, '#100a0bfd')
  shadow.addColorStop(0.46, '#100a0bbb')
  shadow.addColorStop(1, '#100a0b00')
  for (let i = 0; i < 28; i++) {
    const side = i % 2 ? 1 : -1
    c.save()
    c.translate((Math.floor(i / 2) - 6.5) * 30, side * (spread * 133 + seed(i) * 28 + 14))
    c.scale(1, side)
    c.rotate(-0.19)
    c.globalAlpha *= 1 - Math.abs(Math.floor(i / 2) - 6.5) / 8
    c.fillStyle = shadow
    c.fill(new Path2D('M-36 132L-21 27 0 -30 15 12 26 132Z'))
    line(c, 0, -30, -13, 5, blood, 1.5)
    c.restore()
  }
  if (opening) {
    for (let i = 0; i < 13; i++) {
      c.save()
      c.translate((seed(i) - 0.5) * 410 + 96 * t, (seed(i + 5) - 0.5) * 178 + t * 131 - 46)
      c.rotate(i + t * 3)
      const size = 0.3 + seed(i + 3) * 0.56
      c.scale(size, size)
      feather(c, i % 3 ? '#dbd2bf' : '#925e46')
      c.restore()
    }
    cut(c, t, -0.23, steel)
  } else {
    wash(c, 0, 0, 135, '#c91a16bf')
    brand(c, ease(t * 3))
  }
}

export const berserk: Design = {
  charge(c, { power, a }) {
    c.scale(0.3, 0.3)
    barrel(c, power, a)
  },
  release(c, { t }) {
    c.scale(0.21, 0.21)
    blast(c, t)
  },
  middle(c, { t }) {
    c.scale(0.79, 0.79)
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(-28, (i - 2) * 4)
      c.rotate((i - 2) * 0.34)
      projectile(c, unit(t * 1.32 - i * 0.065), true)
      c.restore()
    }
  },
  circle(c, { t, a }) {
    c.scale(0.22, 0.22)
    eclipse(c, t, false, Math.sign(a))
  },
  combo(c, { t }) {
    c.scale(0.21, 0.21)
    counter(c, t)
  },
  stroke(c, { t }) {
    for (let i = 0; i < 2; i++) {
      const y = i === 0 ? 3 : 5 + 0.5 * t
      oval(c, 8 + i * 16, 0, 10, y, '#271e1b', 3.4)
      oval(c, 8 + i * 16, 0, 10, y, i ? '#dfd0bb' : '#9c9289', 1.85)
      line(c, 4 + i * 16, -y, 12 + i * 16, -y, white, 0.9)
    }
  },
  flick(c, { t }) {
    c.translate(-54, 0)
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(0, (i - 1) * 13)
      projectile(c, unit(t * 1.43 - i * 0.16), false)
      c.restore()
    }
  },
  dwell(c, { t }) {
    c.scale(0.35, 0.35)
    const r = ease(t * 2.7)
    for (let j = 0; j < 12; j++) fracture(c, j * Math.PI / 6, r * (78 + seed(j) * 68), j, blood)
    wash(c, 0, 0, 94, '#c4100acc')
    brand(c, r)
  },
  wheel(c, { a, power }) {
    for (let i = 0; i < 13; i++) {
      const p = (seed(i) + a / 5) % 1
      c.save()
      c.translate(p * 107 - 49, (seed(i + 13) - 0.5) * 82 + Math.cos(i + a * 0.7) * 6)
      c.rotate(i + a * 0.33)
      const s = 0.18 + 0.22 * seed(i) + power * 0.1
      c.scale(s, s)
      c.globalAlpha *= Math.sin(p * Math.PI)
      feather(c, i % 3 ? '#a9735b' : '#efe7db')
      c.restore()
    }
  },
  arrival(c, { t }) {
    c.scale(0.2, 0.2)
    nightfall(c, t, true)
  },
  departure(c, { t }) {
    c.scale(0.2, 0.2)
    nightfall(c, t, false)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    c.fillStyle = '#df533d48'
    c.fillRect(-20, -9, 40, 18)
    line(c, -20, 8, 20, 8, '#ec6855', 1.5)
    for (const x of [-13, 1, 15]) {
      c.save()
      c.translate(x, 8)
      c.scale(1, 0.4 + 0.6 * t)
      fill(c, '#ff826b', 'M0 0Q-3 -1 -5 -8L4 0Z')
      c.restore()
    }
    if (firstInRow) glint(c, -18, 8, 5, white)
    if (lastInRow) glint(c, 18, 8, 5, white)
  }
}

export function emberTrail(c: Pen, points: Point[]) {
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i]
    const weight = i / points.length
    const x = to.x + (seed(i + 2) - 0.5) * 12
    const y = to.y + (seed(i + 7) - 0.5) * 24 - (1 - weight) * 26
    c.save()
    c.globalAlpha *= weight
    line(c, from.x, from.y, to.x, to.y, ember, 1.4)
    line(c, from.x, from.y + 4, to.x, to.y + 4, blood, 1.1)
    wash(c, x, y, 7, '#ff542e88')
    dot(c, x, y, seed(i) + 0.7, i % 2 ? ember : white)
    c.restore()
  }
}
