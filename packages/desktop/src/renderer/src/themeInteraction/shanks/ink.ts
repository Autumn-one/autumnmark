import type { Pen } from '../arcs/ink'
import { art } from './art'

export const W = 1200,
  H = 675,
  T = 2 * Math.PI
const { PI, cos, sin, hypot, max, min } = Math
export const wine = '#a20c0a',
  red = '#ff2418',
  gold = '#ffba52',
  white = '#fff5cd',
  coal = '#0b0407'
export const clamp = (a: number, l = 0, h = 1) => max(l, min(h, a)),
  ease = (a: number) => 1 - (1 - clamp(a)) ** 3,
  smooth = (a: number) => clamp(a) ** 2 * (3 - 2 * clamp(a))
export const fade = (a: number, start = 0.58) => 1 - smooth((a - start) / (1 - start))
export const between = (a: number, b: number, m: number) => a + (b - a) * m
// A fixed seed keeps branches and spray stable between animation frames.
export function rng(seed: number) {
  let h = Math.trunc(seed * 8191 + 33417)
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) | 0
    return (h >>> 0) / 4294967296
  }
}

export function transform(ctx: Pen, x: number, y: number, a = 0, s = 1, sy = s) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(a)
  ctx.scale(s, sy)
}

export function alpha(ctx: Pen, n: number) {
  ctx.globalAlpha *= clamp(n)
}

export function fill(ctx: Pen, c: Pen['fillStyle']) {
  ctx.fillStyle = c
  ctx.fill()
}

export function path(ctx: Pen, d: string, color: Pen['fillStyle']) {
  ctx.fillStyle = color
  ctx.fill(new Path2D(d))
}

export function dot(ctx: Pen, x: number, y: number, r: number, color: Pen['fillStyle']) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, T)
  fill(ctx, color)
}

export function veil(ctx: Pen, amount: number, color = coal) {
  transform(ctx, W / 2, H / 2, 0, W, H)
  alpha(ctx, amount)
  const shadow = ctx.createRadialGradient(0, 0, 0.21, 0, 0, 0.74)
  shadow.addColorStop(0, color)
  shadow.addColorStop(1, color + '00')
  ctx.fillStyle = shadow
  ctx.fillRect(-0.75, -0.75, 1.5, 1.5)
  ctx.restore()
}

export function burst(
  ctx: Pen,
  x: number,
  y: number,
  r: number,
  c: string,
  strength = 1,
  sy = 1,
  a = 0
) {
  if (r <= 0 || strength <= 0) return
  transform(ctx, x, y, a, 1, sy)
  ctx.globalCompositeOperation = 'lighter'
  alpha(ctx, strength)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, c)
  g.addColorStop(0.22, c + '8a')
  g.addColorStop(0.65, c + '1a')
  g.addColorStop(1, c + '00')
  ctx.fillStyle = g
  ctx.fillRect(-r, -r, r * 2, r * 2)
  ctx.restore()
}

export function star(ctx: Pen, x: number, y: number, r: number, angle = 0, color = white) {
  if (r < 0.5) return
  burst(ctx, x, y, r * 1.3, red, 0.7, 0.39, angle)
  transform(ctx, x, y, angle, r / 100)
  path(ctx, 'M-137 0Q-10 -3 -6 -6L0 -64L5 -6Q14 -3 137 0Q12 2 5 5L0 63L-6 5Q-9 3 -137 0', color)
  dot(ctx, 0, 0, 8, white)
  ctx.restore()
}
// Optional third coordinates multiply the local stroke width. Unweighted ends taper to a point.
export function strip(ctx: Pen, pts: number[][], w: number, color: string, offset = 0) {
  if (pts.length < 2 || w <= 0) return
  ctx.beginPath()
  for (let s = 1; s >= -1; s -= 2) {
    for (let j = 0; j < pts.length; j++) {
      const i = s === 1 ? j : pts.length - 1 - j,
        k = pts[i],
        p = pts[max(0, i - 1)],
        q = pts[min(pts.length - 1, i + 1)]
      const dx = q[0] - p[0],
        dy = q[1] - p[1],
        len = hypot(dx, dy) || 1
      const v = ((k[2] ?? sin((i * PI) / (pts.length - 1))) * (s * w * 0.5 + offset)) / len
      ctx.lineTo(k[0] - dy * v, k[1] + dx * v)
    }
  }
  ctx.closePath()
  fill(ctx, color)
}

