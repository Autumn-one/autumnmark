import { coordinates, dot, ease, fill, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function blade(c: Pen, scale: number, swing: number) {
  c.save()
  c.scale(scale, scale)
  c.rotate(swing)
  const steel = 'M0 -50L3 -40V-3H-3V-40Z'
  fill(c, '#c9fdff', steel)
  stroke(c, '#2666a7', 1.1, steel)
  stroke(c, '#43beec', 1.1, 'M0 -45V-3')
  stroke(c, '#173f7e', 3.6, 'M0 0V14')
  fill(c, '#158aca', 'M-12 -6L0 -3L12 -6L6 1H-6Z')
  dot(c, 0, -2, 2.1, '#ecfcff')
  c.translate(0, 14)
  c.rotate(-swing * 0.6)
  stroke(c, '#3266ad', 1, 'M0 0Q6 3 4 10M4 10L2 20M4 10L6 20M4 10L4 21')
  dot(c, 4, 10, 1.6, '#10c6ec')
  c.restore()
}

function swordMark(c: Pen, t: number, length: number) {
  const end = length * ease(t / 0.48)
  c.beginPath()
  c.moveTo(-length / 2, 0)
  c.lineTo(end - length / 2, 0)
  trace(c, '#18518e', 2.6)
  trace(c, '#b0fbff', 1.2)
  wash(c, end - length / 2, 0, 13, '#18baff')
}

function ribbon(c: Pen, t: number, radius: number, color: string) {
  const end = turn * ease(t)
  c.beginPath()
  for (let i = 0; i <= 44; i++) {
    const a = end - i * 0.068
    const r = radius - i * 0.35
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.4)
  }
  c.save()
  c.globalAlpha *= 0.24
  trace(c, color, 6.8)
  c.restore()
  trace(c, color, 2.2)
  trace(c, '#ffffff', 0.75)
  wash(c, Math.cos(end) * radius, Math.sin(end) * radius * 0.4, 10, '#53ccff')
}

export function moonBlade(c: Pen, f: Frame) {
  const { t, kind, slot, full } = f
  const point = coordinates(c, f)
  if (kind === 'context') {
    c.rotate(-0.34)
    for (const color of ['#ea77ac', '#3497c4']) {
      c.rotate(Math.PI)
      ribbon(c, t, 38, color)
    }
    dot(c, 0, 0, 9, '#72e4ff')
    return
  }
  if (kind === 'double') {
    c.rotate(ease(t) * Math.PI)
    for (let i = 0; i < 6; i++) {
      c.rotate(turn / 6)
      c.save()
      c.translate(0, -22 * ease(t * 2))
      blade(c, 0.48, 0.36)
      c.restore()
    }
    return
  }
  if (kind === 'hover') {
    c.rotate(0.8 - 1.7 * t)
    swordMark(c, t, 32)
    return
  }
  if (kind === 'save') {
    swordMark(c, t, 188)
    c.translate(40, 0)
    blade(c, 1.05, Math.PI / 2)
    return
  }
  if (kind !== 'scene') {
    c.translate(0, 6)
    c.rotate(-0.28)
    ribbon(c, t, 38, '#227ccb')
    blade(c, kind === 'reward' ? 0.95 : 0.72, -1.6 + ease(t / 0.7) * 2.25)
    return
  }
  if (slot === 2) {
    for (let i = 0; i < 6; i++) {
      const rise = unit(1.6 * t - i * 0.12)
      c.save()
      c.translate(118 + i * 31 + Math.sin(i + t * 4) * 6, 106 - 80 * rise)
      wash(c, 0, 0, 13, '#ffba5c')
      fill(c, '#fa9658', 'M-4 -6H4L5 4L0 6L-5 4Z')
      dot(c, 0, 3, 2.6, '#fff2a4')
      c.restore()
    }
    return
  }
  if (slot === 3) {
    c.translate(182, 78)
    c.rotate(-0.1)
    swordMark(c, t, 179)
    return
  }
  if (slot === 5) {
    for (let i = 0; i < (full ? 14 : 8); i++) {
      c.save()
      c.translate(point.x + 87 * Math.sin(i * 2.4 + t), (t * 123 + i * 47) % 115 - 9)
      c.rotate(i - t * 6)
      fill(c, '#f1a6c1', 'M0 0Q-7 -6 -2 -9L0 -7L2 -9Q7 -6 0 0')
      c.restore()
    }
    return
  }
  c.translate(100 + 0.45 * point.x, 55)
  c.rotate(-0.22)
  if (slot === 1) {
    const size = 14 * ease(t * 3)
    wash(c, -59, -25, size * 2 + 0.01, '#baf9ff')
    dot(c, -59, -25, size, '#eafeff')
    for (let i = 0; i < 5; i++) {
      const p = (t + 0.19 * i) % 1
      c.beginPath()
      c.ellipse(-59, 3 + i * 3, 18 * p, p * 1.8, 0, 0, turn)
      trace(c, '#c4eeff', 1 - p)
    }
  }
  ribbon(c, t, 86, '#318eda')
  if (full) ribbon(c, 1 - t, 72, '#8adcfc')
  if (slot === 4) {
    c.translate(Math.cos(turn * ease(t)) * 40, Math.sin(turn * ease(t)) * 16)
    blade(c, 0.86, Math.PI / 2 + turn * ease(t))
  }
}
