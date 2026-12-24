import type { Pen } from '../arcs/ink'
import {
  tau,
  clamp,
  ramp,
  ease,
  random,
  transform,
  alpha,
  ellipse,
  halo,
  polyline,
  stroke,
  light,
  spark,
  bolt
} from './brush'

const { sin, cos, exp, floor } = Math

export function impact(c: Pen, dt: number, k: number, large: boolean) {
  if (dt < 0 || dt > 1.2) return
  const power = 1 - ramp(dt, 0, 0.41)
  const r = k * ease(dt / 0.43)
  halo(c, 0, 0, k * 0.97, k * 0.66, '#ff231265')
  alpha(c, power, () => {
    spark(c, 0, 0, (large ? 53 : 32) * power, -0.13)
    halo(c, 0, 0, k * 1.63, k * 0.17, '#ff3931b3', -0.13)
    halo(c, 0, 0, k * 0.31, k * 0.52, '#ff7963d4', 0.2)
    halo(c, 0, 0, k * 0.22, k * 0.14, '#ffe6bce6')
    for (let i = 0; i < 5; i++) {
      const a = random(i + 45) * tau
      bolt(c, 0, 0, r * cos(a), r * sin(a) * 0.68, i + floor(dt * 9), 0.112, 25, 1, 1.8)
    }
  })
  alpha(c, 1 - ramp(dt, 0.06, 0.43), () => {
    for (let i = 0; i < 2; i++) {
      transform(c, 0, 0, 1, i ? -0.25 : -0.09, () => {
        const d = new Path2D()
        d.ellipse(0, 0, r * (1 + 0.22 * i), r * (0.29 + 0.04 * i), 0, 0.17, 6.07)
        light(c, d, 2 * (1 - dt), i ? 0.72 : 0.96)
      })
    }
  })
  for (let i = 0; i < (large ? 153 : 81); i++) {
    const a = random(i * 7 + 12) * tau,
      d = random(i * 27 + 80),
      f = clamp(dt * (0.92 + random(i) * 1.12)),
      h = k * (0.18 + d * 1.2) * (1 - exp(-f * 3.8))
    const x = cos(a) * h,
      y = sin(a) * h * 0.71 + 53 * f * f
    alpha(c, 1 - ramp(f, 0.22, 1), () => {
      const m = sin(a) * 0.71
      const l = (2 + 35 * random(i + 6)) * (1 - f) ** 4
      stroke(
        c,
        polyline([
          [x, y],
          [x - l * cos(a), y - l * m]
        ]),
        i % 4 ? '#ff653c' : '#ffdda1',
        0.62 + 1.4 * d
      )
      if (i % 4 === 1) halo(c, x, y, 10, 6, '#ff1e129d')
      ellipse(c, x, y, 1.45 + 2.2 * d, 0.65 + d, i % 3 ? '#ffa878' : '#ed2617', a + 4 * f)
    })
  }
}
