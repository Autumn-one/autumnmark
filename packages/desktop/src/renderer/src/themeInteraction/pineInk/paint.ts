import type { Pen } from '../arcs/ink'

export type StrokePoint = [x: number, y: number, width: number]
export type Region = [left: number, top: number, width: number, height: number]

let forest: HTMLImageElement | undefined
let loading = false

// Keep the default editor bundle small. The preview also needs a data URL under its image policy.
export async function prepareForest() {
  if (forest || loading) return
  loading = true
  try {
    const { default: url } = await import('./forest.webp?inline')
    const image = new Image()
    image.src = url
    await image.decode()
    forest = image
  } catch (error) {
    console.warn('Unable to load the pine forest artwork', error)
  } finally {
    loading = false
  }
}

export function texture(c: Pen, [left, top, width, height]: Region, x: number, y: number, w = width, h = height) {
  if (!forest) return
  // The artwork was packed on a 2048-unit grid before downsampling.
  const ratio = forest.naturalWidth / 2048
  c.drawImage(forest, left * ratio, top * ratio, width * ratio, height * ratio, x, y, w, h)
}

export function sunlight(c: Pen, x: number, y: number) {
  if (forest) {
    texture(c, [1216, 512, 832, 720], x - 416, y - 288)
  } else {
    glow(c, x, y, 315, 320, ['#ffc84a', '#ffdd7e00'])
    ellipse(c, x, y, 87, '#ffb134')
  }
}

export function needles(
  c: Pen,
  id: number,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  side: number
) {
  if (w < 0.2 || h < 0.2) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(side, 1)
  if (forest) {
    texture(c, [224 * (id % 4), 756 + 116 * Math.floor(id / 4), 220, 112], -w / 2, -h * 0.875, w, h)
  } else {
    ellipse(c, 0, -h * 0.35, w * 0.43, '#285b44', h * 0.3)
  }
  c.restore()
}

export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function progress(time: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (time - start) / (end - start)))
}

export function fade(time: number, start: number, end: number) {
  const t = progress(time, start, end)
  return t * t * (3 - 2 * t)
}

export function stops(g: CanvasGradient, colors: string[]) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

export function ellipse(c: Pen, x: number, y: number, r: number, color: string, h = r, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, r, h, angle, 0, 2 * Math.PI)
  c.fillStyle = color
  c.fill()
}

export function glow(c: Pen, x: number, y: number, w: number, h: number, colors: string[]) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  c.fillStyle = stops(c.createRadialGradient(0, 0, 0, 0, 0, 1), colors)
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

export function polygon(c: Pen, points: [number, number][], color: string | CanvasGradient) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.fillStyle = color
  c.fill()
}

// Offsetting both edges along the normal keeps the brush width through sharp bends.
export function taper(c: Pen, points: StrokePoint[], color: string) {
  c.beginPath()
  for (const side of [1, -1]) {
    for (let j = 0; j < points.length; j++) {
      const i = side === 1 ? j : points.length - 1 - j
      const [x, y, width] = points[i]
      const a = points[Math.max(0, i - 1)]
      const b = points[Math.min(points.length - 1, i + 1)]
      const dx = a[1] - b[1]
      const dy = b[0] - a[0]
      const k = (side * width * 0.5) / (Math.hypot(dx, dy) || 1)
      c.lineTo(x + dx * k, y + dy * k)
    }
  }
  c.fillStyle = color
  c.fill()
}
