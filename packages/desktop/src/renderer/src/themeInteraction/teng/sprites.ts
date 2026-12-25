import type { Pen } from '../arcs/ink'

type Region = readonly [number, number, number, number]

const regions = {
  smoke: [1840, 0, 196, 196],
  eye: [1840, 200, 100, 100],
  link: [1840, 308, 80, 48],
  rim: [1840, 364, 80, 48],
  sword: [0, 980, 320, 648],
  skull: [322, 980, 256, 320],
  moon: [580, 980, 484, 484],
  mound: [1066, 980, 980, 602]
} as const satisfies Record<string, Region>

// Each bank of nine skulls has a matching row of articulated jaws directly below it.
const faces = Array.from({ length: 18 }, (_, i) => {
  const left = (i % 9) * 204
  const top = Math.floor(i / 9) * 488
  const tilt = [-0.64, 0.38, -0.09, 0.66, 0.06, -0.5, 0.33, -0.23, 0.11][i % 9]
  return {
    cap: [left, top, 204, 244] as const,
    chin: [left, top + 244, 204, 244] as const,
    dx: tilt * 31,
    sx: 1 - 0.24 * Math.abs(tilt)
  }
})

let image: HTMLImageElement | undefined
let loading = false

// The preview accepts only data images. Keep the atlas in its own lazy module
// so neither the preview nor the dev server needs a separate image request.
export async function prepareTeng() {
  if (image || loading) return
  loading = true
  try {
    const { default: url } = await import('./fortress.webp?inline')
    const atlas = new Image()
    atlas.src = url
    await atlas.decode()
    image = atlas
  } catch (error) {
    console.warn('Unable to load the Teng fortress atlas', error)
  } finally {
    loading = false
  }
}

export function portrait(seed: number) {
  return faces[seed % faces.length]
}

export function ready() {
  return !!image
}

export function sprite(
  c: Pen,
  part: keyof typeof regions | Region,
  x: number,
  y: number,
  width: number,
  height: number
) {
  if (!image) return
  const [left, top, w, h] = typeof part === 'string' ? regions[part] : part
  c.drawImage(image, left, top, w, h, x, y, width, height)
}
