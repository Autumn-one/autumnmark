import type { Pen } from '../arcs/ink'
import { cachedPack, featuredPack } from '../../util/featuredPacks'
import {
  brush,
  type Vertex,
  TAU,
  prismatic,
  lerp,
  rand,
  fract,
  clamp,
  out,
  smooth,
  wave,
  ramp
} from './brush'
const { PI, sin, cos, hypot, abs } = Math
let battlefield: { revision: number; image: HTMLImageElement; ready: Promise<void> } | undefined

export async function prepareBattlefield(): Promise<void> {
  try {
    const pack = cachedPack('monv') ?? await featuredPack('monv')
    const source = pack.media['themeCovers/art/monv-realm.webp']
    if (!source) return
    if (battlefield?.revision !== pack.revision) {
      const image = new Image()
      image.src = source
      battlefield = { revision: pack.revision, image, ready: image.decode() }
    }
    await battlefield.ready
  } catch {
    // Keep the procedural arena available while the theme pack is offline.
    battlefield = undefined
  }
}

export function tap(c: Pen, t: number) {
  const { gold, rose, flare, sparks, darken, petal, pulse, beam } = brush(c)
  darken(0, 0, 170, wave(t) * 0.43)
  pulse(t, 76, gold)
  beam(t, -0.57, 154, gold, 9, 3.4)
  beam(t * 0.97, PI - 0.57, 76, rose, -5, 2)
  sparks(t, 42, 106, gold)
  flare(0, 0, 46 * (1 - t) + 7, rose, wave(t, 0.045, 0.32), -0.5)
  for (let i = 0; i < 4; i++)
    petal(
      cos(i * 1.6) * 73 * out(t),
      sin(i * 1.6) * 65 * out(t) + t * t * 28,
      2 * t + i,
      7,
      t * 4 + i,
      rose,
      wave(t)
    )
}

export function charge(c: Pen, t: number, clock: number) {
  const { gold, rose, pearl, blend, line, glow, flare, arc, darken } = brush(c)
  const p = clamp(t)
  const rad = 135 - p * 53
  darken(0, 0, 385, 0.72 * clamp(p * 3))
  for (let i = 0; i < 10; i++) {
    const a = (i - 4.5) * 0.235 - PI / 2
    const col = prismatic[i]
    const x = sin((i - 4.5) * 0.235) * rad * 1.68,
      y = cos((i - 4.5) * 0.235) * -rad + rad * 0.72
    const bright = 0.22 + 0.78 * ramp(p, i * 0.073, i * 0.073 + 0.28)
    const data: Vertex[] = []
    for (let j = 0; j <= 26; j++) {
      const u = j / 26,
        ang = a + sin(u * 5 + clock * 3) * 0.18
      data.push([x + cos(ang) * u * 124, y + sin(ang) * u * 124])
    }
    blend(bright, () => {
      line(data, 6, col, 0.15)
      line(data, 1.1, col, 0.7)
      const idx = 25 - Math.floor(fract(clock * 1.6 + rand(i)) * 24)
      glow(...data[idx], 14, col, 0.83)
      flare(x, y, 9 + 13 * p, col, 0.97, clock + i)
      glow(x, y, 37, col, 0.65)
    })
  }
  for (let j = 0; j < 65; j++) {
    const f = fract(clock * 0.88 + rand(j)),
      a = j * 17 + f * 1.62
    const r = (1 - f) ** 2 * 270
    glow(r * cos(a), r * sin(a), 2 + f * 4, j % 2 ? rose : gold, wave(f))
  }
  glow(0, 0, 130, rose, p * 0.76)
  flare(0, 0, 16 + 43 * p, gold, 0.88, -0.06)
  arc(0, 0, rad + 65, 1.3, gold, 0.7, -PI / 2, -PI / 2 + TAU * p)
  arc(0, 0, rad + 62, 0.7, pearl, 0.4)
}

