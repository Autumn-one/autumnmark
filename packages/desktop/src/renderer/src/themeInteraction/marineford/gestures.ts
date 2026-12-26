import { ease, turn, unit, wash, type Pen } from '../arcs/ink'
import type { Design } from '../designs/motion'
import { chains, cinders, sparks } from './embers'
import { burn, fireLine } from './fire'
import type { Point } from '../canvas'

export function jet(c: Pen, time: number, length: number, width: number, heat: number) {
  c.save()
  c.rotate(-Math.PI / 2)
  c.translate(0, -length * 0.3)
  burn(c, 'jet', time, width, length, heat)
  c.restore()
}

export function shock(c: Pen, time: number, t: number, radius: number) {
  const size = radius * (0.18 + 0.75 * ease(t * 1.7) + 0.07 * t)
  c.save()
  c.rotate(time * 0.91)
  burn(c, 'ring', time, size * 2, size * 2, 1.12 - t * 0.93)
  c.restore()
}

export function fireTrail(c: Pen, points: Point[], time: number, full: boolean) {
  const alpha = c.globalAlpha
  const maxLength = full ? 204 : 145
  let length = 0
  for (let i = points.length - 1; i > 0 && length < maxLength; i--) {
    const { x, y } = points[i]
    const dx = x - points[i - 1].x
    const dy = y - points[i - 1].y
    const distance = Math.hypot(dx, dy)
    if (distance < 0.5) continue
    const size = (1 - length / maxLength) * (full ? 1 : 0.76)
    c.save()
    c.globalAlpha = (alpha * size * i) / points.length
    c.translate(x, y)
    c.rotate(Math.atan2(dy, dx))
    const span = Math.min(distance, maxLength - length)
    jet(c, time + i * 0.48, 2.1 * span + 11, size * Math.min(39, 12 + distance * 0.48), 1.1)
    c.restore()
    length += distance
  }
  if (length < 9) {
    const tip = points[points.length - 1]
    c.translate(tip.x, tip.y - 4)
    burn(c, 'plume', time, 15, 24)
  }
}

