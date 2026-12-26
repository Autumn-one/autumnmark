import type { Pen } from '../arcs/ink'
import { place } from './textures'
import {
  lerp,
  norm,
  rise,
  out,
  env,
  fract,
  r,
  alpha,
  glow,
  spark,
  line,
  spot,
  ellipse,
  flash,
  bolt,
  comet,
  ring,
  reflect,
  rock,
  debris,
  threads,
  warm,
  crimson,
  ice,
  ivory,
  cyan,
  lilac
} from './brush'

const { PI, sin, cos, max, floor } = Math
const tau = 2 * PI

export function sceneEye(c: Pen, t: number) {
  const intro = out(t, 0, 0.43),
    light = env(t, 0.15, 0.9, 2.09, 2.73),
    jerk = rise(t, 1.62, 1.84)
  const x = 745,
    y = 248 + 58 * jerk - 20 * rise(t, 1.85, 2.26)
  const open = env(t, 0.28, 0.93, 2.04, 2.46)
  const w = (590 + 90 * rise(t, 0.49, 1.6) + 131 * jerk) * intro
  glow(c, x, y, 710, 350, '#7027ec', 0.57 * light)
  for (let j = 0; j < 32; j++) {
    const a = (j * tau) / 32,
      d = 150 + r(23 + j) * 500 - 119 * jerk
    rock(
      c,
      x + d * cos(a),
      y + d * 0.5 * sin(a) - 46 * t,
      3 + 21 * r(78 + j) ** 3,
      t + j,
      light,
      j + 43,
      lilac
    )
  }
  for (const s of [-1, 1]) {
    const x2 = x + s * 650 * intro
    bolt(
      c,
      x + s * 75 * open,
      y - 8,
      x2,
      y + s * 38,
      91 + s + floor(t * 3),
      lilac,
      env(t, 0, 0.22, 1.98, 2.59) * 0.8,
      1.1,
      1.6
    )
    for (let j = 0; j < 5; j++) {
      const a = t * 4 + j * 31,
        yy = y + 119 * (j - 2) + 40 * sin(a * 0.64)
      bolt(
        c,
        x + s * w * 0.13,
        y + (j - 2) * 26,
        x + s * (316 + 220 * r(149 + j)),
        yy,
        j * 16 + 13 * floor(t * 7) + s,
        j === 1 ? ivory : lilac,
        light * (0.37 + 0.3 * sin(a * 2)),
        1.5,
        0.85
      )
    }
  }
  glow(c, x, y, 490, 12, '#bd83ff', 1 - open)
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.moveTo(-540, 0)
  c.bezierCurveTo(-182, -460 * open, 182, -460 * open, 540, 0)
  c.bezierCurveTo(182, 460 * open, -182, 460 * open, -540, 0)
  c.clip()
  place(c, 'eye', 0, 0, w, w * 0.82, 1, 0, 0.5, 0.49)
  c.restore()
  const stars = env(t, 0.56, 0.99, 1.96, 2.33)
  for (let j = 0; j < 4; j++) {
    const a = t * 0.74 + j * PI * 0.5 - 0.35
    const xx = x + cos(a) * 77,
      yy = y - 151 + sin(a) * 32
    const p = stars * rise(t, 0.6 + 0.11 * j, 0.78 + 0.11 * j)
    starSeal(c, xx, yy, 15 + 3 * cos(t * 6 + j), p)
  }
  for (const s of [-1, 1]) {
    const pull = out(t, 1.03, 1.5),
      grab = env(t, 1.03, 1.28, 1.99, 2.5)
    const sx = x + s * 550,
      sy = 548,
      ex = x - s * 102,
      ey = y - 11
    const dx = ex - sx,
      dy = ey - sy
    for (let j = 0; j < 3; j++) {
      const path = new Path2D()
      for (let i = 0; i <= 60; i++) {
        const u = (i / 60) * pull
        const xx = sx + dx * u,
          yy = sy + dy * u + sin(PI * u) * ((j - 1) * 29 + (1 - jerk) * 71 * sin(5 * u + t * 6 + j))
        path.lineTo(xx, yy)
        if (i % 3 === 0) spark(c, xx, yy, 4 + r(i * 43) * 6, warm, grab)
      }
      for (const [col, l, o] of [
        [warm, 9, 0.1],
        [warm, 2.2, 0.67],
        [ivory, 0.83, 0.83]
      ] as const) {
        alpha(c, grab * o)
        c.strokeStyle = col
        c.lineWidth = l
        c.stroke(path)
      }
    }
  }
  flash(c, x, y, lilac, env(t, 1.76, 1.83, 1.87, 2.16), 1.22)
  debris(c, x, y + 42, t - 1.81, 131, '#bf84ff', env(t, 1.8, 1.92, 2.12, 2.61), 880)
  flash(c, x, y, ivory, env(t, 2.25, 2.4, 2.41, 2.74), 0.63)
  reflect(c, x, 512, lilac, light, t)
}
function starSeal(c: Pen, x: number, y: number, s: number, p: number) {
  if (p < 0.01) return
  glow(c, x, y, s * 2.6, s * 2.6, '#ff8638', p * 0.86)
  c.save()
  c.translate(x, y)
  c.rotate(0.2)
  for (let i = 0; i < 5; i++) {
    c.rotate(tau / 5)
    c.beginPath()
    c.moveTo(0, -s * 1.25)
    c.quadraticCurveTo(s * 0.035, -s * 0.22, s * 0.37, -s * 0.15)
    c.lineTo(0, 0)
    c.lineTo(-s * 0.155, -s * 0.25)
    c.closePath()
    alpha(c, p)
    c.fillStyle = i % 2 ? '#ffcf78' : '#ffedb1'
    c.fill()
    ellipse(c, 0, 0, s * 0.81, s * 0.81, '#ffc479', 0.65, p * 0.92, 0, -1.42, 0.72)
  }
  c.restore()
  spark(c, x, y, s * 0.77, ivory, p)
}

