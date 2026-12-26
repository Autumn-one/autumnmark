import type { Frame, Pen } from '../arcs/ink'
import { bloom, pair, rnd, spark, star, arrival, departure, combo } from './paint'
import { sprite, aura } from './sprites'

const highlights = [
  [0.558, 0.55],
  [0.7, 0.61],
  [0.58, 0.14]
]

export function mulberryLights(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number
) {
  c.clearRect(0, 0, width, height)
  c.save()
  c.globalCompositeOperation = 'lighter'
  const [x, y] = highlights[slot - 1] ?? highlights[0]
  const glow = 0.5 + 0.23 * Math.sin(seconds * 1.8)
  aura(c, width * x, height * y, height * 0.22, '#ff5826', glow)
  for (let i = 0; i < (full ? 49 : 24); i++) {
    const t = (rnd(i) + seconds * (0.08 + rnd(i + 10) * 0.09)) % 1
    const dx = (rnd(i + 3) * 0.62 + 0.43 - 0.17 * t) * width
    const opacity = Math.sin(t * Math.PI)
    if (i % 5 === 0) {
      const px = dx + Math.sin(i + t * 5) * height * 0.11
      sprite(
        c,
        'petal',
        px,
        height * t,
        (0.035 + 0.05 * rnd(i + 36)) * height,
        seconds + i,
        opacity * 0.85
      )
    } else {
      spark(c, dx, height * (1 - t), 0.5 + rnd(i) * 1.2, i, opacity)
    }
  }
  c.restore()
}

export function mulberryPage(c: Pen, opening: boolean, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  const scale = Math.min(width / 1080, height / 770)
  c.scale(scale, scale)
  c.globalCompositeOperation = 'lighter'
  if (opening) arrival(c, t, width / scale, height / scale)
  else departure(c, t, width / scale, height / scale)
}

export function mulberryWriting(c: Pen, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2 - 12 * t)
  c.globalCompositeOperation = 'lighter'
  bloom(c, t, 0.18)
}

export function mulberryResponse(c: Pen, { kind, t, width, height, slot }: Frame) {
  c.globalCompositeOperation = 'lighter'
  if (kind === 'scene') {
    const [x, y] = highlights[slot - 1] ?? highlights[0]
    c.translate(width * x, height * y)
    const scale = height / 402
    c.scale(scale, scale)
    if (slot === 2) combo(c, t, 3)
    else if (slot === 3) {
      c.translate(-18, 184)
      pair(c, t)
    } else bloom(c, t)
    return
  }
  const size = Math.min(width, height)
  c.translate(width / 2, kind === 'context' ? height * 0.78 : height / 2)
  if (kind === 'context') {
    c.scale(size / 510, size / 510)
    pair(c, t)
  } else if (kind === 'save' || kind === 'reward') {
    const feather = kind === 'save'
    const lift = Math.sin(t * Math.PI)
    sprite(
      c,
      feather ? 'feather' : 'butterfly',
      0,
      (-t * size) / 5,
      size * 0.56 * lift,
      t * 0.55 - 0.2
    )
    star(c, 0, (-t * size) / 5, size * 0.23, lift)
    for (let i = 0; i < 18; i++) {
      spark(c, (rnd(i) - 0.5) * size * t, -size * t * rnd(i + 7) * 0.45, 1.3, i, lift)
    }
  } else if (kind === 'double') {
    c.scale(size / 455, size / 455)
    combo(c, t, 3)
  } else bloom(c, t, size / 345)
}
