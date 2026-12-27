import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design, Phase, Shape } from '../designs/motion'
import { art } from './art'
import {
  W,
  H,
  T,
  wine,
  red,
  gold,
  white,
  coal,
  clamp,
  ease,
  smooth,
  fade,
  between,
  rng,
  transform,
  alpha,
  fill,
  path,
  dot,
  veil,
  burst,
  star,
  strip,
  bolt,
  arc,
  halo,
  sparks,
  rays,
  cut,
  saber,
  scar,
  tide,
  swell
} from './ink'

const { PI, sin, cos, pow, abs, min, max } = Math

function drawCharge(ctx: Pen, x: number, y: number, p: number, time: number) {
  const f = ease(p),
    q = 0.5 + 0.5 * sin(time * 16)
  const ax = between(x, 635, f * 0.66),
    ay = between(y, 321, f * 0.65)
  veil(ctx, 0.72 * f)
  rays(ctx, ax, ay, 1 - f, 80, 33, wine)
  burst(ctx, ax, ay, 450, red, f * 0.54, 0.82)
  transform(ctx, ax, ay, 2.79 + (0.14 - 0.14 * f), 0.54 + 0.74 * f)
  for (let j = 0; j < 5; j++) {
    const a = j * 1.3 + time * 1.9
    arc(
      ctx,
      0,
      0,
      305 - j * 25,
      121 - j * 6,
      a,
      a + 2.8,
      2 + (j % 3) * 3,
      [gold, red, coal][j % 3],
      -0.12,
      0.012,
      j
    )
  }
  for (let i = 0; i < 7; i++) {
    const a = (T * i) / 7 + 0.16 * sin(i + time * 3),
      l = 175 + 90 * sin(i * 3 + time)
    bolt(ctx, l * cos(a), l * sin(a), 0, 0, 3 + f * 4, i * 18 + Math.floor(time * 6), 0.28, 0, 1)
  }
  saber(ctx, -158, 0, 0, 1)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + time * 8
    const pts: number[][] = []
    for (let j = 0; j <= 54; j++) {
      const u = j / 54
      const variation = cos(30 * u + i) * sin(u * 62 + time * 8)
      pts.push([
        -154 + 510 * u,
        -26 * u * u + sin(u * 14 + a) * (25 - 12 * u) + variation * 5,
        sin(PI * u) ** 0.7 * (0.63 + 0.44 * variation)
      ])
    }
    strip(ctx, pts, 13 * f, red)
    strip(ctx, pts, 8 * f, coal)
    strip(ctx, pts, 2 * f, white, -5 * f)
  }
  for (let i = 0; i < 4; i++) {
    const k = i % 2 ? 1 : -1,
      s = i < 2 ? -145 : 102
    bolt(ctx, s, 0, s + 233, k * 48, 8 * f, 43 + i * 14 + Math.floor(time * 8), 0.21, 0, 1)
  }
  star(ctx, -150, 0, 38 + q * 26, -0.15)
  ctx.restore()
  const rand = rng(450)
  for (let i = 0; i < 80; i++) {
    const a = rand() * T,
      t = (rand() + time * (0.6 + rand() * 0.65)) % 1,
      d = 315 * (1 - t) ** 1.7
    transform(ctx, ax, ay, a)
    alpha(ctx, sin(t * PI))
    strip(
      ctx,
      [
        [d, 0],
        [d + 18, 0, 1],
        [d + 58 * (1 - t) + 24, 0.4]
      ],
      1.8,
      i % 2 ? gold : white
    )
    ctx.restore()
  }
  if (p > 0.84) burst(ctx, ax, ay, 490, red, 0.42 + q * 0.25, 0.06, -0.27)
}

