import type { Pen } from '../arcs/ink'
import { tau, clamp } from './math'

const { cos, abs } = Math

type Paint = string | CanvasGradient
type Stop = string | [number, string]
type Pair = [number, number]

export const gold = '#ffde94',
  snow = '#f4ffff',
  night = '#102647',
  ice = '#6eeaff'

export function transform(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  size: number,
  draw: () => void,
  opacity = 1,
  sy = size
) {
  if (opacity < 0.001 || !size || !sy) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, sy)
  c.globalAlpha *= clamp(opacity)
  draw()
  c.restore()
}

export function layer(c: Pen, opacity: number, draw: () => void) {
  transform(c, 0, 0, 0, 1, draw, opacity)
}

function gradient(g: CanvasGradient, stops: Stop[]) {
  stops.forEach((s, i) => {
    if (typeof s === 'string') g.addColorStop(i / (stops.length - 1), s)
    else g.addColorStop(s[0], s[1])
  })
  return g
}

export function linear(c: Pen, x: number, y: number, endX: number, endY: number, ...s: Stop[]) {
  return gradient(c.createLinearGradient(x, y, endX, endY), s)
}

export function dot(
  c: Pen,
  x: number,
  y: number,
  radiusX: number,
  fill: Paint,
  radiusY = radiusX,
  rot = 0
) {
  if (radiusX <= 0 || radiusY <= 0) return
  c.beginPath()
  c.ellipse(x, y, radiusX, radiusY, rot, 0, tau)
  c.fillStyle = fill
  c.fill()
}

export function fog(
  c: Pen,
  x: number,
  y: number,
  radiusX: number,
  color: string,
  radiusY = radiusX,
  angle = 0
) {
  transform(
    c,
    x,
    y,
    angle,
    radiusX,
    () => {
      const g = gradient(c.createRadialGradient(0, 0, 0, 0, 0, 1), [
        color,
        [0.38, color.slice(0, 7) + '72'],
        [0.72, color.slice(0, 7) + '23'],
        color.slice(0, 7) + '00'
      ])
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
    },
    1,
    radiusY
  )
}

export function glow(c: Pen, x: number, y: number, size: number, color: string, opacity = 1) {
  layer(c, opacity, () => {
    c.globalCompositeOperation = 'lighter'
    fog(c, x, y, size, color)
  })
}

export function stroke(c: Pen, color: Paint, w: number, p?: Path2D) {
  c.lineWidth = w
  c.strokeStyle = color
  if (p) c.stroke(p)
  else c.stroke()
}

const marks = new Map<string, Path2D>()

export function path(c: Pen, d: string, color: Paint | null, border?: Paint, w = 1) {
  let p = marks.get(d)
  if (!p) {
    p = new Path2D(d)
    marks.set(d, p)
  }
  if (color) {
    c.fillStyle = color
    c.fill(p)
  }
  if (border) stroke(c, border, w, p)
}

export function line(
  c: Pen,
  points: Pair[],
  color: Paint | null | undefined,
  w = 1,
  close = false,
  fill?: Paint | null
) {
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  if (close) c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (color) stroke(c, color, w)
}

export function arc(
  c: Pen,
  radius: number,
  color: Paint,
  w = 1,
  start = 0,
  end = tau,
  radiusY = radius
) {
  if (radius <= 0 || radiusY <= 0) return
  c.beginPath()
  c.ellipse(0, 0, radius, radiusY, 0, start, end)
  stroke(c, color, w)
}

export function gem(
  c: Pen,
  x: number,
  y: number,
  size: number,
  height: number,
  fill: Paint | null,
  edge?: Paint,
  width = 0.8
) {
  line(
    c,
    [
      [x, y - height],
      [x + size, y],
      [x, y + height],
      [x - size, y]
    ],
    edge,
    width,
    true,
    fill
  )
}

export function star(c: Pen, x: number, y: number, size: number, color = gold, rot = 0, power = 1) {
  transform(
    c,
    x,
    y,
    rot,
    size,
    () => {
      c.globalCompositeOperation = 'lighter'
      fog(c, 0, 0, 2, color)
      path(
        c,
        'M0 -1.65 Q.04 -.084 1.1 0 Q.048 .075 0 1.65 Q-.048 .066 -1.1 0 Q-.045 -.07 0 -1.65',
        snow
      )
      dot(c, 0, 0, 0.1, '#ffffff')
    },
    power
  )
}

export function petal(c: Pen, x: number, y: number, angle: number, size: number, k: number) {
  transform(
    c,
    x,
    y,
    angle,
    size / 10,
    () => {
      path(
        c,
        'M-10 1 Q-3 -10 7 -6 L9 -4 L7 -2 L11 -1 Q6 9 -10 1',
        linear(c, -8, 5, 7, -6, '#902b68', '#e56794', '#ffb3bd', '#ffe6eb'),
        '#a338605a',
        0.45
      )
      path(c, 'M-9 1 Q-1 -3 7 -2 Q-5 -1 -9 1', '#fffade')
    },
    1,
    ((0.22 + 0.78 * abs(cos(k))) * size) / 10
  )
}
