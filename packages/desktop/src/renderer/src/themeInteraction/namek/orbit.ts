import { light, rand, TAU, unit, smooth, fract, wave, type Pen } from '../../themeMotion/namek/timing'
import type { Point } from '../canvas'
import { stellarSurface } from './corona'
import { ion, zap, shine } from './plasma'

const { max, sin, cos, PI, floor, abs } = Math
const starCut = 'M0 -1L.26 -.325 .95 -.31 .404 .126 .588 .81 0 .432 -.588 .81 -.404 .126 -.95 -.31 -.26 -.325Z'

function amberOrb(c: Pen, n: number, r: number, twist: number) {
  if (r < 0.2) return
  c.save()
  c.scale(r, r)
  const g = c.createRadialGradient(-0.24, -0.48, 0.065, 0, 0, 1)
  for (const [offset, tint] of [
    [0, '#fffaaf'],
    [0.24, '#ffcf41'],
    [0.61, '#ff8e06'],
    [0.82, '#ed4902'],
    [0.925, '#ffb40c'],
    [1, '#fff797']
  ] as const)
    g.addColorStop(offset, tint)
  c.fillStyle = g
  c.beginPath()
  c.arc(0, 0, 1, 0, TAU)
  c.fill()
  c.fillStyle = '#a81a0b'
  const count = n === 7 ? 6 : n
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / count - PI / 2 + twist + (n === 4 ? 0.78 : 0)
    const s = n === 1 ? 0.48 : n < 5 ? 0.277 : 0.206
    const orbit = n === 1 || i === 6 ? 0 : n > 4 ? 0.49 : 0.415
    c.save()
    c.translate(cos(a) * orbit, 0.048 + sin(a) * orbit)
    c.scale(s, s * 0.95)
    c.fill(new Path2D(starCut))
    c.restore()
  }
  c.fillStyle = '#fffcee'
  c.beginPath()
  c.ellipse(-0.43, -0.57, 0.298, 0.117, -0.6, 0, TAU)
  c.fill()
  c.fillStyle = '#ffea9a'
  c.beginPath()
  c.ellipse(0.46, 0.55, 0.27, 0.063, -0.74, 0, TAU)
  c.fill()
  c.restore()
}