function kamusari(ctx: Pen, p: number, x: number, y: number, power: number) {
  veil(ctx, fade(p, 0.59) * 0.7)
  const s = clamp(p / 0.45),
    k = fade(p, 0.45)
  transform(ctx, 0, 0)
  alpha(ctx, k)
  rays(ctx, 530, 346, s, 155, 4, red)
  burst(ctx, 566, 350, 650, '#ff1408', 0.85, 0.27, -0.32)
  const r = rng(19)
  for (let i = 0; i < 23; i++) {
    const u = (r() + s * 1.28) % 1
    const Y = r() * 900 - 130
    const X = u * 1600 - 200
    strip(
      ctx,
      [
        [X - 400, Y + 90],
        [X, Y, 1],
        [X + 240, Y - 48]
      ],
      r() * 4 + 0.3,
      i % 3 ? red : white
    )
  }
  ctx.restore()
  const v = ease(p * 4.8)
  const ax = 560 + (x - 600) * 0.12,
    ay = 344 + (y - 338) * 0.16
  for (let i = 0; i < 8; i++) {
    const a = (i + 1) * 0.81 + 0.17,
      l = (420 + 110 * cos(i * 8)) * ease(p * 7)
    ctx.save()
    alpha(ctx, fade(p, 0.24))
    bolt(
      ctx,
      ax,
      ay,
      ax + l * cos(a),
      ay + l * sin(a) * 0.81,
      13 + 9 * cos(i * 6.8),
      89 + i * 14 + Math.floor(p * 8),
      0.29,
      0,
      2
    )
    ctx.restore()
  }
  const width = 1270 * (0.9 + power * 0.1),
    height = width / 2.7
  ctx.save()
  alpha(ctx, smooth(p * 10) * fade(p, 0.42))
  ctx.globalCompositeOperation = 'screen'
  const X = 480 * (1 - v) - 232 * p * p + ax - 517,
    Y = ay - height * 0.5 - 127 * (1 - v) + 81 * p * p - 17
  if (art.wing) ctx.drawImage(art.wing, X, Y, width, height)
  star(ctx, X + 0.35 * width, Y + 0.458 * height, 49 * k, -0.38, white)
  ctx.restore()
  const t = clamp(p * 1.24)
  for (let j = 0; j < 4; j++) {
    const a = 0.1 + 0.1 * j + 0.8 * (1 - ease(p * 5))
    arc(
      ctx,
      526,
      -107,
      933 + j * 19,
      684 + j * 16,
      a,
      2.94 - t * 0.78,
      (j === 0 ? 32 : 4) * fade(p, 0.39),
      [red, coal, white, gold][j],
      -0.26,
      0.002,
      j + 1
    )
  }
  cut(ctx, 545, 499, -0.236, 917, 35, p * 1.18, -99)
  if (p < 0.12) veil(ctx, 0.56 * (1 - p / 0.12), '#ffc583')
  if (p > 0.07 && p < 0.8) {
    const opacity = smooth((p - 0.07) * 9) * fade(p / 0.8, 0.52)
    ctx.save()
    alpha(ctx, opacity)
    burst(ctx, 880, 461, 343, red, 0.68, 0.42, -0.18)
    transform(ctx, 900, 468, -0.14)
    for (let i = 0; i < 26; i++) {
      const y0 = (r() - 0.5) * 120
      strip(
        ctx,
        [
          [-278 + r() * 96, y0 + 54],
          [-78, y0, 1],
          [89, y0 * 0.78, 0.74],
          [177 + r() * 90, y0 - 37]
        ],
        r() * 43 + 11,
        '#100607'
      )
    }
    ctx.globalCompositeOperation = 'screen'
    if (art.lettering) ctx.drawImage(art.lettering, -149, -91, 303, 170)
    ctx.restore()
    ctx.restore()
  }
  sparks(ctx, ax, ay, p, 804, 213, 8, 0, T, 170, true)
  sparks(ctx, 252, 532, p, 623, 91, 6, -0.48, 1.4, 187)
  if (p > 0.39) {
    ctx.save()
    alpha(ctx, sin((PI * (p - 0.39)) / 0.61))
    swell(ctx, 643 - 67 * sin((PI * (p - 0.39)) / 0.61), p, 51, 1, 31, 1.5)
    ctx.restore()
  }
}

