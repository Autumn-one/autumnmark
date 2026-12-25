import { dot, ease, fill, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from '../arcs/ink'
import { blade, cell, ivory, membrane, nerve, rust, spore, teal } from './ink'

const gold = '#ffac71'
const ice = '#93ece2'

function seed(n: number) {
  const v = Math.sin(n * 182.23 + 31.3) * 8592.7
  return v - Math.floor(v)
}

export function drawSpores(c: Pen, slot: number, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  c.save()
  const scale = height / 300
  c.scale(scale, scale)
  const color = [gold, ice, '#ffd089', '#ff754a', '#ffd794'][slot - 1] ?? gold
  for (let i = 0; i < (full ? 9 : 5); i++) {
    const y = (seed(i + 51) + seconds * 0.027) % 1
    const x = 28 + 371 * seed(i * 3 + 1) + 29 * Math.sin(seconds * 0.72 + i * 4)
    c.globalAlpha = Math.sin(y * Math.PI) * (x < 340 && y > 0.18 && y < 0.78 ? 0.08 : 0.7)
    spore(c, x, y * 300, Math.sin(seconds * 0.8 + i), 0.18 + seed(i + 5) * 0.24, seconds + i, color)
  }
  c.globalAlpha = 0.6
  for (let i = 0; i < 3; i++) {
    const y = 260 + i * 24 + 9 * Math.sin(seconds + i)
    const x = 180 + i * 78
    c.beginPath()
    c.moveTo(0, y)
    c.quadraticCurveTo(x * 0.3, 253, x, 300)
    trace(c, color, 0.8)
    const t = (seconds * 0.145 + i * 0.31) % 1
    const px = x * (0.6 * t * (1 - t) + t * t)
    const py = y * (1 - t) ** 2 + 506 * t * (1 - t) + 300 * t * t
    wash(c, px, py, 11, color)
    dot(c, px, py, 1.5, ivory)
  }
  c.restore()
}

function pulse(c: Pen, width: number, t: number, cover: boolean) {
  const reach = ease(t * 2)
  const start = ease((t - 0.62) * 3)
  for (const side of [-1, 1]) {
    const color = cover ? (side > 0 ? ice : gold) : side > 0 ? teal : rust
    const y = (u: number) => Math.sin(u * 23) * Math.exp(-((u - 0.7) ** 2) * 28) * 11 * side
    c.beginPath()
    for (let u = start; u < reach; u += 0.008) c.lineTo((1 - u) * width * side / 2, y(u))
    const end = (1 - reach) * width * side / 2
    c.lineTo(end, y(reach))
    trace(c, color, cover ? 2 : 1.4)
    cell(c, end, y(reach), 3.8, 5 * t, color)
  }
  if (!cover) {
    membrane(c, -0.12, 0.56 * ease((t - 0.35) * 3), 4 * t, rust)
    return
  }
  const spread = ease((t - 0.32) * 2.8)
  if (!spread) return
  wash(c, 0, 0, 23 * spread, '#fff1c882')
  for (let i = 0; i < 10; i++) nerve(c, i * turn / 10 + t * 0.35, 109, spread, i + 2 * t, i % 2 ? ice : gold)
}

function cover(c: Pen, { slot, t, width, height, full }: Frame) {
  c.scale(width / 900, height / 300)
  c.lineCap = 'round'
  switch (slot) {
    case 2:
      for (let i = 0; i < (full ? 25 : 13); i++) {
        const y = (t * 1.2 + seed(i + 10)) % 1
        const x = 900 * seed(i * 7 + 4) + 51 * Math.sin(i + t * 5)
        spore(c, x, y * 300, Math.sin(t * 5 + i) * 0.65, 0.22 + seed(i + 31) * 0.55, t * 8 + i, ivory)
      }
      break
    case 3:
      c.translate(585, 277)
      for (let i = 0; i < 8; i++) {
        const left = i % 2 === 1
        const angle = (left ? Math.PI : 0) + (left ? 1 : -1) * (0.3 + i * 0.05 + 0.06 * Math.sin(t * 3 + i))
        nerve(c, angle, 125 + seed(i) * 132, ease(t * 1.6), i * 0.3 + t, i % 3 ? ivory : gold)
      }
      wash(c, 0, 0, 60, '#ffac7199')
      break
    case 4:
      for (let i = 0; i < 3; i++) {
        const u = unit((t - i * 0.135) * 2)
        if (u <= 0 || u >= 1) continue
        c.save()
        c.globalAlpha *= Math.sin(Math.PI * u) ** 0.55
        c.translate(i === 1 ? 918 : 270 - i * 62, i === 1 ? 264 : 303)
        blade(c, [-0.1, 3.72, 0.15][i], 400 * (ease(u * 2) - ease((u - 0.63) * 3)))
        c.restore()
      }
      break
    case 5:
      c.translate(522, 177)
      wash(c, 0, 0, 108, '#ffac7180')
      for (let i = 0; i < 16; i++) {
        const x = (seed(i + 81) - 0.5) * 468 * ease(t * 2)
        const y = -t * 126 * seed(i + 25)
        wash(c, x, y, 8, '#fff1c8b0')
        dot(c, x, y, 1.4, ivory)
      }
      for (let i = 0; i < 3; i++) oval(c, 0, 0, 70 * ease(t * 2) + 10 + i * 20, 2.3, ivory, 0.7)
      break
    default:
      c.translate(450, 262)
      pulse(c, 900, t, true)
  }
}

export function symbiosis(c: Pen, f: Frame) {
  if (f.kind === 'scene') {
    cover(c, f)
    return
  }
  c.translate(f.width / 2, f.height / 2)
  if (f.kind === 'save') {
    pulse(c, Math.min(f.width * 0.84, 460), f.t, false)
    return
  }
  const scale = f.full ? 1 : 0.69
  c.scale(scale, scale)
  const growth = ease(f.t * 3)
  if (f.kind === 'reward') {
    c.rotate(-0.13)
    c.scale(growth, growth)
    const mark = 'M-25 2Q-15 -3 -6 7Q8 -12 34 -21Q11 -6 -5 19Q-16 7 -25 2'
    fill(c, '#e07c55', mark)
    stroke(c, '#652f26', 0.9, mark)
    c.translate(-7, 12)
    for (const angle of [2.65, 0.45]) nerve(c, angle, 28, growth, f.t, rust)
  } else if (f.kind === 'context') {
    membrane(c, -0.25, growth, 6 * f.t, teal)
  } else {
    const n = f.kind === 'double' ? 4 : 2
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? rust : teal
      c.save()
      c.rotate(i * turn / n + 0.25)
      c.translate(4 + 18 * growth, 0)
      nerve(c, 0, 31, growth, f.t * 4 + i, color)
      cell(c, 0, 0, 9 * growth, f.t * 3 + i, color)
      c.restore()
    }
  }
}

