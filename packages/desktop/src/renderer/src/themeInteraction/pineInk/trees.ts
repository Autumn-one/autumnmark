import { ease, glint, turn, type Pen } from '../arcs/ink'
import { fade, glow, needles, progress, random, taper, type StrokePoint } from './paint'

const { sin, cos, PI, min, max, floor, hypot, pow } = Math
type Limb = [trunkNode: number, tipX: number, tipY: number, canopyWidth: number]
type Tree = (c: Pen, time: number) => void
const barkColors = ['#172e26', '#203c2d', '#405947', '#58765e']
const grainColors = ['#b1874db5', '#91633c99', '#170f0b80', '#061d1d99', '#ffd679da', '#ebaf4d99']

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}

// Jitter only the interior samples so forks stay anchored to the trunk.
function rough(points: StrokePoint[], r: () => number, strength: number) {
  const result = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const [x, y, w] = points[i - 1],
      [endX, endY, endWidth] = points[i]
    const n = Math.ceil(hypot(x - endX, y - endY) / 7)
    for (let j = 1; j < n; j++) {
      const t = j / n
      const offset = sin(PI * t) * strength
      result.push([
        mix(x, endX, t) + offset * (r() - 0.5) * 4,
        mix(y, endY, t) + offset * (r() - 0.5) * 3,
        mix(w, endWidth, t) * (1 + (r() - 0.5) * 0.28)
      ])
    }
    result.push(points[i])
  }
  return result
}

function extend(points: StrokePoint[], amount: number) {
  if (amount >= 1) return points
  const n = (points.length - 1) * amount,
    i = floor(n)
  const part = points.slice(0, i + 1)
  const [x, y, width] = points[i],
    [endX, endY, endWidth] = points[i + 1]
  part.push([mix(x, endX, n - i), mix(y, endY, n - i), mix(width, endWidth, n - i)])
  return part
}

function bark(c: Pen, trunk: StrokePoint[], side: number, color: string) {
  taper(c, trunk, color)
  for (const [layer, offset] of [0.32, 0.04, -0.19, -0.41, 0.45, 0.22].entries()) {
    const lines = trunk.map<StrokePoint>(([x, y, w], i) => {
      const a = trunk[max(0, i - 1)],
        b = trunk[min(trunk.length - 1, i + 1)]
      const d = (side * offset * w) / (hypot(a[1] - b[1], a[0] - b[0]) || 1)
      return [
        x + (a[1] - b[1]) * d,
        y + (b[0] - a[0]) * d,
        w * (layer === 0 ? 0.26 : 0.11) * (0.54 + 0.44 * cos(i * 1.78 + layer))
      ]
    })
    taper(c, lines, grainColors[layer])
  }
}

function branch(anchor: StrokePoint, limb: Limb, r: () => number, palette: number) {
  const [x, y, diameter] = anchor,
    [, tx, ty, width] = limb
  const dx = tx - x,
    dy = ty - y,
    sign = Math.sign(dx) || 1
  const bend = (r() - 0.5) * min(44, width * 0.4)
  const thickness = min(diameter * 0.69, width * 0.082)
  const line = rough(
    [
      [x, y, thickness],
      [x + 0.32 * dx, y + 0.34 * dy + bend, thickness * 0.73],
      [x + 0.71 * dx, y + 0.62 * dy + bend * 0.38, thickness * 0.43],
      [tx, ty - 1, 1]
    ],
    r,
    0.73
  )
  const tips: { at: number; size: number; twig?: StrokePoint[] }[] = [{ at: 1, size: width }]
  const count = width > 105 ? 3 : width > 62 ? 2 : 1
  for (let i = 0; i < count; i++) {
    const at = 0.3 + i * 0.22
    const tipX = mix(x, tx, at) + sign * (r() - 0.45) * width * 0.15
    const tipY = mix(y, ty, at) - width * (0.12 + r() * 0.24)
    const [a, b] = line[floor((line.length - 1) * at)]
    const twig = rough(
      [
        [a, b, thickness * 0.4],
        [mix(a, tipX, 0.34) - sign * r() * 5, mix(b, tipY, 0.63), thickness * 0.25],
        [tipX, tipY, 0.1]
      ],
      r,
      0.52
    )
    tips.unshift({ at, size: width * (0.36 + 0.19 * r()), twig })
  }
  const foliage = tips.map((tip) => ({
    ...tip,
    height: tip.size * (0.37 + r() * 0.16),
    angle: -sign * r() * 0.18 + (r() - 0.5) * 0.15,
    sprite: palette * 3 + floor(r() * 3)
  }))
  return { line, foliage }
}

