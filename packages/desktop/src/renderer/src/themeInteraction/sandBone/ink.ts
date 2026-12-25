import { ease as out, unit, turn as TAU, type Pen } from '../arcs/ink'
const { PI, sin, cos, min, abs } = Math
const rise = (x: number, a: number, b: number) => unit((x - a) / (b - a))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const rnd = (i: number) => {
  const v = sin(i * 37.19 + 0.412) * 35741.135
  return v - Math.floor(v)
}
export const ink = '#1b2426',
  umber = '#572e20',
  orange = '#b55925',
  gold = '#efa942',
  light = '#ffdb8c',
  bone = '#fff3d8',
  mint = '#a5c7bd',
  pine = '#42716e'

export function place(ctx: Pen, x: number, y: number, a = 0, s = 1, r = s) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(a)
  ctx.scale(s, r)
}

function alpha(ctx: Pen, x: number) {
  ctx.globalAlpha *= unit(x)
}

export function shape(ctx: Pen, d: string | Path2D, c: string | null, edge?: string, w = 1) {
  const obj = typeof d === 'string' ? new Path2D(d) : d
  if (c) {
    ctx.fillStyle = c
    ctx.fill(obj)
  }
  if (edge) {
    ctx.lineWidth = w
    ctx.strokeStyle = edge
    ctx.stroke(obj)
  }
}

export function dot(ctx: Pen, x: number, y: number, r: number, c: string | CanvasGradient, ry = r) {
  if (r <= 0 || ry <= 0) return
  ctx.beginPath()
  ctx.ellipse(x, y, r, ry, 0, 0, TAU)
  ctx.fillStyle = c
  ctx.fill()
}

export function poly(ctx: Pen, arr: number[], c: string, edge?: string, w = 1) {
  const d = new Path2D()
  d.moveTo(arr[0], arr[1])
  for (let i = 2; i < arr.length; i += 2) d.lineTo(arr[i], arr[i + 1])
  d.closePath()
  shape(ctx, d, c, edge, w)
}

export function glow(ctx: Pen, x: number, y: number, r: number, color = '#f9a73b', strength = 0.6) {
  if (r <= 0) return
  ctx.save()
  alpha(ctx, strength)
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.34, color + '67')
  g.addColorStop(1, color + '00')
  dot(ctx, x, y, r, g)
  ctx.restore()
}

export function spine(
  ctx: Pen,
  x: number,
  y: number,
  angle: number,
  len: number,
  w: number,
  shade = false
) {
  if (len < 2 || w <= 0) return
  place(ctx, x, y, angle, w / 28, len / 154)
  const contour = 'M-14 0Q-9 -88 15 -154Q7 -81 14 0Q-3 6 -14 0Z'
  shape(ctx, contour, shade ? mint : bone, ink, 1.35)
  shape(
    ctx,
    'M-14 0Q-9 -90 15 -154Q3 -75 1 -41L4 -46L1 -18L9 -26L6 -7L14 -10L14 0Z',
    shade ? pine : '#88a8a2'
  )
  shape(ctx, 'M-13 -3L-6 -54L-9 -26L-3 -32L-7 -14L0 -20L-4 -3Z', shade ? '#294c4b' : '#477673')
  shape(ctx, 'M12 -8Q7 -83 14 -137L7 -78L10 -24L7 -31Z', '#f8cd85')
  for (let j = 0; j < 5; j++) shape(ctx, 'M-9 ' + (-9 - j * 4) + 'l8 -8l-6 8', ink)
  shape(ctx, 'M-5 -65L-1 -71L-3 -80L4 -89L-1 -79L0 -70Z', pine)
  ctx.restore()
}

function chips(
  ctx: Pen,
  t: number,
  r = 200,
  count = 110,
  seed = 0,
  boneFragments = false,
  gravity = 110
) {
  if (t < 0 || t >= 1) return
  ctx.save()
  alpha(ctx, 1 - rise(t, 0.58, 1))
  const f = 1 - (1 - t) ** 2
  for (let i = 0; i < count; i++) {
    const n = i + seed,
      a = rnd(n) * TAU,
      v = (0.15 + rnd(n + 210) * 0.97) * r
    const x = cos(a) * v * f,
      y = sin(a) * v * f * 0.82 + gravity * t * t
    const b = rnd(n + 431),
      sz = (0.75 + b ** 4 * 4.3) * (1 - t * 0.45)
    if (i % 7 === 0 || (boneFragments && i % 3 === 0)) {
      place(ctx, x, y, a + t * (rnd(n + 121) - 0.5) * 10, sz * (boneFragments ? 1.5 : 1))
      poly(ctx, [-1, -0.8, 2, -0.45, 0.85, 0.8, -0.5, 1.25], boneFragments ? bone : gold, ink, 0.34)
      poly(ctx, [-1, -0.8, 0.4, 0.5, 2, -0.45, 0.85, 0.8, -0.5, 1.25], boneFragments ? pine : orange)
      ctx.restore()
    } else {
      ctx.fillStyle = [light, gold, '#fff2c3', orange, light][i % 5]
      ctx.fillRect(x, y, sz * 1.2, sz)
    }
  }
  ctx.restore()
}

