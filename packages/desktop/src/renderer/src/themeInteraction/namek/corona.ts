import { colorRamp, noise } from '../../themeMotion/namek/aura'
import { smooth, unit, TAU, rand, fract, type Pen } from '../../themeMotion/namek/timing'
import { texture } from './texture'

const { sin, cos, min, max, floor, abs, PI } = Math
const novaSize = 320
const sunTexture = texture(novaSize, novaSize)
// Pixel positions are invariant across frames and editor panes.
function polarMap() {
  const sunPolar = new Float32Array(novaSize * novaSize * 2)
  const arcCos = new Float32Array(2048),
    arcSin = new Float32Array(2048)
  for (let k = 0; k < 2048; k++) {
    arcCos[k] = cos((k * TAU) / 2048)
    arcSin[k] = sin((k * TAU) / 2048)
  }
  for (let k = 0; k < novaSize * novaSize; k++) {
    const x = ((k % novaSize) + 0.5) / novaSize - 0.5,
      y = (floor(k / novaSize) + 0.5) / novaSize - 0.5
    sunPolar[2 * k] = Math.hypot(x, y) * 3.86
    sunPolar[2 * k + 1] = (Math.atan2(y, x) * 2048) / TAU
  }
  return { sunPolar, arcCos, arcSin }
}
let map: ReturnType<typeof polarMap> | undefined
const coronaLut = colorRamp([
  [0, 255, 77, 6, 0],
  [0.09, 255, 70, 0, 19],
  [0.235, 255, 75, 0, 118],
  [0.38, 255, 110, 0, 221],
  [0.56, 255, 168, 3, 250],
  [0.66, 255, 208, 18, 255],
  [0.73, 255, 237, 87, 255],
  [0.845, 255, 249, 171, 255],
  [0.94, 255, 254, 228, 255],
  [1, 255, 255, 255, 255]
])

export function stellarSurface(c: Pen, r: number, t: number, heat: number, energy: number) {
  if (energy < 0.01 || r < 3) return
  const target = sunTexture()
  if (!target) return
  const { pen: sunBuffer, image: sunPixels, pixels: sunMap } = target
  map ??= polarMap()
  const { sunPolar, arcCos, arcSin } = map
  const w = t * 154
  for (let k = 0; k < sunMap.length; k++) {
    const d = sunPolar[k * 2]
    if (d > 1.91) {
      sunMap[k] = 0
      continue
    }
    const phi = (sunPolar[k * 2 + 1] + (d * 128 - t * 221)) & 2047
    const x = arcCos[phi],
      y = arcSin[phi]
    const f = noise(x * 97 + w * 0.44 + 188, y * 97 - d * 74 + w + 55)
    const p = (phi + f * 103 + d * d * 41) & 2047
    const m = noise(arcCos[p] * 214 + d * 89 - w, arcSin[p] * 214 - d * 99 + w * 0.66)
    const edge = noise(arcCos[p] * 414 + f * 21 + w, arcSin[p] * 414 + m * 41 - d * 81 + w * 1.3)
    const distortion = 0.28 * f + 0.17 * m + 0.1 * edge
    const gap = d - (0.87 + 0.12 * f + 0.045 * m)
    const filament = unit(1 - abs(gap + 0.087 * edge) * 26)
    const flame = 0.8 - max(0, gap) * 1.42 + distortion * 1.98 + 0.26 * filament
    const base = 1.23 - d * 0.96 + 0.16 * f + 0.34 * m + 0.25 * edge + 0.46 * heat
    const outer = flame * smooth((gap + 0.22 + distortion * 0.37) * 5.7)
    const lightness = (max(base, outer) + 0.3 * filament) * smooth((1.92 - d) * 3)
    sunMap[k] = coronaLut[min(1023, max(0, (lightness * 1024) | 0))]
  }
  sunBuffer.putImageData(sunPixels, 0, 0)
  c.save()
  c.globalAlpha *= unit(energy)
  c.rotate(0.1 * sin(t * 6))
  c.drawImage(sunBuffer.canvas, -1.93 * r, -1.93 * r, 3.86 * r, 3.86 * r)
  c.restore()
}

const beamTexture = texture(192, 352)

export function skyFire(c: Pen, r: number, h: number, d: number, energy: number) {
  if (energy < 0.005) return
  const target = beamTexture()
  if (!target) return
  const { pen: pillar, image: pillarPixels, pixels: fireData } = target
  const offset = d * 329
  let index = 0
  for (let j = 0; j < 352; j++) {
    const v = (j - 176) / 176
    const y = abs(v) * 125
    const rising = offset - y
    const s = 0.62 + 0.47 * abs(v) + 0.119 * sin(y * 0.08 + offset * 0.04)
    const wind = (noise(144, rising * 0.66) * 22 + 11 * sin(offset * 0.027 - y * 0.06)) * abs(v) ** 0.6
    for (let i = 0; i < 192; i++) {
      const x = i - 96 - wind
      const f = noise(x * 0.91 + 26, rising * 0.78 + (v < 0 ? 58 : 247))
      const g = noise(x * 1.59 + 31 * f, rising * 1.38)
      const m = noise(x * 4.7 + 18 * f + 31 * g, 207 + rising * 3.31)
      const a = abs(x + f * 10) / (s * 83)
      const filament = unit(0.97 - abs(f + 0.52 * g + 0.08) * 12)
      const value =
        (1.09 + 0.54 * f + 0.42 * g + 0.21 * m + 0.23 * filament - a * 1.21 + 0.17 * unit(1 - a * 4.5)) *
        smooth((95 - abs(i - 96)) / 24)
      fireData[index++] = coronaLut[min(1023, max(0, (value * 1024) | 0))]
    }
  }
  pillar.putImageData(pillarPixels, 0, 0)
  c.save()
  c.rotate(0.062)
  c.globalAlpha *= unit(energy)
  c.drawImage(pillar.canvas, -r, -h, r * 2, h * 2)
  const lightStrip = c.createLinearGradient(-r, 0, r, 0)
  for (const [n, a] of [
    [0, 0],
    [0.28, 0.14],
    [0.47, 0.74],
    [0.5, 0.97],
    [0.55, 0.68],
    [0.81, 0.08],
    [1, 0]
  ])
    lightStrip.addColorStop(n, 'rgba(255,246,178,' + a + ')')
  c.fillStyle = lightStrip
  c.fillRect(-r, -h, r * 2, h * 2)
  for (let i = 0; i < 48; i++) {
    const side = i % 2 === 0 ? 1 : -1
    const f = fract(d * (1.1 + rand(i) * 1.7) + rand(i * 11))
    const x = (rand(i + 22) - 0.5) * r * 2.72
    const y = side * f * h
    const end = x * (1.19 + 0.22 * rand(71 * i))
    const len = (0.1 + rand(43 + i) * 0.73) * h
    c.fillStyle = i % 3 ? '#fffedd' : '#ffb404'
    c.globalAlpha = energy * unit(sin(PI * f) * (0.21 + rand(i) * 0.64))
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(end, y + side * len)
    c.lineTo(x + rand(i + 686) * 3.4, y)
    c.closePath()
    c.fill()
  }
  c.restore()
}
