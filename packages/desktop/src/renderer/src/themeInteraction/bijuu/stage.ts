import type { Pen } from '../arcs/ink'
import {
  tau,
  clamp,
  out,
  step,
  pulse,
  fract,
  rand,
  xy,
  sparks,
  group,
  opacity,
  disk,
  gradient,
  glow,
  ribbon,
  curve,
  arc,
  embers,
  shock
} from './brush'
import {
  sand,
  blue,
  coral,
  lava,
  steam,
  mist,
  scales,
  octopus,
  charge,
  blast,
  drops,
  bind
} from './spells'
import {
  hues,
  ease,
  glint,
  fragments,
  fireTongue,
  surf,
  basalt,
  vapor,
  film,
  wing,
  corona,
  elemental,
  pageSeal
} from './motion'

interface RenderOptions {
  angle?: number
  beast?: number
  dir?: number
  spin?: number
}
const { sin, cos, abs, PI, atan2 } = Math
export function fullCharge(c: Pen, strength: number, t: number) {
  const f = ease((strength - 0.34) * 1.74)
  if (f > 0.01) {
    opacity(c, f * 0.95, () => {
      for (let k = 0; k < 9; k++) {
        const a = (k * tau) / 9 + t * 0.81
        const pts = curve(47, (u) => {
          const b = a + u * u * 0.94 + 0.22 * sin(5 * u + t * 4 + k)
          return xy(b, 72 + (128 + 36 * sin(t * 7 + k)) * f * u, 0.87)
        })
        ribbon(c, pts, 29, '#932616', 0.74)
        ribbon(c, pts, 21, '#ff711c', 0.67)
        ribbon(c, pts, 9, '#ffcf3f', 0.5)
        ribbon(c, pts, 2.8, '#fff8cf', 1.2)
        glint(c, ...pts[pts.length - 1], 8, '#ffb255', a)
      }
      embers(c, 1 - fract(t * 0.59), 87, 301, sparks, 0.81, 0)
    })
  }
  charge(c, strength, t)
  if (strength >= 0.95) {
    const f = fract(t * 1.87)
    opacity(c, 1 - f, () => disk(c, 0, 0, 100 + 62 * f, '#d3a0ff', 2.4))
  }
}
function supernova(c: Pen, t: number) {
  if (t < 0.084) {
    const q = t / 0.084
    corona(c, 0, 0, 91 * (1 - q * 0.79), t)
    embers(c, 1 - q, 72, 194, ['#c254ff', '#ffb234', '#fff9e1'])
    return
  }
  const v = step(0.084, 1, t)
  const f = out(v * 3.4)
  opacity(c, 1 - ease((v - 0.42) / 0.53), () => {
    for (let k = 0; k < 3; k++) {
      group(c, 0, 56 + k * 30, 0, 1, 0.24, () =>
        shock(c, (v - 0.08 * k) * 1.39, 510 - k * 53, '#ffb04e')
      )
    }
    for (let i = 0; i < 31; i++) {
      const a = i * 2.4,
        r = 110 + rand(i) * 175
      const [x, y] = xy(a, r * f, 0.51)
      group(c, x, y + t * 102 - 38, 0, 1, 1, () => {
        const size = (0.11 + rand(i) * 0.74) * f
        vapor(c, 0, 0, 79 * size, a)
      })
    }
  })
  group(c, 0, 0, 0, 1, 0.89, () => blast(c, v))
  fragments(c, v, 3, 124, 443, 0.81)
  opacity(c, 1 - ease((v - 0.13) / 0.58), () => {
    for (let j = -6; j <= 6; j++) {
      const w = (1 - abs(j) / 8) * f
      group(c, 0, 52, j * 0.13, 1, 1, () => {
        const points = curve(28, (u) => [
          j * 9 * (1 - u) + 3 * sin(t * 8 + j + u * 7),
          -u * (238 + 55 * rand(j)) * w
        ])
        ribbon(c, points, 45, gradient(c, 0, 0, 0, -262, ['#fffdf0', '#ffb123', '#d72eff00']), 1)
        ribbon(c, points, 13, '#fff4d8', 1.1)
      })
    }
    glint(c, 0, 27, 106 * (1 - v), '#ffe69c')
  })
}
function accents(c: Pen, t: number, id: number) {
  const b = id === 14 ? 8 : id === 15 ? 0 : id === 16 ? 7 : id
  const h = hues[b]
  if (!h) return
  if (id === 0) {
    for (const side of [-1, 1]) {
      const pts = curve(51, (q) => [
        side * (147 + 181 * q),
        -104 + 179 * q + 33 * sin(q * 7 + t * 6)
      ])
      ribbon(
        c,
        pts,
        39,
        gradient(c, ...pts[0], ...pts[pts.length - 1], ['#ffde84', '#c66b2966', '#fcb44a00']),
        1.38
      )
      ribbon(c, pts, 4, '#f3bf51', 1.44)
    }
    fragments(c, t, b, 93, 304, 0.81)
  }
  if (id === 1) {
    for (const d of [-1, 1]) {
      const pts = curve(63, (q) => [
        d * (64 + 129 * sin(q * 4.81 + t * 0.51)),
        157 - 309 * q + 28 * sin(7 * q + d + t * 6)
      ])
      fireTongue(c, pts, 63, h, t, d)
    }
    for (let i = 0; i < 11; i++) {
      const v = fract(rand(i) + t * 1.24)
      const a = i * 2.39
      const pts = curve(23, (q) => xy(a + q * 1.66, 223 - 51 * q + 32 * v))
      ribbon(c, pts, 5, '#088dff', 1.34)
    }
  }
  if (id === 2) {
    for (const sign of [-1, 1]) surf(c, t, sign * 172, 28, 0.72 * out(t * 2.69), sign)
    for (let k = 0; k < 20; k++) {
      const f = fract(t + rand(k + 3))
      film(c, sin(k * 33) * 266, 106 - 281 * f, rand(k) * 9 * sin(f * PI), k * 0.96)
    }
  }
  if (id === 3) {
    for (let i = -3; i <= 3; i++) {
      const v = step(rand(i) * 0.25, 1, t)
      basalt(
        c,
        i * 81 * out(v),
        (1 - 4 * v * (1 - v)) * 300 - 144 - rand(i) * 77,
        sin(v * PI) * (16 + 25 * rand(i + 21)),
        i + v * 4,
        1
      )
    }
  }
  if (id === 4) {
    for (let n = 0; n < 8; n++) {
      const a = (n * tau) / 8
      const pts = curve(41, (u) => xy(a + u * 1.31 + t * 2.4, 238 - u * 113, 0.73))
      ribbon(c, pts, 11, '#bfe4ffc2', 0.84)
    }
    fragments(c, t, b, 52, 293, 0.69)
  }
  if (id === 5) {
    for (let i = 0; i < 16; i++) {
      const f = fract(t * 0.53 + rand(i + 6))
      const x = 212 * sin(i * 2.4),
        y = 100 - 231 * f
      const r = 17 + 19 * rand(i)
      opacity(c, sin(f * PI) * 0.78, () => {
        glow(c, x, y, r * 2.7, '#91ffbd', 0.45)
        disk(c, x, y, r, '#291d40ae')
        arcAt(c, x, y, r, t + i)
      })
    }
  }
  if (id === 6) {
    const u = clamp(t * 1.55)
    const angle = atan2(cos(u * 6.1 + 0.4) * 530, 600)
    group(c, u * 600 - 300, sin(u * 6.1 + 0.4) * 88 - 13, angle + PI, 0.72, 0.72, () => {
      for (let i = 0; i < 3; i++)
        for (const s of [-1, 1])
          group(c, 0, 0, 0, 1, s, () =>
            wing(c, 0, 0, 0.18 + i * 0.46 + sin(t * 19) * 0.16, 1 - i * 0.16, 0.74, h[4])
          )
    })
    embers(c, t, 106, 307, h.slice(2), 0.63, -24)
  }
  if (id === 7 || id === 16) {
    for (let j = 0; j < 28; j++) {
      const a = j * 2.4 + t * 0.7,
        d = (135 + rand(j) * 164) * out(t * 3.4)
      const pts = curve(21, (u) => xy(a + u * u * 0.38, u * d))
      ribbon(c, pts, 25 * rand(j + 3) + 5, j % 4 ? '#08060f' : '#bc2738', 1.37)
    }
    embers(c, t, 95, 263, h.slice(2), 0.86, 42)
  }
  if (id === 15) {
    fragments(c, t, b, 86, 259, 0.31)
    for (let i = 0; i < 4; i++) arc(c, 202, PI * 0.5 * i + t, 1.26, 4, h[3], 0.4, 0.83)
  }
}
function arcAt(c: Pen, x: number, y: number, r: number, t: number) {
  group(c, x, y, 0, 1, 1, () => arc(c, r, t, 3.92, 2.2, '#b4ffae', 1, 1.34))
}
// The glow samples the completed frame at low resolution. Never read the editor behind the overlay.
let haze: CanvasRenderingContext2D | null | undefined
export function addGlow(c: Pen) {
  if (haze === undefined) {
    const layer = document.createElement('canvas')
    layer.width = layer.height = 240
    haze = layer.getContext('2d')
  }
  if (!haze) return
  const { width, height } = c.canvas
  const w = Math.min(240, Math.ceil(width / 9))
  const h = Math.min(240, Math.ceil(height / 9))
  haze.clearRect(0, 0, 240, 240)
  haze.drawImage(c.canvas, 0, 0, w, h)
  c.save()
  c.resetTransform()
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = 0.4
  c.drawImage(haze.canvas, 0, 0, w, h, 0, 0, width, height)
  c.restore()
}

