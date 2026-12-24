import type { Point } from '../canvas'

export type Pen = CanvasRenderingContext2D
export type Reaction = 'scene' | 'click' | 'context' | 'double' | 'hover' | 'reward' | 'save'
export interface Frame {
  kind: Reaction
  t: number
  full: boolean
  origin: Point
  width: number
  height: number
  slot: number
  step: number
  side: number
}

export const turn = 2 * Math.PI
export const unit = (v: number) => Math.min(1, Math.max(0, v))
export const ease = (v: number) => 1 - (1 - unit(v)) ** 3

// One hundred units span the canvas height. Only the illustrated chapter covers have a fixed 3:1 ratio.
export function coordinates(c: Pen, { width, height, origin, kind, t }: Frame) {
  const scale = height / 100
  c.scale(scale, scale)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (kind !== 'scene') c.translate((kind === 'save' ? t : 0.5) * width / scale, 50)
  if (kind === 'hover') c.scale(0.45, 0.45)
  return { x: origin.x / scale, y: origin.y / scale }
}

export function dot(c: Pen, x: number, y: number, radius: number, fill: string) {
  c.beginPath()
  c.arc(x, y, radius, 0, turn)
  c.fillStyle = fill
  c.fill()
}

export function trace(c: Pen, ink: string, weight: number) {
  c.strokeStyle = ink
  c.lineWidth = weight
  c.stroke()
}

export function wash(c: Pen, x: number, y: number, radius: number, color: string) {
  const paint = c.createRadialGradient(x, y, 0, x, y, radius)
  paint.addColorStop(0, color)
  paint.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = paint
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

export function stroke(c: Pen, ink: string, weight: number, path: string) {
  c.strokeStyle = ink
  c.lineWidth = weight
  c.stroke(new Path2D(path))
}

export function fill(c: Pen, ink: string, path: string) {
  c.fillStyle = ink
  c.fill(new Path2D(path))
}

// Center small illustrations on the pointer, leaving room for the title on wide covers.
export function focus(c: Pen, f: Frame) {
  const point = coordinates(c, f)
  if (f.kind === 'scene') {
    const span = f.width * 100 / f.height
    const margin = Math.min(86, span * 0.32)
    c.translate(Math.min(span - margin, Math.max(span * 0.55, point.x)), 50)
  } else if (f.kind === 'click') c.scale(0.72, 0.72)
  else if (f.kind === 'hover') c.scale(0.68, 0.68)
}

export function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string, weight = 1) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, turn)
  trace(c, color, weight)
}

export function glint(c: Pen, x: number, y: number, radius: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(radius, radius)
  fill(c, color, 'M0 -1Q0 0 .76 0Q0 0 0 1Q0 0 -.76 0Q0 0 0 -1')
  c.restore()
}
