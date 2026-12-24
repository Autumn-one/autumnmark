const palettes = [
  ['#b44b22', '#f39e36', '#ffe4a0', '#fff9d6'],
  ['#7653a4', '#a294e6', '#9ed7ff', '#fcfcff'],
  ['#a64827', '#dc7436', '#ffc367', '#fff2bd'],
  ['#195bc9', '#298de9', '#53ccff', '#edffff'],
  ['#aa5343', '#e89549', '#f7c582', '#fff4c9']
]
const TAU = Math.PI * 2
const { sin, cos, PI } = Math
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const fract = (x: number) => x - Math.floor(x)
const pulse = (t: number) => 0.5 - 0.5 * cos(t * TAU)
let seed = 91

function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
const motes = Array.from({ length: 72 }, () => Array.from({ length: 8 }, random))

const glowCache = new Map<string, HTMLCanvasElement>()

function light(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tint: string,
  opacity: number
) {
  if (r <= 0 || opacity <= 0.002) return
  let sprite = glowCache.get(tint)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 96
    const pen = sprite.getContext('2d')
    if (!pen) return
    const g = pen.createRadialGradient(48, 48, 0, 48, 48, 48)
    g.addColorStop(0, tint)
    g.addColorStop(0.23, tint + 'bb')
    g.addColorStop(0.6, tint + '42')
    g.addColorStop(1, tint + '00')
    pen.fillStyle = g
    pen.fillRect(0, 0, 96, 96)
    glowCache.set(tint, sprite)
  }
  c.globalAlpha = clamp(opacity)
  c.drawImage(sprite, x - r, y - r, r * 2, r * 2)
}

function gleam(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  p: string[],
  a: number
) {
  if (r < 0.1 || a < 0.01) return
  light(c, x, y, r * 3, p[1], 0.4 * a)
  c.fillStyle = p[0]
  c.globalAlpha = 0.72 * a
  c.beginPath()
  c.arc(x, y, Math.max(0.5, r * 0.25), 0, TAU)
  c.fill()
  c.fillStyle = p[3]
  c.globalAlpha = a
  c.beginPath()
  c.moveTo(x - r, y)
  c.quadraticCurveTo(x, y - r * 0.1, x, y - r * 1.5)
  c.quadraticCurveTo(x + r * 0.08, y, x + r, y)
  c.quadraticCurveTo(x, y + r * 0.08, x, y + r * 1.5)
  c.quadraticCurveTo(x - r * 0.08, y, x - r, y)
  c.fill()
}
let leafShape: Path2D
let leafFold: Path2D
let leafVeins: Path2D

function leaf(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  tilt: number,
  p: string[],
  a: number
) {
  leafShape ??= new Path2D('M-10 2Q-6 -4 -1 -3.6Q6 -3.2 10 -1Q5 .4 2.5 2.8Q-2 5 -10 2Z')
  leafFold ??= new Path2D('M-10 2C-4 1 2 -2 10 -1Q5 .4 2.5 2.8Q-2 5 -10 2Z')
  leafVeins ??= new Path2D('M-12 2.9C-5 2 1 -2 8 -1M-4 .6l1.3 -2.1M-2 .1l2.9 2M2 -1l1.1 -1.3')
  if (a < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r / 20, (r / 20) * (tilt < 0 ? -1 : 1) * (0.19 + 0.81 * Math.abs(tilt)))
  const shade = c.createLinearGradient(-9, 0, 9, 0)
  shade.addColorStop(0, p[0])
  shade.addColorStop(0.62, p[1])
  shade.addColorStop(1, p[2])
  c.globalAlpha = a
  c.fillStyle = shade
  c.fill(leafShape)
  c.globalAlpha = a * 0.54
  c.fillStyle = p[2]
  c.fill(leafFold)
  c.strokeStyle = p[0]
  c.lineWidth = 0.56
  c.stroke(leafShape)
  c.stroke(leafVeins)
  c.restore()
}

function trail(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  bx: number,
  by: number,
  ex: number,
  ey: number,
  p: string[],
  w: number,
  a: number
) {
  const g = c.createLinearGradient(x, y, ex, ey)
  g.addColorStop(0, p[1] + '00')
  g.addColorStop(0.46, p[1])
  g.addColorStop(0.7, p[2])
  g.addColorStop(1, p[3] + '00')
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(bx, by, ex, ey)
  c.strokeStyle = g
  c.lineWidth = w
  c.globalAlpha = clamp(a)
  c.stroke()
}

