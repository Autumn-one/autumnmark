import { light, smooth, unit, rand, fract, type Pen } from '../../themeMotion/namek/timing'
import type { Shape } from '../designs/motion'
import { stellarSurface, skyFire } from './corona'
import { burstRays, debris, sparks3d } from './debris'
import { outerStorm, plasmaWake, pulseLens, cometArc, igniteTrace, gathering } from './orbit'
import { ion, shine, zap } from './plasma'

const { sin, cos, min, max, sqrt, PI, exp, floor } = Math

function pressureRing(
  c: Pen,
  r: number,
  turn: number,
  travel: number,
  fraction: number,
  tilt: number,
  tint: number
) {
  if (r < 3 || fraction < 0.005) return
  c.save()
  c.rotate(turn)
  const wide = 1 - smooth(travel)
  const bright = tint === 1 ? '#97ecff' : '#fff896'
  const mid = tint === 1 ? '#1f91ff' : '#ffac13'
  c.save()
  c.scale(1, tilt)
  const g = c.createRadialGradient(0, 0, r * 0.69, 0, 0, r * 1.11)
  const op = tint === 1 ? '76,183,255' : '255,175,34'
  for (const [p, a] of [
    [0, 0],
    [0.58, 0.15],
    [0.715, 0.6],
    [0.746, 0.91],
    [0.781, 0.16],
    [1, 0]
  ])
    g.addColorStop(p, 'rgba(' + op + ',' + a + ')')
  c.fillStyle = g
  c.globalAlpha *= unit(fraction * 0.85)
  c.fillRect(-r * 1.12, -r * 1.12, r * 2.24, r * 2.24)
  c.restore()
  for (let j = 0; j < 21; j++) {
    const a = turn + (j * 2.399 + travel * 1.58)
    const length = 0.16 + 0.93 * rand(37 * j)
    const waveR = r * (1.05 - rand(j * 7) * (0.14 + 0.1 * wide))
    const w = ((0.51 + rand(97 * j) * 3.11) * (1 + 0.27 * wide)) / sqrt(tilt)
    cometArc(c, waveR, a, length, w * 2.7, 0.066, tilt, mid, 0.39 * fraction, 0.012)
    cometArc(c, waveR, a, length, w, 0.057, tilt, bright, 0.88 * fraction, 0.007)
    cometArc(c, waveR, a, length * 0.81, w * 0.44, 0.052, tilt, '#fffffd', fraction, 0.005)
  }
  c.restore()
}

function detonation(c: Pen, d: number, r: number, h: number, reach: number, origin: number) {
  const bloom = 1 - (1 - unit(d / 0.34)) ** 3
  const hit = exp(-d * 6.8)
  const intensity = 1 - smooth((d - 0.57) / 0.98)
  const ball = r * (0.13 + 0.91 * bloom) * (0.3 + 0.7 * intensity)
  const length = h * (0.12 + 1.1 * smooth(d / 0.16))
  const pillarR = r * (0.067 + 1.36 * bloom) * (0.19 + 0.71 * intensity + 0.12 * sin(d * 14))
  const stagePower = smooth(d / 0.055) * intensity
  light(c, 0, 0, reach * 0.94, h * 1.15, '255,118,8', 0.57 * intensity)
  light(c, 0, 0, ball * 2.8, ball * 2.51, '255,205,0', intensity * 0.94)
  burstRays(c, d, ball * 0.34, reach, intensity, true)
  skyFire(c, pillarR, length, d, stagePower)
  if (stagePower > 0.035) {
    outerStorm(c, ball * 1.08, d + 1, stagePower, 7, origin)
    for (let j = 0; j < 4; j++) {
      const s = j % 2 === 0 ? 1 : -1,
        u = j < 2 ? -1 : 1
      const phase = d * 6.12 + rand(j * 72)
      const power = sin(PI * fract(phase)) ** 0.7
      const x = s * pillarR * (0.58 + 0.29 * sin(d * 5.1 + j * 2.92))
      zap(
        c,
        x * 0.47,
        0,
        x * 1.44,
        u * length * 0.83,
        2.7 + power * 1.42,
        62 * j + floor(phase),
        power * stagePower,
        false,
        s
      )
    }
  }
  stellarSurface(c, ball, d + 1, 0.34 + 0.51 * hit, stagePower)
  if (d < 1.34) plasmaWake(c, ball * 1.04, d * 0.74 + 1.23, 0.61 * stagePower, origin)
  for (const [delay, span, angle, flatten, tint] of [
    [0, 0.72, 0.04, 0.94, 0],
    [0.07, 0.94, -0.16, 0.32, 0],
    [0.22, 1.07, 0.13, 0.49, 1],
    [0.4, 1.09, -0.08, 0.93, 0]
  ]) {
    const a = unit((d - delay) / span)
    if (a <= 0 || a >= 1) continue
    const s = 1 - (1 - a) ** 2.07
    const size = 0.54 * ball + (reach * 1.05 - 0.54 * ball) * s
    pressureRing(c, size, angle, a, smooth(a / 0.08) * (1 - smooth((a - 0.29) / 0.71)), flatten, tint)
  }
  if (intensity > 0.01) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    light(c, 0, 0, ball * 1.5, ball * 1.27, '255,203,36', intensity * 0.28)
    light(c, 0, 0, r * (0.73 + hit), r * (0.59 + hit), '255,239,192', unit(intensity * 0.66 + hit))
    c.restore()
    pulseLens(c, reach * (0.7 + 0.69 * hit), intensity * 0.39 + hit * 0.61)
  }
  if (d < 0.22) light(c, 0, 0, reach * 1.1, h * 1.6, '255,229,137', 0.57 * hit)
}