function drawBranch(
  c: Pen,
  limb: ReturnType<typeof branch>,
  reach: number,
  color: string,
  side: number,
  wind: number
) {
  const segment = extend(limb.line, reach)
  taper(c, segment, color)
  taper(
    c,
    segment.map(([x, y, w], i) => [x, y - w * 0.22, w * 0.16 * (0.5 + 0.48 * sin(i * 1.43))]),
    '#e7ad54bb'
  )
  for (const { at, size, twig, height, angle, sprite } of limb.foliage) {
    let shoot = segment
    if (twig) {
      const emergence = progress(reach, at, min(1, at + 0.37))
      if (!emergence) continue
      shoot = extend(twig, emergence)
      taper(c, shoot, color)
    }
    const t = progress(reach, at * 0.67 + 0.15, 1)
    if (!t) continue
    const [x, y] = shoot[shoot.length - 1]
    const spread = ease(t) + 0.085 * sin(PI * t)
    const flutter = (1 - t) * 0.25 * sin(7 * t + sprite) + wind
    needles(c, sprite, x, y + 4 * (1 - t), size * spread, height * spread, angle + flutter, side)
    if (size > 80 && t < 1) {
      const hot = sin(PI * t)
      const lightY = y - height * spread * 0.55
      glow(c, x, lightY, 35 * hot, 21 * hot, ['#fff87fcc', '#ffb23748', '#ffd83400'])
      glint(c, x, lightY, 8 * hot, '#fffcc4')
    }
  }
}

function pine(
  seed: number,
  palette: number,
  coords: StrokePoint[],
  limbs: Limb[],
  delay: number,
  span: number,
  crown: number
): Tree {
  const r = random(seed)
  const [x, y, width] = coords[0]
  const color = barkColors[palette]
  const side = x < 620 ? 1 : -1
  const nodes = rough(coords, r, 1)
  const parts = limbs.map((limb, i) => {
    const anchor = coords[limb[0]]
    const at = nodes.indexOf(anchor) / (nodes.length - 1)
    return {
      ...branch(anchor, limb, r, palette),
      at,
      budTime: (Math.acos(1 - 2 * at) / PI) * 0.77 - 0.066,
      phase: i * 5 + seed
    }
  })
  const roots = Array.from({ length: 6 }, (_, i): StrokePoint[] => {
    const dx = (i % 2 ? 1 : -1) * (12 + r() * min(76, width * 2.5))
    return [
      [x, y - width * 0.85, width * 0.6],
      [x + dx * 0.26, y - 1, width * 0.27],
      [x + dx * 0.44, y + r() * 5, 3],
      [x + dx, y + 1 + r() * 7, 0]
    ]
  })
  const headId = palette * 3 + floor(r() * 3)
  return (c, time) => {
    const u = progress(time, delay, delay + span)
    if (!u) return
    const tip = fade(u, -0.08, 0.74)
    const girth = 0.22 + 0.78 * fade(u, 0, 0.88)
    const sway =
      0.0035 + 0.0025 * sin(seed + time * 0.006) + (1 - fade(u, 0.48, 0.93)) * 0.011 * sin(12 * u + seed)
    c.save()
    c.transform(1, 0, sway, 1, -sway * y, 0)
    if (u < 0.46) {
      const h = fade(u, 0, 0.16) * (1 - fade(u, 0.21, 0.46))
      for (const dir of [-1, 1]) {
        taper(
          c,
          [
            [x, y, 1],
            [x + dir * 13 * h, y - 18 * h, 11 * h],
            [x + dir * 30 * h, y - 24 * h, 0]
          ],
          '#88933f'
        )
      }
    }
    if (girth > 0.36) {
      c.save()
      c.globalAlpha *= fade(girth, 0.36, 0.84)
      for (const root of roots) taper(c, root, color)
      c.restore()
    }
    const grown = extend(nodes, tip)
    const length = (nodes.length - 1) * tip
    bark(
      c,
      grown.map(([a, b, w], i) => [a, b, w * girth * min(1, (length - i) * 0.19 + 0.15)]),
      side,
      color
    )
    for (const limb of parts) {
      if (tip < limb.at) continue
      const reach = max(0.64 * ease(progress(tip, limb.at, limb.at + 0.4)), ease(progress(u, limb.budTime, 0.96)))
      drawBranch(c, limb, reach, color, side, 0.03 * sin(time * 0.011 + limb.phase))
    }
    const [topX, topY] = grown[grown.length - 1]
    const bud = fade(u, 0.03, 0.22) * (1 - fade(u, 0.68, 0.87))
    if (bud > 0.001) {
      needles(c, headId, topX, topY, 28 * bud, 18 * bud, -0.05, side)
      glow(c, topX, topY - 4, 30 * bud, 21 * bud, ['#fff6aadc', '#ffc33c72', '#fff17700'])
      glint(c, topX, topY - 4, 8 * bud, '#fff6bb')
    }
    const size = crown * ease(progress(u, 0.66, 1))
    needles(c, headId, topX, topY + 3, size, size * 0.45, -0.072 * side + 0.012 * sin(time * 0.006), side)
    c.restore()
  }
}