function wind(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: string[],
  bold: boolean,
  scale: number
) {
  const speed = bold ? 0.25 : 0.112
  const cycle = t * speed
  for (let i = 0; i < (bold ? 6 : 4); i++) {
    const z = fract(cycle + i * 0.34)
    const x = w * (1.28 - 1.62 * z)
    const y = h * (i % 2 === 0 ? 0.13 : 0.9) + h * 0.09 * sin(z * TAU + i * 0.78)
    const length = w * (0.39 + 0.06 * i)
    const bend = h * (bold ? 0.2 : 0.105) * cos(z * TAU - i)
    const amount = sin(PI * z) * scale
    trail(
      c,
      x - length * 0.6,
      y,
      x,
      y + bend,
      x + length * 0.4,
      y - h * 0.045,
      p,
      i % 3 === 0 ? 2 : 1,
      0.5 * amount
    )
    if (i % 2 === 0) {
      trail(
        c,
        x - length * 0.45,
        y + 6,
        x,
        y + bend + 5,
        x + length * 0.3,
        y - 5,
        p,
        0.8,
        0.6 * amount
      )
    }
  }
  for (let i = 0; i < (bold ? 16 : 10); i++) {
    const [u, v, a, b, d, e] = motes[20 + i]
    const z = fract(u + t * (bold ? 0.27 : 0.13) * (0.55 + a))
    const y =
      h *
      ((i % 2 === 0 ? 0.1 : 0.87) +
        (v - 0.5) * 0.16 +
        0.07 * sin(z * TAU + 7 * d) +
        0.045 * cos(11 * z + e))
    const x = w * (1.02 - z * 1.1) + h * 0.088 * cos(z * TAU + e * 5)
    const size = (0.024 + 0.083 * b) * Math.min(h, 207)
    const opacity = clamp(Math.min(1 - z, z) * 6) * (0.42 + 0.52 * d) * scale
    leaf(
      c,
      x,
      y,
      size,
      -0.38 + sin(8 * z + b * 4) * 0.62 + z * (bold ? 2.6 : 1.2),
      sin(12 * z + e * 8),
      p,
      opacity
    )
  }
}

function ripple(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: string[],
  s: number
) {
  const cx = w * 0.47
  const cy = h * 0.54
  for (let i = 0; i < 4; i++) {
    const z = fract(t * 0.14 + i * 0.25)
    const rx = w * (0.14 + z * 0.51)
    const ry = h * (0.18 + z * 0.6)
    const a = sin(PI * z) * s
    c.strokeStyle = p[1]
    c.lineWidth = 0.8
    c.globalAlpha = 0.54 * a
    c.beginPath()
    c.ellipse(cx, cy, rx, ry, -0.17, 0, TAU)
    c.stroke()
    c.beginPath()
    c.ellipse(cx, cy, rx + 4, ry + 2, -0.17, t * 0.55 + i, t * 0.55 + i + 1.86)
    c.strokeStyle = p[0]
    c.lineWidth = 1.2
    c.globalAlpha = a * 0.52
    c.stroke()
    const angle = t * 0.55 + i * 3.3
    const x = rx * cos(angle)
    const y = ry * sin(angle)
    gleam(c, cx + x * 0.986 + y * 0.169, cy + y * 0.986 - x * 0.169, 5, p, a)
  }
  light(c, w * 0.79, h * 0.22, h * 0.32, p[2], 0.21 * s * (1 + sin(t * 1.4)))
}

function stream(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: string[],
  s: number
) {
  for (let j = 0; j < 2; j++) {
    const base = j ? 0.858 : 0.12
    const dir = j ? 1 : -1
    const bend = sin(t * 1.75 + PI * j)
    for (let i = 0; i < 7; i++) {
      const y = base * h + dir * (i - 2) * h * 0.014
      const a = sin(i * 1.34 + t * 1.3) * 0.5 + 0.5
      trail(
        c,
        -w * 0.1,
        y + h * 0.15 * bend,
        w * 0.53,
        y - h * 0.23 * bend + cos(t * 2 + i * 0.76) * 11,
        w * 1.05,
        y + h * 0.08 * sin(2 * t + i),
        p,
        (i < 2 ? 6 : 1) + a * 0.7,
        (i < 2 ? 0.12 : 0.47) * s
      )
    }
    for (let i = 0; i < 22; i++) {
      const [u, v, a, d, b] = motes[i + j * 22]
      const z = fract(u + t * (0.26 + a * 0.37))
      const x = w * (1 - z)
      const y = h * base + h * 0.1 * sin(TAU * z + t * 1.7 + j * PI) + h * (v - 0.5) * 0.18
      const alpha = sin(z * PI) * s
      light(c, x, y, 5 + 12 * b, p[2], alpha * 0.53)
      trail(
        c,
        x - 2,
        y,
        x + 11,
        y + d * 6,
        x + a * 46 + 8,
        y + sin(t * 3 + v * 9) * 12,
        p,
        1.1 + b,
        alpha * 0.9
      )
      if (i % 4 === 1) gleam(c, x, y, 3.5, p, alpha)
    }
  }
}