export function cometArc(
  c: Pen,
  r: number,
  theta: number,
  sweep: number,
  width: number,
  bend: number,
  aspect: number,
  color: string,
  opacity: number,
  wobble = 0
) {
  if (opacity < 0.008 || r < 0.25 || width < 0.04) return
  const n = max(12, Math.ceil(abs(sweep) * 23))
  c.save()
  c.globalAlpha *= unit(opacity)
  c.fillStyle = color
  c.beginPath()
  for (const side of [1, -1]) {
    for (let j = 0; j <= n; j++) {
      const v = side === 1 ? j / n : 1 - j / n
      const a = theta - sweep * v
      const taper = sin(v * PI) ** 0.69 * (1.21 - v * 0.85)
      const curl = 1 + bend * v + wobble * (sin(a * 7 + theta * 3) + 0.43 * sin(a * 15))
      const distance = r * curl + side * width * taper
      const x = cos(a) * distance,
        y = sin(a) * distance * aspect
      if (side === 1 && j === 0) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
  }
  c.fill()
  c.restore()
}

export function plasmaWake(c: Pen, r: number, t: number, power: number, origin: number) {
  const base = origin + (3.2 * t + t * t * 2.8)
  for (let j = 0; j < 19; j++) {
    const a = base + (j * 2.398 + 0.22 * wave(t, 9, j))
    const span = 0.68 + rand(j + 49) * 1.85
    const d = r * (0.68 + 0.34 * rand(j * 75))
    const w = (0.018 + 0.062 * rand(j * 41)) * r
    const rise = 0.18 + rand(j + 324) * 0.46
    cometArc(c, d, a, span, w * 1.51, rise, 0.951, '#ff6100', power * 0.45, 0.029)
    cometArc(c, d, a, span, w, rise, 0.951, '#ffae00', power * 0.8, 0.021)
    cometArc(c, d, a, span * 0.92, w * 0.48, rise * 0.89, 0.951, '#ffed74', power, 0.016)
    if (j % 3 !== 0) cometArc(c, d, a, span * 0.86, w * 0.146, rise * 0.84, 0.951, '#fffff0', power, 0.011)
  }
}

export function pulseLens(c: Pen, r: number, opacity: number) {
  if (opacity < 0.006 || r < 0.1) return
  c.save()
  c.rotate(-0.099)
  c.globalCompositeOperation = 'lighter'
  light(c, 0, 0, r * 1.58, r * 0.038, '255,134,15', opacity * 0.85)
  light(c, 0, 0, r * 0.019, r * 0.64, '134,210,255', opacity * 0.69)
  light(c, 0, 0, r * 0.64, r * 0.09, '255,190,39', opacity * 0.49)
  c.globalAlpha *= unit(opacity)
  for (let i = 0; i < 5; i++) {
    c.save()
    c.rotate([0, 0.97, -1.18, 0.23, -0.16][i])
    const len = r * [1, 0.27, 0.35, 0.224, 0.24][i]
    const w = i === 0 ? max(1.4, r * 0.012) : 1.36
    c.fillStyle = i <= 1 ? '#fff7cf' : '#93e8ff'
    c.beginPath()
    c.moveTo(-len, 0)
    c.lineTo(-w, -w)
    c.lineTo(len, 0)
    c.lineTo(w, w)
    c.fill()
    c.restore()
  }
  c.restore()
}

export function outerStorm(c: Pen, r: number, ageSec: number, factor: number, count: number, origin: number) {
  for (let j = 0; j < count; j++) {
    const segment = ageSec * 4.75 + j * 0.729
    const key = floor(segment)
    const amp = sin(fract(segment) * PI) ** 0.72
    const angle = (TAU * j) / count + origin + (0.21 * ageSec + rand(j + 7) * 0.37)
    const reach = r * (1.55 + rand(j * 73 + key) * 1.4)
    const u = angle + (0.21 + rand(j) * 0.39)
    const start = amp * 0.07 + 0.83
    const x = cos(angle) * r * start,
      y = sin(angle) * r * start
    const endX = cos(u) * reach,
      endY = sin(u) * reach
    const energy = amp * factor
    zap(c, x, y, endX, endY, 1.45 + 2.3 * amp, 11 * j + key, energy, j % 5 === 1, j % 2 ? 1 : -1)
    if (amp > 0.65) {
      shine(c, x, y, 13, energy * 0.8, false)
      ion(c, x, y, energy * 0.91, false)
    }
  }
}

export function igniteTrace(c: Pen, points: readonly Point[], t: number) {
  if (t > 0.52 || points.length < 3) return
  const fade = 1 - smooth((t - 0.04) / 0.48)
  const p = new Path2D()
  p.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) p.lineTo(points[i].x, points[i].y)
  p.closePath()
  c.save()
  c.lineJoin = 'round'
  c.shadowColor = '#ff9707'
  c.shadowBlur = 12
  for (const [color, w, opacity] of [
    ['#ff8200', 11, 0.54],
    ['#ffde38', 5, 0.89],
    ['#fffdeb', 2.2, 1]
  ] as const) {
    c.globalAlpha = fade * opacity
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke(p)
  }
  c.restore()
  for (let j = 0; j < 7; j++) {
    const a = points[floor((points.length * j) / 7)],
      b = points[floor((points.length * ((j + 1) % 7)) / 7)]
    zap(c, a.x, a.y, b.x, b.y, 1.51, 47 + j + floor(t * 10), fade, false, 0, true)
  }
}

