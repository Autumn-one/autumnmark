import type { Point } from '../canvas'

export type Pen = CanvasRenderingContext2D
export type Reaction = 'scene' | 'click' | 'hover' | 'reward' | 'save'
export interface Frame {
  kind: Reaction
  t: number
  full: boolean
  origin: Point
  width: number
  height: number
  slot: number
}

export const turn = 2 * Math.PI
export const unit = (v: number) => Math.min(1, Math.max(0, v))
export const ease = (v: number) => 1 - (1 - unit(v)) ** 3

// The cover occupies 300 × 100 units. Small gestures use the same scale with the cursor at (0, 0).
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
  paint.addColorStop(1, color + '00')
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
