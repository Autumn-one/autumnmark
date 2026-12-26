import type { Pen } from '../arcs/ink'
import { artwork, lances } from './art'
import {
  bolt,
  burst,
  chip,
  clamp,
  cream,
  gate,
  glow,
  gold,
  grad,
  hash,
  ice,
  polygon,
  ramp,
  ring,
  rise,
  scope,
  smooth,
  star,
  washRing
} from './particles'

const { cos, sin, abs, min, max, pow } = Math

export function descent(g: Pen, time: number, dir: number) {
  const reverse = dir < 0
  const t = reverse ? clamp(1.91 - time * 0.873, 0, 1.87) : time
  const flame = reverse ? '#6bcfff' : gold
  const fade = reverse ? gate(time, 0, 0.22, 1.48, 2.98) : gate(t, 0, 0.44, 2.04, 3.26)
  const frame = Math.floor(time * 11)
  scope(g, fade, () => {
    g.translate(0, -176)
    glow(g, 0, 0, 550, 170, flame, 0.42)
    const aperture = 0.1 + 0.9 * rise(t, 0, 0.65)
    scope(g, 0.9, () => {
      g.scale(aperture, aperture)
      if (artwork) g.drawImage(artwork.sky, -512, -76)
      ring(g, t * 1.4, 207, 0.234, -0.065, flame, 24)
      ring(g, -t, 330, 0.21, -0.07, '#ff8d2b', 17, 107)
      if (reverse) ring(g, time * 2, 265, 0.235, -0.08, ice, 21, 177)
      for (let i = 0; i < 94; i++) {
        const k = 7 * i,
          a = t * (1 + hash(k + 1)) + k,
          r = (80 + hash(k + 2) * 400) * (1 - 0.19 * (t % 1))
        const x = r * cos(a),
          y = r * (sin(a) * 0.206 - cos(a) * 0.07)
        glow(g, x, y, hash(k + 3) * 12 + 1, hash(k + 4) * 3 + 1, flame, hash(k + 5))
      }
      star(g, 0, 0, 81 + sin(23 * t) * 7, flame, 0.78)
    })
    for (const s of [-1, 1]) {
      if (frame % 7 !== 3)
        scope(g, 0.16 + 0.64 * hash(frame + s), () =>
          bolt(
            g,
            s * 250,
            34,
            s * (430 + hash(frame) * 138),
            90 + sin(frame * 7) * 86,
            45,
            frame,
            flame,
            0.86
          )
        )
    }
  })
  for (let j = 0; j < 7; j++) {
    const { a, d, len, w } = lances[j],
      order = 3 - abs(j - 3),
      delay = order * 0.096
    const start = 0.22 + delay,
      impact = 1.34 + delay
    const release = smooth(t, start, start + 0.28),
      fly =
        rise(t, start, impact - 0.37) * 0.23 +
        smooth(t, start + 0.205, impact) * 0.5 +
        pow(ramp(t, start + 0.25, impact), 4) * 0.27
    const h = t - impact
    const fall = d * fly
    const x = cos(a) * fall,
      y = -176 + sin(a) * fall
    scope(g, gate(t, start, start + 0.17, impact + 0.016, impact + 0.39) * fade, () => {
      g.translate(x, y)
      g.rotate(a - Math.PI / 2)
      g.scale(min(1, 0.18 + fly * 0.99), min(1, fall / len))
      const shaft = fall / max(0.001, min(1, fall / len))
      glow(g, 0, -0.46 * shaft, w * 1.3, shaft * 0.65, flame, 0.38)
      polygon(
        g,
        [0, -shaft, -2.5, -len * 0.46, 0, 0, 2.5, -len * 0.46],
        grad(g, 0, -shaft, 0, 0, [
          [0, '#ffedaa7d'],
          [0.57, '#ffa01a7e'],
          [1, '#ff8a1500']
        ])
      )
      for (let i = 0; i < 12; i++) {
        const q = hash(43 * i + j + 41),
          vx = (hash(j * 38.8 + i) - 0.5) * w * 1.62
        const v = ((q + t * 0.72) % 1) * shaft
        polygon(
          g,
          [vx * 0.13, -shaft, vx * 0.55, -v - 47, vx, -v],
          null,
          i % 3 === 0 ? cream + 'ac' : flame + '83',
          q * 2
        )
      }
      if (artwork) g.drawImage(artwork.spears[j], -w, -len)
      else polygon(g, [0, 0, -w * 0.3, -len * 0.42, 0, -len * 0.75, w * 0.3, -len * 0.42], cream)
      if (release > 0.35) glow(g, 0, -len * 0.07, 11, len * 0.18, cream, 0.79)
    })
    if (t > start && h < 0.2)
      star(g, x, y, (j === 3 ? 47 : 22) * (0.35 + fly), flame, release * fade)
    if (h > 0) {
      const bx = cos(a) * d,
        by = -176 + sin(a) * d
      const p = h * 1.04
      scope(g, reverse ? smooth(time, 0, 0.25) : 1, () => {
        glow(g, bx, by, 260, 82, flame, 1.12 * rise(0.54 - h, 0, 0.57))
        star(g, bx, by, j === 3 ? 245 : 134, flame, 1 - smooth(h, 0, 0.54))
        burst(
          g,
          p,
          bx,
          by,
          flame,
          j === 3 ? 122 : 52,
          j === 3 ? 409 : 189,
          236 + j,
          1,
          131,
          -Math.PI / 2
        )
        scope(g, 1, () => {
          g.translate(bx, by)
          washRing(g, h * 0.92, order === 3 ? 490 : 165, 0, 0.164, flame)
          for (let i = 0; i < 11; i++) {
            const z = hash(i + j * 12),
              k = hash(i * 6 + j)
            if (h > 0.98) break
            scope(g, 1 - smooth(h, 0.2, 0.99), () =>
              chip(
                g,
                (z - 0.5) * 389 * rise(h),
                -k * 250 * h + 200 * h * h,
                2 + z * 8,
                t * 9 + i,
                z * 7 + t * 4,
                i,
                flame
              )
            )
          }
        })
      })
    }
  }
  if (reverse)
    scope(g, gate(time, 1.08, 1.53, 1.94, 2.62), () => {
      star(g, 0, -176, 254, ice, 0.81)
      burst(g, (time - 1.66) / 1.32, 0, -176, ice, 144, 630, 14, 0.33, 55)
    })
  else {
    scope(g, gate(t, 1.54, 1.67, 1.75, 2.3), () => {
      glow(g, 0, 209, 950, 209, '#ff7518', 0.59)
      for (const s of [-1, 1]) bolt(g, 0, 235, s * 572, 180, 31, frame + 9, flame, 2)
    })
    washRing(g, (t - 1.61) / 1.45, 990, 244, 0.36, flame, 1.2)
  }
}
