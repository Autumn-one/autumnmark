import type { Pen } from '../arcs/ink'
import { gold, transform, linear, dot, line, arc, gem, star, petal, snow, ice } from './ink'
import { tau, step, polar, random, range } from './math'

const { sin, cos, PI, min, max } = Math

export function dust(
  c: Pen,
  t: number,
  count: number,
  radiusX: number,
  radiusY = radiusX,
  angle = 0,
  lo = 0.25
) {
  for (let i = 0; i < count; i++) {
    const a = range(i + 642, 0, tau) + angle
    const f = range(i + 347, lo, 1)
    const x = cos(a) * f * radiusX,
      y = sin(a) * f * radiusY
    const size = range(i + 777, 0.45, 2.25) * (0.75 + 0.25 * sin(i + t * 9))
    const color = [ice, gold, snow, '#ffa958', '#caefff'][i % 5]
    if (i % 12 === 0) star(c, x, y, size * 4, color, a)
    else if (i % 3 === 0) gem(c, x, y, size * 0.64, size * 2, color)
    else dot(c, x, y, size * 0.74, color)
  }
}

export function flowers(
  c: Pen,
  t: number,
  count: number,
  radiusX: number,
  radiusY: number,
  direction = 1,
  fall = 0
) {
  for (let i = 0; i < count; i++) {
    const a = range(i + 448, 0, tau) + direction * t * (0.7 + range(i, 0.12, 1.4))
    const f = range(i + 8, 0.53, 1.08)
    petal(
      c,
      radiusX * cos(a) * f,
      radiusY * sin(a) * f + fall,
      t * 5 + i * 2.1 + range(i, -1, 1),
      range(i + 222, 3, 11),
      t * 6 + i
    )
  }
}

export function burst(c: Pen, t: number, count: number, length: number, yScale = 1, seed = 1) {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < count; i++) {
    const v = step(0, 1.06, t * 1.06 - range(i + 56, 0.0, 0.2))
    const a = range(i + seed + 1, 0, tau)
    const l = range(i + 32 + seed, 0.27, 1) * length
    const s = (1 - (1 - v) ** 2) * l
    const h = (1 - v) * range(i + 1004, 1, 4)
    const x = cos(a) * s,
      y = sin(a) * s * yScale + v * v * 32
    if (!h) continue
    const color = [gold, snow, '#77dfff', '#fff4a0', '#ed894c'][i % 5]
    if (i % 9 === 1) star(c, x, y, h * 2.8, color, a, 1 - v)
    else {
      const w = (1 - v) * range(i + 107, 0.005, 0.19) * l
      const tail: [number, number] = [x - cos(a) * w, y - sin(a) * w * yScale]
      const g = linear(c, ...tail, x, y, color + '00', color)
      line(c, [tail, [x, y]], g, h * 0.51)
      dot(c, x, y, h * 0.44, color)
    }
  }
}

export function sweep(
  c: Pen,
  t: number,
  radiusX: number,
  radiusY: number,
  start: number,
  span: number,
  width: number,
  color = ice,
  direction = 1
) {
  transform(c, 0, 0, 0, 1, () => {
    const points: [number, number][] = []
    for (let i = 0; i < 62; i++) {
      const u = i / 61,
        a = start - direction * (1 - u) * span
      const thickness = (0.07 + 0.93 * sin(PI * u) ** 1.2) * (u + 0.14) * width
      points.push(polar(a, radiusX - thickness, radiusY - thickness))
    }
    for (let i = 61; i >= 0; i--)
      points.push(polar(start - direction * (1 - i / 61) * span, radiusX, radiusY))
    line(c, points, null, 0, true, color + 'a9')
    arc(
      c,
      radiusX,
      color,
      1.4,
      min(start, start - direction * span),
      max(start, start - direction * span),
      radiusY
    )
    arc(
      c,
      radiusX + 4,
      color + '9a',
      0.75,
      min(start, start - direction * span * 0.8),
      max(start, start - direction * span * 0.8),
      radiusY + 4
    )
    for (let i = 0; i < 55; i++) {
      const a = start - direction * span * random(i + 811),
        jitter = range(i + 414, -9, 13)
      const [x, y] = polar(a, radiusX + jitter, radiusY + jitter)
      dot(c, x, y, range(i + 89, 0.25, 1.3), i % 4 ? color : gold)
    }
    star(c, ...polar(start, radiusX, radiusY), 9 + 4 * cos(12 * t), color, start)
  })
}
