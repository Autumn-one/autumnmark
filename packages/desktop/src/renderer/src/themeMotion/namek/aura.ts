import { smooth, rand, unit, layer, wave, cycle, mix, TAU, type Frame, type Pen } from './timing'
const { floor, abs, sqrt, min, max, sin, cos } = Math

function turbulence() {
  const count = 512 * 512
  const field = new Float32Array(count)
  for (const [n, k] of [
    [8, 0.62],
    [16, 0.28],
    [32, 0.15],
    [64, 0.08],
    [128, 0.045],
    [256, 0.025]
  ]) {
    const seed = Float32Array.from({ length: n * n }, (_, i) => rand(i + n * 29) * 2 - 1)
    for (let y = 0; y < 512; y++) {
      const v = (y * n) / 512,
        j = floor(v),
        fy = smooth(v - j),
        a = j * n,
        b = ((j + 1) % n) * n
      for (let x = 0; x < 512; x++) {
        const u = (x * n) / 512,
          i = floor(u),
          fx = smooth(u - i),
          next = (i + 1) % n
        field[y * 512 + x] +=
          k * mix(mix(seed[a + i], seed[a + next], fx), mix(seed[b + i], seed[b + next], fx), fy)
      }
    }
  }
  return field
}
// A tileable field keeps both the moving fine strands and the slower, wider curls continuous across loops.
let field: Float32Array | undefined
export function noise(x: number, y: number) {
  field ??= turbulence()
  return field[((floor(y) & 511) << 9) + (floor(x) & 511)]
}

export function colorRamp(stops: [number, number, number, number, number][]) {
  const table = new Uint32Array(1024)
  for (let i = 0; i < table.length; i++) {
    const t = i / table.length
    const end = stops.findIndex(stop => stop[0] > t)
    const a = stops[end - 1]
    const b = stops[end]
    const weight = (t - a[0]) / (b[0] - a[0])
    let color = 0
    for (let channel = 0; channel < 4; channel++) {
      color |= (mix(a[channel + 1], b[channel + 1], weight) | 0) << (channel * 8)
    }
    table[i] = color
  }
  return table
}

export const palette = colorRamp([
  [0, 255, 125, 7, 0],
  [0.19, 255, 150, 8, 36],
  [0.295, 255, 141, 7, 85],
  [0.34, 255, 152, 6, 193],
  [0.385, 255, 184, 0, 226],
  [0.56, 255, 204, 5, 246],
  [0.58, 255, 224, 17, 255],
  [0.73, 255, 233, 46, 255],
  [0.75, 255, 241, 97, 255],
  [0.87, 255, 250, 147, 255],
  [0.89, 255, 254, 201, 255],
  [1, 255, 255, 250, 255]
])

// Reuse the plasma buffer for all copies of a visible cover in a pane.
export function createAura(rift: boolean, full: boolean) {
  const left = rift ? 850 : 602,
    top = rift ? -60 : 0
  const size = rift ? 414 : 1198,
    height = rift ? 441 : 600
  const scale = (rift ? 0.9 : 0.48) * (full ? 1 : 0.72)
  const w = Math.round(size * scale),
    h = Math.round(height * scale)
  const surface = layer(w, h)
  const img = surface.createImageData(w, h)
  const view = new Uint32Array(img.data.buffer)
  return (c: Pen, { power, t, lift }: Frame) => {
    const speed = (t / cycle) * 512
    const widthScale = 0.96 + 0.22 * power + 0.33 * lift
    const sway = wave(t, 1) * 13
    let k = 0
    for (let j = 0; j < h; j++) {
      const y = top + (j * height) / h
      const v = rift ? (310 - y) / 285 : (600 - y) / 600
      const center = rift ? 1053 + v * 12 : 1282 + 31 * v
      const baseW = rift
        ? sqrt(max(0, 1 - ((v - 0.414) * 1.81) ** 2)) *
          smooth((v + 0.13) * 3.5) *
          (1 - 0.78 * smooth((v - 0.59) * 2.8))
        : 0
      const startL = rift ? 0 : 264 - 109 * v + 59 * sin(5.7 * v + 0.03)
      const startR = rift ? 0 : 271 - 99 * v + 16 * cos(5.8 * v)
      const displace = rift ? (0.36 - v) * 12 : -v * 31
      const longitudinal = y * (rift ? 0.66 : 0.207)
      const drift = longitudinal + speed * 2
      const curl = sin(y * 0.016 + (t * TAU * 5) / cycle) * 13 + 24 * noise(28, drift)
      const basePower = rift ? 0.79 - smooth((v - 0.36) / 0.74) * 0.25 + power * 0.13 : 0.73 + 0.048 * power
      const bottom = rift ? smooth((v + 0.087) * 5.7) : 1
      const crest = rift ? smooth((1.02 + 0.09 * power - v) * 4.2) : 1
      const spread = rift ? (baseW * 43 + 12) * widthScale : (180 + 21 * cos(v * 6)) * widthScale
      const flankWidth = rift ? 0.267 : 1
      for (let i = 0; i < w; i++) {
        const x = left + (i * size) / w - center
        const side = x < 0 ? -1 : 1
        const boundary = rift ? baseW * 28 : side < 0 ? startL : startR
        const dist = abs(x) - boundary
        if (dist < -spread * 1.63 || dist > spread * 2.18 || bottom * crest === 0) {
          view[k++] = 0
          continue
        }
        const u = (x + side * displace) / flankWidth
        const flow = noise(u * 0.36 + 156 + sway, drift * 0.5) * 50 + curl
        const striation = (u + flow) * 1.1
        const big = noise(striation * 0.63, drift)
        const med = noise(striation * 1.32 + big * 24, drift * 2 + 151)
        const fine = noise(striation * 3.31 + med * 22, longitudinal * 3.87 + speed * 7)
        const len = (dist + side * flow * flankWidth * 0.42) / spread
        const density = basePower - 0.7 * abs(len - 0.074) + big * 0.45 + med * 0.186 + fine * 0.081
        const vein = unit(1 - abs(big + med * 0.5 + fine * 0.16 - 0.15) * 11)
        const energy =
          (density + vein * 0.164 + 0.07 * unit(1 - abs(len) * 1.8) + (rift ? 0.29 * unit(1 - abs(x) / 38) : 0)) *
          bottom *
          crest
        view[k++] = palette[max(0, min(1023, (energy * 1024) | 0))]
      }
    }
    surface.putImageData(img, 0, 0)
    c.save()
    c.globalAlpha = full ? 1 : 0.85
    c.drawImage(surface.canvas, left, top, size, height)
    c.restore()
  }
}
