import { unit, wash, type Pen } from '../arcs/ink'

type Form = 'plume' | 'jet' | 'ring' | 'front' | 'vortex'

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

function makeNoise() {
  const field = new Float32Array(256 * 256)
  let seed = 342
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    field[i] = seed / 2147483648 - 1
  }
  return field
}

let field: Float32Array

function noise(x: number, y: number) {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = smooth(x - i)
  const v = smooth(y - j)
  const left = i & 255
  const right = (i + 1) & 255
  const top = (j & 255) << 8
  const bottom = ((j + 1) & 255) << 8
  return mix(
    mix(field[top + left], field[top + right], u),
    mix(field[bottom + left], field[bottom + right], u),
    v
  )
}

function heatColors() {
  const stops = [
    [0, 54, 28, 31, 0],
    [32, 142, 45, 21, 46],
    [51, 161, 26, 6, 129],
    [64, 201, 35, 6, 211],
    [86, 245, 56, 4, 255],
    [114, 255, 114, 5, 255],
    [149, 255, 192, 30, 255],
    [184, 255, 235, 112, 255],
    [218, 255, 249, 202, 255],
    [255, 255, 255, 248, 255]
  ]
  const rgba = new Uint8ClampedArray(1024)
  for (let k = 1; k < stops.length; k++) {
    const a = stops[k - 1]
    const b = stops[k]
    for (let i = a[0]; i <= b[0]; i++) {
      for (let j = 1; j <= 4; j++) rgba[i * 4 + j - 1] = mix(a[j], b[j], (i - a[0]) / (b[0] - a[0]))
    }
  }
  return new Uint32Array(rgba.buffer)
}

const palette = heatColors()

function surface(width: number, height: number) {
  field ??= makeNoise()
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const image = ctx.createImageData(width, height)
  return { canvas, ctx, image, pixels: new Uint32Array(image.data.buffer), time: -1 }
}

const surfaces = new Map<number, ReturnType<typeof surface>>()

const plasmaSurfaces = new Map<number, ReturnType<typeof surface>>()

// The photosphere turns under the corona. After impact the same material expands
// along radial paths, cooling from the centre out to expose the document again.
export function plasma(c: Pen, time: number, compression: number, blast: number) {
  if (typeof OffscreenCanvas === 'undefined') return
  const n = blast > 0 || time < 0.38 ? 208 : 288
  if (!plasmaSurfaces.has(n)) plasmaSurfaces.set(n, surface(n, n))
  const sun = plasmaSurfaces.get(n)
  if (!sun) return
  const { ctx, canvas, pixels, image } = sun
  const speed = time * 1.8 + 4 * blast
  let index = 0
  for (let j = 0; j < n; j++) {
    const y = (j + 0.5 - n / 2) * (3.2 / n)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * (3.2 / n)
      const r = Math.sqrt(x * x + y * y)
      if (r >= 1.59) {
        pixels[index++] = 0
        continue
      }
      const depth = Math.sqrt(Math.max(0, 1 - r * r))
      const bend = blast > 0 ? 0.3 - 0.46 * r : 0.43 * depth - 0.38 * r
      const u = 4.4 * (x + bend * y) + time * 0.83
      const v = 4.4 * (y - bend * x) + speed
      const a = noise(u, v)
      const b = noise(u * 2 + a * 1.32 + 23, v * 2 - a + speed)
      const curl = 1.7 * a + 0.78 * b
      const d = noise(4.3 * u + curl, 4.3 * v + 1.2 * b - time)
      const grain = noise(9 * u + curl * 3 + d, 9 * v + curl - d)
      const vein = Math.abs(a + 0.55 * b + 0.21 * d + 0.12 * grain)
      const filaments = 1 / (1 + 130 * vein * vein)
      const lava = 0.18 * a + 0.13 * b + 0.09 * d + 0.057 * grain + 0.32 * filaments
      const rim = r - 1 + 0.03 * b + 0.017 * d
      let heat: number
      if (blast > 0) {
        const front = r + 0.27 * a + 0.1 * b + 0.08 * d
        heat = 1.82 - front * 1.22 + lava - blast * (2.65 - 1.28 * r)
      } else if (rim < 0) {
        const edge = unit(1 + rim * 16)
        heat = 0.26 + 0.52 * depth + 0.64 * edge + lava + compression * 0.45
      } else {
        heat = 0.79 - 2.85 * rim + 0.38 * a + 0.21 * b + lava
      }
      const fade = unit((1.59 - r) * 5)
      pixels[index++] = palette[Math.floor(255 * unit(0.82 * heat * fade))]
    }
  }
  ctx.putImageData(image, 0, 0)
  c.drawImage(canvas, -160, -160, 320, 320)
}

function resolution(span: number) {
  if (span < 42) return 32
  if (span < 80) return 64
  if (span < 160) return 112
  if (span < 250) return 168
  return 208
}

// Long strokes and selections can cover hundreds of tiles. Share six phases per tick.
export function fireLine(c: Pen, time: number, i: number, height: number) {
  const variant = i % 6
  const tick = Math.floor(time * 30) / 30 + variant * 0.47
  burn(c, 'front', tick, 52, height, 0.96, variant)
}

