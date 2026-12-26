import type { Pen } from '../arcs/ink'
import { gold, transform, layer, linear, dot, glow, path, line, arc, star, snow, ice } from './ink'
import { cloud } from './sky'
import { sword, sheath } from './sword'
import { dust, flowers, burst, sweep } from './particles'
import { bolt, pool } from './thunder'
import { tau, step, ramp, pop, envelope, polar, random, range } from './math'

const { sin, cos, PI, floor } = Math

function shard(c: Pen, x: number, y: number, angle: number, size: number) {
  transform(c, x, y, angle, size, () => {
    path(c, 'M0 -18 L4 0 L0 7 L-4 0 Z', '#1281af', '#cbfaff')
    path(c, 'M0 -18 L0 3 L-4 0 Z', '#f4ffff')
    path(c, 'M-4 0 L0 3 L4 0 L0 7 Z', '#61c6ed')
  })
}

function shards(c: Pen, t: number, count: number, radiusX: number, radiusY: number) {
  for (let i = 0; i < count; i++) {
    const a = range(i + 443, 0, tau)
    const p = (t * 1.2 + random(i)) % 1
    const f = 0.42 + p * 0.66
    const x = radiusX * cos(a) * f,
      y = radiusY * sin(a) * f
    shard(c, x, y, a + PI * 0.5 + sin(i) * 0.18, range(i + 542, 0.15, 0.97) * sin(p * PI))
  }
}

export function unsheathe(c: Pen, t: number) {
  const q = pop(0, 0.28, t)
  const pull = ramp(0.14, 0.595, t)
  const flip = ramp(0.595, 0.87, t)
  const fly = ramp(0.78, 1, t)
  const a = t * 0.48 + 0.17
  const x = -128 + 76 * q - 68 * pull,
    y = 75 - 43 * q + 38 * pull
  transform(
    c,
    (1 - q) * -262,
    0,
    0,
    1,
    () => {
      layer(c, envelope(t, 0, 0.26, 0.6, 0.89), () => {
        cloud(c, 0, 4, 373, 188, -0.5, 0.96)
        cloud(c, -86, 46, 223, 153, -0.68, 0.86)
        transform(c, -18, 12, -0.5, 1, () => {
          dust(c, t, 217, 276, 123, a, 0.18)
          glow(c, 0, -21, 95, '#47d3ff', 0.68)
          sweep(c, t, 253, 72, -t * 9, 3.67, 6, ice, -1)
          sweep(c, t, 191, 81, PI - t * 9, 2.3, 3.1, gold, -1)
          shards(c, t, 45, 276, 141)
        })
      })
      transform(c, x, y, -2.11, 0.98, () => {
        transform(
          c,
          0,
          0,
          0,
          1,
          () => {
            sheath(c, t)
            star(c, 0, -217, 8, gold, -a)
          },
          envelope(t, 0, 0.14, 0.55, 0.77)
        )
      })
      const extension = 279 * pull + 392 * fly
      transform(
        c,
        x + extension * 0.86,
        y - extension * 0.514,
        -2.11 + PI * flip,
        0.99,
        () => {
          if (pull < 1) {
            c.beginPath()
            c.rect(-185, -extension - 2, 370, 442 + extension)
            c.clip()
          }
          sword(c, t * 2.1, 1)
          star(c, -2, -3, 9, ice, t)
          if (pull > 0.82) star(c, 0, -230, 9, ice, t)
        },
        envelope(t, 0, 0.11, 0.83, 1)
      )
      transform(c, x, y, -0.56, 1, () => {
        burst(c, step(0.13, 0.83, t), 135, 261, 0.94, 461)
        glow(c, 0, 0, 104, ice, envelope(t, 0.105, 0.19, 0.41, 0.62) * 0.65)
        star(c, 0, 0, 29 + 16 * sin(t * 9), gold, -0.17, envelope(t, 0.12, 0.21, 0.49, 0.65))
        if (t > 0.13 && t < 0.575) {
          const k = floor(t * 25)
          bolt(c, 0, 0, pull * 193, 0, 78 + k, 1.05, true)
        }
      })
      transform(
        c,
        -12,
        -6,
        -0.53,
        1,
        () => flowers(c, t, 20, 293, 142, 1, 28 * t),
        envelope(t, 0.1, 0.29, 0.79, 0.99)
      )
    },
    envelope(t, 0, 0.09, 0.88, 1)
  )
}

function crescent(c: Pen, t: number) {
  transform(c, 0, 0, -0.42 + t * 0.2, 1, () => {
    path(
      c,
      'M64 -119 A137 137 0 1 0 125 59 A124 124 0 1 1 64 -119',
      linear(c, -95, -110, 20, 152, '#fff9d4', '#fdc666', '#fffade', '#ffdc97'),
      snow,
      1.35
    )
    arc(c, 143, '#ffde97', 1.2, 0.74, 4.7)
    arc(c, 149, '#fffbd4', 0.7, 0.8, 3.68)
    for (let i = 0; i < 24; i++) {
      const a = range(i + 676, 0.71, 4.5)
      const [x, y] = polar(a, 155 + 6 * sin(i * 4 + t))
      if (i % 5) dot(c, x, y, range(i + 102, 0.4, 1.5), gold)
      else star(c, x, y, 7, gold, 0.23)
    }
  })
}

