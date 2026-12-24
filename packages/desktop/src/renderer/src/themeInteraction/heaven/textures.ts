import { unit as sat, type Pen } from '../arcs/ink'
import { featuredPack } from '../../util/featuredPacks'
import { mix, smooth, rand } from './brush'

const { floor, hypot } = Math
let smoke: HTMLCanvasElement | undefined
let wash: HTMLCanvasElement | undefined
let hand: HTMLCanvasElement | undefined
let loading = false

// All panes use the same noise field. No canvases or image decoders run until the theme is active.
function createClouds() {
  const rng = rand(3987)
  const values = Float32Array.from({ length: 65536 }, rng)
  function noise(x: number, y: number) {
    let i = floor(x)
    const j = floor(y)
    const a = smooth(0, 1, x - i),
      b = smooth(0, 1, y - j)
    i = (i + j * 256) & 65535
    return mix(
      mix(values[i], values[(i + 1) & 65535], a),
      mix(values[(i + 256) & 65535], values[(i + 257) & 65535], a),
      b
    )
  }
  function clouds(x: number, y: number) {
    let s = 0,
      f = 0.54
    for (let j = 0; j < 6; j++) {
      s += noise(x, y) * f
      const ox = x
      x = x * 1.77 - y * 1.16 + 4.24
      y = y * 1.77 + ox * 1.16 - 2.91
      f *= 0.48
    }
    return s
  }
  return { noise, clouds }
}
let field: ReturnType<typeof createClouds> | undefined
function cloudField() {
  if (!field) field = createClouds()
  return field
}
function surface(n: number) {
  const a = document.createElement('canvas')
  a.width = a.height = n
  return a.getContext('2d')
}
function texture(ink: number[], seed: number) {
  const n = 144
  const ctx = surface(n)
  if (!ctx) return
  const { noise, clouds } = cloudField()
  const pix = ctx.createImageData(n, n)
  const data = pix.data
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 - 1,
        v = (y / n) * 2 - 1,
        r = hypot(u, v)
      if (r > 1) continue
      const i = (y * n + x) * 4
      const k = clouds(
        u * 3.9 + seed + noise(u * 6, v * 5) * 0.48,
        v * 4.2 + noise(u * 5, v * 4) * 0.5
      )
      const z = (k - 0.5) * 0.8
      const opacity = smooth(1, 0.56, r) * sat((1 - r + z) * 1.6 - 0.24)
      const tint = 1 - smooth(0.22, 0.86, k)
      data[i] = ink[0] + tint * 53
      data[i + 1] = ink[1] + tint * 54
      data[i + 2] = ink[2] + tint * 53
      data[i + 3] = 255 * opacity * (0.43 + 0.57 * k)
    }
  ctx.putImageData(pix, 0, 0)
  return ctx.canvas
}

// Only the right half of the fifth cover contains the hand. Fade it into the live clouds before drawing.
async function prepareHand() {
  const pack = await featuredPack('xianni-heaven')
  const handImage = new Image()
  handImage.src = pack.media['themeCovers/art/xianni-heaven-5.webp']
  await handImage.decode()
  const n = 192
  const ctx = surface(n)
  const scene = surface(384)
  if (!ctx || !scene) return
  const { clouds } = cloudField()
  const pix = ctx.createImageData(n, n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 - 1,
        v = (y / n) * 2 - 1
      const r = hypot(u, v * 0.96)
      if (r > 1) continue
      const grain = clouds(u * 6.8 + 1, v * 5.1)
      const edge = smooth(0.99, 0.62, r + (grain - 0.5) * 0.34)
      const margin = smooth(0, 0.17, y / n) * smooth(1, 0.76, y / n)
      pix.data[(y * n + x) * 4 + 3] = 255 * edge * margin
    }
  ctx.putImageData(pix, 0, 0)
  scene.drawImage(handImage, 730, 0, 780, 512, 0, 0, 384, 384)
  scene.globalCompositeOperation = 'destination-in'
  scene.drawImage(ctx.canvas, 0, 0, 384, 384)
  hand = scene.canvas
}

export function prepareHeaven(needHand: boolean) {
  if (!smoke) smoke = texture([10, 19, 40], 37)
  if (!wash) wash = texture([145, 55, 6], 5)
  if (needHand && !hand && !loading) {
    loading = true
    prepareHand()
      .catch((error) => console.warn('Unable to load the heavenly hand', error))
      .finally(() => {
        loading = false
      })
  }
}

export function paintHand(c: Pen) {
  if (hand) c.drawImage(hand, -156, -128, 312, 204.8)
}

export function fog(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  a: number,
  rot = 0,
  warm = false
) {
  const tex = warm ? wash : smoke
  if (!tex) return
  c.save()
  c.globalAlpha *= sat(a)
  c.translate(x, y)
  c.rotate(rot)
  c.drawImage(tex, -w / 2, -h / 2, w, h)
  c.restore()
}
