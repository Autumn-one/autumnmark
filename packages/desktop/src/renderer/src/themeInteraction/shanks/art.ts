import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'
import { prepareSprite } from '../sprite'

const resources = {
  crest: 'shanks/crew.svg',
  wave: 'themeInteraction/shanks/wave.webp',
  sea: 'shanks/sea.webp',
  wing: 'shanks/wing.webp',
  lettering: 'shanks/kamusari.webp'
} as const

type Artwork = Partial<Record<keyof typeof resources, HTMLImageElement | HTMLCanvasElement>>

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
          images[key] = key === 'wing' || key === 'lettering' || key === 'wave'
            ? prepareSprite(image, { blackMatte: true }) : image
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
