import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'

const images = ['dragon', 'tiger', 'titles'] as const
export const sprites: Partial<Record<(typeof images)[number], HTMLCanvasElement>> = {}
let loading: Promise<void> | undefined

onFeaturedUpdate(id => {
  if (id !== 'eight-gates' || !loading) return
  loading = undefined
  void prepareGates()
})

// Convert the black matte to alpha once. Screen blending on a transparent
// interaction canvas would otherwise leave opaque rectangles over the document.
async function decode(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const alpha = Math.max(data[i], data[i + 1], data[i + 2])
    data[i + 3] = alpha
    if (!alpha) continue
    for (let j = i; j < i + 3; j++) data[j] = (data[j] * 255) / alpha
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

export function prepareGates() {
  if (loading) return loading
  loading = featuredPack('eight-gates')
    .then(async(pack) => {
      await Promise.all(
        images.map(async(name) => {
          const source = pack.media['eight-gates/' + name + '.webp']
          if (source) sprites[name] = await decode(source)
        })
      )
    })
    .catch(() => {
      loading = undefined
    })
  return loading
}