export function bolt(
  ctx: Pen,
  x: number,
  y: number,
  x1: number,
  y1: number,
  w: number,
  seed: number,
  rough = 0.13,
  kind = 0,
  forks = 0
): void {
  const dx = x1 - x,
    dy = y1 - y,
    len = hypot(dx, dy),
    rand = rng(seed)
  if (len < 5 || w < 0.08) return
  const pts = [[x, y, 0.08]],
    steps = Math.max(4, Math.round(len / 46))
  let last = 0
  for (let i = 1; i < steps; i++) {
    const f = (i - 0.5 + rand() * 0.68) / steps,
      k = sin(PI * f) ** 0.55
    const shift = last * 0.34 + (rand() - 0.5) * rough * k
    const p = x + dx * f - dy * shift,
      q = y + dy * f + dx * shift
    const d = (0.45 + rand() * 0.92) * k
    pts.push([p, q, d])
    if (i % 3 !== 0)
      pts.push([
        p - dx * 0.016 + dy * (shift - last) * 0.42,
        q - dy * 0.016 - dx * (shift - last) * 0.42,
        d * 0.33
      ])
    last = shift
  }
  pts.push([x1, y1, 0])
  if (kind === 0) {
    strip(ctx, pts, w * 2.7, '#ff1a0a25')
    strip(ctx, pts, w * 1.58, red)
    strip(ctx, pts, w * 1.23, '#ffb259')
    strip(ctx, pts, w, coal)
    strip(ctx, pts, w * 0.08, white, -w * 0.57)
  } else if (kind === 1) {
    strip(ctx, pts, w * 4, '#ff1a122a')
    strip(ctx, pts, w * 2.65, red)
    strip(ctx, pts, w * 1.45, '#ff843e')
    strip(ctx, pts, w, white)
  } else {
    strip(ctx, pts, w * 1.2, coal)
    strip(ctx, pts, w * 0.62, '#ff3a18')
    strip(ctx, pts, w * 0.2, white)
  }
  for (let j = 0; j < forks; j++) {
    const i = 1 + Math.floor(rand() * (pts.length - 2)),
      p = pts[i],
      a = Math.atan2(dy, dx) + (rand() > 0.5 ? 1 : -1) * (0.22 + rand() * 0.73)
    const l = len * (0.09 + rand() * 0.29)
    bolt(ctx, p[0], p[1], p[0] + l * cos(a), p[1] + l * sin(a), w * 0.22, seed * 39 + j, 0.22, 1)
  }
}

export function arc(
  ctx: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  w: number,
  c: string,
  rot = 0,
  ragged = 0,
  seed = 3
) {
  const pts: number[][] = [],
    rand = rng(seed)
  for (let i = 0; i <= 66; i++) {
    const t = i / 66,
      a = between(a0, a1, t),
      f = 1 + ragged * (rand() - 0.5)
    pts.push([
      rx * cos(a) * f,
      ry * sin(a) * f,
      (1 + ragged * 8 * (rand() - 0.5)) * sin(t * PI) ** 0.74
    ])
  }
  transform(ctx, x, y, rot)
  strip(ctx, pts, w, c)
  ctx.restore()
}