export function sceneFist(c: Pen, t: number) {
  // Hold the impact for 80 ms, then catch up before the last embers fade.
  t = t < 1.384 ? t : t < 1.464 ? 1.384 : t - 0.08 * (1 - rise(t, 1.6, 2.66))
  const wind = rise(t, 0, 1.06),
    strike = norm(t, 1.1, 1.34) ** 2.65
  const after = t - 1.34,
    hit = out(after, 0, 0.24),
    fade = env(t, 1.33, 1.37, 1.69, 2.52)
  const x = 671,
    y = 464,
    b = rise(t, 1.52, 2.1)
  const xx = x + (1 - strike) * (170 + 66 * wind) - b * 19,
    yy = y - (1 - strike) * (167 + 84 * wind) + b * 14
  const q = env(t, 0, 0.19, 1.1, 1.41),
    fist = env(t, 0.46, 1.05, 1.64, 2.09)
  const size = 226 + 144 * wind + 137 * strike + 46 * b
  for (let i = 0; i < 2; i++) {
    const col = i ? crimson : '#bdebff',
      angle = PI * i + 0.94 - 5.1 * wind
    const rad = 500 - 332 * wind
    const sx = xx + rad * cos(angle),
      sy = yy + rad * 0.48 * sin(angle)
    threads(c, xx, yy, t, angle + 2.3, rad, 0.58, 22, col, q, -1, 0.73)
    glow(c, sx, sy, 146, 118, col, 0.8 * q)
    spark(c, sx, sy, 29, col, q)
    for (let j = 0; j < 78; j++) {
      const v = fract(r(j + 284) + 0.81 * t),
        a = angle + v * 3.77,
        d = rad * (1 - v * 0.81) + 38 * r(j)
      const px = xx + d * cos(a),
        py = yy + d * 0.48 * sin(a)
      comet(c, px, py, 22 * sin(a), -10 * cos(a), 2 * r(78 + j) + 0.5, col, q * (1 - v))
    }
  }
  for (let j = 0; j < 11; j++) {
    const k = j * 184,
      from = xx + 333 + r(k) * 292,
      yp = yy - 252 + (r(k + 17) - 0.5) * 434
    const a = env(t, 0.67, 1.08, 1.34, 1.89)
    bolt(
      c,
      xx + 12,
      yy - 34,
      from,
      yp,
      k + floor(t * 12),
      j % 2 ? warm : crimson,
      a * (0.36 + 0.3 * cos(t * 10 + j)),
      1.3,
      0.9
    )
  }
  glow(c, xx + 116, yy - 135, 430, 208, '#ee2a09', 0.84 * fist, -0.71)
  if (after > 0) {
    for (let j = 0; j < 3; j++) {
      const d = norm(after - 0.094 * j, 0, 0.73),
        a = (1 - d) * fade
      ring(c, x, y, 80 + 782 * (1 - (1 - d) ** 2), 0.119, j === 0 ? ivory : crimson, a, 90 + j, t)
    }
    for (let j = 0; j < 15; j++) {
      const a = PI * 2 * r(j + 771),
        rad = (254 + 410 * r(j + 723)) * hit
      bolt(
        c,
        x,
        y,
        x + cos(a) * rad,
        y + sin(a) * rad * 0.25,
        j * 3,
        crimson,
        fade * (0.58 + r(j) * 0.45),
        0.55,
        1.62
      )
    }
    place(c, 'impact', x, y, 1330 * hit, 594 * hit, fade * 0.57, 0, 0.5, 0.626)
    reflect(c, x, y + 43, crimson, fade, t, 1.7)
  }
  c.save()
  c.globalCompositeOperation = 'source-over'
  glow(c, xx + size * 0.23, yy - size * 0.27, size * 0.56, size * 0.42, '#060309', fist, 0.05)
  c.restore()
  place(c, 'fist', xx, yy, size, size, fist, 0.01, 0.176, 0.874)
  flash(c, xx + 57, yy - 57, warm, env(t, 0.86, 1.02, 1.06, 1.32), 0.63)
  if (after > 0) {
    glow(c, x, y, 614, 141, crimson, fade * 0.67)
    place(c, 'impact', x, y, 725 * hit, 329 * hit, fade * 0.72, 0.015, 0.5, 0.626)
    flash(c, x, y, warm, fade * (1 - 0.67 * b), 1.12)
    debris(c, x, y, after, 350, '#ff702c', fade, 1010)
    debris(c, x, y, after * 0.79, 138, '#ffc353', fade, 1280)
    for (let j = 0; j < 50; j++) {
      const a = r(j + 75) * tau,
        dist = (145 + r(j + 91) * 590) * out(after, 0, 0.68)
      const px = x + cos(a) * dist,
        py = y + sin(a) * dist * 0.71 + 215 * max(0, after - 0.284) ** 2
      if (py > 589) continue
      rock(c, px, py, (3 + 32 * r(j + 314) ** 2) * hit, j * 73 + after * 6, fade, j + 75, warm)
    }
  }
}
export function sceneSword(c: Pen, t: number) {
  const a = env(t, 0, 0.27, 1.6, 2.56),
    u = t - 1.1
  const hold = rise(t, 0.13, 0.8),
    thrust = norm(t, 0.82, 1.1) ** 2.25
  const crash = env(u, 0, 0.05, 0.3, 1.24),
    hit = out(u, 0, 0.24),
    strike = env(u, 0.46, 0.58, 0.62, 0.95)
  const x = 633,
    y = 491
  for (let j = 0; j < 328; j++) {
    const vel = r(j + 490),
      d = fract(r(244 + j) - 0.74 * t + max(0, t - 0.65) ** 1.08 * 1.9)
    const len = (9 + vel * 40) * (0.5 + 0.6 * thrust)
    const yy = d * 716 - 74
    const startX = 1400 * r(j + 71) + 170 - 0.56 * yy
    const pull = env(t, 0.12, 0.84, 0.86, 1.22) * 0.6
    const xx = lerp(startX, x + 1.3 * (y - yy), pull * r(j + 52))
    const p = a * (0.09 + 0.48 * vel ** 4) * sin(PI * d)
    line(c, xx, yy, xx + len * 0.57, yy - len, ice, 1.35 * vel + 0.34, p)
    if (j % 9 === 0) glow(c, xx, yy, 2, 7, cyan, p, 0.49)
  }
  const dx = 130 * (1 - thrust),
    dy = -137 * (1 - thrust)
  const sx = x + dx,
    sy = y + dy
  const ang = 0.391 + 0.16 * (1 - hold) - 0.239 * thrust + 0.06 * rise(t, 1.38, 1.77)
  const length = 378 + hold * 85 + thrust * 114
  const opacity = env(t, 0.26, 0.71, 1.51, 1.85)
  const edge = ang - 0.806
  glow(c, sx + 214, sy - 165, 532, 112, '#2c8aff', 0.7 * opacity, edge)
  for (let i = 0; i < 36; i++) {
    const z = fract(t * 0.94 + r(i)),
      k = i * 7
    const p = opacity * (0.22 + 0.42 * r(k + 24)) * sin(PI * z)
    const off = (r(k + 132) - 0.5) * (20 + z * 172)
    const xx = sx + z * 881,
      yy = sy + Math.tan(edge) * z * 881 + off
    comet(c, xx, yy, -130 - z * 102, 75 + z * 107, r(k + 92) * 2 + 0.4, ice, p)
  }
  if (u > 0) {
    for (let j = 0; j < 4; j++) {
      const v = out(u, 0.056 * j, 0.97 + 0.056 * j)
      ring(
        c,
        x,
        y + 4,
        12 + 643 * v,
        0.087,
        j === 0 ? cyan : ice,
        (1 - v) * 1.5 * crash,
        433 + j,
        t
      )
    }
    place(c, 'water', x, y, hit * 950, hit * 477, crash * 0.86, 0, 0.49, 0.766)
    glow(c, x, y, 518, 203, '#138aff', crash * 0.78)
  }
  place(c, 'sword', sx, sy, length, length, opacity, ang, 0.063, 0.94)
  const blade = (430 * length) / 598
  line(c, sx, sy, sx + blade * cos(edge), sy + blade * sin(edge), cyan, 1.3, opacity)
  spark(
    c,
    sx + blade * 0.86 * cos(edge),
    sy + blade * 0.86 * sin(edge),
    37 + 8 * sin(13 * t),
    cyan,
    opacity,
    edge
  )
  spark(c, sx, sy, 31, cyan, opacity)
  if (u > 0) {
    place(c, 'water', x, y + 5, 628 * hit, 238 * hit, crash, 0.02, 0.49, 0.766)
    debris(c, x, y, u, 294, '#7deaff', crash, 1310)
    flash(c, x, y, ice, crash, 1.2)
    reflect(c, x, y + 26, ice, crash, t, 1.53)
    const cut = out(u, 0.42, 0.87)
    for (let j = 0; j < 23; j++) {
      const center = y - 65 + 13 * cos(t * 8 + j)
      const left = x - cut * 815,
        right = x + cut * 1027
      alpha(c, strike * (0.45 + 0.38 * r(j)))
      c.beginPath()
      c.moveTo(left, center + 25 - r(j + 78) * 164)
      c.quadraticCurveTo(x, center + 58, right, center - 32 - r(j + 234) * 160)
      c.lineWidth = (j % 7 === 0 ? 4 : 1) * r(79 + j) + 0.32
      c.strokeStyle = j % 5 ? ice : ivory
      c.stroke()
    }
    flash(c, x + cut * 532, y - 26 - cut * 54, cyan, strike)
    for (let i = 0; i < 115; i++) {
      const k = r(i + 26),
        q = fract(k + u * 0.65),
        xx = x + (r(i + 497) - 0.42) * 1420 * hit
      const yy = y - 24 - 354 * q * q
      const s = 1.25 + 3 * r(i + 231) ** 2
      const p = env(u, 0.05, 0.24, 0.65, 1.32) * sin(q * PI)
      ellipse(c, xx, yy, s * 0.75, s, '#93e5ff', 0.81, p, 0.41)
      spot(c, xx - 0.28 * s, yy - 0.56 * s, s * 0.33, ivory, p)
      if (i % 8 === 0) spark(c, xx, yy, 11, cyan, p)
    }
  }
}

