import { featuredPack } from '../../util/featuredPacks'
import { prepareSprite } from '../sprite'
import type { Pen } from '../arcs/ink'

const tiles = {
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
  const sheets = { plumes: new Image(), seals: new Image() }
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