export function conquer(ctx: Pen, x: number, y: number, t: number) {
  const d = ease(t * 3.7),
    f = fade(t, 0.37),
    angle = -0.048
  veil(ctx, f * 0.64)
  burst(ctx, x, y, 720, red, f * 0.61, 0.74)
  rays(ctx, x, y, t, 107, 6)
  transform(ctx, x, y, angle)
  for (let j = 0; j < 3; j++) {
    const p = clamp((t - 0.115 * j) * 1.65)
    if (p > 0 && p < 1) halo(ctx, 0, 0, 725 * ease(p), p, 0.31 + j * 0.037, 59 + j, 0.03)
  }
  for (let i = 0; i < 11; i++) {
    const a = (T * i) / 11 + 0.17 + sin(i * 16) * 0.095,
      r = d * (578 + 165 * sin(i * 1.3))
    bolt(
      ctx,
      0,
      0,
      cos(a) * r,
      sin(a) * r * 0.79,
      (24 + 12 * sin(i * 18)) * f,
      90 + Math.floor(t * 8) * 37 + i * 47,
      0.205,
      0,
      3
    )
  }
  for (let i = 0; i < 3; i++) {
    const a = (T * i) / 3 - 0.47
    bolt(
      ctx,
      0,
      0,
      597 * d * cos(a),
      487 * d * sin(a),
      4,
      4 + i * 16 + Math.floor(t * 10),
      0.16,
      1,
      2
    )
  }
  burst(ctx, 0, 0, 202, '#f50000', 0.92, 0.88)
  burst(ctx, 0, 0, 960, red, 0.97, 0.037)
  burst(ctx, 0, 0, 460, white, 0.81, 0.023)
  star(ctx, 0, 0, 103 * f, 0.08)
  for (const side of [-1, 1]) {
    const seq = rng(141 + side)
    for (let j = 0; j < 64; j++) {
      const a = side * seq() * PI,
        L = 296 + seq() * 389
      transform(ctx, L * cos(a) * d, L * sin(a) * 0.36 * d, a + 0.3 * sin(j))
      const l = seq() ** 3 * 29 + 3
      strip(
        ctx,
        [
          [-l, 0],
          [0, -2, 1],
          [l * 0.6, 0]
        ],
        l * 0.37,
        j % 3 ? coal : gold
      )
      ctx.restore()
    }
  }
  ctx.restore()
  sparks(ctx, x, y, t, 670, 168, 43, 0, T, 125, true)
}

function cleave(ctx: Pen, x: number, y: number, t: number) {
  const ax = between(x, 600, 0.54),
    ay = between(y, 337, 0.58),
    f = fade(t, 0.44)
  veil(ctx, 0.62 * f)
  const tr = ease((t - 0.04) * 4),
    gap = (0.05 + 0.95 * tr) * f
  burst(ctx, ax, ay, 810, '#fb1407', 0.89, 0.38, -0.28)
  transform(ctx, ax, ay, -0.29)
  for (const side of [-1, 1]) {
    const pts: number[][] = [],
      r = rng(130 + side)
    for (let i = 0; i <= 112; i++) {
      const X = -940 + i * 17
      const base = (9 + pow(abs(X) / 4, 0.93) * (0.78 + sin(i * 0.15) * 0.13)) * gap
      pts.push([X, side * base + (r() - 0.5) * 8, 2 * base + 3])
    }
    ctx.save()
    alpha(ctx, 0.9)
    ctx.beginPath()
    ctx.moveTo(-970, 0)
    for (const point of pts) ctx.lineTo(point[0], point[1])
    ctx.lineTo(1060, 0)
    fill(ctx, '#e5200c')
    strip(ctx, pts, 0.67, '#ff671d')
    strip(ctx, pts, 0.32, '#ffde85')
    strip(ctx, pts, 0.09, white)
    for (let i = 0; i < 34; i++) {
      const p = pts[Math.floor(r() * 100)],
        z = r() * 68 + 11
      const a = p[0] > 0 ? 1 : -1
      strip(
        ctx,
        [
          [p[0], p[1]],
          [p[0] + a * 84, p[1] + side * z, 1],
          [p[0] + a * 222, p[1] + side * z * 1.36, 0.65],
          [p[0] + a * 398, p[1] + side * z * 1.7]
        ],
        r() * 43 + 4,
        i % 3 ? coal : wine
      )
    }
    ctx.restore()
    for (let j = 0; j < 3; j++)
      bolt(
        ctx,
        0,
        0,
        side * (692 + 51 * j) * tr,
        side * (j - 1) * 192 * gap,
        j === 1 ? 23 : 9,
        j * 21 + Math.floor(t * 6) + side,
        0.14,
        0,
        3
      )
    bolt(ctx, 0, 0, -121 * side * tr, 570 * side * tr, 11, side + Math.floor(t * 6) + 7, 0.24, 1, 3)
  }
  burst(ctx, 0, 0, 670, white, 0.82, 0.044)
  star(ctx, 0, 0, 134 * f, 0.16)
  ctx.restore()
  sparks(ctx, ax, ay, t, 920, 191, 89, 0, T, 110, true)
}

