import { cos, dot, ease, fill, oval, sin, stroke, turn, wash, type Design } from '../designs/motion'
import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { bird, crystal, fire, flare, glow, gold, ice, lightning, noise, sparks, wall, white } from './ink'

export function pathTrail(c: Pen, points: Point[], now: number) {
  const tip = points.at(-1)
  if (!tip) return
  const origin = points[0]
  const color = c.createLinearGradient(origin.x, origin.y, tip.x, tip.y)
  color.addColorStop(0, '#5296ff00')
  color.addColorStop(0.6, ice)
  color.addColorStop(1, '#f8ffff')
  for (let j = 0; j < 5; j++) {
    c.beginPath()
    for (let i = 0; i < points.length; i++) {
      const p = points[i]
      const u = (i + 1) / points.length
      const spread = j * (1 - u)
      c.lineTo(p.x + cos(i + j) * spread, p.y + sin(u * 14 + j + now / 180) * spread * 3.6)
    }
    c.lineWidth = j ? 0.85 : 2
    c.strokeStyle = color
    c.stroke()
  }
  flare(c, tip.x, tip.y, 8, ice)
}

export function coordinate(c: Pen, t: number) {
  const open = ease(t * 2.2)
  wash(c, 0, 8, 48, '#408bff7a')
  for (let i = 0; i < 3; i++) {
    const start = 0.33 + i * 1.9 + t * 2
    c.beginPath()
    c.arc(0, 0, 42 - i * 1.6, start, start + 4.7)
    c.strokeStyle = '#96dcff95'
    c.lineWidth = 0.54
    c.stroke()
    oval(c, 0, 27, 49 - i * 7, 4 + i, '#8cdeff92', 0.55)
  }
  c.save()
  c.beginPath()
  c.arc(0, 0, 40, 0, turn)
  c.clip()
  c.translate(0, 26)
  c.scale(open, open)
  for (let i = 0; i < 18; i++) {
    const angle = Math.PI * i / 17
    const x = cos(angle) * 46
    const y = -36 - sin(angle) * 37
    const curve = 6 * sin(t * 7 + i)
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(curve * 0.32, -31, x * 0.14 + curve, -26, x * 0.52, y * 0.69)
    glow(c, ice, 0.48)
    c.translate(x * 0.52, y * 0.69)
    lightning(c, 24, Math.atan2(y * 0.31, x * 0.48), i + t * 5, 0.34, ice)
    c.translate(-x * 0.52, -y * 0.69)
  }
  c.restore()
  flare(c, 0, 26, 8, ice)
  sparks(c, t, 81, 56, ice)
}

export function steamBurst(c: Pen, t: number, power: number) {
  const reach = ease(2.6 * t)
  wash(c, 0, 9, 53, fire + 'ac')
  c.save()
  c.translate(0, 7)
  for (let i = 0; i < 3; i++) {
    oval(c, 0, 0, (47 - i * 4) * reach, (8 - i * 1.2) * reach, i ? fire : white, 0.55)
  }
  lightning(c, 56, -Math.PI / 2, t * 30, 1.15 + power)
  for (let i = 0; i < 9; i++) {
    lightning(c, (20 + noise(i) * 24) * reach, -Math.PI * i / 8, t * 25 + i, 0.5)
  }
  for (let i = 0; i < 32; i++) {
    const x = (i % 2 ? 1 : -1) * (9 + noise(2 * i) * 32) * reach
    const y = -noise(i + 2) * 22 * ease(t * 1.4)
    wash(c, x, y, 3.5 + noise(i) * 6, '#ffdfbd48')
  }
  flare(c, 0, 0, 12)
  sparks(c, t, 48, 50)
  c.restore()
}

export function tide(c: Pen, t: number) {
  for (let i = 0; i < 4; i++) {
    const r = (43 - i * 7) * ease(t * 1.9)
    oval(c, 0, 20 + i, r, r * 0.15, '#96dcffbe', 0.5)
  }
  c.save()
  c.translate(7 - t * 12, -22 + sin(t * 2.15) * 18)
  c.rotate(cos(t * 5) * 0.26)
  fill(c, '#c3e2ed', 'M-16 9Q-19 1 -11 -6L-12 -3Q-7 -13 20 -13L9 -2 12 -3 5 3 -7 6 -4 7Q-8 10 -16 9')
  stroke(c, white, 1, 'M-25 16Q-10 2 16 -11')
  stroke(c, '#648396', 0.45, 'M-12 1l1 5 8 -2M-7 -4l1 6 10 -2M-1 -8l1 7 8 -4M5 -10v6l6 -3')
  c.restore()
  sparks(c, t, 26, 38, ice)
}