function impact(ctx: Pen, t: number, scale = 1) {
  if (t < 0 || t >= 1) return
  place(ctx, 0, 0, 0, scale * (0.65 + 0.6 * out(t)))
  alpha(ctx, 1 - t)
  glow(ctx, 0, 0, 147, '#ffa532', 0.76)
  for (let j = 0; j < 34; j++) {
    const a = rnd(j) * TAU,
      length = 18 + rnd(j + 600) ** 3 * 183
    place(ctx, 0, 0, a)
    const x = t * t * length
    poly(ctx, [x, -3, length, 0, x, 2], j % 2 ? light : '#fff9db')
    ctx.restore()
  }
  glow(ctx, 0, 0, 54, '#fffbea', 1)
  dot(ctx, 0, 0, 10, '#fffcea')
  ctx.restore()
}

function sandArc(
  ctx: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  a: number,
  b: number,
  w: number,
  seed = 0
) {
  if (w < 0.1 || rx < 1 || ry < 1) return
  const p = (t: number, m: number) => {
    const angle = mix(a, b, t),
      h = Math.pow(Math.max(0, sin(t * PI)), 0.77)
    const n = h * w * m * (1 + 0.12 * sin(t * 11 + seed) + 0.12 * cos(t * 27 + seed))
    return [x + cos(angle) * (rx + n), y + sin(angle) * (ry + n)]
  }
  const band = (lo: number, hi: number, c: string) => {
    const arr: number[] = []
    for (let i = 0; i <= 48; i++) arr.push(...p(i / 48, lo))
    for (let i = 48; i >= 0; i--) arr.push(...p(i / 48, hi))
    poly(ctx, arr, c)
  }
  band(-1, 1, umber)
  band(-0.87, 1.04, orange)
  band(-0.38, 0.89, gold)
  band(0.49, 0.89, light)
  for (let j = 0; j < 170; j++) {
    const t = rnd(j + seed),
      m = rnd(j + 416) * 3.4 - 1.51
    const [u, v] = p(t, m)
    const r = 0.65 + 1.65 * rnd(j + 265)
    ctx.fillStyle = [light, gold, '#ffe09b', '#7d361c', gold][j % 5]
    ctx.fillRect(u, v, r, r)
  }
}

function lance(ctx: Pen, length: number, width: number, t: number) {
  if (length <= 0) return
  place(ctx, 0, 0, 0, length / 265, width / 102)
  shape(ctx, 'M0 0Q128 -39 265 -52L265 51Q140 43 0 0Z', mint, ink, 2)
  ctx.save()
  ctx.clip(new Path2D('M0 0Q128 -41 265 -54L265 55Q140 43 0 0Z'))
  for (let i = 11; i >= 0; i--) {
    const offset = 4 + (i + ((t * 9) % 1)) ** 1.65 * 6.3
    const ridge = 4 + 0.32 * offset - 0.00046 * offset * offset
    place(ctx, offset, 0, 0, ridge / 50)
    shape(ctx, 'M27 -53Q-21 -12 -11 50L48 60L73 -62Z', bone, ink, 1.5)
    shape(ctx, 'M-12 49Q-14 -5 26 -51Q-1 -17 -2 16L15 5L11 20L45 18L53 52Z', mint)
    shape(ctx, 'M-12 50Q-16 4 6 -22Q-6 3 -5 31L7 24L2 33L52 29L55 58Z', pine)
    shape(ctx, 'M10 -27L19 -42L60 -51L28 -40Z', '#fffdf3')
    for (let j = 0; j < 5; j++) shape(ctx, 'M' + (7 + j * 3) + ' 29l7 -13l-5 12', pine)
    ctx.restore()
  }
  ctx.restore()
  shape(ctx, 'M0 0Q128 -39 265 -52M0 0Q140 43 265 51', null, ink, 1.65)
  ctx.restore()
}