export function renderEffect(
  c: Pen,
  id: number,
  t: number,
  x: number,
  y: number,
  scale: number,
  option: RenderOptions = {}
) {
  if (t <= 0 || t >= 1) return
  group(c, x, y, option.angle || 0, scale, scale, () => {
    opacity(c, pulse(t, 0.072, id === 8 ? 0.88 : 0.63), () => {
      if (id < 8 || id >= 15) accents(c, t, id)
      if (id === 0) sand(c, t, option.spin || 1)
      if (id === 1) blue(c, t)
      if (id === 2) coral(c, t)
      if (id === 3) lava(c, t)
      if (id === 4) steam(c, t, option.dir || 1)
      if (id === 5) mist(c, t)
      if (id === 6) scales(c, t)
      if (id === 7) octopus(c, t)
      if (id === 8) {
        if (t < 0.58) fullCharge(c, t / 0.54, t * 3.3)
        else supernova(c, (t - 0.58) / 0.42)
      }
      const beast = option.beast ?? 8
      if (id === 9 || id === 10) pageSeal(c, t, beast, id === 9)
      if (id >= 11 && id <= 13) elemental(c, t, beast, id === 13 ? 0 : id - 10)
      if (id === 14)
        for (let j = 0; j < 3; j++) {
          const f = (t - j * 0.17) / 0.65
          const scl = j === 2 ? 0.86 : 0.47
          if (f > 0 && f < 1)
            group(c, [-154, 145, 0][j], [-46, -30, 37][j], 0, scl, scl, () =>
              opacity(c, pulse(f), () => supernova(c, f))
            )
        }
      if (id === 15) bind(c, t)
      if (id === 16) drops(c, t)
    })
  })
}
