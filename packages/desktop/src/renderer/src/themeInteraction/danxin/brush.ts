import type { Pen } from '../arcs/ink'
import { featuredPack } from '../../util/featuredPacks'

const { PI, sin, cos, hypot, min, max, pow, sqrt, atan2, floor } = Math
export const tau = 2 * PI,
  clamp = (x: number, a = 0, b = 1) => min(b, max(a, x)),
  fraction = (n: number, a: number, b: number) => clamp((n - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t),
  ease = (t: number) => 1 - pow(1 - t, 3),
  ramp = (t: number, a: number, b: number) => smooth(fraction(t, a, b))
export const noise = (n: number) => {
  const u = sin(n * 47.77 + 8.351) * 32768.21
  return u - floor(u)
}
export const jadeLight = '#42edce',
  ice = '#65cdff',
  amber = '#ffae45',
  crimson = '#ff233c',
  ivory = '#ffefca',
  frost = '#cafffc'
const frames = {
  ring: [0, 0, 626, 568],
  sword: [840, 0, 205, 580],
  jade: [188, 610, 251, 605],
  pot: [641, 601, 588, 618]
} as const

let atlas: HTMLImageElement | undefined
let revision = 0
let pending: Promise<void> | undefined

async function decodeAtlas() {
  const pack = await featuredPack('xianni-danxin')
  if (atlas && revision === pack.revision) return
  const image = new Image()
  image.src = pack.media['themeInteraction/danxin/atlas.webp']
  await image.decode()
  atlas = image
  revision = pack.revision
}

export function prepareDanxin() {
  pending ??= decodeAtlas()
    .catch((error) => {
      console.warn('Unable to decode the Danxin atlas', error)
    })
    .finally(() => {
      pending = undefined
    })
  return pending
}

const lights = new Map<string, OffscreenCanvas>()
function lightTexture(color: string) {
  const cached = lights.get(color)
  if (cached) return cached
  if (typeof OffscreenCanvas === 'undefined') return
  const canvas = new OffscreenCanvas(256, 256)
  const pen = canvas.getContext('2d')
  if (!pen) return
  const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [p, alpha] of [
    [0, 'ff'],
    [0.09, 'bf'],
    [0.22, '64'],
    [0.44, '2a'],
    [0.7, '0b'],
    [1, '00']
  ] as const)
    g.addColorStop(p, color + alpha)
  pen.fillStyle = g
  pen.fillRect(0, 0, 256, 256)
  lights.set(color, canvas)
  return canvas
}

export function glow(c: Pen, x: number, y: number, r: number, color: string, a = 1, ratio = 1) {
  if (a <= 0 || r <= 0) return
  const tex = lightTexture(color)
  const op = c.globalAlpha
  c.globalAlpha = op * clamp(a)
  if (tex) c.drawImage(tex, x - r, y - r * ratio, r * 2, r * ratio * 2)
  else {
    c.fillStyle = color
    c.fillRect(x - r * 0.15, y - r * ratio * 0.15, r * 0.3, r * 0.3 * ratio)
  }
  c.globalAlpha = op
}

export function local(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  size: number,
  alpha: number,
  render: () => void,
  sy = size
) {
  if (alpha <= 0.002 || size <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, sy)
  c.globalAlpha *= clamp(alpha)
  render()
  c.restore()
}

export function stroke(c: Pen, color: string, width: number, a = 1) {
  if (width <= 0 || a <= 0) return
  const op = c.globalAlpha
  c.globalAlpha = op * clamp(a)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
  c.globalAlpha = op
}

export function arc(c: Pen, r: number, color: string, thick = 1, a = 1, start = 0, length = tau) {
  if (r <= 0) return
  c.beginPath()
  c.arc(0, 0, r, start, start + length)
  stroke(c, color, thick, a)
}

