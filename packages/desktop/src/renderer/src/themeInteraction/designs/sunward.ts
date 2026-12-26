import { dot, ease, turn, unit, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Shape } from './motion'

const { sin, cos, PI, min, max, pow } = Math

function smooth(n: number) {
  const k = unit(n)
  return k * k * (3 - 2 * k)
}

function noise(n: number) {
  const a = sin(n * 149.37 + 0.142) * 6987.262
  return a - Math.floor(a)
}

function layer(c: Pen, opacity: number, draw: () => void) {
  if (opacity < 0.002) return
  c.save()
  c.globalAlpha *= unit(opacity)
  draw()
  c.restore()
}

const outlines = new Map<string, Path2D>()

function outline(data: string) {
  const cached = outlines.get(data)
  if (cached) return cached
  const p = new Path2D(data)
  outlines.set(data, p)
  return p
}

function path(c: Pen, d: string | Path2D, color: string | CanvasGradient, width = 0) {
  const p = typeof d === 'string' ? outline(d) : d
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(p)
  } else {
    c.fillStyle = color
    c.fill(p)
  }
}

function ramp(c: Pen, x: number, y: number, endX: number, endY: number, colors: string[]) {
  const gradient = c.createLinearGradient(x, y, endX, endY)
  colors.forEach((v, i) => gradient.addColorStop(i / (colors.length - 1), v))
  return gradient
}

