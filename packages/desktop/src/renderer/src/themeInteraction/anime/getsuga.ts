import { cos, sin, PI, clamp, ease } from './brush'
import { wash, type Pen } from '../arcs/ink'

// Keep each fleck attached to the same part of the wave across frames.
const flecks = Array.from({ length: 144 }, (_, i) => ({
  u: (i * 0.618034) % 1,
  scatter: sin(47.7 * i + 1),
  size: 0.5 + 0.5 * cos(71.3 * i),
  phase: i * 1.731
}))

export function flare(c: Pen, x: number, y: number, angle: number, size: number) {
  if (size < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  c.globalCompositeOperation = 'lighter'
  wash(c, 0, 0, 11, '#ff123a59')
  wash(c, 0, 0, 5, '#ff1b25c2')
  wash(c, 0, 0, 1.7, '#ffa565')
  for (const length of [13, 5]) {
    c.save()
    c.scale(length, 0.27)
    wash(c, 0, 0, 1, '#fffde9')
    c.restore()
    c.rotate(1.36)
  }
  c.restore()
}

export function spark(
  c: Pen,
  x: number,
  y: number,
  dx: number,
  dy: number,
  weight: number,
  color: string
) {
  const k = weight / (Math.hypot(dx, dy) || 1)
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + dx * 0.78 + dy * k, y + dy * 0.78 - dx * k)
  c.lineTo(x + dx, y + dy)
  c.lineTo(x + dx * 0.64 - dy * k, y + dy * 0.64 + dx * k)
  c.fillStyle = color
  c.fill()
}

// The crest spans 92 stage units. Each band follows the exact same parabola, including
// when the advancing tip and the eroding tail expose only a short section of the blade.
export function slash(c: Pen, t: number, angle: number, scale: number, power = 1) {
  if (t <= 0 || t >= 1) return
  const strike = ease(t * 3.8)
  const decay = clamp((t - 0.32) / 0.68)
  const tail = -0.28 - 0.72 * strike + 1.88 * decay ** 1.45
  const tip = -0.16 + 1.16 * ease(t * 2.55)
  const bend = 7 + 10 * power + 5 * decay
  const y = (x: number) => bend * (x * x - 0.32) - 2.8 * x
  const depth = (2.8 + 5.4 * power) * strike * (1 - decay)
  c.save()
  c.rotate(angle - 0.14 * (1 - strike) + 0.04 * t)
  c.scale(scale, scale)
  c.translate(0, 5 - 7 * strike - 9 * decay)
  c.globalAlpha *= 1 - decay * decay

  function band(
    from: number,
    to: number,
    offset: number,
    bulge: number,
    width: number,
    ink: string | CanvasGradient
  ) {
    const a = Math.max(from, tail)
    const b = Math.min(to, tip)
    if (a >= b) return
    const mid = 23 * (a + b)
    const cy = bend * (a * b - 0.32) - 1.4 * (a + b) + offset + 2 * bulge
    c.beginPath()
    c.moveTo(46 * a, y(a) + offset)
    c.quadraticCurveTo(mid, cy - width, 46 * b, y(b) + offset)
    c.quadraticCurveTo(mid, cy + width, 46 * a, y(a) + offset)
    c.fillStyle = ink
    c.fill()
  }

  const heat = c.createLinearGradient(-46, 0, 46, 0)
  heat.addColorStop(0, '#ff122600')
  heat.addColorStop(0.22, '#d70032')
  heat.addColorStop(0.62, '#ff1426')
  heat.addColorStop(0.88, '#ff5027')
  heat.addColorStop(1, '#ff002600')
  c.globalCompositeOperation = 'lighter'
  for (let r = 1; r <= 22; r++) {
    band(tail, tip, 0, 0, 1 + r * r * (0.026 + power * 0.043), r < 9 ? '#ff002514' : '#eb002405')
  }
  c.globalCompositeOperation = 'source-over'

  // The trailing edge pulls apart into hooked ink strokes as the front accelerates.
  for (let i = 0; i < 74; i++) {
    const { u, scatter, size, phase } = flecks[i]
    const p = 1.78 * u - 0.85
    if (p < tail || p > tip) continue
    const x = 46 * p
    const envelope = (tip - p) * (p - tail)
    const h = depth * envelope * (0.7 + size * (1.48 + 0.42 * sin(phase + t * 17)))
    const w = Math.min(44 * (p - tail), h * (0.98 + 0.8 * scatter))
    const base = y(p) + 0.5
    const curl = h * sin(phase + t * 9) * 0.52
    const end = base + h - 0.4 * p * w
    const spread = h * (0.08 + 0.09 * scatter)
    c.beginPath()
    c.moveTo(x, base)
    c.bezierCurveTo(x - w * 0.34, base + h * 0.65, x - w * 0.52, end - curl, x - w, end)
    c.bezierCurveTo(
      x - w * 0.52,
      end - curl - spread,
      x - w * 0.34 - spread,
      base + h * 0.62,
      x - spread,
      base
    )
    c.fillStyle = i % 5 === 0 ? '#ff0a2594' : i % 3 ? '#07040af2' : '#850016b0'
    c.fill()
    if (i % 4 === 1) {
      c.lineWidth = 0.09
      c.strokeStyle = '#ff1934bb'
      c.stroke()
    }
  }

  band(tail, tip, 0, depth * 0.43, depth * 1.12, heat)
  band(tail, tip, 0, depth * 0.47, depth, '#070508')
  for (let i = 0; i < 24; i++) {
    const { u, scatter, size, phase } = flecks[i]
    const a = -1 + u * 1.42
    const offset = (0.38 + size * depth) * scatter
    const wave = 1.2 * sin(phase + t * 11)
    band(
      a,
      a + 0.36 + size,
      offset,
      wave - 0.45 * offset,
      0.054 + 0.18 * size ** 4,
      i % 4 === 0 ? '#ffb583ad' : i % 3 === 0 ? '#100511' : heat
    )
  }
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    const bias = (i - 2) * depth * 0.35
    for (let j = 0; j <= 64; j++) {
      const u = j / 64
      const x = tail + u * (tip - tail)
      const v =
        sin(x * 13 + t * 21 + i) + 0.7 * sin(x * 29 - t * 32 + i * 2) + flecks[j + i].scatter * 0.7
      c.lineTo(x * 46, y(x) + (bias + v * (i + 1) * 0.24) * sin(PI * u))
    }
    c.lineWidth = i % 2 ? 0.085 : 0.14
    c.strokeStyle = i % 3 ? '#ff183acc' : '#ff824e71'
    c.stroke()
  }
  band(tail, tip, -0.2, 0, 1.6, '#ff381d')
  band(tail, tip, -0.32, 0, 0.57, '#fffde7')
  band(-0.62, 0.97, -1, -0.48, 0.16, '#ffb489')
  band(-1, 0.48, -2.1, -1.3, 0.26, heat)
  const hot = tip - 0.54 * strike + 0.54 * decay
  flare(c, hot * 46, y(hot), Math.atan((2 * bend * hot - 2.8) / 46), 1.12 * (1 - decay))

  for (let i = 0; i < flecks.length; i++) {
    const { u, scatter, size, phase } = flecks[i]
    const age = clamp((t - u * 0.23 - 0.04 * cos(phase)) * 1.35)
    if (age <= 0 || age >= 1) continue
    const p = u * 1.7 - 0.9
    const drift = 1 - (1 - age) ** 2
    const dx = (sin(phase) * 16 + 4) * drift
    const dy = scatter * (5 + 20 * size) * drift + 6 * age * age
    const x = 46 * p + dx
    const v = (1 - age) * (0.14 + 0.3 * size)
    const ink = i % 7 === 0 ? '#fff6dc' : i % 4 === 0 ? '#060306' : '#ff2536'
    spark(c, x, y(p) + dy, (2 + dx) * v, dy * v * 0.48, v * (i % 4 ? 0.56 : 1.1), ink)
    if (i % 7 === 0) wash(c, x, y(p) + dy, 3.2 * v, '#ff250f8c')
  }
  c.restore()
}

