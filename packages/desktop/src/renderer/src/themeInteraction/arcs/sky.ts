import { coordinates, dot, ease, fill, focus, glint, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

export function brassAtlas(c: Pen, f: Frame) {
  focus(c, f)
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
