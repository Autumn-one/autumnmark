import type { PointerGesture } from '@shared/themeExperience'
import type { Point } from '../canvas'
import { dot, ease, fill, glint, oval, stroke, turn, unit, wash, type Pen } from '../arcs/ink'

const { sin, cos } = Math
export { dot, ease, fill, glint, oval, stroke, turn, unit, wash, cos, sin }

export const circleDuration = 1660

// t measures the gesture, a is continuous signed travel in radians (including wheel inertia).
export interface Phase {
  // Coordinates are relative to the current drawing origin (the loop center for circles).
  path?: readonly Point[]
  loopRadius?: number
  firstInRow?: boolean
  lastInRow?: boolean
  // Local CSS coordinates for gestures that follow the bounds of a split editor.
  viewport?: { x: number; y: number; width: number; height: number; scale: number; margin?: number }
  // Monotonic elapsed cycles for continuous gestures whose t holds an envelope.
  flow?: number
  t: number
  a: number
  power: number
  i: number
  accent: string
}

export type Shape = (c: Pen, f: Phase) => void
// Stage radius 50, moving motifs radius 10, selection tiles 40 wide by 20 high.
export type Design = Record<PointerGesture | 'release', Shape>

export function put(
  c: Pen,
  f: Phase,
  art: Shape,
  x: number,
  y: number,
  r: number,
  angle = 0,
  i = f.i,
  h = r
) {
  if (Math.abs(r) < 0.01 || Math.abs(h) < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r / 10, h / 10)
  art(c, { ...f, i })
  c.restore()
}

export function layers(...parts: Shape[]): Shape {
  return (c, f) => {
    for (const draw of parts) {
      c.save()
      draw(c, f)
      c.restore()
    }
  }
}

export function icon(path: string, color: string, edge?: string, weight = 0.8): Shape {
  return (c) => {
    fill(c, color, path)
    if (edge) stroke(c, edge, weight, path)
  }
}

export function line(path: string, color: string, weight = 1): Shape {
  return (c) => stroke(c, color, weight, path)
}

export function plant(subject: Shape, radius: number, x = 0, y = 0, speed = 0): Shape {
  return (c, f) => put(c, f, subject, x, y, radius * ease(f.t * 3), f.a * speed)
}

export function orbit(
  subject: Shape,
  count: number,
  distance: number,
  size: number,
  speed: number,
  flat = 1,
  upright = false
): Shape {
  return (c, f) => {
    for (let i = 0; i < count; i++) {
      const a = (turn * i) / count + f.a * speed
      const r = distance * (0.6 + ease(3 * f.t) * 0.4)
      const h = size * ease(f.t * 5 - i / count) * (1 + 0.2 * (1 - flat) * sin(a))
      put(c, f, subject, cos(a) * r, sin(a) * r * flat, h, upright ? 0 : a + Math.PI / 2, i)
    }
  }
}

export function spiral(
  subject: Shape,
  n: number,
  twist: number,
  size: number,
  inward = false,
  flat = 1
): Shape {
  return (c, f) => {
    for (let i = 0; i < n; i++) {
      const p = inward
        ? (((i / n + (f.a / turn) * 0.78) % 1) + 1) % 1
        : unit(f.t * 1.35 - (i % 4) * 0.09)
      const r = 3 + (inward ? 1 - p : ease(p)) * (30 + 9 * sin(i * 5))
      const a = i * 2.4 + twist * p
      put(
        c,
        f,
        subject,
        r * cos(a),
        r * sin(a) * flat,
        size * sin(Math.PI * p) ** 0.5,
        a + Math.PI / 2,
        i
      )
    }
  }
}

export function fan(subject: Shape, n: number, size: number, arc: number, base = 26): Shape {
  return (c, f) => {
    for (let i = 0; i < n; i++) {
      const index = i / (n - 1) - 0.5
      const p = ease(3 * f.t - Math.abs(index) * 0.85)
      const angle = arc * index * p + 0.08 * sin(f.a + index)
      const h = size * p * (1 - 0.28 * Math.abs(index))
      put(c, f, subject, h * sin(angle), base - h * cos(angle), h * 0.55, angle, i, h)
    }
  }
}