function wall(ctx: Pen, t: number, hit: number) {
  place(ctx, 0, 0, 0, t, 1)
  const arc =
    'M-210 -162Q-97 -178 -45 -109Q-14 -86 0 0Q-17 158 -206 177C-285 166 -352 102 -351 30Q-355 -80 -264 -126L-260 -134L-224 -150Z'
  shape(ctx, arc, '#d6923b', umber, 2.8)
  ctx.save()
  ctx.clip(new Path2D(arc))
  shape(ctx, 'M-345 -128Q-5 -185 0 0Q-13 -53 -54 -76L-45 -59Q-100 -115 -234 -88Z', light)
  shape(ctx, 'M-358 -34Q-231 217 -7 27Q-130 269 -366 151Z', orange)
  shape(
    ctx,
    'M-355 -18Q-139 92 -108 29C-85 -29 -151 -57 -167 -21C-178 4 -142 23 -139 1C-130 13 -158 23 -173 5C-209 -43 -133 -83 -93 -36C-57 7 -99 112 -200 101Z',
    '#873523'
  )
  shape(ctx, 'M-285 -36Q-121 -132 -35 -42Q-139 -95 -221 -29Z', '#943423')
  for (let j = 0; j < 2460; j++) {
    ctx.fillStyle = ['#7b391b88', '#ffda7799', '#faba54aa', '#ffeab388'][j % 4]
    ctx.fillRect(
      rnd(j) * 350 - 350,
      rnd(j + 500) * 353 - 176,
      rnd(j + 323) * 3.4 + 1,
      rnd(j + 872) * 2 + 1
    )
  }
  ctx.restore()
  for (let j = 0; j < 8; j++) {
    place(ctx, 0, 0, 1.9 + j * 0.37, out(hit * 9))
    const l = 76 + 92 * rnd(j)
    poly(
      ctx,
      [0, 0, 29, -6, 38, -2, 65, -21, 82, -9, l, -24, 81, -6, 64, -18, 42, 3, 30, -2, 12, 4],
      umber
    )
    poly(ctx, [62, -19, 83, -29, 130, -41, 87, -28, 59, -15], umber)
    ctx.restore()
  }
  ctx.restore()
}

export function grove(ctx: Pen, t: number) {
  const depth = rise(t, 0.02, 0.53)
  glow(ctx, 0, 7, 340, '#e7ac5b', 0.22)
  for (let i = 0; i < 3; i++) {
    const width = 226 + i * 59
    const total = 26 - i * 7
    for (let j = 0; j < total; j++) {
      const x = (j / (total - 1) - 0.5) * width * 2 + 22 * (rnd(45 + j) - 0.5)
      const d = abs(x) / width
      const f = out((t - 0.055 * i - 0.095 * rnd(j + i) - d * 0.16) / 0.24)
      const l = (i * 64 + 100 + 145 * rnd(j + 74 + i * 6)) * (1 - d * 0.49) * f
      const y = 40 + i * 46 + rnd(j) * 25
      spine(ctx, x, y, x / 810 + (rnd(j + 256) - 0.5) * 0.43, l, (13 + i * 14) * f, i === 0)
      if (i > 0 && j % 2 === 0) {
        place(ctx, x, y)
        chips(ctx, (t - 0.05 * i - d * 0.14) / 0.56, 73, 21, j * 6, false, 34)
        ctx.restore()
      }
    }
    sandArc(ctx, -22, 55 + 46 * i, width * 1.14, 16 + i * 6, PI + 1, 0, (11 + i * 3) * depth, i)
  }
  sandArc(ctx, 24, 122, 325, 69, 3.91, 0.39, 19 * depth, 6)
  place(ctx, 0, 0)
  chips(ctx, t, 483, 168, 1, true, 142)
  ctx.restore()
}

function breakingWave(ctx: Pen, t: number) {
  const h = out(t / 0.31),
    b = rise(t, 0.45, 1)
  place(ctx, 0, 0, -0.12, 0.82 * (1 + b * 0.37) * h, h * (1 - 0.78 * b))
  for (let j = 0; j < 3; j++) {
    place(ctx, -29 * j, 20 * j, -0.07 * j)
    shape(
      ctx,
      'M-409 123Q-299 110 -226 -56Q-126 -281 98 -109Q-70 -171 8 5Q59 59 214 81L274 129Q-11 78 -195 141Z',
      j === 0 ? '#ffd176' : j === 1 ? gold : '#97451e',
      umber,
      1
    )
    sandArc(ctx, -39, -53, 141 + j * 17, 92 + j * 14, PI * 0.72, 5.95 + t * 0.8, 31, 60 + j)
    sandArc(ctx, -320, -66, 216, 178, 1.99, 0.02, 23, j)
    ctx.restore()
  }
  sandArc(ctx, 34, 46, 310, 56, 3.13, 0.09, 34, 51)
  for (let i = 0; i < 320; i++) {
    const x = rnd(i) * 492 - 334,
      y = rnd(i + 26) * 118 - 5 - 154 * Math.exp(-((x + 137) ** 2) / 8902)
    dot(ctx, x + 28 * t, y - 36 * t, rnd(i + 411) * 2.5, [gold, light, umber, orange][i % 4])
  }
  ctx.restore()
}