function createGrove() {
  const leftPine = pine(
    781,
    0,
    [
      [347, 566, 33],
      [346, 539, 25],
      [358, 502, 23],
      [385, 464, 21],
      [393, 439, 18],
      [388, 411, 16],
      [363, 368, 15],
      [357, 337, 13],
      [365, 302, 12],
      [389, 263, 11],
      [397, 240, 10],
      [391, 206, 8],
      [398, 180, 6],
      [418, 157, 4],
      [444, 143, 1]
    ],
    [
      [3, 231, 421, 111],
      [4, 497, 372, 138],
      [5, 429, 346, 74],
      [7, 220, 303, 148],
      [7, 305, 272, 89],
      [8, 496, 270, 136],
      [9, 456, 213, 75],
      [10, 293, 214, 121],
      [11, 343, 187, 78],
      [11, 498, 186, 132],
      [12, 366, 164, 83],
      [13, 474, 151, 71]
    ],
    112,
    650,
    132
  )
  const rightPine = pine(
    93241,
    1,
    [
      [850, 565, 30],
      [835, 532, 23],
      [833, 498, 22],
      [844, 465, 20],
      [841, 439, 16],
      [822, 402, 15],
      [791, 379, 13],
      [783, 353, 12],
      [786, 323, 10],
      [805, 286, 9],
      [804, 267, 7],
      [787, 243, 5],
      [761, 229, 3],
      [749, 213, 1]
    ],
    [
      [3, 722, 429, 132],
      [3, 921, 437, 100],
      [4, 893, 392, 94],
      [6, 676, 358, 132],
      [7, 737, 320, 75],
      [7, 928, 334, 133],
      [9, 708, 280, 121],
      [9, 876, 266, 104],
      [10, 841, 242, 89],
      [11, 729, 245, 96]
    ],
    135,
    644,
    128
  )
  function companion(
    x: number,
    y: number,
    height: number,
    lean: number,
    seed: number,
    palette: number,
    delay: number,
    spread = 1
  ) {
    const r = random(seed)
    const coords: StrokePoint[] = []
    const branches: Limb[] = []
    const start = r() * turn
    const w = height * 0.061
    for (let j = 0; j <= 11; j++) {
      const u = j / 11
      coords.push([
        x + lean * u + height * 0.036 * (sin(u * 9 + start) - sin(start)),
        y - u * height,
        w * pow(1 - u, 0.74) + 0.7
      ])
    }
    const direction = r()
    const side = direction > 0.5 ? 1 : -1
    for (let j = 2; j < 11; j++) {
      const dir = (j % 2 ? 1 : -1) * side
      const length = height * (0.137 + r() * 0.14) * spread * (1 - 0.055 * (j - 2))
      const [a, b] = coords[j]
      branches.push([
        j,
        a + length * dir,
        b - height * (0.012 + r() * 0.105),
        height * (0.22 + 0.14 * r()) * spread
      ])
    }
    return pine(seed, palette, coords, branches, delay, 455 + height * 0.38, height * 0.32 * spread)
  }
  const grove = [
    companion(548, 525, 206, -29, 312, 3, 128),
    companion(704, 520, 199, 13, 934, 3, 175),
    companion(453, 533, 268, 26, 512, 2, 176, 0.85),
    companion(934, 528, 230, 22, 824, 2, 242),
    companion(270, 535, 265, -21, 923, 2, 193),
    companion(167, 544, 173, -24, 67, 3, 280, 0.89),
    companion(1030, 539, 179, 5, 753, 3, 276),
    companion(221, 553, 215, -27, 192, 1, 208, 0.96),
    companion(941, 554, 294, 50, 875, 1, 186, 0.91)
  ]

  const foreground = [
    rightPine,
    leftPine,
    companion(482, 568, 130, 23, 522, 1, 277, 0.93),
    companion(747, 563, 113, -8, 839, 1, 293, 0.86)
  ]
  return { grove, foreground }
}

let trees: ReturnType<typeof createGrove> | undefined

export function drawTrees(c: Pen, time: number, layer: 'grove' | 'foreground') {
  trees ??= createGrove()
  for (const tree of trees[layer]) tree(c, time)
}