export const marinefordEmbers: Design = {
  charge(c, { a, t }) {
    const time = a * 0.26
    const size = 53 + 29 * t + 2 * Math.sin(a * 4.4)
    c.save()
    c.rotate(-0.24)
    chains(c, 0, t)
    c.restore()
    c.save()
    c.translate(0, -9)
    burn(c, 'plume', time, size * 0.89, size, 0.89 + 0.21 * t)
    c.restore()
    c.save()
    c.rotate(-0.29)
    c.scale(1, 0.42)
    c.rotate(-a * (0.58 + 0.12 * t))
    const ring = 109 - 20 * t
    burn(c, 'ring', time, ring, ring, 0.76 + 0.24 * t)
    c.restore()
    c.translate(0, 16)
    cinders(c, time, 54, 70, 51)
  },

  release(c, { a, t, power }) {
    const time = a * 0.26
    const pulse = unit(t * 2.25)
    const size = 40 + 54 * ease(pulse)
    c.save()
    c.rotate(-0.24)
    chains(c, 0.22 + 1.7 * t, 1)
    c.restore()
    shock(c, time, t, 61)
    if (t < 0.55) {
      for (let i = 0; i < 7; i++) {
        c.save()
        c.rotate((i * turn) / 7 + 0.3 * t)
        c.translate((44 + Math.sin(i * 23) * 7) * ease(pulse), 0)
        jet(c, time + i * 3, 50 * ease(pulse), 10 + 8 * power, 1.12 - t * 1.98)
        c.restore()
      }
    }
    burn(c, 'plume', time, size, size, 1.3 - 1.28 * pulse + power * 0.13)
    sparks(c, t, 56, 64 + Math.round(power * 48))
  },

  circle(c, { a, t }) {
    const time = Math.abs(a) * 0.26
    const size = 125 * ease(4.2 * t)
    c.save()
    c.rotate(a * 0.94)
    burn(c, 'ring', time, size, size, 1.09 - 0.87 * t ** 3)
    c.restore()
    sparks(c, t, 54, 73)
  },

  middle(c, { a, t }) {
    const time = a * 0.26
    const lift = ease(t * 4.35)
    const height = 92 * lift
    const heat = 1.09 - 0.97 * t ** 2
    c.translate(0, 21 - 6 * t)
    c.save()
    c.scale(1, 0.27)
    shock(c, time, t, 57)
    c.restore()
    c.save()
    c.translate(0, -6)
    burn(c, 'front', time, 78 * lift, 31, heat)
    c.restore()
    c.save()
    c.translate(0, -height * 0.31)
    burn(c, 'plume', time + 11, 64 * lift, height, heat)
    c.restore()
    sparks(c, t, 82, 111, 1.53)
    cinders(c, time, 58, 78, 49)
  },

  combo(c, { a, t, power }) {
    const time = a * 0.26
    if (power === 1) {
      const size = 112 * ease(t * 3.7)
      c.rotate(1.7 * ease(1.5 * t) + a * 0.48)
      burn(c, 'vortex', time, size, size, 1.08 - 0.96 * t ** 2)
      sparks(c, t, 54, 105)
      return
    }
    const reach = 35 * ease(t * 3.2) + 8 * t
    for (let i = 0; i < 3; i++) {
      c.save()
      c.rotate((turn * i) / 3 - 1.87 + 0.65 * ease(t * 2))
      c.translate(reach, 0)
      c.rotate(0.04 + t * 0.49)
      jet(c, time + i * 0.67, 66, 15 + i * 3, 1.11 - t * t)
      c.restore()
    }
    c.save()
    c.translate(0, -10)
    burn(c, 'plume', time, 55, 55, 1.27 - t * 1.14)
    c.restore()
    sparks(c, t, 57, 57)
  },

  wheel(c, { a, power }) {
    c.rotate(Math.PI / 2)
    c.translate(0, -15 * power)
    burn(c, 'front', a * 0.096, 77, 20 + 53 * power, 0.44 + power * 0.66)
    c.translate(0, 15)
    cinders(c, a * 0.13, 62, 65, 43)
  },

  flick(c, { t, a }) {
    const length = 171 - 85 * t
    c.translate(36 - 14 * (1 - ease(6 * t)), 0)
    jet(c, a * 0.26, length, 47, 1.2 - 0.75 * t)
    sparks(c, t, 43, 40)
  },

  stroke(c, { a, i }) {
    fireLine(c, 0.26 * a, i, 29)
    cinders(c, 0.26 * a + i, 22, 32, 5)
  },

  arrival(c, { a, t }) {
    const reach = 103 * ease(t * 2.76)
    c.translate(-43 + reach * 0.32, 0)
    c.rotate(Math.PI / 2)
    burn(c, 'front', a * 0.26, 96 + 21 * t, reach, 1.15 - t * t)
    c.translate(0, reach * 0.28)
    cinders(c, a * 0.26, 73, reach, 67)
  },

  departure(c, { t, a }) {
    c.translate(30 - 76 * ease(t * 1.82), 0)
    c.rotate(Math.PI)
    jet(c, a * 0.26, 72, 36, 1 - 0.7 * t)
    c.rotate(-Math.PI / 2)
    cinders(c, a * 0.26, 42, 67, 34)
  },

  dwell(c, { a, t }) {
    c.translate(0, -5)
    const height = 45 * ease(t * 4)
    burn(c, 'plume', a * 0.26, 29, height, 0.91)
    c.translate(0, 13)
    cinders(c, a * 0.26, 17, 49, 12)
  },

  selection(c, { t, a, i }) {
    c.translate(0, 4)
    wash(c, 0, 0, 23, '#ff97227a')
    fireLine(c, a * 0.27, i, 16 + 13 * t)
  }
}
