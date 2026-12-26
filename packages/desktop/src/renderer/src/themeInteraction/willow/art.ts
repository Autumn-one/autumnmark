import { featuredPack } from '../../util/featuredPacks'
import { dot, fill, glint, stroke, turn, type Pen } from '../arcs/ink'

const sheets = ['touch', 'power', 'flow', 'writing', 'dawn', 'night'] as const
type Sheet = typeof sheets[number]
const frames = {
  trail: ['touch', 0], water: ['touch', 1], canopy: ['touch', 2], worlds: ['touch', 3],
  seed: ['power', 0], nova: ['power', 1], blades: ['power', 2], gate: ['power', 3],
  branch: ['flow', 0], dart: ['flow', 1], dew: ['flow', 2], wind: ['flow', 3],
  bud: ['writing', 0], rule: ['writing', 1], seal: ['writing', 2], book: ['writing', 3]
} as const
const images = new Map<Sheet, HTMLImageElement>()
let revision = 0
let loading: Promise<void> | undefined

async function load() {
  const pack = await featuredPack('willow-god')
  if (revision === pack.revision && images.size === sheets.length) return
  revision = pack.revision
  images.clear()
  await Promise.all(sheets.map(async name => {
    const path = name === 'dawn' || name === 'night'
      ? 'themeCovers/art/willow-god-' + (name === 'dawn' ? 2 : 3) + '.webp'
      : 'themeInteraction/willow/' + name + '.webp'
    const image = new Image()
    image.src = pack.media[path]
    await image.decode()
    images.set(name, image)
  }))
}

export function prepareWillow() {
  loading ??= load().catch(error => {
    console.warn('Unable to decode willow artwork', error)
  }).finally(() => { loading = undefined })
  return loading
}

export function landscape(entering: boolean) {
  return images.get(entering ? 'dawn' : 'night')
}

export function sprite(c: Pen, name: keyof typeof frames, x: number, y: number, width: number, angle = 0) {
  const [sheet, slot] = frames[name]
  const image = images.get(sheet)
  if (!image || width <= 0) return
  // The taller second row of the power atlas fits the entire circular crown.
  const split = sheet === 'power' ? 288 : 320
  const top = slot >= 2 ? split : 0
  const rows = slot >= 2 ? 640 - split : split
  const height = width * rows / 480
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.drawImage(image, (slot % 2) * 480, top, 480, rows, -width / 2, -height / 2, width, height)
  c.restore()
}

export const gold = '#ffe29c'
export const jade = '#96efb3'

export function leaf(c: Pen, x: number, y: number, length: number, angle: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(length / 28, length / 28)
  const blade = 'M0 0Q8 -8 28 -3Q17 6 0 0Z'
  fill(c, '#3f9461', blade)
  stroke(c, jade, 0.9, blade)
  stroke(c, gold, 0.9, 'M0 0Q14 -2 28 -3M10 -1l6 -3M16 -2l4 2')
  c.restore()
}

export function scatter(c: Pen, t: number, radius: number, count: number, spin = 0) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + spin
    const p = (t + i * 0.618) % 1
    const r = radius * (0.23 + p * 0.77)
    const x = r * Math.cos(a)
    const y = r * Math.sin(a)
    const size = Math.sin(p * Math.PI)
    if (i % 5 === 0) glint(c, x, y, 3 * size, gold)
    else dot(c, x, y, 0.76 * size, i % 3 ? gold : jade)
  }
}

export function arc(c: Pen, radius: number, angle: number, span: number, alpha: number) {
  c.save()
  c.globalAlpha *= alpha
  c.beginPath()
  c.arc(0, 0, radius, angle, angle + span, span < 0)
  c.lineWidth = 0.55
  c.strokeStyle = gold
  c.stroke()
  glint(c, Math.cos(angle + span) * radius, Math.sin(angle + span) * radius, 3, '#fffbe1')
  c.restore()
}

export function grove(c: Pen, t: number, rotation: number) {
  const grow = 1 - (1 - t) ** 4
  const radius = 45 * grow
  arc(c, radius, -Math.PI / 2, Math.sign(rotation || 1) * turn * Math.min(1, t * 2.4), 0.8)
  for (let i = 0; i < 12; i++) {
    const a = rotation + i * turn / 12
    leaf(c, Math.cos(a) * radius, Math.sin(a) * radius, grow * 9, a + 1.8)
  }
  sprite(c, 'gate', 0, 0, 126 * grow)
  scatter(c, t, radius * 1.12, 38, rotation)
}
