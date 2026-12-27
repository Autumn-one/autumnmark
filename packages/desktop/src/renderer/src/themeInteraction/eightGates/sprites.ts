import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'
import { prepareSprite } from '../sprite'

const images = ['dragon', 'tiger', 'titles'] as const
export const sprites: Partial<Record<(typeof images)[number], HTMLCanvasElement>> = {}
let loading: Promise<void> | undefined

onFeaturedUpdate(id => {
  if (id !== 'eight-gates' || !loading) return
  loading = undefined
  void prepareGates()
})

async function decode(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  return prepareSprite(image, { blackMatte: true })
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
