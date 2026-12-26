import { turn, glint, type Frame, type Pen } from '../arcs/ink'
import { blue, brush, gold, ivory, seeded } from './brush'
import { cast, type Technique } from './techniques'

export function celestialDust(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number
) {
  c.clearRect(0, 0, width, height)
  c.save()
  const tint = slot === 2 ? blue : gold
  for (let i = 0; i < (full ? 41 : 18); i++) {
    const p = (seeded(i) + seconds * (0.072 + 0.066 * seeded(i + 32))) % 1
    const x = width * (0.35 + 0.63 * seeded(i + 193)) + 0.08 * height * Math.sin(p * turn + i)
    const y = height * (1 - p)
    c.globalAlpha = Math.sin(p * Math.PI) * (full ? 0.87 : 0.52)
    glint(c, x, y, 1 + seeded(i + 88) * 3, i % 3 ? tint : ivory)
  }
  c.restore()
}

export function huangPage(c: Pen, entering: boolean, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  cast(c, entering ? 'caverns' : 'sever', t, Math.min(width, height * 1.78))
}

export function rune(c: Pen, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  const { dust, mark, ring } = brush(c, t)
  mark(0, 0, 10 * (1 - t), ivory)
  ring(0, 0, 5 + 12 * t, 1, gold, 1 - t, 1, t * turn, 4)
  dust(t, 16, gold, 22, 24, 0, -4, -1, 11)
}

const responses: Record<Exclude<Frame['kind'], 'scene'>, Technique> = {
  click: 'swordGrass',
  context: 'reincarnation',
  double: 'trueDragon',
  hover: 'supremeBone',
  save: 'tower',
  reward: 'supremeBone'
}
export function huangResponse(c: Pen, { width, height, t, kind, slot }: Frame) {
  if (kind === 'scene') {
    c.translate(width * 0.68, height * 0.5)
    const art = slot === 2 ? 'kunpeng' : slot === 3 ? 'sever' : 'caverns'
    cast(c, art, t, Math.min(width * 0.64, height * 1.77))
    return
  }
  c.translate(width / 2, height / 2)
  cast(c, responses[kind], t, kind === 'context' ? width : width * 1.14)
}
