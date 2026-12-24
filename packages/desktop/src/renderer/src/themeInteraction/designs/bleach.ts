import { flare, slash, spark, vortex } from '../anime/getsuga'
import { paintButterfly } from '../anime/brush'
import { PI, sin, cos, ease, layers, unit, wash, type Design, type Shape } from './motion'
import { ribbon } from './flick'

const charge: Shape = (c, { a, power }) => {
  vortex(c, -a * 1.53, 44 - 6 * power, 0.37 + 0.63 * power)
}

const wheel: Shape = (c, { a, power }) => {
  c.globalAlpha *= 0.45 + power * 0.4
  for (let i = 0; i < 26; i++) {
    const u = (a * (0.14 + 0.02 * (i % 6)) + i * 0.618) % 1
    const x = 92 * u - 46
    const y = 32 * sin(12 * i) + 4 * cos(a + i)
    const s = sin(PI * u)
    const length = s * (9 + 23 * power) * (0.65 + 0.4 * cos(i))
    if (i % 4 === 0) wash(c, x, y, 6 * s, '#ff102535')
    spark(
      c,
      x - length,
      y + 3 * s,
      length,
      -3 * s,
      s * (0.16 + 0.52 * power),
      i % 4 === 0 ? '#fff4d5' : '#ff273d'
    )
  }
}

const dwell: Shape = (c, { t, a }) => {
  const x = 18 * sin(a * 0.64)
  const y = 13 * cos(a * 0.4)
  for (let i = 0; i < 18; i++) {
    const u = (a * 0.19 + i * 0.618) % 1
    const dx = 17 * sin(a * 0.64 - u * 2) + 11 * sin(i) * u
    const dy = y + 26 * u - 6 * cos(i)
    wash(c, dx, dy, 2.8 * sin(PI * u), '#ff193590')
  }
  const size = 0.83 * ease(t * 5)
  wash(c, x, y, 23 * size, '#ff002746')
  c.translate(x, y)
  c.rotate(0.48 * cos(a * 0.64))
  c.scale(size, size)
  paintButterfly(c, a * 2.5)
}

const stroke: Shape = (c, { i, a }) => {
  const h = 4 + 1.5 * sin(i * 2 + a)
  wash(c, 0, 0, 17, '#ff002650')
  for (const [y, color] of [
    [0, '#ff1434'],
    [1.2, '#100410'],
    [-1.5, '#ffefda']
  ] as const) {
    c.beginPath()
    c.moveTo(-22, y)
    c.quadraticCurveTo(-1, y - h, 22, y)
    c.quadraticCurveTo(-5, y + (y < 0 ? 0.6 - h : h), -22, y)
    c.fillStyle = color
    c.fill()
  }
  spark(c, 0, -h, 5, -5 * sin(i + a), 0.66, '#ff473b')
}

const selection: Shape = (c, { i, t }) => {
  const h = sin(i * 2.4) * 2
  const fire = c.createLinearGradient(0, -9, 0, 10)
  fire.addColorStop(0, '#ad183442')
  fire.addColorStop(0.75, '#ff203151')
  fire.addColorStop(0.94, '#f7183abf')
  fire.addColorStop(1, '#ff996f')
  c.fillStyle = fire
  c.fillRect(-20, -9, 40, 19)
  spark(c, -19, 9, 35 + h, -1.1, 0.52, '#ffd3ae9e')
  if (t < 1) flare(c, 40 * t - 20, 8, -0.09, 0.95 * sin(t * PI))
  if (i % 3 === 0) spark(c, -14 + h, -6, 16, -3, 0.62, '#ff615390')
}

export const bleach: Design = {
  charge,
  release(c, { t, power }) {
    slash(c, t, -0.64, 0.98, 0.58 + 0.6 * power)
  },
  circle(c, { a, t }) {
    vortex(c, a * 1.64, 46 * ease(t * 5) * (1 - 0.86 * t ** 4), 1, true)
  },
  middle(c, { t }) {
    slash(c, t * 1.17, -0.66, 1, 0.75)
    slash(c, (t - 0.13) * 1.15, 0.89, 0.95, 0.72)
    flare(c, 0, -5, 0.9, 2.4 * sin(PI * unit((t - 0.13) * 3)))
  },
  combo(c, { t, power }) {
    slash(c, t * 1.42, -0.25, 0.96, 0.47)
    c.scale(-1, 1)
    slash(c, (t - 0.14) * 1.17, -1.03, 0.86, power)
  },
  wheel,
  flick: layers(
    ribbon('#ff00394d', 16, -6),
    ribbon('#ff1636', 9, -6),
    ribbon('#080611', 6, -5),
    ribbon('#fff1c9', 1.2, -10),
    (c, { trail, power, a }) => {
      const tip = trail[0]
      flare(c, tip.x, tip.y, tip.angle, power * 1.6)
      for (let i = 2; i < trail.length; i += 2) {
        const { x, y, angle } = trail[i]
        const offset = 15 * power * sin(i * 7 + a * 3)
        spark(c, x - sin(angle) * offset, y + cos(angle) * offset,
          9 * cos(angle), 9 * sin(angle), 0.85 * power, '#ff2745')
      }
    }
  ),
  stroke,
  arrival(c, { t }) {
    c.translate(28 * ease(t * 2.3) - 18, 0)
    slash(c, t, -0.16, 0.76, 0.4)
  },
  departure(c, { t }) {
    c.scale(-1, -1)
    c.translate(34 * t - 12, 0)
    slash(c, t, 0.33, 0.72, 0.55)
  },
  dwell,
  selection
}
