import { ease, turn, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import {
  arc,
  coral,
  fade,
  flash,
  glow,
  line,
  noise,
  pearl,
  red,
  silver,
  smooth,
  sparks,
  violet
} from './ink'
import { revealWings, sprite } from './sprites'
import { burst, gold, rose, smoothstep, stars } from './halo'

const { cos, sin, PI } = Math

export function spread(c: Pen, t: number, r: number) {
  const a = fade(t, 0.19, 0.58)
  const opening = ease(t / 0.63)
  const featherLight = 1 - smoothstep(t, 0.31, 0.74)
  glow(c, 0, 0, r * 1.3, red, a * 0.42, 0.37)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    const gradient = c.createLinearGradient(0, 0, r, 0)
    gradient.addColorStop(0, red + '00')
    gradient.addColorStop(0.52, rose + 'd0')
    gradient.addColorStop(1, gold + '88')
    for (let i = 0; i <= 10; i++) {
      const n = i / 10
      const p = ease((t - 0.02 * n) / 0.6)
      const x = r * p * (0.93 + 0.187 * n)
      const y = r * p * (-0.6 + 0.77 * n)
      c.save()
      c.globalAlpha *= a * (0.24 + 0.52 * n)
      c.beginPath()
      c.moveTo(0, r * 0.092)
      c.bezierCurveTo(x * 0.42, 0.083 * r, x * 0.89, y + 0.25 * r, x, y)
      c.lineWidth = i % 3 === 0 ? 1.21 : 0.65
      c.strokeStyle = gradient
      c.stroke()
      c.restore()
      if (i % 3 === 1) flash(c, x, y, r * 0.085, a * featherLight, gold, -0.16)
    }
    c.restore()
  }
  revealWings(c, r * (0.69 + opening * 0.42) * 1.59, opening, a)
  flash(c, 0, r * 0.071, r * 0.36, a, pearl)
  burst(c, r * 1.27, t, true, 74, 0.51, 0.41)
  for (let i = 0; i < 13; i++) {
    const seed = stars[i + 37]
    const p = Math.max(0, Math.min(1, (t - seed.p * 0.1) * 1.13))
    const z = seed.a - 0.7 * p
    const distance = r * (0.28 + 0.71 * seed.w) * ease(p * 1.38)
    const y = sin(z) * distance * 0.58 + r * 0.36 * p * p
    sprite(c, 'feather', cos(z) * distance, y, r * (0.1 + 0.07 * seed.q), fade(p), z + p * 3.8)
  }
}

export function veil(c: Pen, t: number, size: number, dx: number, dy: number) {
  const sweep = smooth((t - 0.31) / 0.69)
  const r = size * (0.71 - 0.59 * sweep)
  const direction = dx < 0 ? -1 : 1
  const a = fade(t)
  c.translate(dx * sweep, dy * sweep)
  glow(c, 0, 0, r, violet, a * 0.33)
  sprite(c, 'veil', 0, 0, r * 1.96, a, direction * (0.24 - t * 0.49))
  sparks(c, r * 1.29, t, 118, a, -1.15, true, 0.53)
  for (let i = 0; i < 31; i++) {
    const z = (((noise(i) + t * 0.88) % 1) - 0.5) * 2
    const y = -0.245 * r * sin(z * PI * 1.43) * direction + r * (noise(i + 18) - 0.5) * 0.44
    flash(c, z * r, y, r * (0.017 + 0.038 * noise(i)), a, i % 4 ? violet : silver, i)
  }
}

export function sweep(c: Pen, t: number, size: number, angle: number) {
  const a = fade(t)
  c.rotate(angle)
  sprite(c, 'sweep', 0, 0, size, a)
  for (let i = 1; i <= 3; i++) {
    const z = i * 0.25
    sprite(
      c,
      'feather',
      (z - 0.5) * size,
      sin(z * 5.85) * 0.106 * size,
      size * (0.08 + 0.127 * z),
      a * 0.88,
      0.16 + 1.68 * z
    )
  }
  flash(c, 0.46 * size, -0.06 * size, size * 0.145, a)
  sparks(c, size * 0.56, t, 51, a, 0.23, false, 0.43)
}