export function sceneCycle(c: Pen, t: number) {
  const x = 750,
    y = 286,
    turn = 2.2 * t + 0.22 * sin(4 * t) - 4.21 * max(0, t - 1.82) ** 1.42
  const bloom = env(t, 0, 0.68, 2.55, 3.35),
    join = env(t, 0.35, 1.33, 2.73, 3.19)
  const k = out(t, 0.11, 1.31) * (1 - rise(t, 2.69, 3.21))
  const kick = env(t, 1.12, 1.47, 1.57, 2.51)
  const radius = (201 + 17 * kick) * k
  glow(c, x, y, 434, 347, ice, 0.24 * bloom)
  glow(c, x, y, 386, 346, '#ffaf48', 0.34 * kick)
  for (let j = 0; j < 97; j++) {
    const m = r(j + 173),
      a = j * 71 + turn * (0.22 + 0.21 * m)
    const d = (294 + r(j + 371) * 390) * (1 - rise(t, 2.26 + r(j) * 0.33, 3.21))
    const xx = x + cos(a) * d,
      yy = y + sin(a) * d * 0.56
    if (j % 2)
      rock(c, xx, yy, 3 + m ** 3 * 21, turn * 0.7 + j, bloom * k, j + 484, j % 3 ? ice : warm)
    else comet(c, xx, yy, -15 * sin(a), 12 * cos(a), 1 + 1.18 * m, warm, bloom)
  }
  for (let j = 0; j < 2; j++) {
    const a = turn + j * PI,
      col = j ? ice : '#ffbd51',
      v = 0.8 + 0.2 * sin(a)
    const wide = 507 - 148 * join
    threads(c, x, y, t, a, wide, 0.59, 31, col, bloom, -1, 1.47, 0.14)
    threads(c, x, y, t, a + 2.37, wide * 1.14, 0.49, 17, col, bloom, -1, 0.72, -0.12)
    const d = 428 - 272 * join
    const xx = x + d * cos(a),
      yy = y + d * 0.51 * sin(a)
    spark(c, xx, yy, 44, col, bloom)
    glow(c, xx, yy, 211, 106, col, bloom * 0.61 * v, a)
  }
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = 'source-over'
  glow(c, 0, 0, radius * 2, radius * 2, '#000109', join)
  glow(c, 0, 0, radius * 1.41, radius * 1.41, '#000109', join)
  c.globalCompositeOperation = 'screen'
  place(c, 'cycle', 0, 0, radius * 2.25, radius * 2.21, join, turn, 0.512, 0.481)
  for (let j = 0; j < 2; j++) {
    const a = j * PI + turn - PI * 0.5
    const d = radius * 0.439
    glow(c, cos(a) * d, sin(a) * d, 51, 51, j ? ice : warm, join * (j ? 0.78 : 0.16))
  }
  c.restore()
  for (let j = 0; j < 12; j++) {
    const d = radius * (1.064 + j * 0.017)
    ellipse(
      c,
      x,
      y,
      d,
      d,
      j % 2 ? ivory : '#f6b65b',
      j % 5 ? 0.84 : 1.67,
      join * (j % 3 ? 0.72 : 0.39),
      0,
      j * PI * 0.33 - turn * 0.42,
      1 + 0.4 * r(j)
    )
  }
  for (let j = 0; j < 144; j++) {
    const a = (PI * j) / 72 - turn * 0.15,
      d = radius * 1.16,
      h = d + (j % 18 ? (j % 3 ? 4 : 9) : 18)
    line(
      c,
      x + d * cos(a),
      y + d * sin(a),
      x + h * cos(a),
      y + h * sin(a),
      ivory,
      j % 3 ? 0.7 : 1.55,
      join * 0.71
    )
    if (j % 18 === 0) spark(c, x + cos(a) * h, y + sin(a) * h, 10, '#ffcd7f', join)
  }
  for (let j = 0; j < 288; j++) {
    const a = r(j + 21) * tau + turn * 0.83,
      d = (radius + 16 + 130 * r(j + 163) ** 3) * k
    const xx = x + d * cos(a),
      yy = y + d * sin(a)
    const col = j % 3 ? ivory : ice
    comet(c, xx, yy, -17 * sin(a), 17 * cos(a), 0.42 + 2 * r(j) ** 3, col, join * r(j + 39))
  }
  reflect(c, x, 517, '#ffdb9d', join, t, 1.26)
  flash(c, x, y, '#ffdf91', env(t, 2.98, 3.17, 3.19, 3.4))
}
export function scenePearl(c: Pen, t: number) {
  const x = 760,
    y = 267 + 51 * (1 - out(t, 0.12, 1.63)) + 5 * sin(3 * t)
  const hum = env(t, 0, 0.56, 2.42, 3.63)
  const orb = env(t, 0.19, 1.42, 2.62, 3.22)
  const seal = env(t, 1.55, 2.39, 2.52, 3.53)
  const size = 172 * orb + 13 * seal
  for (let j = 0; j < 2; j++) {
    const side = j ? 1 : -1
    const p = env(t, 0.18, 0.64, 1.94, 2.74)
    const xx = x + side * (351 - 176 * rise(t, 1.41, 2.71))
    glow(c, xx, y, 362, 118, j ? ice : '#dd6382', p * 0.48, -0.47)
    place(
      c,
      'silk',
      xx,
      y + side * 25,
      603,
      285,
      p * 0.69,
      -0.12 + 0.37 * sin(t * 2.33 + j * 3) + (j ? PI : 0)
    )
  }
  glow(c, x, y, 390, 372, '#1c93cb', 0.62 * orb)
  for (let j = 0; j < 5; j++) {
    const w = 170 + 143 * fract(t * 0.38 + j / 5)
    ring(c, x, 510, w, 0.087, cyan, orb * (1 - fract(t * 0.38 + j / 5)) * 0.62, j + 105, t)
  }
  reflect(c, x, 516, cyan, hum, t, 0.89)
  for (let j = 0; j < 178; j++) {
    const p = norm(t, 0.1 + r(j + 481) * 1.29, 1.7 + r(j + 42) * 0.93)
    const angle = 6 * r(j) + p * 4,
      d = (234 + 427 * r(j + 89)) * (1 - p ** 1.8)
    const xx = x + cos(angle) * d,
      yy = y + sin(angle) * d * 0.48
    const col = j % 3 ? warm : cyan
    const v = sin(PI * p) ** 0.56
    comet(
      c,
      xx,
      yy,
      (-cos(angle) * 19 - sin(angle) * 27) * p,
      (-sin(angle) * 7 + cos(angle) * 18) * p,
      1 + 2 * r(j * 13),
      col,
      v
    )
    if (j % 9 === 0) spark(c, xx, yy, 14, col, v)
  }
  c.save()
  c.globalCompositeOperation = 'source-over'
  spot(c, x, y, size * 0.948, '#000814', orb)
  c.restore()
  place(c, 'pearl', x, y, 2.36 * size, 2.3 * size, orb, 0, 0.534, 0.525)
  for (let j = 0; j < 4; j++) {
    const ang = -0.35 + 0.12 * cos(2 * t) + j * 0.019
    const a = t * 2.67 + j * PI * 0.51
    const rx = size * (1.92 + j * 0.15),
      ry = size * 0.32
    ellipse(c, x, y, rx, ry, j % 3 ? cyan : ivory, j % 2 ? 1 : 0.69, orb * 0.65, ang, a, 1.49)
    const xx = rx * cos(a),
      yy = ry * sin(a)
    spark(
      c,
      x + xx * cos(ang) - yy * sin(ang),
      y + xx * sin(ang) + yy * cos(ang),
      j === 0 ? 24 : 13,
      ice,
      orb
    )
  }
  for (let j = 0; j < 12; j++) {
    const side = j % 2 ? 1 : -1,
      dy = r(j + 30) * 351 - 175
    const u = norm(t, 0.2 + j * 0.053, 2.1 + j * 0.043)
    const p = sin(PI * u) ** 0.68
    if (!p) continue
    const path = new Path2D()
    for (let i = 0; i <= 39; i++) {
      const v = lerp(max(0, u - 0.39), u, i / 39),
        d = 1 - v
      const xx = x + side * d * (592 + 56 * r(j + 188)),
        yy = y + (dy + 125 * sin(v * 9 + j * 16)) * d
      path.lineTo(xx, yy)
      if (i === 39) spark(c, xx, yy, 15, '#ff9565', p)
    }
    alpha(c, p * 0.85)
    c.lineWidth = 0.8
    c.strokeStyle = '#ffa176'
    c.stroke(path)
  }
  const light = env(t, 0.38, 1.69, 3.3, 3.7)
  glow(c, x, y, 75 + 54 * seal, 95 + 66 * seal, '#ff5648', light)
  spark(c, x, y, 24 + 39 * seal + 4 * cos(t * 6), ivory, light)
  if (seal > 0) reflect(c, x, 516, warm, seal, t, 0.33)
}
