import type { Pen } from '../arcs/ink'
import {
  ink,
  pi,
  tau,
  noise,
  sat,
  ramp,
  ease,
  smooth,
  envelope,
  violet,
  pale,
  fire,
  sun,
  blue
} from './ink'
const { sin, cos, pow, abs, atan2, max } = Math

export function summon(c: Pen) {
  const { arc, ball, glow, path, ray, rune, ripple, flash, sparks, fog } = ink(c)
  function launch(x: number, y: number, t: number) {
    for (let i = 0; i < 5; i++) {
      const u = ramp(t, i * 0.047, 0.41 + i * 0.047)
      const flip = i % 2 ? 1 : -1
      const scale = i ? 1 : 1.87
      const get = (k: number) => {
        const f = 1 - pow(k, 1.56)
        return [x + flip * (408 + i * 41) * f, y + (i - 2) * 86 * f - 120 * sin(pi * k)]
      }
      const [xx, yy] = get(u)
      const [dx, dy] = get(u + 0.002)
      const rot = atan2(dy - yy, dx - xx)
      const a = envelope(t, i * 0.047, 0.73 + i * 0.047, 0.12)
      const points = []
      for (let j = 0; j < 36; j++) {
        const [px, py] = get(max(0, u - j * 0.022))
        points.push([px, py])
        if (j % 4 === 0 && j > 0) fog(px, py, (6 + j * 0.42) * scale, t, i + j, 0.39 * a)
      }
      path(points, '#ff4927', 9 * scale, a * 0.41)
      path(points, sun, 3 * scale, a * 0.95)
      path(points.slice(0, 16), pale, 1.5 * scale, a)
      if (!u || u >= 1) continue
      c.save()
      c.translate(xx, yy)
      c.rotate(rot)
      c.scale(scale, scale)
      glow(-26, 0, 59, fire, a, 0.48)
      for (let k = 0; k < 8; k++)
        ray(
          -15,
          noise(k) * 9 - 4,
          pi + (noise(k + 20) - 0.5) * 0.11,
          34 + noise(k + 64) * 41,
          2,
          k % 3 ? sun : pale,
          a
        )
      if (i) {
        path(
          [
            [-18, -4],
            [6, -4],
            [17, 0],
            [6, 4],
            [-18, 4]
          ],
          '#21182e'
        )
        path(
          [
            [-18, -4],
            [6, -4],
            [17, 0],
            [6, -1],
            [-18, -1]
          ],
          '#ccbdbb'
        )
        path(
          [
            [-18, -8],
            [-8, -4],
            [-18, -4],
            [-18, 8],
            [-9, 4],
            [-18, 4]
          ],
          fire
        )
        path(
          [
            [7, -4],
            [17, 0],
            [7, 4]
          ],
          '#ff7c53'
        )
      } else {
        path(
          [
            [-26, -10],
            [6, -8],
            [6, 10],
            [-26, 10]
          ],
          '#362635'
        )
        for (let j = 0; j < 5; j++) {
          const k = -26 + j * 6
          path(
            [
              [k, -10],
              [k + 5, -9],
              [k + 5, 9],
              [k, 10]
            ],
            j % 2 ? '#494352' : '#9b887a'
          )
          path(
            [
              [k, -9],
              [k + 4, -9],
              [k + 4, -5],
              [k, -4]
            ],
            '#f8cfaf'
          )
          path(
            [
              [k, 4],
              [k + 5, 3],
              [k + 5, 9],
              [k, 10]
            ],
            '#1a1523'
          )
        }
        for (let j = 0; j < 4; j++) {
          const k = j * 5.5 - 10
          const size = 19 + 3 * sin((pi * j) / 3)
          const poly = [
            [1, k],
            [size - 3, k - 2],
            [size, k + 1],
            [size - 2, k + 5],
            [0, k + 6]
          ]
          path(poly, '#b7a199')
          path(poly, '#221321', 1.2, 1, true)
          path(
            [
              [size - 8, k],
              [size - 3, k - 1],
              [size - 5, k + 2],
              [size - 10, k + 2]
            ],
            '#ffe2c1'
          )
        }
        path(
          [
            [3, 0],
            [11, 3],
            [6, 11],
            [-1, 9]
          ],
          '#67525a'
        )
      }
      c.restore()
    }
    const q = ramp(t, 0.401, 1)
    if (!q) return
    const a = envelope(q, 0, 1, 0.25)
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4,
        d = ease(q) * (0.51 + noise(i + 200)) * 135
      fog(x + cos(angle) * d, y + sin(angle) * d * 0.66 - 58 * q, 10 + q * 63, q, i, a * 0.72, true)
    }
    glow(x, y, 230, fire, a)
    for (let i = 0; i < 33; i++) {
      const angle = (tau * i) / 33
      const len = (0.26 + noise(i + 127) ** 3) * 231 * ease(q)
      ray(x, y, angle, len, 24 * (1 - q), i % 3 ? fire : sun, a * (1 - q))
      ray(x, y, angle, len * 0.74, 9 * (1 - q), pale, a * (1 - q))
    }
    arc(x, y, ease(q) * 290, sun, 4, a, 0.45)
    for (let i = 0; i < 3; i++)
      sparks(x, y, ramp(q, i * 0.16, 0.86 + i * 0.07), 52, 305, i % 2 ? fire : sun, 87, 1, i * 137)
    flash(x, y, 1.2, sun, envelope(q, 0, 0.76, 0.13))
  }
  function formula(x: number, y: number, R: number, t: number, a: number, spin: number) {
    c.save()
    c.translate(x, y)
    c.rotate(spin * t * 0.13 - 0.11)
    c.scale(R / 144, (R / 144) * 0.73)
    const ink = '#180d24'
    ball(0, 0, 144, '#9a5284', a * 0.41)
    for (const rr of [55, 64, 107, 114, 142]) {
      arc(0, 0, rr, '#ff3974', 9, a * 0.51)
      arc(0, 0, rr, '#ffdda9', 3.4, a)
      arc(0, 0, rr, ink, 1.7, a)
    }
    for (let i = 0; i < 8; i++) {
      c.rotate(pi / 4)
      path(
        [
          [-3, 35],
          [-8, 58],
          [-5, 132],
          [-1, 171],
          [4, 123],
          [6, 61]
        ],
        ink,
        0,
        a
      )
      path(
        [
          [-1, 52],
          [1, 76],
          [-1, 158]
        ],
        '#ffc0ce',
        1.1,
        a
      )
      for (let j = 0; j < 6; j++) {
        const y = 68 + 6 * j
        const w = (0.4 + noise(i * 6 + j)) * 17
        path(
          [
            [-w, y],
            [-4, y - 2],
            [5, y - 1],
            [w * 0.73, y + 3],
            [1, y + 2]
          ],
          ink,
          0,
          a
        )
        arc(
          0,
          0,
          120 + 7 * noise(j + 15 * i),
          ink,
          1 + noise(i * 5 + j) * 3,
          a,
          1,
          0,
          1.63 + j * 0.095,
          1.73 + j * 0.095
        )
      }
      path(
        [
          [4, 134],
          [14, 153],
          [5, 150],
          [12, 177],
          [3, 155]
        ],
        ink,
        0,
        a
      )
      c.rotate(pi / 8)
      for (let n = 0; n < 6; n++) {
        const x1 = (n - 2.5) * 6
        const v = 9 + 5 * noise(i * 6 + n + 400)
        const bend = noise(i * 26 + n + 510) * 7 - 3.5
        path(
          [
            [x1, -86 - v],
            [x1 + bend, -86 - v * 0.5],
            [x1, -82],
            [x1 + bend, -86 + v],
            [x1 - 2, -85]
          ],
          ink,
          0,
          a
        )
        path(
          [
            [x1 - 3, -84 - v * 0.57],
            [x1 + 4, -84 - v * 0.52],
            [x1 - 1, -82 - v * 0.51]
          ],
          ink,
          1.9,
          a
        )
        path(
          [
            [x1 - 2, -78],
            [x1 + 3, -78]
          ],
          ink,
          1.3,
          a
        )
      }
      for (let j = 0; j < 9; j++) {
        const angle = -1.87 + j * 0.073
        ray(cos(angle) * 140, sin(angle) * 140, angle, 8 + noise(j + i * 13) * 14, 1.6, ink, a)
      }
      c.rotate(-pi / 8)
    }
    rune('通', 0, 0, 69, ink, a)
    arc(0, 0, 151, pale, 1.4, a)
    c.restore()
  }
  function summon(x: number, y: number, t: number, spin = 1) {
    const a = envelope(t, 0, 0.93, 0.17)
    const b = ease(t / 0.36),
      R = 163 * b
    glow(x, y, R * 1.76, '#ff5577', 0.63 * a, 0.72)
    if (R > 0) formula(x, y, R, t, a, spin)
    for (let i = 0; i < 3; i++)
      arc(
        x,
        y,
        (0.72 + i * 0.16) * R,
        '#ffdbb7',
        2 * (1 - b) + 1.5,
        a,
        0.73,
        -0.11,
        i + spin * t * 6,
        i + spin * t * 6 + b * tau
      )
    const q = ramp(t, 0.29, 1)
    if (!q) return
    for (let i = 0; i < 20; i++) {
      const ang = i * 2.4
      const d = (0.55 + noise(i + 821) * 0.49) * 260 * ease(q)
      const yy = y + sin(ang) * d * 0.6 - 75 * q
      fog(
        x + cos(ang) * d,
        yy,
        (31 + 41 * noise(i + 93)) * ease(q * 2),
        q,
        i,
        envelope(q, 0, 0.97, 0.28) * 0.89
      )
    }
    const slam = ramp(q, 0.16, 0.52)
    const alpha = envelope(q, 0.14, 0.98, 0.15)
    const size = 1.72 - 0.85 * ease(slam)
    c.save()
    c.translate(x, y - 83 * (1 - ease(slam)))
    c.rotate(-0.17)
    c.scale(size, size * 0.94)
    const print = [
      [-52, 37],
      [-47, 18],
      [-27, 6],
      [-17, -14],
      [6, -23],
      [24, -16],
      [36, 4],
      [59, 20],
      [67, 43],
      [50, 49],
      [24, 40],
      [6, 36],
      [-38, 53],
      [-54, 49]
    ]
    path(print, '#1a091d', 0, alpha)
    path(print, '#ffb3a4', 1.3, alpha, true)
    for (let i = 0; i < 4; i++) {
      const xx = (i - 1.5) * 44,
        yy = -76 + abs(i - 1.5) * 31
      const toe = [
        [xx - 18, yy - 15],
        [xx - 5, yy - 26],
        [xx + 14, yy - 17],
        [xx + 16, yy + 5],
        [xx + 7, yy + 25],
        [xx - 13, yy + 17]
      ]
      path(toe, '#150818', 0, alpha)
      path(toe, '#ffb2a9', 1.6, alpha, true)
      const p = [
        [xx - 9, yy - 24],
        [xx - 18, yy - 94],
        [xx + 6, yy - 39],
        [xx + 9, yy - 21]
      ]
      path(p, '#150818', 0, alpha)
      path(p.slice(0, 3), '#ffe7be', 1.7, alpha)
      const cut = ramp(q, 0.38, 0.62),
        o = alpha * envelope(q, 0.38, 0.9, 0.15)
      const end = yy - 52 + cut * 228
      const tear = [
        [xx - 16, yy - 96],
        [xx + 10, end - 31],
        [xx + 21, end + 22],
        [xx - 12, end - 17]
      ]
      path(tear, '#1b0c22', 0, o)
      path(tear.slice(0, 3), '#ff6d76', 5, o)
      path(tear.slice(0, 3), pale, 1.5, o)
      glow(xx + 11, end, 61, '#ff675b', o, 0.14, 1.45)
    }
    c.restore()
    if (q > 0.34) {
      const k = (q - 0.34) / 0.66
      arc(x, y, 75 + ease(k) * 244, pale, 5, 1 - k, 0.55)
      sparks(x, y, k, 100, 317, '#ff85ab', 40, 0.8)
    }
    flash(x, y, 1.34, '#ffc4df', envelope(q, 0, 0.42, 0.15))
  }
  function shield(x: number, y: number, t: number) {
    const a = envelope(t, 0, 1, 0.17)
    const s = 119 * ease(t / 0.26) * (1 - smooth(ramp(t, 0.69, 0.93)))
    if (!s) return
    const hue = '#52daff'
    glow(x, y, s * 1.75, hue, 0.45 * a)
    ball(x, y, s, '#112535', a * 0.76)
    const g = c.createRadialGradient(x, y, 0, x, y, s)
    g.addColorStop(0, '#101023e8')
    g.addColorStop(0.68, '#5da7ce33')
    g.addColorStop(0.88, '#4be4ff5a')
    g.addColorStop(1, '#e4fdffcb')
    ball(x, y, s, g, a)
    arc(x, y, s, pale, 2, a)
    for (let j = -3; j <= 3; j++) {
      arc(x, y, s, blue, 1, a * 0.61, 0.04 + abs(sin(j * 0.46 + 3 * t)) * 0.9, -0.77)
    }
    for (let j = 0; j < 12; j++) {
      const u = sat((t - 0.034 * j) * 1.99)
      const alpha = envelope(u, 0, 1, 0.19)
      if (alpha === 0) continue
      const p: number[][] = []
      for (let i = 0; i < 65; i++) {
        const v = i / 64
        const ang = j * 2.4 - v * 3.8 - u
        const d = s * 0.92 + (1 - v) ** 3 * (245 - 184 * u)
        p.push([x + cos(ang) * d, y + sin(ang) * d])
      }
      path(p, j % 2 ? violet : hue, 10 * alpha, alpha * 0.45)
      path(p, pale, 2, alpha)
      const [xx, yy] = p[Math.floor(u * 64)]
      glow(xx, yy, 35, blue, alpha)
      ball(xx, yy, 4, pale, alpha)
    }
    for (let i = 0; i < 65; i++) {
      const u = (noise(i + 200) + t * 2) % 1
      const ang = i * 2.4 + u * 0.8,
        d = s * (1.03 - u * u)
      const xx = x + d * cos(ang),
        yy = y + d * sin(ang)
      ray(xx, yy, ang - 0.41, 24, 1.7, i % 3 ? blue : pale, a * sin(u * pi))
    }
    ripple(x, y, s * 0.26, a, blue)
    flash(x, y, 1, blue, envelope(t, 0.72, 0.98, 0.12))
  }

  return { launch, summon, shield }
}