export function poly(
  c: Pen,
  n: number,
  fn: (u: number, i: number) => number[],
  color: string,
  width: number,
  a = 1
) {
  c.beginPath()
  for (let i = 0; i <= n; i++) {
    const [x, y] = fn(i / n, i)
    if (!i) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  stroke(c, color, width, a)
}

export function paintLight(c: Pen, color: string, width: number, op = 1) {
  stroke(c, color, width * 10, op * 0.038)
  stroke(c, color, width * 6, op * 0.081)
  stroke(c, color, width * 3.1, op * 0.24)
  stroke(c, color, width * 1.6, op * 0.91)
  stroke(c, '#fff7e6', width * 0.52, op)
}

export function star(c: Pen, x: number, y: number, r: number, color: string, op = 1) {
  glow(c, x, y, r * 2.6, color, 0.66 * op)
  glow(c, x, y, r * 3.4, ivory, 0.84 * op, 0.035)
  glow(c, x, y, r * 0.14, frost, 0.83 * op, 12)
  glow(c, x, y, r * 0.55, ivory, 0.98 * op)
}

export function specks(
  c: Pen,
  t: number,
  r: number,
  count: number,
  col: string,
  seed = 1,
  fall = 0
) {
  if (t <= 0 || t >= 1) return
  const b = ease(t)
  c.save()
  c.fillStyle = col
  for (let i = 0; i < count; i++) {
    const k = i + seed,
      angle = noise(k) * tau,
      dist = r * (0.14 + 0.96 * noise(k * 8.3)),
      x = cos(angle),
      y = sin(angle)
    const d = dist * b,
      alpha = clamp((1 - t) * 1.5) * (0.25 + 0.75 * noise(k + 71)),
      size = (0.4 + noise(k * 6) * 2.3) * (1 - t * 0.7)
    const len = size + noise(k + 95) ** 4 * (1 - b) * 64
    const X = x * d,
      Y = y * d + fall * t * t
    const op = c.globalAlpha
    c.globalAlpha = op * alpha
    c.beginPath()
    c.moveTo(X + x * len, Y + y * len)
    c.lineTo(X - y * size, Y + x * size)
    c.lineTo(X - x * len * 0.95, Y - y * len * 0.95)
    c.lineTo(X + y * size, Y - x * size)
    c.fill()
    c.globalAlpha = op
    if (i % 12 === 0) glow(c, X, Y, size * 7, col, alpha)
  }
  c.restore()
}

export function bolt(
  c: Pen,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  seed: number,
  op = 1,
  col = crimson,
  forks = 3
) {
  const dx = x1 - x0,
    dy = y1 - y0,
    d = hypot(dx, dy)
  if (d < 1 || op < 0.01) return
  const pts: number[][] = []
  const n = min(80, Math.ceil(d / 6) + 4)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const off =
      (sin(i * 0.31 + seed) * 0.36 + sin(i * 0.78 - seed) * 0.22 + (noise(seed + i) - 0.5) * 0.69) *
      sqrt(sin(PI * t)) *
      min(31, d * 0.14)
    pts.push([x0 + dx * t - (dy / d) * off, y0 + dy * t + (dx / d) * off])
  }
  poly(c, n, (_, i) => pts[i], col, width * 0.6, op)
  paintLight(c, col, width, op)
  for (let i = 0; i < forks; i++) {
    const [x, y] = pts[floor((0.1 + 0.74 * noise(seed + 3 * i)) * n)]
    const a = atan2(dy, dx) + (i % 2 ? 1 : -1) * (0.28 + 0.72 * noise(seed * 7 + i)),
      len = (noise(seed * 1.7 + i) * 0.38 + 0.11) * d
    bolt(
      c,
      x,
      y,
      x + cos(a) * len,
      y + sin(a) * len,
      width * 0.42,
      seed + i + 37,
      0.74 * op,
      col,
      0
    )
  }
}

export function token(
  c: Pen,
  key: keyof typeof frames,
  x: number,
  y: number,
  size: number,
  angle: number,
  op: number
) {
  const sheet = atlas
  if (!sheet) return
  const [u, top, sw, sh] = frames[key]
  const width = (size * sw) / sh
  local(c, x, y, angle, 1, op, () => {
    c.globalCompositeOperation = 'screen'
    c.drawImage(sheet, u, top, sw, sh, -width / 2, -size / 2, width, size)
  })
}

export function sphere(c: Pen, x: number, y: number, r: number, color: string, shimmer = 0) {
  if (r < 0.1) return
  local(c, x, y, 0, r, 1, () => {
    glow(c, 0, 0, 4.6, color, 0.65)
    c.save()
    c.globalCompositeOperation = 'source-over'
    const g = c.createRadialGradient(-0.34, -0.48, 0.01, 0, 0, 1)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.16, color)
    g.addColorStop(
      0.66,
      { [amber]: '#aa4409', [crimson]: '#720020', [jadeLight]: '#075763', [ice]: '#05479c' }[
        color
      ] || '#065874'
    )
    g.addColorStop(0.92, color)
    g.addColorStop(1, '#fffacd')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, 1, 0, tau)
    c.fill()
    c.restore()
    for (let i = 0; i < 6; i++) {
      poly(
        c,
        42,
        (u) => {
          const ang = shimmer * 0.003 + i * 1.04 + u * 3,
            rr = 0.94 - 0.2 * sin(u * 3) + 0.05 * sin(u * 12 + i * 3)
          return [rr * cos(ang), rr * sin(ang)]
        },
        ivory,
        0.016,
        0.53
      )
    }
    glow(c, 0.12, 0.41, 0.94, color, 0.77)
    star(c, -0.38, -0.46, 0.42, ivory)
  })
}

export function shock(c: Pen, t: number, r: number, col: string, tilt = 1) {
  if (t <= 0 || t >= 1) return
  const q = ease(t)
  local(
    c,
    0,
    0,
    0,
    1,
    1 - ramp(t, 0.1, 1),
    () => {
      arc(c, r * q, col, 16 * (1 - t), 0.15)
      arc(c, r * q * 1.04, col, 2, 0.72)
      arc(c, r * q * 0.99, ivory, 1.1, 0.9)
      for (let i = 0; i < 15; i++)
        arc(
          c,
          r * q * (1 + 0.05 * sin(i * 7 + t * 4)),
          col,
          1.5,
          0.63,
          i * 2.35 + t,
          noise(i) * 0.9
        )
    },
    tilt
  )
}

