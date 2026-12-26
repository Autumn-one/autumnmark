import { unit as clamp, ease, type Pen } from '../arcs/ink'
import { smooth, shadow, textureShadow, sparkle, alpha, place, path, deep, generator } from './ink'
import { tip, fragment, shaft } from './spurs'

const { sin, cos, abs, min, atan2, PI } = Math

export const grow = (t: number, delay: number, span: number) => ease((t - delay) / span)
export const rise = (t: number, delay: number, span: number) => smooth((t - delay) / span)
export const lift = (t: number) => 1 - (1 - clamp(t)) ** 2.45

interface Growth {
  branches?: number
  shade?: number
  glow?: number
  mirror?: number
}

export function spur(
  g: Pen,
  x: number,
  y: number,
  dx: number,
  dy: number,
  width: number,
  variant: number,
  amount: number,
  options: Growth = {}
) {
  const progress = clamp(amount)
  const length = Math.hypot(dx, dy)
  if (progress * length < 1) return
  const { branches = 0, shade = 0, glow = 0, mirror = 1 } = options
  const w = length * width
  const skew = atan2(dx, -dy)
  const height = progress * length
  const breadth = width * (0.76 + 0.24 * lift(progress))
  g.save()
  g.translate(x, y)
  g.rotate(skew)
  g.scale(mirror, 1)
  // Reveal from the tip through a fixed ground plane so the bone keeps its proportions.
  g.beginPath()
  g.rect(-length, -length * 1.18, length * 2, length * 1.18 + 1)
  g.clip()
  const branch = (j: number) => {
    const phase = [0.43, 0.21, 0.62, 0.31, 0.52, 0.14][j]
    const sign = [-1, 1, 1, -1, -1, 1][j] * (variant & 1 ? 1 : -1)
    const h = length * phase
    const reach = lift((progress - phase - 0.13) / 0.27)
    if (reach < 0.005) return
    const a = length * (0.17 + 0.12 * abs(sin(variant * 21 + j)))
    const b = length * (0.085 + 0.115 * abs(cos(variant * 2.4 + j)))
    const ox = sign * (0.011 + (1 - phase) * 0.013) * w
    const X = ox + sign * b * reach
    const Y = -h - a * reach
    shadow(g, ox, -h, 0.25 * sign, a * 0.22, a * 0.42, '#3a322484')
    tip(g, ox, -h, X, Y, 0.79 + 0.14 * cos(j + variant), j + variant)
  }
  for (let j = 0; j < branches; j++) branch(j)
  g.save()
  if (shade) textureShadow(g, shade * 4.2, shade * 2, '#1b130ddd')
  shaft(g, variant, length, height, breadth)
  g.restore()
  if (shade > 0) {
    shadow(g, 1, -0.03 * height, 0.024, 0.153 * w, 0.14 * height, '#09272298')
  }
  if (glow > 0.02) {
    const sh = clamp(glow) * min(18, length * 0.085)
    sparkle(g, 0, -height + 2, sh, -0.41)
  }
  g.restore()
}

export function eruption(
  g: Pen,
  x: number,
  y: number,
  s: number,
  seed: number,
  t: number,
  density = 15
) {
  if (t <= 0 || t >= 1 || s < 3) return
  const rand = generator(492 + seed * 91)
  const force = 1 - smooth((t - 0.49) / 0.51)
  alpha(g, force, () => {
    for (let j = 0; j < density; j++) {
      const a = rand() * PI
      const l = s * (0.48 + 0.71 * rand())
      const X = x + l * cos(a) * t * 1.41
      const Y = y - l * sin(a) * (2.32 * t - 1.66 * t * t) + 0.35 * s * t * t
      const size = (0.035 + 0.122 * rand()) * s * (0.83 + t * 0.19)
      if (j % 3 === 0) fragment(g, X, Y, size, t * 6 + j, j + seed)
      else {
        place(g, X, Y, 6 * t + j, size / 13, size / 13, () => {
          path(g, 'M-7 2L-3 -5L6 -3L5 4L.1 6Z', j % 2 ? deep : '#425951')
          path(g, 'M-7 2L-3 -5L6 -3L0 -1Z', j % 2 ? '#9c9b81' : '#c4b59b')
        })
      }
    }
  })
}
