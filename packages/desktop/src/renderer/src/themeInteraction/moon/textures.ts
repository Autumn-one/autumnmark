import type { Pen } from '../arcs/ink'
import { featuredPack } from '../../util/featuredPacks'

const frames = {
  sword: [0, 8, 6, 624, 620],
  fist: [0, 641, 0, 616, 612],
  cycle: [0, 7, 638, 610, 600],
  pearl: [0, 658, 642, 560, 541],
  eye: [1, 0, 0, 625, 587],
  impact: [1, 632, 0, 635, 595],
  water: [1, 0, 641, 620, 600],
  silk: [1, 628, 644, 643, 595]
} as const

type Sprite = keyof typeof frames
let sprites: Partial<Record<Sprite, OffscreenCanvas>> = {}
let landscape: HTMLImageElement | undefined
let revision = 0
let pending: Promise<void> | undefined

async function decode(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

async function unpack() {
  const pack = await featuredPack('xianni-moon')
  if (revision === pack.revision) return
  const sheets = await Promise.all(
    ['relics', 'energy'].map((name) =>
      decode(pack.media['themeInteraction/moon/' + name + '.webp'])
    )
  )
  const next: typeof sprites = {}
  for (const key of Object.keys(frames) as Sprite[]) {
    const [index, x, y, w, h] = frames[key]
    const source = sheets[index]
    // Both atlases use a 1280-unit square grid. Feather the cut edges before any additive passes.
    const scale = source.naturalWidth / 1280
    const sprite = new OffscreenCanvas(w, h)
    const c = sprite.getContext('2d')
    if (!c) return
    c.drawImage(source, x * scale, y * scale, w * scale, h * scale, 0, 0, w, h)
    c.globalCompositeOperation = 'destination-in'
    const gap = index ? 0.065 : 0.022
    for (const [dx, dy] of [
      [w, 0],
      [0, h]
    ]) {
      const fade = c.createLinearGradient(0, 0, dx, dy)
      fade.addColorStop(0, '#0000')
      fade.addColorStop(gap, '#000')
      fade.addColorStop(1 - gap, '#000')
      fade.addColorStop(1, '#0000')
      c.fillStyle = fade
      c.fillRect(0, 0, w, h)
    }
    next[key] = sprite
  }
  sprites = next
  landscape = undefined
  revision = pack.revision
}

export function prepareMoon() {
  pending ??= unpack()
    .catch((error) => {
      console.warn('Unable to prepare the Moon Star effects', error)
    })
    .finally(() => {
      pending = undefined
    })
  return pending
}

export async function prepareMoonGallery() {
  await prepareMoon()
  if (landscape) return
  try {
    const pack = await featuredPack('xianni-moon')
    const image = await decode(pack.media['themeInteraction/moon/landscape.webp'])
    if (revision === pack.revision) landscape = image
  } catch (error) {
    console.warn('Unable to prepare the Moon Star landscape', error)
  }
}

export function backdrop(c: Pen) {
  if (landscape) c.drawImage(landscape, 0, 0, 1440, 600)
}

export function place(
  c: Pen,
  id: Sprite,
  x: number,
  y: number,
  w: number,
  h: number,
  opacity = 1,
  angle = 0,
  ax = 0.5,
  ay = 0.5
) {
  const sprite = sprites[id]
  if (!sprite || opacity < 0.003 || w < 0.01 || h < 0.01) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.globalAlpha = Math.min(1, opacity)
  c.drawImage(sprite, -ax * w, -ay * h, w, h)
  c.restore()
}
