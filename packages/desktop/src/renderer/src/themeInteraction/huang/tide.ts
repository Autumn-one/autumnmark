import { stroke, unit, type Pen } from '../arcs/ink'
import type { Shape } from '../designs/motion'
import { blue, brush, gold, ivory, seeded } from './brush'

const { sin, cos, exp, min, max } = Math
const feather = 'M-12 44Q-20 29-16 8L-9 17Q-17 5-13-6L-7 0Q-15-13 27-55Q18-27 16-15L8-4L15-10Q14 2 1 13L10 8Q8 25-12 44'
const wrap = (n: number) => n - Math.floor(n)

function plume(c: Pen, size: number, tilt: number, color: string) {
  c.save()
  c.rotate(tilt)
  c.scale(size / 100, size / 100)
  const gradient = c.createLinearGradient(-18, 0, 17, 6)
  gradient.addColorStop(0, color + '66')
  gradient.addColorStop(0.42, ivory)
  gradient.addColorStop(0.64, color)
  gradient.addColorStop(1, color + '55')
  c.fillStyle = gradient
  c.fill(new Path2D(feather))
  stroke(c, ivory, 1.8, 'M-13 65Q-10-14 23-49')
  c.restore()
}

function current(c: Pen, width: number, height: number, margin: number, phase: number, power: number, color: string, full: boolean) {
  const length = width * 0.68
  const peak = min(height * 0.43, 320) * power
  // The tall wave breaks in the gutter. Only the faint tail reaches the last line of text.
  const shade = c.createLinearGradient(0, 0, length, 0)
  shade.addColorStop(0, color)
  shade.addColorStop(min(0.4, margin / length), color + '1c')
  shade.addColorStop(0.55, color + '08')
  shade.addColorStop(1, color + '00')
  const count = full ? 17 : 9
  c.strokeStyle = shade
  for (let j = 0; j < count; j++) {
    const q = j / count
    const shift = 0.6 * q + 0.31 * sin(3.2 * q + phase)
    c.beginPath()
    for (let k = 0; k <= 52; k++) {
      const u = (k / 52) ** 2
      const x = length * u
      const rise = peak * exp(-x / max(20, margin * 0.66)) * (0.68 + 0.18 * sin(8 * u + phase + 1.7 * shift) + 0.49 * shift)
      const ripple = 14 * sin(15 * u - phase + shift * 4) + 7 * cos(8 * u + phase + q * 2)
      c.lineTo(x, height - 18 - rise - power * ripple - q * 9)
    }
    c.save()
    c.globalAlpha *= 0.3
    c.lineWidth = 0.75
    c.stroke()
    c.restore()
    if (j === 3 || j === count - 2) {
      c.lineWidth = 1.4
      c.stroke()
      c.save()
      c.lineWidth = 9
      c.globalAlpha *= 0.13
      c.stroke()
      c.restore()
    }
  }
}

export const drawTide: Shape = (c, { viewport, a, i, t, power }) => {
  const { width, height, scale, x, y, margin = 86 } = viewport ?? { width: 960, height: 460, scale: 1, x: 948, y: 230 }
  const edge = min(margin, width * 0.2)
  const color = i < 0 ? blue : gold
  const full = scale === 1
  const strength = (0.72 + 0.28 * power) * unit(t * 1.75)
  const { disc, mark, layer } = brush(c, t)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const side of [1, -1]) {
    c.save()
    if (side < 0) {
      c.translate(width, 0)
      c.scale(-1, 1)
    }
    const phase = a + side * 0.89
    const stream = (p: number, q: number) => edge * (
      0.36 + 0.24 * sin(p * 7 + phase + q * 0.6) + 0.09 * sin(p * 12 - phase) + q * 0.18
    )
    current(c, width, height, edge, phase, strength * 0.68, i < 0 ? gold : blue, full)
    current(c, width, height, edge, phase, strength, color, full)
    c.strokeStyle = color
    for (let j = 0; j < (full ? 10 : 6); j++) {
      c.beginPath()
      for (let k = 0; k <= 56; k++) {
        const p = k / 56
        c.lineTo(stream(p, j / 10) + 0.1 * edge * sin(p * 6 + j * 0.42 + phase), p * height)
      }
      c.lineWidth = j === 3 ? 1.1 : 0.65
      layer(j === 3 ? 0.58 : 0.22, () => c.stroke())
    }
    for (let k = 0; k < (full ? 148 : 68); k++) {
      const p = wrap(seeded(k) - a * (0.046 + seeded(k + 89) * 0.025))
      const q = seeded(k + 366)
      const px = stream(p, q) + (q - 0.5) * edge * 0.59
      const py = p * height
      const alpha = strength * (0.55 + 0.45 * sin(k + 2 * a))
      if (k % 13 === 0) {
        disc(px, py, 12, color, alpha * 0.65)
        mark(px, py, 3.5, ivory, alpha)
      } else {
        mark(px, py, 0.55 + seeded(k + 38) * 1.3, color, alpha)
      }
    }
    const count = full ? 4 : 2
    for (let j = 0; j < count; j++) {
      const p = wrap((j + 0.5) / count + side * 0.066 - a * 0.095)
      const size = min(43, edge * 0.55) * (1 - 0.1 * j)
      c.save()
      c.translate(edge * (0.46 + 0.21 * sin(phase * 0.79 + 5 * j)), p * height)
      c.globalAlpha *= min(1, p * 8, (1 - p) * 8)
      disc(0, 0, size * 0.63, color, 0.45)
      plume(c, size, 0.61 * sin(phase + j) - 0.42, color)
      c.restore()
    }
    c.restore()
  }
  disc(x, y, 36, color, 0.75)
  for (let k = 0; k < 36; k++) {
    const f = wrap(seeded(k) + Math.abs(a) * 0.17)
    const px = x + cos(k + f * 3) * 12 * (1 + f)
    mark(px, y - i * f * (84 + power * 84), 1.2 + seeded(k + 9) * 2, k % 3 ? color : ivory, 1 - f)
  }
  c.restore()
}
