import type { Frame, Pen } from '../arcs/ink'
import {
  burial,
  coffin,
  dot,
  gold,
  grove,
  light,
  margin,
  place,
  ring,
  rnd,
  seal,
  strike
} from './ink'

export function sandPage(c: Pen, opening: boolean, width: number, height: number, t: number) {
  place(c, width / 2, opening ? 0 : height, 0, width / 800, (opening ? -height : height) / 272)
  margin(c, t, opening)
  c.restore()
}

export function sandSeal(c: Pen, t: number, width: number, height: number) {
  place(c, width / 2, height / 2, 0, 0.36)
  seal(c, t)
  c.restore()
}

export function sandResponse(c: Pen, { kind, width, height, slot, t, origin }: Frame) {
  if (kind === 'scene') {
    const x = [0.46, 0.52, 0.32, 0.35, 0.5][slot - 1] ?? 0.5
    const size = height / 600
    place(c, width * x, height * 0.5, 0, size)
    if (slot === 2) burial(c, t)
    else if (slot === 4) grove(c, t)
    else if (slot === 5) ring(c, t, 1)
    else strike(c, t, slot === 3)
    c.restore()
    return
  }
  if (kind === 'save') {
    place(c, width * t, height / 2, 0, 0.27)
    seal(c, t)
    c.restore()
    return
  }
  if (kind === 'reward') {
    sandSeal(c, t, width, height)
    return
  }
  const span = kind === 'context' || kind === 'double' ? 810 : 440
  place(c, origin.x, origin.y, 0, Math.min(width, height) / span)
  if (kind === 'context') strike(c, t, true)
  else if (kind === 'double') grove(c, t)
  else coffin(c, t)
  c.restore()
}

export function driftingSand(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number
) {
  c.clearRect(0, 0, width, height)
  const count = full ? 64 : 30
  c.save()
  for (let i = 0; i < count; i++) {
    const progress = (rnd(i + slot) + seconds * (0.1 + rnd(i + 13) * 0.14)) % 1
    const x = progress * width
    const y = height * (0.49 + rnd(i + 7) * 0.49 - 0.24 * Math.sin(progress * 4 + slot))
    c.globalAlpha = Math.sin(progress * Math.PI) * 0.8
    dot(c, x, y, ((0.5 + 1.6 * rnd(i + 3)) * height) / 250, i % 3 ? gold : light)
  }
  c.restore()
}
