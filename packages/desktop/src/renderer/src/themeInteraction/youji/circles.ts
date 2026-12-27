import { ease as out, turn as TAU, unit, type Pen } from '../arcs/ink'
import { arc, flash as flare, glow, line, pearl as white, red, silver, violet } from './ink'
import {
  amber,
  burst,
  flame,
  glyphOrbit,
  gold,
  ice,
  indigo,
  phase,
  plum,
  pulse,
  ripple,
  rose,
  smoothstep,
  stars,
  strand
} from './halo'
import { brokenGlass } from './mirror'
import { sprite } from './sprites'

const { sin, cos, PI, abs } = Math

export function fireCircle(g: Pen, r: number, t: number, angle: number) {
  const light = pulse(t, 0.005, 0.2, 0.765, 0.995)
  const wake = pulse(t, 0.04, 0.265, 0.61, 0.89)
  const show = pulse(t, 0.205, 0.395, 0.705, 0.938)
  const peak = smoothstep(t, 0.205, 0.48)
  const spread = r * (0.57 + 0.43 * peak)
  const z = angle + 8.35 * t
  glow(g, 0, 0, spread * 1.87, '#ff3009', light * 0.44)
  glow(g, 0, r * 0.29, spread * 1.2, '#ff7942', wake * 0.28, 0.34)
  ripple(g, 0, r * 0.71, r * (1 + 0.42 * peak), t * 1.36, amber, light)
  const circle = r * (0.95 + sin(t * TAU) * 0.06)
  glyphOrbit(g, circle * 0.94, z * 0.36, light * (0.79 - 0.44 * show), amber)
  strand(g, circle, z, 24, rose, light, 0, 0, 1, 1)
  if (t < 0.55)
    sprite(g, 'seal', 0, 0, circle * 1.61, pulse(t, 0, 0.15, 0.225, 0.5) * 0.82, z * 0.25)
  const fan = pulse(t, 0.065, 0.21, 0.35, 0.63)
  for (let j = 0; j < 9; j++) {
    const a = z + (j * TAU) / 9
    const rad = circle * (0.95 - 0.39 * smoothstep(t, 0.15, 0.31) + 0.6 * peak)
    sprite(g, 'feather', cos(a) * rad, sin(a) * rad, r * 0.42, fan, a + 2.17)
  }
  for (let i = 0; i < 9; i++) flame(g, r * (0.94 + 0.13 * peak), t * 4.9 + angle, i, wake * 0.82)
  for (let i = 0; i < 94; i++) {
    const s = stars[i + 110],
      u = (t * 1.2 + s.v) % 1
    const a = z * (0.48 + s.p * 0.61) + s.a
    const distance = spread * (0.83 + 0.47 * s.w + 0.085 * sin(11 * u))
    const q = cos(a + s.v * TAU)
    const x = distance * cos(a) * (1 + 0.5 * s.u)
    const y = distance * sin(a) * 0.78 + q * distance * 0.08
    const alpha = light * sin(u * PI) * (0.7 + s.u * 0.24)
    if (i % 10 === 0) sprite(g, 'feather', x, y, r * (0.1 + 0.14 * s.p), alpha, a + 2.3)
    else {
      glow(g, x, y, r * (0.017 + 0.026 * s.v), amber, alpha)
      line(
        g,
        x,
        y,
        x + sin(a) * r * 0.058,
        y - cos(a) * r * 0.041,
        s.p * 1.8 + 0.6,
        i % 3 ? rose : gold,
        alpha
      )
    }
  }
  const eruption = phase(t, 0.226, 0.811)
  if (eruption > 0 && eruption < 1) burst(g, r * 1.86, eruption, true, 182, 0.62, 0.5)
  const wave = phase(t, 0.238, 0.64)
  if (wave > 0 && wave < 1) {
    const a = (1 - wave) ** 2
    arc(g, r * (0.17 + 1.88 * out(wave)), 0, TAU, gold, a, 1.6)
    arc(g, r * (0.17 + 1.85 * out(wave)), 0, TAU, red, a * 0.59, 7)
  }
  if (show > 0) {
    const raise =
      r *
      (0.58 * (1 - out(phase(t, 0.198, 0.47))) -
        0.165 * smoothstep(t, 0.43, 0.83) -
        0.64 * smoothstep(t, 0.735, 0.957))
    const span = r * (1.18 + 0.7 * out(phase(t, 0.22, 0.45)) + 0.19 * smoothstep(t, 0.5, 0.95))
    glow(g, r * 0.04, raise, span * 0.58, '#ff4d0b', show * 0.38)
    sprite(g, 'sunbird', 0, raise, span, show)
    const eyeX = span * 0.102,
      eyeY = raise - span * 0.366
    flare(g, eyeX, eyeY, span * 0.056, show * 0.83, gold, -0.25)
    for (let k = 0; k < 5; k++) {
      const s = stars[k],
        left = k % 2 ? 1 : -1,
        grad = g.createLinearGradient(0, raise, 0, r * 1.34)
      grad.addColorStop(0, '#ffb84a00')
      grad.addColorStop(0.42, '#ff7939ca')
      grad.addColorStop(1, '#ff2f0e00')
      g.save()
      g.strokeStyle = grad
      g.lineWidth = 0.64 + 1.04 * s.q
      g.globalAlpha *= show * 0.73
      g.beginPath()
      g.moveTo(-0.18 * span, raise + 0.06 * span)
      g.bezierCurveTo(
        -r * 0.99,
        raise + r * 0.9,
        r * (1.2 + s.u) * left,
        r * 0.46 + raise * 0.25,
        r * left * (0.72 + 0.54 * s.v),
        r * 1.54
      )
      g.stroke()
      g.restore()
    }
  }
  flare(
    g,
    0,
    r * 0.07,
    r * (0.23 + 1.1 * peak),
    pulse(t, 0.13, 0.25, 0.27, 0.37) * 0.94,
    gold,
    0.04
  )
  const rain = phase(t, 0.44, 1)
  for (let i = 0; i < 25; i++) {
    const s = stars[i + 285],
      q = unit((rain - s.u * 0.22) * 1.28)
    const a = s.a + q * 0.98
    const distance = r * (0.83 + 0.82 * s.q) * out(q * 2.3)
    const size = r * (0.073 + 0.2 * s.v) * (0.7 + 0.3 * cos(9 * q + s.w * 12))
    const opacity = pulse(q, 0, 0.23, 0.48, 1)
    sprite(
      g,
      'feather',
      cos(a) * distance,
      sin(a) * distance * 0.65 + (-0.25 + q * q * 0.92) * r,
      size,
      opacity,
      a + q * 2.9
    )
  }
  if (t > 0.73) burst(g, r * 1.15, phase(t, 0.745, 1), true, 49, 0.63, 0.76)
}
function shaft(g: Pen, r: number, a: number, time: number) {
  if (a < 0.001) return
  glow(g, 0, -r * 0.27, r * 1.91, indigo, a * 0.91, 0.21, PI * 0.5)
  glow(g, 0, -r * 0.2, r * 1.74, plum, a * 0.62, 0.103, PI * 0.5)
  glow(g, 0, -r * 0.3, r * 1.63, white, a, 0.042, PI * 0.5)
  for (let i = 0; i < 19; i++) {
    const s = stars[i + 72]
    const x = (s.v - 0.5) * r * 0.32
    const glowTop = -r * (1.38 + s.q * 0.91)
    const stop = r * (0.65 + s.p * 0.41)
    const col = i % 3 ? plum : silver
    const grad = g.createLinearGradient(0, glowTop, 0, stop)
    grad.addColorStop(0, col + '00')
    grad.addColorStop(0.38, col + 'dd')
    grad.addColorStop(0.66, white)
    grad.addColorStop(1, col + '00')
    line(
      g,
      x,
      glowTop,
      -x * 0.33,
      stop,
      i === 0 ? 2.9 : 0.55 + s.w * 0.91,
      grad,
      a * (0.39 + s.w * 0.61)
    )
    const pos = (time * 5 + s.v) % 1
    if (i % 3 === 0)
      flare(g, x * (1 - 1.33 * pos), glowTop + (stop - glowTop) * pos, 0.081 * r, a, ice, PI / 2)
  }
}
export function moonCircle(g: Pen, r: number, t: number, angle: number) {
  const quiet = pulse(t, 0.0, 0.22, 0.69, 0.977)
  const bind = pulse(t, 0.05, 0.24, 0.49, 0.77)
  const turn = angle - t * 6.2
  const tight = r * (1.35 - 0.33 * out(t / 0.3))
  const open = pulse(t, 0.077, 0.275, 0.48, 0.56)
  glow(g, 0, -0.1 * r, 1.88 * r, indigo, quiet * 0.51)
  glow(g, 0, 0, 1.51 * r, violet, quiet * 0.32)
  ripple(g, 0, 0.78 * r, r * 1.35, t * 1.34, ice, quiet)
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    sprite(
      g,
      'veil',
      0.87 * r,
      r * (0.1 + 0.18 * cos(t * 9.4)),
      1.92 * r,
      bind * 0.59,
      -0.57 + 0.13 * cos(t * 9.4)
    )
    sprite(
      g,
      'guard',
      0.57 * r,
      r * 0.18,
      r * 1.23,
      bind * 0.64,
      -0.3 + 0.15 * cos(t * 9.4),
      0.13,
      0.85
    )
    g.restore()
  }
  glyphOrbit(g, tight * 0.938, t * 2.4, quiet * 0.82, silver, -1)
  strand(g, 1.114 * tight, 6.1 * t - angle, 18, ice, bind, 0, 0, 1, -1)
  for (let i = 0; i < 6; i++) flame(g, tight * 1.18, t * 4.2 - angle, i + 32, bind * 0.49, false)
  for (let j = 0; j < 130; j++) {
    const s = stars[j + 167],
      q = (t * 2.65 + s.p) % 1
    const a = turn + s.a - q * 1.06,
      distance = r * (1.79 - 1.69 * q * q)
    const x = distance * cos(a),
      y = distance * sin(a) * 0.79
    const light = bind * sin(q * PI)
    line(
      g,
      x,
      y,
      x + cos(a + 0.039) * r * 0.061,
      y + sin(a + 0.039) * r * 0.073,
      0.67 + s.q,
      j % 5 ? ice : white,
      light
    )
    if (j % 3 === 0) glow(g, x, y, r * 0.04, violet, light)
  }
  const mirrorSize = r * (0.52 + 0.48 * out(phase(t, 0.068, 0.31)))
  if (t <= 0.488) {
    g.save()
    g.translate(0, -r * 0.034)
    sprite(g, 'mirror', 0, 0, 2.02 * mirrorSize, open)
    g.restore()
  }
  const fracture = phase(t, 0.488, 0.989)
  if (fracture > 0) {
    g.save()
    g.translate(0, -r * 0.034)
    brokenGlass(g, r, fracture)
    g.restore()
  }
  const column = pulse(t, 0.26, 0.41, 0.51, 0.668)
  shaft(g, r, column, t)
  const dash = phase(t, 0.2, 0.475)
  if (dash > 0 && dash < 1)
    flare(g, 0, -r * (1 - dash * dash) * 1.31, r * 0.45, sin(PI * dash), silver, 0.02)
  flare(g, 0, -0.072 * r, r * 0.59, open * 0.82, ice, -0.04)
  const hit = pulse(t, 0.431, 0.495, 0.506, 0.603)
  glow(g, 0, -0.075 * r, r * 1.91, ice, hit * 0.53)
  flare(g, 0, -0.075 * r, r * 1.34, hit, white)
  burst(g, r * 1.86, phase(t, 0.48, 0.941), false, 189, 0.64, -0.48)
  for (let k = 0; k < 3; k++) {
    const n = phase(t, 0.478 + k * 0.04, 0.827 + k * 0.04)
    const distance = r * (0.25 + out(n) * 1.86)
    arc(
      g,
      distance,
      0,
      TAU,
      k ? plum : ice,
      pulse(n, 0, 0.12, 0.43, 1) * 0.82,
      1.78,
      0.64 + k * 0.15,
      0,
      0,
      -0.1 * k
    )
  }
  for (let i = 0; i < 60; i++) {
    const s = stars[i + 60],
      f = phase(t, 0.36 + s.p * 0.095, 0.8 + s.w * 0.19)
    if (f <= 0 || f >= 1) continue
    const a = s.a - 0.45 * f
    const distance = r * (0.84 + f * (0.61 + s.v))
    const x = distance * cos(a),
      y = distance * sin(a) * 0.75 + 0.42 * r * f * f
    const length = r * (0.062 + 0.157 * s.p)
    g.save()
    g.translate(x, y)
    g.rotate(a + f * 4.58)
    g.globalAlpha *= pulse(f, 0.03, 0.23, 0.54, 0.94)
    const prism = g.createLinearGradient(
      -0.24 * length,
      -0.18 * length,
      0.7 * length,
      0.14 * length
    )
    prism.addColorStop(0, '#d9ccff62')
    prism.addColorStop(0.34, s.v > 0.6 ? '#8950d582' : '#4945a86b')
    prism.addColorStop(0.58, '#b8beffdc')
    prism.addColorStop(1, '#ebdeff14')
    g.fillStyle = prism
    g.beginPath()
    g.moveTo(0, -0.175 * length)
    g.lineTo(length, 0.16 * length)
    g.lineTo(0.12 * length, 0.24 * length)
    g.lineTo(-length * 0.33, 0)
    g.closePath()
    g.fill()
    line(g, 0, -0.17 * length, length, 0.16 * length, 0.87, silver, 0.86)
    line(g, 0.17 * length, 0.24 * length, length, 0.16 * length, 0.68, ice, 0.69)
    line(g, -0.33 * length, 0, 0.12 * length, 0.24 * length, 0.69, plum, 0.62)
    if (i % 4 === 0) flare(g, length * 0.1, 0, length * 0.41, abs(cos(f * 11)), ice, -0.23)
    g.restore()
  }
  const after = pulse(t, 0.573, 0.693, 0.786, 0.99)
  if (after > 0) {
    sprite(g, 'veil', 0, r * 0.08, 1.85 * r, after * 0.65, -0.24 + (1 - t) * 0.73)
    flare(g, 0, r * 0.09, 0.31 * r, after, silver)
  }
}
