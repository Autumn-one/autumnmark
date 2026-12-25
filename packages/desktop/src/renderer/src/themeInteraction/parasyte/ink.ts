import { dot, fill, stroke, trace, unit, type Pen } from '../arcs/ink'

export const rust = '#b8422d'
export const teal = '#146368'
export const ivory = '#fff1c8'
const umber = '#652f26'

export function cell(c: Pen, x: number, y: number, r: number, phase: number, color: string) {
  const stretch = 1 + 0.23 * Math.sin(phase)
  c.beginPath()
  c.ellipse(x, y, r * stretch, r / stretch, phase, 0, 2 * Math.PI)
  c.fillStyle = color + '50'
  c.fill()
  trace(c, color, 0.8)
  dot(c, x + r * 0.23, y, r * 0.34, color)
  dot(c, x - r * 0.4, y - r * 0.4, r * 0.14, ivory)
}

export function nerve(c: Pen, angle: number, length: number, growth: number, phase: number, color: string) {
  c.save()
  c.rotate(angle)
  const tip = length * growth
  const y = (x: number) => Math.sin(x / length * 7 + phase) * Math.sin(x / length * Math.PI) * length * 0.11
  c.beginPath()
  c.moveTo(0, 0)
  for (let x = 1; x < tip; x += 2) c.lineTo(x, y(x))
  c.lineTo(tip, y(tip))
  trace(c, color, 1.3)
  for (const fraction of [0.31, 0.58, 0.74]) {
    if (growth <= fraction) break
    const x = length * fraction
    const branch = unit((growth - fraction) * 4) * length / 86
    c.save()
    c.translate(x, y(x))
    c.scale(branch, fraction === 0.58 ? -branch : branch)
    fill(c, color, 'M0 0Q4 -13 13 -12T27 -19Q22 -10 13 -10T0 0')
    stroke(c, color, 1.2, 'M9 -11Q16 -17 14 -24')
    c.restore()
  }
  dot(c, tip, y(tip), 1.75, color)
  dot(c, tip, y(tip), 0.85, ivory)
  c.restore()
}

export function membrane(c: Pen, angle: number, scale: number, phase: number, color: string) {
  c.save()
  c.rotate(angle)
  c.scale(scale, scale)
  const h = 12 + 4 * Math.sin(phase)
  const edge = 'M-40 0Q-5 ' + (-2 * h) + ' 40 0'
  fill(c, color + '28', edge + 'Q9 ' + (2 * h) + ' -40 0Z')
  stroke(c, color, 1.1, edge + 'Q9 ' + (2 * h) + ' -40 0Z')
  fill(c, color, edge + 'Q-9 ' + -h + ' -40 0Z')
  cell(c, 0, 0, h * 0.73, phase, color)
  c.restore()
}

export function blade(c: Pen, angle: number, length: number) {
  c.save()
  c.rotate(angle)
  c.scale(length / 160, length / 160)
  const steel = c.createLinearGradient(0, -55, 12, 11)
  steel.addColorStop(0, ivory)
  steel.addColorStop(0.29, '#627e87')
  steel.addColorStop(0.48, '#fff9ec')
  steel.addColorStop(0.62, '#adc0be')
  steel.addColorStop(0.74, '#f5a789')
  steel.addColorStop(1, rust)
  const shape = new Path2D('M-9 4C13 -3 34 -9 50 -28Q81 -61 154 -48Q106 -43 89 -28L70 -30C64 -9 27 -7 12 2L-8 10Z')
  c.fillStyle = steel
  c.fill(shape)
  c.strokeStyle = umber
  c.lineWidth = 1.4
  c.stroke(shape)
  fill(c, '#fffceb', 'M-8 9C28 -12 56 -10 67 -33L88 -31Q111 -47 154 -48Q106 -44 90 -27L71 -29C54 -6 32 -9 -8 9Z')
  stroke(c, umber, 0.95, 'M0 6Q25 -2 52 -20M25 -4Q41 -16 45 -23M72 -35Q82 -44 106 -46')
  fill(c, rust, 'M-24 17Q-2 13 13 1Q25 -13 39 -19Q20 -15 10 -4Q4 7 -24 17')
  c.restore()
}

export function spore(c: Pen, x: number, y: number, angle: number, size: number, phase: number, color: string) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  stroke(c, color, 1.3, 'M0 0C1 9 -12 17 -7 23Q-5 26 -8 28')
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.rotate(0.16 * Math.sin(phase) + side * 0.28)
    const wing = 'M0 0Q18 -29 27 -18C34 -8 11 -10 0 0Z'
    fill(c, color + '3b', wing)
    stroke(c, color, 1.4, wing)
    stroke(c, color, 0.9, 'M0 0Q15 -15 27 -16M13 -10L14 -15M17 -12L23 -10M21 -14L20 -20M8 -7L13 -7')
    c.restore()
  }
  dot(c, 0, 0, 3.3, color)
  c.restore()
}
