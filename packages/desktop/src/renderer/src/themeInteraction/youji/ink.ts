import { ease, turn, unit, wash, type Pen } from '../arcs/ink'
import { sprite } from './sprites'

export const silver = '#e2d8ff'
export const red = '#ff4836'
export const pearl = '#fff8ef'
export const coral = '#ff9892'
export const violet = '#b493ff'
const { cos, sin } = Math

export function noise(index: number) {
  const value = sin(index * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

export function smooth(t: number) {
  const u = unit(t)
  return u * u * (3 - 2 * u)
}

export function fade(t: number, rise = 0.14, fall = 0.61) {
  return smooth(t / rise) * smooth((1 - t) / (1 - fall))
}

// Hundreds of sparks share a small palette. Cache the falloff once per color and scale it at draw time.
const lights = new Map<string, OffscreenCanvas>()

function light(color: string) {
  const cached = lights.get(color)
  if (cached) return cached
  if (typeof OffscreenCanvas === 'undefined') return
  const canvas = new OffscreenCanvas(128, 128)
  const pen = canvas.getContext('2d')
  if (!pen) return
  const fill = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  fill.addColorStop(0, color)
  fill.addColorStop(0.08, color + 'dc')
  fill.addColorStop(0.18, color + '96')
  fill.addColorStop(0.42, color + '3b')
  fill.addColorStop(0.72, color + '0f')
  fill.addColorStop(1, color + '00')
  pen.fillStyle = fill
  pen.fillRect(0, 0, 128, 128)
  lights.set(color, canvas)
  return canvas
}

export function glow(
  c: Pen,
  x: number,
  y: number,
  radius: number,
  color: string,
  opacity: number,
  ratio = 1,
  tilt = 0
) {
  if (radius < 0.1 || opacity <= 0) return
  c.save()
  c.globalAlpha *= unit(opacity)
  c.translate(x, y)
  c.rotate(tilt)
  c.scale(1, ratio)
  const source = light(color)
  if (source) c.drawImage(source, -radius, -radius, 2 * radius, 2 * radius)
  else wash(c, 0, 0, radius, color)
  c.restore()
}

export function flash(
  c: Pen,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  color = silver,
  angle = 0
) {
  glow(c, x, y, radius, color, opacity * 0.34)
  glow(c, x, y, radius * 1.64, pearl, opacity * 0.81, 0.028, angle)
  glow(c, x, y, radius * 0.73, pearl, opacity * 0.84, 0.042, angle + Math.PI / 2)
  glow(c, x, y, radius * 0.21, pearl, opacity)
}

export function line(
  c: Pen,
  x: number,
  y: number,
  endX: number,
  endY: number,
  width: number,
  color: string | CanvasGradient,
  opacity: number
) {
  if (opacity <= 0 || width <= 0) return
  c.save()
  c.globalAlpha *= unit(opacity)
  c.lineWidth = width
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(endX, endY)
  c.stroke()
  c.restore()
}

export function arc(
  c: Pen,
  radius: number,
  start: number,
  length: number,
  color: string,
  opacity: number,
  width = 1,
  ratio = 1,
  x = 0,
  y = 0,
  rotation = 0
) {
  if (radius <= 0 || opacity <= 0) return
  c.save()
  c.globalAlpha *= unit(opacity)
  c.lineWidth = width
  c.strokeStyle = color
  c.beginPath()
  c.ellipse(x, y, radius, radius * ratio, rotation, start, start + length, length < 0)
  c.stroke()
  c.restore()
}

export function orbit(
  c: Pen,
  radius: number,
  angle: number,
  n: number,
  color: string,
  opacity: number
) {
  c.save()
  c.rotate(angle)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * turn + 0.1 * sin(i * 7 + angle)
    const r = radius * (1 + sin(i * 7 - angle) * 0.054)
    arc(
      c,
      r,
      a,
      0.12 + noise(i + 1) * 0.6,
      i % 3 === 0 ? pearl : color,
      opacity * (0.33 + 0.54 * noise(i)),
      i % 4 ? 0.72 : 1.4
    )
    if (i % 4 === 0) flash(c, cos(a) * r, sin(a) * r, radius * 0.08, opacity, color, a)
    else
      line(
        c,
        cos(a) * radius,
        sin(a) * radius,
        cos(a) * radius * 1.03,
        sin(a) * radius * 1.03,
        0.82,
        color,
        opacity
      )
  }
  c.restore()
}

const seeds = Array.from({ length: 132 }, (_, i) => ({
  angle: noise(i * 17) * turn,
  offset: noise(i) * 0.18,
  speed: 0.93 + noise(i * 2) * 0.29,
  radius: 0.24 + 0.81 * noise(i + 102),
  tail: 0.018 + noise(i * 33) * 0.11,
  color: [red, silver, coral, pearl, red][i % 5]
}))

export function sparks(
  c: Pen,
  radius: number,
  t: number,
  n: number,
  opacity: number,
  spin = 0.25,
  inward = false,
  ratio = 1
) {
  if (opacity <= 0) return
  for (let i = 0; i < n; i++) {
    const seed = seeds[i]
    const p = inward ? (t + seed.speed) % 1 : unit(t * seed.speed - seed.offset)
    const distance = seed.radius * radius
    const r = distance * (inward ? 1 - p * p : ease(p))
    const angle = seed.angle + spin * p
    const gravity = inward ? 0 : radius * p * p * 0.28
    const x = cos(angle) * r
    const y = sin(angle) * r * ratio + gravity
    const tail = seed.tail * (inward ? p : 1 - p)
    const end = r - tail * distance
    const a = opacity * fade(p, 0.085, 0.57)
    if (i % 7 === 1) glow(c, x, y, 4 + radius * 0.012, seed.color, a * 0.58)
    line(
      c,
      x,
      y,
      cos(angle - tail * spin) * end,
      sin(angle - tail * spin) * end * ratio + gravity,
      i % 10 ? 0.87 : 1.9,
      seed.color,
      a
    )
  }
}

export function scatter(c: Pen, radius: number, t: number, n: number, opacity: number) {
  for (let i = 0; i < n; i++) {
    const p = unit((t - noise(i) * 0.15) * 1.21)
    const r = radius * ease(p) * (0.46 + 0.5 * noise(i + 40))
    const angle = (turn * i) / n + 0.75 * p + 0.16 * sin(p * Math.PI + i)
    const y = sin(angle) * r * 0.77 + radius * p * p * 0.57
    const width =
      radius * (0.092 + 0.19 * noise(i + 400)) * (0.6 + 0.4 * Math.abs(cos(Math.PI * p * 2.5 + i)))
    sprite(c, 'feather', cos(angle) * r, y, width, opacity * fade(p), angle + 3.4 * p)
  }
}
