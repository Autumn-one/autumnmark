import { ease, turn, unit, type Pen } from '../arcs/ink'
import {
  arc,
  coral,
  fade,
  flash,
  glow,
  line,
  noise,
  orbit,
  pearl,
  red,
  scatter,
  silver,
  smooth,
  sparks,
  violet
} from './ink'
import { sprite } from './sprites'

const { cos, sin, PI } = Math

export function impact(c: Pen, t: number, radius: number) {
  const a = fade(t)
  const size = radius * (0.18 + 0.79 * ease(t / 0.39) + t * 0.16)
  sprite(c, 'impact', 0, 0, size * 2, a, t * 0.27 - 0.16)
  arc(c, radius * 0.86 * ease(t / 0.63), t * 4, 5.45, coral, a * 0.77)
  flash(c, 0, 0, radius * 0.85, (1 - smooth(t / 0.79)) * 0.9, red)
  sparks(c, radius * 1.35, t, 42, a, 0.51)
}

export function guard(c: Pen, t: number, r: number) {
  const spread = ease(t / 0.39)
  const a = fade(t)
  glow(c, r * 0.38, -r * 0.28, r * 0.83, violet, a * 0.31)
  for (let i = 0; i < 6; i++) {
    const angle = -1.38 + i * 0.257 * spread - (1 - spread) * 0.25
    const length = (0.62 + 0.06 * i) * r * spread
    const x = cos(angle) * length
    const y = sin(angle) * length
    line(c, 0, 0, x, y, 1.1, silver, a * 0.67)
    flash(c, x, y, r * 0.1, a * fade(t * 1.4 - i * 0.09), silver, angle)
  }
  arc(c, r * spread * 0.81, -1.61, spread * 1.57, coral, a * 0.83)
  sprite(c, 'guard', 0, 0, r * (0.73 + 0.44 * spread), a, (spread - 1) * 0.6, 0.13, 0.85)
  flash(c, 0, 0, r * 0.41, a, silver, 0.3)
  c.translate(r * 0.32, -r * 0.29)
  sparks(c, r * 0.75, t, 45, a, -0.55)
}

export function charge(c: Pen, t: number, size: number, angle: number) {
  const r = size * (0.37 + 0.63 * ease(t * 0.86))
  const a = 0.48 + t * 0.5
  glow(c, 0, 0, r * 1.62, violet, 0.38 * a)
  sprite(c, 'orbit', 0, 0, r * 2.04, a, angle)
  orbit(c, r * 1.15, -angle * 0.78, 20, silver, 0.57 * a)
  arc(c, r * 1.19, -PI / 2, t * turn, pearl, 0.92, 1.55)
  sparks(c, r * 1.95, angle * 0.34, 68, a, -2.3, true)
  flash(c, 0, 0, r * (0.36 + 0.42 * t), a, pearl)
  for (const side of [-1, 1]) {
    const z = angle * 0.91
    flash(
      c,
      cos(z) * r * 0.89 * side,
      sin(z) * r * 0.89 * side,
      r * 0.36,
      0.94,
      side > 0 ? coral : silver,
      z
    )
  }
}

function shatter(c: Pen, t: number, r: number) {
  const a = fade(t, 0.12, 0.41)
  c.save()
  c.rotate(0.22)
  // The shard atlas is centered on the beam, with the point of impact one third from the left.
  sprite(c, 'shards', 0, 0, r * (0.92 + 0.55 * ease(t / 0.43) + t * 0.12), a, 0, 0.335, 0.67)
  c.restore()
  sparks(c, r * 1.03, t, 115, a, 0.26)
  scatter(c, r * 0.96, t, 8, a)
  for (let i = 0; i < 23; i++) {
    const angle = noise(i + 4) * turn + t * 0.3
    const distance = (0.1 + 0.93 * noise(i + 77)) * r * ease(t)
    const w = r * (0.008 + 0.029 * noise(i * 17))
    c.save()
    c.translate(cos(angle) * distance, sin(angle) * distance + t * t * r * 0.75)
    c.rotate(angle + t * 4.5)
    c.globalAlpha *= fade(t, 0.08, 0.52) * 0.78
    c.fillStyle = i % 4 ? '#a571c3' : '#fff5ff'
    c.beginPath()
    c.moveTo(-w, 0)
    c.lineTo(w, -w * 0.46)
    c.lineTo(w * 2.5, w * 0.064)
    c.lineTo(w * 0.4, w * 0.5)
    c.fill()
    line(c, -w, 0, w, -w * 0.46, 0.84, pearl, 0.94)
    c.restore()
  }
}

export function release(c: Pen, t: number, size: number, power: number) {
  const length = size * (0.58 + 0.42 * power)
  const x = cos(0.56) * length
  const y = -sin(0.56) * length
  const speed = ease((t - 0.05) / 0.2)
  const a = fade(t, 0.13, 0.51)
  const core = 1 - smooth((t - 0.16) / 0.45)
  glow(c, x * 0.63, y * 0.63, length * 0.61, violet, a * 0.34)
  sprite(
    c,
    'orbit',
    0,
    0,
    length * 0.45,
    (0.32 + 0.68 * core) * (1 - smooth((t - 0.42) / 0.44)),
    -0.56 - t * 1.9
  )
  for (let i = 0; i < 8; i++) {
    const offset = (noise(i) * 2 - 1) * (i < 2 ? 1 : 14) * core
    line(
      c,
      0,
      offset * 0.38,
      x * speed,
      y * speed + offset,
      i ? 0.45 + 0.56 * noise(i) : 3.6,
      i % 2 ? coral : silver,
      a * 0.93
    )
  }
  glow(c, (x * speed) / 2, (y * speed) / 2, length * 0.78, violet, a, 0.057, -0.56)
  flash(c, x * speed, y * speed, length * 0.4, fade(t, 0.08, 0.28), pearl, -0.56)
  if (t <= 0.12) return
  const phase = (t - 0.12) / 0.88
  if (phase > 0.49) {
    sprite(
      c,
      'feather',
      x * 0.75,
      y * 0.56 + length * phase * phase * 0.36,
      length * 0.24,
      fade((phase - 0.49) / 0.51),
      0.45 - phase * 2
    )
  }
  c.translate(x, y)
  line(c, 0, 0, x * 1.85, y * 1.85, 2.2, pearl, fade(phase, 0.12, 0.41))
  shatter(c, phase, length)
}

