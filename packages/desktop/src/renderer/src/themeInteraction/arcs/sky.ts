import { coordinates, dot, ease, fill, focus, glint, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

export function brassAtlas(c: Pen, f: Frame) {
  focus(c, f)
  if (f.kind === 'hover') {
    c.rotate(f.t - 0.7)
    fill(c, '#297878', 'M0 -22L7 0L0 22L-7 0Z')
    fill(c, '#e68d36', 'M0 -22L7 0H-7Z')
    dot(c, 0, 0, 3, '#fff8cc')
    return
  }
  if (f.kind === 'context') {
    c.rotate(-0.4 + f.t)
    oval(c, 0, 0, 31, 31, '#bc7837', 2)
    for (let i = 0; i < 8; i++) {
      c.rotate(turn / 8)
      fill(c, i % 2 ? '#da8b45' : '#247b77', 'M-5 -3L0 -29L5 -3L0 0Z')
    }
    dot(c, 0, 0, 6, '#fff5d9')
    return
  }
  if (f.kind === 'double') {
    dot(c, 0, 0, 8, '#da8b45')
    for (let i = 1; i <= 4; i++) {
      const a = f.t * 10 / i + i * 2
      const r = 9 + i * 8
      oval(c, 0, 0, r, r, '#368a88')
      dot(c, r * Math.cos(a), r * Math.sin(a), i + 2, i % 2 ? '#236e74' : '#c46d35')
    }
    return
  }
  const r = 28 * ease(f.t * 3.5)
  c.rotate(-0.42)
  dot(c, 0, 0, r, '#fff5d9be')
  oval(c, 0, 0, r, r, '#226e73', 1.8)
  for (let i = -2; i <= 2; i++) {
    oval(c, 0, 0, Math.abs(Math.sin(i * Math.PI / 5 + f.t * 2)) * r, r, '#227775aa')
    const latitude = i * 0.35
    oval(c, 0, r * latitude, r * Math.sqrt(1 - latitude ** 2), r * 0.12, '#227775aa')
  }
  stroke(c, '#bf762e', 1.7, 'M0 -38V-28M0 28V38')
  c.rotate(0.7)
  oval(c, 0, 0, r * 1.62, r * 0.49, '#bc7837', 1.7)
  const angle = f.t * turn
  dot(c, r * 1.62 * Math.cos(angle), r * 0.49 * Math.sin(angle), 4, '#ce7132')
}

function satellite(c: Pen) {
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    fill(c, '#41468c', 'M5 -5H23V5H5Z')
    stroke(c, '#9deafa', 1, 'M5 -5H23V5H5ZM11 -5V5M17 -5V5M5 0H23')
    c.restore()
  }
  fill(c, '#e4faff', 'M-5 -7H5V7H-5Z')
  fill(c, '#ffc880', 'M-8 -8Q0 2 8 -8Z')
  stroke(c, '#c9fbff', 1.4, 'M0 -8V-14')
  dot(c, 0, -14, 2.1, '#ff8984')
}

export function nightFlight(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'context') {
    c.translate(0, 17)
    for (let i = 0; i < 4; i++) {
      const p = (t + i / 4) % 1
      c.beginPath()
      c.arc(0, -12, 4 + 41 * p, -2.18, -0.96)
      trace(c, '#8bfaff', 2.4 * (1 - p))
    }
    satellite(c)
    return
  }
  if (kind === 'double') {
    c.rotate(t * 2.6)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, side)
      c.translate(0, -25)
      c.rotate(Math.PI)
      c.scale(0.74, 0.74)
      satellite(c)
      c.restore()
    }
    c.setLineDash([3, 4])
    c.lineDashOffset = -t * 40
    stroke(c, '#80efff', 1.8, 'M0 -13V13')
    glint(c, 0, 0, 11 * Math.sin(t * Math.PI), '#fffbbb')
    return
  }
  if (kind === 'hover' || kind === 'save') {
    c.rotate(0.33 * Math.cos(7 * t))
    satellite(c)
    return
  }
  const r = kind === 'scene' ? 69 : 33
  c.rotate(-0.35)
  const a = t * turn - Math.PI
  for (let i = 0; i < 24; i++) {
    const start = a - i * 0.12
    c.beginPath()
    c.ellipse(0, 0, r, 0.38 * r, 0, start - 0.13, start)
    trace(c, '#8bfaff', (24 - i) * 0.12)
  }
  c.translate(r * Math.cos(a), 0.38 * r * Math.sin(a))
  c.rotate(0.5 * Math.sin(a))
  c.scale(0.78, 0.78)
  satellite(c)
  if (kind === 'scene' || kind === 'reward') {
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.arc(0, -11, 7 + (i + 3 * t) % 3 * 6, -2.28, -0.86)
      trace(c, '#c3f9ff', 1.4)
    }
  }
}