export const circleDuration = 3440
export const supernova: Shape = (c, phase) => {
  const { viewport, path } = phase
  const t = (phase.t * circleDuration) / 1000
  const {
    x,
    y,
    width: w,
    height: h,
    scale: radius
  } = viewport ?? { x: 180, y: 180, width: 360, height: 360, scale: 96 }
  const spin = phase.i < 0 ? -1 : 1
  const origin = phase.a
  const extent = min(w, h)
  const strength = unit(radius / (extent * 0.35))
  const r = min(extent * 0.365, max(extent * 0.19, radius))
  const reach = Math.hypot(max(x, w - x), max(y, h - y))
  const pre = smooth(t / 0.24)
  const decay = 1 - smooth((t - 2.02) / 1.37)
  const force = pre * decay
  const dark = 0.63 + 0.23 * smooth((t - 0.25) / 0.68) - 0.21 * smooth((t - 1.37) / 1.1)
  const d = t - 1.235
  const hit = d > 0 ? exp(-d * 8.7) : 0
  c.save()
  if (!viewport) c.scale(0.27, 0.27)
  const back = c.createRadialGradient(0, 0, 0, 0, 0, reach)
  back.addColorStop(0, 'rgba(19,23,50,' + 0.64 * force + ')')
  back.addColorStop(0.44, 'rgba(17,24,52,' + force * dark + ')')
  back.addColorStop(1, 'rgba(6,9,28,' + 0.93 * force + ')')
  c.fillStyle = back
  c.fillRect(-x, -y, w, h)
  c.translate(4.5 * hit * sin(112 * d), 3 * hit * cos(96 * d))
  if (path) igniteTrace(c, path, t)
  // Mirror the whole blast after the actual pointer path so all orbiting layers keep the same handedness.
  c.scale(spin, 1)
  const axis = spin === 1 ? origin : PI - origin
  if (d < 0) burstRays(c, t, r * (1 - smooth(t / 1.22)), reach, 0.75 * force, false)
  debris(c, t, r, reach, decay, false)
  if (d < 0) {
    gathering(c, t, r, axis)
    if (t > 1.05) {
      const a = smooth((t - 1.05) / 0.127)
      light(c, 0, 0, r * 0.59, r * 0.52, '78,135,255', a * 0.85)
      shine(c, 0, 0, 14, a, true)
      ion(c, 0, 0, a * 1.73, false)
    }
  } else {
    detonation(c, d, extent * (0.205 + 0.079 * strength), h, reach, axis)
  }
  sparks3d(c, t, r, reach, pre * (1 - smooth((t - 2.51) / 0.91)))
  debris(c, t, r, reach, decay, true)
  c.restore()
}