export function halo(
  ctx: Pen,
  x: number,
  y: number,
  r: number,
  p: number,
  wide = 1,
  seed = 3,
  tilt = 0
) {
  if (r < 1) return
  transform(ctx, x, y, tilt)
  const rand = rng(seed)
  for (let i = 0; i < 19; i++) {
    const a = i * 0.93 + p * (i % 3 === 1 ? -2 : 2.3),
      ri = r * (0.86 + rand() * 0.21)
    arc(
      ctx,
      0,
      0,
      ri,
      ri * wide,
      a,
      a + 0.4 + rand() * 2,
      (i < 5 ? 11 : i < 10 ? 4 : 1.7) * fade(p, 0.32),
      [red, coal, white, '#ec350d', gold][i % 5],
      0,
      i % 3 === 0 ? 0.035 : 0.005,
      i
    )
  }
  ctx.restore()
}

export function sparks(
  ctx: Pen,
  x: number,
  y: number,
  p: number,
  r: number,
  n: number,
  seed: number,
  angle = 0,
  spread = T,
  fall = 0,
  inks = false
) {
  const rand = rng(seed)
  for (let i = 0; i < n; i++) {
    const a = angle + (rand() - 0.5) * spread,
      t = clamp((p - rand() * 0.135) * (0.94 + rand() * 0.42))
    const z = rand(),
      d = r * ease(t) * (0.16 + 0.84 * rand()),
      l = (1.5 + z ** 4 * 32) * (1 - t * 0.86)
    const X = x + cos(a) * d,
      Y = y + sin(a) * d + fall * t * t
    if (t === 0 || t >= 1 || X < -60 || X > 1260 || Y < -60 || Y > 740) continue
    transform(ctx, X, Y, a + t * (inks ? 2 : 0.05))
    alpha(ctx, fade(t, 0.55))
    ctx.beginPath()
    ctx.moveTo(-l, 0)
    ctx.lineTo(0.2 * l, -0.17 * l)
    ctx.lineTo(l * 0.54, 0.025 * l)
    ctx.lineTo(l * 0.29, l * 0.1)
    ctx.closePath()
    fill(ctx, inks && i % 3 === 0 ? coal : [gold, red, '#ff531e', white, white][i % 5])
    ctx.restore()
    if (l > 11 && i % 4 === 1) burst(ctx, X, Y, l * 2, '#ff3912', 0.76, 0.48, a)
  }
}

export function rays(ctx: Pen, x: number, y: number, t: number, amount = 70, seed = 1, col = red) {
  const rand = rng(seed)
  transform(ctx, x, y)
  for (let i = 0; i < amount; i++) {
    const a = rand() * T,
      l = 260 + rand() * 510 + 160 * t
    const w = 0.38 + rand() ** 4 * 8
    transform(ctx, 0, 0, a)
    alpha(ctx, rand() * 0.58 + 0.1)
    ctx.beginPath()
    ctx.moveTo(l, 0)
    ctx.lineTo(l + 520, w)
    ctx.lineTo(l + 650, -w)
    fill(ctx, i % 4 ? col : gold)
    ctx.restore()
  }
  ctx.restore()
}

export function cut(
  ctx: Pen,
  x: number,
  y: number,
  angle: number,
  r: number,
  w: number,
  t: number,
  curve = 0,
  seed = 1
) {
  if (t < 0 || t >= 1) return
  transform(ctx, x, y, angle)
  const k = fade(t, 0.31),
    progress = ease(t * 4),
    rand = rng(seed),
    pts: number[][] = []
  for (let i = 0; i <= 50; i++) {
    const u = i / 50,
      f = u * progress * 2 - 1
    pts.push([f * r, curve * f * f, sin(PI * u) ** 0.73 * (0.8 + 0.24 * rand())])
  }
  const thick = w * (0.15 + 0.85 * k)
  alpha(ctx, fade(t, 0.78))
  burst(ctx, 0, 0, r * 1.02, red, k * 0.73, 0.045)
  strip(ctx, pts, thick * 2.05, '#c800118c')
  strip(ctx, pts, thick * 1.32, red)
  strip(ctx, pts, thick, coal)
  strip(ctx, pts, thick * 0.42, '#ff5f13', -thick * 0.41)
  strip(ctx, pts, thick * 0.19 + 1, white, -thick * 0.5)
  strip(ctx, pts, thick * 0.045 + 1, gold, thick * 0.48)
  for (let i = 0; i < 7; i++) {
    const start = 1 + Math.floor(rand() * 24)
    strip(
      ctx,
      pts.slice(start, start + Math.floor(rand() * 18) + 6),
      0.45 + rand() * 1.6,
      i % 2 ? white : red,
      (rand() - 0.5) * w * 3
    )
  }
  const tip = pts[pts.length - 1]
  star(ctx, tip[0], tip[1], 88 * fade(t * 2, 0.1), 0.04)
  ctx.restore()
}