function halo(c: Pen, x: number, y: number, r: number, ink: string) {
  const wash = c.createRadialGradient(x, y, 0, x, y, r)
  wash.addColorStop(0, ink + 'ff')
  wash.addColorStop(0.32, ink + '8d')
  wash.addColorStop(1, ink + '00')
  c.fillStyle = wash
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function lineArc(c: Pen, r: number, a: number, b: number, w: number, color: string) {
  c.beginPath()
  c.arc(0, 0, r, a, b)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}

function star(c: Pen, x: number, y: number, r: number, alpha = 1) {
  layer(c, alpha, () => {
    c.translate(x, y)
    halo(c, 0, 0, r * 1.72, '#ffdea0')
    c.scale(r * 0.76, r)
    path(c, 'M0 -1.12Q.04 -.13 1 0Q.08 .06 0 1.12Q-.07 .12 -1 0Q-.1 -.11 0 -1.12', '#d98227')
    dot(c, 0, 0, 0.21, '#fffcea')
  })
}

function ringDust(c: Pen, t: number, amount: number, inner: number, lean: number) {
  for (let i = 0; i < amount; i++) {
    const k = i + 12
    const p = unit((t - 0.21 * noise(k * 7)) / 0.8)
    if (p <= 0 || p >= 1) continue
    const r = (inner + 48 * noise(k * 3)) * ease(p * 2.35) + pow(p, 4) * 17
    const a = k * 2.4 + 0.58 * p + 0.32 * noise(k * 1.8)
    const x = cos(a) * r
    const y = sin(a) * r * lean - 6 * p * p
    const w = 0.28 + 1.56 * pow(noise(k * 0.395), 3)
    const opacity = min(1, p * 6, (1 - p) * 3) * (0.5 + 0.5 * noise(k * 8))
    layer(c, opacity, () => {
      if (i % 11 === 1) {
        star(c, x, y, 3.1 + w * 1.95, 0.83)
      } else if (i % 4 === 1) {
        c.translate(x, y)
        c.rotate(a - 0.5)
        path(c, 'M-1 -1 L.6 -2.6 L1.5 1.8 L-.7 2.4Z', '#e6a24b')
      } else dot(c, x, y, w, i % 5 === 2 ? '#835991' : '#d98a33')
    })
  }
}

const blade =
  'M0 0C13 -3 16 -19 37 -19Q47 -19 55 -16Q67 -13 81 -18C70 -5 64 7 48 11Q39 15 26 12Q12 10 0 0Z'
const fold = 'M0 0Q24 -1 40 -6Q68 -14 81 -18C70 -5 64 7 48 11Q39 15 26 12Q12 10 0 0Z'
const tip = 'M0 0C16 -1 17 -12 37 -15C50 -18 60 -9 81 -18Q54 -3 42 -4Q25 1 0 0Z'
const thread =
  'M0 0Q23 -1 40 -6Q70 -13 81 -18M13 -.7Q27 -8 38 -10M31 -4Q45 -1 53 -6M16 3Q25 9 39 8M41 -6Q59 -6 74 -14'

const petalColors = {
  back: ['#9d3828', '#df6821', '#f2a835', '#ffce64', '#ffedbd'],
  sunlit: ['#cf5323', '#fca231', '#ffdc63', '#ffe999', '#fff9d7'],
  gold: ['#b64122', '#eb7621', '#ffb525', '#ffdf68', '#fff6b6']
}
const darkFold = ['#863026db', '#c44d16c9', '#e67a258c', '#e8ae3800']
const lightFold = ['#af371fb3', '#d9611777', '#f38b188c', '#ffce4c22']

function petal(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  size: number,
  open: number,
  shade: keyof typeof petalColors,
  seed: number
) {
  if (size < 0.002) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, open * size)
  const under = shade === 'back'
  path(c, blade, ramp(c, 7, 5, 80, -16, petalColors[shade]))
  path(c, fold, ramp(c, 3, 0, 67, -15, under ? darkFold : lightFold))
  path(c, tip, ramp(c, 8, 0, 65, -13, ['#ffb82822', '#ffdf6b55', '#fffcaca6']))
  path(c, blade, under ? '#af471dbb' : '#be621dcd', 0.83)
  path(c, thread, shade === 'sunlit' ? '#d48b3ca6' : '#a64522a6', 0.77)
  path(
    c,
    'M4 0Q20 1 46 -7Q24 0 15 1M21 -8Q35 -20 54 -13Q33 -18 21 -8M31 11Q47 13 60 3Q49 15 31 11',
    '#fff0a9'
  )
  path(c, 'M0 0Q14 6 25 4Q17 7 10 6 M1 0Q11 -1 29 -13L18 -4Z', '#9a361c7a')
  for (let j = 0; j < 11; j++) {
    const a = 6 + 48 * noise(seed * 8.73 + j * 1.24)
    dot(
      c,
      a,
      -0.16 * a + sin(a / 18) * 16 * (noise(seed + j * 4) - 0.5),
      0.35 + 0.43 * noise(8 * j),
      j % 3 ? '#9c471f66' : '#fffad2be'
    )
  }
  c.restore()
}

