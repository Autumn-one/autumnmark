import { dot, ease, fill, stroke, trace, turn, unit, wash, type Pen } from '../arcs/ink'
import type { Design, Phase } from '../designs/motion'
import { art, current, flare, iris, maple, mint, red, ripples, slash } from './ink'

export const duration = {
  charge: 1100, release: 1450, circle: 2200, middle: 1080, combo: 1400,
  wheel: 460, arrival: 360, departure: 410, flick: 460, dwell: 1850
}
export const radius: Partial<Record<keyof typeof duration, number>> = {
  charge: 285, dwell: 152, arrival: 194, departure: 184, flick: 505
}

function view(f: Phase) {
  return f.viewport ?? { x: 480, y: 270, width: 960, height: 540, scale: 1 }
}

function vortex(c: Pen, r: number, angle: number, inward: boolean) {
  c.save()
  c.rotate(angle)
  c.scale(r / 100, r / 100)
  for (let j = 0; j < 4; j++) {
    c.rotate(turn / 4)
    fill(c, '#090508', 'M-96 8Q-119 -84 -5 -119Q-96 -69 -96 8')
    fill(c, red, 'M-99 8Q-132 -86 15 -125Q-113 -80 -99 8')
    stroke(c, '#ff9181', 0.65, 'M-104 -18Q-112 -81 -27 -112')
    flare(c, -92, -57, 7, red)
    for (let k = 0; k < 12; k++) {
      const t = (Math.abs(angle) * 0.7 + k * 0.179) % 1
      const d = 84 + (inward ? 1 - t : t) * (38 + k * 2)
      c.save()
      c.rotate(k * 1.23)
      c.globalAlpha *= Math.sin(t * Math.PI)
      fill(c, k % 4 ? red : '#ffc8ae', 'M' + d + ' 0l-16 4 12 -5Z')
      c.restore()
    }
  }
  c.restore()
}

function charge(c: Pen, f: Phase) {
  const { scale } = view(f)
  const r = (34 + 50 * ease(f.t)) * scale
  const a = f.a * 2.7 + f.t * 3
  wash(c, 0, 0, r * 2.4, '#150108e0')
  vortex(c, (155 - 46 * f.t + 6 * Math.sin(a)) * scale, a, true)
  iris(c, 0, 0, r, a, f.t < 0.26)
  flare(c, 0, 0, 14 + f.t * 28, red)
}

function release(c: Pen, f: Phase) {
  const { x, y, width, height, scale } = view(f)
  if (f.power < 1) {
    const t = unit(f.t * 1.9)
    c.globalAlpha *= 1 - t
    slash(c, 0, 0, (300 + 450 * f.power) * scale, -0.21, t)
    iris(c, 0, 0, (22 + 72 * f.power) * scale * (1 - t), t * 2)
    return
  }
  c.translate(width / 2 - x, height / 2 - y)
  const h = Math.min(width * 0.39, height * 0.69) * scale
  const w = h * 2.55
  const glow = Math.sin(f.t * Math.PI)
  c.fillStyle = '#10050a95'
  c.fillRect(-width / 2, -height / 2, width, height)
  c.rotate(-0.065)
  if (art.eye) c.drawImage(art.eye, -w / 2, -h / 2, w, h)
  else iris(c, 0, 0, h * 0.38, 0)
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(sign, sign)
    for (let i = 0; i < 33; i++) {
      const dx = w * (i / 32 - 0.5)
      const dy = h * (0.43 + 0.12 * Math.sin(i * 7.5))
      c.beginPath()
      c.moveTo(dx, dy)
      c.lineTo(dx * (1.2 + glow), dy + h * glow)
      c.lineTo(dx + 3 + i % 8, dy + 9)
      c.fillStyle = i % 7 ? '#f43232ac' : '#ffc5a9a1'
      c.fill()
    }
    flare(c, w * 0.48 * ease(f.t * 2), 0, 46 * glow, red)
    c.restore()
  }
}