function banner(ctx: Pen, x: number, y: number, p: number, radius: number, spin: number) {
  const r = max(135, min(230, radius * 1.33)),
    scale = ease(p * 4.6),
    f = fade(p, 0.57)
  const ax = clamp(x, r * 0.92, W - r * 0.92),
    ay = clamp(y, r * 0.93, H - r * 0.95)
  veil(ctx, f * 0.53)
  burst(ctx, ax, ay, r * 2.4, red, 0.8)
  const rand = rng(54)
  transform(ctx, ax, ay, 0, scale + 0.08 * p)
  dot(ctx, 0, 0, r * 0.94, '#aa0b09')
  dot(ctx, 0, 0, r * 0.85, '#16090b')
  for (let j = 0; j < 33; j++) {
    const a = rand() * T + p * spin * 3.4,
      ir = (0.74 + rand() * 0.42) * r
    arc(
      ctx,
      0,
      0,
      ir,
      ir,
      a,
      a + spin * (0.3 + rand() * 1.45),
      2 + rand() ** 2 * 16,
      [coal, '#e50c07', gold, red, coal][j % 5],
      0.5,
      0.025,
      j
    )
  }
  for (let j = 0; j < 9; j++) {
    const a = (j * T) / 9 + p * spin * 0.86
    const len = (1.1 + rand()) * r
    bolt(
      ctx,
      r * 0.82 * cos(a),
      r * 0.82 * sin(a),
      len * cos(a + 0.45 * spin),
      len * sin(a + 0.45 * spin),
      11,
      j * 23 + Math.floor(p * 6),
      0.2,
      0,
      2
    )
  }
  halo(ctx, 0, 0, r * 1.06, p, 0.99, 51, 0.16)
  for (let i = 0; i < 160; i++) {
    const a = (rand() + p * spin * 0.36) * T,
      d = (1 + rand() ** 3 * 0.59) * r
    transform(ctx, cos(a) * d, sin(a) * d, a + PI / 2)
    const w = rand() ** 3 * 18 + 1
    strip(
      ctx,
      [
        [-w, -1],
        [0.15 * w, 0, 1],
        [w, -1]
      ],
      rand() * 4 + 0.5,
      [red, gold, white, coal][i % 4]
    )
    ctx.restore()
  }
  ctx.restore()
  const sc = ease((p - 0.065) * 5)
  if (sc > 0) {
    transform(ctx, ax, ay + 5, -0.1 * spin, sc)
    if (art.crest) ctx.drawImage(art.crest, -r * 0.75, -r * 0.675, r * 1.5, r * 1.33)
    star(ctx, r * 0.16, -r * 0.16, r * 0.22, -0.2, red)
    ctx.restore()
  }
  sparks(ctx, ax, ay, p, 615, 169, 21, 0, T, 142)
}

function forecast(ctx: Pen, x: number, y: number, p: number) {
  const pos = clamp(y, 203, 447),
    k = sin(PI * ease(p * 0.73)),
    height = ease(p * 4) * 183 * fade(p, 0.56)
  veil(ctx, 0.77)
  transform(ctx, 0, pos, -0.082)
  ctx.beginPath()
  ctx.rect(-80, -height + 55, 1440, height * 2)
  ctx.clip()
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 392 + 582 - p * 92
    transform(ctx, a, 49, -0.06)
    ctx.beginPath()
    ctx.moveTo(-112, -230)
    ctx.lineTo(270, -230)
    ctx.lineTo(91, 230)
    ctx.lineTo(-292, 230)
    ctx.closePath()
    ctx.clip()
    ctx.fillStyle = wine
    ctx.fillRect(-320, -320, 700, 710)
    ctx.globalCompositeOperation = 'multiply'
    if (art.sea) ctx.drawImage(art.sea, -940 - i * 54, -431 - i * 20, 1200 + i * 70, 675 + i * 39)
    ctx.globalCompositeOperation = 'source-over'
    burst(ctx, -36, 8, 190, red, 0.32)
    for (let j = 0; j < i + 1; j++)
      bolt(ctx, 242, 75 - 113 * j, -222, j * 32 - 94, 3 + i, 12 + i * 2 + j, 0.11, 1)
    ctx.restore()
  }
  ctx.restore()
  for (const s of [-1, 1]) cut(ctx, 600, pos + s * height, -0.082, 860, 7, p * 0.75, 6 * s)
  const a = clamp(x, 245, 936)
  burst(ctx, a, pos, 560, red, 0.89, 0.064, -0.08)
  star(ctx, a, pos, 138 * k, -0.08)
  sparks(ctx, a, pos, p, 592, 91, 68, 0, T, 40)
}

