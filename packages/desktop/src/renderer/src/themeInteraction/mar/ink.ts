import { unit as clamp, ease as out, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'

type Color = string | CanvasGradient | null
const TAU = Math.PI * 2,
  pi = Math.PI,
  { sin, cos, abs, min, max, sqrt, pow, atan2, hypot } = Math
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const rand = (i: number) => {
  const n = sin(i * 154.15 + 1.85) * 47598.17
  return n - Math.floor(n)
}
export const ruby = ['#750f28', '#f72c3f', '#ff8e51', '#ffe398'],
  azure = ['#103385', '#147afa', '#3aebff', '#dbffff'],
  amber = ['#a14809', '#ff9f00', '#ffef66', '#ffffe7'],
  mint = ['#004859', '#00bfa6', '#75ffce', '#f2ffbd'],
  pink = ['#9c1760', '#ff5b9a', '#ffb8df', '#fff0fc'],
  amethyst = ['#391876', '#9f52fa', '#e69bff', '#fff1ff']
const stones = [ruby, amber, mint, azure, amethyst, pink, azure, amber]
export function group(c: Pen, x: number, y: number, a: number, s: number, fn: () => void, sy = s) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(s, sy)
  fn()
  c.restore()
}

function start(c: Pen, x: number, y: number) {
  c.beginPath()
  c.moveTo(x, y)
}

function finish(c: Pen, f: Color, s?: Color, w = 1) {
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (s) {
    c.lineWidth = w
    c.strokeStyle = s
    c.stroke()
  }
}

function disc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  f: Color,
  s?: Color,
  w?: number,
  ry = r,
  a = 0
) {
  c.beginPath()
  c.ellipse(x, y, max(0.001, r), max(0.001, ry), a, 0, TAU)
  finish(c, f, s, w)
}

function arc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  start: number,
  end: number,
  s: Color,
  w: number
) {
  c.beginPath()
  c.arc(x, y, r, start, end)
  finish(c, null, s, w)
}

