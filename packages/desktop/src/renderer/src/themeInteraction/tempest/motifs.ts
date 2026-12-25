import { dot, ease, turn as TAU, unit as cap, type Pen } from '../arcs/ink'

export const effects = [
  'click',
  'context',
  'charge',
  'release',
  'middle',
  'circle',
  'hover',
  'flick',
  'arrival',
  'departure',
  'wheel',
  'dwell',
  'double',
  'combo',
  'stroke',
  'selection',
  'chapter',
  'reward',
  'save',
  'wind'
] as const
export type TempestEffect = (typeof effects)[number]
const { cos, sin, abs } = Math
const seed = (i: number) => (((Math.sin(i * 437.137 + 75.829) * 43758.5453) % 1) + 1) % 1
export const gold = '#f0bc78',
  ivory = '#fff5d0',
  scarlet = '#ff644c',
  aqua = '#80e5e0',
  ink = '#091827',
  parchment = '#f7ddad',
  blue = '#60b6d4'

function scope(c: Pen, x: number, y: number, k: number, a: number, fn: () => void, sy = k): void {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(k, sy)
  fn()
  c.restore()
}
function faint(c: Pen, n: number, fn: () => void): void {
  c.save()
  c.globalAlpha *= cap(n)
  fn()
  c.restore()
}
function shape(c: Pen, d: string, f: string | CanvasGradient | null, s?: string, w = 0.85): void {
  const p = new Path2D(d)
  if (f) {
    c.fillStyle = f
    c.fill(p)
  }
  if (s) {
    c.strokeStyle = s
    c.lineWidth = w
    c.stroke(p)
  }
}
export function line(c: Pen, x: number, y: number, u: number, v: number, s: string, w = 0.8): void {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.strokeStyle = s
  c.lineWidth = w
  c.stroke()
}
function arc(c: Pen, x: number, y: number, r: number, s: string, w = 0.8, a = 0, b = TAU): void {
  c.beginPath()
  c.arc(x, y, Math.max(0.01, r), a, b)
  c.strokeStyle = s
  c.lineWidth = w
  c.stroke()
}
function glow(c: Pen, x: number, y: number, r: number, color: string, n = 0.65): void {
  if (!r) return
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.45, color + '60')
  g.addColorStop(1, color + '00')
  faint(c, n, () => {
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  })
}
export function star(c: Pen, x: number, y: number, r: number, color = gold, a = 0): void {
  glow(c, x, y, 3 * r, color, 0.46)
  scope(c, x, y, r / 8, a, () => {
    shape(c, 'M0 -11Q.65 -1 8 0Q.65 1 0 11Q-.65 1 -8 0Q-.65 -1 0 -11', color)
    dot(c, 0, 0, 1.2, '#ffffff')
  })
}
function flecks(c: Pen, n: number, d: number, t: number, color: string, dy = 1): void {
  for (let i = 0; i < n; i++) {
    const a = seed(i + 3) * TAU + t * (seed(i * 8) - 0.5),
      r = (0.15 + 0.8 * seed(i + 52)) * (d * (0.54 + 0.7 * t))
    const x = cos(a) * r,
      y = sin(a) * r * dy - 11 * t
    faint(c, 0.3 + 0.7 * abs(sin(i * 53 + t * 7)), () => {
      if (i % 8 === 0) star(c, x, y, 2 + seed(i) * 4, color, 0.2)
      else dot(c, x, y, 0.38 + 1.05 * seed(i * 2), i % 3 ? color : ivory)
    })
  }
}
export function butterfly(
  c: Pen,
  x: number,
  y: number,
  size: number,
  rot: number,
  flap = 1,
  iron = false
): void {
  scope(c, x, y, size / 28, rot, () => {
    const edge = iron ? '#88b8c9' : '#ff8867',
      vein = iron ? '#071621' : '#520f22'
    for (const side of [-1, 1]) {
      scope(
        c,
        0,
        0,
        side * (0.22 + 0.78 * flap),
        0,
        () => {
          const shade = c.createLinearGradient(1, 1, 26, -13)
          shade.addColorStop(0, iron ? '#0c1a2b' : '#ffb85b')
          shade.addColorStop(0.46, iron ? '#284258' : '#fb4834')
          shade.addColorStop(1, iron ? '#030c19' : '#9c1329')
          shape(
            c,
            'M1 1C7 -1 19 -5 21 2Q21 5 18 7Q19 11 14 12L16 19L12 15Q6 19 3 10Z',
            shade,
            edge,
            1.1
          )
          shape(c, 'M1 1Q5 -17 29 -23Q30 -16 27 -12L27 -9Q24 -1 14 -2Q6 -2 1 1Z', shade, edge, 1.1)
          shape(
            c,
            'M2 1Q12 -7 28 -21M7 -4Q13 -5 23 -5M13 -9L26 -11M2 2Q11 1 19 4M2 2Q12 6 14 12M3 4L8 14M3 -2Q13 -10 16 -17M18 -15L24 -15',
            null,
            vein,
            0.93
          )
          for (let j = 0; j < 5; j++)
            dot(c, 25 - j * 1.55, -17 + j * 3, j % 2 ? 0.64 : 0.99, parchment)
          for (let j = 0; j < 3; j++) dot(c, 8 + j * 3, 12 - j * 1.6, 0.8, parchment)
        },
        1
      )
      shape(c, 'M0 -4Q' + side * 2 + ' -12 ' + side * 7 + ' -13', null, edge, 0.75)
    }
    shape(c, 'M0 -7C3 -6 1 8 0 11C-1 8 -3 -6 0 -7', ink, edge, 0.7)
  })
}
export function leaf(c: Pen, x: number, y: number, r: number, a: number, color: string): void {
  scope(c, x, y, r / 11, a, () => {
    shape(c, 'M-11 2Q-3 -7 12 -2Q4 4 -11 2', color)
    shape(c, 'M-12 2Q0 -2 8 -2', null, ivory, 0.5)
  })
}
function chain(c: Pen, x: number, y: number, a: number, len: number, f = 1, l = 1): void {
  scope(c, x, y, l, a, () => {
    for (let i = 0; i < len * f; i += 8) {
      scope(c, i, 0, 1, 0.04 * sin(i), () => {
        const link =
          (i / 8) % 2 ? 'M-1 -1L7 -1Q12 0 7 1L-1 1Z' : 'M1 -3H7C13 -3 13 3 7 3H1C-4 3 -4 -3 1 -3Z'
        shape(c, link, null, '#07151d', 3.1)
        shape(c, link, null, '#ab8365', 1.8)
        shape(c, link, null, '#ffe1ac', 0.6)
      })
    }
  })
}
function fruit(c: Pen, x: number, y: number, k: number, open = 1): void {
  scope(c, x, y, k, 0, () => {
    glow(c, 0, 0, 39, scarlet, 0.39)
    shape(
      c,
      'M0 -34C5 -22 22 -16 22 0C21 13 6 22 0 34C-7 22 -22 14 -22 0C-22 -14 -4 -24 0 -34Z',
      '#281f28',
      gold,
      1.15
    )
    for (const side of [-1, 1]) {
      scope(
        c,
        0,
        0,
        side,
        0,
        () => {
          shape(
            c,
            'M0 -33Q1 -15 21 0L0 -7L-8 -6Q1 -14 0 -33M0 33Q1 15 21 0L0 7L-8 6Q1 14 0 33',
            '#644641',
            '#e8a765',
            0.7
          )
          shape(c, 'M1 -25L13 -10L20 -2L6 -11Z M2 28L16 9L5 13Z', '#a8784f', gold, 0.6)
        },
        1
      )
    }
    scope(
      c,
      0,
      0,
      1,
      0,
      () => {
        shape(c, 'M-22 0Q1 -16 22 0Q-1 17 -22 0', '#2b0a17', scarlet, 1.15)
        glow(c, 0, 0, 18, '#ff2715', 0.8)
        dot(c, 0, 0, 8, '#f04322')
        for (let j = 0; j < 20; j++)
          line(
            c,
            4 * cos(j * 0.314),
            4 * sin(j * 0.314),
            7 * cos(j * 0.314),
            7 * sin(j * 0.314),
            j % 2 ? gold : '#8c1427',
            0.7
          )
        dot(c, 0, 0, 4.5, '#100c1a')
        dot(c, -3.1, -2.6, 1.55, ivory)
      },
      0.02 + 0.98 * open
    )
  })
}
export function grow(
  c: Pen,
  x: number,
  y: number,
  a: number,
  r: number,
  depth: number,
  t: number,
  tone: string,
  code = 2
): void {
  if (t <= 0 || depth < 0) return
  const part = cap(t * 3.6),
    tilt = seed(code) * 0.6 - 0.3
  const u = x + r * part * cos(a + tilt),
    v = y + r * part * sin(a + tilt)
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(
    x + r * 0.55 * part * cos(a - tilt * 0.65),
    y + r * 0.55 * part * sin(a - tilt * 0.65),
    u,
    v
  )
  c.lineWidth = 0.54 + depth * depth * 0.074
  c.strokeStyle = tone
  c.stroke()
  if (depth > 0 && part >= 0.99) {
    const child = (t - 0.275) * 1.2
    grow(
      c,
      u,
      v,
      a + tilt * 0.54 - 0.18 - seed(code + 65) * 0.64,
      r * (0.62 + 0.18 * seed(code + 35)),
      depth - 1,
      child,
      tone,
      code * 2
    )
    grow(
      c,
      u,
      v,
      a + tilt * 0.54 + 0.1 + seed(code + 192) * 0.69,
      r * (0.63 + 0.21 * seed(code + 106)),
      depth - 1,
      child,
      tone,
      code * 2 + 1
    )
  } else if (depth === 0 && seed(code + 21) > 0.5) {
    if (code % 3 === 0) leaf(c, u, v, 2 + seed(code) * 4, a, tone)
    else dot(c, u, v, 0.5 + seed(code + 2), tone)
  }
}
export function plume(c: Pen, x: number, y: number, s: number, a: number, col = parchment): void {
  scope(c, x, y, s, a, () => {
    shape(
      c,
      'M-22 16Q-13 10 -12 1L-9 2L-10 -2Q-6 -10 2 -13L3 -10L5 -15Q14 -20 27 -20Q23 -9 13 -6L15 -4L5 -1L10 0Q4 6 -6 7L-4 8Q-9 12 -18 13Z',
      col,
      gold,
      0.6
    )
    shape(c, 'M-27 21Q-7 -3 24 -18', null, '#7f4d32', 1.1)
    shape(c, 'M-27 22Q-6 -2 22 -16', null, ivory, 0.7)
    for (let j = 0; j < 5; j++)
      line(c, -14 + j * 5, 7 - j * 3, -9 + j * 5, 6 - j * 3, '#966844', 0.58)
  })
}
function bottle(c: Pen, x: number, y: number, k: number, a: number): void {
  scope(c, x, y, k, a, () => {
    glow(c, 0, 0, 30, blue, 0.26)
    shape(
      c,
      'M-5 -28L-4 -16Q-4 -11 -10 -8Q-13 -7 -13 -2V22Q-13 26 -9 26H9Q13 26 13 22V-2Q13 -7 10 -8Q4 -11 4 -16L5 -28Z',
      '#47768670',
      aqua,
      1.3
    )
    shape(c, 'M-9 -2V21Q-9 23 5 23M-9 -6L-2 -13M7 -3V9M-6 -25H6', null, ivory, 1.1)
    shape(c, 'M-4 -30H4L3 -21H-3Z', '#ab6647', gold, 1)
    scope(c, 1, 7, 1, 0.19, () => {
      shape(c, 'M-5 -11Q0 -13 5 -11V10Q0 12 -5 10Z', '#dcb783', ivory, 0.9)
      shape(c, 'M-5 -10Q2 -7 5 -11M-2 -9V10', null, '#986049', 0.8)
      shape(c, 'M-6 1L5 -1M-6 -2L6 1', null, '#ae2828', 1.7)
    })
    star(c, 9, -6, 4, ivory)
  })
}
function doll(c: Pen, x: number, y: number, k: number, a: number): void {
  scope(c, x, y, k, a, () => {
    shape(
      c,
      'M-3 -6L-18 -12Q-22 -10 -19 -6L-7 0L-7 6L-12 21Q-9 25 -6 22L0 10L6 22Q9 25 12 21L7 6L7 0L19 -6Q22 -10 18 -12L3 -6Z',
      '#b77a50',
      gold,
      1.4
    )
    dot(c, 0, -16, 11, '#cd9159')
    arc(c, 0, -16, 11, parchment, 1.2)
    shape(c, 'M-7 -23Q-5 -17 -8 -11M5 -24Q8 -17 5 -10M-6 4L6 1M-7 7L6 4', null, '#895034', 0.9)
    dot(c, -4, -16, 1.4, ink)
    dot(c, 4, -16, 1.4, ink)
    shape(c, 'M-4 -12Q0 -9 4 -12', null, ink, 1.1)
    shape(c, 'M-7 -6Q-2 -1 8 -6M-5 -4L5 -3Q18 9 26 -2', null, scarlet, 2.1)
  })
}
function ripples(c: Pen, x: number, y: number, t: number, n = 4, size = 70, tone = aqua): void {
  scope(
    c,
    x,
    y,
    1,
    0,
    () => {
      for (let j = 0; j < n; j++) {
        const r = (t * 0.55 + j / n) % 1
        faint(c, 1 - r, () => {
          arc(c, 0, 0, size * r, tone, 2.4, r * 3, r * 3 + 4.7)
          arc(c, 0, 0, size * r + 3, ivory, 1, r * 4 - 1.8, r * 4 + 0.2)
        })
      }
    },
    0.23
  )
}
function seal(c: Pen, r: number, t: number, color: string): void {
  arc(c, 0, 0, r, color, 0.95)
  arc(c, 0, 0, r - 6, color, 0.46)
  for (let j = 0; j < 32; j++) {
    const a = (j / 32) * TAU + t
    scope(c, r * cos(a), r * sin(a), 1, a, () => {
      if (j % 4 === 0) shape(c, 'M6 0L-4 2L-13 0L-4 -2Z', ink, color, 0.9)
      else line(c, 0, 0, -3, 0, color, 0.8)
    })
  }
}
function fragments(c: Pen, n: number, r: number, t: number, tone: string): void {
  for (let j = 0; j < n; j++) {
    const a = j * 2.4 + 0.7 * seed(j),
      d = (0.32 + seed(j + 122) * 0.8) * r
    scope(
      c,
      d * cos(a),
      d * sin(a) * 0.65 + t * t * 19,
      (0.25 + seed(j + 32) * 0.84) * (1 - 0.37 * t),
      a + t * 3,
      () => {
        shape(c, 'M-8 0L4 -3L13 0L-1 4Z', '#131e2b', tone, 0.9)
        shape(c, 'M-7 0L5 -2L10 0L1 1Z', j % 2 ? '#507187' : tone)
      }
    )
  }
}

