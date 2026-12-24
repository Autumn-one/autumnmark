import { coordinates, dot, ease, fill, focus, glint, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'
import { leaf } from './shinobi'

function splash(c: Pen, t: number, radius: number) {
  const p = ease(t)
  for (const r of [radius, radius * 0.67]) {
    oval(c, 0, 0, r * p, r * 0.22 * p, '#237e8a', 1.5)
    oval(c, 0, 1, r * p, r * 0.22 * p, '#ecffec', 0.8)
  }
  for (let i = -4; i <= 4; i++) {
    dot(c, i * p * 5, -4 * t * (1 - t) * (15 + 8 * Math.cos(i * 3)), 2.2 * (1 - t), '#41969e')
  }
}

function stone(c: Pen, x: number, y: number, spin: number) {
  c.save()
  c.translate(x, y)
  c.rotate(turn * spin)
  fill(c, '#693e26', 'M-7 1Q-3 -6 5 -3Q11 2 3 4Q-9 6 -7 1')
  stroke(c, '#e2b474', 1.2, 'M-4 0Q0 -3 4 -2')
  c.restore()
}

export function ripple(c: Pen, f: Frame) {
  const { t, kind, slot, step } = f
  if (kind !== 'scene') {
    focus(c, f)
    if (kind === 'context') {
      for (let j = 0; j < 3; j++) oval(c, 0, 12, 18 + j * 9 + t * 6, 6 + j * 3, '#49858e', 1.6)
      leaf(c, 7 * Math.cos(t * 6), 3 + t * 9, t * 2, 1.5, '#d2622b')
      return
    }
    if (kind === 'double') {
      for (let j = 0; j < 3; j++) {
        const p = unit(2 * t - 0.5 * j)
        if (!p) continue
        c.save()
        c.translate(j * 24 - 24, 13 - j * 6)
        splash(c, p, 21)
        c.restore()
      }
      stone(c, 65 * t - 33, 10 - 32 * Math.abs(Math.sin(t * Math.PI * 3)), t * 2)
      return
    }
    if (kind === 'hover') {
      stone(c, 0, -18 * Math.sin(t * Math.PI), t)
      return
    }
    c.translate(0, 15)
    const landing = kind === 'save' ? 0 : 0.2
    if (t < landing) stone(c, -23 + 115 * t, -27 + t * t * 675, t)
    else splash(c, (t - landing) / (1 - landing), 41)
    if (kind === 'reward') leaf(c, 11, -21 + 21 * t, t * 3, 1, '#d7612b')
    return
  }
  coordinates(c, f)
  const span = f.width * 100 / f.height
  c.translate(span * 0.5, 78)
  if (slot >= 3) {
    if (slot === 3) {
      c.translate(0, -47)
      wash(c, 0, 0, 35, '#ffc064')
      for (let i = 0; i < 12; i++) {
        c.rotate(turn / 12)
        stroke(c, '#fff2ba', 1.6, 'M0 -10V-32')
      }
      c.translate(0, 47)
      splash(c, t, span * 0.35)
    } else {
      const count = f.full ? 16 : 9
      for (let i = 0; i < count; i++) {
        const p = (i * 0.27 + t) % 1
        const x = span * 0.38 * Math.sin(i * 5 + p)
        if (slot === 4) leaf(c, x, -70 * p, -4 * p, 0.72, '#558333')
        else leaf(c, x, -76 + p * 95, t * 7 + i, 0.78, i % 2 ? '#de5621' : '#fab535')
      }
    }
    return
  }
  const hops = step + 1
  const phase = unit(t * 1.25) * hops
  const stride = span * 0.24
  if (slot === 2) c.scale(-1, 1)
  c.translate(-1.5 * stride, 0)
  for (let i = 1; i <= phase; i++) {
    c.save()
    c.translate(stride * i, 0)
    splash(c, unit(t - 0.8 * i / hops) * 1.25, 36)
    c.restore()
  }
  if (phase < hops) {
    c.save()
    c.globalAlpha *= 0.64
    c.setLineDash([2, 3])
    c.beginPath()
    for (let i = 0; i <= 36; i++) {
      const p = phase * i / 36
      c.lineTo(p * stride, -36 * Math.abs(Math.sin(p * Math.PI)) * (1 - p * 0.15))
    }
    trace(c, '#367c7b', 1.2)
    c.restore()
    stone(c, phase * stride, -36 * Math.abs(Math.sin(phase * Math.PI)) * (1 - phase * 0.15), phase)
  }
}

function bond(c: Pen, t: number, distance: number, side: number, color: string) {
  const x = distance * side
  const y = 7 * Math.sin(t * turn) * side
  wash(c, x, y, 25, color)
  glint(c, x, y, 10, '#fffad0')
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(x + 17 * side, y - 18, x + 39 * side, y)
  trace(c, color, 2.4)
}

export function lights(c: Pen, f: Frame) {
  const { kind, t, slot, side, step } = f
  const scene = kind === 'scene'
  const span = f.width * 100 / f.height
  coordinates(c, f)
  if (kind === 'hover') {
    const x = Math.cos(t * turn) * 16
    glint(c, x, -9, 10, '#ffb55d')
    glint(c, -x, 9, 10, '#84c4ff')
    return
  }
  if (kind === 'context') {
    c.rotate(-0.19 + Math.sin(t * 5) * 0.2)
    stroke(c, '#ffbd71', 3, 'M0 0C-50 -54 -50 54 0 0C50 -54 50 54 0 0L-17 32')
    stroke(c, '#80c7ff', 3, 'M0 0C50 54 50 -54 0 0L17 32')
    glint(c, 0, 0, 11, '#fffecc')
    return
  }
  if (kind === 'double') {
    const r = 31 * ease(2 * t)
    c.rotate(t * turn)
    for (const color of ['#ffb660', '#8ed6ff']) {
      c.rotate(Math.PI)
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI)
      trace(c, color, 3)
      wash(c, r, 0, 17, color)
      glint(c, r, 0, 8, '#fff5c0')
      leaf(c, 13, 0, t * 4, 0.86, color)
    }
    return
  }
  if (scene) c.translate(span / 2, 63)
  if (scene && slot === 2) {
    const y = -13 - 23 * ease(t * 2)
    wash(c, 0, y, 34, '#99d6ff')
    dot(c, 0, y, 15, '#dff8ff')
    for (let i = 1; i <= 5; i++) oval(c, 0, 4 * i, 12 + 7 * Math.cos(t * 9 + i), 1.3, '#bcedff')
    return
  }
  if (scene && slot === 3) {
    for (let i = 0; i < 9; i++) leaf(c, (t + i * 0.13 - 1) * span, 26 * Math.sin(i + t * 4) - 10, i + t * 5, 0.95, '#ffb14d')
    return
  }
  if (scene && slot === 4) {
    c.translate(0, -12)
    c.rotate(0.41 * (1 - ease(2 * t)))
    fill(c, '#223561', 'M-77 -16Q-46 -6 0 -18Q33 -25 77 -8V20Q43 7 0 14Q-45 20 -77 9Z')
    fill(c, '#c9deec', 'M-26 -14H26V12H-26Z')
    stroke(c, '#354966', 2, 'M-16 8L14 -10')
    glint(c, 47 * t - 24, -8, 8, '#fff1a9')
    return
  }
  const distance = scene ? span * 0.39 : 30
  const joined = !scene || step > 0
  const approach = joined ? 1 - ease(1.32 * t) : 1 - t * 0.28
  for (const bank of [-1, 1]) {
    if (!joined && bank !== side) continue
    const color = bank < 0 ? '#ffae54' : slot === 5 ? '#cb8dff' : '#85caff'
    bond(c, t, distance * approach, bank, color)
    if (scene && slot === 5) {
      for (let i = 1; i <= 3; i++) oval(c, bank * distance * approach, -8, i * 8, i * 11, color)
    }
  }
  if (joined && t > 0.36) oval(c, 0, 0, ease((t - 0.36) * 1.6) * distance, 10 * t, '#ffedaf', 1.4)
  if (step === 2) {
    const p = unit(t * 1.5)
    stone(c, distance * (1 - p), -37 * Math.abs(Math.sin(turn * p)), p)
  }
}