export function bladeTrail(ctx: Pen, points: readonly Point[], seed: number, w = 10) {
  if (points.length < 2) return
  const last = points[points.length - 1],
    tail = points.map((v, i) => [v.x, v.y, sin((PI * i) / (points.length - 1)) ** 0.45])
  strip(ctx, tail, w * 2.7, '#ff120c4a')
  strip(ctx, tail, w * 1.48, red)
  strip(ctx, tail, w, coal)
  strip(ctx, tail, w * 0.17, white, w * 0.53)
  for (let i = 2; i < points.length; i += 4) {
    const from = points[i - 2],
      to = points[Math.min(points.length - 1, i + 3)]
    bolt(ctx, from.x, from.y, to.x, to.y, w * 0.14, seed + i, 0.24, 1)
    dot(ctx, from.x + 5, from.y + sin(i * 23) * 14, 1.5, gold)
  }
  star(ctx, last.x, last.y, w * 2.5, -0.3)
  burst(ctx, last.x, last.y, w * 6, red, 0.43)
}

export function travel(ctx: Pen, t: number, exit: boolean) {
  const f = fade(t, 0.62)
  if (exit) {
    const v = ease(t * 2.5)
    const gap = 365 * (1 - v)
    transform(ctx, 603, 341, -0.12)
    ctx.fillStyle = '#090608'
    alpha(ctx, f * 0.74)
    ctx.fillRect(-880, -880, 1760, 880 - gap)
    ctx.fillRect(-880, gap, 1760, 880)
    for (const s of [-1, 1]) {
      strip(
        ctx,
        [
          [-850, gap * s],
          [0, gap * s, 1],
          [850, gap * s]
        ],
        7,
        red
      )
      strip(
        ctx,
        [
          [-850, gap * s],
          [0, gap * s, 1],
          [850, gap * s]
        ],
        2,
        white
      )
    }
    if (t < 0.54) {
      const x = -355 + 461 * v
      saber(ctx, x, 0, 0, 0.92)
      path(ctx, 'M120 -19Q430 0 645 -49Q564 30 120 18Z', '#261314')
      path(
        ctx,
        'M120 -19Q430 0 645 -49Q447 5 120 -15ZM120 -18H145V18H120ZM152 -17H158V18H152ZM120 15Q420 22 600 -22Q485 24 120 19Z',
        gold
      )
      for (let i = 0; i < 3; i++) {
        transform(ctx, 191 + i * 12, -1, -0.21)
        path(ctx, 'M-4 16L3 -14L5 -13L0 16Z', red)
        ctx.restore()
      }
    }
    star(ctx, 120, 0, 114 * (1 - clamp(abs(t - 0.335) * 4)), 0.06)
    ctx.restore()
    sparks(ctx, 724, 327, clamp((t - 0.26) * 1.48), 448, 93, 73, -0.28, 3.9, 212)
  } else {
    const d = ease(t * 2.9)
    veil(ctx, 0.46 * (1 - d))
    burst(ctx, 939, 443, 598, '#ff7225', sin(PI * t) * 0.63)
    const rand = rng(94)
    for (let j = 0; j < 17; j++) {
      const x = 0.12 * W + rand() * W * 0.61 + t * 256,
        y = 160 + rand() * 208 - 95 * t,
        s = rand() * 1.2 + 0.65
      transform(ctx, x, y, -0.25, s)
      const v = sin(j + t * 10) * 7
      strip(
        ctx,
        [
          [-19, v - 1],
          [-6, -3, 1],
          [0, 3, 0.51],
          [9, -6, 1],
          [23, v - 4]
        ],
        3,
        gold
      )
      ctx.restore()
    }
    const rise = sin(PI * t) ** 1.55
    const y = 710 - 446 * rise
    const x = -260 + 186 * t
    ctx.save()
    alpha(ctx, rise * 0.76)
    ctx.beginPath()
    ctx.moveTo(-20, y + 167)
    ctx.bezierCurveTo(402, y - 168, 682, 726, 1300, 506)
    ctx.lineTo(1300, 842)
    ctx.lineTo(-20, 805)
    fill(ctx, coal)
    ctx.restore()
    swell(ctx, 682 - 69 * rise, t, 39, 1, 39, 1.25)
    tide(ctx, x, y, 1370, t, 1, -0.027)
    for (let j = 0; j < 6; j++)
      arc(
        ctx,
        568,
        431,
        810,
        276 + j * 14,
        0.3 + d,
        3.4 + d,
        1.2 + j * 0.69,
        j % 2 ? white : red,
        -0.18,
        0.003
      )
    cut(ctx, 911, 506, 0, 728, 7, t * 0.9)
    sparks(ctx, 717, 599, t, 539, 145, 7, -1.4, 3.3, 264)
  }
}