export function release(c: Pen, t: number, p = 1) {
  const { gold, rose, blend, at, glow, flare, dust, band, sparks, darken, pulse, beam } = brush(c)
  const a = wave(t, 0.06, 0.42)
  darken(0, 0, 800, a * 0.89)
  blend(0.58, () => pulse(t, 292 * p + 46, gold))
  pulse(clamp((t - 0.11) * 1.25), 180 * p + 45, rose)
  for (let i = 0; i < 10; i++) {
    const k = i - 4.5
    const u = clamp((t - abs(k) * 0.013) * 1.28)
    const angle = k * 0.32 - PI / 2
    const x = k * 17,
      y = 23 - 24 * cos(k * 0.34)
    const reach = (310 + cos(k * 0.9) * 45 + abs(k) * 22) * (0.57 + p * 0.48)
    const col = prismatic[i]
    beam(u, angle, reach, col, k * 11, 3.7 + p * 2, x, y)
    flare(x, y, 13 + 7 * p, col, a, angle)
    at(x, y, angle, 1, () => sparks(u, 23, reach * 0.94, col, 0.27, 0, 0, 0, 37 * i))
  }
  sparks(t, 110, 372, gold)
  glow(0, 0, 170, rose, a * 0.65)
  flare(0, 0, 46 + 34 * p, gold, wave(t, 0.025, 0.19), -0.03)
  dust(t, 144, 224, 0.8, rose, a)
  blend(a, () =>
    at(0, 5, 0, 1, () => {
      c.scale(1, 0.3)
      band(out(t * 2.35) * 225, t, 16, gold, 0.79)
    })
  )
}

export function pearlSeal(c: Pen, t: number, small = false) {
  const {
    gold,
    rose,
    ice,
    pearl,
    blend,
    at,
    line,
    glow,
    flare,
    arc,
    ray,
    dust,
    band,
    sparks,
    darken
  } = brush(c)
  const a = wave(t, 0.13, 0.79),
    open = ramp(t, 0.08, 0.46)
  const r = small ? 31 : 54
  darken(0, 0, 520, a * 0.87)
  blend(a, () => {
    band((small ? 79 : 168) * (1.18 - open * 0.25), t * 1.43, 12, gold, open * 0.94)
    band((small ? 55 : 116) * (1.49 - open * 0.46), -t * 0.87, 8, rose, open * 0.86, 0)
    const latch = ramp(t, 0.15, 0.63)
    const width = r * (4.5 - 1.52 * latch)
    dust(t, 182, r * 4.25, -1.3, gold, open)
    for (let j = 0; j < 8; j++) {
      const angle = (j * PI) / 4 + 0.1 * (1 - open)
      at(0, 0, angle, 1, () => {
        const style = j % 2 ? rose : gold
        const l = width - 1.1 * r
        blend(open, () =>
          at(l, 0, 0, r, () => {
            for (const sign of [-1, 1]) {
              at(0, 0, 0, 1, () => {
                c.scale(1, sign)
                line(
                  [
                    [0, 0],
                    [0.51, 0.16],
                    [0.43, 0.34],
                    [0.79, 0.45],
                    [1.11, 0.14],
                    [1.65, 0.32],
                    [2.17, 0]
                  ],
                  0.024,
                  style,
                  0.94
                )
                line(
                  [
                    [0.32, 0.07],
                    [0.95, 0.08],
                    [0.78, 0.3],
                    [0.59, 0.25],
                    [0.69, 0.14]
                  ],
                  0.019,
                  pearl,
                  0.9
                )
                line(
                  [
                    [1.18, 0],
                    [1.5, 0.15],
                    [1.8, 0]
                  ],
                  0.036,
                  style,
                  0.88
                )
                arc(0.86, 0.53, 0.117, 0.016, pearl, 0.9, -0.88, 4.79)
              })
            }
            glow(0.14, 0, 0.42, style, 0.81)
            flare(0.03, 0, 0.41, style, 0.98, 0)
            ray(0, 0.36, 4.25, 0.06, style, 0.67)
            ray(0, 0.1, 3.6, 0.47, style, 0.29)
          })
        )
      })
    }
    glow(0, 0, r * 3.9, ice, 0.74 * open)
    glow(0, 0, r * 1.9, gold, 0.69 * open)
    for (let i = 0; i < 24; i++) {
      const b = (i * TAU) / 24
      ray(b, r, r * (1.5 + 2 * rand(i)), 1 + rand(i) * 13, i % 2 ? ice : rose, open * 0.47)
    }
    at(0, 0, 0, r * (0.62 + 0.38 * out(t * 5)), () => {
      c.globalCompositeOperation = 'source-over'
      const g = c.createRadialGradient(-0.38, -0.44, 0.02, 0, 0, 1)
      g.addColorStop(0, open > 0.37 ? '#ffffff' : '#b3b4b6')
      g.addColorStop(0.15, open > 0.37 ? '#bedfed' : '#a5a5a6')
      g.addColorStop(0.43, open > 0.37 ? '#7b82af' : '#595762')
      g.addColorStop(0.78, open > 0.37 ? '#322553' : '#37373d')
      g.addColorStop(0.96, open > 0.37 ? '#f894ae' : '#63636a')
      g.addColorStop(1, '#fff2c0')
      c.fillStyle = g
      c.beginPath()
      c.arc(0, 0, 1, 0, TAU)
      c.fill()
      c.clip()
      for (let j = 0; j < 430 * (1 - 0.74 * open); j++) {
        c.fillStyle = j % 2 ? '#20212c3a' : '#ffffff23'
        c.fillRect(rand(j) * 2 - 1, rand(j + 17) * 2 - 1, 0.04, 0.03)
      }
      c.globalCompositeOperation = 'lighter'
      glow(-0.2, -0.34, 0.62, pearl, 0.58 * open)
      glow(0.28, 0.62, 0.53, rose, 0.96 * open)
      for (let k = 0; k < 51; k++) {
        const a = k + 9 * t
        const f = rand(k) * 0.79
        glow(cos(a) * f, sin(a) * f, 0.017 + rand(k + 72) * 0.055, pearl, 0.91 * open)
      }
      for (let k = 0; k < 12; k++) {
        const b = (TAU * k) / 12
        arc(0.16 * cos(b), 0.29, 0.79 + k * 0.025, 0.01, pearl, 0.52 * open, b - 0.24, b)
      }
      arc(0, 0, 0.87, 0.019, pearl, 0.85 * open, -0.12, 1.5)
      flare(-0.35, -0.43, 0.47, ice, open)
    })
    flare(r * 0.84, -r * 0.53, r * 0.64, gold, open, -0.1)
    sparks(ramp(t, 0.16, 0.59), 73, 235, gold)
    sparks(ramp(t, 0.72, 1), 91, 190, ice)
  })
}

