import { unit as clamp, ease, turn as tau, type Pen } from '../arcs/ink'
import {
  alpha,
  arc,
  deep,
  generator,
  gradient,
  green,
  path,
  place,
  red,
  shadow,
  smooth,
  sparkle,
  streak,
  textureShadow,
  thrown
} from './ink'
import { blade, camellia, redPetal } from './camellia'
import { fragment, tip } from './spurs'

const { sin, cos, abs } = Math

function fireRing(g: Pen, r: number, t: number, seed: number, opacity: number) {
  if (t <= 0 || t >= 1) return
  const rand = generator(seed),
    radius = r * (0.26 + 0.74 * ease(t))
  alpha(g, (1 - t * t) * opacity, () => {
    for (let j = 0; j < 18; j++) {
      const u = rand() * tau
      arc(
        g,
        0,
        0,
        radius * (0.93 + rand() * 0.14),
        u,
        u + (0.14 + rand() * 0.46) * (1 - t * 0.8),
        j % 3 === 0 ? '#c57532b8' : j % 2 ? deep : '#b01e1cae',
        (0.5 + rand() * 2.7) * (1 - t)
      )
    }
  })
}

export function rupture(g: Pen, t: number) {
  const hit = ease(t / 0.175)
  const release = smooth((t - 0.46) / 0.54)
  const fade = smooth(t / 0.058) * (1 - smooth((t - 0.56) / 0.44))
  const rand = generator(72)
  if (fade <= 0.001) return
  g.save()
  g.globalAlpha *= fade
  const quake = (1 - smooth((t - 0.114) / 0.16)) * 2
  g.translate(quake * sin(t * 122), quake * cos(t * 89))
  fireRing(g, 128, t / 0.52, 43, 0.87)
  thrown(g, hit + 0.23 * release, 93, 94, 67, 139, 0.89)
  for (let i = 0; i < 17; i++) {
    const a = i * 2.399
    const x = (63 + rand() * 68) * (hit + release * 0.3)
    place(g, 0, 0, a, 1, 1, () => {
      const p = new Path2D()
      p.moveTo(0, 0)
      p.lineTo(x * 0.36, 2)
      p.lineTo(x * 0.58, -10)
      p.lineTo(x * 0.66, -7)
      p.lineTo(x * 0.82, -14)
      p.lineTo(x, -10)
      p.lineTo(x * 0.82, -12)
      p.lineTo(x * 0.66, -4)
      p.lineTo(x * 0.58, -7)
      p.lineTo(x * 0.38, 6)
      path(g, p, i % 4 ? '#14352ecb' : '#982419ae')
    })
  }
  place(g, 0, 0, 0.61, 1, 1, () => {
    for (let j = 0; j < 3; j++) {
      const i = j - 1
      const k = ease((t - 0.03 * j) / 0.176)
      const x = i * 43
      const reach = (j === 1 ? 135 : 102 - 12 * i) * k
      const low = (100 - i * 9) * k
      const u = -reach * 0.86,
        v = low
      const back = 30 + 5 * i
      const growth = ease((t - 0.066 - 0.021 * j) / 0.21) * (1 - release)
      if (!k) continue
      const torn = new Path2D()
      torn.moveTo(x, u)
      torn.lineTo(x + 8, u * 0.46)
      torn.lineTo(x + 21, -8)
      torn.lineTo(x + 12, 14)
      torn.lineTo(x + 17, 29)
      torn.lineTo(x + 4, v * 0.73)
      torn.lineTo(x - 7, v)
      torn.lineTo(x - 9, v * 0.51)
      torn.lineTo(x - 19, 41)
      torn.lineTo(x - 14, 4)
      torn.lineTo(x - 21, -13)
      torn.lineTo(x - 9, -41)
      torn.closePath()
      path(g, torn, gradient(g, x - 17, 0, x + 19, 0, green, '#091d1b', '#112820', '#325944'))
      streak(g, x - 1, v + 25, x - 3, u - 18, 6, deep, j * 53)
      streak(g, x + 8, v + 12, x + 13, u + 23, 3.3, red, 45)
      path(
        g,
        'M' + (x + 12) + ' 14l14 -28l-6 18l22 -1l-20 18l4 16Z',
        gradient(g, x + 12, 20, x + 34, 5, '#948679', '#fef6d7', '#c7bba0'),
        '#5c6455',
        0.66
      )
      path(
        g,
        'M' + (x - 12) + ' 10l-12 -17l-3 21l-16 9l20 1l11 18Z',
        gradient(g, x - 27, 6, x - 15, 34, '#fff7dd', '#b8a78b', '#645a4a'),
        '#4c5a42',
        0.57
      )
      const X = x + 27 * i * growth,
        Y = back - (reach + back) * growth
      shadow(g, x + 2, 12, 0.13 * i, 28, 46, '#201708e5')
      g.save()
      textureShadow(g, 4, 2)
      tip(g, x, back, X, Y, 1.27, j)
      g.restore()
      sparkle(g, X, Y, 13 * clamp(1 - abs(t - 0.248 - i * 0.018) / 0.18), -0.55)
    }
  })
  const bloom = ease((t - 0.124) / 0.24)
  place(g, -31, 48, -0.31, bloom, bloom, () => {
    blade(g, -4, 2, 61, -2.68, 0.61)
    blade(g, 11, 6, 62, 0.03, 0.61)
    camellia(g, 0, 0, 0.52, -0.34, bloom, release)
  })
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399 + t * 0.85
    const r = (63 + 66 * rand()) * (ease((t - 0.069) / 0.32) + 0.51 * release)
    const x = r * cos(a),
      y = r * sin(a) + 32 * release
    if (i % 2) redPetal(g, x, y, 16 + 12 * rand(), a + t * 2, 0.69 + 0.31 * sin(a + t * 4))
    else fragment(g, x, y, 12 + 7 * rand(), a + t * 4, i)
  }
  g.restore()
}
