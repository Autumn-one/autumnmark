import { coordinates, dot, ease, fill, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function imperialSeal(c: Pen, t: number) {
  c.rotate(-0.12)
  const size = 1.65 - ease(t / 0.35) * 0.75
  c.scale(size, size)
  c.fillStyle = '#a93320'
  c.fillRect(-24, -24, 48, 48)
  c.strokeStyle = '#ffe4a1'
  c.lineWidth = 1.5
  c.strokeRect(-22, -22, 44, 44)
  c.fillStyle = '#fff1c5'
  c.font = 'bold 34px KaiTi, serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('荒', 0, 1)
}

function willow(c: Pen, t: number, reverse: boolean) {
  c.translate(reverse ? 292 : 102, 0)
  if (reverse) c.scale(-1, 1)
  c.rotate(0.1 * Math.sin(t * turn))
  const length = 140 * ease(t)
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(length * 0.35, 3, length, length * 0.48)
  trace(c, '#baecab', 1.5)
  for (let i = 0; i < 12; i++) {
    const x = i * 11
    if (x >= length) break
    c.save()
    c.translate(x, x * x * 0.48 / length)
    c.rotate(0.5 * Math.sin(t * 7 + i) - 0.3)
    c.scale(1, ease((length - x) / 32))
    fill(c, i % 2 ? '#95e296' : '#e0ffad', 'M0 0Q-7 8 1 27Q2 7 0 0')
    c.restore()
  }
}

function dragonCurrent(c: Pen, t: number, full: boolean) {
  // The two ribbons follow opposite sides of the same S-curve.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 38; i++) {
      const p = t * 1.42 - i / 87
      if (p <= 0 || p >= 1) continue
      const x = 38 + 250 * p
      const y = 56 + side * 30 * Math.sin(p * turn + 0.35)
      const r = 7 * (1 - i / 38)
      c.save()
      c.translate(x, y)
      c.rotate(side * 0.69 * Math.cos(p * turn + 0.35))
      c.scale(r, r)
      c.globalAlpha *= 1 - i / 38
      fill(c, side > 0 ? '#ff8b29' : '#eab44e', 'M1 0L-1 -1L-0.3 0L-1 1Z')
      dot(c, 0, 0, 0.25, '#fffbc7')
      if (i === 0) {
        stroke(c, '#ffe895', 0.33, 'M1 0Q0 -2 -4 -1M0 0Q-2 2 -3 1')
        if (full) wash(c, 0, 0, 4, '#ffb834')
      }
      c.restore()
    }
  }
}

export function dragonSeal(c: Pen, f: Frame) {
  const { kind, slot, t, full } = f
  const { x, y } = coordinates(c, f)
  if (kind === 'context') {
    c.rotate(-0.6)
    c.scale(0.51, 0.64)
    c.translate(-174, -37)
    willow(c, t, false)
    return
  }
  if (kind === 'double') {
    c.save()
    c.scale(0.58, 0.58)
    imperialSeal(c, t)
    c.restore()
    c.rotate(t * 1.4)
    for (let i = 0; i < 7; i++) {
      c.rotate(turn / 7)
      const d = 34 * ease(t * 2.4 - i * 0.14)
      wash(c, 0, -d, 13, '#f78517')
      dot(c, 0, -d, 4, '#fff09f')
    }
    return
  }
  if (kind === 'save' || kind === 'reward') {
    if (kind === 'save') {
      c.translate((0.84 - t) * f.width * 100 / f.height, 0)
      c.scale(1.5, 1.5)
    }
    imperialSeal(c, t)
    return
  }
  if (kind === 'hover') {
    c.rotate(-0.47 - t)
    fill(c, '#fdd681', 'M0 -20L5 -2L0 8L-5 -2Z')
    stroke(c, '#f4ab3d', 1.6, 'M0 8V19')
    return
  }
  const scene = kind === 'scene'
  if (scene && slot === 3) {
    dragonCurrent(c, t, full)
    return
  }
  if (scene && (slot === 5 || slot === 8)) {
    willow(c, t, slot === 8)
    return
  }
  if (scene && slot === 2) {
    c.translate(156, 49)
    const gap = ease(t / 0.82) * 44
    wash(c, 0, 0, gap + 0.2, '#fbd684')
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(gap, 0)
      stroke(c, '#d8ad65', 1.3, 'M0 45V-41L24 -46V47ZM6 38V-35L18 -37V39Z')
      for (let j = -2; j <= 2; j++) dot(c, 12, j * 13, 1.45, '#ffeba0')
      c.restore()
    }
    return
  }
  if (scene && slot === 7) {
    const flight = ease(t / 0.45)
    c.translate(x - 110 * (1 - flight), y + 37 * (1 - flight))
    c.rotate(-0.34)
    fill(c, '#f69936', 'M4 0L-56 4L-48 0L-84 -2L-35 -4Z')
    stroke(c, '#fffadd', 2.5, 'M0 0H-48')
    const shatter = unit((t - 0.3) / 0.6)
    for (let i = 0; i < (full ? 18 : 10); i++) {
      c.rotate(2.4)
      c.save()
      c.translate((44 + (i % 5) * 7) * shatter, 0)
      c.rotate(shatter * i)
      c.scale(1 - shatter, 1 - shatter)
      fill(c, i % 2 ? '#caf7ff' : '#67b9dd', 'M-4 2L3 -10L5 1L0 6Z')
      c.restore()
    }
    return
  }
  if (scene && slot === 4) {
    c.translate(x, y)
    for (let i = 0; i < (full ? 12 : 7); i++) {
      c.rotate(2.4)
      const r = (24 + i * 3) * ease(t / 0.7)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(r * 0.34, 3)
      c.lineTo(r * 0.58, -1)
      c.lineTo(r, 5)
      trace(c, '#ffcc65', 1.2)
      dot(c, r, 5, 1.7, '#fffde2')
    }
    return
  }
  if (scene) c.translate(0.45 * x + 68, 52)
  if (scene && slot === 6) {
    imperialSeal(c, t)
    return
  }
  for (let i = -3; i <= 3; i++) {
    const p = unit((t - Math.abs(i) * 0.065) / 0.58)
    if (p <= 0) continue
    c.save()
    if (scene) {
      c.translate(i * (8 + 13 * p), -65 + 109 * p)
      c.rotate(-0.14 * i)
    } else {
      c.rotate(i * turn / 7 + 0.5 * t)
      c.translate(0, -36 * p)
      c.rotate(Math.PI)
    }
    wash(c, 0, 0, 12, '#ff911a')
    fill(c, '#ff9a1f', 'M0 9L-3 -1L0 -32L3 -1Z')
    fill(c, '#ffffbb', 'M0 7L-1.5 -2L0 -17L1.5 -2Z')
    c.restore()
  }
}