export function shape(c: Pen, p: number[], f: Color, s?: Color, w = 1) {
  start(c, p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  if (f) c.closePath()
  finish(c, f, s, w)
}

function svg(c: Pen, d: string, f: Color, s?: Color, w = 1) {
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

function grad(c: Pen, x: number, y: number, u: number, v: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, u, v)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}

function metal(c: Pen) {
  return grad(c, -3, -8, 2, 7, '#dffeff', '#fff', '#8090b2', '#33415c', '#a0c7ee', '#fff')
}

function gold(c: Pen, y: number, h: number) {
  return grad(
    c,
    0,
    y,
    0,
    h,
    '#fffeb8',
    '#e19326',
    '#ffea80',
    '#fffde3',
    '#df931d',
    '#8f3d14',
    '#ffffa6'
  )
}

export function glow(c: Pen, x: number, y: number, r: number, col = '#ffc13c', strength = 0.7) {
  c.save()
  c.globalAlpha *= strength
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(0.32, col + '85')
  g.addColorStop(1, col + '00')
  disc(c, x, y, r, g)
  c.restore()
}

export function spark(c: Pen, x: number, y: number, r: number, col = '#ffd362', a = 0) {
  group(c, x, y, a, r / 10, () => {
    glow(c, 0, 0, 19, col, 0.66)
    shape(
      c,
      [0, -14, 1.9, -2, 10, 0, 1.9, 2, 0, 14, -1.9, 2, -10, 0, -1.9, -2],
      '#fffce2',
      col,
      0.8
    )
  })
}

export function gem(c: Pen, x: number, y: number, r: number, pal: string[], a = 0, framed = true) {
  group(c, x, y, a, r / 20, () => {
    if (framed) shape(c, [0, -25, 17.5, 0, 0, 25, -17.5, 0], gold(c, -27, 27), '#693814', 1.3)
    shape(c, [0, -20, 14, 0, 0, 20, -14, 0], pal[0], pal[3], 0.8)
    shape(c, [0, -20, -4, -6, -14, 0], pal[2])
    shape(c, [0, -20, 14, 0, 5, -6, -4, -6], pal[1])
    shape(
      c,
      [-4, -6, 5, -6, 7, 1, 0, 11, -7, 0],
      grad(c, -4, -7, 5, 8, pal[3], pal[1], pal[0], pal[1])
    )
    shape(c, [5, -6, 14, 0, 0, 20, 7, 1], pal[2])
    shape(c, [0, 20, 7, 1, 0, 11], pal[1])
    shape(c, [-14, 0, -7, 0, 0, 20], pal[1])
    shape(c, [-4, -12, -3, -7, 3, -6, -3, -5, -5, 0, -5, -5, -9, -5, -5, -7], '#fff')
  })
}

function flightWing(c: Pen, x: number, y: number, s: number, dir: number, ang = 0) {
  group(
    c,
    x,
    y,
    ang,
    s * dir,
    () => {
      const d =
        'M0 2 Q22 -19 90 -40 Q78 -21 54 -14 Q61 -13 74 -17 Q64 -3 37 -1 L55 0 Q45 9 20 10 L30 14 Q14 16 0 9Z'
      svg(
        c,
        d,
        grad(c, 0, -28, 7, 16, '#93eaff', '#ffffeb', '#e9f8ff', '#86aae9', '#fffcbd'),
        '#a46923',
        1.5
      )
      for (let i = 0; i < 4; i++)
        svg(
          c,
          'M3 5 Q19 ' +
            (-9 + 5 * i) +
            ' ' +
            (83 - 19 * i) +
            ' ' +
            (-35 + 17 * i) +
            ' Q25 ' +
            (-6 + 6 * i) +
            ' 3 8',
          '#4684bf80'
        )
      svg(
        c,
        'M0 -2Q17 -15 57 -18 Q35 -10 24 -7 L36 -8 Q19 0 11 3L24 4Q15 11 0 10Z',
        gold(c, -12, 10),
        '#a9642b',
        1
      )
    },
    s
  )
}

function ring(c: Pen, r: number, a: number, alpha = 1) {
  c.save()
  c.globalAlpha *= alpha
  c.rotate(a)
  disc(c, 0, 0, r, null, '#94541b', 3.7)
  disc(c, 0, 0, r, null, gold(c, -r, r), 2.4)
  disc(c, 0, 0, r * 0.88, null, '#ffcf69', 1.1)
  disc(c, 0, 0, r * 1.06, null, '#dab263', 0.7)
  for (let i = 0; i < 64; i++) {
    c.rotate(TAU / 64)
    const big = i % 8 === 0
    shape(
      c,
      [0, -r * 0.98, 0, -r * (big ? 0.72 : i % 2 ? 0.93 : 0.9)],
      null,
      big ? '#fcb23b' : '#ffe294',
      big ? 1.8 : 1
    )
    if (big) shape(c, [-4, -r, 0, -r - 9, 4, -r, 0, -r + 7], '#fffed4', '#dc9528', 1.5)
  }
  c.restore()
}

function dust(c: Pen, t: number, r: number, n = 20, col = '#ffc846', spiral = 0, ys = 0.82) {
  c.save()
  for (let i = 0; i < n; i++) {
    const u = clamp((t - 0.17 * rand(i + 2)) / 0.83),
      a = i * 2.38 + spiral * u + rand(i) * 0.4
    const d = r * (0.27 + 0.73 * rand(i + 324)) * (1 - (1 - u) ** 2.5)
    const x = cos(a) * d,
      y = sin(a) * d * ys + u * u * 12
    const s = (2 + rand(i + 8) * 7) * sin(pow(u, 0.65) * pi)
    if (s < 0.02) continue
    if (i % 3 === 0) spark(c, x, y, s, col, a * 0.08)
    else
      group(c, x, y, a + u * 2, s, () =>
        shape(c, [-0.3, 0, 0, -0.85, 0.36, 0, 0, 0.85], i % 2 ? col : '#fff3ad', '#c88a32', 0.11)
      )
  }
  c.restore()
}

function wave(c: Pen, t: number, r: number, ratio = 0.34, col = '#ffb737', a = -0.14) {
  group(
    c,
    0,
    0,
    a,
    1,
    () => {
      c.globalAlpha *= 1 - t
      const rad = r * out(t)
      disc(c, 0, 0, rad, null, col, 3.5 * (1 - t) + 0.6, rad * ratio)
      disc(c, 0, 0, rad + 1, null, '#fffcd8', 1.2, rad * ratio + 1)
    },
    1
  )
}

export function chain(c: Pen, path: (u: number) => Point, n: number, w = 1) {
  for (let i = 0; i < n; i++) {
    const p = path(i / n),
      q = path((i + 1) / n)
    const d = hypot(p.x - q.x, p.y - q.y)
    if (d < 0.3) continue
    group(c, (p.x + q.x) / 2, (p.y + q.y) / 2, atan2(q.y - p.y, q.x - p.x), 1, () => {
      const l = d / 2 + 2 * w,
        h = (i % 2 ? 1.45 : 4.4) * w
      c.beginPath()
      c.roundRect(-l, -h, l * 2, h * 2, min(w * 3, h))
      finish(c, null, '#1b2848', 5 * w)
      finish(c, null, metal(c), 3.4 * w)
      finish(c, null, '#e4f8ff', 0.76 * w)
    })
  }
}

function handle(c: Pen) {
  const steel = grad(
    c,
    -2,
    -24,
    7,
    22,
    '#fff',
    '#8aa9ca',
    '#eff5ff',
    '#293553',
    '#889fbf',
    '#eefcff'
  )
  svg(c, 'M-7 0L-3 -26H3L7 0L10 29L-10 29Z', steel, '#152953', 1.5)
  svg(c, 'M-25 -13L0 -4L25 -13V13L0 5L-25 13Z', metal(c), '#193358', 1.6)
  disc(c, 0, 0, 8.7, steel, '#152953', 1.15)
  for (const d of [-1, 1]) {
    disc(c, d * 24, 0, 5.5, steel, '#132644', 1, 14)
    disc(c, d * 24, 0, 3.5, '#132545', '#819db6', 1, 11)
  }
  disc(c, 0, 28, 11, steel, '#142745', 1.3, 4)
  disc(c, 0, 27, 8, '#14294d', null, 0, 2)
  gem(c, 0, 0, 5.7, azure)
  spark(c, -5, -5, 4, '#e8ffff')
}

export function slam(c: Pen, t: number) {
  const progress = out(t / 0.28),
    v = clamp((t - 0.14) / 0.86)
  group(c, 0, 0, 0, 0.92, () => {
    chain(
      c,
      (i) => ({
        x: -116 + i * 116 * progress,
        y: -55 + 16 * sin(i * TAU + 5 * t) + 55 * i * progress - 12 * (1 - i)
      }),
      9,
      1.08
    )
    group(c, -120, -61, -0.62 + t * 0.5, 1, () => handle(c))
    glow(c, 0, 0, 46, '#168aff', 0.6)
    if (t < 0.14) return
    wave(c, v, 104, 0.36, '#2985c7')
    group(c, 0, 0, -0.4 + v * 0.4, 1, () => {
      for (let i = 0; i < 15; i++) {
        c.rotate(2.4)
        const h = (20 + rand(i) * 56) * sin(pi * pow(v, 0.55))
        shape(c, [-3, 0, 0, -h, 4, 0], i % 3 === 0 ? '#ff8b12' : '#ffda51', '#99501c', 0.5)
      }
    })
    dust(c, v, 103, 24, '#ffb124')
    spark(c, 0, 0, 34 * (1 - v), '#ffcf42', 0.28)
    glow(c, 0, 0, 21, '#ffffeb', 1)
  })
}

function checker(c: Pen, t: number, big = false) {
  const w = big ? 30 : 19
  const map = (x: number, y: number) => {
    const X = (x - 4) * w
    return [
      X * (0.78 + y * 0.103),
      (y - 2) * w * 0.56 + sin(x * 0.68 + t * 5) * w * 0.54 + X * -0.135
    ]
  }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 8; i++) {
      const p = [...map(i, j), ...map(i + 1, j), ...map(i + 1, j + 1), ...map(i, j + 1)]
      c.save()
      c.globalAlpha *= min(1, 1.25 - abs(i - 3.5) * 0.22)
      shape(c, p, (i + j) % 2 ? '#17264c' : '#fff2c6', '#c68c36', 0.78)
      c.restore()
    }
}

