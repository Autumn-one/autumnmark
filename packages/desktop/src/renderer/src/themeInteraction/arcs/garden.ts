import { dot, ease, fill, focus, glint, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function needles(c: Pen, x: number, y: number, angle: number, size: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  c.beginPath()
  for (let i = -5; i <= 5; i++) {
    c.moveTo(0, 0)
    c.lineTo(i * 2.3, -16 + i * i * 0.42 + Math.sin(i * 4) * 2)
  }
  trace(c, '#245743', 1.3)
  c.restore()
}

export function pineMoon(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'context') {
    const r = 20 * ease(3 * t)
    dot(c, 0, -9, r, '#efbc69')
    for (let j = 0; j < 6; j++) {
      const w = 26 + 9 * Math.sin(t * 7 + j)
      oval(c, 0, 7 + 4 * j, w, 1.4, j % 2 ? '#326457' : '#dca550')
    }
    return
  }
  if (kind === 'double') {
    for (let i = -2; i <= 2; i++) {
      const h = ease(t * 2.8 - Math.abs(i) * 0.4)
      c.save()
      c.translate(i * 15, 29 - 2 * i * i)
      c.scale(1, h * (1 - Math.abs(i) * 0.19))
      stroke(c, '#604538', 2, 'M0 0V-45')
      for (let j = 0; j < 4; j++) needles(c, 0, -6 - 11 * j, Math.sin(t * 6 + i) * 0.14, 1.5 - j * 0.19)
      c.restore()
    }
    stroke(c, '#358574', 1.7, 'M-46 24Q-23 34 0 29T46 25')
    return
  }
  if (kind === 'hover') {
    needles(c, 4 * Math.sin(t * 5), 10 - t * 12, t * 2, 1.4)
    return
  }
  const growth = ease(t * 1.8)
  const moon = kind === 'scene' ? 21 : 12
  const y = 10 - growth * 29
  wash(c, 13, y, moon * 1.8, '#efbd57')
  dot(c, 13, y, moon, '#ffe1a2')
  oval(c, 13, y, moon - 2, moon - 2, '#fffae1')
  if (kind === 'scene' || kind === 'reward') {
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side * growth, 1)
      fill(c, '#547c7166', 'M-24 23L12 3L17 7L39 -9L49 -3L57 -6L98 23Z')
      fill(c, '#26554488', 'M-34 26L19 10L28 14L39 7L82 25Z')
      c.restore()
    }
  }
  c.translate(-32, 25)
  c.scale(growth, growth)
  fill(c, '#263f37', 'M0 0Q15 -3 22 -18L31 -20L45 -33L32 -17L24 -14Q20 -1 0 5Z')
  stroke(c, '#3d5844', 1.6, 'M20 -12L38 -7L53 -14M28 -18L16 -30')
  for (const [i, [x, y]] of [[18, -29], [42, -30], [51, -14], [33, -9], [29, -18]].entries()) {
    needles(c, x, y, i * 0.32 - 0.43 + Math.sin(7 * t + i) * 0.16, ease(t * 3 - i * 0.19))
  }
}

function envelope(c: Pen, t: number) {
  const flap = 14 - 37 * ease(t * 3)
  fill(c, '#fff7dc', 'M-26 -14H26V16H-26Z')
  stroke(c, '#b04d54', 1.6, 'M-26 -14H26V16H-26ZM-26 16L-5 0M26 16L5 0')
  const fold = 'M-26 -14L0 ' + flap + 'L26 -14Z'
  fill(c, '#f7bdb3', fold)
  stroke(c, '#bd5d61', 1.6, fold)
  dot(c, 0, flap, 4, '#be424c')
  dot(c, 0, flap, 2, '#ffdb8b')
}

function butterfly(c: Pen, t: number, size: number) {
  c.save()
  c.scale(size, size)
  c.rotate(Math.cos(7 * t) * 0.45)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side * (0.23 + 0.77 * Math.abs(Math.cos(t * 14))), 1)
    fill(c, '#c65267', 'M0 0C8 -20 25 -22 16 -4L11 0C19 9 5 17 0 3Z')
    fill(c, '#ffc0a7', 'M2 -2Q18 -20 15 -8L10 -2ZM3 1Q15 1 8 7Z')
    dot(c, 14, -10, 2, '#fff4b8')
    stroke(c, '#90424a', 1, 'M0 0Q0 -8 5 -10')
    c.restore()
  }
  stroke(c, '#974245', 2.2, 'M0 -4V6')
  c.restore()
}

export function begoniaPost(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'context') {
    c.rotate(-0.38)
    const r = 24 + 13 * (1 - ease(4 * t))
    dot(c, 0, 0, r, '#ac3149')
    oval(c, 0, 0, r - 3, r - 3, '#ffbd7a', 2)
    blossom(c, 0, 0, ease(t * 4), 0.3)
    return
  }
  if (kind === 'double') {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(23 * side * Math.sin(t * 3), 26 - 53 * t)
      c.rotate(side * Math.cos(4 * t))
      butterfly(c, t + side * 0.15, 1.08)
      c.restore()
    }
    blossom(c, 0, 22, 0.83 * ease(4 * t), t)
    return
  }
  if (kind === 'save' || kind === 'hover') {
    c.translate(0, Math.sin(7 * t) * 9)
    butterfly(c, t, 1.25)
    return
  }
  c.translate(0, 12)
  envelope(c, t)
  const count = kind === 'scene' ? (f.full ? 5 : 3) : kind === 'reward' ? 3 : 1
  for (let i = 0; i < count; i++) {
    const p = unit((t - 0.12 - 0.06 * i) * 1.5)
    c.save()
    c.translate((i - (count - 1) / 2) * 32 * p + Math.sin(8 * p + i) * 10, -12 - p * 36)
    butterfly(c, t + i, 0.9 * ease(3 * p))
    c.restore()
  }
}

