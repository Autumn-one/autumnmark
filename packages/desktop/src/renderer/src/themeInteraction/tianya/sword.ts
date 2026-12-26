import type { Pen } from '../arcs/ink'
import {
  gold,
  transform,
  linear,
  dot,
  stroke,
  path,
  line,
  gem,
  star,
  snow,
  night,
  ice
} from './ink'
import { range } from './math'

const { sin, abs } = Math

function lacquer(c: Pen, width: number) {
  return linear(
    c,
    -width,
    0,
    width,
    0,
    '#102445',
    '#475681',
    '#0d1842',
    '#15335c',
    '#2073a0',
    '#071b3b'
  )
}

function gilt(c: Pen, x = 0, y = -20, endX = 0, endY = 14) {
  return linear(c, x, y, endX, endY, '#b67d36', '#fff2be', '#be803a', '#ffefaf', '#975028')
}

function silver(c: Pen, x: number, y: number, endX: number, endY: number) {
  return linear(c, x, y, endX, endY, '#defbff', '#5c97c5', '#fffde9', '#8ccdf4', '#33649d')
}

function guard(c: Pen) {
  for (const side of [-1, 1]) {
    transform(
      c,
      0,
      0,
      0,
      side,
      () => {
        path(
          c,
          'M0 -9 C15 -14 17 -3 25 -14 Q32 -15 42 -29 Q39 -14 31 -6 L35 -9 Q31 0 18 3 Q28 3 29 7 Q20 4 15 12 L7 10 L0 19 Z',
          lacquer(c, 30),
          '#0e2959',
          1.6
        )
        path(
          c,
          'M0 -6 C14 -15 18 3 41 -28 Q37 -12 25 -7 Q11 -6 9 2 Z',
          silver(c, 0, -15, 0, 2),
          '#fff8d6',
          1.3
        )
        path(c, 'M7 -4 C16 -8 21 -1 34 -14 Q26 -1 12 -1 Z', '#166192')
        path(
          c,
          'M7 2 C15 -3 25 1 33 -7 Q26 5 16 4 Q23 4 27 6 Q19 6 15 12 Q14 6 7 5 Z',
          gilt(c, 10, -2, 13, 10),
          '#ffe4a4',
          0.9
        )
        path(c, 'M14 0 Q23 .3 30 -5 Q20 2 14 0 M12 -9 Q20 -21 27 -19 Q20 -18 18 -12 Z', '#a3fcff')
        path(c, 'M5 9 Q10 6 15 15 Q12 12 6 16 Z', '#c3faff', '#b48951', 0.8)
      },
      1,
      1
    )
  }
  gem(c, 0, 0, 13, 20, night, gilt(c), 2)
  gem(c, 0, 0, 9, 16, gilt(c), snow, 1)
  gem(c, 0, 0, 7, 12, linear(c, 0, -10, 0, 8, '#022d75', '#00abcd', '#a8ffff'), night, 0.9)
  gem(c, 0, 0, 3, 7, '#ffffffbd')
  star(c, -3, -3, 5, ice, 0.36)
}

function tassel(c: Pen, t: number, flow: number) {
  const x = 21 * flow + 7 * sin(t * 5.5),
    y = 101 - abs(x) * 0.24
  c.beginPath()
  c.moveTo(0, 77)
  c.bezierCurveTo(-5, 87, x - 5, 79, x, y)
  stroke(c, '#0d355f', 2.5)
  stroke(c, '#d3c8a3', 0.8)
  transform(c, x, y, -0.35 * flow + 0.35 * sin(5 * t), 1, () => {
    dot(c, 0, 0, 4.5, night)
    dot(c, 0, 0, 3.5, gilt(c, 0, -3, 0, 3))
    gem(c, 0, 6, 4.5, 7, '#0a83ad', '#e3fcff')
    for (let i = 0; i < 10; i++) {
      c.beginPath()
      c.moveTo(0, 12)
      c.bezierCurveTo(
        i - 4,
        20,
        i + sin(t * 8) * 6,
        28 + range(i, 0, 4),
        (i - 4) * 2 + sin(t * 6) * 11,
        range(i, 36, 54)
      )
      stroke(c, ['#123468', '#0e579c', '#28acd0', '#c5faff', '#294777'][i % 5], range(i, 0.8, 2.65))
    }
    dot(c, 0, 13, 4, gilt(c, 0, 10, 0, 15), 2.8)
  })
}

