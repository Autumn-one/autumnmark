import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'
import { dot, ease, fill, glint, stroke, trace, turn, wash, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { prepareSprite } from '../sprite'

const sources = {
  cut: 'themeInteraction/shisui/cut.webp',
  eye: 'themeInteraction/shisui/eye.webp',
  water: 'themeCovers/art/shisui-2.webp'
}
type SceneKey = keyof typeof sources
export const art: Partial<Record<SceneKey, HTMLImageElement | HTMLCanvasElement>> = {}
let pending: Promise<void> | undefined

export function prepareShisui() {
  if (pending) return pending
  const request = featuredPack('shisui').then(async pack => {
    await Promise.all((Object.keys(sources) as SceneKey[]).map(async key => {
      const url = pack.media[sources[key]]
      if (!url) return
      const image = new Image()
      image.src = url
      await image.decode()
      if (request !== pending) return
      if (key === 'eye') art.eye = prepareSprite(image, { feather: 'ellipse' })
      else if (key === 'cut') art.cut = prepareSprite(image, { blackMatte: true })
      else art.water = image
    }))
  }).catch(() => {
    if (request === pending) pending = undefined
  })
  pending = request
  return request
}

onFeaturedUpdate(id => {
  if (id !== 'shisui' || !pending) return
  pending = undefined
  void prepareShisui()
})

export const mint = '#97ffda'
export const red = '#ff403c'
const ink = '#08060b'
const white = '#f2fff5'

export function flare(c: Pen, x: number, y: number, size: number, color = mint) {
  wash(c, x, y, size, color + '88')
  c.save()
  c.translate(x, y)
  c.scale(3.1, 0.12)
  glint(c, 0, 0, size, color)
  c.restore()
  glint(c, x, y, size * 0.68, white)
}

export function maple(c: Pen, x: number, y: number, size: number, angle: number, color = mint) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size / 48, size / 48)
  fill(c, color, 'M0 0L-36 -1L-21 -6L-42 -25L-18 -16L-20 -40L-6 -20L0 -49L6 -20L20 -40L18 -16L42 -25L21 -6L36 -1L2 1L0 24Z')
  stroke(c, '#143c38aa', 1.9, 'M0 0L0 -39M-28 -17L0 0L28 -17')
  c.restore()
}

export function ripples(c: Pen, x: number, y: number, size: number, t: number, color = mint) {
  c.save()
  c.translate(x, y)
  c.scale(1, 0.2)
  for (let i = 0; i < 4; i++) {
    const p = (t + i / 4) % 1
    c.save()
    c.globalAlpha *= Math.sin(p * Math.PI)
    const r = size * (0.1 + p * 0.88)
    const start = i * 2.1 + p
    c.beginPath()
    c.arc(0, 0, r, start, start + 4.7)
    trace(c, color, 1.7 + 2 * (1 - p))
    c.beginPath()
    c.arc(0, 0, r + 3, start + 4.8, start + 6.1)
    trace(c, white, 1.7)
    c.restore()
  }
  c.restore()
}

export function iris(c: Pen, x: number, y: number, radius: number, angle: number, tomoe = false, reflection = false) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(radius / 100, radius / 100)
  wash(c, 0, 0, 159, '#ff141c99')
  dot(c, 0, 0, 103, ink)
  const paint = c.createRadialGradient(0, 0, 13, 0, 0, 100)
  paint.addColorStop(0, '#ff522a')
  paint.addColorStop(0.67, '#e60619')
  paint.addColorStop(1, '#620314')
  c.fillStyle = paint
  c.fill()
  if (reflection && art.water) {
    c.save()
    c.clip()
    c.rotate(-angle)
    c.scale(1, -1)
    c.globalCompositeOperation = 'luminosity'
    c.globalAlpha *= 0.85
    c.drawImage(art.water, -322, -106, 540, 212)
    c.restore()
  }
  c.beginPath()
  c.arc(0, 0, 98, 0, turn)
  trace(c, ink, 4)
  if (tomoe) {
    dot(c, 0, 0, 19, ink)
    c.beginPath()
    c.arc(0, 0, 55, 0, turn)
    trace(c, ink, 2)
    for (let i = 0; i < 3; i++) {
      c.rotate(turn / 3)
      dot(c, 0, -55, 16, ink)
      fill(c, ink, 'M0 -71Q34 -70 41 -30Q26 -54 3 -42Z')
    }
  } else {
    for (let i = 0; i < 4; i++) {
      c.rotate(turn / 4)
      fill(c, ink, 'M0 -98Q-10 -57 24 -31Q68 -32 98 0L0 1Z')
    }
    dot(c, 0, 0, 31, ink)
    dot(c, 0, 0, 13, red)
  }
  fill(c, '#fff4e5c9', 'M42 -54L49 -67L66 -71L57 -58Z')
  c.restore()
}

export function slash(c: Pen, x: number, y: number, length: number, angle: number, t: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.globalCompositeOperation = 'lighter'
  const span = length * (0.55 + 0.45 * ease(t * 3))
  if (art.cut) {
    c.save()
    c.rotate(0.19)
    c.drawImage(art.cut, -span / 2, -span / 5, span, span * 0.4)
    c.restore()
  }
  const head = (ease(t * 2) - 0.5) * span * 0.86
  c.beginPath()
  c.moveTo(head, 0)
  c.lineTo(-span * 0.45, 0)
  c.lineTo(head - span * 0.25, 1.8)
  c.fillStyle = mint
  c.fill()
  flare(c, head, 0, span * 0.064)
  for (let i = -3; i <= 3; i++) {
    const h = Math.sin(i * 4) * 32 * t
    maple(c, span * i * 0.087 + 19 * t, h, 2 + Math.abs(i), t * 4 + i)
  }
  c.restore()
}

export function current(c: Pen, points: readonly Point[], seconds: number, wide = false) {
  const tip = points.at(-1)
  if (!tip) return
  const n = points.length
  for (let i = 1; i < n; i++) {
    const a = points[i - 1]
    const b = points[i]
    const p = i / n
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    trace(c, '#60dcb899', (wide ? 12 : 4) * p)
    trace(c, white, (wide ? 2 : 1) * p)
    if (i % (wide ? 9 : 4) === 1) {
      const theta = Math.atan2(b.y - a.y, b.x - a.x)
      const drift = 11 * Math.sin(seconds * 5 + i)
      maple(c, a.x - Math.sin(theta) * drift, a.y + Math.cos(theta) * drift,
        (wide ? 12 : 7) * (1 - p * 0.6), theta + seconds * 3 + i)
    }
  }
  flare(c, tip.x, tip.y, wide ? 15 : 6)
}
