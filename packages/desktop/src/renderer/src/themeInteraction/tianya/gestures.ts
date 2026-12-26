import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import type { Design } from '../designs/motion'
import type { Loop } from '../pointerPath'
import { unsheathe, sheathe, swordFlight } from './flight'
import { formation } from './formation'
import { gem, gold, snow, transform } from './ink'
import { clamp } from './math'
import { sword } from './sword'
import { lightning } from './thunder'

const duration = { circle: 2440, middle: 1920, arrival: 1120, departure: 1380 }
type Cast = keyof typeof duration

export const tianyaGestures: Pick<Design, Cast | 'wheel' | 'stroke'> = {
  circle: (c, f) => formation(c, f.t, f.i),
  middle: (c, f) => lightning(c, f.t),
  arrival: (c, f) => unsheathe(c, f.t),
  departure: (c, f) => sheathe(c, f.t),
  wheel: (c, f) => swordFlight(c, f.t, f.i, f.a),
  stroke: (c, f) => swordTip(c, f.a, 0, 0, 1)
}

function swordTip(c: Pen, time: number, x: number, y: number, scale: number) {
  transform(c, x, y, 0.71, 0.17 * scale, () => {
    c.translate(0, 226)
    sword(c, time, 1, false)
  })
}

export function swordTrail(c: Pen, points: Point[], time: number, scale: number) {
  const tip = points.at(-1)
  if (!tip || points.length < 2) return
  c.beginPath()
  for (const point of points) c.lineTo(point.x, point.y)
  c.lineWidth = 2.8 * scale
  c.strokeStyle = '#1e5f9b'
  c.stroke()
  c.lineWidth = 1.25 * scale
  c.strokeStyle = snow
  c.stroke()
  for (let i = points.length - 1; i >= 0; i -= 3) {
    const { x, y } = points[i]
    gem(c, x, y, 2.6 * scale, 5 * scale, gold, '#ab752b')
  }
  swordTip(c, time, tip.x, tip.y, scale)
}

function visiblePane(host: HTMLElement) {
  const box = host.getBoundingClientRect()
  const left = Math.max(0, box.left)
  const top = Math.max(0, box.top)
  const width = Math.min(window.innerWidth, box.right) - left
  const height = Math.min(window.innerHeight, box.bottom) - top
  return { left, top, width, height }
}

function inset(pane: ReturnType<typeof visiblePane>, point: Point, x: number, y: number) {
  const { left, top, width, height } = pane
  return {
    x: clamp(point.x, left + x, left + width - x),
    y: clamp(point.y, top + y, top + height - y)
  }
}

export function tianyaCast(host: HTMLElement, kind: Cast, point: Point | Loop, scale: number) {
  const pane = visiblePane(host)
  const { left, top, width, height } = pane
  const loop = 'spin' in point ? point : undefined
  const large = loop ? clamp(loop.radius / 170, 0.405, 0.865) : kind === 'middle' ? 0.575 : 0.39
  const size = Math.min(large * scale, width / 795, height / 594)
  if (size <= 0) return
  const edge = kind === 'arrival' || kind === 'departure'
  const fromRight = point.x > left + width / 2
  const mirror = edge && (kind === 'arrival' ? fromRight : !fromRight)
  const anchor = { ...point }
  if (edge) {
    const right = left + width
    const bottom = top + height
    if (Math.min(point.x - left, right - point.x) < Math.min(point.y - top, bottom - point.y)) {
      anchor.x = fromRight ? right : left
    } else {
      anchor.y = point.y > top + height / 2 ? bottom : top
    }
  }
  // The strike lands at the guard, 115 art units below the storm's centre.
  if (kind === 'middle') anchor.y -= 115 * size
  const marginX = { circle: 251, middle: 340, arrival: 303, departure: 252 }
  const marginY = { circle: 253, middle: 243, arrival: 185, departure: 248 }
  const center = inset(pane, anchor, marginX[kind] * size, marginY[kind] * size)
  const radius = (kind === 'arrival' ? 790 : kind === 'middle' ? 500 : 420) * size
  const paint = (c: Pen, age: number) => {
    c.scale(mirror ? -size : size, size)
    tianyaGestures[kind](c, {
      t: age / duration[kind],
      a: 0,
      i: loop?.spin ?? 1,
      power: 1,
      accent: gold
    })
  }
  return { center, radius, duration: duration[kind], paint }
}

export const flightDuration = 960

export class SwordFlight {
  readonly center = { x: 0, y: 0 }
  private size = 0
  private heading = 0
  private force = 0

  constructor(private readonly scale: number) {}

  feed(host: HTMLElement, point: Point, dx: number, dy: number) {
    const pane = visiblePane(host)
    this.size = Math.min(0.285 * this.scale, pane.width / 795, pane.height / 594)
    const next = inset(pane, point, 166 * this.size, 233 * this.size)
    Object.assign(this.center, next)
    this.heading = Math.atan2(dx, -dy)
    this.force = clamp(this.force + Math.hypot(dx, dy) * 0.002)
  }

  paint(c: Pen, age: number, remaining: number) {
    // Keep the blades in flight while the wheel turns. Wind and petals run on their own clock.
    const travel = age / flightDuration
    const t = Math.min(travel, Math.max(0.48, 1 - remaining / flightDuration))
    const scale = this.size * (1 + 0.16 * this.force)
    c.translate(this.center.x, this.center.y)
    c.scale(scale, scale)
    tianyaGestures.wheel(c, { t, a: travel, i: this.heading, power: this.force, accent: gold })
  }
}