export function sword(c: Pen, t: number, flow = 1, cord = true) {
  if (cord) tassel(c, t, flow)
  path(c, 'M-7 4 L-5 57 L-8 66 L0 85 L8 66 L5 57 L7 4 Z', lacquer(c, 6), '#142954', 1.9)
  for (let j = 0; j < 8; j++) {
    const y = 13 + 5.6 * j
    line(
      c,
      [
        [-5, y],
        [0, y + 3],
        [5, y]
      ],
      j % 2 ? '#8bc2df' : '#c4fbff',
      1.6
    )
    line(
      c,
      [
        [-5, y + 1],
        [0, y + 5],
        [5, y + 1]
      ],
      '#051b42',
      1.45
    )
  }
  path(
    c,
    'M-6 14 L-7 26 L0 21 L7 26 L6 14 M-6 51 L0 55 L6 51 L6 57 L0 60 L-6 57 Z',
    gilt(c, 0, 10, 0, 62)
  )
  gem(c, 0, 68, 9, 15, night, '#bc8948', 1.9)
  gem(c, 0, 68, 6.5, 11, linear(c, 0, 60, 0, 78, ice, '#1c71a2', snow), gold, 1)
  gem(c, 0, 68, 2.4, 6, snow)
  const blade = 'M0 -231 L8.2 -203 L9 -47 L13 -31 L9 -12 L0 2 L-9 -12 L-13 -31 L-9 -47 L-8.2 -203 Z'
  path(c, blade, '#c1fcff', '#154279', 2.3)
  path(
    c,
    'M0 -231 L-7 -201 L-8 -44 L-12 -29 L-6 -14 L0 -12 Z',
    linear(c, 0, -227, 0, -10, '#e5ffff', '#88e6fa', '#eefeff', '#4fc7ef', '#0b619d')
  )
  path(
    c,
    'M0 -231 L7 -201 L7 -45 L12 -29 L6 -14 L0 -12 Z',
    linear(c, 0, -227, 0, -10, '#093175', '#1076ba', '#38bfe6', '#0a509e', '#092152')
  )
  path(c, 'M0 -223 L1.1 -72 L0 -45 L-1.5 -72 Z', snow)
  path(c, 'M0 -215 L3 -180 L2 -95 L4 -56 L5.8 -190 Z', '#dbfcff6b')
  path(c, 'M0 -230 L-8 -202 L-8 -49 L-12 -30 M1 -227 L8 -202 L8 -37', null, '#f9ffff', 1.4)
  path(
    c,
    'M0 -12 L-9 -22 L-12 -34 L-5 -27 L-7 -58 L0 -44 L7 -58 L5 -27 L12 -34 L9 -22 Z',
    lacquer(c, 8),
    gold,
    1
  )
  path(c, 'M0 -21 L-4 -31 L0 -54 L4 -31 Z', '#179fcc', snow, 1)
  for (let i = 0; i < 3; i++)
    gem(c, 0, -59 - 13 * i, 2.4 - i * 0.48, 7 - i * 0.75, i % 2 ? snow : '#166da0', snow, 0.7)
  guard(c)
}

export function sheath(c: Pen, t: number) {
  path(
    c,
    'M-10 3 L-13 -6 L-10 -38 L-8 -204 L0 -227 L8 -204 L10 -38 L13 -6 L10 3 Z',
    lacquer(c, 11),
    night,
    2
  )
  path(c, 'M-7 -26 L-5 -193 L-4 -110 L-3 -24 M7 -34 L6 -205 L6 -68 Z', silver(c, -6, 0, 7, 0))
  path(
    c,
    'M-10 -189 L0 -209 L10 -189 L8 -205 L0 -228 L-8 -205 Z M-13 -5 L-11 -43 L0 -24 L11 -43 L13 -5 L9 -8 L0 -16 L-9 -8 Z',
    gilt(c, 0, -43, 0, 1),
    night,
    1
  )
  for (let i = 0; i < 5; i++) {
    const y = -48 - 29 * i
    gem(c, 0, y, 3, 14, null, '#7ec6cf', 0.8)
    gem(c, 0, y, 2, 5, gold)
  }
  gem(c, 0, -18, 8, 15, night, gold, 1.2)
  gem(c, 0, -18, 5, 10, ice)
  line(
    c,
    [
      [-13, -5],
      [13, -5]
    ],
    gold,
    4
  )
  line(
    c,
    [
      [-13, -2],
      [13, -2]
    ],
    night,
    2
  )
  star(c, 6, -8, 5, gold, t)
}