export function row(subject: Shape, n: number, size: number, lift: number, delay = 1): Shape {
  return (c, f) => {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * 74
      const p = ease(
        f.t * (1.6 + Math.abs(delay)) - ((delay > 0 ? i : n - 1 - i) / n) * Math.abs(delay)
      )
      const h = size * p * (0.85 + 0.15 * sin(f.a + i * 4))
      put(c, f, subject, x, lift * (1 - p) + 5 * sin(i * 2 + f.a), h, sin(i + f.a) * 0.12, i)
    }
  }
}

// Air currents travel in local +x. The caller aligns that axis with the scroll or window edge.
export function drift(
  subject: Shape,
  n: number,
  size: number,
  wave: number,
  tumble: number,
  slope = 0
): Shape {
  return (c, f) => {
    for (let i = 0; i < n; i++) {
      const p = (((i * 0.618 + (f.a / turn) * (0.43 + (i % 3) * 0.1)) % 1) + 1) % 1
      const y = 30 * sin(i * 17) + wave * cos(p * turn + i) + slope * (p - 0.5)
      const s = size * (0.66 + (i % 4) * 0.13) * unit(7 * Math.min(p, 1 - p))
      put(c, f, subject, p * 94 - 47, y, s, tumble * (i + p * turn), i)
    }
  }
}

export function flight(
  subject: Shape,
  n: number,
  size: number,
  bend: number,
  reverse = false,
  rotation = 0
): Shape {
  return (c, f) => {
    for (let i = n - 1; i >= 0; i--) {
      const p = unit((reverse ? 1 - f.t : f.t) * 1.35 - (i * 0.36) / n)
      const y = bend * sin(PI * p) + ((i % 2 ? -1 : 1) * i * 24) / n
      put(
        c,
        f,
        subject,
        (p - 0.5) * 76,
        y,
        size * (1 - (0.52 * i) / n) * (0.55 + 0.45 * sin(p * PI)),
        rotation + Math.atan((bend / 24) * cos(PI * p)),
        i
      )
    }
  }
}

export const PI = Math.PI

export function dual(
  left: Shape,
  right: Shape,
  size: number,
  separation: number,
  arc: number,
  cross = false
): Shape {
  return (c, f) => {
    const k = cross ? cos(f.t * PI) : 1 - ease(f.t * 1.6)
    const x = separation + (39 - separation) * k
    const y = sin(f.t * PI) * arc
    put(c, f, left, -x, -y, size, -k * 0.5)
    put(c, f, right, x, y, -size, k * 0.5, 1, size)
  }
}

export function ripple(color: string, height: number, count: number): Shape {
  return (c, f) => {
    for (let i = 0; i < count; i++) {
      const u = (((f.a / turn + i / count) % 1) + 1) % 1
      c.save()
      c.globalAlpha *= 1 - u
      oval(c, 0, 0, 46 * u, height * u, color, 1.5)
      c.restore()
    }
  }
}

export function projectile(
  subject: Shape,
  color: string,
  width: number,
  curve: number,
  size = 11
): Shape {
  return (c, f) => {
    const x = 81 * ease(f.t * 1.55) - 39
    c.beginPath()
    c.moveTo(-47, curve * 0.3)
    c.quadraticCurveTo(0, curve - width, x, 0)
    c.quadraticCurveTo(0, curve + width, -47, curve * 0.3)
    c.fillStyle = color
    c.fill()
    put(c, f, subject, x, 0, size, -curve / 36)
  }
}

export function vine(
  subject: Shape,
  color: string,
  weight: number,
  swing: number,
  radius: number
): Shape {
  return (c, f) => {
    const y = swing * sin(f.a + f.i)
    c.beginPath()
    c.moveTo(-20, 6)
    c.quadraticCurveTo(0, y, 20, 6)
    c.strokeStyle = color
    c.lineWidth = weight
    c.stroke()
    put(c, f, subject, 0, y * 0.5, radius, y * 0.06)
  }
}
