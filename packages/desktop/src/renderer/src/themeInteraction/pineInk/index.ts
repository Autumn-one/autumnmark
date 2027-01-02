import { ease, glint, turn, type Pen } from '../arcs/ink'
import { circleDuration, type Shape } from '../designs/motion'
import {
  ellipse,
  fade,
  glow,
  polygon,
  progress,
  random,
  stops,
  sunlight,
  taper,
  texture,
  type Region
} from './paint'
import { drawTrees } from './trees'

const { sin, cos, abs, PI, pow } = Math
const mist: Region = [0, 1112, 500, 100]

function distantTrees(c: Pen, t: number, layer: number) {
  const r = random(941 + layer)
  for (let j = 0; j < 65; j++) {
    const x = 60 + (1080 / 65) * (j + r())
    const distance = abs(x - 628)
    const edge = fade(distance, 5 + layer * 28, 77 + layer * 42) * fade(abs(x - 600), 552, 415)
    const y = 493 + layer * 22 + r() * 15 + 14 * cos(x * 0.017)
    const height = (56 + r() * 127 + 99 * abs(sin(x * 0.016 + layer))) * (0.38 + 0.62 * edge) - 14 * layer
    const width = height * (0.26 + r() * 0.34)
    const sprite = layer * 2 + Math.floor(r() * 2)
    const start = 126 + distance * 0.46 + r() * 119 + layer * 24
    const k = fade(t, start, start + 215 + height * 0.86)
    if (!k || !edge) continue
    const w = width * (0.3 + k * 0.7)
    c.save()
    c.globalAlpha *= edge * (0.81 + 0.09 * layer) * Math.min(1, k * 5)
    texture(
      c,
      [906 + (sprite % 3) * 100, 756 + Math.floor(sprite / 3) * 210, 96, 196],
      x - w * 0.5,
      y - height * k,
      w,
      height * k
    )
    c.restore()
  }
}

function shafts(c: Pen, t: number, x: number, y: number, streak: number, gain: number) {
  if (!gain) return
  c.save()
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = gain
  const r = random(streak + 77)
  for (let i = 0; i < streak; i++) {
    const direction = r()
    const slope = (direction > 0.48 ? 1 : -1) * (0.059 + r() * 0.98) + 0.08 * sin(t * 0.005 + i)
    const w = 9 + r() * 56
    const start = 80 + r() * 65
    const end = 303 + r() * 152
    const color = stops(c.createLinearGradient(0, y + start, 0, y + end), [
      '#ffe8780a',
      '#ffd1638c',
      '#ffac421f',
      '#ffc34400'
    ])
    const dx = 20 * (r() - 0.5)
    polygon(
      c,
      [
        [x + dx + slope * start, y + start],
        [x + dx + slope * start + w * 0.29, y + start],
        [x + slope * end + w, y + end],
        [x + slope * end, y + end]
      ],
      color
    )
  }
  c.restore()
}

function burst(c: Pen, t: number) {
  c.save()
  c.globalCompositeOperation = 'screen'
  for (const x of [347, 464, 550, 677, 737, 839, 240, 953]) {
    const a = t - 58 - abs(x - 612) * 0.3
    const k = fade(a, -60, 50) * fade(a, 357, 83)
    if (!k) continue
    const y = 538 - 12 * cos(x)
    c.globalAlpha = k
    glow(c, x, y, 100, 82, ['#fffece', '#ffc31ac4', '#ffcb4700'])
    glow(c, x, y - 36, 11 * k, 93 * k, ['#fff9b7', '#ffd04569', '#ffaf4000'])
    glint(c, x, y, 13, '#ffffdd')
  }
  c.restore()
  const k = fade(t, 0, 80) * fade(t, 461, 146)
  if (k > 0) {
    c.save()
    c.globalAlpha = k
    const w = ease(progress(t, 0, 438)) * 506
    glow(c, 624, 543, w, 35, ['#fffac3', '#ffcf50aa', '#ffd82100'])
    ellipse(c, 620, 549, w, '#ffb42c', 1.5)
    ellipse(c, 620, 548, w * 0.88, '#fffed9', 1.2)
    c.restore()
  }
}