export function knight(c: Pen, t: number) {
  const rise = out(t / 0.23)
  group(c, 0, 44, -0.04, 1, () => checker(c, t))
  group(c, 0, 33 - 110 * (1 - rise) + sin(t * 22) * 5 * (1 - t), 0.14 * (1 - rise), 1.12, () => {
    const d =
      'M-29 0V-7L-24 -10L-22 -15C-15 -38 17 -38 -5 -54L-22 -38L-33 -45L-10 -72L-12 -84L1 -75L7 -83L11 -72C38 -56 27 -37 30 -23L22 -20L24 -10L30 -7V0Z'
    svg(
      c,
      d,
      grad(c, -24, -54, 29, -39, '#050c26', '#5b668a', '#192341', '#0b1129', '#3e5474', '#060822'),
      '#ffd88b',
      1.8
    )
    svg(c, 'M5 -69Q30 -59 23 -31 Q22 -53 5 -69M-12 -25 Q7 -43 5 -51 Q15 -42 -12 -25', '#a6b1cf')
    svg(c, 'M-23 -16L22 -16M-27 -8H29M-28 -2H29', null, gold(c, -17, 0), 3.4)
    spark(c, -8, -62, 5, '#ff244f')
  })
  sweep(c, t, '#cf1c49', 111, -0.19, 11)
  dust(c, t, 138, 18, '#ff3f42', 0.38)
}

