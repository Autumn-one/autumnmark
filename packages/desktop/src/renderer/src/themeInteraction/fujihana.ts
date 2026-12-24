import type { Scene } from '../themeExperience/registry'
import { slotScene } from '../themeCovers/library'
import { arc, bolt, butterfly, drawForm, petal } from '../themeMotion/fujihana'
import type { Point } from './canvas'

export type FujihanaEffect = 'cut' | 'stamp' | 'type'

export function chapterScene(target: Element, scene: Scene) {
  const style = getComputedStyle(target)
  const slot = Number(
    style.getPropertyValue('--chapter-slot') || style.getPropertyValue('--am-slot')
  )
  return slotScene('fujihana', slot, scene)
}

export function cutBounds(start: Point, end: Point) {
  return new DOMRect(
    Math.min(start.x, end.x) - 16,
    Math.min(start.y, end.y) - 28,
    Math.abs(end.x - start.x) + 32,
    Math.abs(end.y - start.y) + 56
  )
}

function stamp(c: CanvasRenderingContext2D, t: number) {
  const scale = 1 + 0.72 * Math.exp(-16 * t) * Math.cos(25 * t)
  c.rotate(-0.18)
  c.scale(scale, scale)
  c.strokeStyle = c.fillStyle = '#f2654c'
  c.lineWidth = 2
  c.strokeRect(-21, -21, 42, 42)
  c.lineWidth = 1
  c.strokeRect(-18, -18, 36, 36)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '30px "Fujihana Brush", KaiTi, serif'
  c.fillText('完', 0, 1)
}

export function paintFujihana(
  c: CanvasRenderingContext2D,
  scene: Scene,
  kind: string,
  origin: Point,
  width: number,
  height: number,
  full: boolean,
  t: number
) {
  const { effect, primary } = scene
  if (kind === 'scene') {
    drawForm(c, scene, t * 3, full, width, height)
    return
  }
  if (kind === 'save') {
    const x = width * t
    arc(c, u => [x - 126 * (1 - u), height / 2 + 5 * Math.sin(8 * u - 10 * t)], 1, full ? 4 : 2, primary)
    butterfly(c, x, height / 2, 12, 1, t * 1.8, 1)
    return
  }
  if (kind === 'cut') {
    const { x, y } = origin
    const dx = width - 2 * x
    const dy = height - 2 * y
    arc(
      c,
      (u) => [x + u * dx, y + u * dy + 0.15 * Math.min(Math.abs(dy), 120) * Math.sin(Math.PI * u)],
      t * 1.72,
      full ? 3.6 : 2,
      primary
    )
    return
  }
  c.translate(width / 2, height / 2)
  if (kind === 'context') {
    for (let j = -2; j <= 2; j++) {
      const x = 13 * j + 4 * Math.sin(t * 6 + j)
      for (let k = 0; k < 7 - Math.abs(j); k++) {
        petal(c, x + 3 * (-1) ** k, -33 + 9 * k + t * 12, 6 - k * 0.5, 1, j + k + t, k)
      }
    }
    butterfly(c, Math.sin(t * 6) * 28, 39 - 40 * t, 13, 1, t * 2, 1)
    return
  }
  if (kind === 'double') {
    const r = width * 0.38
    for (const side of [-1, 1]) {
      arc(c, u => [side * (u * 2 - 1) * r, r * (1.64 * u - 1) + Math.sin(Math.PI * u) * 22],
        t * 1.72, full ? 8 : 5, side > 0 ? primary : '#d4a5ff')
    }
    return
  }
  if (kind === 'stamp') {
    stamp(c, t)
    return
  }
  const small = kind === 'type' || kind === 'hover'
  const reach = (small ? 15 : full ? 54 : 37) * (1 - (1 - t) ** 2)
  if (effect === 'water') {
    c.strokeStyle = primary
    for (const radius of [reach, reach * 0.64]) {
      c.beginPath()
      c.ellipse(0, 0, radius, radius * 0.39, -0.08, 0, Math.PI * 2)
      c.stroke()
    }
  }
  for (let i = 0; i < (small ? 3 : full ? 14 : 8); i++) {
    const k = i * 2.4
    const x = Math.cos(k) * reach * (0.65 + 0.08 * (i % 5))
    const y = Math.sin(k) * reach * 0.66 - (effect === 'embers' || small ? reach * 0.75 : 0)
    if (effect === 'butterfly') {
      butterfly(c, x, y - t * reach * 0.52, small ? 3.5 : 7, 1 - t, t, i)
    } else if (effect === 'petal') {
      petal(c, x, y, small ? 3 : 5.5, 1 - t, k + 4 * t, i)
    } else if (effect === 'lightning') {
      if (i < 3) bolt(c, 0, 0, x, y, i + Math.floor(t * 10), reach * 0.4, 1 - t, true)
    } else {
      c.strokeStyle = i % 3 ? primary : '#fff1bd'
      c.lineWidth = small ? 1 : 2
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(k) * 2, y + (effect === 'embers' ? 6 : 2))
      c.stroke()
    }
  }
}
