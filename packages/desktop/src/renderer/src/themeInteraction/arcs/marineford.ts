import { coordinates, dot, ease, fill, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function flame(c: Pen, size: number, flicker: number) {
  c.save()
  c.scale(size, size)
  c.rotate(0.18 * Math.sin(flicker))
  fill(c, '#d43113', 'M-1 12C-17 8 -6 -2 -8 -9L-3 -4Q3 -10 1 -18Q9 -11 7 -2L11 -6Q13 11 -1 12')
  fill(c, '#ffa223', 'M0 11Q-9 8 -4 -3L-2 1L4 -10Q11 7 0 11')
  fill(c, '#fff5c4', 'M0 10Q-5 7 2 0Q6 8 0 10')
  c.restore()
}

function chain(c: Pen, t: number) {
  const snap = ease((t - 0.32) / 0.52)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.translate(95 * snap, 28 * snap ** 2)
    c.rotate(snap * 0.32)
    for (let i = 0; i < 7; i++) {
      c.beginPath()
      c.ellipse(i * 12 + 6, 0, 8.6, i % 2 ? 1 : 4.4, -0.05 * i, 0, turn)
      trace(c, '#402b27', 3.3)
      trace(c, i < 2 ? '#ffab39' : '#dab58b', 1.6)
    }
    c.restore()
  }
}

function tide(c: Pen, t: number, full: boolean) {
  c.save()
  c.translate(0, 35 * (1 - t))
  for (let i = 0; i < (full ? 3 : 1); i++) {
    c.translate(-10, 6)
    c.beginPath()
    c.moveTo(-84, 8)
    c.bezierCurveTo(-8, 17, 0, -65 * Math.sin(t * Math.PI), 44, -10)
    c.quadraticCurveTo(13, -22, 18, 3)
    c.quadraticCurveTo(31, 20, 80, 10)
    c.fillStyle = ['#23668fc9', '#189cbeaa', '#72e2f1aa'][i]
    c.fill()
    trace(c, '#eaffff', 2)
  }
  c.restore()
}

export function fireOath(c: Pen, f: Frame) {
  const { kind, t, full, slot } = f
  const point = coordinates(c, f)
  if (kind === 'context') {
    c.save()
    c.rotate(0.36)
    c.scale(0.5, 0.83)
    chain(c, t)
    c.restore()
    flame(c, ease(t * 2.4) * 1.7, 16 * t)
    return
  }
  if (kind === 'double') {
    for (let i = 0; i < 9; i++) {
      c.rotate(turn / 9)
      c.save()
      c.translate(0, -31 * ease(2 * t))
      flame(c, 0.86, 14 * t + i)
      c.restore()
    }
    c.scale(0.42, 0.62)
    tide(c, t, full)
    return
  }
  if (kind === 'hover') {
    flame(c, 0.8 - t * 0.52, t * 8)
    return
  }
  if (kind === 'save') {
    c.rotate(-0.06)
    stroke(c, '#24759b', 3, 'M-210 21Q-80 16 0 30T98 26')
    fill(c, '#cd4727', 'M-37 6H33L20 24H-19ZM-2 -34V0H-31Z')
    fill(c, '#ffbc40', 'M3 -28V0H28Z')
    return
  }
  const scene = kind === 'scene'
  if (scene) c.translate(157 + point.x * 0.22, 61 + point.y * 0.12)
  const release = ease(t / 0.42)
  if (scene && slot === 3) {
    tide(c, t, full)
    return
  }
  if (scene && (slot === 1 || slot === 2)) {
    chain(c, t)
    if (slot === 2) c.rotate(-0.52)
  }
  if (scene && slot === 4) {
    c.save()
    c.rotate(t * 0.6 - 0.36)
    const remaining = 24 * (1 - t)
    c.fillStyle = '#fff3cc'
    c.fillRect(-14, -14, 28, remaining)
    stroke(c, '#9d4a25', 1, 'M-14 0V-14H14V0')
    c.translate(0, remaining - 14)
    for (let i = -2; i <= 2; i++) {
      c.translate(i * 6, 0)
      flame(c, 0.44, t * 20 + i)
      c.translate(-i * 6, 0)
    }
    c.restore()
  } else if (scene && slot === 5) {
    const brim = 'M-28 5Q-28 14 0 14T28 5Q28 2 16 1Q16 -15 0 -15T-16 1Q-28 2 -28 5Z'
    c.translate(42 * (1 - release), -15 * Math.sin(t * Math.PI))
    c.rotate(t * 0.42 - 0.2)
    fill(c, '#ffcd6c', brim)
    stroke(c, '#88341d', 1, brim)
    stroke(c, '#cb3519', 4, 'M-16 0Q0 5 16 0')
  } else {
    const reach = scene ? 79 : 33
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, side)
      const x = reach * (1 - release)
      c.beginPath()
      c.moveTo(x, 0)
      c.bezierCurveTo(x + 20, -27, reach, 26, reach + 12, -17)
      c.bezierCurveTo(reach - 5, 9, x + 20, -34, x, 0)
      c.fillStyle = '#ee4a17'
      c.fill()
      trace(c, '#ffab27', 1.4)
      for (let i = 1; i < (full ? 14 : 8); i++) {
        const d = (i * 0.38 + t * 2.2) % 1
        c.save()
        c.translate(x + reach * d, -3 - 16 * d * Math.sin(i * 10 + t * 3))
        c.rotate(1.12 + d)
        flame(c, (1 - d) * 0.51, t * 12 + i)
        c.restore()
      }
      c.translate(x, 0)
      flame(c, 0.76, t * 19)
      c.restore()
    }
    wash(c, 0, 0, 3 + 26 * release, '#ffd473')
  }
  const scatter = unit((t - 0.31) / 0.69)
  for (let i = 0; i < (full ? 17 : 10); i++) {
    const phase = i * 2.4
    const radius = (scene ? 73 : 35) * scatter
    const x = Math.cos(phase) * radius
    const y = Math.sin(phase) * radius * 0.64 + 12 * scatter ** 2
    dot(c, x, y, 1.9, '#b42815')
    dot(c, x - 0.45, y - 0.5, 0.8, '#ffdfa3')
  }
}