export function solarFlare(c: Pen, f: Frame) {
  focus(c, f)
  const { t } = f
  if (f.kind === 'hover') {
    c.rotate(-0.55)
    c.translate(19 * t, 0)
    fill(c, '#ff8046', 'M2 -5Q-19 -13 -37 -1L-12 -1L-27 6L2 5Z')
    dot(c, 0, 0, 6, '#ffe669')
    return
  }
  if (f.kind === 'context') {
    c.rotate(-0.34)
    const x = 66 * t - 33
    wash(c, x, 0, 22, '#ff7d3a')
    fill(c, '#ff9f3b', `M${x} -4L-49 -16L${x} 3Z`)
    dot(c, x, 0, 9, '#ffe795')
    return
  }
  if (f.kind === 'double') {
    const r = 42 * ease(2 * t)
    for (let j = 0; j < 22; j++) {
      c.rotate(turn / 22)
      const len = r * (0.72 + 0.28 * Math.sin(j * 5 + 8 * t))
      fill(c, j % 2 ? '#ffd47a' : '#ff682b', `M-3 -8L0 -${len}L3 -8Z`)
    }
    wash(c, 0, 0, 35, '#ff672c')
    glint(c, 0, 0, 23, '#fffad0')
    return
  }
  const corona = ease(3 * t)
  wash(c, 0, 0, 47, '#ff5700')
  c.rotate(1.2 * t)
  const count = f.full ? 15 : 9
  for (let i = 0; i < count; i++) {
    c.rotate(turn / count)
    c.save()
    c.translate(18 * corona, 0)
    const flame = (0.72 + Math.sin(i * 9 + t * 13) * 0.35) * corona
    c.scale(flame, 1)
    stroke(c, '#ff733b', 2.6, 'M0 0C18 -9 23 -1 24 7Q21 -2 0 6')
    stroke(c, '#ffde81', 1.2, 'M0 0Q15 -5 20 0')
    c.restore()
  }
  dot(c, 0, 0, 21 * corona, '#ffd383')
  dot(c, -2 * Math.sin(t * Math.PI), 0, 19.5 * corona, '#48192b')
  glint(c, 19 * corona, 0, 6 + 7 * Math.sin(t * Math.PI), '#ffefb8')
}

export function zodiacDial(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  const open = ease(t * 2)
  const gold = '#edc777'
  if (kind === 'context') {
    c.rotate(-0.7 + 1.4 * open)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      stroke(c, gold, 1.8, 'M0 -13H26L14 11H38L26 -13M0 -23V22M0 22L12 29H0')
      fill(c, '#56d3bc', 'M14 11Q26 28 38 11Z')
      c.restore()
    }
    glint(c, 0, -19, 7, '#ffedb0')
    return
  }
  if (kind === 'double') {
    c.rotate(t * 0.68)
    for (let i = 0; i < 12; i++) {
      c.rotate(turn / 12)
      const r = 35 * ease(t * 3 - i * 0.11)
      c.beginPath()
      c.moveTo(0, -r)
      c.lineTo(r * 0.5, r * 0.866)
      trace(c, i % 3 ? '#56d3bc' : gold, 1.1)
      glint(c, 0, -r, 5.5, gold)
    }
    return
  }
  if (kind !== 'hover') {
    c.save()
    c.rotate(-0.5 * open)
    for (const radius of [31, 41]) oval(c, 0, 0, radius * open, radius * open, gold, 0.9)
    for (let i = 0; i < 12; i++) {
      c.rotate(turn / 12)
      glint(c, 0, -36 * open, 3.5, i % 3 ? gold : '#8df9d4')
      c.beginPath()
      c.moveTo(7.9 * open, -29.8 * open)
      c.lineTo(10.6 * open, -39.5 * open)
      trace(c, gold, 1)
    }
    c.restore()
  }
  const stars = [[-23, 4], [-13, 12], [0, 9], [1, -1], [12, -7], [16, -16], [8, -19]]
  c.beginPath()
  for (const [i, [x, y]] of stars.entries()) {
    const p = unit(open * stars.length - i)
    if (!p) break
    const [u, v] = stars[Math.max(0, i - 1)]
    c.lineTo(u + (x - u) * p, v + (y - v) * p)
  }
  trace(c, '#91f7d8', 1.5)
  for (const [i, [x, y]] of stars.entries()) {
    const p = unit(open * stars.length - i)
    glint(c, x, y, p * (4 + Math.sin(t * 9 + i)), '#ffecaf')
  }
}