export function flowers(c: Pen, t: number, pink = false) {
  const { gold, rose, blend, glow, flare, thread, dust, band, sparks, darken, petal } = brush(
    c,
    pink
  )
  const a = wave(t, 0.1, 0.77)
  darken(0, 0, 585, a * 0.83)
  blend(a, () => {
    const inwards = ramp(t, 0.28, 0.77)
    const r = lerp(221, 52, inwards)
    for (let i = 0; i < 5; i++) {
      const angle = (i * TAU) / 5 + t * 3.7
      const d: Vertex[] = []
      for (let j = 0; j <= 40; j++) {
        const f = j / 40,
          b = angle + f * 2.65
        const R = r * (1.13 - f * 0.75)
        d.push([R * cos(b), R * sin(b)])
      }
      thread(d, i % 2 ? gold : rose, 1.5, 0.64)
    }
    glow(0, 0, 247, rose, 0.43)
    dust(t, 260, 263, 2.1, rose)
    dust(t, 162, 161, 3.2, gold)
    for (let i = 0; i < 82; i++) {
      const depth = rand(i + 32)
      const u = clamp((t - rand(i) * 0.16) * 1.22)
      const phase = rand(i + 72) * TAU + t * (2.2 + depth * 2.4)
      const R =
        (0.39 + rand(i + 43) * 0.89) * (r + 102 * (1 - out(u * 3))) + smooth((t - 0.76) * 4) * 226
      const x = cos(phase) * R,
        y = sin(phase) * R
      const color = i % 7 === 0 ? gold : i % 3 === 0 ? '#cc65ff' : rose
      glow(x, y, 15 + 25 * depth, color, 0.46)
      petal(
        x,
        y,
        phase + 2.14 + sin(i) * 0.3,
        7 + depth ** 3 * 24,
        4 * t + i,
        color,
        wave(u, 0.18, 0.83)
      )
      if (i % 7 === 0) flare(x + 8, y, 10, gold, 0.73)
    }
    band(66 + 20 * (1 - inwards), -t * 1.42, 10, gold, 0.71, 0)
    glow(0, 0, 119, rose, 0.55)
    for (let k = 0; k < 10; k++) {
      const b = t * 3 + (k * TAU) / 10
      const rr = 29 + 4 * sin(6 * t)
      petal(rr * cos(b), rr * sin(b), b + 0.46, 24, t * 1.5, rose, 0.92)
    }
    flare(0, 0, 24 + 32 * inwards, gold, 1, t - 0.5)
  })
  sparks(clamp((t - 0.68) * 3.1), 110, 258, rose)
}