function sweep(c: Pen, t: number, col: string, len = 125, angle = -0.25, width = 7) {
  group(c, 0, 0, angle, 1, () => {
    const u = clamp(t / 0.95)
    c.globalAlpha *= sin(pi * pow(u, 0.73))
    const w = width * (1 - u),
      a = len
    start(c, -a, -6)
    c.bezierCurveTo(-a * 1.36, 53, a * 1.2, 12, a, -26)
    c.bezierCurveTo(a * 1.2, 12 + w * 2, -a * 1.36, 53 + w, -a, -6)
    finish(c, col, col, 1.25)
    start(c, -a, 0)
    c.bezierCurveTo(-a * 1.2, 47, a * 1.36, 9, a, -21)
    finish(c, null, '#ffefbd', 1.7)
  })
}

export function charge(c: Pen, t: number) {
  const n = clamp(t)
  glow(c, 0, 0, 95, '#1a7bfc', 0.5 + n * 0.45)
  ring(c, 52 + 12 * n, -n * 2.6)
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4 + n * 2.5,
      d = 53 + 12 * n
    const x = d * cos(a),
      y = d * sin(a)
    if (i < Math.ceil(n * 8)) {
      glow(c, x, y, 20, stones[i][2])
      gem(c, x, y, 10, stones[i], a + pi / 2)
    } else disc(c, x, y, 5, '#0f2246', '#ffc965', 1.3)
  }
  for (let i = 0; i < 20; i++) {
    const u = (rand(i) + t * 1.6) % 1,
      a = i * 2.4 + u * 1.8,
      d = 114 * (1 - u)
    spark(c, d * cos(a), d * sin(a), sin(pi * u) * 6, '#ffda57')
  }
  gem(c, 0, 0, 14 + n * 14, ruby, sin(t * 4) * 0.09)
}

export function flare(c: Pen, t: number, scale = 1) {
  const u = out(t / 0.3),
    d = clamp((t - 0.1) / 0.9)
  glow(c, 0, 0, 85, '#048aff', 1)
  wave(c, t, 145, 0.54, '#f89d17', -0.3)
  group(c, 0, 0, -0.22, scale, () => {
    for (const dir of [-1, 1]) flightWing(c, 0, 0, u, dir)
    shape(
      c,
      [-38, 5, 138 * u, -12, 105 * u, 0, 157 * u, 2, 25, 19],
      grad(c, 0, 0, 145, 0, '#ff7e16', '#ffc836', '#fffed76a')
    )
    shape(c, [0, 5, 123 * u, -6, 83 * u, 2, 156 * u, 2, 0, 11], '#fffee4')
    gem(c, 0, 2, 18, ruby)
    const port = 32 + 54 * d
    group(
      c,
      port,
      3,
      0,
      0.47,
      () => {
        ring(c, 33 + 13 * u, d * 4)
        glow(c, 0, 0, 47, '#86eaff', 0.86)
        spark(c, 0, 0, 13, '#9dfaff')
      },
      0.94
    )
    svg(
      c,
      'M0 5L' + 142 * u + ' -3L' + 125 * u + ' 6L' + 161 * u + ' 5L0 9Z',
      grad(c, 8, 0, 155, 0, '#fff5b2aa', '#fffffe', '#9cffffaa')
    )
    spark(c, 23 + 110 * d, 3, 22 * (1 - d))
  })
  dust(c, d, 152, 32, '#ffaf22')
}