function blossom(c: Pen, x: number, y: number, r: number, spin: number) {
  c.save()
  c.translate(x, y)
  c.rotate(spin)
  c.scale(r, r)
  for (let i = 0; i < 5; i++) {
    c.rotate(turn / 5)
    const petal = 'M0 0Q-11 -9 -2 -16L0 -13L2 -16Q11 -9 0 0'
    fill(c, i % 2 ? '#ffc4d6' : '#ffe2e9', petal)
    stroke(c, '#d25882', 0.9, petal)
    stroke(c, '#ee6788', 1.2, 'M0 0V-6')
    dot(c, 0, -6, 1.2, '#bf7a2f')
  }
  dot(c, 0, 0, 2.4, '#f8bf54')
  c.restore()
}

export function springBranch(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'context') {
    c.rotate(-0.63 + t * 0.4)
    stroke(c, '#8f5949', 2.2, 'M0 37Q8 6 -8 -24M2 9L-15 -3')
    fill(c, '#69994e', 'M2 13Q5 -3 30 -4Q23 12 2 13')
    blossom(c, -8, -20, 1.14 * ease(3 * t), t)
    blossom(c, -15, -3, 0.62 * ease(3 * t - 0.5), -t)
    return
  }
  if (kind === 'double') {
    for (let j = 0; j < 9; j++) {
      const p = ease(t * 2.5 - j * 0.13)
      const a = j * turn / 9 + t
      blossom(c, 32 * Math.cos(a) * p, 32 * Math.sin(a) * p, 0.75 * p, 3 * t + j)
    }
    return
  }
  const wide = kind === 'scene'
  if (kind === 'hover') {
    blossom(c, 9 * Math.sin(t * 4), 20 * t - 9, 0.85, t * 2)
    return
  }
  if (wide || kind === 'save') {
    c.save()
    c.scale(ease(2 * t), 1)
    fill(c, '#783845', 'M82 -24Q37 -19 14 0L-46 8L13 -3L40 -19Z')
    stroke(c, '#783845', 1.5, 'M24 -9L-6 -12L-17 -22M-11 1L-27 21L-43 25')
    c.restore()
  }
  const flowers = wide ? [[50, -17], [26, -6], [0, 1], [-17, -22], [-36, 6], [-31, 22]]
    : kind === 'reward' ? [[0, 0], [-22, 13], [18, -18]] : [[0, 0]]
  for (const [i, [x, y]] of flowers.entries()) {
    const bloom = ease(2.6 * t - i * 0.27)
    blossom(c, x, y, bloom * (flowers.length === 1 ? 1.45 : 0.95 - i * 0.045), i + bloom * 0.5)
  }
  for (let i = 0; i < (f.full ? 10 : 5); i++) {
    const p = (t + i * 0.37) % 1
    c.save()
    c.translate((wide ? 74 : 27) * Math.sin(5 * i + p * 2), p * 78 - 39)
    c.rotate(i + t * 6)
    fill(c, '#ec87a5', 'M0 4Q-7 -1 -1 -6L0 -4L2 -6Q6 -1 0 4')
    c.restore()
  }
}

export function moonFan(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'hover') {
    c.rotate(0.65 * t)
    fill(c, '#b87829', 'M-1 -19A20 20 0 1 0 20 2A18 18 0 0 1 -1 -19')
    blossom(c, 9, 9, 0.78, t)
    return
  }
  if (kind === 'context') {
    c.rotate(-0.35 + Math.sin(6 * t) * 0.21)
    stroke(c, '#8b5736', 4, 'M0 10V39')
    dot(c, 0, -9, 27, '#ffebcb')
    oval(c, 0, -9, 27, 27, '#ac6e31', 2)
    stroke(c, '#824933', 1.6, 'M-26 -5L-6 -4L12 -18M-9 -4L-2 6')
    blossom(c, 10, -16, ease(t * 3) * 0.72, t)
    blossom(c, -3, 3, 0.55, t)
    return
  }
  if (kind === 'double') {
    dot(c, 0, 0, 24 * ease(t * 3), '#ffcd7d')
    dot(c, -9, -6, 19 * ease(t * 3), '#94454c')
    for (let j = 0; j < 6; j++) {
      const a = j * turn / 6 + t * 3
      blossom(c, 34 * Math.sin(a), 27 * Math.cos(a), 0.57, a)
    }
    return
  }
  const open = ease(2.3 * t) * (1 - 0.38 * t ** 5)
  c.translate(0, 23)
  c.rotate(-1.05 * open)
  for (let i = 0; i < 12; i++) {
    c.save()
    c.scale(open, 1)
    fill(c, i % 2 ? '#ed9f88' : '#ffe0ad', 'M0 -12V-56Q6 -57 10 -55L2 -12Z')
    stroke(c, '#a86143', 1.1, 'M0 6V-55')
    stroke(c, '#fff3c2', 2, 'M0 -51L9 -50')
    c.restore()
    c.rotate(0.175 * open)
  }
  dot(c, 0, 0, 3, '#b2772f')
  c.rotate(-1.05 * open)
  dot(c, 0, -34, 11 * open, '#fff5cd')
  blossom(c, -10, -28, open * 0.62, 0.24)
  if (kind === 'scene' || kind === 'reward') {
    for (let i = 0; i < 12; i++) {
      const a = i * turn / 12 + t
      glint(c, 63 * Math.cos(a) * open, -20 + Math.sin(a) * 31, 3 + Math.sin(12 * t + i) * 2, '#c68928')
    }
  }
}
