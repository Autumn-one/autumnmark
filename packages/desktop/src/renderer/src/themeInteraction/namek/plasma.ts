import { light, unit, smooth, rand, fract, wave, TAU, type Pen } from '../../themeMotion/namek/timing'
import { noise, palette } from '../../themeMotion/namek/aura'
import { lightningPath } from '../../themeMotion/namek/lightning'
import { texture } from './texture'

const { min, max, sin, cos, PI, pow, abs, floor } = Math
// Normalize the discharge to 500 units so wheel direction and trail length share a bounded set of paths.
const strokeCache = new Map<number, ReturnType<typeof lightningPath>>()
const blue = '48,145,255',
  gold = '255,158,16'

export function shine(c: Pen, x: number, y: number, r: number, opacity: number, amber = false) {
  if (r < 0.2 || opacity <= 0) return
  light(c, x, y, r * 2.5, r * 2.5, amber ? gold : blue, opacity * 0.6, 'source-over')
  light(c, x, y, r, r, amber ? '255,221,37' : '94,248,255', opacity * 0.89, 'source-over')
  light(c, x, y, r * 0.51, r * 0.51, '255,255,235', opacity, 'source-over')
}

export function ion(c: Pen, x: number, y: number, v: number, amber: boolean) {
  c.save()
  c.globalAlpha *= unit(v)
  c.translate(x, y)
  c.rotate(-0.28)
  c.scale(v, v)
  c.shadowBlur = 6
  c.shadowColor = amber ? '#ff8900' : '#119bff'
  c.fillStyle = amber ? '#fff9e1' : '#f8feff'
  c.fill(new Path2D('M-26 .3L-4 -1 -1 -2 -.8 -10 1 -2 3 -.8 21 0 3 1 1 2 0 12 -1 3 -3 1Z'))
  c.beginPath()
  c.arc(0, 0, 2.65, 0, TAU)
  c.fill()
  c.restore()
}

export function zap(
  c: Pen,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  seed: number,
  amount: number,
  amber = false,
  bow = 0,
  small = false
) {
  if (amount <= 0.015 || width < 0.075) return
  const span = Math.hypot(x2 - x1, y2 - y1)
  if (span < 2) return
  const index = ((floor(seed) % 43) + 43) % 43
  const key = index + 43 * (bow + 2) + (small ? 230 : 0)
  let tree = strokeCache.get(key)
  if (!tree) {
    const spine = []
    for (let i = 0; i <= 8; i++) {
      const t = i / 8
      spine.push([
        t * 500 + sin(t * PI) * (rand(index + i) * 51 - 25),
        sin(t * PI) * (91 * bow + (rand(index * 22 + i * 77) - 0.5) * (small ? 53 : 111))
      ])
    }
    tree = lightningPath(spine, index * 151 + 72, small ? 7 : 10, small ? 0.37 : 0.61, small ? 1 : 5)
    strokeCache.set(key, tree)
  }
  const scale = span / 500
  const size = min(16, width / scale)
  const alpha = unit(amount) * c.globalAlpha
  c.save()
  c.translate(x1, y1)
  c.rotate(Math.atan2(y2 - y1, x2 - x1))
  c.scale(scale, scale)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const color = amber ? '#ff8a02' : '#006fff'
  for (const { spine, outline, level, width: w } of tree) {
    if (level > 0 && span < 30) continue
    const w2 = size * (level === 0 ? 1 : w / 10)
    c.globalAlpha = alpha * (level ? 0.68 : 1)
    if (!level) {
      c.shadowColor = color
      c.shadowBlur = max(3, width * 4.8)
      c.strokeStyle = amber ? '#f06600' : '#1857e5'
      c.lineWidth = 1.3 * w2
      c.stroke(outline)
      c.shadowBlur = 0
    }
    c.strokeStyle = level ? color : amber ? '#ffba00' : '#29aeff'
    c.lineWidth = w2 * (level ? 1.19 : 0.86)
    c.stroke(outline)
    c.fillStyle = level ? (amber ? '#ffe876' : '#99eaff') : '#fff'
    c.fill(outline)
    c.lineWidth = w2 * 0.27
    c.strokeStyle = amber ? '#fffecc' : '#d9ffff'
    c.stroke(spine)
  }
  c.restore()
}
const largeFlame = texture(144, 216)
const smallFlame = texture(36, 54)

