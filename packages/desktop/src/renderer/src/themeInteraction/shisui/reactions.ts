import { ease, fill, dot, stroke, type Frame, type Pen } from '../arcs/ink'
import { art, flare, iris, maple, mint, red, ripples, slash } from './ink'

export const writingTimes = {
  click: 260, context: 420, double: 480, type: 180, reward: 380, save: 760, open: 1260, leave: 980
}

function shuriken(c: Pen, x: number, y: number, size: number, angle: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  fill(c, '#142831', 'M-14 -12L0 -50L14 -12L50 0L14 12L0 50L-14 12L-50 0Z')
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    fill(c, '#c5ece7', 'M-14 -12L0 -50L-7 -12L-3 -6Z')
    fill(c, '#60949e', 'M0 -50L14 -12L7 -12Z')
  }
  dot(c, 0, 0, 9, '#bcf6df')
  dot(c, 0, 0, 7, '#061216')
  flare(c, 0, -46, 10)
  c.restore()
}

export function shisuiReaction(c: Pen, f: Frame) {
  const { kind, t, width, height, slot, origin } = f
  c.translate(origin.x, origin.y)
  if (kind === 'scene') {
    if (slot === 2) {
      ripples(c, width * 0.69 - origin.x, height * 0.66 - origin.y, width * 0.32, t)
      maple(c, 8, 24 * t, 23, t * 3.6)
    } else if (slot === 4 || slot === 5) {
      const color = slot === 4 ? '#ff8b35' : '#6cff8c'
      for (let i = 0; i < 32; i++) {
        c.rotate(2.4)
        const d = ease(t) * (75 + 6 * i)
        stroke(c, color, i % 3 + 0.7, 'M' + d + ' 0h' + (5 + i))
        flare(c, d, 0, 7, color)
      }
    } else {
      slash(c, 0, 0, width, slot === 1 ? -0.16 : 0, t)
      if (slot === 3) slash(c, -70, 42, width * 0.68, -0.06, t)
    }
    return
  }
  const k = f.full ? 1 : 0.67
  c.scale(k, k)
  switch (kind) {
    case 'context':
      iris(c, 0, 0, 49 * ease(3 * t), 1.6 * ease(t), true)
      flare(c, 0, 0, 56, red)
      break
    case 'double':
      shuriken(c, 94 - 94 * ease(t * 1.6), 0, 1.18, -t * 6)
      shuriken(c, -85, 25, 0.68, t * 5)
      break
    case 'save':
      c.rotate(-0.16)
      c.scale(ease(t * 3), ease(t * 3))
      c.fillStyle = '#4a181ced'
      c.fillRect(-38, -42, 76, 84)
      stroke(c, red, 2, 'M-38 -42H38V42H-38ZM-42 -46H42V46H-42Z')
      fill(c, '#ff5848', 'M-22 2A24 24 0 1 1 22 2Q0 -16 -22 2')
      fill(c, '#fff5dd', 'M-20 6Q0 -11 20 6Q14 16 3 17V31H-3V17Q-14 16 -20 6')
      flare(c, 0, 44, 33, red)
      break
    case 'reward':
      slash(c, 74, 0, 295, 0, t)
      ripples(c, 0, 9, 55, t)
      break
    default:
      slash(c, 0, 0, 384, -0.19, t)
      ripples(c, 0, 11, 64, t)
  }
}

export function shisuiWriting(c: Pen, kind: 'type' | 'open' | 'leave', t: number, w: number, h: number) {
  if (kind === 'type') {
    c.translate(w * 0.5, h * 0.5)
    stroke(c, mint, 1.7, 'M-31 3L0 0V-18')
    flare(c, 0, 0, 9)
    dot(c, 13 * t, -16 * t, 1.8, mint)
    return
  }
  if (kind === 'leave') {
    if (art.water) {
      const height = Math.max(h, w / 2.55)
      c.drawImage(art.water, (w - height * 2.55) * 0.69, (h - height) * 0.65, height * 2.55, height)
    }
    ripples(c, w * 0.69, h * 0.66, w * 0.3, t)
    flare(c, w * 0.54, h * 0.78, 32 * (1 - t), red)
  } else {
    const x = w * ease(t * 1.2)
    slash(c, x * 0.72, h * 0.57, w * 1.2, -0.13, t)
    for (let i = 0; i < 17; i++) {
      const p = i / 17
      maple(c, x * (0.3 + p * 0.73), h * (0.52 + 0.27 * Math.sin(i + t * 3)), 5 + i % 11, t * 5 + i)
    }
    ripples(c, x * 0.46, h * 0.75, w * 0.26, t)
  }
}
