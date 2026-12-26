import { unit as clamp, ease, type Pen } from '../arcs/ink'
import type { Shape } from '../designs/motion'
import type { Point } from '../canvas'
import {
  alpha,
  arc,
  brush,
  deep,
  dot,
  generator,
  gradient,
  haze,
  line,
  path,
  place,
  red,
  shadow,
  smooth,
  streak,
  type Curve
} from './ink'
import { lift, rise, spur, eruption } from './growth'
import { redPetal } from './camellia'
import { fragment } from './spurs'

const { sin, cos, PI, min, max, abs } = Math
const lifespan = 792
const reverseMs = 196

interface Shoot {
  anchor: Point
  angle: number
  index: number
  born: number
  retireAt: number
  strength: number
}

// A scroll impulse can outlive the next one. Each pane owns its queue and keeps the
// original heading and anchor of every emerged spike, even after a reversal.
export class BoneWave {
  readonly center: Point = { x: 0, y: 0 }
  private readonly shoots: Shoot[] = []
  private next = 0
  private index = 0
  private angle = 0
  private drive = 0
  private anchor: Point = { x: 0, y: 0 }
  private emitUntil = -Infinity
  private updated = 0

  constructor(private readonly scale: number) {}

  get until() {
    return this.emitUntil + lifespan
  }

  feed(point: Point, dx: number, dy: number, box: DOMRect, now: number) {
    this.center.x = point.x
    this.center.y = point.y
    const angle = Math.atan2(dx, -dy)
    const changed = cos(angle - this.angle) < 0.52
    if (changed || now > this.emitUntil + 100) {
      if (changed) {
        for (const spike of this.shoots) spike.retireAt = min(spike.retireAt, now)
      }
      this.next = now
      this.index = 0
    }
    const margin = 122 * this.scale
    const inset = 104 * this.scale
    this.anchor = {
      x: max(box.left + margin, min(box.right - margin, point.x + sin(angle) * inset)),
      y: max(box.top + margin, min(box.bottom - margin, point.y - cos(angle) * inset))
    }
    const power = clamp(Math.hypot(dx, dy) / 123)
    this.angle = angle
    this.drive = min(1, 0.32 + 0.43 * power + (changed ? 0 : this.drive * 0.61))
    this.emitUntil = now + 496 + 166 * this.drive
    this.updated = now
  }

  paint(g: Pen, now: number, draw: Shape, accent: string) {
    this.drive *= Math.exp(-max(0, now - this.updated) / 485)
    this.updated = now
    while (this.next <= min(now, this.emitUntil)) {
      this.shoots.push({
        anchor: this.anchor,
        index: this.index,
        angle: this.angle,
        born: this.next,
        retireAt: Infinity,
        strength: 0.93 + 0.081 * this.drive
      })
      this.index++
      this.next += 110 - 43 * this.drive
    }
    while (this.shoots.length) {
      const first = this.shoots[0]
      if (now < min(first.born + lifespan, first.retireAt + reverseMs)) break
      this.shoots.shift()
    }
    for (let j = this.shoots.length - 1; j >= 0; j--) {
      const s = this.shoots[j]
      g.save()
      g.translate(s.anchor.x, s.anchor.y)
      g.scale(this.scale, this.scale)
      g.rotate(s.angle)
      g.scale(1, s.strength)
      draw(g, {
        t: (now - s.born) / lifespan,
        i: s.index,
        a: s.angle,
        power: 1 - rise(now, s.retireAt, reverseMs),
        accent
      })
      g.restore()
    }
  }
}

// Each upward-facing root specifies its lateral offset, base, lean and length.
const ridge = [
  [-73, 125, 16, 87],
  [21, 119, 20, 117],
  [109, 106, 22, 104],
  [-15, 99, 15, 134],
  [-122, 88, 3, 132],
  [67, 74, 38, 155],
  [-71, 63, 16, 167],
  [10, 42, 31, 197],
  [113, 24, 10, 108],
  [-38, 2, 13, 125],
  [58, -13, 19, 113],
  [-104, -30, 18, 97],
  [1, -52, 14, 89]
]

