import { light, TAU, unit, smooth, fract, rand, mix, type Pen } from '../../themeMotion/namek/timing'
import { ion } from './plasma'

const { min, max, sin, cos, PI, exp } = Math

export function burstRays(c: Pen, t: number, radius: number, reach: number, alpha: number, burst: boolean) {
  if (alpha < 0.01) return
  c.save()
  for (let i = 0; i < 114; i++) {
    const u = fract(rand(i * 71) + t * (0.72 + rand(i + 121) * 1.3))
    const p = burst ? u : 1 - u
    const a = i * 2.4 + (0.21 * t + rand(52 + i) * 0.27)
    const far = reach * (0.31 + 0.8 * rand(i + 85))
    const start = radius + (far - radius) * p
    const length = (0.07 + 0.58 * rand(i * 116)) * far * (burst ? 1 : 0.63)
    const side = sin(a * 5 + 27 * i) * 3.67
    const w = 0.3 + rand(i * 58) * 2.2
    c.save()
    c.rotate(a)
    c.globalAlpha = alpha * (0.24 + 0.66 * rand(i + 81)) * sin(u * PI)
    c.fillStyle = i % 12 === 0 ? '#72ddff' : i % 4 ? '#ffdd54' : '#fffdf4'
    c.beginPath()
    c.moveTo(start, 0)
    c.lineTo(start + length * 0.85, side)
    c.lineTo(start + length * 1.32, side + w)
    c.lineTo(start + length * 0.37, side * 0.4 + w * 0.69)
    c.closePath()
    c.fill()
    c.restore()
  }
  c.restore()
}
const meshFaces = [
  [0, 1, 2],
  [0, 2, 3],
  [0, 3, 4],
  [0, 4, 5],
  [0, 5, 1],
  [6, 2, 1],
  [6, 3, 2],
  [6, 4, 3],
  [6, 5, 4],
  [6, 1, 5]
]
const fragments = Array.from({ length: 53 }, (_, i) => {
  const vertices = [[0.19, -0.14, 0.87]]
  for (let j = 0; j < 5; j++) {
    const a = (TAU * (j + rand(j * 7 + i) * 0.27)) / 5
    vertices.push([(rand(i + j * 4) * 0.55 + 0.72) * cos(a), sin(a) * 0.81, rand(17 * i + j) * 0.53 - 0.25])
  }
  vertices.push([-0.21, 0.06, -0.72])
  return vertices
})

function flyingRock(c: Pen, n: number, x: number, y: number, z: number, phase: number, scale: number) {
  const ax = cos(phase * 0.83),
    ay = sin(phase * 0.83),
    bx = cos(phase),
    by = sin(phase)
  const verts = fragments[n].map(([u, v, w]) => {
    const left = ax * u - ay * w,
      front = ay * u + ax * w
    const height = bx * v - by * front,
      depth = by * v + bx * front
    const perspective = (scale * 4) / (4 - depth)
    return [left * perspective, height * perspective, depth * scale]
  })
  const norm = max(1, Math.hypot(x, y))
  c.save()
  c.translate(x, y)
  c.lineJoin = 'round'
  for (const [i, j, k] of meshFaces) {
    const v = verts[i],
      u = verts[j],
      w = verts[k]
    const a = u[0] - v[0],
      b = u[1] - v[1],
      d = u[2] - v[2],
      e = w[0] - v[0],
      f = w[1] - v[1],
      g = w[2] - v[2]
    const nx = b * g - d * f,
      ny = d * e - a * g,
      nz = a * f - b * e
    if (nz <= 0) continue
    const side = -(nx * x + ny * y) / norm / max(0.1, Math.hypot(nx, ny, nz))
    const lit = unit(0.24 + 0.8 * side + z * 0.13)
    const amber = lit ** 1.7
    c.beginPath()
    c.moveTo(v[0], v[1])
    c.lineTo(u[0], u[1])
    c.lineTo(w[0], w[1])
    c.closePath()
    c.fillStyle = 'rgb(' + (26 + 215 * lit) + ',' + (22 + 107 * amber) + ',' + (47 + 45 * lit) + ')'
    c.fill()
    c.strokeStyle = side > 0.53 ? '#ffd683' : '#2a1b38'
    c.lineWidth = side > 0.53 ? 1 : 0.37
    c.stroke()
  }
  c.restore()
}

