import type { Pen } from '../arcs/ink'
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
  ellipse,
  halo,
  path,
  polyline,
  stroke,
  light,
  spark,
  bolt,
  silk,
  drift,
  fissure,
  fog
} from './brush'
import { formation, skull, bone, hand, chain, clutch, banner, mound, wisps } from './crowd'

const { sin, cos, PI, abs, min, max, floor, hypot, atan2 } = Math

interface TrailPoint {
  x: number
  y: number
  t: number
}
export function wheel(
  c: Pen,
  viewport: Viewport,
  x: number,
  y: number,
  k: number,
  time: number,
  up: boolean,
  boost: number,
  cycle = 0
) {
  const u = clamp(time / (up ? 1.52 : 1.54)),
    t = time + cycle
  const vis = envelope(u, 0, 0.105, 0.81, 1)
  if (!vis) return
  const raise = up
    ? ease(phase(u, 0.04, 0.44)) -
      0.105 * envelope(u, 0.37, 0.45, 0.47, 0.59) -
      ramp(u, 0.675, 0.975) * 0.83
    : 1
  const stop = up ? 0 : ramp(u, 0.14, 0.86)
  const floorY = up ? 168 : 106
  const rift = envelope(u, 0, 0.16, 0.8, 1)
  const power = clamp(boost, 1, 1.15)
  const cx = clamp(x, 205 * k, viewport.width - 205 * k),
    cy = clamp(y, 200 * k, viewport.height - 200 * k)
  transform(c, cx, cy, k * 0.94, up ? -0.047 : 0.07, () => {
    alpha(c, vis, () => {
      const peak = up ? (1 - raise) * 216 : -37 + stop * 210
      halo(c, 0, 37, 230, 226, '#100911ed')
      halo(c, 0, floorY - 31, 246, 117, '#f01c0e86')
      c.save()
      c.beginPath()
      c.rect(-284, -288, 568, floorY + 290)
      c.clip()
      halo(c, -24, peak - 72, 166, 137, '#ef321b69')
      if (up) {
        banner(c, -109, peak + 51, 0.69, -0.29, t, -1)
        banner(c, 93, peak + 46, 0.86, 0.32, t + 0.8, 1)
      }
      wisps(c, 0, peak + 18, 0.96, t, -1)
      mound(c, 0, peak, 1, 0.94)
      const marks = formation.map(([xx, yy, h, a, seed], i) => {
        const z = random(i + 37),
          phase0 = 6 * z,
          baseY = yy + 9 * (random(i + 97) - 0.5)
        const depth = clamp((yy + 121) / 261)
        const shiver = sin(t * (11 + z * 4) + phase0)
        const join = ease(phase(u, 0.014 + depth * 0.052 + z * 0.045, 0.34 + z * 0.12))
        const left = up
          ? ramp(u, 0.63 + 0.08 * z, 0.84 + 0.14 * z)
          : ramp(u, 0.095 + 0.32 * (1 - depth) + z * 0.135, 0.57 + 0.28 * (1 - depth) + 0.12 * z)
        const strain = sin(left * PI)
        const huddle = up ? 1 - 0.29 * (1 - join) - 0.47 * left : 1 - 0.83 * left
        const X = xx * huddle + shiver * 5 * power + strain * ((i % 2 ? 1 : -1) * 10) - 4 * depth
        const above = up
          ? baseY +
            (1 - join) * (191 - baseY) +
            left * (241 - baseY) +
            23 * envelope(u, 0.35, 0.45, 0.48, 0.58)
          : baseY * 0.92 - 34 + left * (207 - baseY * 0.92) - sin(PI * clamp(left * 3)) * 21
        const Y = above + 7 * shiver + 3 * sin(t * 21 + i) + (power - 1) * (yy - 42)
        const spread = up ? 0.86 + 0.14 * join : 1 - 0.24 * left
        return {
          x: X,
          y: Y,
          h: h * spread,
          a: a + shiver * 0.093 + (up ? 0.29 : 1.04) * (i % 2 ? 1 : -1) * left,
          seed,
          limb: 0.46 + 0.44 * cos(t * 14 + i * 0.8),
          fire: clamp(0.35 + 0.66 * cos(t * 6 + phase0) + 0.4 * strain),
          depth
        }
      })
      function draw(i: number) {
        const p = marks[i]
        if (p.y > floorY + 68) return
        const z = clamp(0.82 + 0.14 * sin(t * 8 + i * 0.41) - 0.16 * p.depth)
        halo(c, p.x - 3, p.y + 12, 107 * p.h, 148 * p.h, '#0e090fe8')
        skull(c, p.x, p.y, p.h, p.a, p.seed, p.limb, p.fire, z)
      }
      for (const i of [17, 18, 11, 16, 4, 5, 6, 7, 0, 1, 2]) draw(i)
      const offset = up ? peak : -90 + stop * 191
      if (up) {
        const a = marks[2],
          b = marks[1]
        const l = sin(t * 11 + 2),
          r = cos(13 * t)
        hand(c, a.x - 49, a.y - 12 + 12 * l, 0.72, 1, -0.31 + 0.11 * r, 0.42 + 0.36 * r, 1.32)
        hand(c, b.x + 48, b.y - 8 + 14 * r, 0.67, -1, 0.41 + 0.19 * l, 0.31 + 0.29 * l, 1.45)
        hand(c, -158 + 9 * l, offset + 64 + 11 * r, 0.53, 1, -0.43 + 0.25 * r, 0.48 + 0.4 * l, 1.19)
        hand(c, 143 - 9 * r, offset + 59 + 28 * l, 0.53, -1, 0.34 + 0.19 * l, 0.47 + 0.37 * r, 1.18)
        clutch(c, a.x + 24, a.y + 46, 0.57, -1, 0.26, 0.6 + 0.37 * r, 1.2)
        clutch(c, b.x - 7, b.y + 40, 0.57, 1, -0.4, 0.57 + 0.41 * l, 1.2)
      } else {
        for (const m of [-1, 1]) {
          const n = marks[m < 0 ? 2 : 1]
          hand(
            c,
            n.x + 53 * m,
            n.y - 15 + 14 * sin(14 * t + m),
            0.66,
            -m,
            m * 0.44 + 0.18 * cos(9 * t + m),
            0.56 + 0.33 * sin(t * 18),
            1.22
          )
        }
      }
      for (const i of [8, 9, 13, 14, 3, 10, 12, 15]) draw(i)
      const focus = marks[3]
      if (focus.y < floorY + 12) {
        clutch(c, focus.x - 38, focus.y + 27, 0.52, 1, 0.46 + 0.19 * sin(t * 13), 0.67)
        clutch(c, focus.x + 32, focus.y + 32, 0.5, -1, -0.33, 0.55)
      }
      for (const m of [-1, 1]) {
        const a = marks[m < 0 ? 6 : 7]
        const b = marks[m < 0 ? 2 : 1]
        chain(c, m * 193, floorY, m * 109, a.y + 6, 8, 0.84, 0.26)
        chain(c, m * 109, a.y + 6, b.x + 18 * m, b.y + 32, 17 + 8 * cos(t * 12 + m), 0.84, 0.17)
        if (!up)
          bolt(
            c,
            focus.x + 32 * m,
            focus.y + 22,
            m * 89,
            floorY + 9,
            m * 44 + floor(t * 7),
            0.095,
            17,
            0,
            0.88
          )
      }
      chain(
        c,
        -156,
        offset + 95,
        152,
        offset + 81,
        36 + 14 * sin(9 * t),
        1.04,
        0.22 + 0.17 * cos(14 * t)
      )
      fog(c, 0, floorY + 56, 372, t, 13)
      c.restore()
      fissure(c, 0, floorY, 211 * rift, 0, t)
      if (!up) {
        for (let i = 0; i < 4; i++) {
          const m = i % 2 ? 1 : -1
          const g = 1 - ramp(u, 0.54 + 0.093 * i, 0.67 + 0.086 * i)
          const X = [-128, 115, 39, -57][i] + cos(i + 15 * t) * 5
          alpha(c, g, () => {
            const q = sin(13 * t + i)
            transform(
              c,
              X,
              floorY + 11 + 40 * (1 - g) + 5 * q,
              [0.79, 0.66, 0.48, 0.89][i] + 0.07 * q,
              m * 0.19 + 0.08 * q,
              () => {
                for (let j = 0; j < 4; j++) {
                  const a = (j - 1.5) * 14,
                    b = -27 + 4 * abs(j - 1) + 3 * sin(i + j + t * 14)
                  bone(c, a * 0.55, -49, a, b, 5.4)
                  bone(c, a, b, a + 2, -6, 5)
                  bone(c, a + 2, -6, a - 3, 8 + q * 2, 4.4)
                  bone(c, a - 3, 8 + q * 2, a - 7, 14 + 4 * g, 3.6)
                }
                bone(c, m * 12, -38, m * 34, -24, 5.7)
                bone(c, m * 34, -24, m * 42, -9, 4.8)
              }
            )
          })
        }
      }
      drift(c, 0, up ? 125 : -64, t * 0.91, 162, 71, up ? -1 : 1)
    })
  })
}
export function crossing(
  c: Pen,
  viewport: Viewport,
  x: number,
  y: number,
  k: number,
  t: number,
  a: number,
  arrive: boolean
) {
  const u = t / (arrive ? 1.15 : 1.19)
  const fade = envelope(u, 0, 0.09, 0.76, 1)
  const nx = cos(a),
    ny = sin(a),
    sgn = nx < -0.1 || ny > 0.1 ? -1 : 1
  const smooth = arrive
    ? ease(phase(u, 0, 0.41)) * (1 - ramp(u, 0.63, 0.98))
    : ease(phase(u, 0, 0.19)) * (1 - ramp(u, 0.23, 0.91))
  const span = abs(ny) > 0.5 ? viewport.width : viewport.height
  const half = min(span * 0.41, k * 186)
  const cx = abs(ny) > 0.5 ? clamp(x, half, viewport.width - half) : x,
    cy = abs(nx) > 0.5 ? clamp(y, half, viewport.height - half) : y
  const point = (d: number, v: number) => [d * nx - v * ny, d * ny + v * nx]
  alpha(c, fade, () =>
    transform(c, cx, cy, half / 186, 0, () => {
      const height = 186 * envelope(u, 0, 0.23, 0.73, 1)
      halo(c, 0, 0, height + 43, 107, '#fb251287', a + PI / 2)
      transform(c, 0, 0, 1, a, () => {
        halo(c, 25, 0, 96, 185, '#140811f5')
        for (let i = 0; i < 14; i++) {
          const h = 320 * random(i + 70) - 160
          silk(c, -13, h, 112 * smooth + 34 * sin(i), h * 0.93, 15, t, i, 21, i % 3 > 0)
        }
      })
      for (let row = 0; row < 3; row++) {
        const count = [12, 8, 5][row]
        for (let j = 0; j < count; j++) {
          const id = row * 12 + j,
            phase0 = j / (count - 1),
            p = phase0 * 2 - 1
          const v =
            p * (163 - 16 * row) +
            6 * sin(t * 10 + j * 19) +
            (arrive ? 0 : 24 * sin(u * 10 + id * 21))
          const order = arrive ? abs(p) : 0.5 + 0.5 * p
          const lag = 0.115 * order + 0.032 * row
          const open =
            ease(phase(u, lag, lag + (arrive ? 0.35 : 0.21))) *
            (1 - ramp(u, (arrive ? 0.57 : 0.24) + lag, 0.82 + lag * 0.88))
          const r =
            (row === 2 ? 153 - 60 * abs(p) : row === 1 ? 80 - 21 * abs(p) : 41) +
            (arrive ? 0 : 33 + 18 * sin(id * 11))
          const d = -48 + (r + 46) * open + 7 * cos(t * 10 + id * 3.7)
          const [X, Y] = point(d, v),
            z = [0.164, 0.24, 0.315][row] + random(id * 51 + 22) * 0.058
          if (d < -39) continue
          if (!arrive) {
            const [x1, y1] = point(d + 94 + 14 * sin(id), v * 0.8)
            silk(c, X, Y, x1, y1, 10, t, id + 17, 18, id % 2 === 0)
          }
          halo(c, X + 5, Y + 5, z * 117, z * 143, '#100b10de')
          skull(
            c,
            X,
            Y,
            z,
            0.48 * p * sgn +
              0.18 * sin(id + t * 11) +
              0.2 * nx +
              (arrive ? 0 : 0.7 * cos(id + u * 6)),
            id + 1,
            0.56 + 0.43 * sin(t * 14 + j),
            envelope(u, lag, lag + 0.21, 0.47 + lag, 0.78 + lag) * (0.59 + 0.4 * cos(t * 9 + id)),
            0.37 + 0.28 * row
          )
        }
      }
      for (let i = 0; i < 2; i++) {
        const m = i % 2 ? 1 : -1,
          h = m * (arrive ? 103 : 90)
        const raised =
          ease(phase(u, 0.06 * i, 0.28 + 0.05 * i)) *
          (1 - ramp(u, (arrive ? 0.57 : 0.47) + 0.12 * i, 0.83 + 0.15 * i))
        const [xx, yy] = point((arrive ? 153 : 184) * raised - 36, h + 6 * sin(14 * t + i))
        const [x0, y0] = point(-4, h * 1.31)
        const s = 0.53 + 0.13 * random(i + 82)
        hand(
          c,
          xx,
          yy,
          s,
          m,
          a + PI * 0.5 + 0.48 * m + 0.15 * sin(8 * t + i),
          0.44 + 0.38 * cos(t * 13 + i),
          1.58
        )
        chain(c, x0, y0, xx, yy, 12 * sin(9 * t + i), 0.66, 0.35)
      }
      fissure(c, 1, 1, height, a + PI * 0.5, t)
      for (let j = 0; j < 17; j++) {
        const u1 = (t * 1.38 + random(j + 54)) % 1
        const [X, Y] = point(190 * (arrive ? u1 : 1 - u1), (random(j + 32) - 0.5) * 350)
        alpha(c, sin(u1 * PI), () => spark(c, X, Y, 1.42 + random(j + 75) * 2.62))
      }
    })
  )
}
function soulTrail(c: Pen, pts: TrailPoint[], time: number) {
  if (pts.length < 2) return
  let length = 0
  const stream = []
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i],
      b = pts[i - 1],
      dist = hypot(a.x - b.x, a.y - b.y)
    if (!dist) continue
    while (length + dist >= 20 + stream.length * 33 && stream.length < 6) {
      const u = clamp((20 + stream.length * 33 - length) / dist)
      stream.push({
        x: mix(a.x, b.x, u),
        y: mix(a.y, b.y, u),
        t: mix(a.t, b.t, u),
        a: atan2(a.y - b.y, a.x - b.x)
      })
    }
    length += dist
  }
  for (let i = stream.length - 1; i >= 0; i--) {
    const q = stream[i],
      age = clamp((time - q.t) / 0.38)
    const k = (0.146 - 0.009 * i) * min(1, length / 97)
    const r = q.a - PI * 0.5,
      off = sin(i * 4 + time * 11) * (6 + i)
    const x = q.x + cos(r) * off,
      y = q.y + sin(r) * off - 22 * age
    alpha(c, (1 - age) ** 0.69 * 0.92, () => {
      const X = x - cos(q.a) * 64,
        Y = y - sin(q.a) * 64
      halo(c, x, y, 23, 20, '#0f0912c9')
      silk(c, x, y, X, Y - 12, 8, time, i, 17, true)
      silk(c, x, y, X, Y, 9, time, i + 23, 5, false)
      skull(c, x, y, k, 0.46 * cos(q.a) + 0.27 * sin(i * 4 + time * 9), i * 7 + 1, 0.5, 1, 0.98)
    })
  }
}
export function dwell(
  c: Pen,
  viewport: Viewport,
  x: number,
  y: number,
  k: number,
  t: number
) {
  const power = ramp(t, 0.43, 0.75)
  const scale = clamp(k * 0.96, 0.82, 1.18)
  const focusX = clamp(x, 70 * scale, viewport.width - 70 * scale),
    focusY = clamp(y, 64 * scale, viewport.height - 64 * scale)
  const offsetX = (focusX - x) / scale,
    offsetY = (focusY - y) / scale
  const count = 15
  if (power > 0)
    transform(c, x, y, scale, 0, () => {
      c.save()
      // Leave the insertion point legible even when the claws reach inward.
      const hole = new Path2D()
      hole.rect(-194, -190, 388, 380)
      hole.moveTo(21, 0)
      hole.arc(0, 0, 21, 0, tau)
      c.clip(hole, 'evenodd')
      const heads = []
      const atLeft = x < 98 * scale,
        atRight = viewport.width - x < 98 * scale,
        atTop = y < 89 * scale,
        atBottom = viewport.height - y < 89 * scale
      const axisX = atLeft ? 1 : atRight ? -1 : 0,
        axisY = atTop ? 1 : atBottom ? -1 : 0
      const clipped = axisX !== 0 || axisY !== 0
      const axis = atan2(axisY, axisX)
      const corner = axisX !== 0 && axisY !== 0
      const spread = corner ? 1.27 : 2.7
      for (let i = 0; i < count; i++) {
        const seed = i * 43 + 9
        const u = phase(t, 0.43 + 0.28 * random(seed), 0.72 + 0.51 * random(seed))
        const beat = ((t - 0.43) * (0.63 + 0.33 * random(seed + 2)) + random(seed + 30)) % 1
        const pull = sin(PI * beat) ** 2
        const tug = envelope(beat, 0.1, 0.34, 0.53, 0.72)
        const s = (0.115 + 0.051 * random(seed + 1)) * (0.88 + 0.22 * pull)
        const index = i % 2 === 0 ? i / 2 : count - 1 - floor(i / 2)
        const a =
          (clipped ? axis + (index / (count - 1) - 0.5) * spread : (tau * i) / count) +
          0.065 * sin(t * 3 + i) +
          0.036 * cos(t * 7 + i * 2)
        const px = cos(a),
          py = sin(a)
        const horizontal = 69 + 22 * random(i + 35) + 6 * cos(11 * t + i)
        const vertical = 53 + 13 * random(i + 24)
        const r = 1 - 0.26 * pull
        const arm = clipped
          ? 46 + (corner ? 34 * (index % 3) : 47 * (index % 2)) + 11 * random(seed + 72) - 11 * pull
          : 0
        const X = clipped ? px * arm : px * horizontal * r
        const Y = clipped ? py * arm : py * vertical * r
        const l = hypot(X, Y)
        const nearness = max(1, 36 / max(1, l))
        const bx = X * nearness,
          by = Y * nearness + 8
        const xx = clamp(
            bx + sin(t * 12 + i) * 3.2,
            22 - x / scale,
            (viewport.width - x) / scale - 22
          ),
          yy = clamp(
            by - 13 * tug + 8 * (1 - u),
            24 - y / scale,
            (viewport.height - y) / scale - 26
          )
        heads.push({ i, x: xx, y: yy, scale: s, theta: a, u, pull, tug })
      }
      heads.sort((a, b) => a.y - b.y)
      for (const h of heads) {
        const { i, x: X, y: Y, theta: a, scale: s, u, pull, tug } = h
        const q = u
        if (q <= 0.01) continue
        const xx = X + cos(a) * (14 + 15 * pull),
          yy = Y + sin(a) * 13 + 12
        alpha(c, q, () => {
          halo(c, X, Y, 29, 29, '#130b11f5')
          silk(c, X, Y, xx, yy + 9, 5, t * 0.52, i, 14, true)
          silk(c, X, Y, xx + 11 * cos(a), yy + 21, 8, t, i + 4, 3.2, false)
          if (i % 2 === 0 && tug > 0.12)
            alpha(c, tug * 0.7, () =>
              light(
                c,
                polyline([
                  [X, Y + 7],
                  [xx, yy],
                  [xx + 3, yy + 6]
                ]),
                0.56,
                0.77
              )
            )
          if (i % 3 !== 1) {
            const m = i % 2 ? 1 : -1
            hand(
              c,
              X + m * 13,
              Y + 4 - tug * 9,
              0.18,
              -m,
              m * (0.46 + 0.24 * pull),
              0.92 - 0.89 * tug,
              0.92
            )
          }
          skull(
            c,
            X,
            Y,
            s * (0.41 + 0.59 * ease(q)),
            0.37 * sin(6 * t + i * 4) - cos(a) * 0.27,
            3 + i * 5,
            0.21 + 0.75 * tug,
            0.42 + 0.56 * pull,
            0.79
          )
          if (i % 3 === 0) clutch(c, X - 7, Y + 12, 0.16, 1, 0.4, 0.58)
        })
      }
      c.restore()
      alpha(c, power * 0.79, () => {
        for (let i = 0; i < 25; i++) {
          const a = i * 2.39 + t * 0.31,
            r = 58 + random(i + 3) * 42
          const u = (t * 0.71 + random(i * 28 + 7)) % 1
          const xx = cos(a) * r + offsetX,
            yy = sin(a) * r * 0.83 - u * 17 + offsetY
          if (hypot(xx, yy) > 26)
            alpha(c, sin(PI * u), () => spark(c, xx, yy, 0.61 + 1.06 * random(i + 1)))
        }
      })
    })
}
export function trail(c: Pen, points: TrailPoint[], now: number) {
  if (points.length < 2) return
  const head = points[points.length - 1],
    last = points[0]
  const strength = clamp(hypot(head.x - last.x, head.y - last.y) / 130, 0.25, 1)
  const f = clamp(1 - (now - head.t) / 0.35)
  if (!f) return
  for (let i = 0; i < 3; i++) {
    const p: number[][] = [],
      q: number[][] = []
    for (let j = 0; j < points.length; j++) {
      const pt = points[j],
        frac = clamp(1 - (now - pt.t) / 0.37)
      const off = (1 - frac) * strength
      const w = sin(frac * 9 + now * 4 + i) * off * 12
      const x = pt.x + (i - 1) * off * 6,
        y = pt.y + w + (i - 1) * off * 9
      p.push([x, y])
      q.push([x + 1, y + frac * (1.85 + 1.3 * i)])
      if (!i && j % 3 === 1) {
        const z = pt.x + 15 * off * (random(j) - 0.6),
          u = pt.y - 28 * off * random(j + 3)
        alpha(c, frac, () => {
          ellipse(c, z, u, 1.9, 0.7, '#ff885d', -0.7)
          halo(c, z, u, 6, 5, '#ff271690')
        })
      }
    }
    const g = linear(c, last.x, last.y, head.x, head.y, '#9d040400', '#f32116ad', '#ffb48e')
    alpha(c, f * (i ? 0.32 : 0.7), () => path(c, polyline(p.concat(q.reverse()), true), g))
    if (i === 0)
      alpha(c, f, () => {
        stroke(c, polyline(p), g, 1.25)
        light(c, polyline(p.slice(-5)), 0.76, 0.87)
      })
  }
  alpha(c, f, () => {
    halo(c, head.x, head.y, 20, 18, '#fb170d66')
    spark(c, head.x, head.y, 3.3)
    if (strength > 0.84 && points.length > 6) {
      const p = points[floor(points.length * 0.53)]
      bolt(c, p.x, p.y, head.x, head.y, floor(now * 18), 0.055, 11, 0, 0.56)
    }
  })
  soulTrail(c, points, now)
}
