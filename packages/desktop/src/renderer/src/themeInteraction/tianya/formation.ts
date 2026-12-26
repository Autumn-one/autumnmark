import type { Pen } from '../arcs/ink'
import { gold, transform, layer, glow, path, line, arc, gem, star, ice } from './ink'
import { cloud, moon } from './sky'
import { sword } from './sword'
import { dust, flowers, burst, sweep } from './particles'
import { tau, step, ramp, pop, envelope, polar } from './math'

const { sin, cos, PI } = Math

function trigram(c: Pen, k: number) {
  for (let i = 0; i < 3; i++) {
    const y = 4.5 * i - 4.5
    if ([7, 3, 5, 1, 0, 4, 2, 6][k] & (1 << i))
      line(
        c,
        [
          [-11, y],
          [11, y]
        ],
        gold,
        2.65
      )
    else {
      line(
        c,
        [
          [-11, y],
          [-2.5, y]
        ],
        gold,
        2.65
      )
      line(
        c,
        [
          [2.5, y],
          [11, y]
        ],
        gold,
        2.65
      )
    }
  }
}

function seal(c: Pen, t: number, a: number) {
  transform(c, 0, 0, a, 1, () => {
    for (let k = 0; k < 8; k++) {
      transform(c, 0, 0, (k * PI) / 4, 1, () => {
        path(
          c,
          'M0 -156 Q8 -123 41 -106 Q19 -79 0 -59 Q-19 -79 -41 -106 Q-8 -123 0 -156',
          '#0a49713b',
          '#ffe99ea0',
          0.98
        )
        path(c, 'M0 -140 Q4 -117 26 -104 L0 -74 L-26 -104 Q-4 -117 0 -140', null, '#6aeeffac', 0.85)
        gem(c, 0, -143, 2.8, 8, gold)
        transform(c, 0, -106, 0, 1, () => trigram(c, k))
        arc(c, 88, ice, 1, -1.88, -1.26)
      })
    }
    arc(c, 125, gold, 0.75)
    arc(c, 128, gold, 1.65)
    arc(c, 85, '#ffedac', 0.85)
    arc(c, 160, '#a2fcff', 1.5)
    arc(c, 164, '#fff4c5', 0.76)
    for (let i = 0; i < 160; i++) {
      const a = (i * tau) / 160
      line(
        c,
        [polar(a, 150 + (i % 5 ? 3 : -3)), polar(a, 157)],
        i % 5 ? '#d2fbffad' : gold,
        i % 5 ? 0.85 : 1.7
      )
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      arc(c, 170, gold, 1.3, a - 0.28, a + 0.28)
      arc(c, 179, ice, 0.7, a - 0.21, a + 0.21)
      transform(c, ...polar(a, 170), a + PI / 2, 1, () => {
        path(
          c,
          'M-46 6 Q-24 9 -13 -1 L0 -23 L13 -1 Q24 9 46 6 L23 10 L0 6 L-23 10 Z',
          '#15508e',
          '#d5ffff',
          0.8
        )
        gem(c, 0, 0, 7, 18, '#182c5b', gold, 1.4)
        gem(c, 0, 0, 4, 11, gold)
        star(c, 0, -2, 12, ice, t)
      })
    }
  })
}

export function formation(c: Pen, t: number, direction = 1) {
  const open = pop(0, 0.31, t)
  const close = ramp(0.69, 0.895, t)
  const size = 0.45 + 0.55 * open - 0.24 * close
  const spin = direction * (t * 1.08 + 0.6 * (1 - open) + close * 0.85)
  transform(
    c,
    0,
    0,
    0,
    size,
    () => {
      cloud(c, 0, 0, 308, 300, spin * 0.45, envelope(t, 0, 0.15, 0.73, 0.97) * 0.97)
      cloud(c, 0, 0, 260, 253, -spin * 0.32, envelope(t, 0, 0.24, 0.77, 0.96) * 0.96)
      layer(c, envelope(t, 0.02, 0.17, 0.7, 0.86), () => {
        seal(c, t, spin + 0.3)
        sweep(c, t, 190, 190, -spin * 3.8, 2.28, 5, '#9efcff', -direction)
        sweep(c, t, 200, 200, PI - spin * 3.8, 2.64, 4, gold, -direction)
        arc(c, 201, '#a0edffad', 0.7)
        dust(c, t, 270, 251, 250, -spin, 0.53)
      })
      layer(c, envelope(t, 0.08, 0.26, 0.76, 0.98), () => moon(c, 0, 0, 65 + 4 * sin(t * 6), t))
      for (let i = 0; i < 8; i++) {
        const rise = pop(0.055 + i * 0.022, 0.29 + i * 0.024, t)
        const gather = ramp(0.65 + i * 0.013, 0.8 + i * 0.013, t)
        const opacity = rise * (1 - gather)
        const a = (direction * i * tau) / 8 + spin + 0.3 + PI / 8 - 0.72 * direction * (1 - rise)
        transform(
          c,
          0,
          0,
          a,
          1,
          () => {
            const y = -216 + 73 * (1 - rise) + 120 * gather
            glow(c, 0, y + 29, 47, '#3aabef', 0.96)
            transform(
              c,
              0,
              y,
              PI + direction * (0.38 - 0.15 * rise + gather),
              0.38 * rise,
              () => {
                sword(c, t * 2, -direction, false)
                star(c, 0, -214, 17, ice, t * 6)
              },
              opacity
            )
          },
          opacity
        )
      }
      layer(c, envelope(t, 0.08, 0.28, 0.82, 1), () =>
        flowers(c, t, 26, 269, 251, direction, close * 25)
      )
    },
    envelope(t, 0, 0.05, 0.88, 1)
  )
  const y = 51 + 182 * (1 - pop(0.11, 0.4, t)) - 245 * ramp(0.84, 1, t)
  transform(
    c,
    0,
    y,
    -0.56 * direction * (1 - pop(0.12, 0.41, t)),
    0.76 + 0.06 * sin(t * 4) + close * 0.22,
    () => {
      glow(c, 0, -92, 86, '#16b9ff', 0.37)
      sword(c, t * 1.78, direction)
      star(c, 0, -228, 17 + 5 * cos(t * 15), ice, 0.17)
      star(c, 0, -4, 13, gold, -0.2)
    },
    envelope(t, 0.105, 0.33, 0.86, 0.98)
  )
  burst(c, step(0.71, 1, t), 85, 197, 0.94, 17)
  layer(c, envelope(t, 0.7, 0.84, 0.86, 0.98), () => {
    glow(c, 0, 0, 132, ice, 0.73)
    glow(c, 0, 0, 57, gold)
    star(c, 0, 0, 70, gold, t * 2)
  })
}
