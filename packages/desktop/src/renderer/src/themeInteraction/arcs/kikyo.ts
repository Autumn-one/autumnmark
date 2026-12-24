import { coordinates, dot, ease, fill, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function flower(c: Pen, t: number, size: number) {
  c.save()
  const r = size * ease(t / 0.55)
  c.scale(r, r)
  c.rotate(0.65 * t)
  for (let i = 0; i < 5; i++) {
    c.rotate(turn / 5)
    const petal = 'M0 1Q-15 -10 0 -27Q15 -10 0 1'
    fill(c, i % 2 ? '#8065bf' : '#907ada', petal)
    stroke(c, '#eee3ff', 0.88, petal)
    stroke(c, '#decfff', 0.9, 'M0 0V-17')
    dot(c, 0, -5, 1.4, '#fff39f')
  }
  dot(c, 0, 0, 2.8, '#fffaca')
  c.restore()
}

function soul(c: Pen, t: number, phase: number) {
  const x = (s: number) => 18 * Math.sin(s * 6 + phase)
  c.beginPath()
  for (let i = 0; i < 36; i++) {
    const p = t - i * 0.008
    c.lineTo(x(p), 53 - p * 111)
  }
  trace(c, '#5bc7d78a', 2.5)
  trace(c, '#cdfffbcc', 0.72)
  const y = 53 - t * 111
  wash(c, x(t), y, 11, '#69fff0')
  dot(c, x(t), y, 2.7, '#fffdda')
}

function arrow(c: Pen, t: number, length: number) {
  c.translate(length * (ease(t / 0.9) - 0.55), 0)
  c.beginPath()
  c.moveTo(-length * t, 0)
  c.lineTo(0, 0)
  trace(c, '#b291fc8c', 6)
  trace(c, '#fff9fc', 1.1)
  stroke(c, '#f8dea7', 1.6, 'M-45 0H3')
  fill(c, '#fcf8ff', 'M5 0L-6 -4L-4 0L-6 4ZM-45 0L-51 -5H-40L-33 0L-40 5H-51Z')
  wash(c, 4, 0, 9, '#ecb5ff')
}

export function spiritArrow(c: Pen, f: Frame) {
  const { kind, t, slot, full } = f
  const point = coordinates(c, f)
  if (kind === 'context') {
    for (let i = 0; i < 4; i++) {
      c.rotate(turn / 4)
      soul(c, t * 0.74 + 0.12, i * 2)
    }
    return
  }
  if (kind === 'double') {
    flower(c, t, 1.14)
    for (let i = 0; i < 3; i++) {
      c.save()
      c.rotate(-0.72 + i * 0.36)
      c.scale(0.7, 0.7)
      arrow(c, t, 114)
      c.restore()
    }
    return
  }
  if (kind === 'save') {
    c.scale(1.4, 1.4)
    arrow(c, t, 130)
    return
  }
  if (kind === 'hover') {
    c.scale(0.65, 0.65)
    soul(c, t, 0)
    return
  }
  if (kind !== 'scene') {
    flower(c, t, kind === 'reward' ? 1.32 : 0.86)
    return
  }
  if (slot === 3) {
    c.translate(182, 51)
    c.rotate(-0.35)
    arrow(c, t, 228)
    return
  }
  if (slot === 5) {
    for (let i = 0; i < (full ? 8 : 5); i++) {
      c.save()
      c.translate(113 + i * (full ? 23 : 36), 82 - 13 * (i % 2))
      flower(c, unit(t * 1.6 - 0.12 * i), 0.72)
      c.restore()
    }
    return
  }
  c.translate(point.x, 50)
  if (slot === 4) {
    c.rotate(0.84)
    stroke(c, '#de5344', 2.4, 'M-96 4Q-38 -33 2 1T93 -6')
  }
  for (let i = -2; i <= (full ? 3 : 1); i++) {
    c.save()
    c.translate(i * (slot === 2 ? 26 : 15), 0)
    soul(c, t * 1.35 - 0.12 * (i + 2), i * 1.42)
    c.restore()
  }
  if (slot === 1) {
    c.translate(0, 20 - 27 * t)
    flower(c, t, 0.9)
  }
}
