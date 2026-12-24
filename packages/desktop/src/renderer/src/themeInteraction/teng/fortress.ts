import type { Pen } from '../arcs/ink'
import { sprite } from './sprites'
import { shatter } from './fragments'
import {
  tau,
  clamp,
  mix,
  phase,
  ramp,
  ease,
  envelope,
  random,
  linear,
  type Viewport,
  transform,
  alpha,
  rect,
  halo,
  polyline,
  light,
  spark,
  bolt,
  silk,
  drift,
  fog
} from './brush'
import { formation, skull, hand, chain, banner, mound } from './crowd'
import { impact } from './impact'

const { sin, cos, PI, abs, min, floor } = Math

function ranks(c: Pen, viewport: Viewport, X: number, t: number) {
  const s = viewport.height / 480,
    enter = ease(phase(t, 0, 0.66)),
    close = ramp(t, 1.31, 2.26),
    vanish = ramp(t, 2.93, 3.68)
  const wake = envelope(t, 0.03, 0.49, 3.07, 3.7)
  alpha(c, wake, () => {
    rect(
      c,
      0,
      0,
      viewport.width,
      viewport.height,
      linear(c, 0, 0, 0, viewport.height, '#180c13c7', '#390c122a', '#180a102b')
    )
    const r = viewport.height * (0.36 + 0.24 * close)
    const top = viewport.height * (0.405 - 0.12 * close + 0.12 * vanish)
    sprite(c, 'moon', X - r, top - r, 2 * r, 2 * r)
    for (const side of [-1, 1]) {
      const x = mix(X, side > 0 ? viewport.width : 0, 1 - 0.25 * close)
      transform(
        c,
        x,
        viewport.height * (0.48 - 0.09 * enter + 0.32 * close + 0.22 * vanish),
        s,
        0,
        () => {
          banner(c, -34 * side, -49, 0.82, -0.31 * side, t, side)
          mound(c, 0, 0, 1.21, 0.62)
        }
      )
    }
    for (const d of [-1, 1]) {
      const x = mix(X, d > 0 ? viewport.width : 0, 0.94 - 0.29 * close)
      const y = viewport.height * (1.18 - 0.48 * enter + 0.24 * close + 0.33 * vanish)
      transform(c, x, y, s, 0, () => {
        const scale = 0.83 + 0.33 * close
        banner(c, -58 * d, 0, 0.87, -d * 0.19, t + 0.41, -d)
        mound(c, 0, 0, scale, 1)
        for (let j = 0; j < formation.length; j++) {
          const [xx, yy, z, a, id] = formation[j]
          const fx = xx * scale,
            fy = yy * scale + sin(t * 9 + j) * 4
          skull(
            c,
            fx,
            fy,
            z * scale,
            a + 0.084 * sin(t * 8 + j),
            id,
            0.48 + 0.28 * cos(t * 13 + j),
            0.46 + 0.47 * cos(10 * t - j),
            0.63
          )
        }
        hand(c, -109 * d, -40, 0.66, d, -d * 0.58, 0.56 + 0.39 * cos(t * 9 + d), 1.35)
        chain(c, -154, 35, 133, 38, 46 + 8 * sin(t * 6), 1.12, 0.42)
      })
    }
    for (let i = 0; i < 29; i++) {
      const sign = i % 2 ? 1 : -1
      const u = phase(t, 0.32 + 0.057 * i, 1.34 + 0.056 * i)
      if (u === 0 || u === 1) continue
      const x =
        mix(sign < 0 ? 0 : viewport.width, X, u) * 1 +
        sin(PI * u) * sign * viewport.height * 0.058 * cos(i)
      const y =
        viewport.height * (0.43 + 0.34 * random(i + 92) + u * 0.04) -
        sin(u * PI) * (viewport.height * (0.13 + 0.44 * random(i + 34)))
      const size = s * (0.097 + 0.18 * random(i + 727))
      alpha(c, sin(PI * u) ** 0.6, () => {
        silk(c, x, y, x + sign * size * 441, y + size * 148 * sin(u * 7 + i), 21, t, i, 19, true)
        silk(c, x, y, x + sign * size * 285, y + size * 98 * sin(u * 7 + i), 10, t, i, 7, false)
        skull(c, x, y, size, sign * (u - 1) + 0.51 * cos(t * 10 + i), i, 0.6, 0.88, 0.72)
      })
    }
    if (t < 1.34) {
      for (const sign of [-1, 1]) {
        const x = sign < 0 ? 0 : viewport.width
        const h = viewport.height * (0.78 - 0.22 * enter)
        chain(
          c,
          x,
          h,
          X,
          viewport.height * 0.58,
          (1 - ramp(t, 0.5, 1.32)) * viewport.height * 0.19,
          1.21,
          enter * 0.55
        )
      }
    }
  })
}
function fortress(c: Pen, viewport: Viewport, X: number, t: number) {
  const rise = ease(phase(t, 1.42, 2.41)),
    sink = ramp(t, 3.02, 3.7)
  const y = viewport.height * (1.25 - 0.63 * rise + 0.42 * sink)
  const k = min(viewport.height / 332, viewport.width / 399) * (0.86 + 0.21 * rise)
  const fade = envelope(t, 1.42, 1.94, 3.05, 3.66)
  const blink = envelope(t, 2.22, 2.58, 2.96, 3.26)
  alpha(c, fade, () =>
    transform(c, X, y, k, 0, () => {
      halo(c, 0, -70, 285, 204, '#fa21119c')
      for (const m of [-1, 1]) {
        banner(c, 124 * m, 51, 0.97, m * 0.46, t, m)
        banner(c, 63 * m, -27, 0.78, m * 0.31, t + 0.43, m)
        transform(c, m * 147, 95, 0.91, 0, () => mound(c, 0, 0, 1, 0.82))
      }
      mound(c, 0, 0, 1.17, 1)
      for (let i = 0; i < 32; i++) {
        const s = i % 2 ? 1 : -1,
          z = 0.117 + 0.091 * random(i)
        const x = s * (103 + 121 * random(i * 8 + 74)),
          y = -42 + 0.79 * (abs(x) - 99) + random(i + 64) * 74
        skull(
          c,
          x,
          y,
          z,
          0.54 * sin(i),
          i + 4,
          0.31 + 0.28 * sin(i + t * 8),
          clamp(blink * (0.46 + 0.53 * sin(t * 17 + i))),
          0.58
        )
      }
      for (const i of [17, 18, 4, 5, 6, 7, 8, 9, 0, 1, 2, 11, 12, 13, 14, 15, 16, 3, 10]) {
        const [x, y, z, r, n] = formation[i]
        const v = phase(t, 1.5 + 0.012 * i, 2.08 + 0.022 * i)
        const xx = x + Math.sign(x) * (1 - ease(v)) * (119 + 53 * cos(i))
        const yy = y - (1 - ease(v)) * 149 + 2 * cos(t * 6 + i)
        const fire = envelope(
          t,
          2.11 + 0.014 * i,
          2.36 + 0.019 * i,
          2.97 + 0.01 * i,
          3.16 + 0.01 * i
        )
        halo(c, xx, yy + 16, 94 * z, 119 * z, '#140b10ee')
        skull(
          c,
          xx,
          yy,
          z,
          r + sin(i * 7 + t * 4) * 0.046 + 0.79 * (1 - v),
          n,
          0.27 + 0.44 * fire,
          fire,
          0.72 + 0.2 * fire
        )
      }
      for (const sign of [-1, 1]) {
        const bend = 10 + 29 * (1 - ramp(t, 1.81, 2.49))
        chain(c, 242 * sign, 64, sign * 53, -39, bend, 1.06, 0.28 + 0.43 * blink)
        chain(c, 242 * sign, 68, sign * 3, 92, bend + 13, 1.29, 0.19)
        hand(c, 130 * sign, 14, 0.56, -sign, 0.47 * sign, 0.47 + 0.38 * cos(t * 13 + sign), 1.66)
        alpha(c, blink * 0.76, () =>
          bolt(c, sign * 38, -151, sign * 224, 111, sign * 27 + floor(t * 8), 0.13, 32, 2, 1.23)
        )
      }
      fog(c, 0, 162, 408, t * 0.74, 18)
      drift(c, 0, 94, t * 0.48, 192, 103)
      halo(c, 0, 157, 391, 113, '#0d0912e2')
      alpha(c, blink, () => halo(c, 0, -113, 159, 3, '#ff4828bb', -0.07))
    })
  )
}
export function ultimate(c: Pen, viewport: Viewport, x: number, y: number, k: number, t: number) {
  const pre = envelope(t, 0.02, 0.28, 3.08, 3.74),
    bind = envelope(t, 0.36, 0.93, 1.37, 1.5),
    dt = t - 1.445,
    seed = floor(t * 12)
  const coming = ease(t / 0.47),
    rage = ramp(t, 0.46, 1.39),
    shock = 1 - ramp(dt, 0.016, 0.43)
  const X = x + (0.5 * viewport.width - x) * 0.37,
    Y = y + (0.5 * viewport.height - y) * 0.67
  const tilt = 0.36 - 0.23 * coming + 0.06 * rage
  alpha(c, pre, () => {
    rect(c, 0, 0, viewport.width, viewport.height, '#100a10ba')
    halo(c, X, Y - 41 * k, viewport.width * 0.47, viewport.height * 0.85, '#ad16147a')
    halo(
      c,
      X,
      Y + viewport.height * 0.21,
      viewport.width * 0.72,
      viewport.height * 0.18,
      '#f23a1745'
    )
    for (let i = 0; i < 12; i++) {
      const m = i % 2 ? 1 : -1
      silk(
        c,
        X,
        Y + viewport.height * 0.37,
        X + m * viewport.width * 0.75,
        Y + viewport.height * (random(i + 3) - 0.51),
        viewport.height * 0.11,
        t * 0.45,
        i * 2,
        7 + 56 * random(i),
        i % 3 > 0
      )
    }
    drift(c, X, Y + viewport.height * 0.27, t * 0.67, viewport.height * 0.68, 156, -1)
  })
  ranks(c, viewport, X, t)
  if (t > 1.42) fortress(c, viewport, X, t)
  const shiver = dt < 0 ? rage * 1.55 : shock * 6.7
  const cx = X + shiver * sin(t * 97) + viewport.width * 0.19 * (1 - coming),
    cy = Y + shiver * sin(t * 129) - viewport.height * 0.92 * (1 - coming)
  transform(c, cx, cy, k * (0.95 + 0.06 * coming), tilt, () => {
    if (dt < 0) {
      halo(c, 0, -64, 99, 226, '#ffa54e63')
      for (const s of [-1, 1]) {
        silk(c, 0, -202, 185 * s, -306, 19, t, s, 14, false)
        silk(c, s * 16, 145, s * 71, -379, 12, t, 0.6 * s, 14, false)
        for (let i = 0; i < 4; i++)
          silk(c, 0, 201, (38 + i * 16) * s, -233 - i * 47, 11 + i, t, i, 2, false)
      }
    }
    function cage(front: boolean) {
      for (let i = 0; i < 5; i++) {
        const d = new Path2D()
        let active = false
        for (let j = 0; j <= 92; j++) {
          const q = j / 92,
            a = q * 6.5 + (i * tau) / 5 - 4.3 * t
          const r = (44 + 121 * (1 - rage)) * sin(PI * q) ** 0.51 + 11
          const xx =
            cos(a) * r + sin(j * 0.82 + i + t * 3) * 2.1 + (random(j * 73 + i + seed) - 0.5) * 6
          const yy = -195 + q * 401 + sin(a) * 22
          if (sin(a) > 0 === front) {
            if (active) d.lineTo(xx, yy)
            else d.moveTo(xx, yy)
            active = true
          } else active = false
        }
        light(c, d, front ? 1.44 : 0.94, front ? 0.94 : 0.55)
      }
    }
    alpha(c, bind, () => {
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.31) * tau) / 6 + 0.11 * sin(t * 6 + i)
        const arcTime = t * 7.4 + 0.23 * i
        const flicker = 0.66 + 0.32 * sin(PI * (arcTime % 1))
        const r = (viewport.height / k) * (0.71 + 0.4 * random(floor(arcTime) + i))
        const U = cos(a) * r * 1.43,
          V = sin(a) * r
        const x2 = (i % 2 ? 1 : -1) * (20 + (1 - rage) * 38),
          y2 = (i - 2.5) * 59 + 26 * sin(t * 9 + i)
        alpha(c, flicker, () =>
          bolt(
            c,
            U,
            V,
            x2,
            y2,
            floor(arcTime) + i * 52,
            0.117,
            38,
            2,
            1.01 + 1.1 * random(i + floor(arcTime))
          )
        )
        spark(c, x2, y2, 6 + 4 * sin(i + t * 17))
      }
      cage(false)
    })
    if (dt < 0) {
      sprite(c, 'sword', -110, -222, 220, 444)
      spark(c, 0, -103, 6 + 3 * cos(16 * t))
      spark(c, 0, 216, 3 + 9 * envelope(t, 0.32, 0.44, 0.53, 0.73))
      alpha(c, bind, () => cage(true))
      alpha(c, rage, () => {
        for (let i = 0; i < 10; i++) {
          const y0 = 136 - i * 28
          if (rage + 0.1 < i * 0.1) continue
          bolt(c, -24, y0, 24, y0 - 19, 25 * i, 0.19, 10, 0, 1.27)
          if (i % 3 === 0) spark(c, 6, y0 - 10, 7 * sin(rage * PI))
        }
        halo(c, 0, 0, 87, 236, '#ff350c9e')
      })
      alpha(c, ramp(t, 1.24, 1.42), () => {
        halo(c, 0, 0, 45, 329, '#ffde77e6')
        spark(c, 0, -12, 26)
      })
    } else if (dt < 1.16) {
      shatter(c, dt / 1.16, true)
      impact(c, dt, min((viewport.width * 0.65) / k, 499), true)
    }
  })
  alpha(c, envelope(t, 1.29, 1.445, 1.46, 1.62), () => {
    halo(c, X, Y, viewport.width * 0.76, 13, '#ff3224e3', -0.1)
    light(
      c,
      polyline([
        [X - viewport.width, Y + viewport.width * 0.088],
        [X + viewport.width, Y - viewport.width * 0.088]
      ]),
      2.2
    )
  })
  alpha(c, envelope(t, 1.65, 1.91, 2.18, 2.33), () => {
    for (const i of [-1, 1])
      bolt(
        c,
        X,
        viewport.height * 0.5,
        X + i * viewport.width * 0.6,
        viewport.height * (0.43 + 0.29 * random(seed + i)),
        i * 5 + seed,
        0.107,
        36,
        1,
        0.84
      )
  })
}
