import { ease, trace, turn, unit, wash, type Pen } from '../arcs/ink'
import type { Shape } from '../designs/motion'
import { burn, plasma } from './fire'

export const eruptionDuration = 3520

function ramp(t: number, start: number, end: number) {
  const u = unit((t - start) / (end - start))
  return u * u * (3 - 2 * u)
}

function seed(i: number) {
  const n = Math.sin(i * 47.39 + 12.7) * 9107.3
  return n - Math.floor(n)
}

function flare(c: Pen, x: number, y: number, span: number, thickness: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(span, thickness)
  wash(c, 0, 0, 1, color)
  c.restore()
}

// A spiral winds inward until impact. The tail follows the same orbit as its leading edge.
function gather(c: Pen, t: number, radius: number, angle: number) {
  c.save()
  const alpha = c.globalAlpha * (1 - ramp(t, 0.43, 0.56))
  for (let i = 0; i < 270; i++) {
    const p = (seed(i) + t * (1.7 + seed(i + 21) * 2.1)) % 1
    const arc = angle + i * 2.4 + p * 2.6
    const r = radius * 0.84 + (1 - p) * (110 + 205 * seed(i + 73))
    const length = (i % 12 ? 0.028 : 0.55) * (0.3 + seed(i + 61))
    const tilt = 0.5 + 0.53 * seed(i + 3)
    c.globalAlpha = alpha * Math.sin(p * Math.PI)
    c.beginPath()
    const steps = i % 12 ? 1 : 12
    for (let j = 0; j <= steps; j++) {
      const w = (length * j) / steps
      const x = (r + 82 * w) * Math.cos(arc - w)
      const y = (r + 82 * w) * Math.sin(arc - w) * tilt
      if (!j) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    if (i % 12 === 0) {
      trace(c, '#ff520042', 2.6)
      if (i % 36 === 0) {
        c.save()
        c.translate(r * Math.cos(arc), r * Math.sin(arc) * tilt)
        c.rotate(arc + 0.35)
        c.translate(0, -35)
        burn(c, 'jet', t * 2.4 + i, 28, 125, 0.86)
        c.restore()
      }
    }
    trace(c, i % 4 === 0 ? '#ffda79' : '#ff6415', 0.24 + 0.75 * seed(i + 14))
  }
  c.restore()
}

function solarWind(c: Pen, t: number, phase: number) {
  c.save()
  c.rotate(-0.2)
  c.scale(1, 0.43)
  c.rotate(phase)
  const span = 525 - 197 * ramp(t, 0.1, 0.5)
  burn(c, 'ring', t * 2, span, span, 0.71 + 0.2 * t)
  c.restore()
}

function debris(c: Pen, t: number, reach: number) {
  const alpha = c.globalAlpha
  for (let i = 0; i < 236; i++) {
    const p = unit((t - seed(i) * 0.16) * (0.98 + seed(i + 31) * 0.8))
    if (p === 0 || p === 1) continue
    const angle = i * 2.4
    const r = (0.19 + 0.97 * seed(i + 71)) * reach
    const dx = Math.cos(angle) * r
    const dy = (Math.sin(angle) * 0.67 - 0.31) * r
    const x = ease(p) * dx
    const y = ease(p) * dy + 240 * p * p
    c.globalAlpha = alpha * (1 - ramp(p, 0.53, 1))
    if (i % 6 === 0) {
      const size = 1.2 + 4.5 * seed(i + 25)
      c.save()
      c.translate(x, y)
      c.rotate(angle + p * 6)
      c.beginPath()
      c.moveTo(-size, 0)
      c.lineTo(0, -size * 0.43)
      c.lineTo(size * 1.4, 0)
      c.lineTo(size * 0.3, size * 0.76)
      c.fillStyle = '#220e0a'
      c.fill()
      trace(c, '#f74e0a', 0.42)
      c.restore()
    } else {
      const tail = ease(p * (0.6 + 0.35 * seed(i + 81)))
      c.beginPath()
      c.moveTo(tail * dx, tail * dy + 215 * p * p)
      c.lineTo(x, y)
      trace(c, '#fa3c0691', 1.2)
      trace(c, i % 3 === 0 ? '#fff9bb' : '#ff9a1c', 0.49)
    }
  }
  c.globalAlpha = alpha
}

function impact(c: Pen, p: number, reach: number) {
  const flash = (1 - unit(p * 5.8)) ** 2
  const growth = ease(p * 1.82)
  const radius = 62 + (reach - 62) * growth
  if (p < 0.72) {
    c.save()
    c.globalAlpha *= 1 - ramp(p, 0.42, 0.72)
    c.translate(0, -36 * p)
    c.scale(0.72 + 2.7 * growth, 0.66 + 1.22 * growth)
    plasma(c, 2 + p, 0, p * 1.13)
    c.restore()
  }
  c.save()
  c.globalAlpha *= 1 - ramp(p, 0.27, 0.78)
  c.scale(1, 0.26)
  c.rotate(p * 0.75)
  burn(c, 'ring', p * 1.6, radius * 2.96, radius * 2.96, 1.12 - 0.86 * p)
  c.restore()
  c.save()
  c.globalAlpha *= 1 - ramp(p, 0.22, 0.58)
  c.beginPath()
  c.ellipse(0, 0, radius, radius * 0.24, 0, 0, turn)
  trace(c, '#ff5d0c50', 5)
  trace(c, '#ffd474', 0.9)
  c.restore()
  debris(c, p, reach * 1.25)
  c.globalAlpha *= 1 - ramp(p, 0.21, 0.68)
  flare(c, 0, 0, reach * 1.3, 4 + 38 * flash, '#ff9e23d9')
  flare(c, 0, 0, reach, 0.9 + 9 * flash, '#fffdd7')
  if (flash > 0) wash(c, 0, 0, 398 * flash, '#fffde5')
}

export const fallingSun: Shape = (c, { t, a, i, power, viewport }) => {
  const spin = i || 1
  const { width, height, x, y, scale } = viewport ?? {
    width: 160,
    height: 100,
    x: 80,
    y: 50,
    scale: 0.26
  }
  const reach = Math.max(280, (width / scale) * 0.64)
  const grow = ramp(t, 0.01, 0.39)
  const compress = ramp(t, 0.436, 0.524)
  const fall = unit((t - 0.53) / 0.095) ** 2
  const p = unit((t - 0.625) / 0.375)
  const radius = (0.09 + grow * 0.91) * (1 - compress * 0.23 + fall * 0.09)
  const alpha = c.globalAlpha
  const dark = ramp(t, 0, 0.21) * (1 - ramp(t, 0.71, 0.99))
  const centerX = Math.min(width - 133 * scale, Math.max(133 * scale, x))
  const centerY = Math.min(height - 149 * scale, Math.max(199 * scale, y))
  const lift = 53 * grow + 9 * compress
  const altitude = (1 - fall) * lift - fall * 48
  const originX = x + (centerX - x) * ease(t / 0.3)
  const originY = y + (centerY - y) * ease(t / 0.3) - altitude
  c.translate(originX - x, originY - y)
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, 310 * scale)
  shade.addColorStop(0, '#9e2804')
  shade.addColorStop(0.43, '#571203')
  shade.addColorStop(1, '#10090d')
  c.globalAlpha = alpha * dark * (0.51 + 0.46 * power)
  c.fillStyle = shade
  c.fillRect(-originX, -originY, width, height)
  c.globalAlpha = alpha
  c.scale(scale * spin, scale)
  const phase = spin * a + 7.2 * t
  if (p > 0) {
    const shake = 6 * power * (1 - unit(p * 4)) ** 2
    c.translate(shake * Math.sin(p * 149), shake * Math.sin(p * 212))
    impact(c, p, reach)
    return
  }
  wash(c, 0, 0, radius * 257, '#ff7000e0')
  flare(c, 0, 48 + altitude, 206 * grow + 8, 8 + 12 * fall, '#ff6c0be0')
  gather(c, t, 100 * radius, phase)
  c.save()
  c.scale(radius, radius * (1 + 0.52 * fall))
  c.rotate(phase * 0.48)
  plasma(c, t * 2.4, compress, 0)
  c.restore()
  if (t < 0.53) {
    c.save()
    c.globalAlpha *= ramp(t, 0, 0.1) * (1 - ramp(t, 0.33, 0.53))
    solarWind(c, t, phase)
    c.restore()
  }
  flare(c, 0, 0, 346 * radius, 1 + compress * 2, '#fffbbf75')
}