export function jet(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  t: number,
  intensity: number,
  phase = 0
) {
  if (intensity < 0.01 || w < 1 || h < 1) return
  const target = w < 35 ? smallFlame() : largeFlame()
  if (!target) return
  const { pen: stream, image: surface, pixels: inkView } = target
  const step = 144 / surface.width
  const clock = t * 252 + phase * 71
  let k = 0
  for (let row = 0; row < 216; row += step) {
    const u = 1 - row / 216
    const foot = smooth(15 * u)
    const height = smooth((1 - u) * 4)
    const vy = row * 0.58 + clock
    const width = 8 + 29 * pow(sin(PI * u ** 0.73), 0.68)
    const bend = u * (sin(u * 8 + clock * 0.017 + phase) * 11 + noise(73, vy) * 24)
    for (let col = 0; col < 144; col += step) {
      const dx = col - 72 - bend
      const v = dx * 2.9 + phase * 137
      const swirl = noise(v * 0.57, vy * 0.57) * 28
      const burst = noise(v + swirl, vy)
      const fold = noise(v * 1.92 + swirl * 2 + burst * 23, vy * 1.89 + phase)
      const streak = noise(v * 5 + fold * 19, vy * 3 + 56)
      const plume =
        1.06 - 0.52 * u - 0.72 * abs(dx / width) + (0.21 + 0.62 * u) * burst + 0.3 * fold + 0.092 * streak
      const value =
        plume * foot * height * smooth((72 - abs(dx)) / 14) +
        0.11 * unit(1 - abs(burst + fold * 0.26 - 0.33) * 9) * foot * height
      inkView[k++] = palette[max(0, min(1023, (value * 1023) | 0))]
    }
  }
  stream.putImageData(surface, 0, 0)
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.globalAlpha *= unit(intensity)
  c.drawImage(stream.canvas, -w * 0.5, -h, w, h)
  c.restore()
}

export function shards(
  c: Pen,
  x: number,
  y: number,
  t: number,
  count: number,
  r: number,
  heading: number,
  aperture: number,
  amber = true
) {
  c.save()
  c.translate(x, y)
  for (let i = 0; i < count; i++) {
    const p = fract(t * (0.8 + rand(i + 19) * 0.52) + rand(71 * i))
    const angle = heading + aperture * (rand(i * 116) - 0.5) + sin(p * 5 + i) * 0.12
    const len = r * (0.14 + 0.91 * rand(i * 13)) * p
    const w = 0.68 + rand(i + 288) * 1.25
    c.save()
    c.rotate(angle)
    c.translate(len, 0)
    c.globalAlpha *= sin(PI * p) ** 0.6
    c.fillStyle = amber ? (i % 3 ? '#ffaf0c' : '#ff7206') : i % 3 ? '#2091ff' : '#43e2ff'
    c.beginPath()
    c.moveTo(w * 1.5, 0)
    c.lineTo(0, w * 0.72)
    c.lineTo(-2 - w * rand(91 + i) * 6, 0)
    c.lineTo(0, -w * 0.63)
    c.closePath()
    c.fill()
    c.restore()
  }
  c.restore()
}

export function halo(
  c: Pen,
  x: number,
  y: number,
  r: number,
  angle: number,
  t: number,
  amp: number,
  amber = false,
  steps = 9,
  aspect = 1
) {
  if (r < 0.2 || amp < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(1, aspect)
  const sample = (step: number): [number, number] => {
    const theta = (TAU * step) / steps
    const radius = r * (1 + 0.056 * wave(t, 9, 3 * theta) + 0.043 * cos(theta * 4 + t * 13))
    return [radius * cos(theta), radius * sin(theta)]
  }
  for (let i = 0; i < steps; i++) {
    const p = sample(i),
      q = sample(i + 1)
    const a = amp * (0.6 + 0.4 * sin(i * 3.37 + t * 10))
    zap(c, ...p, ...q, 1.35 + amp * 0.53, i * 5 + floor(t * 9), a, amber, -1, true)
    if (i % 3 === 0) ion(c, ...p, a * 0.81, amber)
  }
  c.restore()
}