function path(
  x: number,
  y: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  t: number
): [number, number] {
  const s = 1 - t
  return [
    s * s * s * x + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3,
    s * s * s * y + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3
  ]
}
function wind(c: Pen, t: number, thorns = false): void {
  const coords: [number, number, number, number, number, number, number, number] = [-100, 31, -28, -58, 21, 63, 101, -30]
  for (let j = 0; j < 3; j++) {
    let prev: [number, number] | undefined
    for (let i = 0; i < 65; i++) {
      const u = i / 64
      const [x, y] = path(...coords, u),
        v = y + j * 6 * sin(u * 9 + t * 5)
      const start = prev
      if (start && u < ease(t * 1.75))
        faint(c, (j ? 0.5 : 0.93) * sin(u * 3.14), () => {
          line(
            c,
            ...start,
            x,
            v,
            j === 1 ? gold : thorns ? aqua : scarlet,
            j ? 0.7 : thorns ? 2.2 : 1.6
          )
          if (thorns && j === 0 && i % 6 === 2) {
            const k = i % 12 === 2 ? 1 : -1
            grow(c, x, v, k * 1.16, 12 + seed(i) * 5, 2, 1, i % 3 ? gold : scarlet, i)
            shape(c, 'M' + x + ' ' + v + 'l-11 ' + k * 12 + 'l5 ' + -k * 12 + 'Z', scarlet)
          }
        })
      prev = [x, v]
    }
  }
  for (let j = 0; j < 3; j++) {
    const u = cap(t * 1.29 + 0.25 - j * 0.26)
    const [x, y] = path(...coords, u)
    if (!thorns)
      butterfly(
        c,
        x,
        y - 7 + sin(t * 6 + j) * 9,
        19 - j * 4,
        0.45 + cos(t * 6 + j) * 0.5,
        abs(cos(t * 9 + j))
      )
    else leaf(c, x, y, 10 - j, t * 4 + j, scarlet)
  }
}
export function paintMotif(
  c: Pen,
  id: TempestEffect,
  t: number,
  o: { power?: number; spin?: number; angle?: number } = {}
): void {
  const e = ease(t * 2.35),
    b = sin(t * Math.PI),
    f = 0.38 + 0.62 * abs(cos(10 * t)),
    a = t * TAU
  const st = o.spin ?? 1
  c.lineCap = 'round'
  c.lineJoin = 'round'
  switch (id) {
    case 'click':
      glow(c, 0, 0, 39, scarlet, 0.34)
      flecks(c, 34, 80, t, gold, 0.71)
      scope(
        c,
        -4,
        9,
        1,
        -0.36,
        () => {
          arc(c, 0, 0, 38 * e, scarlet, 1, a * 0.22, a * 0.22 + 2.83)
          arc(c, 0, 0, 34 * e, gold, 0.6, 2.5, 5.7)
        },
        0.58
      )
      butterfly(c, 4 - 7 * t, -54 * t * t + 5, 30 * e, 0.45 - 0.7 * t, f)
      butterfly(c, -40 * e, 12 - t * 28, 11 * e, -0.55, 1 - 0.28 * f)
      butterfly(c, 47 * e, -15 * t - 10, 13 * e, 0.68, 0.8)
      break
    case 'context':
      glow(c, 0, 0, 45, blue, 0.55)
      for (let j = 0; j < 8; j++)
        scope(
          c,
          0,
          0,
          0.83,
          j * 0.79,
          () => {
            const r = (42 + seed(j) * 38) * e
            shape(
              c,
              'M0 0L' +
                r * 0.38 +
                ' -3L' +
                r * 0.75 +
                ' 3L' +
                r +
                ' -6L' +
                r * 0.77 +
                ' 6L' +
                r * 0.4 +
                ' 0Z',
              '#1b3346',
              '#7eb6c9',
              0.58
            )
          },
          0.64
        )
      fragments(c, 17, 69 * e, t, blue)
      butterfly(c, 0, 2, 34 * e, -0.21, t < 0.28 ? f : 0.97, t > 0.26)
      star(c, -4, 1, 7, scarlet)
      break
    case 'charge': {
      const p = o.power ?? cap(t * 1.1),
        d = 49 - 34 * p
      glow(c, 0, 0, 26 + p * 28, aqua, 0.47)
      arc(c, 0, 0, 49, '#d3bd8580', 0.8)
      arc(c, 0, 0, 49, gold, 2.3, -1.57, -1.57 + TAU * p)
      for (let j = 0; j < 6; j++) {
        const ang = (j * TAU) / 6 + (o.angle ?? a) * 0.78
        faint(c, 0.61, () => arc(c, 0, 0, d + 6, j % 2 ? gold : aqua, 0.65, ang - 0.72, ang))
        scope(c, d * cos(ang), d * sin(ang), 1.03 - p * 0.42, ang * 2, () => {
          dot(c, 0, 0, 8, ink)
          arc(c, 0, 0, 6, j % 2 ? gold : aqua, 3)
          for (let k = 0; k < 8; k++)
            scope(c, 0, 0, 1, k * 0.7854, () => line(c, 0, 5, 0, 9, j % 2 ? gold : aqua, 2.6))
        })
      }
      for (let j = 0; j < 3; j++)
        grow(c, 0, 19, -1.64 + (j - 1) * 0.65, 17, 4, 0.68 + p * 0.36, gold, 6 + j)
      star(c, 0, 4, 6 + 8 * p, ivory)
      flecks(c, 25, 61, 1 - p, aqua)
      break
    }
    case 'release': {
      const pull = ease((t - 0.26) * 1.3)
      for (let j = 0; j < 4; j++) {
        const ang = (j < 2 ? 1 : -1) * (j % 2 ? 2.67 : 0.47)
        chain(
          c,
          (16 + 26 * pull) * cos(ang),
          (15 + 26 * pull) * sin(ang),
          ang,
          63 - 17 * pull,
          1,
          1.05
        )
      }
      fragments(c, 15, 75 * pull, t, gold)
      glow(c, 0, 0, 43, scarlet, 0.58)
      line(c, -80 * e, 0, 80 * e, 0, '#ff795b9c', 1.35)
      fruit(c, 0, 0, 1.28 * e, ease((t - 0.12) * 3.5))
      flecks(c, 16, 99, t, scarlet, 0.38)
      break
    }
    case 'middle':
      for (const dir of [-1, 1]) {
        scope(
          c,
          0,
          0,
          dir,
          0,
          () => {
            for (let j = 0; j < 3; j++) {
              const radius = 22 + j * 11 + t * 27
              arc(c, 0, -6, radius, j % 2 ? gold : aqua, 1.7 - j * 0.45, -0.58, 0.58)
            }
          },
          1
        )
      }
      ripples(c, 0, 25, t)
      doll(c, 0, 7 - 17 * b, 1.12, 0.22 * sin(a))
      flecks(c, 18, 76, t, gold, 0.76)
      break
    case 'circle':
      scope(c, 0, 0, 0.72 + e * 0.28, st * (t - 0.45) * 1.6, () => {
        glow(c, 0, 0, 50, blue, 0.32)
        seal(c, 53, t * st, gold)
        for (let i = 0; i < 2; i++)
          scope(c, 0, 0, 1, i * Math.PI, () => {
            const col = i ? scarlet : aqua
            arc(c, 0, 0, 43, col, 1.3, 0.03, 3.09)
            for (let j = 0; j < 3; j++)
              grow(c, 0, 2, -1.53 + (j - 1) * 0.68, 12, 5, cap(t * 2.7), col, j + 2)
            star(c, 43, 0, 5, col)
          })
        star(c, 0, 0, 8, ivory, 0.78)
        flecks(c, 24, 56, t, gold)
      })
      break
    case 'hover':
    case 'stroke':
      wind(c, t, id === 'stroke')
      flecks(c, 21, 94, t, id === 'stroke' ? aqua : gold, 0.47)
      break
    case 'flick':
      scope(c, 0, 0, 1, -0.28, () => {
        fragments(c, 19, 83 * e, t, aqua)
        shape(c, 'M-100 9Q-53 -9 106 -2Q-12 -3 -100 9', '#ff6a52')
        shape(c, 'M-91 16Q-53 -3 108 -2Q-12 0 -91 16', '#fff4d3')
        shape(c, 'M-68 -3Q-37 -17 78 -5', null, scarlet, 1.25)
        star(c, -38 + 95 * e, 0, 12, ivory, 0.47)
        flecks(c, 21, 115, t, scarlet, 0.22)
      })
      break
    case 'arrival':
    case 'departure': {
      const into = id === 'arrival',
        v = into ? ease(t * 1.45) : 1 - t * t
      const tone = into ? gold : scarlet
      scope(
        c,
        0,
        3,
        1,
        0,
        () => {
          for (let j = 0; j < 5; j++)
            grow(
              c,
              -73,
              13,
              0.16 - j * 0.198,
              39 + j,
              5,
              v,
              j % 2 ? tone : into ? '#8cbba4' : '#bc574f',
              j + 1
            )
        },
        0.5
      )
      if (!into) fragments(c, 19, 83, t, '#eba27e')
      for (let j = 0; j < 6; j++)
        leaf(
          c,
          -39 + seed(j) * 120 + (into ? 0 : t * 40),
          seed(j + 20) * 57 - 29 + t * 13,
          6,
          sin(j) + t * 3,
          j % 2 ? scarlet : gold
        )
      flecks(c, 24, 94, t, tone, 0.49)
      star(c, -70 + 96 * v, 1, 8, tone)
      break
    }
    case 'wheel':
      for (let j = 0; j < 5; j++)
        scope(c, -11 + 8 * j, 23 - j * 5, 0.64 + j * 0.13, 0.098 - j * 0.066, () => {
          shape(
            c,
            'M-80 0Q-37 20 -15 -13Q14 -56 40 -23Q23 -37 16 -18Q6 22 -80 0',
            j % 2 ? '#3cacc666' : '#3096aa88',
            j % 2 ? aqua : blue,
            1.1
          )
          shape(c, 'M-53 4Q-29 6 -10 -16Q8 -37 29 -29', null, ivory, 0.9)
          for (let k = 0; k < 5; k++)
            dot(
              c,
              19 + seed(k * j + 61) * 29,
              -21 - 21 * seed(k + j) + 14 * t * t,
              0.7 + seed(k) * 1.34,
              aqua
            )
        })
      ripples(c, -4, 31, t, 3, 87)
      flecks(c, 23, 96, t, aqua, 0.71)
      break
    case 'dwell':
      ripples(c, 0, 25, t, 5, 83)
      glow(c, 0, 4, 36, aqua, 0.34)
      bottle(c, 0, 14 - 21 * b, 1.28, 0.65 + 0.22 * sin(a))
      flecks(c, 17, 81, t, aqua, 0.65)
      star(c, 33, -16, 5, gold)
      break
    case 'double':
      scope(c, 0, 0, 1, Math.PI * ease(t * 1.4), () => {
        for (const k of [-1, 1])
          scope(c, 0, 0, k, 0, () => {
            shape(
              c,
              'M-22 35L-19 28C-19 12 -4 10 0 0C4 10 19 12 19 28L22 35Z',
              '#60bcd622',
              aqua,
              1
            )
            shape(
              c,
              'M-16 30Q0 ' + (k < 0 ? 35 - t * 48 : -10 + t * 43) + ' 16 30Z',
              k < 0 ? aqua : gold
            )
            line(c, -24, 35, 24, 35, gold, 3)
            arc(c, 0, 0, 45, k < 0 ? aqua : gold, 0.85, 0.23, 2.74)
          })
        for (let j = 0; j < 8; j++) dot(c, 0, ((t + j / 8) % 1) * 28, 0.9, gold)
        star(c, 0, 0, 6, ivory)
      })
      flecks(c, 20, 68, t, gold)
      break
    case 'combo':
      for (const k of [0, 1, 2, 3]) {
        const angle = k % 2 ? -0.36 : 0.36
        scope(c, 0, 0, 1, angle + (k > 1 ? Math.PI : 0), () =>
          chain(c, 5 + 36 * t, 0, 0.03 * sin(t * 9), 61, 1, 1.25)
        )
      }
      star(c, 0, 0, 17 * b, scarlet, 0.33)
      fragments(c, 21, 78 * e, t, gold)
      flecks(c, 24, 89, t, gold, 0.42)
      break
    case 'selection':
      shape(c, 'M-81 -16H78V18H-81Z', '#f37c6230')
      for (const k of [-1, 1])
        scope(c, k * 81, 0, k, 0, () => {
          shape(c, 'M-11 -17H0V17H-11M-7 -13H-4V-7M-7 13H-4V7', null, gold, 1.25)
          star(c, -1, 17, 4, gold)
        })
      line(c, -78, 14, -78 + 143 * e, 14, scarlet, 1.4)
      plume(c, 117 * e - 79, -10, 1.22, -0.09)
      break
    case 'chapter':
      for (const k of [-1, 1])
        scope(
          c,
          0,
          0,
          k,
          0,
          () => {
            shape(c, 'M0 26L55 22L49 -8L0 -2Z', '#824b36', gold, 1)
            shape(c, 'M0 24Q14 16 52 19L46 -13Q17 -19 0 -5Z', '#ecd9b4', ivory, 0.95)
            for (let i = 0; i < 4; i++)
              shape(c, 'M7 ' + (i * 5 - 3) + 'q14 -6 32 -4', null, '#996846', 0.8)
          },
          1
        )
      butterfly(c, 10, 6 - 46 * t, 20 * e, 0.4, f)
      flecks(c, 24, 77, t, gold, 0.7)
      break
    case 'reward': {
      shape(c, 'M-41 -25H41V25H-41Z', '#dbb995', parchment, 1.8)
      shape(c, 'M-40 24L0 -2L40 24', parchment, '#9c6642', 1)
      const fold = -48 + 55 * ease(t * 2.8)
      shape(c, 'M-40 -24L0 ' + fold + 'L40 -24', parchment, '#9c6642', 1.2)
      scope(c, 0, 4, Math.max(0.001, ease((t - 0.27) * 5)), 0, () => {
        dot(c, 0, 0, 12, '#ac2723')
        arc(c, 0, 0, 9, gold, 1)
        shape(c, 'M-5 0L-1 4L6 -4', null, ivory, 1.8)
        star(c, 7, -6, 6, ivory)
      })
      flecks(c, 22, 86, t, gold, 0.55)
      break
    }
    case 'save':
      glow(c, 0, 0, 46, gold, 0.23)
      seal(c, 44, a * 0.25, gold)
      for (let j = 0; j < 3; j++) grow(c, 0, 17, -1.57 + (j - 1) * 0.78, 14, 4, e, gold, j + 8)
      for (let j = 0; j < 3; j++) grow(c, 0, 15, 1.57 + (j - 1) * 1.2, 6, 3, e, parchment, j + 8)
      star(c, cos(a) * 44, sin(a) * 44, 8, ivory)
      break
    case 'wind':
      for (let j = 0; j < 4; j++) {
        const x = -68 + j * 43 + t * 25,
          y = sin(j * 6.9 + t * 6) * 25
        butterfly(c, x, y, 9 + 12 * seed(3 * j), 0.75 - 0.4 * j, f)
        leaf(c, x - 12, y + 21, 8, t * 7 + j, scarlet)
      }
      flecks(c, 42, 103, t, gold, 0.58)
      break
  }
}
