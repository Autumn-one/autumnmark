import type { Frame, Pen } from '../arcs/ink'
import { art } from './art'
import { conquer, slash, travel } from './effects'
import { bolt, burst, cut, ease, fade, gold, H, red, scar, sparks, star, transform, W } from './ink'

export function shanksWriting(
  c: Pen,
  kind: 'open' | 'leave' | 'type',
  t: number,
  width: number,
  height: number
) {
  if (kind === 'type') {
    c.translate(width / 2, height / 2)
    scar(c, 2, -4, 10, t)
    star(c, 0, 0, 14 * fade(t, 0.18), -0.45)
    sparks(c, 0, 0, t, 47, 24, 57, -0.96, 2.46, 22)
    return
  }
  const scale = Math.min(width / W, height / H)
  c.translate((width - W * scale) / 2, (height - H * scale) / 2)
  c.scale(scale, scale)
  travel(c, t, kind === 'leave')
}

export function shanksReaction(c: Pen, frame: Frame) {
  const { kind, origin, width, height, t, slot, full } = frame
  if (kind === 'context') {
    const scale = Math.min(width / W, height / H)
    c.translate(width / 2, height / 2)
    c.scale(scale, scale)
    c.translate(-W / 2, -H / 2)
    conquer(
      c,
      W / 2 + ((origin.x - width / 2) * 0.64) / scale,
      H / 2 + ((origin.y - height / 2) * 0.64) / scale,
      t
    )
    return
  }
  if (kind === 'scene') {
    c.scale(width / W, height / 400)
    if (slot === 2) {
      cut(c, 221, 351, -0.23, 328, 15, t, 14)
      bolt(
        c,
        447,
        297,
        448 - ease(t * 4) * 520,
        388,
        13 * fade(t),
        57 + Math.floor(t * 7),
        0.3,
        0,
        3
      )
      sparks(c, 438, 295, t, 527, 108, 12, -2.94, 1.1, 92)
    } else {
      const p = Math.sin(Math.PI * t)
      burst(c, 426, 345, 503, gold, p * 0.57, 0.056)
      cut(c, 492, 343, -0.01, 566, 7, t)
      sparks(c, 562, 385, t, 476, 86, 27, -1.9, 2.4, 153)
      bolt(c, 1202, 52, 1145, 350, 6 * p, Math.floor(t * 6), 0.32, 0, 3)
    }
    return
  }

  transform(c, origin.x, origin.y, 0, full ? 1 : 0.68)
  if (kind === 'click') {
    slash(c, 0, 0, t)
  } else if (kind === 'double') {
    scar(c, 0, 0, 75, t)
    sparks(c, 0, 0, t, 113, 46, 8, -1.3, 1.8, 82)
  } else if (kind === 'hover') {
    star(c, 0, 0, 13 * fade(t), -0.5)
  } else {
    const size = ease(t * 4) * 94
    burst(c, 0, 0, 71, red, 0.69)
    if (art.crest) c.drawImage(art.crest, -size / 2, -size * 0.45, size, size * 0.9)
    sparks(c, 0, 0, t, 89, 39, 46)
    star(c, 9, -8, 20 * fade(t), -0.27)
  }
  c.restore()
}
