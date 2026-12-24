import type { Pen } from '../arcs/ink'
import url from './fortress.webp?url'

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

export function prepareTeng() {
  if (image) return
  image = new Image()
  image.src = url
}

export function portrait(seed: number) {
  return faces[seed % faces.length]
}

export function ready() {
  return !!image?.naturalWidth
}

export function sprite(
  c: Pen,
  part: keyof typeof regions | Region,
  x: number,
  y: number,
  width: number,
  height: number
) {
  if (!image?.naturalWidth) return
  const [left, top, w, h] = typeof part === 'string' ? regions[part] : part
  c.drawImage(image, left, top, w, h, x, y, width, height)
}
