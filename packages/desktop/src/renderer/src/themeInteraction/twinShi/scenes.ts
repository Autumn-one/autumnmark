import { dot, ease, glint, stroke, wash, type Frame, type Pen } from '../arcs/ink'
import { arena, shatter, vermilion } from './gestures'
import { feather, seed, sparks, white } from '../arcs/particles'
import { gold, jade, kunpeng, seal, twinPupils } from './ink'

export function arenaTransition(c: Pen, opening: boolean, width: number, height: number, t: number) {
  const size = Math.min(width / 386, height / 228)
  c.translate(width / 2, height / 2)
  c.scale(size, size)
  if (opening) arena(c, t)
  else shatter(c, t, 152)
}

export function boneGlyph(c: Pen, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2 - t * 14)
  stroke(c, gold, 1.7, 'M0 -17L11 1 2 16 -8 1 0 -9 5 0 0 5M-8 -13L-17 1 -8 14')
  wash(c, 0, 0, 23, '#ffba4599')
  sparks(c, t, gold, 24, 12)
}

function faceOff(c: Pen, t: number, slot: number) {
  const approach = 1 - ease(t * 3)
  if (slot === 3) {
    twinPupils(c, t)
    seal(c, 165 * ease(t * 2), -t, gold)
  } else {
    const side = slot === 1 ? -1 : 1
    c.save()
    c.translate(side * (128 + 145 * approach), -22)
    c.rotate(-0.22 * side)
    c.scale(0.71, 0.71)
    twinPupils(c, t)
    c.restore()
    c.save()
    c.translate(-side * (142 + 148 * approach), 20)
    c.rotate(0.29 * side)
    c.scale(0.64, 0.64)
    kunpeng(c, t)
    c.restore()
  }
  if (t > 0.29) sparks(c, (t - 0.29) / 0.71, white, 169, 55)
}

export function duelResponse(c: Pen, { kind, width, height, origin, t, slot }: Frame) {
  const size = Math.min(width, height)
  if (kind === 'scene') {
    const scale = Math.min(width / 1050, height / 370)
    c.translate(width * (slot === 1 ? 0.67 : 0.63), height * 0.52)
    c.scale(scale, scale)
    faceOff(c, t, slot)
    return
  }
  c.translate(origin.x, origin.y)
  if (kind === 'context') {
    c.scale(size / 490, size / 490)
    twinPupils(c, t)
  } else if (kind === 'double') {
    c.scale(size / 398, size / 398)
    vermilion(c, t)
  } else if (kind === 'save') {
    c.scale(size / 220, size / 220)
    seal(c, 86 * ease(t * 3), -t * 3, gold, 8)
    wash(c, 0, 0, 87, '#ffba4588')
    stroke(c, gold, 3, 'M0 -56L19 -16 9 3 16 26 0 50 -16 26 -9 3 -19 -16Z')
    glint(c, 0, 0, 26, white)
    sparks(c, t, gold, 84, 23)
  } else {
    const spread = size / (kind === 'reward' ? 688 : 545)
    c.rotate(kind === 'reward' ? 0 : -0.18)
    c.scale(spread, spread)
    kunpeng(c, t)
    if (kind === 'reward') sparks(c, t, gold, 196, 28)
  }
}

export function duelLights(c: Pen, slot: number, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  const focus = slot === 3 ? 0.49 : slot === 2 ? 0.63 : 0.67
  const color = slot === 3 ? jade : gold
  c.save()
  c.translate(width * focus, height * (slot === 1 ? 0.8 : 0.46))
  c.scale(height / 300, height / 300)
  wash(c, 0, 0, 42 + 13 * Math.cos(seconds * 2), color + '37')
  for (let i = 0; i < (full ? 56 : 24); i++) {
    const phase = (seed(i + 15) + seconds * (0.14 + seed(i) * 0.16)) % 1
    const x = (seed(i + 4) - 0.5) * 530 * phase + 14 * Math.sin(phase * 4 + i)
    const y = (seed(i + 6) - 0.7) * 360 * phase
    c.globalAlpha = Math.sin(phase * Math.PI) * 0.78
    if (i % 11 === 0 && slot !== 3) {
      c.save()
      c.translate(x, y)
      c.rotate(seconds * 0.48 + i)
      c.scale(0.22, 0.22)
      feather(c, gold)
      c.restore()
    } else dot(c, x, y, seed(i) * 1.6 + 0.46, i % 4 ? color : white)
  }
  c.restore()
}