// The scratch surfaces are shared between panes. Draw each one before the next burn overwrites it.
export function burn(
  c: Pen,
  form: Form,
  time: number,
  width: number,
  height: number,
  heat = 1,
  tile?: number
) {
  if (heat <= 0 || width <= 0 || height <= 0) return
  const ring = form === 'ring' || form === 'vortex'
  c.save()
  c.scale(width / 2, height / 2)
  if (!ring) {
    c.save()
    c.globalAlpha *= unit(heat)
    wash(c, 0, 0.25, 0.95, '#ff6a005c')
    c.restore()
  }
  if (typeof OffscreenCanvas === 'undefined') {
    c.restore()
    return
  }
  const m = c.getTransform()
  const widthPx = 2 * Math.hypot(m.a, m.b)
  const heightPx = 2 * Math.hypot(m.c, m.d)
  const cols =
    tile !== undefined ? 64 : resolution(form === 'jet' ? Math.min(76, widthPx * 0.7) : widthPx)
  const rows =
    tile !== undefined ? 32 : resolution(form === 'jet' ? Math.min(164, heightPx * 0.7) : heightPx)
  const key = tile ?? cols * 256 + rows
  if (!surfaces.has(key)) surfaces.set(key, surface(cols, rows))
  const target = surfaces.get(key)
  if (!target) {
    c.restore()
    return
  }
  const { ctx, image, pixels, canvas } = target
  if (tile === undefined || target.time !== time) {
    target.time = time
    raster(pixels, cols, rows, form, time, heat)
    ctx.putImageData(image, 0, 0)
  }
  c.drawImage(canvas, -1, -1, 2, 2)
  c.restore()
}

function raster(
  pixels: Uint32Array,
  cols: number,
  rows: number,
  form: Form,
  time: number,
  heat: number
) {
  const ring = form === 'ring' || form === 'vortex'
  const jet = form === 'jet'
  const speed = time * (jet ? 3.2 : 1.86)
  const drift = time * 0.52
  const aspect = form === 'front' ? 2.7 : jet ? 0.64 : 1
  const loss = (1 - heat) * 1.2
  let index = 0
  for (let j = 0; j < rows; j++) {
    const y = 1 - (2 * j + 1) / rows
    for (let i = 0; i < cols; i++) {
      const x = (2 * i + 1) / cols - 1
      const radius = ring ? Math.sqrt(x * x + y * y) : 0
      if (ring && radius > 1.08) {
        pixels[index++] = 0
        continue
      }
      // Advect large eddies and fine filaments at different speeds so the tips shear off.
      const across = ring ? 4 * x - 4.6 * radius * y + drift : x * aspect * 4.6 + drift
      const along = ring ? 4 * y + 4.6 * radius * x - speed : (y - speed) * (jet ? 1.42 : 2.65)
      const u = across + along * 0.37
      const v = along - across * 0.37
      const a = noise(u, v)
      const b = noise(u * 1.8 + a + 53, v * 1.6 + drift)
      const w = u * 3.2 + a * 2.2 + b + 41
      const z = v * 3.8 + b * 1.4 + speed
      const d = noise(w, z)
      const fine = noise(w * 2.6 + d, z * 2.3 - drift)
      const curl = 0.53 * a + 0.29 * b + 0.14 * d + 0.07 * fine
      const flow = noise(u + 8.7 + 1.65 * curl, v * 1.25 + b * 0.45)
      const vein = 1 - Math.min(1, Math.abs(flow + curl * 0.7 + d * 0.1) * 6)
      let temp: number
      if (form === 'vortex') {
        const angle = Math.atan2(y, x) + radius * 1.75 + curl * 0.31
        const arm = Math.sin(angle * 5 + radius * time)
        temp = 1.46 - 1.87 * radius + arm * 0.46 + 0.32 * flow + 0.22 * d + 0.2 * vein
      } else if (ring) {
        const ridge = radius - 0.58 + 0.14 * curl + 0.06 * flow
        temp =
          0.77 -
          Math.abs(ridge) * (ridge > 0 ? 3.7 : 7.4) +
          flow * 0.36 +
          0.21 * d +
          0.21 * vein +
          0.09 * fine
      } else {
        const h = (y + 0.61) / 1.61
        const lift = Math.max(0, h)
        const side = Math.abs(x + ((0.12 + 0.48 * lift) * curl) / aspect)
        const edge = form === 'front' ? side * side : side * (jet ? 1.18 : 1.35)
        temp = 1.13 - edge - lift * (jet ? 1.12 : 1.46) - Math.max(0, -h) * 6.85
        temp += (0.28 + 0.43 * lift) * flow + 0.46 * curl + 0.14 * d + 0.07 * fine + 0.21 * vein
        if (jet) {
          const axis = Math.abs(x + 0.23 * lift * curl)
          const core = 1.34 - 1.14 * lift - 4.3 * axis - 9 * Math.max(0, -h) + 0.23 * b
          temp = Math.max(temp, core)
        }
      }
      const fade = ring
        ? unit((1.08 - radius) * 5)
        : unit((1 - Math.max(Math.abs(x), Math.abs(y))) * 4)
      pixels[index++] = palette[Math.max(0, Math.min(255, Math.floor(218 * fade * (temp - loss))))]
    }
  }
}