export function seal(c: Pen, t: number, size: number, spin: number) {
  const angle = spin * (t * 2.3 - 0.8)
  const a = fade(t, 0.18, 0.67)
  const r = size * ease(t / 0.34)
  glow(c, 0, 0, size * 1.56, red, 0.32 * a)
  arc(c, r * 1.16, 0, turn, coral, a * 0.62, 0.65)
  arc(c, r * 1.19, 0, turn, silver, a * 0.47, 1.1)
  orbit(c, r * 1.12, -angle, 36, red, a * 0.74)
  for (let i = 0; i < 4; i++) {
    const z = angle * turn * 0.4 + PI * 0.5 * i
    const x = cos(z) * r * 1.255
    const y = sin(z) * r * 1.255
    arc(c, r * 1.255, z - 1, 1, red, a * 0.8, 1.3)
    flash(c, x, y, r * 0.135, a, silver, z)
    sprite(c, 'feather', x, y, r * 0.39, a, z + 2.16)
  }
  sprite(c, 'seal', 0, 0, r * 2.04, a, -0.14 * spin * (1 - smooth(t / 0.44)))
  flash(c, 0, 0, size * 0.63, a * (1 - smooth((t - 0.25) / 0.25) + smooth((t - 0.72) / 0.21)))
  sparks(c, size * 1.8, (angle + 4) * 0.34, 95, a, spin * 2, true)
}

export function vermilionBird(c: Pen, t: number, r: number) {
  const a = fade(t, 0.27, 0.64)
  const lift = r * (0.77 * (1 - ease((t - 0.11) / 0.26)) - 0.09 * sin((t - 0.25) * 5.1))
  const span = r * (0.3 + 0.75 * ease((t - 0.06) / 0.31) + 0.16 * smooth((t - 0.39) / 0.5))
  glow(c, 0, 0, r * 1.78, red, a * 0.37)
  c.save()
  c.translate(0, r * 0.71)
  for (let i = 0; i < 5; i++) {
    arc(
      c,
      (0.4 + i * 0.24) * r * ease(t / 0.48),
      0,
      turn,
      i % 2 ? red : silver,
      fade(t, 0.12, 0.38) * (0.89 - 0.12 * i),
      1,
      0.13
    )
  }
  c.restore()
  if (t < 0.45)
    sprite(c, 'seal', 0, r * 0.32, r * 1.27 * ease(t / 0.2), fade(t / 0.45, 0.28, 0.42), t * 0.4)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = side * r * (1.27 + noise(i) * 1.29) * ease((t - 0.12) / 0.43)
      const y = r * (i * 0.17 - 0.88)
      c.save()
      c.globalAlpha *= a * (0.26 + 0.55 * noise(i + 21)) * (1 - smooth((t - 0.44) / 0.35))
      c.beginPath()
      c.moveTo(0, r * 0.46)
      c.bezierCurveTo(
        side * r * 0.63,
        -r * 0.37,
        x - side * r * 0.46,
        y + r * (0.34 - 0.23 * i),
        x,
        y
      )
      c.strokeStyle = i % 4 ? red : coral
      c.lineWidth = i % 3 ? 0.87 : 1.55
      c.stroke()
      if (i % 3 === 0) flash(c, x, y, 0.083 * r, 0.6, coral)
      c.restore()
    }
  }
  sparks(c, r * 2.45, unit((t - 0.12) * 1.14), 132, a, 0.48, false, 0.54)
  sprite(c, 'bird', 0, lift, span * 1.93, a)
  flash(c, 0, lift + r * 0.16, r * 0.41, a * 0.73, pearl, 0.1)
  scatter(c, r * 2.06, unit(t * 1.05), 16, a)
}

export function combo(c: Pen, t: number, r: number) {
  const a = fade(t)
  for (let i = 0; i < 3; i++) {
    const z = (i / 3) * turn - PI / 2 + ease(t / 0.57) * 0.41 - 0.37
    const x = cos(z) * r
    const y = sin(z) * r
    const f = ease(((t - 0.067 * i) * 1.21 - 0.12) * 4)
    line(
      c,
      x,
      y,
      x + (cos(z + turn / 3) * r - x) * f,
      y + (sin(z + turn / 3) * r - y) * f,
      1.8,
      red,
      a
    )
    line(c, x, y, 0, 0, 0.94, silver, a)
    glow(c, x, y, r * 0.83, red, a * 0.22)
    sprite(c, 'seal', x, y, r * 0.79 * ease((t - 0.065 * i) / 0.28), a)
  }
  sprite(c, 'impact', 0, 0, r * 1.15, a, PI / 3)
  flash(c, 0, 0, r * 0.64, a, pearl)
  orbit(c, r * 1.28, t, 16, coral, a * 0.66)
  sparks(c, r * 1.87, t, 66, a, 1.11)
}
