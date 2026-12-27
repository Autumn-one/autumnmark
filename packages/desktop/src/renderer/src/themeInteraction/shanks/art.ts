import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'

const resources = {
  crest: 'shanks/crew.svg',
  wave: 'themeInteraction/shanks/wave.webp',
  sea: 'shanks/sea.webp',
  wing: 'shanks/wing.webp',
  lettering: 'shanks/kamusari.webp'
} as const

type Artwork = Partial<Record<keyof typeof resources, HTMLImageElement | OffscreenCanvas>>

// The two ink plates use a black matte. Remove it once so they can cross transparent
// areas of a pane without replacing the text behind the effect with a black rectangle.
function inkPlate(image: HTMLImageElement) {
  const plate = new OffscreenCanvas(image.naturalWidth, image.naturalHeight)
  const pen = plate.getContext('2d')
  if (!pen) return image
  pen.drawImage(image, 0, 0)
  const pixels = pen.getImageData(0, 0, plate.width, plate.height)
  const rgba = pixels.data
  for (let i = 0; i < rgba.length; i += 4) {
    const opacity = Math.max(rgba[i], rgba[i + 1], rgba[i + 2])
    rgba[i + 3] = opacity
    if (!opacity) continue
    for (let channel = i; channel < i + 3; channel++) rgba[channel] *= 255 / opacity
  }
  pen.putImageData(pixels, 0, 0)
  return plate
}

export let art: Artwork = {}
let loading: Promise<void> | undefined

export function prepareShanks() {
  if (loading) return loading
  const request = featuredPack('shanks')
    .then(async(pack) => {
      const images: Artwork = {}
      const keys = Object.keys(resources) as (keyof Artwork)[]
      await Promise.all(
        keys.map(async(key) => {
          const source = pack.media[resources[key]]
          if (!source) return
          const image = new Image()
          image.src = source
          await image.decode()
          images[key] = key === 'wing' || key === 'lettering' ? inkPlate(image) : image
        })
      )
      if (request === loading) art = images
    })
    .catch(() => {
      if (request === loading) loading = undefined
    })
  loading = request
  return request
}

onFeaturedUpdate((id) => {
  if (id !== 'shanks' || !loading) return
  loading = undefined
  void prepareShanks()
})