export function vortex(c: Pen, angle: number, radius: number, power: number, open = false) {
  c.save()
  c.rotate(angle)
  c.scale(radius / 44, radius / 44)
  wash(c, 0, 0, 40, open ? '#f300271f' : '#f3002761')
  for (let i = 0; i < 42; i++) {
    const { u, size, phase } = flecks[i]
    const age = (u + Math.abs(angle) * 0.13) % 1
    const r = open ? 33 + 9 * cos(phase + angle) : 5 + 36 * (1 - age) ** 1.7
    const sweep = 0.32 + (0.45 + size * 1.6) * power
    const a = phase + age * 3.7
    const w = sin(age * PI) * (0.26 + 3.6 * size ** 5)
    c.beginPath()
    for (let j = -20; j <= 20; j++) {
      const t = Math.abs(j) / 20
      const q = a - sweep * t
      const d = r + (open ? 4 : 12) * t + Math.sign(j) * w * (1 - t) * sin(PI * t)
      c.lineTo(d * cos(q), d * sin(q))
    }
    c.fillStyle = i % 4 === 0 ? '#080307' : i % 5 === 0 ? '#ffdeb9' : '#ff1430bc'
    c.fill()
    if (i % 5 === 0) {
      wash(c, r * cos(a), r * sin(a), w * 3, '#ff0a2699')
      spark(c, r * cos(a), r * sin(a), -sin(a) * 3, cos(a) * 3, w * 0.22, '#ffbd94')
    }
  }
  for (let i = 0; i < 60; i++) {
    const { u, size, phase } = flecks[i]
    const age = (u + Math.abs(angle) * 0.17) % 1
    const a = phase + 3 * age
    const r = open ? 26 + 24 * size : 48 - 43 * age
    const dx = cos(a)
    const dy = sin(a)
    const s = sin(PI * age) * (0.6 + 3.9 * size)
    spark(
      c,
      r * dx,
      r * dy,
      -s * (dy + dx * 0.5),
      s * (dx - dy * 0.5),
      s * 0.089,
      i % 5 ? '#ff293ede' : '#ffe3c6'
    )
  }
  if (!open) flare(c, 0, 0, -angle - 0.38, 0.88 + 1.5 * power)
  c.restore()
}

export function bankai(c: Pen, t: number) {
  const collapse = clamp(t / 0.22)
  if (collapse < 1) vortex(c, t * 13, 165 * (1 - collapse ** 3), collapse)
  const fire = (t - 0.18) / 0.82
  if (fire <= 0) return
  const flash = clamp(1 - fire * 4)
  slash(c, fire, -0.32, 5.75, 1.13)
  flare(c, 0, 0, -0.38, flash * 15)
}