function shape(index: number) {
  const n = index % ridge.length
  const bank = Math.floor(index / ridge.length)
  const seed = 53 + index * 119
  const rand = generator(seed)
  const [lateral, base, lean, h] = ridge[n]
  const side = bank % 2 === 0 ? 1 : -1
  const sway = (rand() - 0.5) * 11
  const length = h * (0.966 + rand() * 0.067)
  const x = side * (lateral + sway)
  const y = base + (rand() - 0.5) * 8
  return {
    index,
    seed,
    x,
    y,
    dx: side * (lean + sway),
    length,
    width: 1.05 + rand() * 0.23,
    delay: 154 + rand() * 73,
    life: lifespan - 40 * rand()
  }
}

function fracture(g: Pen, x: number, y: number, w: number, index: number, age: number) {
  if (w < 0.2) return
  const r = generator(index + 273)
  place(g, x, y, -0.106, w / 41, w / 41, () => {
    shadow(g, 0, 0, 0, 54, 13, '#081917b2')
    const fog = gradient(
      g,
      -42,
      0,
      48,
      0,
      '#234c4300',
      '#0e3028',
      '#081e1a',
      '#102820',
      '#294d4400'
    )
    path(
      g,
      'M-53 3L-29 -3L-25 -6L-13 -4L-10 -8L1 -5L6 -9L19 -6L21 -4L49 -2L31 1L22 5L8 3L2 7L-6 4L-19 6L-21 4Z',
      fog
    )
    path(g, 'M-30 3L-17 -1L-11 3L-1 2L13 -2L25 0L12 6L-6 8L-22 6Z', '#23463e')
    line(g, 'M-26 1L-8 4L8 0L18 2L28 -1', '#a09262', 0.92)
    for (let i = 0; i < 9; i++) {
      const u = r() - 0.5
      const X = u * 81,
        Y = abs(u) * 6 - 1.9
      const d = 3 + 6 * r()
      const b = i % 3
      path(
        g,
        'M' + X + ' ' + Y + 'l' + -d + ' 3l' + d * 0.42 + ' -6l' + d + ' -1Z',
        b === 1 ? '#758371' : b === 2 ? '#08251f' : '#213d33'
      )
    }
    if (age < 275) {
      const t = age / 275
      alpha(g, 1 - t, () => {
        arc(g, 0, 0, 23 + 33 * ease(t), 0.2, 3.4, '#b34220', 1.45, 0.21)
        arc(g, 0, 0, 30 + 40 * ease(t), 2.7, 6.24, '#163831', 1.35, 0.21)
        haze(g, 0, 0, 27, '#f7b55b9f')
      })
    }
  })
}

function inkWake(g: Pen, s: ReturnType<typeof shape>, age: number, cut: number) {
  const a = age / s.life
  const stay = (1 - smooth((a - 0.58) / 0.42)) * (1 - cut)
  const p = lift(a / 0.3)
  if (p <= 0 || stay < 0.01) return

  const x = s.x,
    y = s.y,
    h = s.length
  const side = s.index % 2 ? 1 : -1
  alpha(g, stay, () => {
    if (h > 100)
      streak(
        g,
        x - side * 10,
        y + 15,
        x + s.dx * p - side * 19,
        y - (h + 9) * p,
        4.3,
        '#23473a93',
        s.seed,
        0.26 * a,
        0.96,
        6 * side
      )
    line(g, 'M' + (x - 14) + ' ' + (y + 2) + 'l-16 4 -6 -3 -19 6', '#193c3277', 0.87)
    if (h > 120) {
      const rand = generator(s.seed)
      for (let k = 0; k < 7; k++) {
        const q = rand()
        const X = x - 24 + 48 * rand() + q * s.dx
        const Y = y - q * h * (p * 0.6 + 0.44 * a)
        const col = k === 2 ? red : deep
        dot(g, X, Y, 0.75 + rand() * 0.8, col, 2 + 4 * rand(), s.dx / h)
      }
    }
  })
}