export function sheathe(c: Pen, t: number) {
  const q = pop(0, 0.28, t),
    close = ramp(0.24, 0.64, t)
  const fly = ramp(0.7, 1, t)
  const angle = -0.61 - 0.34 * (1 - q) + 0.16 * close
  const y = 66 + 20 * close
  transform(
    c,
    153 * fly,
    81 * fly,
    0,
    1,
    () => {
      layer(c, envelope(t, 0, 0.19, 0.69, 0.97), () => {
        cloud(c, 0, 4, 318, 269, -0.17, 0.93)
        cloud(c, 12, 98, 262, 118, 0, 0.86)
        dust(c, t, 172, 243, 204, -t * 0.26)
        transform(c, -24, -31, 0.24, 0.65 + q * 0.35, () => crescent(c, t))
        pool(c, t * 1.6, 1, 127, 257, 0.155)
      })
      transform(c, 5, y, angle, 0.93, () => {
        const extension = (1 - close) * 292 + 134 * (1 - q)
        transform(
          c,
          0,
          -extension,
          PI,
          1,
          () => {
            c.beginPath()
            c.rect(-141, -extension - 4, 282, 250 + extension)
            c.clip()
            sword(c, 1.6 * t, -1.4)
            star(c, 3, 1, 11, gold, t)
          },
          envelope(t, 0.02, 0.18, 0.76, 0.96)
        )
        transform(c, 0, 0, PI, 1, () => sheath(c, t), envelope(t, 0.025, 0.12, 0.76, 0.96))
      })
      transform(c, 5, y, 0, 1, () => {
        burst(c, step(0.553, 0.97, t), 92, 226, 0.6, 122)
        star(c, 0, 0, 37, gold, 0.21, envelope(t, 0.24, 0.54, 0.64, 0.73) * 0.94)
        layer(c, envelope(t, 0.12, 0.35, 0.63, 0.81), () => {
          glow(c, 0, 0, 73, '#ffbc53', 0.48)
          sweep(c, t, 129 - 68 * close, 30 - 12 * close, 12 * t, 4, 5, gold)
        })
      })
      layer(c, envelope(t, 0.04, 0.25, 0.76, 0.99), () =>
        flowers(c, t, 36, 227 - 41 * close, 171, -1, 120 * t - 48)
      )
    },
    envelope(t, 0, 0.105, 0.77, 1)
  )
}

export function swordFlight(c: Pen, t: number, heading: number, travel: number) {
  const s = pop(0, 0.33, t)
  const move = 164 * (1 - s) + 52 - 110 * t - 288 * ramp(0.62, 1, t)
  const angle = heading + 0.28
  transform(
    c,
    0,
    0,
    angle,
    1,
    () => {
      layer(c, envelope(t, 0, 0.19, 0.58, 0.95), () => {
        cloud(c, 0, move + 23, 192, 278, 0.02, 0.89)
        cloud(c, 0, move + 56, 167, 215, -0.32, 0.8)
        dust(c, travel, 164, 181, 240, travel * 1.2)
        shards(c, travel, 32, 179, 254)
        for (let i = 0; i < 49; i++) {
          const x = range(i + 383, -141, 141)
          const y = ((range(i, -85, 190) + travel * 534) % 352) - 129
          const tail = y + range(i + 854, 17, 118)
          line(
            c,
            [
              [x, y],
              [x + sin(i * 13) * 8, tail]
            ],
            linear(c, 0, y, 0, tail, i % 4 === 0 ? '#ffc977' : '#c8faff', '#42aaff00'),
            range(i + 21, 0.5, 1.63)
          )
        }
      })
      transform(
        c,
        0,
        move,
        -0.12,
        1,
        () => {
          sweep(c, travel, 174, 56, PI + travel * 12, 3.54, 7, '#54dcff')
          sweep(c, travel, 149, 46, travel * 12, 3.9, 4, gold)
        },
        envelope(t, 0.055, 0.26, 0.66, 0.93)
      )
      for (const i of [-1, 1, 0]) {
        const leader = i === 0
        const spread = 1 - ramp(0.52, 0.82, t)
        const x = i * (35 + spread * 49)
        const y = (leader ? 12 : 82 + 27 * i) + move + 16 * sin(6 * travel + i)
        transform(
          c,
          x,
          y,
          0.26 * i * spread,
          leader ? 0.88 : 0.57,
          () => {
            glow(c, 0, -92, 91, '#2196d8', 0.72)
            sword(c, travel * 2.4, 0.75 * i - 0.34, leader)
            star(c, 0, -228, leader ? 18 : 13, leader ? ice : gold, 0.12)
            if (leader) star(c, 0, 1, 11, gold, t)
          },
          envelope(t, leader ? 0 : 0.06, 0.24, 0.76, 0.98)
        )
      }
      transform(
        c,
        0,
        move + 63,
        -0.28,
        1,
        () => {
          sweep(c, travel, 122, 29, 2 - travel * 13, 2.73, 3.25, ice, -1)
        },
        envelope(t, 0.07, 0.2, 0.54, 0.85)
      )
      layer(c, envelope(t, 0.15, 0.32, 0.75, 0.98), () =>
        flowers(c, travel, 18, 166, 211, 1, 90 * t - 21)
      )
    },
    envelope(t, 0, 0.13, 0.76, 1)
  )
}
