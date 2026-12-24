import { coordinates, dot, ease, fill, stroke, trace, turn, type Frame, type Pen } from './ink'

function dial(c: Pen, t: number, radius: number, count: number) {
  c.beginPath()
  c.arc(0, 0, radius, -Math.PI / 2, turn * ease(t / 0.58) - Math.PI / 2)
  trace(c, '#d3cebf', 0.8)
  for (let i = 0; i < count * ease(t / 0.6); i++) {
    c.save()
    c.rotate(i * turn / count)
    c.beginPath()
    c.moveTo(0, -radius + 1)
    c.lineTo(0, -radius + (i % 3 ? 4 : 7))
    trace(c, i === count - 1 ? '#ff5866' : '#fff1d9', 1.5)
    c.restore()
  }
  c.save()
  c.rotate((Math.floor(t * count) / count) * turn)
  c.beginPath()
  c.moveTo(0, 5)
  c.lineTo(0, 8 - radius)
  trace(c, '#ee425d', 1.7)
  dot(c, 0, 0, 2.3, '#fff0df')
  c.restore()
}

function bell(c: Pen, t: number) {
  c.rotate(0.58 * Math.sin(t * 19) * (1 - t))
  fill(c, '#25212699', 'M-16 12Q-10 8 -10 -4A10 10 0 0 1 10 -4Q10 8 16 12Z')
  stroke(c, '#ededdf', 1.4, 'M-16 12Q-10 8 -10 -4A10 10 0 0 1 10 -4Q10 8 16 12ZM-3 -14A3 3 0 1 1 3 -14')
  stroke(c, '#e1455b', 1.1, 'M-11 7H11')
  stroke(c, '#b5aba2', 0.9, 'M-5 -10Q-8 -6 -7 -1M6 -10Q9 -4 7 2')
  dot(c, -4 * Math.sin(t * 19), 14, 2.6, '#ef4554')
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    for (let j = 0; j < 3; j++) {
      const p = (t * 2 + j / 3) % 1
      c.beginPath()
      c.arc(0, 0, 19 + p * 23, -0.46, 0.46)
      trace(c, '#f4e8da', 1.8 * (1 - p))
    }
    c.restore()
  }
}

export function lastBell(c: Pen, f: Frame) {
  const { kind, t, slot } = f
  const point = coordinates(c, f)
  if (kind === 'context') {
    for (let i = 0; i < 12; i++) {
      const x = i * 7 - 39
      const y = 85 * ((t * 1.7 + i * 0.618) % 1) - 45
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x - 3, y + 11)
      trace(c, '#c9cbd8', 1.2)
    }
    c.rotate(-0.22)
    fill(c, '#d32e4e', 'M-36 0Q0 -55 36 0Q24 -6 12 0Q0 -6 -12 0Q-24 -6 -36 0')
    stroke(c, '#f6ecdb', 2.2, 'M0 -31V23Q-5 35 -12 23')
    return
  }
  if (kind === 'double') {
    dial(c, t, 42, 12)
    c.scale(0.78, 0.78)
    bell(c, t)
    return
  }
  if (kind === 'save' || (kind === 'scene' && slot === 5)) {
    if (kind === 'scene') c.translate(85 + 190 * t, 75)
    c.beginPath()
    c.moveTo(-180, 0)
    for (let i = -180; i <= 0; i++) {
      const beat = ((i + 180 + t * 180) % 52) - 32
      const y = Math.abs(beat) < 8 && t < 0.72 ? Math.sin(beat * 0.76) * (8 - Math.abs(beat)) * 2.8 : 0
      c.lineTo(i, y)
    }
    trace(c, '#e54159', 1.9)
    dot(c, 0, 0, 3, '#ff7283')
    return
  }
  if (kind === 'hover') {
    c.rotate(-0.55)
    fill(c, '#e8465a', 'M0 -17Q-13 9 0 9Q13 9 0 -17')
    return
  }
  if (kind === 'scene') c.translate(0.5 * point.x + 84, 50)
  if (kind === 'reward' || (kind === 'scene' && slot === 2)) {
    c.rotate(-0.22 + 0.4 * t)
    fill(c, '#bb1c3d', 'M0 -13C-23 -26 -30 6 -9 20Q0 18 9 20C30 6 23 -26 0 -13')
    stroke(c, '#ede3cc', 1.6, 'M0 -12Q-1 -23 -8 -28M-13 -6Q-17 -2 -15 4')
    return
  }
  if (kind === 'scene' && slot === 4) {
    c.rotate(-0.23)
    for (let i = 0; i < 17; i++) {
      const p = ease((t - i * 0.022) / 0.7)
      c.save()
      c.translate(-46 + i * 5 - p * 24, 24 - p * (30 + 30 * Math.sin(i * 4)))
      c.rotate(i + p * 2)
      fill(c, i % 4 ? '#ddd7e5' : '#dd394d', 'M0 -7Q-7 0 0 12L1 3L4 5Q5 -2 0 -7')
      c.restore()
    }
    return
  }
  if (kind === 'scene' && slot === 1) bell(c, t)
  else dial(c, t, kind === 'scene' ? 41 : 31, 13)
}