export function charge(ctx: Pen, u: number, phase: number) {
  const r = 135 - 95 * u
  glow(ctx, 0, 0, 40 + 85 * u, '#ed862d', u)
  sandArc(ctx, 0, 0, 111, 111, -PI / 2, TAU * u - PI / 2, 6 + u * 3)
  for (let j = 0; j < 4; j++)
    sandArc(
      ctx,
      0,
      0,
      r + j * 6,
      r + j * 6,
      phase + j * 1.57,
      phase + 2.3 + j * 1.57,
      6 + 9 * u,
      j + 6
    )
  for (let j = 0; j < 200; j++) {
    const a = rnd(j) * TAU + phase,
      radius = ((((rnd(j + 600) + 1 - u * 1.8) % 1) + 1) % 1) * 219
    dot(ctx, cos(a) * radius, sin(a) * radius, rnd(55 + j) * 2.7, gold)
  }
}

export function burial(ctx: Pen, t: number) {
  for (let j = 0; j < 35; j++) {
    const x = j * 20 - 340
    spine(
      ctx,
      x,
      88 + 40 * rnd(j),
      x / 850,
      (62 + 215 * rnd(j + 811)) * out(t * 5) * (1 - t * 0.66),
      13 + 26 * rnd(911 + j)
    )
  }
  breakingWave(ctx, t)
  for (let j = 0; j < 3; j++)
    sandArc(
      ctx,
      0,
      69,
      485 * out(t * 1.6 - j * 0.075),
      134 * out(t * 2 - j * 0.12),
      0.16,
      6.33,
      12 - j * 2,
      j
    )
  chips(ctx, t, 508, 325, 23, false, 112)
  chips(ctx, t, 379, 86, 66, true, 105)
  impact(ctx, t * 1.75, 1.25)
}

export function coffin(ctx: Pen, t: number) {
  const z = out(t * 2.51)
  for (let j = 0; j < 4; j++) {
    place(ctx, 0, 0, (j * PI) / 2 + t * 1.61)
    sandArc(ctx, 34, 34, 159 - 104 * z, 121 - 80 * z, -0.6, 4.24, 9 + 10 * z, j)
    ctx.restore()
  }
  chips(ctx, t, 217, 176, 122)
  impact(ctx, (t - 0.25) * 1.61, 0.68)
}

export function strike(ctx: Pen, t: number, shield: boolean) {
  place(ctx, 0, 0, !shield ? -0.36 : 0.095, 1, 1)
  const a = rise(t, 0.04, 0.29),
    b = rise(t, 0.29, 0.82)
  if (shield) {
    place(ctx, -32 * (1 - out(a)) - 17 * b, 0, 0.03, 0.9, 0.97)
    wall(ctx, out(a) * (1 - 0.15 * b), b)
    sandArc(ctx, -186, 14, 181, 200, -2.42, 1.85, 13 * a, 47)
    sandArc(ctx, -158, 32, 171, 166, -1.98, 1.32, 9 * a, 11)
    ctx.restore()
  } else {
    place(ctx, -60, 86, 0, 0.74)
    breakingWave(ctx, t)
    ctx.restore()
  }
  const x = 330 * (1 - a * a) + (!shield ? -165 : 53) * b
  place(ctx, x, 0, 0, 1.14)
  for (let j = 0; j < 13; j++) {
    const y = (rnd(j) - 0.5) * 224
    poly(ctx, [86, y, 417 + rnd(j) * 132, y + 1.3, 202, y + 2], j % 2 ? mint : bone)
  }
  for (let j = 0; j < 7; j++)
    spine(ctx, 304, 49 - j * 17, -PI / 2 + (j - 3) * 0.16, 128 + 48 * rnd(j), 24)
  lance(ctx, 294, 128, t)
  for (let j = 0; j < 7; j++) {
    place(ctx, 308 - j * 3, 57 - 19 * j, 0, 0.82, 0.49)
    shape(
      ctx,
      'M-37 27Q-5 -64 88 -59Q30 -38 4 22L-17 1L-26 21L-29 10Z',
      j < 3 ? mint : bone,
      ink,
      1.55
    )
    ctx.restore()
  }
  ctx.restore()
  if (shield) sandArc(ctx, -161, 135, 222, 32, 3.44, 0.12, 15 * a, 9)
  const z = (t - 0.286) / 0.69
  chips(ctx, z, 420, 185, 5, false, 190)
  chips(ctx, z * 1.14, 321, 75, 43, true, 170)
  impact(ctx, (t - 0.281) * 1.99, 1.38)
  ctx.restore()
}