export function bubbles(c: Pen, t: number) {
  const data = [
    [-102, 2, 12],
    [-68, -35, 18],
    [-36, -6, 28],
    [-48, 45, 10],
    [23, -22, 38],
    [81, 15, 22],
    [52, 46, 14],
    [106, -33, 10],
    [73, -56, 8]
  ]
  data.forEach(([x, y, r], i) => {
    const u = clamp((t - 0.016 * i) * 1.35),
      p = out(u / 0.68)
    if (u <= 0 || u >= 1) return
    const xx = x * p,
      yy = y * p + (1 - p) * 27 - u * 22 + 9
    if (u > 0.77) {
      group(c, xx, yy, 0, 1, () => dust(c, (u - 0.77) / 0.23, r * 1.6, 10, '#f970ba'))
      return
    }
    group(c, xx, yy, sin(t * 6 + i) * 0.16, p * (0.98 + 0.07 * sin(t * 10 + i)), () => {
      glow(c, 0, 0, r * 1.4, '#fa60b5', 0.4)
      const grad1 = c.createRadialGradient(-0.14 * r, -0.26 * r, r * 0.1, 0, 0, r)
      grad1.addColorStop(0, '#ffe4fa6b')
      grad1.addColorStop(0.56, '#ff90cf78')
      grad1.addColorStop(0.83, '#f2429ebb')
      grad1.addColorStop(0.95, '#ffc5eb')
      grad1.addColorStop(1, '#85ebff')
      disc(c, 0, 0, r, grad1, '#b92f85', 1)
      arc(c, 0, 0, r * 0.79, -2.95, -1.86, '#fff2ff', max(1.7, r * 0.135))
      arc(c, 0, 0, r * 0.83, 0.36, 1.45, '#a0f6ff', max(1, r * 0.068))
      disc(c, 0.22 * r, -0.68 * r, 0.1 * r, '#fff')
      if (r > 14) spark(c, -r * 0.6, -r * 0.64, 8, '#ffd3f1')
    })
  })
  dust(c, t, 130, 16, '#fc61bc')
}

export function summon(c: Pen, t: number, dir: number) {
  const u = out(t / 0.32),
    a = dir * (1.92 * out(t) + t * 1.3)
  group(c, 0, 0, 0, 0.26 + 0.74 * u, () => {
    glow(c, 0, 0, 112, '#0099f8', 0.95)
    disc(c, 0, 0, 67, '#123870a6')
    ring(c, 63, a)
    group(c, 0, 0, -a * 0.7, 1, () => {
      for (let i = 0; i < 2; i++) {
        c.rotate(pi / 4)
        shape(c, [-38, -38, 38, -38, 38, 38, -38, 38, -38, -38], null, '#ffde85', 1.3)
      }
      disc(c, 0, 0, 36, null, '#8eeaff', 1)
    })
    for (let i = 0; i < 8; i++) {
      const b = (i * pi) / 4 + a,
        x = cos(b) * 65,
        y = sin(b) * 65
      glow(c, x, y, 24, stones[i][2], 0.76)
      gem(c, x, y, 10.8, stones[i], b + pi / 2)
    }
    for (const d of [-1, 1]) flightWing(c, 0, 2, 0.96, d, (1 - u) * d)
    gem(c, 0, 0, 17.5, ruby)
    spark(c, -3, -7, 10 + sin(t * 18) * 4)
  })
  dust(c, t, 139, 30, '#56d4ff', dir * 1.6)
}

