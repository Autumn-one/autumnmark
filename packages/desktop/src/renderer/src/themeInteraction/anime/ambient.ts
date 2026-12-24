import type { AnimeTheme } from '@shared/themeExperience'
import { createBrush, PI, sin, cos, TAU, clamp, seq } from './brush'
const scenes = {
  bleach: ['original', 'butterflies', 'rain', 'petals', 'sand'],
  inuyasha: ['original', 'fireflies', 'jewel', 'wind', 'snow'],
  'attack-on-titan': ['original', 'forest', 'embers', 'dust', 'wake']
} as const

export function coverPainter(ctx: CanvasRenderingContext2D, theme: AnimeTheme) {
  const { scope, dot, halo, line, shape, glint, leaf, feather, butterfly } = createBrush(ctx)

  return (slot: number, t: number, full: boolean, w: number, h: number) => {
    const scene = scenes[theme][slot - 1]
    const x = 0,
      y = 0
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.globalAlpha = full ? 1 : 0.58
    if (slot === 1) {
      if (theme === 'bleach') {
        halo(
          x + w * 0.72,
          y + h * 0.53,
          h * 0.57,
          'rgba(254,217,185,' + (0.1 + 0.07 * sin(t * 1.1)) + ')'
        )
        seq(49, (j) => {
          const u = (t * (0.059 + 0.004 * (j % 6)) + j * 0.3127) % 1
          const X = x + w * ((j * 0.61803) % 1) + 17 * sin(t * 0.7 + j) + 37 * u
          const Y = y + (1 - u) * h
          scope(X, Y, 0.45 + j * 0.058, 0.5 + (j % 4) * 0.34, sin(u * PI) * 0.91, () => {
            halo(0, 0, 4, '#ee482755')
            line(
              [
                [0, 0],
                [0, 1.4 + (j % 4)]
              ],
              j % 3 ? '#ff4a31' : '#faf0dc',
              1.23
            )
          })
        })
        const k = (t * 0.06 + 0.29) % 1
        butterfly(
          x + w * (0.48 + 0.4 * k),
          y + h * (0.83 - k * 0.76 + 0.04 * sin(t)),
          0.38,
          0.53,
          0.95 * sin(k * PI),
          t * 4
        )
      } else if (theme === 'inuyasha') {
        halo(
          x + w * 0.64,
          y + h * 0.48,
          h * 0.51,
          'rgba(255,242,175,' + (0.25 + 0.13 * sin(t)) + ')'
        )
        seq(14, (j) => {
          const u = (j * 0.417 + t * (0.054 + 0.006 * (j % 6))) % 1
          const X = x + w * (0.49 + ((j * 0.377) % 1) * 0.65 - u * 0.29) + sin(t * 0.88 + j) * 17
          leaf(
            X,
            y + h * u,
            1.5 * sin(t + j) + j + u * 3,
            (0.38 + 0.23 * (j % 4)) * Math.min(1, w / 550),
            (0.92 -
              0.84 * clamp((0.54 - (X - x) / w) * 13) * clamp((0.32 - Math.abs(u - 0.5)) * 14)) *
              sin(u * PI) ** 0.5,
            t * 1.6 + j
          )
        })
      } else {
        halo(
          x + w * 0.72,
          y + h * 0.12,
          h * 0.6,
          'rgba(255,204,98,' + (0.19 + 0.12 * sin(t * 0.91)) + ')'
        )
        seq(7, (j) => {
          const u = (j * 0.29 + t * (0.04 + 0.007 * (j % 4))) % 1
          const X = x + w * (1 - u)
          feather(
            X,
            y + h * (0.12 + 0.091 * j + 0.1 * sin(t * 0.63 + j)),
            t * 0.64 + j + 0.3 * sin(t),
            (0.4 + 0.12 * (j % 4)) * Math.min(1, w / 500),
            sin(u * PI) *
              (0.92 -
                0.85 *
                  clamp((u - 0.56) * 12) *
                  clamp((0.32 - Math.abs(0.12 + 0.091 * j + 0.1 * sin(t * 0.63 + j) - 0.5)) * 13)),
            true
          )
        })
        seq(35, (j) => {
          const v = (t * 0.058 + 0.517 * j) % 1
          glint(
            x + w * (1 - v),
            y + h * (0.52 + 0.38 * sin(j * 5)) + 8 * sin(t + j),
            1 + (j % 3),
            '#ffdc84',
            0.68 * sin(v * PI)
          )
        })
      }
    } else {
      if (scene === 'butterflies') {
        seq(6, (j) => {
          const u = (t * (0.046 + j * 0.003) + j * 0.184) % 1
          const r = 0.22 + (0.48 * (j % 3)) / 2
          butterfly(
            x + w * (0.54 + 0.43 * u + 0.025 * sin(j * 7 + t)),
            y + h * (0.85 - u * 0.72 + 0.09 * cos(t + j)),
            0.68 + sin(j + t) * 0.29,
            r,
            sin(PI * u),
            t * 4.1 + j
          )
        })
      } else if (scene === 'rain') {
        seq(115, (j) => {
          const v = (t * (0.83 + (j % 7) * 0.1) + j * 0.7297) % 1
          const X = x + w * ((j * 0.619 + 1.09 - 0.1 * v) % 1),
            Y = y + v * h
          line(
            [
              [X, Y],
              [X + 3 + (j % 3), Y - 11 - (j % 13)]
            ],
            'rgba(219,235,245,' + (X < x + w * 0.45 ? 0.1 : 0.45) * sin(PI * v) + ')',
            0.55 + (j % 2) * 0.5
          )
        })
        seq(9, (j) => {
          const v = (t * 0.92 + j * 0.317) % 1
          ctx.beginPath()
          ctx.ellipse(
            x + w * (0.41 + 0.58 * ((j * 0.618) % 1)),
            y + h * (0.81 + 0.16 * sin(j * 7)),
            17 * v,
            2.5 * v,
            0,
            0,
            TAU
          )
          ctx.strokeStyle = 'rgba(233,238,242,' + (1 - v) * 0.6 + ')'
          ctx.lineWidth = 0.86
          ctx.stroke()
        })
      } else if (scene === 'petals') {
        seq(40, (j) => {
          const u = (t * (0.045 + 0.006 * (j % 7)) + j * 0.441) % 1
          const px = x + w * (1 - u * 0.72),
            py = y + h * (0.16 + 0.67 * ((j * 0.617) % 1)) + 0.12 * h * sin(u * TAU + j)
          scope(px, py, t * 1.2 + j, 0.42 + (j % 5) * 0.21, sin(u * PI), () => {
            ctx.scale(0.3 + 0.7 * Math.abs(cos(j + t * 2)), 1)
            shape(new Path2D('M0 6Q-10 0 -4 -7L0 -5L1 -8Q9 -1 0 6'), j % 3 ? '#f5a2b7' : '#ff527c')
          })
        })
      } else if (scene === 'sand' || scene === 'wind') {
        const sand = scene === 'sand'
        seq(42, (j) => {
          const u = (t * (0.13 + 0.014 * (j % 8)) + 0.329 * j) % 1
          const X = x + w * u,
            Y = y + h * (0.19 + 0.76 * ((j * 0.731) % 1) + sin(t + j + u * 7) * 0.066)
          const hue = sand ? '213,207,192' : '255,237,177'
          line(
            [
              [X, Y],
              [X + 6 + (j % 16), Y - 2]
            ],
            'rgba(' + hue + ',' + 0.6 * sin(u * PI) + ')',
            (j % 2) + 0.5
          )
        })
      } else if (scene === 'fireflies' || scene === 'jewel') {
        if (scene === 'jewel')
          halo(
            x + w * 0.709,
            y + h * 0.51,
            0.17 * h,
            'rgba(255,166,237,' + (0.31 + 0.21 * sin(t * 1.9)) + ')'
          )
        seq(25, (j) => {
          const u = (0.33 * j + t * 0.057) % 1,
            X = x + w * (0.48 + 0.46 * ((j * 0.617) % 1)) + sin(t * 0.7 + j) * 15,
            Y = y + h * (0.93 - 0.81 * u)
          const a = 0.5 + 0.45 * sin(j + t * 1.5)
          scope(X, Y, 0, 1, a * sin(u * PI), () => {
            halo(0, 0, 12, scene === 'fireflies' ? '#fff096' : '#ffc5ef')
            glint(0, 0, 1 + (j % 4), '#fffbe2')
          })
        })
      } else if (scene === 'snow') {
        seq(76, (j) => {
          const u = (j * 0.319 + t * (0.058 + (j % 6) * 0.014)) % 1
          const px = x + w * (0.24 + 0.85 * ((j * 0.618) % 1) - u * 0.09) + sin(j + t) * 12
          dot(px, y + h * u, 0.55 + (j % 5) * 0.61, 'rgba(255,255,255,' + 0.82 * sin(u * PI) + ')')
        })
      } else if (scene === 'wake') {
        seq(26, (j) => {
          const X = x + w * (0.44 + 0.56 * ((j * 0.618) % 1)),
            Y = y + h * (0.4 + 0.27 * ((j * 0.37) % 1) + 0.014 * sin(3 * t + j))
          const a = clamp(sin(t * 2 + j * 31)) ** 3
          glint(X, Y, 1.7 + (j % 4), '#fff8d2', a)
        })
        feather(
          x + w * (0.95 - 0.48 * ((t * 0.054) % 1)),
          y + h * (0.26 + 0.06 * sin(t)),
          t * 0.4,
          0.74,
          0.78,
          true
        )
      } else {
        const sparks = scene === 'embers'
        seq(sparks ? 55 : 28, (j) => {
          const u = (j * 0.317 + t * (sparks ? 0.15 : 0.046) * (1 + (j % 4) * 0.2)) % 1
          const X = x + w * (0.38 + 0.64 * ((j * 0.618) % 1)) + (sparks ? 42 : 15) * sin(u * 5 + j)
          const Y = y + h * (1 - u)
          scope(X, Y, 0.3, 1, sin(u * PI) * 0.85, () => {
            halo(0, 0, 4, sparks ? '#ff712b' : '#ffe7b0')
            line(
              [
                [0, 0],
                [0, sparks ? 4 : 1]
              ],
              sparks ? '#ffa739' : '#fee2a1',
              1.25
            )
          })
        })
      }
    }
    ctx.restore()
  }
}