export function ring(ctx: Pen, t: number, sign: number) {
  const r = 164 * (0.65 + out(t * 4) * 0.35) * (1 - rise(t, 0.57, 0.97) * 0.85)
  place(ctx, 0, 0, t * sign)
  for (let j = 0; j < 17; j++) {
    const a = (j * TAU) / 17
    spine(
      ctx,
      cos(a) * r,
      sin(a) * r,
      a - PI / 2 + sign * 0.36,
      r * (0.19 + rnd(j) * 0.45) * out((t - 0.13) * 4),
      r * 0.13
    )
  }
  for (let j = 0; j < 3; j++) {
    const a = (j * TAU) / 3 + t * sign * 2.9
    sandArc(ctx, 0, 0, r + j * 6, r + j * 6, a, a + 4.75, 15, j * 10)
  }
  chips(ctx, t, 307, 164, 9, false, 45)
  ctx.restore()
}

export function margin(ctx: Pen, t: number, arriving: boolean) {
  const z = arriving ? out(t * 1.1) : 1 - rise(t, 0.06, 0.82) ** 1.3
  place(ctx, -400, 0)
  for (let j = 0; j < 28; j++) {
    const x = (j + 0.6) * 28
    const k = 1 - min(1, abs(x - 400) / 450)
    const l = (81 + (0.5 + rnd(j + 225) * 0.87) * (arriving ? 179 * (1 - k) : 164)) * z
    spine(ctx, x, 17, (x - 400) * 0.00028, l, 15 + 20 * rnd(j + 31))
  }
  if (arriving) {
    place(ctx, 86, 0, 0, 0.77 * z, 0.92 * z)
    breakingWave(ctx, 0.38)
    ctx.restore()
    place(ctx, 730, 0, 0, -0.71 * z, 0.66 * z)
    breakingWave(ctx, 0.43)
    ctx.restore()
    for (let j = 0; j < 3; j++) sandArc(ctx, 400, 0, 510, 34 + j * 26, 3.05, 6.41, 17 * z, j)
  } else {
    for (let j = 0; j < 110; j++) {
      const a = rnd(j * 19),
        u = rise(t, 0.02 + 0.4 * a, 1)
      const scale = 0.6 + rnd(j + 121) * 2.8
      place(ctx, rnd(8 + j) * 840 + u * 295, -u * 287 - 235 * rnd(j + 77) * z, u * 7 + j, scale)
      poly(ctx, [0, -4, 1, 0, 6, 2, 0, 3, -3, 0], j % 5 ? bone : gold, ink, 0.42)
      poly(ctx, [0, -4, 0, 2, -3, 0], pine)
      ctx.restore()
    }
    sandArc(ctx, 245, 12, 386, 43, 3.14, 6.28, 8 * z)
  }
  for (let j = 0; j < 320; j++) {
    const x = rnd(j) * 810,
      y = rnd(j + 33) * 125
    dot(
      ctx,
      x + t * 90,
      -(!arriving ? t * t * 308 : z * 33) - y,
      1 + 2 * rnd(48 + j),
      [light, gold, orange][j % 3]
    )
  }
  ctx.restore()
}

export function sandEye(ctx: Pen, t: number, phase: number) {
  place(ctx, 0, 0, -0.07, 1, out(4 * t))
  for (let i = 0; i < 4; i++)
    sandArc(ctx, 0, 0, 107 + i * 11, 74 + i * 4, phase + i * 1.57, phase + 3 + i * 1.57, 11, i)
  shape(ctx, 'M-97 0Q0 -93 97 0Q0 93 -97 0Z', bone, ink, 9)
  dot(ctx, 4, 0, 38, pine)
  dot(ctx, 4, 0, 30, mint)
  dot(ctx, 4, 0, 14, ink)
  dot(ctx, -4, -12, 6, bone)
  ctx.restore()
}

export function seal(ctx: Pen, t: number) {
  const z = out(t * 4)
  for (let i = 0; i < 3; i++) spine(ctx, 0, 6, (i - 1) * 0.56, (i === 1 ? 48 : 35) * z, 8)
  chips(ctx, t, 82, 47, 20, false, 29)
  sandArc(ctx, 0, 3, 46 * z, 9, 2.58, 7.31, 5)
}
