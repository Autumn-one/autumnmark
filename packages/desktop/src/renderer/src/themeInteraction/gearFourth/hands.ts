import { featuredPack, onFeaturedUpdate } from '../../util/featuredPacks'

type Pose = 'strike' | 'charge' | 'palm'
let poses: Partial<Record<Pose, ImageBitmap>> = {}
let loading: Promise<void> | undefined

async function decodePose(src: string, pose: Pose) {
  const source = new Image()
  source.src = src
  await source.decode()
  if (pose === 'strike') return createImageBitmap(source)

  // Feather the wrist into the forearm once, before the first frame of a gesture.
  const { width, height } = source
  const cel = new OffscreenCanvas(width, height)
  const ctx = cel.getContext('2d')
  if (!ctx) return createImageBitmap(source)
  ctx.drawImage(source, 0, 0)
  const fade =
    pose === 'charge'
      ? ctx.createLinearGradient(0, 0, width * 0.14, 0)
      : ctx.createLinearGradient(0, height, 0, height * 0.86)
  fade.addColorStop(0, '#0000')
  fade.addColorStop(0.26, '#0001')
  fade.addColorStop(0.75, '#000d')
  fade.addColorStop(1, '#000')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, width, height)
  return cel.transferToImageBitmap()
}

export function prepareHands() {
  if (loading) return loading
  const request = featuredPack('gear-fourth')
    .then(async(pack) => {
      const next: typeof poses = {}
      await Promise.all(
        (['strike', 'charge', 'palm'] as const).map(async(pose) => {
          const src = pack.media['themeInteraction/gearFourth/' + pose + '.webp']
          if (src) next[pose] = await decodePose(src, pose)
        })
      )
      if (loading !== request) return
      for (const img of Object.values(poses)) img.close()
      poses = next
    })
    .catch(() => {
      if (loading === request) loading = undefined
    })
  loading = request
  return request
}

onFeaturedUpdate((id) => {
  if (id !== 'gear-fourth' || !loading) return
  loading = undefined
  void prepareHands()
})

export function hand(pose: Pose) {
  return poses[pose]
}
