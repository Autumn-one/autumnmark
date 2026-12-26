import { coordinates, dot, ease, fill, trace, turn, unit, wash, type Frame, type Pen } from './ink'
import { surgeOnCover } from '../namek/cover'
import { ion, zap } from '../namek/plasma'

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

export function kiSurge(c: Pen, f: Frame) {
  const { kind, slot, t, full } = f
  if (kind === 'scene' && (slot === 1 || slot === 5)) {
    surgeOnCover(c, f)
    return
  }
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
    zap(c, -19, 13, 0, 0, 1.8, Math.floor(t * 6), 1)
    ion(c, 0, 0, 0.72, true)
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
  if (kind === 'scene' && slot === 3) {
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