const ink = ['#bd9ad300', '#b68cd2', '#785398', '#543367', '#9163a6', '#d5aae000']
const gold = ['#efa44800', '#e89a34', '#b95825', '#e79327', '#ffc75c', '#ffe48700']
// Both edges follow the same tapered arc so the fine brush strands turn with the stroke.
function sweep(
  c: Pen,
  r: number,
  angle: number,
  length: number,
  thickness: number,
  colors: string[],
  bend: number,
  seed: number,
  tilt = 0
) {
  if (length < 0.01 || thickness < 0.01) return
  c.save()
  c.rotate(angle)
  const pointOnArc = (u: number, v: number, wave = 0): [number, number] => {
    const a = u * length
    const base = sin(u * PI)
    const profile = pow(max(0, base), 1.24) * (0.45 + 1.2 * u)
    const radius =
      r +
      bend * (u - 0.5) +
      thickness * profile * (v + 0.041 * sin(18 * u + seed) + wave) +
      tilt * base
    return [radius * cos(a), radius * sin(a)]
  }
  const start = pointOnArc(0, 0)
  const end = pointOnArc(1, 0)
  const gradient = ramp(c, ...start, ...end, colors)
  function strand(from: number, to: number, dist: number, width: number, offset: number) {
    const p = new Path2D()
    const steps = max(6, Math.ceil((to - from) * length * 20))
    for (let j = 0; j <= steps; j++) {
      const u = from + ((to - from) * j) / steps
      const w = sin(u * 13 + offset) * 0.027 + sin(offset + u * 67) * 0.008
      const pos = pointOnArc(u, dist, w)
      if (j === 0) p.moveTo(...pos)
      else p.lineTo(...pos)
    }
    for (let j = steps; j >= 0; j--) {
      const u = from + ((to - from) * j) / steps
      const w = sin(u * 13 + offset) * 0.017 + sin(offset + u * 39) * 0.008
      p.lineTo(...pointOnArc(u, dist + width, w))
    }
    return p
  }
  path(c, strand(0, 1, -0.46, 0.95, seed), gradient)
  path(c, strand(0.05, 0.98, 0.51, 0.09, seed + 5), gradient)
  path(c, strand(0.21, 0.85, -0.62, 0.075, seed + 9), gradient)
  for (let i = 0; i < 17; i++) {
    const k = i + seed * 36
    const a = 0.47 * noise(k)
    const b = 0.62 + 0.38 * noise(k * 7)
    const offset = 0.98 * (noise(k * 2.4) - 0.5)
    const width = 0.004 + 0.042 * noise(k * 5.12)
    path(c, strand(a, b, offset, width, k), i % 3 === 1 ? '#46224147' : '#fff2cc99')
  }
  path(c, strand(0.08, 0.98, 0.37, 0.035, seed + 12), '#fff7cf')
  c.restore()
}

function wind(c: Pen, t: number) {
  const out = smooth((t - 0.52) / 0.48)
  const bloom = ease(t / 0.32)
  layer(c, min(t * 14, 1 - smooth((t - 0.48) / 0.47)), () => {
    c.translate(-6, 7)
    c.rotate(-0.43)
    c.translate(0, -108)
    const tail = 1.38 * out
    const b = 1 - bloom
    const dark = ease(t / 0.43)
    sweep(c, 119, 0.6 + 1.17 * b - 0.19 * out, 1.99 * bloom - tail, 7.4, gold, -16, 6, -2)
    sweep(
      c,
      132,
      0.92 + 0.92 * (1 - dark) - 0.26 * out,
      1.65 * dark - tail * 0.9,
      6.4,
      ink,
      -24,
      7,
      -3
    )
    sweep(c, 95, 0.77 + 1.02 * b - 0.14 * out, 1.55 * bloom - tail * 0.78, 2.2, gold, -6, 8, 2)
    lineArc(c, 127, 0.52 + 1.04 * b - 0.17 * out, 2.18 - 0.62 * b - tail, 0.76, '#ad5f29')
    lineArc(c, 110, 0.79 + 0.9 * b - 0.16 * out, 2.38 - 0.69 * b - tail, 0.57, '#d18735')
    lineArc(c, 121, 2.36 - tail, 2.36 - tail + 0.31 * bloom, 0.76, '#b48cbb')
  })
  const points = [
    [-54, 27, -2.08, 0.65, 1.05],
    [-9, -1, -1.22, 0.82, 0.92],
    [35, -17, -0.44, 0.8, 1.04]
  ]
  for (let i = 0; i < points.length; i++) {
    const [targetX, targetY, angle, size, spread] = points[i]
    const u = unit((t - i * 0.052) / 0.896)
    const v = ease(u / 0.38)
    const drift = smooth((u - 0.42) / 0.58)
    const x = targetX * v + (i - 1) * 26 * drift + 13 * drift + v * (u - 0.36) * 20
    const y = targetY * v + 23 * (1 - v) - 24 * drift - v * (u - 0.36) * 14
    layer(c, min(u * 16, 1 - smooth((u - 0.54) / 0.46)), () => {
      layer(c, 0.45, () => halo(c, x + 5, y, 28, '#ffc135'))
      petal(
        c,
        x,
        y,
        angle + (0.66 - i * 0.55) * (1 - v) + drift * (i - 1.5) + (u - 0.37) * 0.44,
        size * v * (1 - 0.36 * drift),
        spread * (1 - 0.9 * drift),
        i === 0 ? 'back' : 'gold',
        37 + i
      )
    })
  }
  for (let i = 0; i < 44; i++) {
    const k = i + 30
    const p = unit((t - noise(k) * 0.21) / 0.77)
    const r = ease(2.2 * p)
    const x = (-100 + 202 * noise(1.71 * k)) * r + 13 * p * p
    const y = 15 - 0.46 * x - 0.003 * x * x + 65 * (noise(k) - 0.42) * r - 12 * p * p
    const size = 0.55 + noise(k * 4) * 1.42
    layer(c, sin(PI * p), () => {
      if (i % 13 === 0) star(c, x, y, size * 3.2)
      else dot(c, x, y, size * 0.87, i % 4 === 1 ? '#895789' : '#e19828')
    })
  }
  star(c, 4 * bloom, 12 - 6 * out, 9, bloom * (1 - out))
  star(c, 78 * bloom, -19 - 11 * out, 5.7, smooth((t - 0.22) / 0.13) * (1 - out))
  star(c, -36 * bloom, -47 - 11 * out, 5.2, smooth((t - 0.11) / 0.2) * (1 - out))
}