function waves(ctx: Pen, x: number, y: number, t: number, sign: number) {
  const level = between(y, 363, 0.57) + sign * (t - 0.45) * 481
  const centerX = clamp(x, 320, 875)
  veil(ctx, 0.43 * sin(t * PI))
  for (let j = 0; j < 6; j++)
    arc(
      ctx,
      centerX,
      level - 235,
      838,
      425 + j * 14,
      0.45,
      2.62,
      1.6 + (j % 3),
      j % 2 ? red : gold,
      0.19 * sign,
      0.005,
      j
    )
  for (const side of [-1, 1]) {
    const x0 = centerX + side * (573 + 191 * ease(t * 1.64))
    tide(ctx, x0, level - 232 + (side === 1 ? 40 : -24), 1280, t, -side, -0.07 * side)
    const r = 251 * ease(t * 3)
    bolt(
      ctx,
      centerX,
      level + 172,
      centerX + side * r,
      level - 82,
      9,
      3 + Math.floor(t * 8) + side,
      0.15,
      0,
      3
    )
    sparks(
      ctx,
      centerX + side * 192,
      level + 141,
      t,
      344,
      69,
      60 + side,
      -1.48 + side * 0.6,
      1.24,
      174
    )
  }
  cut(ctx, centerX, level + 86, -1.29 * sign, 382, 31, t * 0.96, -84, 42)
  star(ctx, centerX, level + 94, 78, -0.15)
  sparks(ctx, centerX, level, t, 500, 91, 31, -PI / 2, T * 0.53, 180)
}

function dash(ctx: Pen, x: number, y: number, t: number, a: number) {
  transform(ctx, x, y, a)
  for (let j = 0; j < 19; j++) {
    const v = sin(j * 18) * 113
    const run = -800 + j * 9 + ease(t * 2.4) * 220
    strip(
      ctx,
      [
        [run, v * 1.47],
        [-269 + 112 * cos(j), v, 1],
        [t * 279 - ((96 * j) % 137), v * 0.87]
      ],
      (j % 3) + 1,
      j % 3 ? gold : red
    )
  }
  for (let j = 0; j < 3; j++)
    cut(
      ctx,
      -174 + j * 73,
      58 - j * 50,
      -0.11 * j,
      319 - j * 46,
      15 - j * 3,
      (t - j * 0.076) * 1.18,
      28,
      1 + j
    )
  star(ctx, 0, 0, 74, -0.1)
  ctx.restore()
  sparks(ctx, x, y, t, 311, 100, 66, a, 1.46, 91)
}

function triple(ctx: Pen, x: number, y: number, t: number) {
  const r = 180
  veil(ctx, 0.46 * fade(t, 0.31))
  burst(ctx, x, y, 461, red, 0.57, 0.38, -1.2)
  scar(ctx, x, y, r, t)
  for (let j = 0; j < 3; j++) {
    const q = clamp(t * 1.2 - j * 0.084)
    if (q === 0) continue
    const X = x + (j - 1) * r * 0.22
    bolt(
      ctx,
      X - 80,
      y + 179,
      X + 70,
      y - 198,
      6 * fade(q, 0.35),
      j * 13 + Math.floor(q * 7),
      0.14,
      0,
      2
    )
    sparks(ctx, X, y, q, 379, 57, 6 + j, -1.19, 1.52, 171)
  }
}

