import { cos, dot, ease, sin, turn, unit, wash, type Design, type Phase } from '../designs/motion'
import { trace, type Frame, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { imprint } from './art'

const pearl = '#efeaff'
const blue = '#8fe6ff'
const lilac = '#c2aaff'

function spark(c: Pen, x: number, y: number, r: number, color = blue) {
  wash(c, x, y, 5 * r, color + '77')
  dot(c, x, y, r, pearl)
}

function ripple(c: Pen, r: number, color: string, angle = 0) {
  c.beginPath()
  c.ellipse(0, 0, r, r * 0.34, angle, 0, turn)
  trace(c, color, 0.54)
}

function wheel(c: Pen, angle: number, r: number) {
  c.save()
  c.rotate(angle)
  c.scale(r / 40, r / 40)
  wash(c, 0, 0, 44, '#4668ea75')
  for (const radius of [14, 24, 39]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, turn)
    trace(c, '#98cdffbd', 0.56)
  }
  for (const trigram of [7, 3, 5, 1, 0, 4, 2, 6]) {
    c.rotate(turn / 8)
    c.fillStyle = blue
    for (let j = 0; j < 3; j++) {
      const y = 27 + 3.35 * j
      if (trigram & (1 << j)) c.fillRect(-8, y, 16, 1.8)
      else {
        c.fillRect(-8, y, 6.6, 1.8)
        c.fillRect(1.4, y, 6.6, 1.8)
      }
    }
    spark(c, 0, 20, 1)
  }
  c.restore()
}

function impact(c: Pen, t: number) {
  const f = ease(t)
  imprint(c, 'tap', 73 + 23 * f, -4, -2.4)
  for (const delay of [0, 0.18]) ripple(c, 2 + 38 * ease(t - delay), blue, -0.38)
  spark(c, 0, 0, 1 + 4 * (1 - t))
}

function veins(c: Pen, t: number, phase: number) {
  imprint(c, 'veins', 95 * ease(t * 2))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = 43 * unit(t * 2 - i * 0.22)
      spark(c, side * x, (i % 2 ? -1 : 1) * (x * 0.19 + sin(x / 6 + i) * x * 0.1), 0.75, lilac)
    }
  }
  spark(c, 0, 0, 2.3 + sin(phase) * 0.6, lilac)
}

function strike(c: Pen, t: number, reach: number) {
  const distance = (1 - ease(t * 2.6)) * 25 + 10 * unit((t - 0.72) * 4)
  for (const side of [-1, 1]) {
    imprint(c, side < 0 ? 'left' : 'right', reach, side * (reach / 2 + distance), 0)
  }
  if (t < 0.23) return
  const hit = unit((t - 0.23) / 0.77)
  spark(c, 0, 0, 9 * (1 - hit) + 0.3)
  ripple(c, ease(hit) * 44, blue, -0.21)
  for (let i = 0; i < 28; i++) {
    const angle = i * 2.4
    const r = ease(hit) * (18 + i % 5 * 6)
    c.beginPath()
    c.moveTo(r * 0.82 * cos(angle), r * 0.82 * sin(angle))
    c.lineTo(r * cos(angle), r * sin(angle))
    trace(c, i % 2 ? blue : lilac, 0.32)
  }
}

export function lionReaction(c: Pen, frame: Frame) {
  const { t, width, height, kind } = frame
  const cover = kind === 'scene'
  const scale = cover ? Math.min(width / 300, height / 110) : Math.min(width, height) / 100
  c.translate(cover ? width * 0.23 : width / 2, cover ? height * 0.74 : height / 2)
  c.scale(scale, scale)
  if (kind === 'context') veins(c, t, 8 * t)
  else if (kind === 'double') {
    impact(c, t)
    c.rotate(-1.4)
    impact(c, unit((t - 0.15) / 0.85))
  } else if (cover) {
    c.scale(0.86, 0.86)
    strike(c, t, 37)
  } else if (kind === 'reward' || kind === 'save') {
    wheel(c, 1.4 * ease(t), 28)
    imprint(c, 'charge', 84)
    spark(c, 0, 0, 2)
  } else impact(c, t)
}

export function moonWriting(c: Pen, kind: 'open' | 'leave' | 'type', t: number, width: number, height: number) {
  c.translate(width / 2, height / 2)
  if (kind === 'type') {
    spark(c, 0, -12 * ease(t), 2)
    ripple(c, 13 * ease(t), lilac, -0.3)
    return
  }
  const open = kind === 'open'
  const f = open ? ease(t) : 1 - ease(t)
  for (let i = 0; i < 40; i++) {
    const x = (i % 2 ? 1 : -1) * (0.02 + i / 86) * width * f
    const y = (open ? 0 : -0.36 + f * 0.35) * height + sin(i * 24 + t * 5) * height * 0.42 * f
    if (open && Math.abs(x) < width * 0.32) continue
    spark(c, x, y, 0.8 + i % 4 * 0.56, i % 3 ? blue : lilac)
  }
}