export const wheelSpike: Shape = (g, phase) => {
  const age = phase.t * lifespan
  const s = shape(phase.i)

  if (age < 0 || age >= s.life) return
  const t = age / s.life
  const cut = 1 - phase.power
  inkWake(g, s, age, cut)
  const retract = rise(t, 0.49, 0.51)
  const disappear = max(cut, retract)
  const thrust = lift(age / s.delay)
  const growth = thrust * (1 - 0.7 * disappear)
  const opacity = smooth(age / 45) * (1 - rise(disappear, 0.11, 0.89))
  if (opacity < 0.003) return

  const { x, y, dx, length: h, seed, index: i } = s
  const l = y - h * growth
  const glow = clamp(1 - abs(age / s.delay - 0.84) / 0.49)
  const rand = generator(seed)
  const w = (0.18 * h + 7) * (0.46 + 0.54 * growth)
  const drift = (dir: number) => Math.sign(dx) * dir
  alpha(g, opacity, () => {
    const trail = gradient(g, x, y, x + dx, l, '#0e342be3', '#264b4294', '#29514320')
    streak(g, x - 3, y + 4, x + dx * growth - 3, l - 3, 11, trail, seed, 0.05, 0.99, drift(2.9))
    if (i % 2 === 0)
      streak(g, x - 18, y - 2, x + dx * growth - 6, l + 1, 1.2, '#8a3c2e', seed + 3, 0.08, 0.97, -5)
    const glintY = -(h * growth) * (0.43 + 0.26 * rand())
    const curl = (i % 2 ? -1 : 1) * drift(1)
    const under: Curve = (u) => [
      x + dx * u * growth + curl * (w * 0.66) * sin(5.46 * u + 0.82 + t),
      y + glintY * u - 3
    ]
    if (h > 127) brush(g, under, (u) => 1.6 * sin(u * PI), red, 375, 0, 1, false)
    const n = rand()
    for (let k = 0; k < 9; k++) {
      const u = rand(),
        r = rand()
      const X = x + dx * u + (r - 0.5) * (w * 2.6 + 8)
      const Y = y - h * growth * u
      const radius = 1.35 * rand() + 0.27
      dot(g, X, Y, radius, k % 6 === 2 ? red : deep, radius * (1.4 + 1.2 * rand()), 0.17)
    }
    spur(g, x, y, dx, -h, s.width, 3 * i + Math.floor(n * 3), growth, {
      mirror: i % 2 ? -1 : 1,
      shade: 1.22,
      glow: glow * 0.95,
      branches: h > 161 ? 2 : h > 118 ? 1 : 0
    })
    fracture(g, x, y, w, seed, age)
    if (h > 127) {
      const a = (PI / 2 - 0.82 - t) / 5.46,
        b = (1.5 * PI - 0.82 - t) / 5.46
      brush(g, under, (u) => 2.48 * sin(PI * u), red, 75, max(0, a), b, false)
      brush(
        g,
        (u) => {
          const [X, Y] = under(u)
          return [X, Y + 0.93]
        },
        (u) => 0.77 * sin(PI * u),
        '#e8945b',
        75,
        max(0, a),
        b,
        false
      )
    }
    if (i % 3 === 2)
      redPetal(
        g,
        x - drift(w * 0.9),
        y - 13 - 22 * thrust,
        12 + 5 * thrust,
        1.16 * curl + t * 3,
        0.68
      )
    if (i % 3 === 1) {
      const u = ease(age / 420)
      const endX = x + drift(w * 0.81)
      redPetal(
        g,
        endX + u * 9,
        y - 8 - 0.39 * h * u + 26 * t * t,
        12 + u * 6,
        t * 5 + 0.51,
        0.75 + 0.21 * cos(7 * t)
      )
    }
  })
  if (age < 345) alpha(g, 1 - cut, () => eruption(g, x, y, 35 + h * 0.09, seed, age / 345, 7))
  if (disappear > 0.05) {
    for (let k = 0; k < 4; k++) {
      const v = rand()
      const P = x + dx * v + (rand() - 0.5) * 64 * disappear
      const Q = y - h * v * (0.96 - 0.25 * disappear) - 20 * disappear
      alpha(g, (1 - disappear) * 0.88, () =>
        fragment(g, P, Q, 4 + 7 * v, 3 * k + disappear * 5, i + k)
      )
    }
  }
}
