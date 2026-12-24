import { coordinates, dot, ease, fill, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function ball(c: Pen, stars: number, size: number) {
  dot(c, 0, 0, size, '#dc5105')
  dot(c, 0, -size * 0.07, size * 0.92, '#ffb215')
  dot(c, -0.45 * size, -0.56 * size, 0.17 * size, '#fff8b8')
  for (let i = 0; i < stars; i++) {
    c.save()
    const angle = i * turn / stars + Math.PI / 4
    if (stars > 1) c.translate(0.48 * size * Math.cos(angle), 0.48 * size * Math.sin(angle))
    const scale = size / (stars > 4 ? 28 : 20)
    c.scale(scale, scale)
    fill(c, '#b82209', 'M0 -6L1.4 -2L6 -2L2.4 1L3.5 5L0 2.6L-3.5 5L-2.4 1L-6 -2L-1.4 -2Z')
    c.restore()
  }
}

function aura(c: Pen, t: number, full: boolean) {
  const power = ease(t / 0.34)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side * power, 1)
    for (let i = 0; i < (full ? 18 : 10); i++) {
      const p = (t * 1.8 + i * 0.618 + side * 0.13 + 1) % 1
      const x = 26 + 8 * Math.sin(p * Math.PI) + (i % 6) * 2.8
      const h = (24 + 19 * Math.sin(i * 43 + t * 8)) * power
      const y = 55 - 85 * p
      c.beginPath()
      c.moveTo(x - 4, y)
      c.quadraticCurveTo(x + 3, y - h * 0.35, x + 8, y - h)
      c.lineTo(x + 8, y - h * 0.4)
      c.lineTo(x + 12, y - h * 0.7)
      c.lineTo(x + 4, y)
      c.fillStyle = i % 2 ? '#fff493c7' : '#ff9e0eb0'
      c.fill()
    }
    c.restore()
  }
  for (const side of [-1, 1]) {
    c.beginPath()
    for (let i = 0; i < 12; i++) {
      const dx = 7 * Math.sin(29 * i + Math.floor(t * 14))
      c.lineTo((35 + dx + 11 * Math.sin(i * 0.36)) * side * power, 43 - i * 8)
    }
    trace(c, '#165bb8', 2.1)
    trace(c, '#fffec2', 1)
  }
}

export function kiSurge(c: Pen, f: Frame) {
  const { kind, slot, t, full } = f
  const point = coordinates(c, f)
  if (kind === 'context') {
    c.rotate(-2 + ease(t) * 2)
    ball(c, 4, 28 * ease(t * 3))
    return
  }
  if (kind === 'double') {
    for (let i = 1; i <= 7; i++) {
      const a = i * turn / 7 + t * 2.2
      const d = (1 - ease((t - 0.4) * 2.3)) * 32
      c.save()
      c.translate(d * Math.cos(a), d * Math.sin(a))
      ball(c, i, 9)
      c.restore()
    }
    wash(c, 0, 0, 42 * ease((t - 0.36) * 2), '#ffdc25')
    return
  }
  if (kind === 'hover') {
    c.rotate(0.3)
    fill(c, '#e5740a', 'M-3 -19H8L1 -4H9L-8 17L-4 1H-12Z')
    return
  }
  if (kind === 'save') {
    c.beginPath()
    c.moveTo(-320, -4)
    c.lineTo(0, 0)
    trace(c, '#00a7e8', 18)
    trace(c, '#cffcff', 9)
    wash(c, 0, 0, 48, '#1aaafb')
    dot(c, 0, 0, 15, '#f6ffff')
    return
  }
  if (kind === 'scene') c.translate(135 + point.x * 0.35, 54)
  if (kind === 'scene' && slot === 1) {
    aura(c, t, full)
  } else if (kind === 'scene' && slot === 3) {
    const travel = 110 * ease((t - 0.32) / 0.55)
    c.rotate(-0.47)
    c.beginPath()
    c.moveTo(54, 0)
    c.lineTo(54 - travel, 0)
    trace(c, '#ac27ee', 7)
    trace(c, '#ffebff', 2)
    wash(c, 54 - travel, 0, 22, '#ce34ef')
  } else if (kind === 'scene' && slot === 4) {
    for (let i = 0; i < (full ? 41 : 18); i++) {
      const phase = (1 - t) ** 2
      dot(c, 115 * Math.sin(i * 9.1 + t) * phase, (19 + i * 2) * phase, 2.1, '#39dafe')
    }
    const r = 2 + unit(t / 0.68) * 32
    wash(c, 0, 0, r * 1.65, '#0088fa')
    dot(c, 0, 0, r, '#97f1ff')
    dot(c, -1, -3, r * 0.84, '#edffff')
  } else if (kind === 'scene' && slot === 5) {
    for (let i = 0; i < 9; i++) {
      c.rotate(turn / 9)
      c.beginPath()
      for (let j = 0; j < 9; j++) c.lineTo(ease(t) * j * 11, 6 * Math.sin(j * 7.1 + i))
      trace(c, '#bb340c', 3.5)
      trace(c, '#ffeb64', 1.4)
    }
  } else if (kind === 'reward' || slot === 2) {
    for (let i = 1; i <= 7; i++) {
      c.save()
      const angle = turn * i / 7 + ease(t) * 2
      const r = ease(t / 0.55) * 33
      c.translate(Math.cos(angle) * r, Math.sin(angle) * r)
      ball(c, i, 8.4)
      c.restore()
    }
  } else {
    c.translate(0, -13 * Math.sin(t * Math.PI))
    ball(c, 4, 6 + ease(t * 3) * 10)
  }
}
