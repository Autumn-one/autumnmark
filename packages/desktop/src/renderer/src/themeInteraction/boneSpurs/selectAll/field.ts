import type { Pen } from '../../arcs/ink'
import { unit as cl } from '../../arcs/ink'
import { generator as rng, mix } from '../ink'
import { bell, glint, mountainSpike, step, strokeXY } from './drawing'

const { PI, sin, cos, min, max, abs } = Math
interface Spire {
  id: string
  f: number
  y: number
  h: number
  lean: number
  thick: number
  depth: number
  bank: number
  light: number
  born: number
}
export type Pillar = ReturnType<typeof fieldGeometry>[number]
export type Anchor = ReturnType<typeof portal>
// The four distant layers and the three character anchors use the same stage coordinates.
const depths = [74, 46, 29, 18]
const lead: [string, number, number, number, number, number, number, number, number][] = [
  ['rimWest', -0.047, 986, 973, 0.18, 1.39, 2, 1, 0.702],
  ['west', 0.154, 901, 686, -0.16, 1.02, 0, 0, 0.72],
  ['left', 0.357, 961, 862, -0.113, 1.54, 0, 1, 0.68],
  ['innerWest', 0.289, 923, 464, -0.32, 1.12, 0, 0, 0.72],
  ['near', 0.462, 975, 401, 0.19, 1.16, 0, 2, 0.83],
  ['far', 0.567, 979, 702, -0.148, 1.34, 0, 0, 0.56],
  ['right', 0.735, 1038, 990, 0.135, 1.74, 0, 0, 0.804],
  ['east', 0.876, 927, 749, 0.122, 1.19, 1, 1, 0.789],
  ['rimEast', 1.019, 1033, 991, -0.128, 1.47, 2, 2, 0.874],
  ['frontWest', 0.166, 1134, 676, 0.19, 1.02, 1, 2, 0.895],
  ['frontEast', 0.787, 1112, 623, -0.23, 1.05, 1, 1, 0.924]
]
function prepareField() {
  const pool: Spire[] = []
  const rand = rng(94236)
  for (let depth = 0; depth < 4; depth++) {
    const n = depths[depth]
    for (let j = 0; j < n; j++) {
      const f = ((j + 0.23 + 0.58 * rand()) / n) * 1.18 - 0.09
      const y = [591, 676, 798, 961][depth] + rand() * 65
      const h = [69, 113, 185, 236][depth] + [160, 191, 226, 366][depth] * rand() ** 1.37
      const lean = 0.42 * (rand() - 0.5) + 0.066 * Math.sign(f - 0.5)
      const thick = 0.62 + rand() * 0.48
      const delay = 0.1 * rand() + 0.15 * abs(f - 0.5)
      const b = {
        id: 'b' + depth + '-' + j,
        f,
        y,
        h,
        lean,
        thick,
        depth,
        bank: j % 3,
        light: j % 5 === 1 ? 1 : 0,
        born: 0.368 + 0.088 * depth + delay
      }
      pool.push(b)
    }
  }
  for (const [id, f, y, h, lean, thick, light, bank, born] of lead) {
    pool.push({ id, f, y, h, lean, thick, light, bank, born, depth: 4 })
  }
  return pool
}
const pool = prepareField()
// Pin the camera before the first figure appears. Only the scenery and atmosphere continue to move.
export function fieldGeometry(W: number, now: number) {
  const travel = 1 - step(0.39, 1.23, now)
  const t = now >= 1.235 ? 3.648 : mix(now, 3.648, step(0.53, 1.235, now))
  const drift = 0.04 * sin(t * 1.14) - 0.014
  const focus = step(3.07, 3.93, t)
  const pan = travel * 0.056 - 0.044 + 0.027 * focus
  const wide = min(W / 1300, 1)
  return pool.map((spec, index) => {
    const { depth, f, bank, id, thick } = spec
    const use = depth === 4
    const depthK = [0.22, 0.41, 0.57, 0.78, 1][depth]
    const zoom = 1 + (0.24 * travel + 0.07 * focus + 0.025 * sin(t * 2.24)) * depthK
    const x = W * (0.537 + (f - 0.537) * zoom + pan * depthK + drift * depthK * 0.165)
    const y = spec.y + (132 * travel - 3 * focus) * depthK
    const tilt = spec.lean * wide
    const q = cl((now - spec.born) / (0.28 + 0.033 * depth))
    const progress = 1 - (1 - q) ** 2.64
    const height =
      spec.h *
      (use ? 1 : mix(0.63, 1, step(0.094, 0.251, abs(f - 0.527)))) *
      (1 + 0.045 * depthK * (focus - 0.51))
    const width = thick * (use ? 0.82 + 0.18 * wide : 1)
    const a = tilt,
      b = sin(a),
      c = cos(a)
    const reach = height * progress
    return {
      id,
      index,
      depth,
      light: spec.light,
      bank,
      x,
      y,
      angle: tilt,
      b,
      c,
      h: height,
      thick: width,
      progress,
      q,
      reach,
      tipX: x + reach * b,
      tipY: y - reach * c,
      side: f > 0.5 ? 1 : -1,
      opacity: [0.51, 0.69, 0.89, 1, 1][depth]
    }
  })
}
export function centerFor(p: Pillar, q: number) {
  const w = p.h * p.thick
  const twist = p.bank === 1 ? 0.022 : p.bank === 2 ? -0.026 : -0.014
  const xShift = twist * w * sin(PI * q) * p.side
  return [p.x + p.b * p.h * q + p.c * xShift, p.y - p.c * p.h * q + p.b * xShift]
}
export function portal(W: number, p: Pillar, height: number) {
  const [x, y] = centerFor(p, height)
  const dir = p.x > W * 0.482 ? 1 : -1
  const distant = p.id === 'far' ? 0.79 : 1
  const size = min((0.27 + p.h / 1025) * distant, 0.36 + W / 1735, 1.31)
  return { x, y, dir, size, bend: p.angle }
}
export function renderPillar(g: Pen, bone: HTMLImageElement, p: Pillar, W: number) {
  if (p.progress < 0.002 || max(p.x, p.tipX) < -216 || min(p.x, p.tipX) > W + 216) return
  const { x, y, h, angle, thick, bank, light, side, progress, opacity, depth } = p
  const forks =
    depth === 4 && p.id !== 'left' && p.id !== 'right' ? 2 : depth >= 2 && p.index % 3 === 0 ? 1 : 0
  mountainSpike(g, bone, x, y, h, angle, thick, bank, light, progress, side, opacity, forks)
  if (depth > 1 && p.q > 0.15 && p.q < 0.92) {
    const u = bell(p.q - 0.61, 0.19)
    strokeXY(
      g,
      p.tipX,
      p.tipY,
      p.tipX - p.b * (1 - p.q) * h * 0.43,
      p.tipY + p.c * (1 - p.q) * h * 0.43,
      '#fff4bfa3',
      1.16
    )
    if (p.index % 3 === 2 || depth === 4)
      glint(g, p.tipX, p.tipY + 5, u * (depth === 4 ? 21 : 11), -0.21)
  }
}
