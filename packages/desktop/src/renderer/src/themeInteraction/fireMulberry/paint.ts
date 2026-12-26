import type { Point } from '../canvas'
import { ease, turn as tau, unit as clamp, type Pen } from '../arcs/ink'
import { aura, sprite } from './sprites'

type Position = [number, number]
const { sin, cos, min, max, atan2, pow, PI } = Math
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
const fade = (t: number, a = 0.08, b = 0.55) => smooth(t / a) * smooth((1 - t) / (1 - b))
export function rnd(i: number) {
  const n = sin(i * 198.177 + 32.34) * 16789.93
  return n - Math.floor(n)
}
const gold = '#ffc565',
  hot = '#ff6530',
  cream = '#fff2b8',
  red = '#f62b18'

export function star(c: Pen, x: number, y: number, r: number, a = 1) {
  aura(c, x, y, r, hot, 0.65 * a)
  aura(c, x, y, r * 0.32, cream, 0.9 * a)
  aura(c, x, y, r * 1.8, gold, 0.95 * a, r * 0.035)
  aura(c, x, y, r * 0.04, cream, a, r * 0.68)
}
function path(c: Pen, points: Position[], color: string, width: number, alpha = 1) {
  if (points.length < 2 || alpha <= 0) return
  c.save()
  c.globalAlpha *= clamp(alpha)
  c.strokeStyle = color
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = width
  c.beginPath()
  c.moveTo(points[0][0], points[0][1])
  for (let j = 1; j < points.length; j++) c.lineTo(points[j][0], points[j][1])
  c.stroke()
  c.restore()
}
export function fireline(c: Pen, v: Position[], w = 1, a = 1) {
  path(c, v, red, w * 11, a * 0.12)
  path(c, v, hot, w * 4, a * 0.48)
  path(c, v, cream, w, a)
}
function arc(c: Pen, r: number, start: number, end: number, w = 1, col = gold, alpha = 0.8) {
  if (r <= 0 || alpha <= 0) return
  c.save()
  c.strokeStyle = col
  c.globalAlpha *= clamp(alpha)
  c.lineWidth = w
  c.beginPath()
  c.arc(0, 0, r, start, end)
  c.stroke()
  c.restore()
}
export function spark(c: Pen, x: number, y: number, r: number, t: number, a = 1, len = 2) {
  if (a <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(t)
  c.globalAlpha *= clamp(a)
  c.fillStyle = gold
  c.beginPath()
  c.ellipse(0, 0, max(0.1, r * len), max(0.1, r * 0.6), 0, 0, tau)
  c.fill()
  if (r > 1) aura(c, 0, 0, r * 6, hot, 0.8, r * 3)
  c.restore()
}
function drift(
  c: Pen,
  t: number,
  n: number,
  span: number,
  fall = 65,
  offset = 0,
  seed = 1,
  swirl = 0
) {
  for (let i = 0; i < n; i++) {
    const j = i + seed * 13,
      p = clamp((t - 0.16 * rnd(j)) * (1.09 + rnd(j + 91) * 0.3)),
      v = rnd(j + 793)
    const a = 2.39996 * i + offset + swirl * p * (0.8 + v),
      d = (0.18 + 0.84 * v) * span * (1 - (1 - p) ** 2.55)
    const x = d * cos(a),
      y = d * sin(a) + fall * p * p
    const f = fade(p, 0.03, 0.38) * (0.55 + 0.45 * cos(j + p * 3) ** 2)
    if (i % 9 === 0) sprite(c, 'petal', x, y, 12 + rnd(j + 4) * 24, a + p * 5, f)
    else spark(c, x, y, 0.55 + 1.45 * rnd(j + 5), a + swirl * p, f, 1.5 + 7 * (1 - p) ** 3)
  }
}
function seal(c: Pen, r: number, t: number, n = 12, brightness = 1) {
  c.save()
  c.rotate(t)
  c.globalAlpha *= clamp(brightness)
  arc(c, r, 0, tau, 5, red, 0.22)
  arc(c, r, 0, tau, 1.8, gold)
  arc(c, r * 0.969, 0.01, tau, 1, gold, 0.5)
  arc(c, r * 0.83, 0, tau, 0.8, gold, 0.54)
  arc(c, r * 1.055, 0, tau, 0.7, gold, 0.42)
  for (let i = 0; i < n; i++) {
    c.rotate(tau / n)
    const d = tau / n
    arc(c, 1.029 * r, 0.04, d - 0.04, 1.4, hot, 0.97)
    for (let j = 1; j < 8; j++) {
      const u = (d * j) / 8
      path(
        c,
        [
          [cos(u) * r * 0.914, sin(u) * r * 0.914],
          [cos(u) * r * (j === 4 ? 0.85 : 0.89), sin(u) * r * (j === 4 ? 0.85 : 0.89)]
        ],
        gold,
        0.9,
        0.85
      )
    }
    path(
      c,
      [
        [r * 0.66, 0],
        [r * 0.84, -r * 0.045],
        [r * 0.97, 0],
        [r * 0.84, r * 0.045],
        [r * 0.66, 0]
      ],
      gold,
      0.99,
      0.76
    )
    path(
      c,
      [
        [r * 0.99, 0],
        [r * 1.09, -r * 0.026],
        [r * 1.16, 0],
        [r * 1.09, r * 0.026],
        [r * 0.99, 0]
      ],
      gold,
      1.2,
      0.85
    )
    if (i % 2 === 0) star(c, r, 0, 17)
    const v: Position[] = []
    for (let j = 0; j <= 30; j++) {
      const u = j / 30,
        a = d * (u - 0.5),
        s = r * (0.49 + 0.31 * pow(sin(PI * u), 0.8))
      v.push([s * cos(a), s * sin(a)])
    }
    path(c, v, hot, 1.4, 0.82)
  }
  c.restore()
}
function stream(
  c: Pen,
  a: number,
  at: number,
  r: number,
  span: number,
  twist: number,
  col = cream
) {
  const points: Position[] = []
  for (let j = 0; j <= 38; j++) {
    const u = j / 38,
      b = at * (0.15 + 0.85 * u),
      ang = a + twist * b
    const R = r + span * b
    points.push([R * cos(ang), R * sin(ang)])
  }
  path(c, points, red, 11, 0.12)
  path(c, points, hot, 4, 0.6)
  path(c, points, col, 1, 0.85)
  star(c, ...points[points.length - 1], 13)
}
export function bloom(c: Pen, t: number, s = 1) {
  c.save()
  c.scale(s, s)
  const k = ease(t * 4),
    al = fade(t, 0.055, 0.37)
  aura(c, 0, 0, 136, red, al * 0.94)
  c.save()
  c.scale(1, 0.49)
  arc(c, 155 * ease(t * 1.6), 0, tau, 1.6, gold, al * 0.7)
  arc(c, 178 * ease(t * 1.3), 0, tau, 1.1, hot, al * 0.6)
  c.restore()
  for (let i = 0; i < 5; i++) {
    c.save()
    c.globalAlpha *= al * 0.68
    stream(c, (i * tau) / 5 + t * 0.85, k, 28, 79, 1.13)
    c.restore()
  }
  sprite(c, 'blossom', 0, -6, 156 * k, -0.19 + 0.34 * t, al)
  star(c, 0, 0, 74 * (1 - t), al)
  drift(c, t, 80, 168, 35, 0, 4, 0.48)
  c.restore()
}
export function pair(c: Pen, t: number) {
  const flight = (s: number, u: number): Position => [
    s * (167 * sin(tau * 0.82 * u) + 38),
    -u * 249 + 63 * sin(u * PI * 2)
  ]
  aura(c, 0, 0, 215, red, fade(t, 0.08, 0.28) * 0.75)
  for (const s of [-1, 1]) {
    const p = ease(t * 0.86),
      v: Position[] = []
    for (let i = 0; i <= 75; i++) {
      const u = p * (i / 75),
        [x, y] = flight(s, u)
      v.push([x, y])
      if (i % 2 === 0)
        spark(c, x + 14 * sin(i * 31 + t * 2), y - 16 * rnd(i), 2 * rnd(i + 13), i, 0.92 * fade(t))
    }
    fireline(c, v, 1.7, fade(t, 0.12, 0.54))
    const [x, y] = v[v.length - 1]
    aura(c, x, y, 135, red, 0.73 * fade(t))
    sprite(
      c,
      'butterfly',
      x,
      y,
      (125 + 7 * cos(t * 22)) * ease(t * 8),
      s * (-0.21 + 0.54 * cos(p * 4)),
      fade(t, 0.09, 0.65)
    )
    star(c, x, y, 31, fade(t))
  }
  drift(c, t, 72, 174, -89, 0.14, 12, 0.8)
}
export function gather(c: Pen, p: number, seconds: number) {
  const r = 67 + p * 96
  aura(c, 0, 0, 198, red, 0.77)
  seal(c, r, seconds * 1.5, 10, 0.49 + p * 0.49)
  c.save()
  c.globalAlpha *= 0.8
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5 + seconds
    sprite(c, 'feather', r * 0.71 * cos(a), r * 0.71 * sin(a), r * 0.53, a + 1.36, p * 0.75)
    stream(c, a, 1, 5, r * 0.86, 1.5)
  }
  c.restore()
  for (let i = 0; i < 84; i++) {
    const v = (rnd(i) + seconds * 0.89) % 1,
      a = i * 2.4 + v * 1.4,
      d = r * (0.1 + 1.55 * (1 - v) ** 2)
    spark(c, d * cos(a), d * sin(a), 0.76 + 1.4 * rnd(i + 101), a, sin(v * PI), 2 + v)
  }
  sprite(c, 'blossom', 0, 0, 53 + p * 35, -seconds * 0.42, 0.94)
  star(c, 0, 0, 45 + 37 * p + sin(seconds * 8) * 7)
}
export function erupt(c: Pen, t: number, strength: number) {
  const open = ease(t * 3.4),
    s = 0.67 + 0.33 * strength,
    f = fade(t, 0.048, 0.47)
  c.save()
  c.scale(s, s)
  aura(c, 0, 0, 430, red, f * 0.88)
  star(c, 0, 0, 228, fade(t, 0.03, 0.12))
  c.save()
  c.scale(1, 0.39)
  for (let j = 0; j < 3; j++) {
    const v = clamp(t * 1.75 - 0.085 * j)
    arc(c, ease(v) * (488 - j * 17), 0, tau, 4 - j, gold, fade(v, 0.05, 0.3))
  }
  c.restore()
  seal(c, open * 182, t * 0.47, 10, f)
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10 + t * 0.7 - 0.53,
      k = i % 2 ? 0.8 : 1,
      r = k * (111 + 106 * open + 18 * t)
    c.save()
    c.globalAlpha *= f
    stream(c, a - 0.7, open, 57, k * 212, 0.82)
    sprite(c, 'feather', r * cos(a), r * sin(a), k * 173 * open, a + 1.25, 1)
    c.restore()
  }
  sprite(c, 'blossom', 0, 0, 146 * open, -t, f)
  star(c, 0, 0, 85, f)
  drift(c, t, 285, 474, 105, 0.3, 9, 0.34)
  c.restore()
}
export function arrow(c: Pen, t: number, angle: number, quick = false) {
  c.save()
  c.rotate(angle)
  const head = -405 + 743 * ease(t * 1.35),
    f = fade(t, 0.085, 0.47)
  for (let j = 0; j < 13; j++) {
    const v: Position[] = []
    for (let k = 0; k <= 54; k++) {
      const u = k / 54,
        b = (j - 6) * 8 * (1 - u)
      v.push([head - 831 + 825 * u, b + sin(6 * u + t * 5 + j * 0.15) * b * 1.28])
    }
    path(c, v, j % 3 ? hot : cream, j % 3 ? 2 : 1.25, 0.8 * f)
  }
  aura(c, head - 290, 0, 490, red, f, 50)
  fireline(
    c,
    [
      [-600, 0],
      [head, 0]
    ],
    2,
    f
  )
  for (let j = 0; j < 105; j++) {
    const x = head - 805 * rnd(j),
      y = (rnd(j + 455) - 0.5) * 168
    spark(c, x, y, 0.7 + rnd(j + 293), 0, f, 6 * rnd(j + 90) + 1.1)
  }
  if (!quick) sprite(c, 'feather', head - 92, 0, 264, 0.81, f)
  else
    for (let j = -1; j < 2; j++)
      sprite(c, 'petal', head - 44 - j * j * 70, j * 35, 57, 0.6 + j * 0.32, f)
  star(c, head, 0, 102, f)
  c.restore()
  if (!quick) {
    c.save()
    c.scale(1, 0.34)
    arc(c, ease(t * 1.74) * 323, 0, tau, 2.6, gold, f * 0.7)
    c.restore()
    drift(c, t, 73, 267, 82, 0, 47)
  }
}
export function summon(c: Pen, t: number, spin: number, radius: number) {
  const f = fade(t, 0.21, 0.63),
    open = ease(t * 3.6),
    r = (radius || 220) * open
  c.save()
  c.rotate(0.07 * spin * sin(t * 6))
  aura(c, 0, 0, 460, red, 0.53 * f)
  seal(c, r, t * spin * 0.81, 12, fade(t, 0.125, 0.52))
  c.save()
  c.globalAlpha *= fade(t, 0.08, 0.45) * 0.81
  for (let j = 0; j < 6; j++)
    stream(c, (tau * j) / 6 - spin * 2.7 * t, open, r * 0.89, r * 0.43, -spin * 0.77, gold)
  c.restore()
  c.restore()
  const phase = clamp((t - 0.12) / 0.88),
    fadeBird = fade(phase, 0.24, 0.63)
  c.save()
  c.translate(0, 35 - 99 * ease(phase * 0.99))
  const width = 937
  c.save()
  const reveal = ease(phase * 3.13) * width * 0.52
  c.beginPath()
  c.rect(-reveal, -360, 2 * reveal, 720)
  c.clip()
  sprite(c, 'bird', 0, 0, width, 0, fadeBird)
  c.restore()
  for (const s of [-1, 1]) {
    star(c, s * reveal, -width * 0.19 * ((reveal / width) * 2), 85, fade(phase * 3, 0.04, 0.3))
    for (let j = 0; j < 7; j++) {
      const line: Position[] = []
      for (let i = 0; i <= 38; i++) {
        const v = i / 38,
          x = (0.04 + v * 0.48) * width,
          y = width * (0.053 + 0.017 * j - 0.173 * v + 0.067 * sin(v * 5.7 + phase * 4 + j * 0.22))
        line.push([s * x, y])
        if ((i + j) % 3 === 0)
          spark(c, s * x, y + 14 * sin(i * 3 + phase * 11), 1.8 * rnd(i + j), -0.35 * s, fadeBird)
      }
      path(c, line, j % 3 ? hot : gold, j % 3 ? 1 : 1.5, fadeBird * 0.25)
    }
  }
  star(c, 0, -width * 0.036, 75, fadeBird)
  c.restore()
  drift(c, phase, 268, 512, -136, 0, 19, spin * 0.44)
  c.save()
  c.translate(0, 186)
  c.scale(1, 0.19)
  seal(c, 353 * open, -spin * t * 1.25, 18, f * 0.85)
  c.restore()
}
export function arrival(c: Pen, t: number, width: number, height: number) {
  const l = width / 2,
    h = height / 2
  c.save()
  c.globalAlpha *= fade(t, 0.075, 0.57)
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, s)
    const curve = (v: number, j = 0): Position => [
      -l + v * l * 1.52,
      -h +
        h * (0.35 + 0.26 * v + 0.134 * sin(v * 5 + j * 0.013) + 0.065 * sin(v * 14 + j * 0.025)) +
        0.34 * j
    ]
    for (let k = 0; k < 10; k++) {
      const line: Position[] = []
      for (let j = 0; j <= 85; j++) line.push(curve((j / 85) * ease(t * 1.65), k * 2))
      path(c, line, k % 4 ? hot : cream, k % 4 ? 1.8 : 1, 0.67)
    }
    for (let i = 0; i < 23; i++) {
      const u = clamp((t - 0.017 * i) * 4),
        v = (i + 1) / 23,
        [x, y] = curve(v)
      if (!u) continue
      const q = i % 2 ? -1 : 1,
        dx = 34 + rnd(i) * 60,
        dy = q * (29 + rnd(i + 95) * 78),
        a = x + dx * u,
        b = y + dy * u
      fireline(
        c,
        [
          [x, y],
          [x + dx * 0.6 * u, y + dy * u * 0.28],
          [a, b]
        ],
        1,
        0.84
      )
      sprite(c, 'petal', x + dx * 0.43 * u, y + dy * 0.4 * u, 26 * u, i * 0.48, 1)
      sprite(c, 'petal', x + dx * 0.2 * u, y + dy * 0.27 * u, 22 * u, i * 0.58, 1)
      sprite(c, 'blossom', a, b, (37 + 61 * rnd(i + 39)) * ease(u), i + u * 0.6, 1)
      star(c, a, b, 28, 1)
      if (i % 3 === 0)
        sprite(c, 'butterfly', a + 17 + u * 69, b + dy * 0.54, 49 * ease(u), 0.32 * q, u * 0.9)
    }
    c.restore()
  }
  c.restore()
  for (let i = 0; i < 111; i++) {
    const j = i % 2 ? 1 : -1,
      u = clamp(t * 1.37 - rnd(i) * 0.46),
      x = j * (l - u * l * 2.25),
      y = h * (rnd(i + 8) * 1.85 - 0.98) + 84 * sin(u * 6 + i)
    if (i % 3 === 0) sprite(c, 'petal', x, y, 9 + rnd(i + 51) * 36, u * 5 + i, fade(u))
    else spark(c, x, y, 1.5, i, fade(u))
  }
}
export function departure(c: Pen, t: number, width: number, height: number) {
  const w = width,
    h = height,
    shrink = smooth(t * 1.39)
  c.save()
  c.globalAlpha *= fade(t, 0.1, 0.7)
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7 - t * 2.4
    stream(c, a, 1, 13, (1 - shrink) * 410 + 26, 1.5)
  }
  c.restore()
  for (let i = 0; i < 177; i++) {
    const v = clamp(t * 1.59 - 0.29 * rnd(i)),
      r = (1 - v) ** 1.44
    const a = i * 2.4 + 3.4 * v,
      d = (0.31 + 0.52 * rnd(i + 27)) * r
    const x = w * d * cos(a),
      y = h * d * sin(a)
    if (i % 4 === 0) sprite(c, 'petal', x, y, 15 + 32 * rnd(i + 9), a - 1, fade(v, 0.12, 0.67))
    else spark(c, x, y, 1 + rnd(i + 2), a, fade(v), 3)
  }
  const end = ease((t - 0.64) / 0.36)
  sprite(c, 'blossom', 0, -end * 91, 112 * fade(t, 0.46, 0.66), 1.5 * shrink, fade(t, 0.13, 0.7))
  star(c, 0, -end * 91, 32 + 148 * shrink ** 3, fade(t, 0.3, 0.64))
  if (t > 0.64) drift(c, (t - 0.64) / 0.36, 55, 119, -158)
}
export function wind(c: Pen, t: number, sign: number, width: number, height: number) {
  for (let i = 0; i < 123; i++) {
    const u = clamp((t - 0.21 * rnd(i)) * 1.31),
      depth = rnd(i + 46),
      x = (rnd(i + 23) - 0.44) * width - 145 * u + 61 * sin(u * 7 + i)
    const y = sign * ((u - 0.5) * height * (1 + depth * 0.8) + 74 * cos(u * 3 + i))
    if (i % 4) sprite(c, 'petal', x, y, 10 + depth ** 3 * 57, u * 5 + i, fade(u, 0.12, 0.59) * 0.91)
    else spark(c, x, y, 1.4, 1.88, fade(u), 5)
  }
}
export function dwell(c: Pen, t: number) {
  const v = ease(t * 1.92),
    a = fade(t, 0.16, 0.68)
  const x = (1 - v) * -190 + 48,
    y = -(1 - v) * 135 - 41 - 16 * sin(t * 8)
  c.save()
  c.globalAlpha *= a
  fireline(
    c,
    [
      [-109, 51],
      [-66, 15],
      [-32, 10],
      [5, -2],
      [49, -7]
    ],
    1.7
  )
  sprite(c, 'blossom', 0, 0, 74 * v, t * 0.23)
  sprite(c, 'blossom', -65, 10, 41 * v, t * 0.27)
  sprite(c, 'butterfly', x, y, 115 + 10 * sin(t * 26), 0.32 - 0.55 * v)
  star(c, x, y, 32)
  drift(c, t, 47, 119, -74)
  c.restore()
}
export function combo(c: Pen, t: number, n: number) {
  c.save()
  c.globalAlpha *= fade(t, 0.061, 0.54)
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n - PI / 2 + 0.32 * t,
      v = clamp(t * 4 - i * 0.15),
      r = (n === 5 ? 155 : 96) * ease(v)
    sprite(
      c,
      n === 3 ? 'blossom' : 'feather',
      r * cos(a),
      r * sin(a),
      143 * ease(v),
      n === 3 ? a + PI / 2 : a + 0.8
    )
    if (v) star(c, 0.73 * r * cos(a), 0.73 * r * sin(a), 31)
  }
  if (n === 5) {
    seal(c, 125 * ease(t * 4), t, 10)
    sprite(c, 'blossom', 0, 0, 112, 0)
  }
  star(c, 0, 0, 98)
  c.restore()
  drift(c, t, 112, 289, 33, 3, 13, 0.85)
}
export function ribbon(
  c: Pen,
  list: readonly Point[],
  seconds: number,
  strong = false,
  scale = 1,
  opacity = 1
) {
  if (list.length < 2) return
  const n = list.length
  for (let k = 0; k < (strong ? 12 : 4); k++) {
    const v: Position[] = []
    for (let i = 0; i < n; i++) {
      const u = i / n,
        p = list[i],
        p0 = list[max(0, i - 1)],
        p1 = list[min(n - 1, i + 1)]
      const a = atan2(p1.y - p0.y, p1.x - p0.x) + PI / 2
      const amp = sin(u * PI) * scale * (strong ? 28 : 10)
      const d = amp * (cos(u * 9 + seconds * 5 + k * 0.084) + k / (strong ? 7 : 3) - 0.5)
      v.push([p.x + cos(a) * d, p.y + sin(a) * d])
    }
    path(
      c,
      v,
      k % 4 === 0 ? gold : k % 3 === 0 ? hot : red,
      (strong ? 1.8 : 1) * max(0.7, scale),
      opacity * (k % 3 ? 0.48 : 0.88)
    )
  }
  fireline(
    c,
    list.map((p) => [p.x, p.y]),
    strong ? 2.4 : 1.2,
    opacity * 0.89
  )
  const end = list[list.length - 1]
  star(c, end.x, end.y, 39 * scale, opacity)
  for (let i = 0; i < n; i++) {
    const p = list[i],
      u = i / n,
      v = 1 - u
    const x = p.x + v * 53 * (rnd(i + 19) - 0.5),
      y = p.y + sin(i * 139) * v * 74 - 21 * v
    if (i % 8 === 2)
      sprite(
        c,
        'petal',
        x,
        y,
        scale * (strong ? 35 : 26),
        i + seconds * 1.8,
        (0.5 + u * 0.5) * opacity
      )
    else spark(c, x, y, 1.4 * scale, 2.1, opacity * u)
  }
}