export function wheel(c: Pen, t: number, size: number, rotation: number, flow: number) {
  const a = fade(t)
  for (let i = 0; i < 21; i++) {
    const z = noise(i + 29)
    const p = (noise(i + 3) + ((rotation * (0.7 + 0.43 * z)) % 1) + 1) % 1
    const x = size * (((i % 5) / 4 - 0.5) * 0.75 + 0.11 * sin(flow * 3.1 + i) + (p - 0.5) * 0.24)
    const y = size * (0.5 - p)
    const r = size * (0.08 + 0.18 * z * z)
    const b = a * fade(p) * (0.44 + 0.56 * z)
    const tilt = i * 0.81 + rotation * 3
    sprite(c, 'feather', x, y, r, b, tilt)
    if (i % 2 === 0) flash(c, x, y, r * 0.24, b * 0.58, silver, tilt)
    line(c, x, y, x - r * 0.24, y + r * 0.45, 0.89, i % 3 ? coral : silver, b * 0.53)
  }
  sparks(c, size * 0.39, t, 65, a, 0.46, false, 0.59)
}

export function hoveringFeather(c: Pen, t: number, r: number) {
  const a = fade(t)
  c.save()
  c.translate(0, 0.48 * r)
  for (let i = 0; i < 4; i++) {
    const p = (t * 2.3 + 0.25 * i) % 1
    arc(c, (0.18 + p * 0.95) * r, 0, turn, i % 2 ? coral : silver, a * fade(p, 0.24, 0.45), 1, 0.19)
  }
  c.restore()
  sprite(c, 'feather', 0, r * 0.09 * sin(t * turn), r * 1.46, a, -0.42 + 0.16 * t)
  flash(c, -r * 0.33, r * 0.48, r * 0.34, a * 0.78, pearl)
  glow(c, 0, 0, r, red, a * 0.22)
  for (let i = 0; i < 17; i++) {
    const p = (t + noise(i + 1)) % 1
    flash(
      c,
      cos(turn * noise(i)) * r * (0.23 + p),
      r * (0.58 - 1.33 * p),
      r * (0.019 + 0.056 * noise(i)),
      a * fade(p),
      i % 2 ? coral : silver
    )
  }
}

export const trailTime = 520

export function featherTrail(
  c: Pen,
  marks: readonly { point: Point; born: number }[],
  now: number,
  full: boolean
) {
  let lastFeather = -Infinity
  let previous: Point | undefined
  for (const [i, { point, born }] of marks.entries()) {
    const age = (now - born) / trailTime
    const a = (1 - age) ** 1.6
    const prior = marks[i - 1]
    if (prior && born - prior.born < 110) {
      const { x, y } = prior.point
      const angle = Math.atan2(point.y - y, point.x - x)
      const wave = sin(age * turn * 1.7) * 12
      const strand = { x: point.x - sin(angle) * wave, y: point.y + cos(angle) * wave }
      line(c, x, y, point.x, point.y, 4.9 * a + 0.3, red, a * 0.5)
      line(c, x, y, point.x, point.y, 1.33, silver, a)
      if (previous) line(c, previous.x, previous.y, strand.x, strand.y, 1.7, coral, a * 0.8)
      previous = strand
      if (born - lastFeather >= 103) {
        sprite(
          c,
          'feather',
          strand.x,
          strand.y - age * 25,
          (full ? 48 : 32) * (1 - age * 0.48),
          a,
          angle + 0.75 + age
        )
        lastFeather = born
      }
    }
    glow(c, point.x, point.y - age * 24, 5, red, a)
    if (i === marks.length - 1) flash(c, point.x, point.y, 18, a, pearl)
  }
}
