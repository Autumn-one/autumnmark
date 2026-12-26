import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Shape } from '../designs/motion'
import { altar } from './altar'
import { descent } from './descent'
import { clamp, flareDust, gate, glow, gold, ice, scope } from './particles'
import { wings } from './wings'

export const battles = ['wheel', 'circle', 'middle'] as const
export type Battle = (typeof battles)[number]

// Gallery timings are in milliseconds. The editor compresses each beat to match its sound clip.
export const replayTime = { wheel: 3800, circle: 3600, middle: 4600 }
export const castTime = { wheel: 1792, circle: 2384, middle: 3594 }
const impactSeconds = { wheel: 1.627, circle: 1.68, middle: 1.94 }
const range = { wheel: 0.61, circle: 0.73, middle: 0.92 }

export function battleLayout(box: DOMRect, kind: Battle, full: boolean, radius = 0) {
  const left = Math.max(box.left, 0)
  const top = Math.max(box.top, 0)
  const width = Math.min(box.right, window.innerWidth) - left
  const height = Math.min(box.bottom, window.innerHeight) - top
  if (width <= 0 || height <= 0) return
  const size = Math.min(1.46, width / 1100, height / 624)
  const loop =
    kind === 'circle' ? clamp(0.76 + (4 * radius) / (Math.min(width, height) * 2.7), 0.8, 1.15) : 1
  const scale = size * range[kind] * loop * (full ? 1 : 0.81)
  const center = { x: left + width / 2, y: top + height / 2 }
  // Keep the core on screen even for a cast next to a divider. Sparks may leave the pane.
  const edgeX = width / 2 - scale * (kind === 'circle' ? 230 : 405)
  const edgeY = height / 2 - scale * 248
  return {
    center,
    place(c: Pen, point: Point) {
      c.translate(
        clamp(point.x - center.x, -edgeX, edgeX),
        clamp(point.y - center.y, -edgeY, edgeY)
      )
      c.scale(scale, scale)
    }
  }
}

export class FireVolley {
  private rate = 1
  private elapsed = 0
  private last: number

  constructor(
    now: number,
    readonly direction: number
  ) {
    this.last = now
  }

  progress(now: number) {
    return clamp((this.elapsed + Math.max(0, now - this.last) * this.rate) / castTime.wheel)
  }

  get until() {
    return this.last + (castTime.wheel - this.elapsed) / this.rate
  }

  // A new volley may start once the central spear has struck, even on a continuous trackpad scroll.
  canAccelerate(now: number, direction: number) {
    return direction === this.direction && this.progress(now) < 0.56
  }

  accelerate(now: number, delta: number) {
    this.elapsed = this.progress(now) * castTime.wheel
    this.last = now
    this.rate = Math.min(1.62, this.rate + Math.min(0.16, 0.02 + Math.abs(delta) * 0.001))
  }
}

function technique(kind: Battle): Shape {
  return (c, phase) => {
    const t = (phase.t * replayTime[kind]) / 1000
    const reverse = kind === 'wheel' && phase.i < 0
    const color =
      kind === 'circle' ? ice : kind === 'middle' ? '#ff6930' : reverse ? '#59d9ff' : gold
    const opacity = gate(phase.t, 0, 0.053, 0.759, 1)
    const after = t - impactSeconds[kind]
    const shake =
      reverse || after < 0 || phase.power < 1
        ? 0
        : Math.exp(-9 * after) * (kind === 'middle' ? 12 : 6)
    scope(c, opacity * 2, () => {
      glow(c, 0, 0, 1110, 875, '#02090c', (kind === 'wheel' ? 0.64 : 0.94) * opacity)
      c.translate(shake * Math.sin(164 * t), shake * Math.cos(142 * t))
      c.globalCompositeOperation = 'lighter'
      flareDust(c, t, color, 1040, opacity * 0.58)
      if (kind === 'wheel') descent(c, t, phase.i)
      else if (kind === 'circle') altar(c, t, phase.i || 1)
      else wings(c, t)
    })
  }
}

export const battleGestures = {
  wheel: technique('wheel'),
  circle: technique('circle'),
  middle: technique('middle')
}

export function boneTrail(c: Pen, points: Point[]) {
  c.globalCompositeOperation = 'lighter'
  for (let i = 1; i < points.length; i++) {
    const strength = i / points.length
    const start = points[i - 1]
    const end = points[i]
    c.beginPath()
    c.moveTo(start.x, start.y)
    c.lineTo(end.x, end.y)
    c.lineWidth = 6 * strength
    c.strokeStyle = '#21f3b830'
    c.stroke()
    c.lineWidth = 1.7 * strength
    c.strokeStyle = '#ffde99eb'
    c.stroke()
  }
}