function bolt(
  c: Pen,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  seed: number,
  col: string,
  a: number,
  order = 1
) {
  const { thread } = brush(c)
  const n = order ? 65 : 18
  const points: Vertex[] = []
  const len = hypot(x2 - x1, y2 - y1) || 1
  for (let j = 0; j <= n; j++) {
    const f = j / n,
      k = seed + j
    const q =
      (0.08 * sin(f * 8 + seed) +
        0.032 * sin(f * 27 + seed) +
        0.023 * sin(f * 53) +
        0.035 * (rand(k) - 0.5)) *
      sin(PI * f)
    const x = lerp(x1, x2, f) + (y2 - y1) * q
    const y = lerp(y1, y2, f) - (x2 - x1) * q
    points.push([x, y])
    if (order && j > 1 && j < n * 0.89 && rand(k + 211) > 0.915) {
      const off = rand(k + 321) - 0.5
      bolt(
        c,
        x,
        y,
        x + off * 0.36 * len + (x2 - x1) * 0.19,
        y + (y2 - y1) * 0.23 + off * len * 0.14,
        w * 0.44,
        seed + j * 21,
        col,
        a * 0.72,
        0
      )
    }
  }
  thread(points, col, w, a)
}

export function sun(c: Pen, t: number) {
  const { gold, ice, blend, at, glow, flare, arc, thread, ray, dust, band, sparks, darken } =
    brush(c)
  const rise = out(t / 0.35),
    a = wave(t, 0.12, 0.79),
    fall = ramp(t, 0.28, 0.39)
  const h = 90 - 219 * rise
  darken(0, 0, 820, a * 0.93)
  blend(a, () => {
    at(0, h, 0, (0.22 + rise * 0.78) * ramp(t, 0, 0.16), () => {
      glow(0, 0, 296, '#ff6332', 0.68)
      for (let i = 0; i < 70; i++) {
        const b = (i * TAU) / 70 + t * 0.4,
          r = 78 + 133 * rand(i)
        ray(b, 58, r * 1.4, 2 + rand(i) * 13, gold, 0.22 * (0.5 + 0.4 * sin(5 * i + t * 11)))
      }
      for (let k = 0; k < 7; k++) {
        const pts: Vertex[] = []
        for (let j = 0; j <= 144; j++) {
          const b = (j * TAU) / 144
          const r =
            66 +
            5 * sin(b * 9 + k + t * 13) +
            5 * sin(b * 17 - t * 12 + k * 3) +
            rand(j + 17 * k) * 8
          pts.push([cos(b) * r, sin(b) * r])
        }
        thread(pts, k % 2 ? gold : '#ff7230', 1.5, 0.46)
      }
      band(94, t * 0.83, 20, gold, 0.72)
      glow(0, 0, 145, gold, 0.98)
      glow(0, 0, 84, '#fff4ae', 1)
      flare(0, 0, 72, gold, 0.78, -0.04)
      dust(t, 120, 194, 1.3, gold)
      for (let k = 0; k < 7; k++) {
        const b = rand(k) * TAU + t * 0.74
        flare(76 * cos(b), 76 * sin(b), 14, gold, 0.92)
      }
      sparks(t, 95, 247, gold, TAU, 0, 55, 104)
    })
    const z = clamp((t - 0.34) * 1.85)
    for (let i = 0; i < 7; i++) {
      const u = clamp((t - 0.25 - i * 0.034) * 2.9)
      if (u === 0 || u === 1) continue
      const step = Math.floor(t * 19 + i * 0.2)
      const x = sin(77 * i) * 405,
        y = -375 + rand(i) * 84
      bolt(
        c,
        x,
        y,
        lerp(x, 0, out(u * 3.1)),
        lerp(y, h, out(u * 3.1)),
        2.9,
        step * 8 + i * 32,
        i % 2 ? ice : '#d7b2ff',
        wave(u, 0.14, 0.36)
      )
    }
    if (fall > 0) {
      const v = 137
      const step = Math.floor(t * 21)
      glow(0, 0, 112, ice, 0.43 * fall, 330)
      for (let j = 0; j < 5; j++) {
        const off = j ? sin(j * 37) * 78 : 0
        bolt(
          c,
          0,
          h,
          off * fall,
          lerp(h, v, fall),
          j ? 2.2 : 5.1,
          step * 45 + j * 576,
          j % 2 ? ice : gold,
          (j ? 0.67 : 0.96) * wave(t, 0.37, 0.73)
        )
      }
      glow(0, v, 293, gold, fall * 0.72, 81)
      flare(0, v, 94, ice, fall, 0.01)
      for (let j = 0; j < 4; j++) {
        const s = fract(z * 1.35 + j * 0.25)
        arc(0, v, 366 * s, j === 1 ? 4 : 1.5, j % 2 ? ice : gold, wave(s) * fall, 0, TAU, 47 * s)
      }
      sparks(z, 156, 310, gold, PI * 1.1, -PI / 2, 0, 180)
      for (let k = 0; k < 8; k++) {
        const r = (rand(k) + 0.35) * 289 * z
        bolt(c, 0, v, k % 2 ? -r : r, v + sin(k * 21) * 41 * z, 1.8, k * 724, ice, wave(z), 0)
      }
    }
  })
}

