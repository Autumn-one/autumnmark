import { ease, unit, type Frame, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import { gold, ivory, noise, palette, rose, ruby } from './art'

export const geass: Design = {
  charge(c, { power }) {
    const { group, charge } = palette(c)
    group(0, 0.38, () => charge(power))
  },
  release(c, { t, power }) {
    const { group, release } = palette(c)
    group(0, 0.28, () => release(t, power))
  },
  middle(c, { t }) {
    const { group, board } = palette(c)
    group(0, 0.31, () => board(t, false))
  },
  combo(c, { t, power }) {
    const { group, board } = palette(c)
    group(0, 0.22 + power * 0.065, () => board(t, true))
  },
  circle(c, { t, a }) {
    const { group, rosette, burst } = palette(c)
    group(0, 0.38, () => {
      rosette(t, Math.sign(a))
      burst(t, 36, 152, rose)
    })
  },
  arrival(c, { t }) {
    const { group, gate } = palette(c)
    group(0, 0.3, () => gate(t, true))
  },
  departure(c, { t }) {
    const { group, gate } = palette(c)
    group(0, 0.3, () => gate(t, false))
  },
  dwell(c, { a }) {
    const { group, orbit } = palette(c)
    group(0, 0.32, () => orbit(a * 0.12))
  },
  wheel(c, { t, power }) {
    const { poly, gem, step } = palette(c)
    for (let i = -2; i <= 2; i++) {
      const offset = i + t
      step(
        offset * 13,
        0,
        -Math.PI / 2,
        0.32,
        0.32,
        (1 - Math.abs(offset) / 3) * (0.65 + power * 0.35),
        () => {
          poly(
            [
              [-104, -23],
              [0, 13],
              [104, -23],
              [0, 21]
            ],
            i === 0 ? rose : '#d8b98399',
            gold
          )
          gem(0, 18, i ? 4 : 7, ruby, gold)
          for (const side of [-1, 1]) {
            for (let k = 0; k < 4; k++) gem(side * (44 + k * 18), -k * 6, 2.6, gold, null, 1)
          }
        }
      )
    }
  },
  flick(c, { t }) {
    const { group, lance } = palette(c)
    group(0, 0.3, () => lance(t))
  },
  stroke(c, { i, power }) {
    const { line, gem } = palette(c)
    c.globalAlpha *= power
    line(0, 0, 32, 0, rose, 3)
    line(0, 0, 32, 0, ivory, 1)
    if (i % 4 === 0) gem(0, 0, 4, ruby, gold, 1)
  },
  selection(c, { t, firstInRow, lastInRow }) {
    const { line, gem, spark } = palette(c)
    c.fillStyle = '#a52451cc'
    c.fillRect(-20, -10, 40, 20)
    for (const y of [-10, 10]) line(-20, y, -20 + 40 * ease(t), y, gold, 0.9)
    for (const side of [-1, 1]) {
      if (!(side < 0 ? firstInRow : lastInRow)) continue
      line(18 * side, -10, 18 * side, 10, gold)
      gem(17 * side, 0, 3, ruby, gold)
      spark(17 * side, 0, 8, ivory, t * 0.8)
    }
  }
}

export function commandTrail(c: Pen, points: Point[]) {
  const { layer, line, gem, spark } = palette(c)
  const tip = points.at(-1)
  if (tip) spark(tip.x, tip.y, 5, gold)
  let span = 0
  for (let i = 1; i < points.length; i++) {
    const { x, y } = points[i]
    const from = points[i - 1]
    const distance = Math.hypot(x - from.x, y - from.y)
    if (distance > 126) continue
    span += distance
    layer(i / points.length, () => {
      line(from.x, from.y, x, y, rose, 1.8)
      line(from.x, from.y + 2, x, y + 2, gold, 0.6)
      if (span >= 18) {
        gem(x, y, 3, i % 2 ? rose : gold, ivory)
        spark(x - 7, y - 9, 4, gold)
        span = 0
      }
    })
  }
}

export function quill(c: Pen, t: number, width: number, height: number) {
  const { feather, gem, spark, burst } = palette(c)
  c.translate(width / 2, height / 2)
  c.scale(0.39, 0.39)
  feather(21, -35 - t * 15, 0.65, 1.3, 1)
  for (let i = 0; i < 7; i++) gem(-i * 11, 12 + Math.sin(i) * 2, 4 - i * 0.39, i % 2 ? gold : rose)
  spark(-5, 8, 13, ivory)
  burst(t, 12, 60, rose)
}

export function turnBoard(c: Pen, opening: boolean, width: number, height: number, t: number) {
  const { step, gate, petal, spark } = palette(c)
  const size = Math.min(width / 332, height / 225)
  step(width / 2, height / 2, 0, size, size, 0.9, () => gate(t, opening))
  if (!opening) return
  for (let i = 0; i < 9; i++) {
    const x = (0.5 + 0.37 * Math.cos(t * 3 + i)) * width
    const y = (noise(i * 2.1) + t * 0.95 - 0.44) * height
    petal(x, y, i + t * 6, 0.43 + noise(i) * 0.48, 0.86)
    spark(x, y + 17, 4, gold, t)
  }
}

export function requiem(c: Pen, frame: Frame) {
  const { t, width, height, kind, full } = frame
  const { group, line, eye, shield, spark, burst, bird, petal, rosette } = palette(c)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (kind === 'scene') {
    const size = Math.min(1.35, height / 275)
    for (let i = 0; i < (full ? 25 : 13); i++) {
      const x = (i % 2 ? 0.96 : 0.04) * width + Math.cos(t * 4 + i) * width * 0.09
      const y = (((noise(i) + t * 0.89) % 1.25) - 0.1) * height
      petal(x, y, noise(i) * 8 + t * 6, (0.56 + noise(i + 2)) * size, 0.94)
      spark(x, y + 24, 6 * size, gold, t)
    }
    return
  }
  if (kind === 'save') {
    const x = ease(t) * width
    line(0, 18, x, 18, gold)
    spark(x, 18, 15, ivory, t)
    return
  }
  c.translate(width / 2, height / 2)
  group(0, Math.min(width, height) / 316, () => {
    if (kind === 'context') shield(t)
    else if (kind === 'double') rosette(t, 1)
    else if (kind === 'reward') {
      bird(1.4)
      burst(t, 30, 134, gold)
    } else {
      eye(t)
      burst(t, 23, 135, rose)
    }
  })
}

export function drawRoses(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number
) {
  c.clearRect(0, 0, width, height)
  const { petal, spark } = palette(c)
  const size = height / 300
  const color = [gold, rose, '#dcc4ff', ivory, '#ff758b'][slot - 1] ?? gold
  for (let i = 0; i < (full ? 19 : 10); i++) {
    const u = (seconds * (0.04 + noise(i) * 0.04) + noise(i + slot)) % 1
    const y = (u * 1.14 - 0.07) * height
    const edge = (0.026 + Math.sin(i * 4 + u * 6) * 0.019) * Math.min(width, 980)
    const x = i % 2 ? width - edge : edge
    const opacity = Math.sin(Math.PI * u) * (full ? 0.86 : 0.52)
    if (i % 3 === 0) petal(x, y, u * 11 + i, size * (0.36 + noise(i) * 0.38), opacity)
    else {
      c.save()
      c.globalAlpha = unit(opacity * (0.6 + Math.sin(i + seconds * 2) * 0.4))
      spark(x, y, size * (3 + noise(i) * 6), color)
      c.restore()
    }
  }
}