export function gate(c: Pen, t: number, leaving: boolean) {
  const k = leaving ? 1 - smooth((t - 0.06) / 0.43) : out((t - 0.11) / 0.49),
    a = 1 - 0.75 * k
  group(c, 0, 1, 0, 0.91, () => {
    glow(c, 0, 0, 110, k > 0.5 ? '#ffcb4f' : '#168aff', 0.82)
    const frame = 'M-52 64V-13A52 52 0 0 1 52 -13V64Z'
    svg(c, frame, grad(c, 0, -65, 0, 65, '#4aa8ff', '#d6faff', '#fffca9', '#fc8826'), '#654421', 11)
    svg(c, frame, null, gold(c, -65, 65), 8)
    svg(
      c,
      'M-49 54L-90 77H90L49 54Z',
      grad(c, 0, 52, 0, 78, '#fbdf89', '#c49046', '#fff3b4'),
      '#9c6428',
      2
    )
    for (let j = 0; j < 3; j++)
      shape(c, [-63 - j * 9, 61 + 7 * j, 63 + j * 9, 61 + 7 * j], null, '#9a6a28', 1.2)
    svg(
      c,
      'M-43 45Q-30 27 -10 27V4L-14 4L-5 -14L4 4H0V12H7V-9L13 -25L19 -8V13L27 15V31L41 45Z',
      '#f8ffff'
    )
    for (const dir of [-1, 1]) {
      group(
        c,
        dir * 49,
        0,
        0,
        -dir * a,
        () => {
          c.transform(1, -0.31 * k, 0, 1, 0, 0)
          svg(
            c,
            'M0 58V-13A49 49 0 0 1 49 -62L49 58Z',
            grad(c, 0, -61, 35, 51, '#0a1d48', '#2657a0', '#081b45'),
            '#d79a33',
            3
          )
          svg(c, 'M6 52V-8Q6 -43 42 -54V52Z', null, '#ffcb60', 1.8)
          svg(c, 'M22 -37L25 -5L37 0L25 4L22 32L19 4L7 0L19 -5Z', gold(c, -36, 32))
          disc(c, 36, 11, 5.4, null, '#ffce78', 2.4)
        },
        1
      )
      shape(c, [dir * 54, 56, dir * 54, -14], null, gold(c, -17, 56), 8)
      disc(c, dir * 54, -14, 6, gold(c, -19, -8))
      svg(
        c,
        'M0 -61L' +
          dir * 18 +
          ' -76L' +
          dir * 19 +
          ' -62L' +
          dir * 38 +
          ' -67L' +
          dir * 28 +
          ' -48Z',
        gold(c, -81, -39),
        '#825114',
        1
      )
    }
    gem(c, 0, -63, 17, ruby)
    if (leaving) {
      const p = out((t - 0.24) / 0.33)
      for (const d of [-1, 1])
        chain(c, (u) => ({ x: d * (u * 142 * p - 71), y: -32 + 73 * u * p }), 13, 1)
      group(c, 0, 5, 0, 0.02 + out((t - 0.39) * 4), () => {
        disc(c, 0, 0, 19, '#102852', gold(c, -22, 26), 4)
        gem(c, 0, 0, 13, amber)
      })
      if (t > 0.41) dust(c, (t - 0.41) / 0.59, 95, 24, '#ffd65a')
    } else {
      c.save()
      c.globalAlpha *= k
      shape(
        c,
        [0, -51, 87, 85, -87, 85],
        grad(c, 0, -54, 0, 83, '#fffbce00', '#ffefad90', '#fffac894')
      )
      glow(c, 0, 8, 59, '#fff9c2', 1)
      spark(c, 0, 5, 19, '#ffdb66')
      c.restore()
      dust(c, t, 143, 30, '#ffd153', -0.46)
    }
  })
}