function sparks(c: Pen, t: number) {
  const r = random(66902)
  for (let i = 0; i < 205; i++) {
    const u = progress(t, 64 + r() * 424, 1000 + r() * 745)
    const speed = 1.8 + 3.4 * r()
    const dx = (r() - 0.5) * 947
    const x = 610 + dx * (0.69 + 0.32 * ease(u)) + (8 + 19 * r()) * sin(4 * u + i) + 16 * u
    const y = 550 - (82 + 457 * r()) * ease(u) + 48 * u * u
    const s = (1 + pow(r(), 4) * 4) * sin(PI * u) * (0.7 + 0.3 * cos(speed * u * 4))
    if (s < 0.16) continue
    if (i % 5 === 0) {
      glow(c, x, y, 5 * s, 5 * s, ['#fffc76ee', '#ffc42890', '#ffc42800'])
      glint(c, x, y, s * 1.5, '#fffcd2')
    } else {
      ellipse(c, x, y, s, '#ffca51', s * 0.6, i + 5 * u)
      ellipse(c, x - 0.35, y - 0.3, s * 0.59, '#ffffd7', s * 0.38, i + 5 * u)
    }
  }
  for (let i = 0; i < 32; i++) {
    const k = progress(t, 536 + 280 * r(), 1570 + r() * 260)
    const a = r() * turn
    const x = 607 + cos(a) * (0.45 + 0.54 * ease(k)) * (303 + 163 * r())
    const y = 410 + sin(a) * (0.44 + 0.56 * ease(k)) * (142 + 132 * r()) - sin(k * PI) * 67
    const s = sin(k * PI) * (0.3 + r() * 0.8)
    const angle = 0.7 * cos(k * 8 + i) + sin(k * 10 + i) * 0.8
    if (s > 0) {
      c.save()
      c.translate(x, y)
      c.rotate(angle)
      c.scale(s, s * cos(k * 10 + i))
      polygon(
        c,
        [
          [-10, 0],
          [1, -3],
          [7, -1],
          [11, 1],
          [0, 2]
        ],
        i % 4 ? '#db9327' : '#4e794b'
      )
      taper(
        c,
        [
          [-10, 0, 0.37],
          [2, -1, 1],
          [11, 1, 0]
        ],
        '#ffdc75'
      )
      c.restore()
    }
  }
}

function swifts(c: Pen, t: number) {
  const k = progress(t, 556, 1620)
  if (!k) return
  c.save()
  c.globalAlpha *= fade(k, 0, 0.28) * fade(k, 1, 0.88)
  for (const [dx, dy, s, n] of [
    [51, 5, 0.84, 1],
    [5, -18, 1.24, 2],
    [-28, 16, 0.79, 3],
    [-88, -4, 0.52, 4],
    [95, 21, 0.45, 5]
  ]) {
    const u = ease(k * 0.77)
    const flap = sin(t * 0.0123 + n * 1.58),
      y = 330 - (238 + dy) * u + 14 * sin(k * 6 + n)
    const x = 581 + 380 * u + dx * (0.3 + u * 0.84)
    c.save()
    c.translate(x, y)
    c.rotate(-0.18 + cos(k * 4 + n) * 0.15)
    c.scale(s, s)
    taper(
      c,
      [
        [-13, 3, 0],
        [-3, 0, 3],
        [2, 0, 4.2],
        [9, -2, 2],
        [13, -1, 0]
      ],
      '#1a3c34'
    )
    taper(
      c,
      [
        [-14, -2, 0],
        [-5, 0.2, 2],
        [2, 0, 0.4]
      ],
      '#193d38'
    )
    taper(
      c,
      [
        [0, 1, 3.5],
        [-4, -4 + 4 * flap, 5.3],
        [-14, -6 + 12 * flap, 3.3],
        [-24, -9 + 19 * flap, 0.1]
      ],
      '#133731'
    )
    taper(
      c,
      [
        [0, 0, 3.5],
        [6, -5 - 5 * flap, 4.5],
        [11, -5 - 12 * flap, 2.2],
        [20, -7 - 18 * flap, 0]
      ],
      '#204039'
    )
    c.restore()
  }
  c.restore()
}

function dawn(c: Pen, time: number, x: number, y: number) {
  const rise = ease(progress(time, 0, 141))
  glow(c, 608, 356, 572, 337, ['#fff3c3e6', '#fff1c0ae', '#fffcec00'])
  c.save()
  c.globalAlpha = rise * (1 - 0.39 * fade(time, 390, 1140))
  c.translate(600, 349)
  c.scale(0.7 + 0.3 * rise, 0.7 + 0.3 * rise)
  texture(c, [1216, 0, 832, 500], -416, -349)
  c.restore()
  c.save()
  c.globalAlpha = rise
  const size = 0.45 + 0.55 * rise
  c.translate(x, y)
  c.scale(size, size)
  sunlight(c, 0, 0)
  c.restore()
  const mountains = fade(time, 88, 465)
  c.save()
  c.globalAlpha = mountains
  texture(c, [0, 0, 1200, 370], 0, 160 + 48 * (1 - mountains))
  c.restore()
}

