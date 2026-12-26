import { unit as clamp, type Pen } from '../arcs/ink'
import { featuredPack } from '../../util/featuredPacks'

const hot = '#ff6530'
let atlas: HTMLImageElement | undefined
let bird: HTMLImageElement | undefined
let pending: Promise<void> | undefined
let revision = 0

async function loadSprites() {
  const pack = await featuredPack('huo-linger')
  if (pack.revision === revision) return
  const images = ['petals', 'bird'].map((suffix) => {
    const image = new Image()
    image.src = pack.media['anime/huo-linger-' + suffix + '.webp']
    return image
  })
  await Promise.all(images.map((image) => image.decode()))
  atlas = images[0]
  bird = images[1]
  revision = pack.revision
}

export function prepareMulberry() {
  if (!pending) {
    pending = loadSprites()
      .catch((error) => console.warn('Unable to load Fire Mulberry artwork', error))
      .finally(() => {
        pending = undefined
      })
  }
  return pending
}

const glowCache = new Map<string, HTMLCanvasElement>()
export function aura(c: Pen, x: number, y: number, r: number, color = hot, a = 1, ry = r) {
  if (a <= 0 || r <= 0) return
  let tile = glowCache.get(color)
  if (!tile) {
    if (typeof CanvasRenderingContext2D === 'undefined') return
    tile = document.createElement('canvas')
    tile.width = tile.height = 128
    const pen = tile.getContext('2d')
    if (!pen) return
    const glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [k, s] of [
      [0, 'ff'],
      [0.08, 'd7'],
      [0.22, '79'],
      [0.44, '2d'],
      [0.7, '0f'],
      [1, '00']
    ] as const)
      glow.addColorStop(k, color + s)
    pen.fillStyle = glow
    pen.fillRect(0, 0, 128, 128)
    glowCache.set(color, tile)
  }
  c.save()
  c.globalAlpha *= clamp(a)
  c.drawImage(tile, x - r, y - ry, r * 2, ry * 2)
  c.restore()
}

const cells = { blossom: [0, 0], feather: [1, 0], butterfly: [0, 1], petal: [1, 1] } as const
export function sprite(
  c: Pen,
  motif: keyof typeof cells | 'bird',
  x: number,
  y: number,
  w: number,
  rot = 0,
  a = 1
) {
  if (w < 0.3 || a <= 0 || !atlas || !bird) return
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.globalAlpha *= clamp(a)
  c.globalCompositeOperation = 'lighter'
  if (motif === 'bird') {
    const h = (w * bird.naturalHeight) / bird.naturalWidth
    c.drawImage(bird, -w / 2, -h / 2, w, h)
  } else {
    const [col, row] = cells[motif]
    const size = atlas.naturalWidth / 2
    c.drawImage(atlas, col * size, row * size, size, size, -w / 2, -w / 2, w, w)
  }
  c.restore()
}