export function saber(ctx: Pen, x: number, y: number, angle: number, scale: number) {
  transform(ctx, x, y, angle, scale)
  const steel = ctx.createLinearGradient(0, -14, 0, 18)
  for (const [p, c] of [
    [0, '#150e14'],
    [0.32, '#ffe5a6'],
    [0.43, '#562c2a'],
    [0.6, '#130c12'],
    [0.81, '#b75f40'],
    [1, '#fffde2']
  ] as const) {
    steel.addColorStop(p, c)
  }
  path(ctx, 'M-2 -12Q285 0 526 -42Q420 21 -2 16Z', coal)
  path(ctx, 'M0 -10Q286 1 516 -38Q408 18 0 15Z', steel)
  path(ctx, 'M0 11Q369 10 516 -38Q407 21 0 16Z', white)
  path(ctx, 'M0 -10Q315 -1 511 -38Q314 4 0 -8Z', gold)
  const hilt = ctx.createLinearGradient(0, -14, 0, 14)
  for (const [p, c] of [
    [0, '#375445'],
    [0.22, '#8ea878'],
    [0.4, '#264232'],
    [1, '#0d0a0f']
  ] as const) {
    hilt.addColorStop(p, c)
  }
  path(ctx, 'M0 -14H-153V14H0Z', hilt)
  for (let j = 0; j < 11; j++) {
    transform(ctx, -31 - 9 * j, 0)
    path(ctx, 'M0 -13L-4 13H-7L-2 -13Z', '#120a04ab')
    ctx.restore()
  }
  const brass = ctx.createLinearGradient(-64, -48, -41, 60)
  for (const [p, c] of [
    [0, '#ab5320'],
    [0.26, '#fff8ba'],
    [0.33, '#de9135'],
    [0.51, '#743617'],
    [0.72, '#ffcf5b'],
    [0.91, '#fff0a1'],
    [1, '#c1681e']
  ] as const) {
    brass.addColorStop(p, c)
  }
  path(
    ctx,
    'M-145 -18H-130V17Q-126 60 -80 62Q-17 67 -12 18H0Q-4 81 -80 74Q-143 69 -145 16H-157V-17Z',
    brass
  )
  path(ctx, 'M-158 -15L-160 15H-171L-176 7V-7L-170 -15Z', brass)
  path(ctx, 'M-29 -19H1V19H-29Z', brass)
  transform(ctx, -6, 0, 0.05, 1, 3)
  dot(ctx, 0, 0, 15, brass)
  dot(ctx, 2, 0, 11, '#7d3e1d')
  dot(ctx, 4, 0, 10, brass)
  ctx.restore()
  for (let j = 0; j < 6; j++) {
    transform(ctx, -43 - j * 15, 0)
    path(ctx, 'M-9 0L-3 -6L3 0L-3 6Z', '#dda74c')
    path(ctx, 'M-7 0L-3 -4L1 0L-3 3Z', '#27120b')
    ctx.restore()
  }
  path(ctx, 'M-1 -11H15V13H-1Z', brass)
  path(
    ctx,
    'M25 -9L52 -8L69 13L45 14ZM103 -8L116 -8L134 11L121 12ZM311 -15L334 -17L352 -8L333 -6Z',
    '#ffeab175'
  )
  path(ctx, 'M25 13Q358 10 481 -26Q271 14 25 12Z', white)
  for (let j = 0; j < 42; j++) {
    const X = 22 + j * 5
    strip(
      ctx,
      [
        [X, 9 - j * 0.14],
        [X + 11, 6 - j * 0.15, 1],
        [X + 21, 5 - j * 0.15]
      ],
      0.7,
      '#ff9e535f'
    )
  }
  path(ctx, 'M-128 46Q-73 96 -17 50Q-67 99 -128 46Z', white)
  star(ctx, -7, 36, 28, 0.3)
  ctx.restore()
}