export function clash(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'context') {
    c.rotate(0.35)
    for (const color of ['#91ddff', '#ff863c']) {
      c.rotate(Math.PI)
      c.save()
      c.translate(7 * ease(3 * t), 0)
      fill(c, color, 'M0 -32A32 32 0 0 1 0 32L5 11L-4 -1L3 -13Z')
      c.restore()
    }
    return
  }
  if (kind === 'double') {
    for (let i = 0; i < 10; i++) {
      c.rotate(turn / 10)
      c.save()
      const k = ease(t * 3 - (i % 3) * 0.23)
      c.scale(k, k)
      stroke(c, i % 2 ? '#ff852d' : '#67cbff', 2.7, 'M0 0L6 -15L-3 -20L4 -33L2 -45')
      c.restore()
    }
    glint(c, 0, 0, 22 * Math.sin(t * Math.PI), '#fff7dc')
    return
  }
  c.rotate(-0.46)
  const gap = 32 * (1 - ease(3 * t))
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    const color = side === 1 ? '#4bcbff' : '#ff7537'
    wash(c, gap, 0, 23, color)
    for (let i = 0; i < (f.full ? 5 : 3); i++) {
      c.beginPath()
      for (let j = 0; j < 9; j++) c.lineTo(gap + j * 5, j * 2 * Math.sin(i * 4 + j * 19 + Math.floor(t * 10)))
      trace(c, color, 2.2)
      trace(c, '#fff9d8', 0.78)
    }
    c.restore()
  }
  const impact = unit((t - 0.18) * 2)
  glint(c, 0, 0, 22 * Math.sin(impact * Math.PI), '#fffce3')
  if (kind !== 'hover') oval(c, 0, 0, impact * 12, impact * 43, '#defaff', 1.6)
}