function threads(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: string[],
  s: number
) {
  for (let i = 0; i < 2; i++) {
    const z = fract(t * 0.13 + i * 0.5)
    const x = w * (0.5 + 0.45 * cos(TAU * z))
    const y = h * (0.81 + 0.11 * sin(TAU * z * 2))
    const dx = sin(TAU * z) * w * 0.35
    const dy = h * 0.13 * cos(TAU * z * 2)
    trail(c, x + dx, y - dy * 2, x + dx * 0.6, y - dy, x, y, p, 2.5, 0.95 * s)
    trail(c, x + dx * 1.3, y - dy * 2 - 7, x + dx * 0.43, y - dy - 6, x, y, p, 1, 0.93 * s)
    gleam(c, x, y, 6.5, p, 0.9 * s)
    light(c, x, y, h * 0.18, p[1], 0.38 * s)
    light(c, x, y, h * 0.07, p[3], 0.9 * s)
  }
  const flame = pulse(0.26 * t)
  light(c, w * 0.48, h * 0.87, h * 0.36, p[2], 0.46 * flame * s)
  for (let i = 0; i < 7; i++) {
    const [u, v, a, b] = motes[i + 6]
    const z = fract(u + t * (0.07 + a * 0.07))
    leaf(
      c,
      w * (v + 0.15 * sin(z * 4)),
      h * (1 - z),
      6 + 10 * b,
      z * 6 + u * 5,
      sin(t * 1.55 + a * 6),
      p,
      0.68 * s * sin(PI * z)
    )
  }
}

function dust(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  p: string[],
  amount: number,
  slot: number
) {
  for (let i = 0; i < 48; i++) {
    const [u, v, a, b, d, e, q] = motes[i + 23]
    const z = fract(v + t * (0.043 + 0.082 * b))
    const x =
      fract(u - t * (0.012 + 0.042 * e) * (slot === 3 ? 3 : 1) + sin(t * 0.93 + a * TAU) * 0.029) *
      w
    const y = (1 - z) * h
    const alpha = amount * sin(PI * z) * (0.49 + 0.5 * sin(t * (1 + d * 1.4) + u * 6))
    if (i % 7 === 0) gleam(c, x, y, 2 + 3.5 * e, p, alpha)
    else {
      light(c, x, y, 4 + 7 * q, p[2], alpha * 0.47)
      c.fillStyle = i % 2 === 0 ? p[0] : p[3]
      c.globalAlpha = clamp(alpha * 0.85)
      c.beginPath()
      c.arc(x, y, 0.6 + a * 1.25, 0, TAU)
      c.fill()
    }
  }
}

export function drawHinataInk(
  ctx: CanvasRenderingContext2D,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number,
  text: DOMRect
) {
  const palette = palettes[slot - 1]
  const strength = full ? 1 : 0.66
  const time = seconds * (full ? 1 : 0.78) + 1.2
  ctx.clearRect(0, 0, width, height)
  if (!palette) return
  ctx.save()
  switch (slot) {
    case 1:
    case 3:
      wind(ctx, width, height, time, palette, slot === 3, strength)
      break
    case 2:
      ripple(ctx, width, height, time, palette, strength)
      break
    case 4:
      stream(ctx, width, height, time, palette, strength)
      break
    case 5:
      threads(ctx, width, height, time, palette, strength)
      break
  }
  dust(ctx, width, height, time, palette, strength, slot)
  const x = text.x + text.width / 2 + sin(time * 1.1) * Math.min(height * 0.42, width * 0.25)
  gleam(
    ctx,
    x,
    text.bottom + height * 0.08,
    3.8 + 1.3 * pulse(time * 0.31),
    palette,
    0.85 * strength
  )
  ctx.clearRect(text.x - 2, text.y - 2, text.width + 4, text.height + 4)
  ctx.restore()
}