export function gathering(c: Pen, t: number, r: number, origin: number) {
  const intro = smooth(t / 0.24)
  const tighten = smooth((t - 0.69) / 0.474)
  const pulse = unit(1 - tighten)
  const drift = (1 + 0.19 * intro + 0.042 * sin(t * 6.7)) * (1 - 0.979 * tighten)
  const ring = r * drift
  const centerR =
    (0.09 + 0.43 * intro + 0.13 * smooth((t - 0.38) / 0.53)) * r * (1 - 0.964 * smooth((t - 0.845) / 0.338))
  const rotation = origin + (t * 2.45 + 1.59 * t * t + 0.82 * tighten)
  c.save()
  c.rotate(-0.093)
  light(c, 0, 0, ring * 2.1, ring * 1.98, '253,94,0', 0.25 * intro)
  light(c, 0, 0, centerR * 2.82, centerR * 2.6, '255,144,0', 0.62 * intro)
  for (let i = 0; i < 42; i++) {
    const a = i * 2.399 + t * 2.7
    const dist = ring * (0.77 + rand(i * 156) * 1.43)
    cometArc(
      c,
      dist,
      a,
      0.24 + rand(i) * 1.34,
      0.35 + rand(111 + i) * 1.2,
      0.17,
      0.945,
      i % 5 ? '#ffdb49' : '#88eaff',
      intro * pulse * (0.26 + 0.62 * rand(i + 928)),
      0.012
    )
  }
  plasmaWake(c, ring, t, intro * 0.92, origin)
  outerStorm(c, ring, t, intro * unit(pulse * 2), 7, origin)
  for (let j = 0; j < 7; j++) {
    const a = rotation + (j * TAU) / 7
    const b = a + TAU / 7
    const amp = unit((sin(a * 3 + t * 15) + 1) * 0.5)
    const fade = unit(pulse * 2) * intro
    const x = ring * cos(a),
      y = ring * 0.95 * sin(a)
    const seed = floor(t * 9) + j * 3
    zap(c, x, y, ring * cos(b), ring * 0.95 * sin(b), 2.16, seed, fade * 0.89, false, -1, true)
    zap(
      c,
      x,
      y,
      cos(a + 0.44) * centerR * 0.52,
      sin(a + 0.44) * centerR * 0.52,
      1.62,
      seed + 14,
      fade * (0.44 + 0.54 * amp),
      j % 2 === 0,
      1,
      true
    )
  }
  if (centerR > 1) {
    stellarSurface(c, centerR, t, 0.12 + t * 0.44, intro)
    light(c, 0, 0, centerR * 1.25, centerR * 1.25, '255,121,0', 0.78 * intro)
    light(c, 0, 0, centerR * 0.66, centerR * 0.66, '255,238,175', intro * 0.84)
    for (let j = 0; j < 5; j++)
      cometArc(
        c,
        centerR * (0.42 + 0.125 * j),
        rotation + j * 3.51,
        3.8,
        centerR * 0.033,
        0.17,
        1,
        '#ffffdb',
        0.82 * intro,
        0.035
      )
  }
  for (let j = 0; j < 7; j++) {
    const a = rotation + (j * TAU) / 7
    const v = smooth((t - 0.028 * j) / 0.19) * unit(1.16 - tighten)
    const d = ring * (1 + 0.01 * sin(j + 11 * t))
    const radius = r * (0.145 + 0.019 * sin(a)) * v
    if (radius < 0.2) continue
    const x = d * cos(a),
      y = d * 0.95 * sin(a)
    cometArc(c, d, a, -1.52, radius * 0.67, 0.16, 0.95, '#ff870b', 0.66 * v)
    cometArc(c, d, a, -1.31, radius * 0.24, 0.11, 0.95, '#fffcac', 0.93 * v)
    shine(c, x, y, radius * 1.93, 0.69 * v, true)
    c.save()
    c.translate(x, y)
    amberOrb(c, j + 1, radius, 0.17 * t)
    c.restore()
  }
  if (t > 0.81) pulseLens(c, r * (1.8 + tighten * 1.78), smooth((t - 0.82) / 0.31))
  c.restore()
}