function circle(c: Pen, f: Phase) {
  const { x, y, width, height, scale } = view(f)
  const radius = Math.min(width * 0.4, height * 0.4, 300, Math.max(160, f.power * 2.45)) * scale
  const inset = radius * 1.1
  const r = radius * (0.14 + 0.86 * ease(f.t * 4)) * (1 - 0.7 * ease((f.t - 0.86) * 7))
  const angle = (f.i || 1) * (ease(f.t * 2.4) * 3.1 + f.t * 1.65)
  c.translate(Math.max(inset, Math.min(width - inset, x)) - x, Math.max(inset, Math.min(height - inset, y)) - y)
  wash(c, 0, 0, r * 1.9, '#210109d9')
  vortex(c, r * 1.12, angle * 1.4, false)
  iris(c, 0, 0, r, angle, false, true)
  flare(c, 0, 0, r * 0.28, red)
  for (let i = 0; i < 10; i++) {
    const a = i * turn / 10 + angle
    const d = r * (1.18 + Math.sin(i * 3) * 0.13)
    maple(c, d * Math.cos(a), d * Math.sin(a), 5 + i, a + 1, '#fa5741')
  }
}

function needles(c: Pen, t: number, w: number, h: number) {
  const r = Math.min(w, h) * 0.22
  const color = '#70ff96'
  wash(c, 0, 0, 3 * r, '#0a633ccc')
  for (let i = 0; i < 8; i++) {
    c.rotate(turn / 8)
    c.beginPath()
    c.arc(0, 0, r * ease(4 * t), 0.04, 0.74)
    trace(c, color, 6)
    c.beginPath()
    c.arc(0, 0, r * 0.85, 0.1, 0.69)
    trace(c, '#dcffe3', 1.4)
  }
  for (let i = 0; i < 99; i++) {
    const p = unit((t - (i % 11) * 0.045) * 1.85)
    if (p === 0 || p === 1) continue
    c.save()
    c.rotate(i * 2.4)
    c.translate(r * (0.65 + p * (3.5 + Math.cos(i))), 0)
    c.scale(p * r * 0.016, 1)
    fill(c, color, 'M-103 0L0 -2L45 0L0 2Z')
    stroke(c, '#f4fff1', 1.2, 'M-78 0H45')
    c.restore()
  }
  flare(c, 0, 0, r * 0.78, color)
}

function middle(c: Pen, f: Phase) {
  const { x, y, width, height, scale } = view(f)
  if (f.i < 0) {
    c.translate(width / 2 - x, height / 2 - y)
    needles(c, f.t, width * scale, height * scale)
    return
  }
  c.translate(width / 2 - x, Math.max(height * 0.35, Math.min(height * 0.65, y)) - y)
  c.rotate(-0.122)
  const w = Math.min(width * 0.93, height * 2.1) * scale
  for (let i = 0; i < 3; i++) {
    const p = unit((f.t - i * 0.132) * 1.45)
    if (!p) continue
    const a = w * (0.3 * i - 0.29)
    const k = (0.6 + i * 0.19) * w
    const b = (i - 1) * k * 0.04
    c.save()
    c.globalAlpha *= Math.sin(p * Math.PI) ** 0.5
    ripples(c, a, b + k * 0.085, k * 0.21, p)
    slash(c, a, b, k * 0.68, -0.2, p)
    flare(c, a + k * 0.06, b - k * 0.06, k * 0.04, red)
    for (let j = 0; j < 26; j++) {
      const u = j / 25 - 0.5
      dot(c, a + k * u * 0.45 * p, b + k * (0.085 - 0.1 * Math.sin(p * Math.PI) * (1 + Math.cos(j * 7))), 1 + j % 3, mint)
    }
    c.restore()
  }
}