export function stream(c: Pen, points: readonly Point[], seconds: number) {
  if (points.length < 2) return
  c.save()
  c.lineCap = 'round'
  for (const side of [-1, 1]) {
    let last = points[0]
    for (let i = 1; i < points.length; i++) {
      const p = points[i]
      const prev = points[i - 1]
      const f = i / (points.length - 1)
      const angle = Math.atan2(p.y - prev.y, p.x - prev.x)
      const offset = side * sin(f * turn + seconds * 6) * 7 * sin(f * Math.PI)
      const x = p.x - sin(angle) * offset
      const y = p.y + cos(angle) * offset
      c.beginPath()
      c.moveTo(last.x, last.y)
      c.lineTo(x, y)
      trace(c, side > 0 ? '#589cff66' : '#8269fc66', 5 * f)
      trace(c, side > 0 ? blue : lilac, 1.7 * f)
      if ((i + side) % 7 === 0) spark(c, x, y + side * 8, 1.2)
      last = { x, y }
    }
  }
  const tip = points[points.length - 1]
  spark(c, tip.x, tip.y, 2)
  c.restore()
}

function edge(c: Pen, t: number, sign: number) {
  const progress = ease(t)
  for (const side of [-1, 1]) {
    c.beginPath()
    for (let j = 0; j <= 32; j++) {
      const f = j / 32
      const x = sign * (88 * progress * f - 43)
      const y = side * sin(f * turn + t * 5) * 6
      c.lineTo(x, y)
      if (j === 32) {
        trace(c, side > 0 ? blue : lilac, 1.1)
        spark(c, x, y, 1.3)
      }
    }
  }
}

function wind(c: Pen, f: Phase) {
  const x = 30 * ease(f.t) - 19
  imprint(c, 'wind', 73, x, 0)
  c.translate(x, 0)
  for (let i = 0; i < 3; i++) {
    const u = (f.t * 1.8 + i / 3) % 1
    c.save()
    c.translate(u * 60 - 30, 0)
    ripple(c, 2 + 17 * u, blue, Math.PI / 2)
    c.restore()
  }
}

export const moonLions: Design = {
  charge(c, { t, a }) {
    wheel(c, -a * 0.27, 24 + 20 * t)
    c.rotate(a * 0.88)
    imprint(c, 'charge', 117 + 24 * t)
    spark(c, 0, 0, 2.6 + 2 * t + sin(a * 4.8), lilac)
  },
  release(c, { t, power }) {
    if (power === 1) {
      for (let i = 0; i < 56; i++) {
        const angle = i * 2.4
        const r = 11 + (i % 5) * 2 + ease(t) * 31
        c.beginPath()
        c.moveTo(cos(angle) * r, sin(angle) * r)
        c.lineTo(cos(angle) * (r + 7), sin(angle) * (r + 7))
        trace(c, i % 2 ? blue : lilac, 0.08 + (i % 4) * 0.06)
      }
    } else strike(c, t, 25 + 19 * power)
  },
  circle(c, { t, a }) {
    c.translate(0, 11)
    c.save()
    c.scale(1, 0.27)
    c.globalAlpha *= 0.55
    wheel(c, a * 0.55, 41 * ease(t * 3))
    c.restore()
    const rise = ease(t * 2.8)
    c.scale(1, rise)
    imprint(c, 'dome', 101, 0, -14)
    for (let i = 0; i < 64; i++) {
      const u = (t * 1.5 + i / 64) % 1
      const angle = i * turn / 64 + a * 0.65
      const r = 40 * cos(u * 1.57)
      const altitude = -33 * sin(u * 1.57)
      spark(c, r * cos(angle), r * 0.32 * sin(angle) + altitude, 0.39 + 0.19 * sin(i))
    }
  },
  middle: wind,
  flick(c, f) {
    c.translate(-8, 0)
    c.scale(0.86, 0.65)
    wind(c, f)
  },
  combo(c, { t, power }) {
    const count = power === 1 ? 8 : 3
    for (let i = 0; i < count; i++) {
      const progress = unit(t * 1.9 - i / count)
      const theta = i * turn / count - 1.6
      const radius = 21 * ease(progress)
      spark(c, radius * cos(theta), radius * sin(theta), 1.9)
      ripple(c, radius, i % 2 ? lilac : blue, theta)
    }
    if (count === 8) wheel(c, t, 39)
  },
  wheel(c, { a, power }) {
    wheel(c, a, 19 + power * 10)
    spark(c, 0, 0, 1.8)
  },
  stroke(c, { a }) {
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(0, side * 2)
      c.quadraticCurveTo(16, sin(a) * side * 6, 32, side * 2)
      trace(c, side > 0 ? blue : lilac, 1.2)
    }
  },
  arrival: (c, { t }) => edge(c, t, 1),
  departure: (c, { t }) => edge(c, t, -1),
  dwell: (c, { t, a }) => veins(c, t, a),
  selection(c, { firstInRow, lastInRow }) {
    c.fillStyle = '#9382edab'
    c.fillRect(-20, -10, 40, 20)
    c.fillStyle = '#bcb8ff99'
    c.fillRect(-20, 8, 40, 0.9)
    if (firstInRow !== false) spark(c, -18, -7, 1.6, lilac)
    if (lastInRow !== false) spark(c, 18, 7, 1.6)
  }
}