export function frost(c: Pen, t: number) {
  const u = out(t / 0.41)
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6 + t * 0.65,
      r = 100 * out(t / 0.54)
    group(c, r * cos(a), r * sin(a) * 0.7, t + i, 0.48 + 0.6 * rand(i + 75), () => {
      for (let j = 0; j < 6; j++) {
        c.rotate(pi / 3)
        shape(c, [0, 0, 0, -10], null, '#248bd7', 2.2)
        shape(c, [-3, -9, 0, -6, 3, -9], null, '#49a6f9', 2.2)
        shape(c, [0, 0, 0, -10], null, '#f3ffff', 1.1)
      }
    })
  }
  wave(c, t, 132, 0.29, '#49bde8', 0.05)
  glow(c, 0, 8, 109, '#49cfff', 0.9)
  for (const i of [0, 6, 1, 5, 2, 4, 3]) {
    const a = (i - 3) * 0.34,
      sz = (i === 3 ? 1.12 : 0.53 + rand(i + 93) * 0.43) * u
    group(c, (i - 3) * 11, 44 - 3 * abs(i - 3), a, sz, () => {
      shape(
        c,
        [0, -107, 21, -54, 14, -5, 0, 4, -18, -4, -22, -53],
        grad(c, -20, -53, 21, -53, '#408aec', '#f8ffff', '#82efff', '#1359b0'),
        '#13599f',
        1.5
      )
      shape(c, [0, -107, 3, -45, -22, -53], '#cbfaff')
      shape(c, [0, -107, 21, -54, 6, -39], '#258ee2')
      shape(c, [3, -45, 16, -8, 0, 2, -17, -5], '#378ed2')
      shape(c, [-21, -53, -3, -17, 0, -104, -7, -54], '#faffff')
      shape(c, [3, -46, 20, -54, 0, 2], '#a1fdff')
      shape(c, [-20, -50, -9, -9, -15, -29, 12, -65], '#fff9')
      if (i % 2) spark(c, -8, -53, 12, '#b3eeff')
    })
  }
  group(c, 0, 27, 0, u, () => {
    svg(
      c,
      'M-44 -12Q-35 -5 -30 -7Q-27 5 -15 2L0 -15L15 2Q27 5 30 -7Q35 -5 44 -12L36 13Q0 1 -36 13Z',
      gold(c, -17, 16),
      '#976420',
      1
    )
    for (const i of [-1, 1]) gem(c, i * 34, -4, 5, azure, i * 0.4)
    gem(c, 0, 0, 12, azure)
  })
  sweep(c, t, '#48b4ea', 118, 0.09, 10)
  dust(c, t, 153, 32, '#7ce2ff')
}

export function crown(c: Pen, t: number) {
  const u = out(t / 0.29)
  group(c, 0, 3 - 18 * t, -0.08, u, () => {
    glow(c, 0, 0, 87, '#ffd03f', 0.5)
    for (const i of [-1, 1]) flightWing(c, 28 * i, 6, 0.8, i)
    svg(c, 'M-43 -27L-19 -7L0 -43L19 -7L43 -27L32 22Q0 12 -32 22Z', gold(c, -43, 44), '#8f571a', 2)
    svg(c, 'M-33 10Q0 -2 33 10L33 20Q0 9 -33 20Z', '#173774', '#ffe993', 2.4)
    for (const i of [-1, 1]) gem(c, 23 * i, 10, 6, azure)
    gem(c, 0, 4, 13, ruby)
    for (const x of [-43, 0, 43]) spark(c, x, x ? -26 : -44, 10, '#ffe348')
  })
  dust(c, t, 125, 24)
}

export function band(c: Pen, t: number) {
  const p = out(t / 0.43)
  glow(c, 0, 0, 82, '#56baff', 0.56)
  group(c, 0, 3, -0.44, p, () => {
    disc(c, 0, 7, 40, null, '#9c5418', 13, 48)
    disc(c, 0, 7, 40, null, gold(c, -49, 60), 10, 48)
    disc(c, 0, 7, 40, null, '#ffe48d', 1.4, 45)
    for (const dir of [-1, 1]) flightWing(c, 0, -28, 0.5, dir, dir * 0.2)
    gem(c, 0, -33, 21, azure)
    spark(c, -4, -42, 9, '#62f9ff')
  })
  dust(c, 1 - t, 117, 22, '#71f6ff', 0.91)
}

export function streak(c: Pen, points: Point[], weight = 1) {
  if (points.length < 2) return
  const n = points.length - 1
  for (let i = 1; i <= n; i++) {
    const p = points[i - 1],
      q = points[i],
      u = i / n
    c.save()
    c.globalAlpha *= u * weight
    const path = [p.x, p.y, q.x, q.y]
    shape(c, path, null, '#1672c57a', 6 * u)
    shape(c, path, null, '#35cfff', 3.3 * u)
    shape(c, path, null, '#ffec9c', 1.7 * u)
    if (i % 5 === 0) gem(c, q.x, q.y + sin(i) * 10, 6 * u, i % 2 ? amber : azure, 0.4, false)
    if (i % 3 === 0) spark(c, q.x, q.y + cos(i) * 10, 7 * u, i % 2 ? '#f7ac2b' : '#85dfff')
    c.restore()
  }
  const p = points[n]
  spark(c, p.x, p.y, 8 * weight, '#3faeff')
}

