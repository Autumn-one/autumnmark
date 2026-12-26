import type { Pen } from '../arcs/ink'
import { gold, transform, layer, glow, stroke, line, arc, star, snow, ice } from './ink'
import { cloud } from './sky'
import { sword } from './sword'
import { dust, flowers, burst, sweep } from './particles'
import { mix, step, ramp, pop, envelope, polar, random, range } from './math'

const { sin, cos, pow, atan2, hypot, PI, floor } = Math

function boltLine(c: Pen, points: [number, number][], w: number, color: string) {
  c.beginPath()
  points.forEach((p) => c.lineTo(...p))
  stroke(c, '#3024771f', w * 13)
  stroke(c, '#6658fc45', w * 6)
  stroke(c, color + 'c5', w * 3)
  stroke(c, '#ffffff', w)
}

export function bolt(
  c: Pen,
  x: number,
  y: number,
  endX: number,
  endY: number,
  seed: number,
  w: number,
  big = false,
  color = '#a9edff'
) {
  const d = hypot(endX - x, endY - y)
  let points: [number, number][] = [
    [x, y],
    [endX, endY]
  ]
  for (let j = 0; j < (big ? 6 : 4); j++) {
    const next: [number, number][] = [points[0]]
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1],
        [x1, y1] = points[i]
      const m = seed + 31 * j + i * 83
      const f = range(m, 0.32, 0.68)
      const a = range(m + 205, -1, 1) * d * 0.19 * pow(0.51, j)
      const b = atan2(y1 - y0, x1 - x0) + PI / 2
      const xx = mix(x0, x1, f) + cos(b) * a,
        yy = mix(y0, y1, f) + sin(b) * a
      next.push([xx, yy], points[i])
      if (big && j >= 1 && j < 4 && random(m + 7) > 0.46) {
        const a1 = atan2(endY - y, endX - x) + range(m + 103, 0.45, 1.25) * Math.sign(a)
        const [dx, dy] = polar(a1, d * range(m + 1, 0.24, 0.67) * pow(0.66, j - 1))
        bolt(c, xx, yy, xx + dx, yy + dy, m + 29, w * range(m + 20, 0.18, 0.45), false, color)
      }
    }
    points = next
  }
  boltLine(c, points, w, color)
}

export function pool(
  c: Pen,
  t: number,
  x: number,
  y: number,
  width: number,
  pitch: number,
  opacity = 1
) {
  transform(
    c,
    x,
    y,
    -0.045,
    1,
    () => {
      for (let i = 0; i < 5; i++) {
        const p = (i / 5 + t * 0.83) % 1
        const a = 2 * t + i * 2.6
        layer(c, sin(PI * p) ** 0.6, () => {
          const w = width * (0.15 + p * 0.85)
          arc(c, w, '#195591a4', 2.25, a, a + 5.6, w * pitch)
          arc(c, w, snow, 1.24, a, a + 4.9, w * pitch)
          arc(c, w * 0.965, ice, 1.75, -a, -a + 4.75, w * 0.92 * pitch)
          arc(c, w * 0.92, gold, 0.9, 1 + a, 3 + a, w * 0.88 * pitch)
        })
      }
    },
    opacity
  )
}

export function lightning(c: Pen, t: number) {
  const rise = pop(0, 0.31, t)
  const fall = step(0.29, 0.93, t)
  const k = floor(32 * t)
  const flash = envelope(t, 0.236, 0.275, 0.32, 0.45) + envelope(t, 0.46, 0.489, 0.54, 0.67) * 0.98
  const dark = envelope(t, 0, 0.22, 0.63, 0.96)
  const lift = 120 * (1 - rise)
  const y = 122 + lift + 9 * sin(13 * t)
  layer(c, dark, () => {
    cloud(c, 0, -12, 356, 297, t * 0.25, 0.83, true)
    cloud(c, 0, 76, 294, 184, -t * 0.12, 0.98)
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 81
      cloud(
        c,
        x,
        -174 + 14 * sin(t * 7 + i),
        154 + range(i, 0, 49),
        95 + range(7 + i, 0, 32),
        sin(i * 6 + t) * 0.22,
        0.9,
        true
      )
    }
    glow(c, 18, -182, 176, '#784de0', 0.36 + 0.48 * flash)
    dust(c, t, 160, 312, 222, t * 0.35, 0.18)
    glow(c, 0, 138, 168, '#18addc', 0.7)
    pool(c, t * 2, 0, 132, 255 * rise, 0.19)
  })
  layer(c, envelope(t, 0.1, 0.27, 0.6, 0.76), () => {
    for (let i = 0; i < 45; i++) {
      const u = (t * 1.58 + random(i)) % 1,
        x = range(i + 200, -270, 270)
      line(
        c,
        [
          [x, -177 + u * 260],
          [x - 6, -158 + u * 260]
        ],
        '#aff2ff8a',
        0.65
      )
    }
    for (let i = 0; i < 3; i++) {
      const h = i === 0 ? -1 : 1
      const from = i === 2 ? 0 : h * (242 + 29 * sin(k + i))
      const end = y - 212
      bolt(
        c,
        from,
        -206 + range(k + i, -28, 35),
        0,
        end,
        k * 17 + i * 291,
        i === 2 ? 2.6 : 1.45,
        true,
        i === 1 ? '#d6a3ff' : '#78ccff'
      )
      glow(c, from, -206 + range(k + i, -28, 35), 42, '#956cff', 0.45)
    }
    glow(c, 0, y - 212, 98, '#acb6ff', 0.74 + flash * 0.24)
  })
  layer(c, envelope(t, 0.225, 0.29, 0.59, 0.81), () => {
    for (const i of [-1, 1]) {
      const xx = i * (148 + range(k + i, 15, 124))
      bolt(c, 0, y - 197, xx, 123 + range(i + k, -6, 13), k * 13 + i, 1.35, true, '#d4abff')
      bolt(c, xx, 130, 0, 143, k * 31 - i, 1.12)
      star(c, xx, 133, 9, ice, 0.5)
    }
  })
  transform(
    c,
    0,
    y - (t > 0.81 ? 180 * ramp(0.81, 1, t) : 0),
    0,
    0.94,
    () => {
      glow(c, 0, -48, 89, '#2177ff', 0.44)
      sword(c, 3 * t, 1.25)
      star(c, 0, -224, 17 + 27 * flash, ice, -0.46)
      star(c, 1, -3, 16, gold, 0.23)
    },
    envelope(t, 0.005, 0.21, 0.79, 0.97)
  )
  layer(c, envelope(t, 0.275, 0.33, 0.64, 0.78), () => {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.5 + k * 0.7
      bolt(
        c,
        0,
        y - 207 + i * 44,
        cos(a) * 42,
        y - 164 + i * 44,
        i * 23 + k,
        0.94,
        false,
        i % 2 ? '#d898ff' : '#81eaff'
      )
    }
    glow(c, 0, y, 72, ice, 0.12 + 0.17 * flash)
    transform(c, 0, y - 3, 0.08, 1, () => sweep(c, t, 132, 19, 8 * t, 3, 6, ice))
  })
  transform(c, 0, y, 0, 1, () => {
    burst(c, step(0.26, 0.86, t), 184, 330, 0.64, 44)
    burst(c, step(0.475, 0.99, t), 112, 260, 0.8, 153)
    star(c, 0, 0, 20 + 24 * flash, gold, t, flash * 0.35)
    glow(c, 0, 0, 81, ice, flash * 0.18)
  })
  layer(c, envelope(t, 0.42, 0.55, 0.75, 0.96), () =>
    flowers(c, t, 15, 288, 183, 1, fall * 27)
  )
}