export function domain(c: Pen, t: number, spin = 1) {
  const { gold, rose, blend, at, line, glow, flare, arc, ray, dust, band, sparks, darken } =
    brush(c)
  const reveal = out((t - 0.09) / 0.38),
    close = ramp(t, 0.78, 0.99)
  const q = wave(t, 0.14, 0.81)
  const r = 224 * reveal * (1 - close)
  darken(0, 0, 910, q * 0.95)
  blend(q, () => {
    for (let i = 0; i < 24; i++) {
      const b = (i * TAU) / 24 + spin * t * 0.35,
        d = 280 + 154 * rand(i)
      ray(b, r * 0.96, d * 1.3, rand(i) * 17 + 4, gold, 0.22)
      ray(b, r * 0.94, d, 1.8, gold, 0.47)
    }
    if (r > 0) {
      blend(1, () => {
        c.globalCompositeOperation = 'source-over'
        c.beginPath()
        c.arc(0, 0, r, 0, TAU)
        c.clip()
        const image = battlefield?.image
        if (image?.complete && image.naturalWidth) c.drawImage(image, -227, -227, 454, 454)
        else {
          c.fillStyle = '#1a1925'
          c.fillRect(-224, -224, 448, 448)
          glow(0, 0, 210, gold, 0.68, 48)
        }
        const clouds = c.createLinearGradient(0, -220, 0, 90)
        clouds.addColorStop(0, '#06061bc9')
        clouds.addColorStop(0.53, '#0d112257')
        clouds.addColorStop(1, '#00000000')
        c.fillStyle = clouds
        c.fillRect(-224, -224, 448, 448)
        for (let j = 0; j < 16; j++) {
          const f = ramp(t, 0.24, 0.64)
          const x = 218 * sin(j * 3.45 + t)
          const y = -236 + f * 116 - sin(j * 9) * 28
          glow(x, y, 125, '#161626', 0.66, 69)
        }
        c.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 77; i++) {
          const f = fract(t * 0.62 + rand(i))
          const x = (rand(i + 13) - 0.5) * 440
          line(
            [
              [x, f * 388 - 244],
              [x, f * 388 - 228]
            ],
            1.2,
            gold,
            0.51 * wave(f)
          )
        }
        const k = ramp(t, 0.31, 0.67)
        for (let i = 0; i < 3; i++) {
          const y = -159 + 262 * k - i * 28
          arc(0, y, 245, 2 - i * 0.5, gold, 0.81 * wave(k), 0, TAU, 34)
          glow(0, y + 23, 249, gold, 0.22 * wave(k), 9)
        }
        sparks(t, 80, 202, gold)
      })
      dust(t, 268, r * 1.39, spin * 1.2, gold)
      arc(0, 0, r, 3.6, gold, 0.96)
      arc(0, 0, r + 3, 14, gold, 0.16)
      arc(0, 0, r, 1.7, '#ffffe2', 0.95)
      band(r * 1.134, t * spin * 0.69, 24, gold, 1)
      band(r * 1.194, -t * spin * 0.31, 12, rose, 0.64, 0)
      for (let i = 0; i < 14; i++) {
        const b = (i * TAU) / 14 + t * spin * 1.1
        const a = i % 2 ? rose : gold
        const rr = r * (1.07 + rand(i) * 0.26)
        arc(0, 0, rr, rand(i) * 3 + 0.7, a, 0.8, b, b + rand(i + 3) * 0.88)
        flare(cos(b) * rr, sin(b) * rr, 8 + rand(i) * 15, a, 0.96, b)
      }
      const stamp = wave(clamp((t - 0.41) * 2.45), 0.32, 0.79)
      blend(stamp, () =>
        at(0, r * 0.49, 0, 1, () => {
          darken(0, 0, 165, 0.98)
          c.globalCompositeOperation = 'source-over'
          c.textAlign = 'center'
          c.fillStyle = '#fff2c7'
          c.shadowColor = '#160806'
          c.shadowBlur = 7
          c.font = 'bold 32px "Noto Serif SC",serif'
          c.fillText('洞 天 境', 0, 10)
          line(
            [
              [-90, 0],
              [-68, 0]
            ],
            1.4,
            gold
          )
          line(
            [
              [90, 0],
              [68, 0]
            ],
            1.4,
            gold
          )
        })
      )
    }
    const b = t * TAU * spin
    flare(r * cos(b), r * sin(b), 36, gold, 1, b + 0.33)
    for (let i = 0; i < 90; i++) {
      const f = fract(rand(i) + t),
        d = r * (1 + 0.62 * f),
        s = i + f * 0.94 * spin
      glow(cos(s) * d, sin(s) * d, 2 + rand(i) * 6, gold, wave(f))
    }
    flare(0, 0, 98, gold, ramp(t, 0.38, 0.11) + close)
    sparks(clamp((t - 0.1) * 2.8), 92, 365, gold)
  })
}