export function slash(ctx: Pen, x: number, y: number, t: number) {
  cut(ctx, x, y, -0.58, 242, 22, t, 25, 21)
  if (t > 0.05) cut(ctx, x + 7, y + 11, -0.67, 142, 4, t - 0.05, 11, 44)
  star(ctx, x, y, 79 * fade(t, 0.05), 0.89)
  const u = ease(t * 4)
  bolt(
    ctx,
    x - 141 * u,
    y + 79 * u,
    x + 139 * u,
    y - 105 * u,
    6 * fade(t, 0.35),
    7 + Math.floor(t * 5),
    0.18,
    0,
    2
  )
  sparks(ctx, x, y, t, 252, 78, 12, -0.4, 4.9, 95)
}

export const timings = {
  charge: 620,
  release: 1550,
  middle: 1510,
  circle: 1700,
  arrival: 1590,
  departure: 1090,
  combo: 1040,
  wheel: 1350,
  dwell: 1900,
  flick: 850
}

// Uniform scaling keeps the blade arcs circular when a split pane clips the viewport.
function compose(draw: (ctx: Pen, x: number, y: number, phase: Phase) => void): Shape {
  return (ctx, phase) => {
    const box = phase.viewport ?? { width: W, height: H, x: W / 2, y: H / 2, scale: 1 }
    const scale = min(box.width / W, box.height / H) * box.scale
    if (scale <= 0) return
    const dx = clamp(box.x - (W * scale) / 2, 0, box.width - W * scale)
    const dy = clamp(box.y - (H * scale) / 2, 0, box.height - H * scale)
    transform(ctx, dx - box.x, dy - box.y, 0, scale)
    draw(ctx, (box.x - dx) / scale, (box.y - dy) / scale, phase)
    ctx.restore()
  }
}

export const shanks: Design = {
  charge: compose((c, x, y, f) => drawCharge(c, x, y, f.t, f.a)),
  release: compose((c, x, y, f) => kamusari(c, f.t, x, y, f.power)),
  middle: compose((c, x, y, f) => cleave(c, x, y, f.t)),
  circle: compose((c, x, y, f) => banner(c, x, y, f.t, f.power * 157, f.i || 1)),
  arrival: compose((c, _x, _y, f) => travel(c, f.t, false)),
  departure: compose((c, _x, _y, f) => travel(c, f.t, true)),
  combo: compose((c, x, y, f) => triple(c, x, y, f.t)),
  wheel: compose((c, x, y, f) => waves(c, x, y, f.t, f.i || 1)),
  dwell: compose((c, x, y, f) => forecast(c, x, y, f.t)),
  flick: compose((c, x, y, f) => dash(c, x, y, f.t, f.a)),
  stroke(c, f) {
    const points = f.path ?? [
      { x: -40, y: 25 },
      { x: 0, y: 0 },
      { x: 40, y: -25 }
    ]
    bladeTrail(c, points, 14 + Math.floor(f.a * 10), 13 * f.power)
    const tip = points.at(-1)
    if (tip) sparks(c, tip.x, tip.y, f.t, 148, 36, 91, -0.4, 2.8, 84)
  },
  selection(c, f) {
    const x = -20 + 40 * ease(f.t)
    c.fillStyle = '#e8321f38'
    c.fillRect(-20, -9, x + 20, 19)
    c.fillStyle = red
    c.fillRect(-20, 8, x + 20, 2)
    c.fillStyle = gold
    c.fillRect(-20, 8, x + 20, 0.65)
    if (f.lastInRow) {
      star(c, x - 6, 9, 11 * fade(f.t), -0.25)
      for (let i = 0; i < 3; i++)
        strip(
          c,
          [
            [x - 13 + i * 4, 14],
            [x - 10 + i * 4, 9, 1],
            [x - 8 + i * 4, 4]
          ],
          2.2,
          i === 1 ? gold : red
        )
    }
  }
}