function clearing(c: Pen, time: number, x: number, y: number, ground: number) {
  const wind = sin(0.004 * time)
  distantTrees(c, time, 0)
  distantTrees(c, time, 1)
  c.save()
  c.globalAlpha = ground * 0.78
  glow(c, 590, 497, 574, 112, ['#fffbdbfa', '#fcf9d397', '#ffffd800'])
  texture(c, mist, 24 + 59 * wind, 431, 624, 117)
  texture(c, mist, 565 + 27 * wind, 415, 690, 139)
  c.restore()
  shafts(c, time, x, y, 37, ground * 0.9)
  distantTrees(c, time, 2)
  c.save()
  c.globalAlpha = ground
  texture(c, [0, 384, 1200, 240], 0, 445)
  c.restore()
  drawTrees(c, time, 'grove')
  shafts(c, time, x, y, 21, 0.72 * ground)
  drawTrees(c, time, 'foreground')
  c.save()
  c.globalAlpha = ground
  texture(c, [0, 640, 1200, 100], 0, 561)
  c.restore()
}

function backlight(c: Pen, time: number, x: number, y: number, ground: number) {
  const hot = fade(time, 0, 158) * fade(time, 600, 157)
  c.save()
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = 0.73 * ground
  const rays = [
    [-1.07, 28],
    [-0.98, 7],
    [-0.86, 60],
    [-0.86, 4],
    [-0.54, 21],
    [-0.31, 9],
    [0.28, 22],
    [0.55, 76],
    [0.64, 10],
    [0.94, 24],
    [1.12, 16]
  ]
  const g = stops(c.createLinearGradient(0, y + 55, 0, 588), [
    '#fffbd100',
    '#ffe29068',
    '#ffc65a7d',
    '#ffc8663b',
    '#ff9e3500'
  ])
  for (const [direction, w] of rays) {
    const slope = direction + 0.073 * sin(0.005 * time + direction)
    polygon(
      c,
      [
        [x + 44 * slope, y + 44],
        [x + 44 * slope + 5, y + 44],
        [x + 440 * slope + w, 593],
        [x + 440 * slope, 593]
      ],
      g
    )
  }
  c.globalAlpha = (0.55 + 0.35 * hot) * fade(time, 0, 120)
  glow(c, x, y + 58, 203, 238, ['#fff0a4', '#ffbd3460', '#ffd22c00'])
  glow(c, 590, 432, 156, 202, ['#ffae419f', '#ffbe392f', '#ffb83000'])
  glow(c, 627, 554, 111, 22, ['#fff698bf', '#ffbb3f90', '#ffd63800'])
  c.restore()
}

// The illustration spans 1200 × 740 units, centered on the gesture's 100-unit stage.
export const sunlitPines: Shape = (c, { t }) => {
  const time = t * circleDuration
  if (time <= 0 || time >= circleDuration) return
  const x = 628 + 13 * ease(progress(time, 0, 414))
  const y = 348 - 147 * ease(progress(time, 0, 293)) - 7 * fade(time, 237, 1142)
  const ground = fade(time, 63, 246)
  c.save()
  c.scale(1 / 12, 1 / 12)
  c.translate(-600, -370)
  glow(c, 600, 391, 608, 371, ['#fff9e9f5', '#fff7e1d5', '#fff7db00'])
  glow(c, 605, 350, 473, 322, ['#fff9e9ef', '#fff7e1a8', '#fff7db00'])
  dawn(c, time, x, y)
  clearing(c, time, x, y, ground)
  backlight(c, time, x, y, ground)
  burst(c, time)
  sparks(c, time)
  swifts(c, time)
  if (time > 1260) {
    const f = fade(time, 1260, circleDuration)
    c.globalCompositeOperation = 'destination-out'
    c.globalAlpha = f * 0.77
    texture(c, mist, 360 - 456 * f, 510 - f * 217, 930, 360)
    texture(c, mist, 267 + 238 * f, 211 - f * 95, 842, 410)
  }
  c.restore()
}
