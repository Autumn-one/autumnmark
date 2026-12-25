import type { Design, Shape } from '../designs/motion'
import type { Point } from '../canvas'
import { dot, type Frame, type Pen } from '../arcs/ink'
import { aqua, butterfly, gold, grow, leaf, line, paintMotif, plume, scarlet, star, type TempestEffect } from './motifs'

function gesture(kind: TempestEffect, size: number, angle = 0): Shape {
  return (c, phase) => {
    c.rotate(angle)
    c.scale(size, size)
    paintMotif(c, kind, phase.t, {
      angle: phase.a,
      spin: Math.sign(phase.a) || 1,
      power: phase.power
    })
  }
}

export const tempest: Design = {
  charge: gesture('charge', 0.95),
  release: gesture('release', 0.54),
  middle: gesture('middle', 0.61),
  circle: gesture('circle', 0.92),
  flick: gesture('flick', 0.48, 0.28),
  arrival: gesture('arrival', 0.58),
  departure: gesture('departure', 0.58),
  wheel: gesture('wheel', 0.5),
  dwell: gesture('dwell', 0.65),
  combo: gesture('combo', 0.52),
  stroke(c, { i, a }) {
    line(c, -16, 0, 16, 0, gold, 1.45)
    const angle = (i % 2 ? 1 : -1) * (1.22 + 0.15 * Math.sin(a))
    grow(c, 0, 0, angle, 9, 2, 1, i % 2 ? scarlet : aqua, i)
    leaf(c, 7, 0, 7, angle / 2, scarlet)
  },
  selection(c, { t, i }) {
    c.fillStyle = '#e4635666'
    c.fillRect(-20, -10, 40, 20)
    line(c, -20, 9, -20 + 40 * t, 9, scarlet, 1.2)
    if (i === 0) {
      line(c, -19, -9, -19, 9, gold)
      star(c, -18, 9, 3, gold)
    }
    plume(c, 12, -2, 0.34 * t, -0.21)
  }
}

export function tempestScene(c: Pen, { kind, width, height, slot, t }: Frame) {
  if (kind === 'scene') {
    const scale = height / 200
    const x = slot === 1 ? 0.27 : 0.43
    const y = slot === 2 ? 0.26 : slot === 3 ? 0.66 : 0.58
    c.translate(width * x, height * y)
    c.scale(scale, scale)
    paintMotif(c, slot === 2 ? 'release' : slot === 3 ? 'dwell' : 'wind', t)
    return
  }
  c.translate(width / 2, height / 2)
  const scale = Math.min(width, height) / (kind === 'save' ? 120 : 174)
  c.scale(scale, scale)
  paintMotif(c, kind, t)
}

export function tempestWriting(c: Pen, kind: 'type' | 'chapter' | 'milestone' | 'open' | 'leave', t: number, width: number, height: number) {
  c.translate(width / 2, height / 2)
  if (kind === 'open' || kind === 'leave') {
    const size = Math.min(width / 190, height / 120)
    c.scale(kind === 'leave' ? -size : size, size)
    paintMotif(c, kind === 'open' ? 'arrival' : 'departure', t)
    return
  }
  if (kind === 'type') {
    leaf(c, 7 + 8 * t, -16 * t, 5, -t, scarlet)
    star(c, 9, -2, 3, gold)
    return
  }
  const scale = Math.min(width, height) / 162
  c.scale(scale, scale)
  paintMotif(c, kind === 'chapter' ? 'chapter' : 'wind', t)
}

export function tempestTrail(c: Pen, points: Point[], seconds: number) {
  let distance = 0
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]
    const q = points[i]
    const span = Math.hypot(q.x - p.x, q.y - p.y)
    const next = distance + span
    const progress = i / points.length
    line(c, p.x, p.y, q.x, q.y, scarlet, progress * 1.4)
    line(c, p.x, p.y + 4 * Math.sin(distance / 24), q.x, q.y + 4 * Math.sin(next / 24), gold, 0.6)
    if (Math.floor(next / 98) !== Math.floor(distance / 98)) {
      butterfly(c, q.x, q.y - 4, 6 + 5 * progress, 0.45, Math.abs(Math.cos(9 * seconds)))
    }
    distance = next
  }
  const tip = points.at(-1)
  if (tip) star(c, tip.x, tip.y, 4, gold)
}

export function tempestWind(c: Pen, slot: number, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  c.save()
  c.scale(width / 900, height / 300)
  const color = slot === 3 ? aqua : slot === 2 ? scarlet : gold
  for (let i = 0; i < (full ? 24 : 12); i++) {
    const t = (i * 0.382 + seconds * (0.035 + (i % 5) * 0.007)) % 1
    const x = 510 - t * 530
    const y = 153 + Math.sin(i * 72 + 1) * 107 + 27 * Math.sin(t * 6 + i)
    c.globalAlpha = Math.sin(t * Math.PI) * (x < 345 && y > 62 && y < 227 ? 0.11 : 0.86)
    if (i % 7 === 0 && slot !== 3) {
      butterfly(c, x, y, 9, -0.55, Math.abs(Math.cos(seconds * 4 + i)))
    } else if (i % 3 === 0) star(c, x, y, 2.7, color)
    else dot(c, x, y, 1.15, color)
  }
  c.restore()
}