export function edge(c: Pen, t: number, enter: boolean, width: number, height: number) {
  const { gold, rose, ice, pearl, blend, line, glow, flare, arc, thread, petal } = brush(c)
  const a = wave(t, 0.2, 0.69)
  const v = enter ? out(t) : 1 - smooth(t)
  blend(a, () => {
    const border = width * 0.47
    for (let i = -1; i <= 1; i += 2) {
      const x = i * (42 + v * border)
      const pts: Vertex[] = []
      for (let j = 0; j <= 64; j++) {
        const k = j / 64
        const y = (k - 0.5) * height
        const shift = sin(k * PI * 2 + t * 3) * 48 + sin(k * PI) * -i * width * 0.066
        pts.push([x + shift, y])
      }
      thread(pts, enter ? gold : ice, 2.3, 0.85)
      for (let j = 0; j < 42; j++) {
        const n = Math.floor(63 * fract(rand(j) + t * 0.25))
        const [xx, y] = pts[n]
        glow(xx, y, 23 + rand(j) * 38, enter ? gold : ice, 0.21, 6)
        petal(
          xx + sin(j * 3.7 + t * 2) * 73,
          y,
          t * 3 + j,
          4 + rand(j) * 10,
          i * t * 3 + j,
          j % 3 ? rose : gold,
          0.94
        )
      }
      flare(...pts[Math.floor(62 * (i > 0 ? t : 1 - t))], 51, gold, 0.88, 0.1)
    }
    if (enter) {
      for (let i = 0; i < 25; i++) {
        const y = (rand(i) - 0.54) * height
        const x = (rand(i + 23) - 0.5) * width
        glow(x, lerp(-height * 0.61, y, v), width * 0.28, '#746499', 0.17, height * 0.15)
        line(
          [
            [x, y - 95],
            [x, y]
          ],
          1,
          gold,
          0.58
        )
        glow(x, y, 6, pearl, 0.89)
      }
      arc(
        0,
        -height * 0.42 + v * height * 0.73,
        width * 0.65,
        2,
        gold,
        0.67,
        0,
        TAU,
        height * 0.093
      )
    } else {
      for (let j = 0; j < 10; j++) {
        const f = fract(j * 0.1 + t * 0.96),
          w = width * 0.58 * f
        arc(0, height * 0.22, w, 1.3, ice, wave(f), 0, TAU, height * 0.12 * f)
        glow(0, height * 0.22 + height * 0.12 * f, w, gold, wave(f) * 0.3, 4)
      }
      flare(0, height * 0.22, 80, gold, t, 0.02)
    }
  })
}

export function wheel(c: Pen, t: number, width: number, height: number, dir = 1) {
  const { gold, rose, line, glow, petal } = brush(c)
  for (let i = 0; i < 68; i++) {
    const f = clamp((t - rand(i) * 0.25) * 1.37)
    const y = dir * (1.1 * f - 0.55) * height
    const x = (i % 2 ? -1 : 1) * width * (0.39 + sin(4 * f + i) * 0.098)
    petal(x, y, i + f * 4, 4 + rand(i) * 12, i + f * 3.8, i % 4 ? rose : gold, wave(f))
    line(
      [
        [x, y],
        [x + sin(i) * 12, y - 39 * dir]
      ],
      0.85,
      gold,
      wave(f) * 0.68
    )
    glow(x, y, 13, gold, 0.37 * wave(f))
  }
}
