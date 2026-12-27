import { unit, turn, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { ice, random, smoothstep } from './halo'
import { flash } from './ink'
import { texture } from './sprites'

const { cos, sin, abs, hypot } = Math

function bisect(polygon: Point[], center: Point, neighbor: Point): Point[] {
  const dx = neighbor.x - center.x
  const dy = neighbor.y - center.y
  const limit = ((center.x + neighbor.x) * dx + (center.y + neighbor.y) * dy) / 2
  const result: Point[] = []
  for (const [i, start] of polygon.entries()) {
    const end = polygon[(i + 1) % polygon.length]
    const from = start.x * dx + start.y * dy - limit
    const to = end.x * dx + end.y * dy - limit
    if (from <= 0) result.push(start)
    if (from > 0 !== to > 0) {
      const t = from / (from - to)
      result.push({ x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t })
    }
  }
  return result
}

function cutMirror(image: HTMLCanvasElement) {
  const rng = random(62169)
  const { width, height } = image
  // Denser Voronoi cells at the strike point give the outer shards enough room to retain the silver rim.
  const centers: Point[] = [{ x: width * 0.5, y: height * 0.475 }]
  for (const [count, radius] of [
    [9, 0.095],
    [15, 0.214],
    [20, 0.339],
    [24, 0.447]
  ]) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + rng() * 0.8) * turn) / count
      const distance = radius * (0.91 + 0.18 * rng())
      centers.push({
        x: (0.5 + distance * cos(angle)) * width,
        y: (0.493 + distance * sin(angle)) * height
      })
    }
  }
  return centers.map((center) => {
    let polygon = [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height }
    ]
    for (const neighbor of centers) {
      if (neighbor !== center) polygon = bisect(polygon, center, neighbor)
    }
    const xx = polygon.map((p) => p.x)
    const yy = polygon.map((p) => p.y)
    const x = Math.floor(Math.min(...xx))
    const y = Math.floor(Math.min(...yy))
    const shard = document.createElement('canvas')
    shard.width = Math.ceil(Math.max(...xx)) - x + 2
    shard.height = Math.ceil(Math.max(...yy)) - y + 2
    const c = shard.getContext('2d')
    if (c) {
      c.translate(-x, -y)
      c.beginPath()
      for (const vertex of polygon) c.lineTo(vertex.x, vertex.y)
      c.closePath()
      c.clip()
      c.drawImage(image, 0, 0)
      c.globalCompositeOperation = 'source-atop'
      c.strokeStyle = '#f9eeff99'
      c.lineWidth = 3.8
      c.stroke()
    }
    const angle =
      Math.atan2(center.y / height - 0.475, center.x / width - 0.5) + 0.51 * (rng() - 0.5)
    return {
      shard,
      x: center.x / width - 0.5,
      y: center.y / height - 0.5,
      anchorX: x - center.x,
      anchorY: y - center.y,
      angle,
      speed: 0.7 + rng() * 0.95,
      axis: rng() * turn,
      spin: (rng() - 0.5) * 5.6,
      tilt: (rng() > 0.5 ? -1 : 1) * (2.1 + rng() * 5),
      depth: (rng() - 0.34) * 1.2
    }
  })
}

const fragments = new WeakMap<HTMLCanvasElement, ReturnType<typeof cutMirror>>()

export function brokenGlass(c: Pen, radius: number, progress: number) {
  const image = texture('mirror')
  if (!image) return
  let pieces = fragments.get(image)
  if (!pieces) {
    pieces = cutMirror(image)
    fragments.set(image, pieces)
  }
  const size = 2.02 * radius
  for (const p of pieces) {
    const distance = hypot(p.x, p.y)
    const t = unit((progress - distance * 0.082) * 1.14)
    const opacity = 1 - smoothstep(t, 0.42 + 0.13 * p.speed, 0.965)
    if (opacity <= 0.002) continue
    const travel = t * (1.24 - 0.35 * t)
    const offset = travel * radius * p.speed * (1.46 + 0.85 * distance)
    const perspective = 1 / (1 - t * p.depth * 0.79)
    const x = (p.x * size + offset * cos(p.angle)) * perspective
    const y = (p.y * size + offset * sin(p.angle) * 0.68 + radius * t * t * 1.29) * perspective
    const tilt = p.tilt * travel
    const angle = p.spin * travel
    const scale = (size * perspective) / image.width
    c.save()
    c.translate(x, y)
    c.rotate(angle + p.axis)
    c.scale(scale, scale * cos(tilt))
    c.rotate(-p.axis)
    c.globalAlpha *= opacity
    c.drawImage(p.shard, p.anchorX, p.anchorY)
    c.restore()
    const edge = abs(sin(tilt)) ** 7
    if (edge > 0.2)
      flash(c, x, y, radius * 0.15 * perspective, opacity * 0.71 * edge, ice, p.axis + angle)
  }
}