function flower(c: Pen, t: number) {
  const open = ease(t / 0.4)
  const drift = smooth((t - 0.56) / 0.44)
  ringDust(c, t, 73, 73, 0.89)
  layer(c, min(t * 14, 1 - smooth((t - 0.49) / 0.42)), () => {
    c.rotate(-0.84 + 1.38 * t)
    for (let j = 0; j < 2; j++) {
      c.rotate(PI)
      sweep(c, 86, 0.12, 2.24 * open, 6.4, ink, 18, 25 + j, -1)
      sweep(c, 94, 0.43, 1.84 * open, 2.3, gold, 19, 25 + j)
      lineArc(c, 98, 0.75, 0.76 + 1.28 * open, 0.7, '#c78a50')
    }
  })
  for (let j = 0; j < 2; j++) {
    const count = j === 0 ? 16 : 17
    for (let i = 0; i < count; i++) {
      const k = i + 23 * j
      const phase = i / count
      const wake = phase * 0.12 + 0.07 * noise(k)
      const p = unit((t - wake) / 0.29)
      if (p <= 0) continue
      const full = ease(p)
      const lift = smooth((t - 0.46 - 0.15 * noise(k * 2)) / 0.4)
      const a =
        turn * phase +
        j * 0.18 +
        noise(k * 2) * 0.09 -
        0.69 * (1 - full) +
        0.49 * t -
        0.136 +
        0.44 * lift
      const r = 24 * open + lift * (12 + noise(k) * 28)
      const x = cos(a) * r
      const y = sin(a) * r - 24 * lift * lift
      const size = (0.63 + noise(k * 8) * 0.11 - j * 0.126) * full * (1 - 0.6 * lift)
      const twist = 0.35 * (1 - full) - 0.09 + 0.19 * noise(k * 14) + lift * (0.9 + noise(k) * 2)
      layer(c, (1 - smooth((lift - 0.18) / 0.82)) * min(p * 6, 1), () => {
        petal(
          c,
          x,
          y,
          a + twist,
          size,
          (1.11 + 0.24 * noise(k * 2.9)) * (0.54 + 0.46 * full) * (1 - 0.47 * lift),
          j === 0 ? 'back' : i % 3 === 0 ? 'sunlit' : 'gold',
          k
        )
      })
    }
  }
  layer(c, open * (1 - smooth((t - 0.49) / 0.29)), () => {
    c.scale(open, open)
    c.rotate(t * 0.44)
    lineArc(c, 26, 0, turn, 4, '#843931')
    lineArc(c, 22.2, 0, turn, 0.8, '#d17825')
    for (let i = 0; i < 56; i++) {
      const a = (i * turn) / 56
      const r = 29 + 2 * noise(i * 22)
      dot(c, cos(a) * r, sin(a) * r, 1.52, i % 3 === 1 ? '#a64d2e' : '#6c3342')
      dot(c, cos(a) * 26, sin(a) * 26, 1.22, i % 3 === 2 ? '#f8bd44' : '#ffde81')
      if (i % 4 === 0) {
        dot(c, cos(a) * 21.8, sin(a) * 21.8, 1.28, '#a15b23')
        dot(c, cos(a) * 21.8, sin(a) * 21.8, 0.63, '#ffcc76')
      }
    }
  })
  star(c, 58 * open, 52 - 12 * drift, 10, smooth((t - 0.19) / 0.22) * (1 - drift))
  star(c, -61 * open, -38 - 10 * drift, 7, smooth((t - 0.1) / 0.18) * (1 - drift))
}