export function flow(
  c: Pen,
  t: number,
  r: number,
  cols: string[],
  arms: number,
  phase = 1,
  depth = 0.66,
  opacity = 1
) {
  for (let i = 0; i < arms; i++) {
    const a = (i * tau) / arms + t * 0.003 * phase,
      col = cols[i % cols.length]
    for (let j = 0; j < 4; j++) {
      const point = (u: number) => {
        const k = a + phase * u * 3.7 + j * 0.018 * sin(u * 6 + i),
          d = r * (0.14 + 0.9 * u + 0.03 * j * sin(u * 5 + i))
        return [d * cos(k), d * depth * sin(k) + r * 0.1 * sin(a + u * 6)]
      }
      poly(c, 60, point, col, j === 0 ? 2.1 : 0.7, opacity * (j ? 0.38 : 0.66))
      if (j === 0) {
        stroke(c, col, 12, opacity * 0.07)
        const [x, y] = point((sin(i * 76 + t * 0.001) + 1) / 2)
        star(c, x, y, 5, col, opacity)
      }
    }
  }
}

// Hundreds of etched marks rotate as a single layer, shared between panes and replays.
const seals = new Map<boolean, OffscreenCanvas>()
function sealTexture(kind: boolean) {
  const cached = seals.get(kind)
  if (cached) return cached
  if (typeof OffscreenCanvas === 'undefined') return
  const buf = new OffscreenCanvas(1040, 1040)
  const p = buf.getContext('2d')
  if (!p) return
  p.translate(520, 520)
  p.scale(2, 2)
  p.lineJoin = 'round'
  const tint = kind ? '#ffbe66' : '#63eeda'
  p.fillStyle = p.strokeStyle = tint
  const path = (d: string, l = 1, a = 1) => {
    p.globalAlpha = a
    p.lineWidth = l
    p.stroke(new Path2D(d))
  }
  for (const radius of [136, 140, 152, 173, 176, 200, 207, 210, 231, 236, 238]) {
    p.beginPath()
    p.arc(0, 0, radius, 0, tau)
    p.globalAlpha = radius === 210 ? 1 : 0.63
    p.lineWidth = radius === 210 ? 2 : 0.84
    p.stroke()
  }
  for (let i = 0; i < 240; i++) {
    path(i % 5 ? 'M0 201v4' : 'M0 198v9', i % 5 ? 0.72 : 1.5, 0.85)
    if (i % 30 === 0) {
      path(
        'M-47 225Q-32 223 -22 232L0 254 22 232Q32 223 47 225M-16 237 0 215 16 237M-9 239 0 228 9 239 0 247Z',
        1.2
      )
      path(
        'M-74 183 -24 183 -17 194 17 194 24 183 74 183M-60 181L0 125 60 181M-92 145Q-30 113 0 94 30 113 92 145',
        0.83,
        0.76
      )
      path('M-17 140Q0 134 0 105Q0 134 17 140L0 125Z', 1.7)
      for (let j = 0; j < 3; j++) {
        path(
          (i / 30) & (1 << j)
            ? 'M-11 ' + (181 + j * 4.3) + 'h8m6 0h8'
            : 'M-11 ' + (181 + j * 4.3) + 'h22',
          2.3
        )
      }
    }
    if (i % 5 === 0) path('M-9 211v15h14v-9h-8v4h4M10 211v18h-20', 1.18, 0.86)
    if (i % 10 === 0) path('M-13 158l7 6 6-9 6 9 7-6-13 12Z', 1.5, 0.86)
    if (i % 15 === 0) path('M0 200L-6 210 0 220 6 210Z', 1.4)
    p.rotate(tau / 240)
  }
  seals.set(kind, buf)
  return buf
}

export function seal(c: Pen, radius: number, angle: number, golden = false, alpha = 1) {
  local(c, 0, 0, angle, radius / 250, alpha, () => {
    c.imageSmoothingQuality = 'medium'
    const texture = sealTexture(golden)
    if (texture) c.drawImage(texture, -260, -260, 520, 520)
    const color = golden ? amber : jadeLight
    arc(c, 215, color, 50, 0.055)
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      star(c, cos(a) * 239, sin(a) * 239, 7 + 2 * sin(angle * 5 + i), color)
      arc(c, 236, ivory, 1.6, 0.9, a, 0.23)
      arc(c, 173, color, 3.2, 0.6, a + 1, 0.22)
    }
  })
}

export function mist(c: Pen, x: number, y: number, r: number, t: number, op: number, col = ice) {
  for (let j = 0; j < 28; j++) {
    const a = j * 1.34 + t * 0.00054,
      d = r * (0.36 + noise(j) * 0.69)
    glow(
      c,
      x + d * cos(a),
      y + sin(a) * r * 0.21 + cos(j * 0.8) * 38,
      r * 0.59,
      col,
      op * (0.07 + noise(j) * 0.12),
      0.18 + noise(j * 5) * 0.4
    )
  }
}
