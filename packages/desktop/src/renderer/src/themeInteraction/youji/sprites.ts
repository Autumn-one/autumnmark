import { featuredPack } from '../../util/featuredPacks'
import { prepareSprite } from '../sprite'
import type { Pen } from '../arcs/ink'

const tiles = {
  sunbird: ['sunbird', 0, 0, 1080, 1080],
  mirror: ['mirror', 0, 0, 1080, 1080],
  feather: ['plumes', 0, 0, 558, 446],
  impact: ['plumes', 562, 0, 560, 446],
  guard: ['plumes', 0, 453, 558, 432],
  sweep: ['plumes', 560, 453, 562, 432],
  wings: ['plumes', 0, 891, 560, 439],
  veil: ['plumes', 562, 891, 560, 439],
  orbit: ['seals', 0, 0, 622, 595],
  shards: ['seals', 627, 0, 627, 598],
  bird: ['seals', 0, 602, 626, 652],
  seal: ['seals', 628, 602, 626, 602]
} as const

type Tile = keyof typeof tiles
let sprites: Partial<Record<Tile, HTMLCanvasElement>> = {}
let revision: number | undefined
let pending: Promise<void> | undefined

async function decode() {
  const pack = await featuredPack('youji')
  if (revision === pack.revision) return
  const sheets = {
    plumes: new Image(),
    seals: new Image(),
    sunbird: new Image(),
    mirror: new Image()
  }
  await Promise.all(
    Object.entries(sheets).map(async([name, sheet]) => {
      sheet.src = pack.media['themeInteraction/youji/' + name + '.webp']
      await sheet.decode()
    })
  )
  const next: typeof sprites = {}
  for (const key of Object.keys(tiles) as Tile[]) {
    const [sheet, x, y, width, height] = tiles[key]
    next[key] = prepareSprite(sheets[sheet], {
      crop: [x, y, width, height],
      blackMatte: true,
      feather: key === 'shards' ? 0.15 : 0.025
    })
  }
  sprites = next
  revision = pack.revision
}

export function prepareYouji() {
  if (!pending) {
    pending = decode()
      .catch((error) => {
        console.warn('Could not load Vermilion Bird artwork', error)
      })
      .finally(() => {
        pending = undefined
      })
  }
  return pending
}

export function texture(tile: Tile) {
  return sprites[tile]
}

let wingLayer: HTMLCanvasElement | undefined

// Mask only the wings. Applying destination-in to the live canvas would also crop the sparks.
export function revealWings(c: Pen, width: number, progress: number, opacity: number) {
  const wings = sprites.wings
  if (!wings) return
  if (progress >= 1) {
    sprite(c, 'wings', 0, 0, width, opacity)
    return
  }
  if (!wingLayer) {
    wingLayer = document.createElement('canvas')
    wingLayer.width = wings.width
    wingLayer.height = wings.height
  }
  const pen = wingLayer.getContext('2d')
  if (!pen) return
  const w = wings.width
  const h = wings.height
  pen.clearRect(0, 0, w, h)
  pen.drawImage(wings, 0, 0)
  pen.save()
  pen.globalCompositeOperation = 'destination-in'
  const mask = pen.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, w * 0.75)
  const reach = 0.015 + progress * 0.98
  mask.addColorStop(0, '#fff')
  mask.addColorStop(Math.max(0.001, reach - 0.209), '#fff')
  mask.addColorStop(reach, '#fff0')
  pen.fillStyle = mask
  pen.fillRect(0, 0, w, h)
  pen.restore()
  const height = (width * h) / w
  c.save()
  c.globalAlpha *= opacity
  c.drawImage(wingLayer, -width / 2, -height / 2, width, height)
  c.restore()
}

export function sprite(
  c: Pen,
  tile: Tile,
  x: number,
  y: number,
  width: number,
  opacity: number,
  angle = 0,
  pivotX = 0.5,
  pivotY = 0.5
) {
  const image = sprites[tile]
  if (!image || width <= 0 || opacity <= 0) return
  const height = (width * image.height) / image.width
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.globalAlpha *= Math.min(1, opacity)
  c.drawImage(image, -width * pivotX, -height * pivotY, width, height)
  c.restore()
}