export function debris(c: Pen, t: number, r: number, reach: number, fade: number, front: boolean) {
  const time = t - 1.235
  for (let i = front ? 40 : 0; i < (front ? 53 : 40); i++) {
    const z = rand(i + 888)
    const a0 = i * 2.3997 + rand(i * 11)
    const drift = unit((time - rand(i + 43) * 0.16) / 1.73)
    const speed = 1 - (1 - drift) ** (front ? 3.55 : 2.6)
    const tilt = (0.61 * min(1.2, t) + 0.49 * speed) * (0.4 + 0.62 * z)
    const theta = a0 + tilt
    const prepare = 0.09 + 0.91 * smooth(t / 0.51)
    const distance =
      r * (1.18 + 0.97 * rand(i + 90)) * (1 - 0.38 * smooth((t - 0.51) / 0.73)) +
      reach * (front ? 1.7 : 0.81) * (0.31 + 0.85 * z) * speed
    const x = cos(theta) * distance,
      y = sin(theta) * distance * 0.85 + reach * 0.41 * drift * drift + sin(i + t * 5) * 6
    const depth = (front ? 0.7 : 0.24) + drift * 0.9
    const size = (3.2 + 11 * rand(i + 987)) * depth * prepare
    c.save()
    c.globalAlpha *= fade * smooth(t / 0.37) * unit(1.3 - drift)
    flyingRock(c, i, x, y, z, i + t * (0.8 + z * 1.92) + speed * 3.67, size)
    c.restore()
  }
}

export function sparks3d(c: Pen, t: number, r: number, reach: number, alpha: number) {
  const after = max(0, t - 1.217)
  const ember = unit((after - 0.63) * 1.96)
  const inward = smooth((t - 0.16) / 1.04)
  const speed = 1 - exp(-after * 2.82)
  c.save()
  c.globalCompositeOperation = ember > 0.36 ? 'source-over' : 'lighter'
  for (let i = 0; i < 205; i++) {
    const seed = i * 73.33
    const delay = rand(seed + 6) * 0.9
    const z = rand(seed + 162)
    const motion = unit(after / (1.8 + delay))
    const v = unit((inward - 0.27 * delay) * 1.31)
    const a = TAU * rand(seed) + (v * (1.7 + z * 2.11) + 0.58 * speed)
    const start = (1 - v) * reach * (0.32 + rand(seed + 431) * 0.9) + r * 0.09
    const length = start + speed * reach * (0.08 + 1.05 * rand(seed + 322))
    const x = cos(a) * length + after * 11
    const y = sin(a) * length * 0.79 + motion * motion * r * (0.34 + z * 1.15) - motion * r * (0.85 + delay)
    const rad = (0.31 + rand(i * 39 + 58) ** 3 * 1.95) * (1 + speed * z)
    const tail = rad * (1.5 + speed * 14 * exp(-after * 2.38) + (1 - speed) * 5 * inward + ember * 1.54)
    c.save()
    c.translate(x, y)
    c.rotate(mix(a + 0.45 + motion * 0.9, -1.47 + sin(i + t) * 0.35, ember))
    c.globalAlpha = alpha * unit(0.52 + 0.47 * sin(t * 13 + i) + 0.35 * speed) * (1 - smooth(motion * 0.69))
    c.fillStyle = i % 11 === 0 ? '#5dceff' : i % 4 ? (ember > 0.54 ? '#ff9e08' : '#ffbf28') : '#fffbd3'
    c.beginPath()
    c.moveTo(rad, 0)
    c.lineTo(-tail, rad * 0.32)
    c.lineTo(0, rad * 0.84)
    c.closePath()
    c.fill()
    if (i % 6 === 0) light(c, 0, 0, rad * 4, rad * 3, '255,145,0', alpha * 0.51)
    if (i % 13 === 0 && ember > 0.32) ion(c, 0, 0, rad * 0.22 * alpha, true)
    c.restore()
  }
  c.restore()
}