function guard(c: Pen, t: number) {
  const open = ease(t / 0.35)
  const fade = 1 - smooth((t - 0.65) / 0.35)
  const pass = ease(t / 0.55)
  const a = pass * 1.24 + t * 0.95 - 0.31 + (1 - fade) * 0.6
  const r = open * 58 + 9 * (1 - fade)
  ringDust(c, t, 78, 71, 0.87)
  layer(c, min(1, t * 11) * fade, () => {
    c.rotate(a - 1.37)
    for (let i = 0; i < 2; i++) {
      c.rotate(PI)
      sweep(c, 81, -1.52, 2.92 * open, 16.8, ink, 25, 14 + i, -5)
      sweep(c, 92, -1.19, 2.44 * open, 3.1, gold, 25, 9 + i, -4)
      sweep(c, 75, -1.07, 2.41 * open, 3.9, ink, 14, 17 + i, -4)
      lineArc(c, 92, -1.64, -1.64 + 2.18 * open, 0.71, '#8b6395')
      lineArc(c, 98, -0.9, -0.9 + 1.25 * open, 0.66, '#c88536')
    }
  })
  layer(c, min(1, t * 13) * fade, () => {
    c.rotate(-0.62 * (1 - open) + 0.1 * t)
    lineArc(c, r * 0.69, -1.57, turn * open - 1.57, 1.25, '#865d92')
    lineArc(c, r * 0.746, -1.57, turn * open - 1.57, 0.69, '#c68a3b')
    lineArc(c, r * 1.15, -1.57, turn * open - 1.57, 0.91, '#bc803e')
    lineArc(c, r * 1.19, -1.57, turn * open - 1.57, 0.52, '#c5853b')
    for (let i = 0; i < 64; i++) {
      const u = i / 64
      const phase = ease((t - 0.05 - u * 0.19) / 0.21)
      if (phase < 0.01) continue
      c.save()
      c.rotate(u * turn + PI / 8)
      c.translate(0, -r * 0.67)
      c.scale(phase, phase)
      if (i % 8 === 0) {
        path(c, 'M0 -1 L2 2 L0 7 L-2 2Z', '#884979')
      } else path(c, 'M0 0L0 3.3', i % 4 === 0 ? '#974821' : '#c58135', i % 4 === 0 ? 1.5 : 0.92)
      c.restore()
    }
    // Clockwise from Qian. The least significant bit is the outermost line.
    const figures = [7, 3, 2, 1, 0, 4, 5, 6]
    for (let j = 0; j < 8; j++) {
      const show = smooth((t - 0.065 - j * 0.027) / 0.138)
      if (show < 0.001) continue
      layer(c, show, () => {
        c.rotate((j * PI) / 4)
        c.translate(0, -r * 0.947)
        c.scale(show, show)
        c.fillStyle = ramp(
          c,
          -12,
          -8,
          11,
          8,
          j % 2 ? ['#9c4621', '#e49b33', '#a65129'] : ['#49295d', '#9667ad', '#58376f']
        )
        for (let k = 0; k < 3; k++) {
          const y = -9 + 7 * k
          if (figures[j] & (1 << k)) c.fillRect(-11, y, 22, 4)
          else {
            c.fillRect(-11, y, 9.1, 4)
            c.fillRect(1.9, y, 9.1, 4)
          }
        }
      })
      layer(c, show, () => {
        c.rotate(((j + 0.5) * PI) / 4)
        c.translate(0, -r * 0.937)
        path(c, 'M0 -4L1.87 0L0 4L-1.87 0Z', '#bc7533')
        dot(c, 0, 0, 0.76, '#fff6d9')
      })
    }
  })
  layer(c, fade * min(1, t * 8), () => {
    c.rotate(-0.34 + 0.44 * (t - 0.35))
    c.scale(1, 0.28)
    c.scale(open, open)
    for (let i = 0; i < 2; i++) {
      c.rotate(PI)
      const arcLength = 2.19 * pass
      if (arcLength > 0) {
        lineArc(c, 121, -0.08, -0.08 + arcLength * 0.42, 1.64, '#c58131')
        lineArc(c, 121, 0.08, 0.08 + arcLength * 0.28, 2.44, '#e0a142')
        lineArc(c, 127, -0.43, -0.43 + arcLength * 0.51, 0.98, '#9f78b0')
        sweep(c, 113, -0.67, arcLength * 0.72, 6.7, gold, 8, 3)
      }
      c.save()
      c.translate(121 * cos(arcLength * 0.29), 121 * sin(arcLength * 0.29))
      c.scale(1, 1 / 0.28)
      star(c, 0, 0, 8 + 2 * sin(17 * t))
      c.restore()
    }
  })
  for (let j = 0; j < 2; j++) {
    const angle = a + PI * j - 2.63 + t * 0.77
    const x = cos(angle) * 91 * open
    const y = sin(angle) * 91 * open
    star(c, x, y, 8.5, fade * open)
  }
}

