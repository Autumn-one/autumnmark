import { type Pen, turn as tau, unit as cl } from '../../arcs/ink'
import {
  dot,
  generator as rng,
  gradient as grad,
  line,
  path as shape,
  place,
  smooth,
  type Curve,
  type Pair
} from '../ink'

const { sin, cos, atan2 } = Math
export const step = (s: number, e: number, t: number) => smooth((t - s) / (e - s))
export const bell = (v: number, width: number) => Math.exp((-v * v) / (width * width))

export function glow(g: Pen, x: number, y: number, r: number, c: string, sy = 1) {
  if (r < 0.001) return
  place(g, x, y, 0, 1, sy, () => {
    const p = g.createRadialGradient(0, 0, 0, 0, 0, r)
    p.addColorStop(0, c)
    p.addColorStop(
      0.38,
      c.slice(0, 7) +
        Math.floor(parseInt(c.slice(7) || 'ff', 16) * 0.39)
          .toString(16)
          .padStart(2, '0')
    )
    p.addColorStop(1, c.slice(0, 7) + '00')
    dot(g, 0, 0, r, p)
  })
}
export function strokeXY(g: Pen, x: number, y: number, X: number, Y: number, col: string, w = 1) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(X, Y)
  g.strokeStyle = col
  g.lineWidth = w
  g.stroke()
}
export function glint(g: Pen, x: number, y: number, r: number, a = 0) {
  place(g, x, y, a, r, r, () => {
    glow(g, 0, 0, 2, '#ff9b32c4')
    shape(
      g,
      'M0 -1 Q.04 -.14 .19 -.08 L2.83 0 L.19 .08 Q.04 .14 0 1 Q-.04 .14 -.19 .08 L-2.83 0 L-.19 -.08 Q-.04 -.14 0 -1Z',
      '#fff4bc'
    )
    dot(g, 0, 0, 0.115, '#fffef2')
  })
}
// Each 216 × 712 cell includes 12 px of headroom. Reveal the shaft from its tip without stretching it.
export function mountainSpike(
  g: Pen,
  bone: HTMLImageElement,
  x: number,
  y: number,
  h: number,
  angle: number,
  thick: number,
  bank: number,
  light: number,
  amount: number,
  side: number,
  opacity = 1,
  split = 0
) {
  const rise = cl(amount)
  if (rise < 0.004 || h < 1) return
  const length = h / 674
  const width = length * thick * (0.82 + 0.18 * rise)
  const exposed = 12 + 674 * rise
  const top = light === 2 ? 2 : 1
  place(
    g,
    x,
    y,
    angle,
    side,
    1,
    () => {
      if (split > 0 && rise > 0.42) {
        const reach = cl((rise - 0.42) / 0.45)
        const b = h * (0.18 + 0.04 * bank)
        mountainSpike(
          g,
          bone,
          h * 0.022,
          -b,
          h * (0.35 + bank * 0.047),
          0.39 + 0.09 * bank,
          0.99,
          (bank + 1) % 3,
          top,
          reach,
          1
        )
        if (split > 1)
          mountainSpike(
            g,
            bone,
            -h * 0.019,
            -b * 0.74,
            h * 0.36,
            -0.61,
            1.28,
            (bank + 2) % 3,
            light,
            reach,
            -1
          )
      }
      g.drawImage(
        bone,
        light * 216,
        bank * 712,
        216,
        exposed,
        -108 * width,
        -exposed * length,
        216 * width,
        exposed * length
      )
    },
    opacity
  )
}
export function rock(
  g: Pen,
  bone: HTMLImageElement,
  x: number,
  y: number,
  r: number,
  a: number,
  k: number,
  op = 1
) {
  if (r < 0.1 || op < 0.003) return
  const i = k % 8
  place(
    g,
    x,
    y,
    a,
    1,
    1,
    () => {
      g.drawImage(
        bone,
        648 + (i % 4) * 160,
        660 + Math.floor(i / 4) * 160,
        160,
        160,
        -r,
        -r,
        r * 2,
        r * 2
      )
    },
    op
  )
}
export function petal(
  g: Pen,
  x: number,
  y: number,
  len: number,
  a: number,
  flutter: number,
  lit: boolean
) {
  place(g, x, y, a, len / 23, (len / 23) * flutter, () => {
    const c = lit ? ['#9b1815', '#ef3421', '#ff9252'] : ['#470d11', '#9c181b', '#e63a22']
    shape(
      g,
      'M-12 1C-4 -5 -9 -8 1 -10Q6 -8 10 -8C17 -3 11 5 2 4Q-5 2 -12 1Z',
      grad(g, -12, 1, 11, -6, ...c),
      lit ? '#ffad5e' : '#842220',
      0.42
    )
    shape(g, 'M-12 1Q1 .3 8 -6Q5 -2 12 -2Q9 6 -12 1Z', '#630c16ac')
    line(g, 'M-7 1Q3 -1 6 -5', '#ffb57470', 0.65)
  })
}
function sweep(g: Pen, points: Pair[], color: string | CanvasGradient, w = 0) {
  const p = new Path2D()
  points.forEach(([x, y], i) => {
    if (i) p.lineTo(x, y)
    else p.moveTo(x, y)
  })
  if (w) line(g, p, color, w)
  else shape(g, p, color)
}
export function band(
  g: Pen,
  curve: Curve,
  width: (u: number) => number,
  fill: string | CanvasGradient,
  trim?: string | null,
  trimWidth = 0.8,
  steps = 35
) {
  const upper: Pair[] = [],
    lower: Pair[] = []
  let last = curve(0)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const p = curve(u),
      next = curve(u + 0.002)
    const a = atan2(next[1] - last[1], next[0] - last[0])
    const radius = width(u)
    upper.push([p[0] + sin(a) * radius, p[1] - cos(a) * radius])
    lower.push([p[0] - sin(a) * radius, p[1] + cos(a) * radius])
    last = p
  }
  sweep(g, upper.concat(lower.reverse()), fill)
  if (trim) sweep(g, upper, trim, trimWidth)
}
export function wave(g: Pen, x: number, y: number, t: number, span: number, bright: string) {
  if (t < 0 || t >= 1) return
  const r = rng(3480)
  const reach = span * (1 - (1 - t) ** 2.2)
  place(
    g,
    x,
    y,
    -0.04 - t * 0.03,
    1,
    0.23,
    () => {
      for (let j = 0; j < 29; j++) {
        const a = r() * tau
        const d = reach * (0.83 + 0.28 * r())
        const len = 0.2 + r() * 0.93
        g.beginPath()
        g.arc(0, 0, d, a, a + len)
        g.lineWidth = (j % 2 ? 5 : 12) * r() + 0.8
        g.strokeStyle = j % 4 ? bright : '#db582b'
        g.stroke()
      }
    },
    1 - step(0.15, 1, t)
  )
}
