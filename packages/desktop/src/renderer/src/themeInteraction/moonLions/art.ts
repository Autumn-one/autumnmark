import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'
import type { Pen } from '../arcs/ink'

const resources = ['techniques', 'portrait', 'return', 'sight', 'script'] as const
type Resource = typeof resources[number]
const frames = {
  tap: [0, 0, 764, 292],
  veins: [769, 1, 766, 288],
  wind: [3, 294, 757, 361],
  dome: [769, 293, 766, 361],
  charge: [5, 656, 756, 367],
  left: [769, 656, 383, 367],
  right: [1152, 656, 383, 367]
} as const
let art: Partial<Record<Resource, HTMLImageElement>> = {}
let loading: Promise<void> | undefined

export function prepareLions() {
  if (loading) return loading
  const request = featuredPack('moon-lions').then(async pack => {
    const next: typeof art = {}
    await Promise.all(resources.map(async name => {
      const source = pack.media['themeInteraction/moonLions/' + name + '.webp']
      if (!source) return
      const image = new Image()
      image.src = source
      await image.decode()
      next[name] = image
    }))
    if (loading === request) art = next
  }).catch(() => {
    if (loading === request) loading = undefined
  })
  loading = request
  return request
}

onFeaturedUpdate(id => {
  if (id !== 'moon-lions' || !loading) return
  loading = undefined
  void prepareLions()
})

export function imprint(c: Pen, frame: keyof typeof frames, width: number, x = 0, y = 0) {
  if (!art.techniques) return
  const [left, top, w, h] = frames[frame]
  const height = width * h / w
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.drawImage(art.techniques, left, top, w, h, x - width / 2, y - height / 2, width, height)
  c.restore()
}

// Keep the still illustration independent of the transparent screen-blended energy layer.
export function backdrop(canvas: HTMLCanvasElement, name: 'return' | 'sight' | 'portrait') {
  const image = art[name]
  if (!image) {
    void prepareLions().then(() => {
      if (canvas.isConnected && art[name]) backdrop(canvas, name)
    })
    return
  }
  const background = 'url("' + image.src + '") center / cover no-repeat'
  if (name === 'portrait' && art.script) {
    canvas.style.background = 'url("' + art.script.src + '") center 93% / 31% auto no-repeat, ' +
      'linear-gradient(transparent 66%, #090c21c9), ' + background
    canvas.style.backgroundBlendMode = 'screen, normal, normal'
  } else canvas.style.background = background
}