export function scar(ctx: Pen, x: number, y: number, r: number, t: number) {
  for (let i = 0; i < 3; i++) {
    const p = (t - 0.075 * i) * 1.17
    cut(
      ctx,
      x + (i - 1) * r * 0.22,
      y + sin(i * 2) * r * 0.06,
      -1.225 + i * 0.029,
      r * (i === 1 ? 1.12 : 0.92),
      r * 0.128,
      p,
      r * (-0.044 + i * 0.022),
      i * 9
    )
  }
}

export function tide(
  ctx: Pen,
  x: number,
  y: number,
  width: number,
  p: number,
  sign = 1,
  angle = 0
) {
  transform(ctx, x, y, angle, sign, 1)
  ctx.globalCompositeOperation = 'lighter'
  if (art.wave) ctx.drawImage(art.wave, 0, 0, width, width / 3)
  const rand = rng(27)
  for (let i = 0; i < 146; i++) {
    const t = (p * 1.67 + rand()) % 1
    const ref = rand(),
      speed = rand()
    const ox = width * (0.24 + ref * 0.166 + t * (0.06 + speed * 0.16)),
      oy = width * (0.01 + ref * ref * 0.113 - 0.067 * sin(t * PI) * (1 - speed) + 0.116 * t * t)
    const r = 0.4 + rand() ** 3 * 4.7
    transform(ctx, ox, oy, t * 2 - 0.65)
    alpha(ctx, sin(t * PI))
    ctx.scale(1.6, 0.72)
    dot(ctx, 0, 0, r, i % 6 === 2 ? gold : '#ffe5ba')
    ctx.restore()
  }
  ctx.restore()
}

export function swell(ctx: Pen, y: number, p: number, h: number, dir = 1, seed = 17, foam = 1) {
  const rand = rng(seed)
  for (let j = 0; j < 5; j++) {
    const pts: number[][] = [],
      offset = p * dir * 9 + j * 0.62
    for (let i = 0; i <= 145; i++) {
      const x = i * 9 - 40,
        b = x * 0.012 + offset
      const z =
        h * (0.52 * sin(b) + 0.19 * sin(b * 2.03) + 0.2 * cos(b * 0.61) + 0.1 * cos(b * 3.6))
      pts.push([
        x + 18 * cos(b),
        y + j * h * 0.32 + z + rand() * 2,
        0.32 + 0.6 * (1 + sin(b)) * 0.5
      ])
    }
    ctx.beginPath()
    ctx.moveTo(-20, 820)
    for (const v of pts) ctx.lineTo(v[0], v[1])
    ctx.lineTo(1300, 840)
    fill(ctx, j % 2 ? '#200d11' : '#0e090b')
    strip(ctx, pts, 6 + j * 0.7, red)
    strip(ctx, pts, 4.5, coal, 2.7)
    strip(ctx, pts, 2.5, j % 2 ? gold : white, -2)
    for (let n = 0; n < 48; n++) {
      const l = Math.floor(rand() * 130),
        v = pts[l]
      strip(
        ctx,
        pts.slice(l, l + 3 + Math.floor(rand() * 12)),
        1.5 + rand() * 3,
        n % 3 ? wine : gold,
        rand() * h * 0.47
      )
      if (v[2] > 0.63) continue
      const d = (p * 1.6 + rand()) % 1
      dot(
        ctx,
        v[0] + 46 * d * dir,
        v[1] - sin(d * PI) * h * rand() * foam,
        rand() * 3 * foam,
        n % 4 ? white : red
      )
    }
  }
}