export function spiralArms(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'hover') {
    c.rotate(t * turn)
    for (const color of ['#c9adff', '#83e8ff']) {
      c.rotate(Math.PI)
      stroke(c, color, 2.7, 'M0 0Q18 0 13 -16Q5 -29 -16 -19')
      glint(c, -16, -19, 7, color)
    }
    return
  }
  if (kind === 'context') {
    c.rotate(0.6)
    wash(c, 0, 0, 39, '#d7a0fc')
    dot(c, 0, 0, 20, '#130e2f')
    for (let i = 0; i < 4; i++) oval(c, 0, 0, 32 + i * 3, 4 + i * 2, i % 2 ? '#d9bafd' : '#93e9ff')
    glint(c, 40 * Math.cos(t * turn), 10 * Math.sin(t * turn), 6, '#fff6ca')
    return
  }
  if (kind === 'double') {
    for (const side of [-1, 1]) {
      const x = side * 25 * (1 - ease(1.6 * t))
      const color = side > 0 ? '#8eeaff' : '#dea8ff'
      wash(c, x, 0, 21, color)
      for (let j = 0; j < 45; j++) {
        const a = j / 5 + 5 * t
        const r = j * (0.48 + t * 0.46)
        dot(c, x + side * Math.cos(a) * r, Math.sin(a) * r, 1.4, color)
      }
    }
    return
  }
  c.rotate(-0.45)
  if (kind === 'scene') c.scale(1.75, 0.84)
  else c.scale(1, 0.72)
  const open = ease(2.4 * t)
  wash(c, 0, 0, 30, '#b189ff')
  for (const color of ['#bc96fc', '#6adfff', '#ebb1ed']) {
    c.rotate(turn / 3)
    const count = f.full ? 54 : 30
    for (let i = 0; i < count; i++) {
      const p = i / count
      const angle = 5.6 * p - (1 - p * 0.65) * t * 4.5
      const r = (4 + 42 * p) * open
      const x = Math.cos(angle) * r
      const y = Math.sin(angle) * r
      dot(c, x + 2.6 * Math.cos(i * 71), y + 2 * Math.sin(i * 13), 1.6 - p, color)
      if (i % 9 === 0) glint(c, x, y, 3.4, '#f0e9ff')
    }
  }
  wash(c, 0, 0, 12, '#fff6cd')
  dot(c, 0, 0, 3.8, '#ffffe8')
}

export function meteorShower(c: Pen, f: Frame) {
  const { t, kind } = f
  coordinates(c, f)
  if (kind === 'context') {
    c.rotate(0.25)
    const a = t * 5
    stroke(c, '#bfafff', 1.7, 'M-38 25Q-9 -35 38 -23')
    glint(c, -38 + 58 * t + 18 * t * t, 25 - 120 * t + 72 * t * t, 9 + 3 * Math.sin(a), '#ffddde')
    dot(c, 11, 19, 13, '#ad91f5')
    oval(c, 11, 19, 23, 5, '#ffb2ce', 2)
    return
  }
  if (kind === 'double') {
    for (let j = 0; j < 14; j++) {
      c.rotate(turn / 14)
      const d = 40 * ease(t * 1.4 - (j % 3) * 0.1)
      fill(c, j % 2 ? '#fc98c1' : '#b19bff', `M0 0L-1.5 -${d}H1.5Z`)
      glint(c, 0, -d, 4, '#fff6e7')
    }
    return
  }
  const scene = kind === 'scene'
  const count = scene ? (f.full ? 14 : 8) : kind === 'reward' ? 5 : kind === 'hover' ? 1 : 3
  for (let i = 0; i < count; i++) {
    const u = (t + i * 0.618) % 1
    const color = i % 2 ? '#ffaac8' : '#aaaaff'
    c.save()
    const x = scene ? f.width * 100 / f.height * (0.42 + 0.55 * ((0.64 + i * 0.41) % 1)) : 17 * Math.sin(i * 8)
    c.translate(x + (0.5 - u) * (scene ? 172 : 56), (scene ? 0 : -22) + (scene ? 94 : 52) * u)
    c.rotate(-0.58)
    c.globalAlpha *= Math.sin(Math.PI * u)
    c.scale(scene ? 1.6 : 0.75, 1)
    fill(c, color, 'M0 -2L64 0L0 2Z')
    wash(c, 0, 0, 12, color)
    glint(c, 0, 0, 8, '#fffbdd')
    c.restore()
  }
}