function hooks(c: Pen, t: number) {
  const length = 47 * sin(Math.PI * t) ** 0.55
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.translate(-9, 10)
    c.rotate(-0.46)
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(length * 0.3, (1 - t) * 9, length, 0)
    c.strokeStyle = '#cee6ed'
    c.lineWidth = 0.65
    c.stroke()
    c.translate(length, 0)
    fill(c, '#b7c8d0', 'M-9 -1L-3 -1.5 -5 -3 0 0 -5 3 -3 1.5 -9 1Z')
    stroke(c, '#425869', 0.48, 'M-8 0H-1M-6 -1V1')
    flare(c, 0, 0, 2.5, ice)
    c.restore()
    for (let i = 0; i < 9; i++) {
      wash(c, side * (10 + noise(i) * 14), 11 + noise(i + 1) * t * 13, 4, '#cee6ed45')
    }
  }
}

export const eren: Design = {
  charge(c, { t, a }) {
    const radius = 21 - 11 * t
    wash(c, 0, 0, 25, fire + 'aa')
    for (let i = 0; i < 7; i++) {
      c.save()
      c.rotate(i * turn / 7 + a)
      c.beginPath()
      for (let j = 0; j <= 12; j++) {
        const u = j / 12
        const r = radius * (2.4 - u * 2) + 1.1 * sin(a * 3 + i + j * 2)
        c.lineTo(r * cos(u * 1.56), r * sin(u * 1.56))
      }
      glow(c, fire, 0.58)
      c.translate(radius * 2.4, 0)
      fill(c, '#694335', 'M-2 -1L1 -3 3 1 1 2 -2 1Z')
      stroke(c, gold, 0.7, 'M-2 1V-1L1 -3')
      c.restore()
    }
    flare(c, 0, 0, 5 + 8 * t)
    sparks(c, 1 - 0.75 * t, 22, 41)
  },
  release(c, { t, power }) {
    steamBurst(c, t, power)
  },
  middle(c, { t }) {
    hooks(c, t)
  },
  combo(c, { t, power }) {
    crystal(c, t, power === 1 ? 9 : 5)
  },
  circle(c, { t }) {
    coordinate(c, t)
  },
  dwell(c, { t }) {
    tide(c, t)
  },
  flick(c, { t }) {
    fill(c, white, 'M-60 3L10 0 40 2 3 4Z')
    stroke(c, ice, 0.85, 'M-58 -4L18 -1 39 -4M-37 7L29 5')
    flare(c, 37 * t, 1, 7, ice)
    sparks(c, t, 25, 25)
  },
  stroke(c, { a, i }) {
    const y = sin(a + i * 0.18)
    const color = c.createLinearGradient(0, -8, 0, 8)
    color.addColorStop(0, '#ff8164')
    color.addColorStop(0.5 + 0.26 * y, '#c9302a')
    color.addColorStop(1, '#771c24')
    c.fillStyle = color
    c.fillRect(-1, -7, 34, 14)
    stroke(c, '#ffc395', 0.74, 'M0 -5H32')
  },
  wheel(c, { a, power }) {
    c.scale(0.34, 0.34)
    c.translate(0, 2 * sin(a * 7) * power)
    wall(c, 8)
    for (let i = -3; i <= 3; i++) {
      const x = 12 * i
      const y = -7 + 4 * sin(i + a)
      c.save()
      c.translate(x, 7)
      lightning(c, 16, -1.5, i + a, 0.36)
      c.restore()
      for (let j = 0; j < 7; j++) {
        wash(c, x + 3 * sin(a + j), y - j * 2, 6.5, j < 3 ? '#ff772a59' : '#eecaae34')
      }
      flare(c, x, 7, 7, fire)
    }
  },
  arrival(c, { t }) {
    c.translate(-19 + 23 * ease(t), 0)
    wash(c, 0, 11, 46, '#ef832779')
    wall(c, 21)
    for (let i = 0; i < 6; i++) bird(c, i * 13 - 32, 13 - ease(t * 1.4) * (19 + noise(i) * 24), 0.32, t * 6 + i)
    sparks(c, t, 26, 46)
  },
  departure(c, { t }) {
    c.translate(24 - 53 * t, 0)
    fill(c, '#d74037', 'M-29 0Q-16 14 4 4T39 8L35 13Q22 6 4 12T-29 0')
    stroke(c, '#f99b71', 0.52, 'M-29 0Q-16 14 4 4T39 8')
    bird(c, -23, -5 - 12 * t, 0.57, 6 * t)
    sparks(c, t, 19, 36)
  },
  selection(c, { t, firstInRow = true, lastInRow = true }) {
    c.fillStyle = '#335351cd'
    c.fillRect(-20, -10, 40, 20)
    if (firstInRow) {
      stroke(c, gold, 0.65, 'M-20 -5V-9H-15')
      dot(c, -18, -7, 0.6 + (1 - t), white)
    }
    if (lastInRow) stroke(c, gold, 0.65, 'M15 9H20V5')
  }
}