export type WritingEffect = 'nerve' | 'milestone' | 'type'

export function writing(c: Pen, kind: WritingEffect, t: number, width: number, height: number, full: boolean) {
  c.translate(0, height / 2)
  if (kind === 'nerve') {
    const head = width * ease(t * 1.12)
    const tail = Math.max(0, head - 148 * (1 - t * 0.52))
    for (const side of [-1, 1]) {
      c.beginPath()
      for (let x = tail; x <= head; x++) {
        const amplitude = Math.sin(Math.PI * (x - tail) / Math.max(1, head - tail)) * Math.sin(t * Math.PI)
        c.lineTo(x, Math.sin((x - head) * 0.105) * amplitude * side * (full ? 2.3 : 1.1))
      }
      trace(c, side === 1 ? rust : teal, 1.2)
    }
    cell(c, head, 0, 2.2, t * 6, rust)
    return
  }
  c.translate(width / 2, 0)
  if (kind === 'type') {
    nerve(c, 0.12, 29, ease(t * 3), t * 2, rust)
    return
  }
  const radius = width * 0.37 * ease(t * 2)
  const count = full ? 13 : 8
  for (let i = 0; i < count; i++) {
    const a = i * turn / count
    spore(c, radius * Math.cos(a), radius * Math.sin(a), a + Math.PI / 2, 0.53, t + i, i % 2 ? rust : teal)
  }
}
