import type { Frame, Pen } from '../arcs/ink'
import type { Design, Shape } from '../designs/motion'
import type { Point } from '../canvas'
import { sceneEye, sceneFist, sceneSword, sceneCycle, scenePearl } from './battle'
import { glow, comet, ring, spark, line, env, r, ice, ivory, warm, cyan, fract, out } from './brush'
import { backdrop, prepareMoon } from './textures'

const { cos, sin, PI, min, max } = Math
const techniques = {
  combo: { duration: 2800, draw: sceneEye },
  charge: { duration: 2700, draw: sceneFist },
  flick: { duration: 2600, draw: sceneSword },
  circle: { duration: 3400, draw: sceneCycle },
  middle: { duration: 3700, draw: scenePearl }
}
export const moonEffects = ['combo', 'charge', 'flick', 'circle', 'middle'] as const
type Technique = (typeof moonEffects)[number]
type Cast = Technique | 'release'
const windup = 1100

function paint(c: Pen, kind: Technique, ms: number) {
  c.save()
  c.globalCompositeOperation = 'screen'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  techniques[kind].draw(c, ms / 1000)
  c.restore()
}

export function moonPreview(kind: Technique) {
  const { duration } = techniques[kind]
  return {
    label: 'experience.moonEffects.' + kind,
    duration,
    paint(c: Pen, progress: number) {
      c.scale(c.canvas.width / 1440, c.canvas.height / 600)
      c.translate(-720, -300)
      backdrop(c)
      paint(c, kind, duration * progress)
    }
  }
}

// The 1440 × 600 frame includes the long outgoing trails. Keep the weapon and impact in the pane,
// allowing only the surrounding spray to run off the edges.
export function moonCast(
  host: HTMLElement,
  kind: Cast,
  point: Point,
  scale: number,
  power = 1,
  direction = 1
) {
  const bounds = host.getBoundingClientRect()
  const left = max(0, bounds.left)
  const right = min(window.innerWidth, bounds.right)
  const top = max(0, bounds.top)
  const bottom = min(window.innerHeight, bounds.bottom)
  const size = min(0.74 * scale, (right - left) / 1170, (bottom - top) / 612)
  if (size <= 0) return
  const xInset = 480 * size
  const yInset = 300 * size
  const dx = kind === 'flick' ? 87 * direction : kind === 'release' || kind === 'charge' ? 49 : 0
  const dy = kind === 'flick' ? 191 : kind === 'release' || kind === 'charge' ? 164 : 0
  const center = {
    x: max(left + xInset, min(right - xInset, point.x + dx * size)),
    y: max(top + yInset, min(bottom - yInset, point.y - dy * size))
  }
  const duration =
    kind === 'charge'
      ? Infinity
      : kind === 'release'
        ? techniques.charge.duration - windup
        : techniques[kind].duration
  void prepareMoon()
  return {
    center,
    radius: 740 * size,
    duration,
    paint(c: Pen, age: number) {
      c.scale(size, size)
      xianniMoon[kind](c, {
        t: min(1, age / (kind === 'charge' ? windup : duration)),
        power,
        i: direction,
        a: age / 260,
        accent: ice
      })
    }
  }
}

function action(kind: Cast): Shape {
  return (c, { t, i, a, power }) => {
    c.scale(i < 0 ? -1 : 1, 1)
    c.translate(-720, -300)
    if (kind === 'charge') {
      const pulse = t === 1 ? 0.05 * (1 - cos((a * 260 - windup) / 156)) : 0
      paint(c, 'charge', (t - pulse) * windup)
    } else if (kind === 'release') {
      const age = t * (techniques.charge.duration - windup)
      // A short press completes the remaining wind-up in the first part of the downswing.
      const catchUp = (1 - power) * windup * (1 - out(age, 0, 220))
      paint(c, 'charge', windup + age - catchUp)
    } else paint(c, kind, t * techniques[kind].duration)
  }
}

