import { ease, trace, turn, unit, wash, type Pen } from '../arcs/ink'

// Keep each ember on the same trajectory across frames and refresh rates.
function random(i: number) {
  const value = Math.sin(i * 391.37 + 4.3) * 1791.61
  return value - Math.floor(value)
}

export function sparks(c: Pen, t: number, reach: number, count: number, spread = turn) {
  const alpha = c.globalAlpha
  for (let i = 0; i < count; i++) {
    const p = unit((t - random(i) * 0.21) * (1.04 + 0.63 * random(i + 54)))
    if (p <= 0 || p >= 1) continue
    const angle = (random(i + 102) - 0.5) * spread
    const r = reach * (0.32 + 0.68 * random(i + 23))
    const dx = Math.sin(angle) * r
    const dy = -Math.cos(angle) * r
    const s = ease(p)
    const tail = ease(p * (0.74 + 0.23 * random(i + 82)))
    const drop = p * p * reach * 0.32
    const x = dx * s
    const y = dy * s + drop
    const size = 0.13 + 0.52 * random(i + 205)
    c.globalAlpha = alpha * unit((1 - p) * 2.1)
    c.beginPath()
    c.moveTo(dx * tail, dy * tail + drop * 0.85)
    c.lineTo(x, y)
    trace(c, i % 4 === 0 ? '#591c0e' : '#e23d04', size)
    trace(c, '#ffe186', size * 0.46)
    if (i % 5 === 0) wash(c, x, y, size * 3.5, '#ff7b0077')
  }
  c.globalAlpha = alpha
}

export function cinders(c: Pen, time: number, width: number, height: number, count: number) {
  const alpha = c.globalAlpha
  for (let i = 0; i < count; i++) {
    const p = (time * (0.65 + random(i)) + random(i + 71)) % 1
    const x = width * ((random(i + 33) - 0.5) * (0.57 + p) + 0.06 * Math.sin(10 * p + i))
    const y = -height * p
    c.globalAlpha = alpha * Math.sin(p * Math.PI)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 0.9 * Math.cos(10 * p + i), y + 0.4 + 2.1 * random(i + 10))
    trace(c, i % 5 ? '#cb3606' : '#481d14', 0.22 + random(i + 36) * 0.52)
    if (i % 5) trace(c, '#ffc445', 0.23)
  }
  c.globalAlpha = alpha
}

export function chains(c: Pen, t: number, heat: number) {
  const snap = ease((t - 0.22) * 2.65)
  const steel = c.createLinearGradient(0, -4, 0, 4)
  steel.addColorStop(0, '#391e19')
  steel.addColorStop(0.25, '#fbe3b0')
  steel.addColorStop(0.42, '#866352')
  steel.addColorStop(0.64, '#361e1d')
  steel.addColorStop(1, '#de6922')
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.translate(37 * snap, snap * snap * 17)
    c.rotate((0.23 + side * 0.3) * snap)
    const alpha = c.globalAlpha * (1 - snap ** 4)
    for (let i = 0; i < 6; i++) {
      c.globalAlpha = alpha * unit((45 - 37 * snap - i * 8.5) / 12)
      const y = i * i * (0.06 - 0.31 * snap)
      c.beginPath()
      c.ellipse(i * 8.5 + 4, y, 5.94, i % 2 ? 0.92 : 2.78, -0.05 * i * snap, 0, turn)
      trace(c, '#301619', 2.42)
      c.strokeStyle = steel
      c.lineWidth = 1.66
      c.stroke()
      c.save()
      c.globalAlpha *= heat * unit(1.35 - i * 0.42)
      trace(c, '#ff4805', 2.14)
      trace(c, '#ffeb87', 0.92)
      c.restore()
    }
    c.restore()
  }
}
