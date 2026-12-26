import { burn } from '../marineford/fire'
import { chains, cinders, sparks } from '../marineford/embers'
import { jet, shock } from '../marineford/gestures'
import { coordinates, ease, fill, stroke, trace, unit, type Frame, type Pen } from './ink'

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
    chains(c, t, ease(t * 6))
    c.restore()
    c.translate(0, -9)
    const flare = ease(t * 4)
    burn(c, 'plume', t * 1.48, 79 * flare, 87 * flare, 1.1 - t ** 2)
    c.translate(0, 17)
    sparks(c, unit((t - 0.15) / 0.85), 47, full ? 76 : 38)
    cinders(c, t * 1.48, 44, 56, full ? 35 : 18)
    return
  }
  if (kind === 'double') {
    shock(c, t * 1.2, t, 55)
    sparks(c, t, 46, full ? 56 : 28)
    c.scale(0.42, 0.62)
    tide(c, t, full)
    return
  }
  if (kind === 'hover') {
    burn(c, 'plume', t, 34, 48, 1 - t)
    return
  }
  if (kind === 'save') {
    c.rotate(-0.06)
    stroke(c, '#24759b', 3, 'M-210 21Q-80 16 0 30T98 26')
    fill(c, '#cd4727', 'M-37 6H33L20 24H-19ZM-2 -34V0H-31Z')
    fill(c, '#ffbc40', 'M3 -28V0H28Z')
    return
  }
  if (kind !== 'scene') {
    const size = (kind === 'reward' ? 65 : 43) * ease(6 * t)
    c.save()
    c.translate(0, -0.19 * size)
    burn(c, 'plume', t, size * 0.9, size, 1.02 - t * t)
    c.restore()
    sparks(c, t, size * 0.71, full ? 32 : 16)
    return
  }
  const span = (100 * f.width) / f.height
  c.translate(Math.min(span * 0.79, Math.max(span * 0.58, point.x)), 57)
  const release = ease(t / 0.42)
  if (slot === 3) {
    tide(c, t, full)
  } else if (slot === 4) {
    c.rotate(t * 0.6 - 0.36)
    const remaining = 29 * (1 - t)
    c.fillStyle = '#fff3cc'
    c.fillRect(-14, -14, 28, remaining)
    stroke(c, '#9d4a25', 1, 'M-14 0V-14H14V0')
    c.translate(0, remaining - 14)
    cinders(c, t * 1.95, 33, 41, full ? 32 : 16)
    c.translate(0, -7)
    burn(c, 'front', t * 1.95, 41, 31, 1.07 - 0.57 * t ** 3)
  } else if (slot === 5) {
    const brim = 'M-28 5Q-28 14 0 14T28 5Q28 2 16 1Q16 -15 0 -15T-16 1Q-28 2 -28 5Z'
    c.translate(42 * (1 - release), -15 * Math.sin(t * Math.PI))
    c.rotate(t * 0.42 - 0.2)
    fill(c, '#ffcd6c', brim)
    stroke(c, '#88341d', 1, brim)
    stroke(c, '#cb3519', 4, 'M-16 0Q0 5 16 0')
  } else {
    c.save()
    c.scale(1.55, 1.55)
    chains(c, t, ease(t * 6))
    c.restore()
    if (slot === 2) c.rotate(-0.37)
    const reach = 69 * ease(unit((t - 0.14) * 2.9))
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(reach, 0)
      jet(c, 2 + side + t * 1.7, reach * 1.35, 39, 1.13 - t * t)
      c.restore()
    }
    burn(c, 'plume', t * 1.95, 71, 85 * release, 1.18 - t * t)
    sparks(c, unit((t - 0.16) / 0.84), 52, full ? 66 : 30)
  }
}