function combo(c: Pen, f: Phase) {
  const { width, height, scale, x, y } = view(f)
  if (f.power < 1) {
    c.scale(scale, scale)
    for (let i = 0; i < 3; i++) {
      const t = unit((f.t - i * 0.14) * 1.42)
      if (t === 0) continue
      slash(c, (i - 1) * 42, i * 29 - 18, 570, [-0.79, 0.96, -0.16][i], t)
    }
    return
  }
  c.translate(width / 2 - x, height * 0.42 - y)
  const reach = Math.min(width * 0.48, height * 0.8) * scale
  c.scale(reach / 400, reach / 400)
  c.rotate(0.26 - 0.67 * ease(f.t * 2))
  for (let i = 0; i < 44; i++) {
    const p = unit((f.t - i * 0.009) * 1.6)
    if (!p || p === 1) continue
    const a = 0.1 + 2.9 * p
    c.save()
    c.globalAlpha *= 1 - p * 0.7
    c.scale(1, 0.62)
    c.beginPath()
    c.arc(0, 0, 347 + 22 * Math.sin(i), Math.max(0, a - 0.88), a)
    trace(c, ['#e82b15', '#ff6824', '#ffc34b', '#fffcd0'][i % 4], 7 + i % 15)
    c.rotate(a)
    c.translate(348, 0)
    c.rotate(Math.sin(i) * 0.55)
    c.scale(0.4 + p, 0.6 + 0.55 * Math.cos(i))
    fill(c, '#ff902d', 'M-18 0Q55 -65 8 -192Q14 -81 -25 -22Z')
    maple(c, 38 + i % 7 * 13, -38, 9, a, '#ffc657')
    c.restore()
  }
}

export const shisui: Design = {
  charge, release, circle, middle, combo,
  flick(c, f) {
    c.scale(view(f).scale, view(f).scale)
    c.rotate(f.a)
    const d = ease(2 * f.t)
    ripples(c, -365, 15, 99, f.t)
    ripples(c, 0, 15, 138, f.t)
    stroke(c, red, 1.7, 'M-385 0H' + (60 * d))
    slash(c, -360 * (1 - d), 0, 284, -0.21, f.t)
    maple(c, -300 + d * 75, -32 * d, 14, d * 3)
  },
  stroke(c, f) {
    current(c, f.path ?? [{ x: -54, y: 27 }, { x: 14, y: -12 }, { x: 70, y: 5 }], f.a, true)
  },
  wheel(c, f) {
    const { width, height, x, y, scale } = view(f)
    c.translate(-x, -y)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side === 1 ? 35 : width - 35, height / 2)
      c.scale(scale, (f.i || 1) * side)
      const dy = height * (f.t - 0.5)
      slash(c, 0, dy, Math.min(height, 461), Math.PI / 2, f.t)
      for (let i = 0; i < 7; i++) maple(c, 16 * Math.sin(i * 4 + 3 * f.t), dy - i * 39, i + 3, i + f.t * 5)
      c.restore()
    }
  },
  dwell(c, f) {
    const { scale } = view(f)
    c.scale(scale, scale)
    ripples(c, 0, 0, 141, f.t)
    maple(c, 54, -6, 11, 0.4 + f.t)
    c.scale(1, -0.52)
    iris(c, 0, 0, 33 * ease(3 * f.t), f.t * 0.8)
  },
  arrival(c, f) {
    const { x, width, scale } = view(f)
    c.scale(x < width / 2 ? scale : -scale, scale)
    slash(c, 55, 0, 212, -0.33, f.t)
    maple(c, ease(f.t) * 135, -28, 13, 3 * f.t)
  },
  departure(c, f) {
    const s = view(f).scale
    c.scale(s, s)
    ripples(c, 0, 0, 158, f.t)
    maple(c, 0, 4 * f.t, 18 * (1 - f.t), -f.t)
  },
  selection(c, f) {
    c.fillStyle = '#b7253877'
    c.fillRect(-20, -10, 40, 20)
    stroke(c, '#ff7161', 1.4, 'M-20 9H20')
    if (f.firstInRow !== false) fill(c, red, 'M-20 10Q-20 -8 -9 -12L-17 -3Z')
    if (f.lastInRow !== false) {
      fill(c, red, 'M20 -10Q20 8 9 12L17 3Z')
      iris(c, 16, 10, 4, f.t * 1.6)
    }
  }
}
