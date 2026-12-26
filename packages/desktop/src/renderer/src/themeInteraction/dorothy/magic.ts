import { featuredPack } from '../../util/featuredPacks'
import { dot, glint, oval, trace, turn, wash, type Pen } from '../arcs/ink'
import type { Point } from '../canvas'

const sheets = ['cast', 'guardian', 'trails'] as const
const atlas = new Map<string, HTMLImageElement>()
const tiles = {
  flash: [0, 0], zipper: [0, 1], charge: [0, 2], tornado: [0, 3],
  broom: [1, 0], crest: [1, 1], gate: [1, 2], return: [1, 3],
  dagger: [2, 1], hat: [2, 3], fan: [2, 6], quill: [2, 7], seal: [2, 8]
} as const

let loading: Promise<void> | undefined

async function decodeWind() {
  const pack = await featuredPack('dorothy')
  await Promise.all(sheets.map(async key => {
    const src = pack.media['themeInteraction/dorothy/' + key + '.webp']
    if (atlas.get(key)?.src === src) return
    const image = new Image()
    image.src = src
    await image.decode()
    atlas.set(key, image)
  }))
}

export function prepareWind() {
  loading ??= decodeWind().catch(error => {
    console.warn('Unable to decode the west wind artwork', error)
  }).finally(() => { loading = undefined })
  return loading
}

export const pink = '#ff80bf'
export const gold = '#ffda8e'
export const blue = '#91acff'

export function light(c: Pen, tile: keyof typeof tiles, x: number, y: number, width: number, angle = 0) {
  const [sheet, cell] = tiles[tile]
  const image = atlas.get(sheets[sheet])
  if (!image?.naturalWidth || width <= 0) return
  const cols = sheet === 2 ? 3 : 2
  const row = Math.floor(cell / cols)
  // The last sheet has unequal gutters between the three rows.
  const cuts = sheet === 2 ? [0, 339, 650, 1024] : [0, 512, 1024]
  const sw = image.naturalWidth / cols
  const sh = image.naturalHeight * (cuts[row + 1] - cuts[row]) / 1024
  const height = width * sh / sw
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.globalCompositeOperation = 'screen'
  c.drawImage(image, sw * (cell % cols) + 2, image.naturalHeight * cuts[row] / 1024 + 2,
    sw - 4, sh - 4, -width / 2, -height / 2, width, height)
  if (tile === 'tornado') {
    // The cyclone fills its entire tile. Fade its rim before drawing the surrounding shock waves.
    c.scale(width / 2, height / 2)
    const rim = c.createRadialGradient(0, 0, 0.57, 0, 0, 1)
    rim.addColorStop(0, '#fff')
    rim.addColorStop(1, '#fff0')
    c.globalCompositeOperation = 'destination-in'
    c.globalAlpha = 1
    c.fillStyle = rim
    c.fillRect(-1, -1, 2, 2)
  }
  c.restore()
}

export function bead(c: Pen, x: number, y: number, r: number) {
  wash(c, x, y, r * 2.8, '#7a96ff69')
  dot(c, x, y, r + 0.55, gold)
  dot(c, x, y, r, '#232472')
  dot(c, x, y + r * 0.3, r * 0.65, '#455cff')
  dot(c, x - r * 0.3, y - r * 0.38, r * 0.32, '#ffffff')
}

export function gust(c: Pen, t: number, radius: number, angle: number, ink = pink, ratio = 0.45) {
  c.save()
  c.rotate(angle)
  c.scale(1, ratio)
  const start = t * turn
  c.beginPath()
  c.arc(0, 0, radius, start - 2.6, start)
  trace(c, ink + '44', 4)
  trace(c, ink, 1.3)
  trace(c, '#fff9ef', 0.42)
  c.restore()
  const x = radius * Math.cos(start)
  const y = radius * Math.sin(start) * ratio
  glint(c, x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), 3, gold)
}

export function scatter(c: Pen, t: number, radius: number, count: number, rain = false) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + t * (rain ? 0 : 1.25)
    const p = (i * 0.618 + t) % 1
    const x = Math.cos(a) * radius * (rain ? 0.82 : p)
    const y = radius * (rain ? 1.7 * p - 0.85 : Math.sin(a) * p * 0.71)
    c.save()
    c.globalAlpha *= Math.sin(p * Math.PI)
    if (rain) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 2, y - 8)
      trace(c, i % 3 ? '#79ceff' : '#efd5ff', 0.4)
    } else if (i % 3) glint(c, x, y, 1.2 + 2 * p, i % 2 ? blue : gold)
    else {
      c.translate(x, y)
      c.rotate(a + p * turn)
      c.beginPath()
      c.moveTo(-3, 0)
      c.quadraticCurveTo(-1, -3, 3, 0)
      c.quadraticCurveTo(1, 2.6, -3, 0)
      c.fillStyle = pink
      c.fill()
    }
    c.restore()
  }
}

export function braid(c: Pen, points: readonly Point[]) {
  const tip = points.at(-1)
  if (!tip) return
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    let distance = 0
    points.forEach((p, i) => {
      const prev = points[i - 1] ?? p
      distance += Math.hypot(p.x - prev.x, p.y - prev.y)
      const a = Math.atan2(p.y - prev.y, p.x - prev.x)
      const d = 4 * Math.sin(distance / 8 + j * turn / 3) * (i + 1) / points.length
      c.lineTo(p.x - d * Math.sin(a), p.y + d * Math.cos(a))
    })
    const ink = [pink, gold, '#ffb3dc'][j]
    trace(c, ink + '36', 4)
    trace(c, ink, j === 1 ? 0.85 : 1.7)
  }
  bead(c, tip.x, tip.y, 3.1)
  glint(c, tip.x + 3, tip.y - 3, 4, gold)
}

export function portal(c: Pen, opening: boolean, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  const scale = Math.min(width / 102, height / 68)
  c.scale(scale, scale)
  if (opening) {
    const k = Math.min(1, t * 3)
    c.scale(0.04 + 0.96 * k, 1)
    light(c, 'gate', 0, 0, 95)
    gust(c, t, 44, -0.15)
    scatter(c, t, 54, 22)
  } else {
    light(c, 'return', 12 * t - 6, 0, 92)
    for (let j = 0; j < 3; j++) {
      const x = -45 + 78 * ((t + j / 3) % 1)
      glint(c, x, 7 * Math.sin(x / 9 + j), 3, j ? pink : gold)
    }
    oval(c, 34, 0, 7, 10, gold, 0.5)
  }
}