export function blade(c: Pen, t: number) {
  const u = out(t / 0.58)
  group(c, 0, 0, -0.4, 1, () => {
    const x = u * 138 - 92
    shape(
      c,
      [-130, 2, x - 16, -13, x, 3, x - 22, 11],
      grad(c, -129, 0, x, 0, '#4190f400', '#1ab3eb', '#eefeff')
    )
    group(c, x, 0, 0, 0.93, () => {
      shape(c, [-29, -8, 14, -11, 70, 0, 14, 11, -29, 8], metal(c), '#102750', 1.8)
      shape(c, [-29, 0, 67, 0, 13, -7], '#f5ffff')
      shape(c, [-75, 6, -75, -6, -31, -6, -31, 6], metal(c), '#102750', 2)
      shape(c, [-33, -19, -25, -26, -25, 26, -33, 19], gold(c, -22, 22), '#7c4112', 1.4)
      gem(c, -30, 0, 7, ruby)
      spark(c, 51, -2, 11, '#a5ffff')
    })
  })
  dust(c, t, 122, 21, '#50dfff')
}

export function chessWind(c: Pen, t: number) {
  for (const d of [-1, 1])
    arc(c, 0, 0, 63, pi * (0.44 + d * 0.5) + t * 2, pi * (1.28 + d * 0.5) + t * 2, '#fbb339', 2.7)
  checker(c, t, true)
  sweep(c, t, '#edb143', 137, -0.18, 13)
  dust(c, t, 132, 22)
}

export function clash(c: Pen, t: number, full: boolean) {
  group(c, 0, 12, 0, 1, () => checker(c, t))
  for (let i = 0; i < (full ? 5 : 3); i++) {
    const p = clamp((t - i * 0.067) * 1.42)
    if (p > 0 && p < 1)
      group(c, 0, 0, i * 2.36 - 0.48, 1, () => {
        const h = 107 * sin(pi * sqrt(p))
        shape(c, [-h, 0, 2, -7, h, 0, -7, 7], i % 2 ? '#ef493f' : '#ffd243', '#b04a29', 0.8)
        shape(c, [-h + 5, 0, 0, -3, h - 5, 0, 0, 3], '#fffbd2')
      })
  }
  if (full)
    for (let i = 0; i < 18; i++) {
      const d = 125 * rand(i + 56) * out(t)
      group(c, d * cos(i * 2.4), 0.8 * d * sin(i * 2.4), i + t * 4, 1, () =>
        shape(c, [-6, -6, 8, -9, 6, 4, -7, 8], i % 2 ? '#142d55' : '#ffefbd', '#b99040', 1)
      )
    }
  dust(c, t, 139, 27)
  spark(c, 0, 0, 21, '#ffda6c')
}

export function storeGems(c: Pen, t: number) {
  const u = smooth(t / 0.69)
  group(c, 0, 0, 0, 0.55, () => ring(c, 73, t * 2))
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 + t * 3
    gem(
      c,
      (i - 1) * 22 * u + 96 * cos(a) * (1 - u),
      68 * sin(a) * (1 - u),
      13,
      stones[[3, 0, 1][i]],
      a * (1 - u)
    )
  }
  if (t > 0.44) dust(c, (t - 0.44) / 0.56, 111, 19)
}

export function crystals(c: Pen, t: number) {
  for (let i = 0; i < 14; i++) {
    const u = clamp((t - i * 0.018) * 1.46),
      a = 2.4 * i + u * 1.1
    if (u > 0 && u < 1)
      gem(
        c,
        132 * cos(a) * out(u),
        77 * sin(a) * out(u),
        sin(u * pi) * (6 + 8 * rand(i)),
        i % 3 ? azure : amber,
        a + 0.76,
        false
      )
  }
  sweep(c, t, '#ffbd22', 135, -0.3, 12)
  dust(c, t, 135, 35, '#ffd762', 0.5)
}

export function chapter(c: Pen, t: number, w: number) {
  shape(c, [-w * 0.5, 0, w * 0.5, 0], null, '#e7b03e', 1.5)
  const p = (smooth(t * 1.3) - 0.5) * w
  for (let i = 0; i < 7; i++) spark(c, p - i * 8, sin(i * 2 + t * 10) * 5, 11 - i * 1.5, '#ffc43e')
  gem(c, p, 0, 8, ruby, pi * 0.5)
}