const petals = { duration: 620, size: 0.59, draw: wind }
const sunflower = { duration: 920, size: 0.81, draw: flower }
const shield = { duration: 1240, size: 0.9, draw: guard }
const combo = (power: number) => power === 1 ? sunflower : petals

export const sunwardCombo: Shape = (c, { t, power }) => combo(power).draw(c, t)
export const trigramGuard: Shape = (c, { t }) => shield.draw(c, t)

export function sunwardBurst(
  kind: 'combo' | 'middle',
  power: number,
  full: boolean,
  point: Point,
  previous?: { center: Point; until: number }
) {
  const effect = kind === 'middle' ? shield : combo(power)
  const factor = full ? 1 / 0.72 : 1
  const size = factor * effect.size
  const tail = effect === sunflower ? previous : undefined
  const elapsed = tail ? petals.duration + performance.now() - tail.until : 0
  return {
    duration: effect.duration,
    radius: Math.ceil(150 * size),
    paint(c: Pen, age: number) {
      // A fast fifth tap can arrive while the first three petals are still in flight.
      if (tail && age < 118 && elapsed + age < petals.duration) {
        layer(c, 1 - smooth(age / 118), () => {
          c.translate(tail.center.x - point.x, tail.center.y - point.y)
          c.scale(petals.size * factor, petals.size * factor)
          wind(c, (elapsed + age) / petals.duration)
        })
      }
      c.save()
      c.scale(size, size)
      effect.draw(c, age / effect.duration)
      c.restore()
      // Keep the caret clear in CSS pixels at both intensity levels.
      const center = c.createRadialGradient(0, 0, 8, 0, 0, 16)
      center.addColorStop(0, '#000')
      center.addColorStop(1, '#0000')
      c.globalCompositeOperation = 'destination-out'
      c.globalAlpha = 1
      c.fillStyle = center
      c.fillRect(-16, -16, 32, 32)
    }
  }
}