function rain(c: Pen, t: number, direction: number) {
  for (let j = 0; j < 15; j++) {
    const q = fract(r(j) + t * direction)
    const x = q * 62 - 31
    const y = (r(j + 19) - 0.5) * 46
    comet(c, x, y, direction * (4 + r(j + 14) * 9), 0, 0.7 + r(j), ice, sin(q * PI))
  }
}

export const xianniMoon: Design = {
  combo: action('combo'),
  charge: action('charge'),
  release: action('release'),
  flick: action('flick'),
  circle: action('circle'),
  middle: action('middle'),
  wheel(c, { t }) {
    rain(c, t, 1)
  },
  arrival(c, { t }) {
    rain(c, t * 1.3, 1)
  },
  departure(c, { t }) {
    rain(c, t, -1)
  },
  stroke(c, { a, i }) {
    comet(c, 13, 0, 34, 0, 1.2, cyan, 0.92)
    spark(c, 8, 3 * sin(i + a), 3, ice, 0.76)
  },
  dwell(c, { a }) {
    const phase = fract(a / 7)
    ring(c, 0, 6, 25 * phase, 0.19, ice, 1 - phase, 70, phase)
    spark(c, 0, 6 - 20 * (1 - phase), 3.4, cyan, 0.74)
  },
  selection(c, { t, i, firstInRow, lastInRow }) {
    line(c, -20, 9, 20, 9, ice, 0.9, 0.8 * t)
    if (firstInRow || lastInRow) spark(c, firstInRow ? -15 : 15, 8, 6, ivory, t)
    else comet(c, 12, 6 + sin(i), 17, 0, 1, cyan, t)
  }
}

function soulThreads(c: Pen, t: number, parting: boolean) {
  const opacity = env(t, 0, 0.17, 0.72, 1)
  const travel = parting ? t : 1 - t
  for (const side of [-1, 1]) {
    const color = side < 0 ? ice : warm
    for (let j = 0; j < 55; j++) {
      const u = travel ** 1.4 * (0.24 + r(j) * 0.83)
      const y = sin(u * 7 + j * 0.12 + t * 4) * u * 159
      const x = side * u * 582
      comet(
        c,
        x,
        y,
        side * (parting ? 1 : -1) * 31,
        cos(j) * 11,
        0.9 + r(821 + j) * 2,
        color,
        opacity
      )
    }
    spark(c, side * travel * 360, side * 100 * sin(t * PI * 2), 46, color, opacity)
  }
  glow(c, 0, 0, 236, 121, ivory, opacity * (1 - travel))
}

export function moonResponse(c: Pen, { kind, slot, origin, width, height, t }: Frame) {
  if (kind === 'scene') {
    const size = min(width / 1440, height / 600)
    c.translate(max(720 * size, min(width - 720 * size, origin.x)), height / 2)
    c.scale(size, size)
    if (slot === 1 || slot === 4) {
      soulThreads(c, t, slot === 4)
      return
    }
    const technique = slot === 2 ? 'flick' : slot === 3 ? 'combo' : 'middle'
    c.translate(-720, -300)
    paint(c, technique, techniques[technique].duration * t)
    return
  }
  c.translate(width / 2, height / 2)
  if (kind === 'hover') {
    comet(c, 0, t * 8, 4, -10, 1.1, ice, c.globalAlpha)
    return
  }
  const size = min(width, height) / 150
  c.scale(size, size)
  if (kind === 'context' || kind === 'reward' || kind === 'save') {
    c.scale(0.18, 0.18)
    c.translate(-760, -268)
    paint(c, 'middle', t * techniques.middle.duration)
    return
  }
  const strength = 1 - t
  if (kind === 'double') {
    for (const side of [-1, 1]) {
      const x = side * 42 * sin(PI * t)
      spark(c, x, 14 * side * cos(t * PI), 13, side < 0 ? ice : warm, strength)
    }
  }
  ring(c, 0, 0, 44 * out(t, 0, 1), 0.24, ice, strength, 97, t)
  spark(c, 0, 0, 12, cyan, strength)
}
