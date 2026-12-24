import type { AnimeTheme } from '@shared/themeExperience'
import { createBrush, PI, sin, cos, TAU, ease, clamp, seq } from './brush'

export type Gesture = 'click' | 'double' | 'context' | 'hover' | 'save' | 'reward'
export function actionPainter(ctx: CanvasRenderingContext2D, theme: AnimeTheme) {
  const {
    scope,
    dot,
    halo,
    line,
    shape,
    glint,
    leaf,
    feather,
    butterfly,
    shard,
    jewel,
    arrowhead,
    arrow,
    shield
  } = createBrush(ctx)
  const scarlet = new Path2D('M-159 21Q-50 -47 161 5Q-53 -24 -159 21Z')
  const edge = new Path2D('M-172 23Q-41 -31 173 7Q-28 -22 -172 23Z')
  function slash(x: number, y: number, angle: number, s: number, t: number) {
    const k = ease(t * 2.8)
    scope(x, y, angle, s, 1 - t * t, () => {
      ctx.scale(0.34 + 0.66 * k, 0.5 + sin(t * PI))
      ctx.globalAlpha *= 1 - clamp((t - 0.38) * 1.75)
      ctx.shadowColor = '#e12319'
      ctx.shadowBlur = 12
      shape(scarlet, '#130b10', '#ff3227', 1.6)
      ctx.shadowBlur = 4
      shape(edge, '#fff8df')
      ctx.shadowBlur = 0
      for (let j = 0; j < 3; j++)
        line(
          [
            [-126 + 22 * j, 6 - 8 * j],
            [-59, -44 + j * 8, 136 - j * 27, -2 - 3 * j]
          ],
          j === 1 ? '#ffe8be' : '#ff3426',
          1
        )
      glint(277 * k - 132, -7, 14 * (1 - t), '#fff7d4')
    })
    scope(x, y, angle, s, 1 - t, () => {
      seq(24, (j) => {
        const dx = sin(j * 39) * (43 + 130 * k),
          dy = cos(17 * j) * (8 + 43 * k)
        line(
          [
            [dx, dy],
            [dx + dx * 0.12, dy + dy * 0.18]
          ],
          j % 3 ? '#ff3625' : '#ffdeb0',
          1.2 + (j % 3)
        )
      })
    })
  }
  function shikon(x: number, y: number, t: number) {
    const v = ease(t * 0.98)
    seq(3, (j) => {
      const k = (t - j * 0.1) * 1.3
      if (k <= 0 || k > 1) return
      scope(x, y, -0.08 + j * 0.07, 1, 1 - k, () => {
        ctx.strokeStyle = j === 1 ? '#fff6cc' : '#b860a6'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.ellipse(0, 0, 121 * ease(k), 48 * ease(k), 0, 0, TAU)
        ctx.stroke()
      })
    })
    jewel(x, y, 0.55 + sin(t * PI) * 0.85, 1 - clamp((t - 0.34) * 2.8))
    seq(13, (j) => {
      const ang = j * 2.4 + v * 0.9
      const r = ((j % 3) * 22 + 62) * v
      const dx = x + r * cos(ang),
        dy = y + r * 0.74 * sin(ang) + 13 * t * t
      if (j % 3) shard(dx, dy, j + v * 4, 0.5 + 0.38 * sin(t * PI), 1 - t * t)
      else leaf(dx, dy, ang + 2 * t, 0.93, 1 - t * t, t * 5 + j)
      glint(dx + 7, dy + 5, 6, '#e085bc', sin(t * PI))
    })
  }
  function grapple(x: number, y: number, t: number) {
    const drawn = ease(t * 5)
    const retreat = ease((t - 0.55) * 2.25)
    for (const d of [-1, 1]) {
      const dx = d * 115 * drawn
      const dy = (d > 0 ? -73 : -54) * drawn
      const u = dx * retreat,
        v = dy * retreat
      const cord = [
        [u, v],
        [
          dx * 0.42 + u * 0.58,
          dy * 0.36 + v * 0.64 + 33 * sin(2 * PI * t) * (1 - drawn + retreat),
          dx,
          dy
        ]
      ]
      scope(0, 0, 0, 1, 1 - retreat, () => {
        line(cord, '#243a38', 3)
        line(cord, '#e6debc', 1)
        scope(dx, dy, Math.atan2(dy, dx), 1, 1, () => {
          shape(new Path2D('M7 0L-8 -6 -5 -1 -18 -1 -18 1 -5 1 -8 6Z'), '#314344', '#c7b478', 1)
        })
      })
      if (t > 0.14) {
        const impact = (t - 0.14) / 0.86
        const a = 1 - impact
        glint(dx, dy, 12 * a, '#eda93a', a)
        seq(11, (j) => {
          const dist = (19 + 8 * (j % 4)) * ease(impact)
          const sx = dx + cos(j * 17) * dist,
            sy = dy + sin(j * 17) * dist + impact * impact * 24
          scope(sx, sy, j * 17, 1, a, () =>
            line(
              [
                [0, 0],
                [10 * a, 0]
              ],
              j % 2 ? '#96612d' : '#f8bf53',
              1.6
            )
          )
        })
      }
      seq(8, (j) => {
        const z = clamp(t * 1.8 - j * 0.065)
        if (z)
          halo(
            d * (11 + j * 3 + z * 15),
            j * 3 + z * 22,
            6 + z * 17,
            'rgba(132,145,134,' + 0.65 * (1 - z) + ')'
          )
      })
    }
  }
  function hoverFX(t: number, w: number, h: number) {
    if (theme === 'bleach') {
      seq(3, (j) => {
        const k = t * 1.45 - j * 0.19
        if (k < 0 || k > 1) return
        const r = sin(k * PI)
        const x = (k - 0.5) * w * 0.57,
          y = h * 0.19 - h * 0.36 * k + sin(k * 8 + j) * 23 + j * 14
        halo(x, y, 24, '#e651402a')
        butterfly(x, y, sin(k * 8 + j) * 0.33 + 0.51, 0.92 - 0.18 * j, r ** 0.47, k * 18)
        seq(6, (i) => glint(x - 9 * i, y + 8 * sin(i) + i, 2, '#ff5344', r * (1 - i / 6)))
      })
    } else if (theme === 'inuyasha') {
      const k = 1 - (1 - clamp(t * 1.42)) ** 1.28
      const x = w * (0.965 * k - 0.58),
        y = -h * (k - 0.5) * 0.55
      scope(
        x,
        y,
        Math.atan2(-h * 0.55, w * 0.965),
        Math.min(1, w / 680),
        1 - clamp((t - 0.64) * 2.85),
        () => {
          const length = Math.min(350, w * k * 0.95)
          seq(4, (j) =>
            line(
              [
                [0, 0],
                [-length * 0.53, 8 * sin(8 * t + j), -length, j * 13 - 16]
              ],
              j % 2 ? '#f7d8ff' : '#dc95be',
              1.8
            )
          )
          arrow(0, 0, 0, 1.13, 1)
          seq(21, (j) =>
            glint((-length * j) / 21, sin(j) * 15, 3 + (j % 4), j % 2 ? '#fffce1' : '#e178be', 0.9)
          )
        }
      )
    } else {
      seq(43, (j) => {
        const k = j / 43
        if (k > t * 1.58) return
        const dt = t - k / 1.58
        const x = w * (-0.14 + k * 0.24 + 0.09 * dt) + 7 * sin(j * 0.85 + dt) * dt
        const y = h * (0.39 - k * 0.78) - 19 * dt + 4 * cos(j) * dt
        const a = clamp(1 - dt * 1.4) * clamp((1 - t) * 6)
        halo(x, y, 8 + 26 * dt, 'rgba(36,119,75,' + a + ')')
        if (dt < 0.016) glint(x, y, 10, '#dcffd3')
      })
    }
  }
  function stamp(t: number) {
    const grow = ease(t * 4)
    const opacity = 1 - clamp((t - 0.66) * 3.1)
    scope(0, 0, 0, 1, opacity, () => {
      if (theme === 'attack-on-titan') {
        shield(0, 0, 1.16 * grow, 1, t)
        if (t > 0.12)
          for (const d of [-1, 1])
            feather(d * (26 + 62 * grow * t), 22 - 48 * sin(t * 3.2), d * 1.4 * t, 0.97, 1, true)
      } else {
        if (theme === 'bleach' && t < 0.48) slash(0, 0, -0.37, 0.95, t / 0.48)
        if (theme === 'bleach' && t > 0.1 && t < 0.57) slash(0, 0, 0.37, 0.95, (t - 0.1) / 0.47)
        if (theme === 'inuyasha') {
          for (const d of [-1, 1]) {
            const points: number[][] = []
            seq(90, (j) => {
              const u = j / 90
              const a = u * TAU
              const bow = 1 - cos(a)
              points.push([d * (48 * bow + 21 * sin(a)), sin(a) * 23 * bow + cos(a) * d * 4])
            })
            const visible = points.slice(0, Math.max(2, Math.round(90 * grow)))
            line(visible, '#ffc696', 4)
            line(visible, '#b31d1c', 2.4)
            if (t > 0.25) {
              const progress = ease((t - 0.25) * 4)
              const tail = [
                [0, 0],
                [d * 48, 58 * progress, d * 98, 16, d * 124, 44 * progress]
              ]
              line(tail, '#ffcf9b', 4)
              line(tail, '#b31d1c', 2.4)
            }
            leaf(d * (92 - 28 * grow), 26 * sin(t * TAU), t * 6 * d, 1.1, 1, t * 4)
          }
        }
        const v = ease((t - 0.19) * 4)
        scope(0, 0, -0.135, 1.54 - v * 0.54, v, () => {
          const w = theme === 'inuyasha' ? 27 : 42
          ctx.fillStyle = '#aa2919'
          ctx.fillRect(-w, -25, w * 2, 50)
          ctx.strokeStyle = '#ffdfb1'
          ctx.lineWidth = 1.7
          ctx.strokeRect(3 - w, -22, w * 2 - 6, 44)
          ctx.fillStyle = '#fff1d8'
          ctx.font = '33px "Autumn Brush",KaiTi,serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(theme === 'inuyasha' ? '缘' : '卍解', 0, 1)
        })
      }
    })
  }
  function doubleFX(t: number) {
    if (theme === 'bleach') bankai(t)
    if (theme === 'inuyasha') windScar(t)
    if (theme === 'attack-on-titan') spinningBlades(t)
  }
  function bankai(t: number) {
    const collapse = clamp(t / 0.245),
      k = ease((t - 0.2) / 0.51)
    const fade = 1 - clamp((t - 0.49) * 2.1)
    const fire = clamp((t - 0.17) * 6)
    halo(0, 0, 100 + 140 * k, 'rgba(211,13,3,' + 0.59 * fade + ')')
    seq(39, (i) => {
      const theta = i * 2.4 + 0.2 * t
      const r = (1 - collapse ** 2) * (50 + (i % 5) * 30) + 13 + (98 + (i % 8) * 21) * k
      const s = 5 + 36 * sin(PI * k) + 16 * (1 - collapse)
      scope(cos(theta) * r, sin(theta) * r * 0.56, theta, 0.45 + 0.21 * (i % 4), fade, () => {
        line(
          [
            [-s, 0],
            [0, 0]
          ],
          i % 3 ? '#ff3722' : '#fff1d0',
          1.18
        )
        if (i % 2)
          line(
            [
              [-s, -2],
              [3, -3]
            ],
            '#200609',
            2
          )
      })
    })
    if (!fire) return
    scope(20 * k - 12, -5, -0.27 + sin(t * PI) * 0.065, 0.37 + 0.63 * k, fade * fire, () => {
      ctx.shadowColor = '#fd210e'
      ctx.shadowBlur = 19
      shape(new Path2D('M-307 66 Q-88 -150 298 18 Q-55 -63 -307 66Z'), '#ff3823', '#ffa352', 1.2)
      ctx.shadowBlur = 7
      shape(new Path2D('M-288 56 Q-72 -126 302 20 Q-43 -40 -288 56Z'), '#0c070b', '#e00d03', 2.3)
      shape(new Path2D('M-304 65 Q-74 -152 300 18 Q-68 -127 -304 65Z'), '#fffcea')
      ctx.shadowBlur = 0
      seq(8, (i) => {
        const d = i * 8
        line(
          [
            [-280 + d, 35 + d * 0.7],
            [-73, -103 + d, 287 - d, 14 + i * 2]
          ],
          i % 2 ? '#1f0c11' : '#dc291b',
          i % 2 ? 2 : 0.9
        )
      })
      seq(28, (i) => {
        const a = i * 2.4
        const x = cos(a) * k * 260,
          y = sin(a) * (48 + 76 * k)
        line(
          [
            [x, y],
            [x * 0.79, y * 0.7]
          ],
          i % 5 ? '#140a0d' : '#fee7c0',
          1 + (i % 3)
        )
      })
      glint(-272 + 535 * k, 20 - 80 * sin(PI * k), 22, '#ffdbb9')
    })
  }
  function windScar(t: number) {
    const rise = ease(t * 2.2),
      fade = 1 - clamp((t - 0.59) * 2.5)
    scope(-134, 79, -0.14, 1, fade, () => {
      halo(0, 0, 52, '#ffb726d1')
      for (let j = -2; j <= 2; j++) {
        const k = ease((t - 0.024 * (j + 2)) * 2.35)
        if (k <= 0) continue
        const X = (325 - 17 * Math.abs(j) + j * 15) * k
        const Y = (j * 54 - 80) * k
        scope(0, j * 5, 0, 1, k, () => {
          const curve = new Path2D()
          const lift = (37 + j * 7) * k
          curve.moveTo(-6, 2)
          curve.bezierCurveTo(X * 0.26, Y * 0.03 + 12, X * 0.47, Y - lift, X, Y)
          curve.bezierCurveTo(X * 0.57, Y - lift + 30, X * 0.28, Y * 0.1 + 28, -6, 2)
          const gold = ctx.createLinearGradient(0, 0, X, Y)
          gold.addColorStop(0, '#a3490d')
          gold.addColorStop(0.36, '#fc9d0d')
          gold.addColorStop(0.78, '#ffe77c')
          gold.addColorStop(1, '#fffbdf')
          ctx.shadowColor = '#ffad17'
          ctx.shadowBlur = 13
          shape(curve, gold, '#ae530c', 1.2)
          line(
            [
              [0, 1],
              [X * 0.3, Y * 0.03 + 13, X * 0.5, Y - lift + 3, X, Y]
            ],
            '#fffce3',
            3.8
          )
          ctx.shadowBlur = 0
          line(
            [
              [X * 0.17, Y * 0.13],
              [X * 0.39, Y * 0.4 - 15, X * 0.53, Y - lift + 10, X - 12, Y - 1]
            ],
            '#ffe485',
            1.6
          )
          line(
            [
              [X * 0.22, Y * 0.2 + 3],
              [X * 0.49, Y - lift - 14, X * 0.56, Y - lift - 10, X, Y - 3]
            ],
            '#d98d20',
            0.89
          )
          glint(X, Y, 10, '#fff5aa')
          for (let m = 0; m < 4; m++) {
            const a = m * 55 + j * 64
            const fx = X * (0.66 + 0.38 * cos(a)),
              fy = Y + sin(a) * 24 * rise
            scope(fx, fy, t * 7 + m, 0.48 + m * 0.28, 0.87, () => {
              shape(new Path2D('M-4 -2L2 -4 6 1 1 3 -3 2Z'), m % 2 ? '#7b3c1c' : '#e19533')
            })
          }
        })
      }
    })
    seq(12, (j) => {
      const u = clamp((t - 0.08 - (j % 4) * 0.036) / 0.79)
      const v = ease(u)
      leaf(
        -145 + v * (176 + 148 * cos(j * 3.63)),
        73 - v * (62 + 140 * sin(2.4 * j) ** 2) + 30 * u * u,
        j * 2 + u * 7,
        0.52 + (j % 4) * 0.16,
        sin(u * PI),
        t * 9 + j
      )
    })
  }
  function spinningBlades(t: number) {
    const spin = ease(t * 1.7),
      f = 1 - clamp((t - 0.58) * 2.46)
    for (const side of [-1, 1]) {
      const a = spin * TAU * 1.24 + side * PI * 0.5
      const X = side * 212 * ease(t * 6),
        Y = -92 * ease(t * 6)
      const ox = 78 * cos(a),
        oy = 65 * sin(a)
      const cord = [
        [ox, oy],
        [X * 0.62 + 56 * side * (1 - spin), Y * 0.52 + 62 * (1 - spin), X, Y]
      ]
      scope(0, 0, 0, 1, f * (1 - clamp((t - 0.45) * 3)), () => {
        line(cord, '#102b2b', 3.5)
        line(cord, '#d3e3ce', 1.1)
        scope(X, Y, Math.atan2(Y, X), 1, 1, () => shape(arrowhead, '#172e31', '#dbc996', 1.5))
        glint(X, Y, 14 * (1 - spin * 0.8), '#ffdc81')
      })
      scope(0, 0, 0, 1, f, () => {
        seq(38, (j) => {
          const q = spin * TAU * 1.24 - j * 0.052 + side * PI * 0.5
          const v = 1 - j / 38
          const x = 135 * cos(q),
            y = 87 * sin(q)
          halo(x, y, 7 + 19 * (1 - v), 'rgba(218,230,214,' + 0.42 * v + ')')
          if (j < 33)
            line(
              [
                [x, y],
                [135 * cos(q + 0.07), 87 * sin(q + 0.07)]
              ],
              j % 2 ? '#f6f5da' : '#c4e2ec',
              1.6 * v
            )
        })
      })
    }
    for (let j = 0; j < 2; j++) {
      const v = clamp((t - 0.21 - j * 0.095) * 3.2)
      if (!v) continue
      const d = j ? 1 : -1
      scope(0, 0, d * 0.55, 1, f, () => {
        const k = ease(v)
        ctx.scale(d, 1)
        ctx.translate(-175 + 175 * k, 0)
        ctx.scale(k, 1)
        ctx.shadowColor = '#c6ffff'
        ctx.shadowBlur = 14
        shape(new Path2D('M-210 4L193 -8 217 0 126 6 -189 9Z'), '#e3faff', '#174042', 1.5)
        ctx.shadowBlur = 0
        shape(new Path2D('M-191 4L193 -8 217 0Z'), '#648c99')
        line(
          [
            [-190, 6],
            [200, 0]
          ],
          '#fffdf6',
          2.5
        )
        seq(9, (i) => {
          const x = -116 + i * 35
          line(
            [
              [x, 4 - x * 0.019],
              [x + 9, -2 - x * 0.03]
            ],
            '#486069',
            0.75
          )
        })
        line(
          [
            [-165, 15],
            [140, 12]
          ],
          '#f1f9e9',
          1
        )
      })
    }
    const hit = clamp((t - 0.29) * 1.8)
    if (hit > 0)
      seq(27, (i) => {
        const r = (55 + 24 * (i % 5)) * ease(hit)
        scope(cos(i * 2.39) * r * 1.4, sin(i * 2.39) * r, i * 2.39, 1, 1 - hit, () => {
          line(
            [
              [0, 0],
              [22 * (1 - hit), 0]
            ],
            i % 2 ? '#ffd96a' : '#fbfff6',
            1.55
          )
        })
      })
  }
  function rightFX(t: number) {
    if (theme === 'bleach') lightPrison(t)
    else if (theme === 'inuyasha') barrier(t)
    else distress(t)
  }
  function lightPrison(t: number) {
    const k = ease(t * 3.1),
      fade = 1 - clamp((t - 0.65) * 2.88)
    const r = 135 * (1 - k)
    scope(0, 0, 0, 1, fade, () => {
      halo(0, 0, 123, 'rgba(255,175,32,' + 0.6 * k + ')')
      seq(6, (j) => {
        const a = (j * PI) / 3 + 0.18
        scope(0, 0, a, 1, k, () => {
          ctx.translate(r, 0)
          const glow = ctx.createLinearGradient(13, 0, 159, 0)
          glow.addColorStop(0, '#fff9cc')
          glow.addColorStop(0.3, '#ffe156')
          glow.addColorStop(1, '#eb8c1875')
          ctx.shadowColor = '#ffb22e'
          ctx.shadowBlur = 14
          shape(new Path2D('M12 -5L137 -24 159 -18 159 13 139 22 12 6Z'), glow, '#fffac1', 1)
          ctx.shadowBlur = 0
          shape(new Path2D('M12 5L139 12 159 4 159 14 139 22Z'), '#dc7311ab')
          line(
            [
              [12, -4],
              [140, -22],
              [158, -18]
            ],
            '#fffef2',
            2
          )
          line(
            [
              [24, 0],
              [143, -5]
            ],
            '#fffccd',
            1.2
          )
          if (k > 0.92) glint(16, 0, 9, '#fff6de')
        })
      })
      if (k > 0.92) {
        const u = clamp((t - 0.19) * 2.15)
        seq(2, (j) => {
          ctx.beginPath()
          ctx.arc(0, 0, 30 + 103 * ease(u) * (1 + j * 0.36), 0, TAU)
          ctx.strokeStyle = 'rgba(255,208,68,' + (1 - u) + ')'
          ctx.lineWidth = 2 - j
          ctx.stroke()
        })
        seq(24, (j) =>
          glint(cos(j * 2.4) * u * 195, sin(j * 2.4) * u * 195, 3 + (j % 5), '#ffe595', 1 - u)
        )
      }
    })
  }
  function barrier(t: number) {
    const k = ease(t * 3.2),
      fade = 1 - clamp((t - 0.64) * 2.78)
    scope(0, 0, 0, k, fade, () => {
      const glow = ctx.createRadialGradient(-12, -20, 17, 0, 0, 110)
      glow.addColorStop(0, '#ffffff07')
      glow.addColorStop(0.72, '#eabbff32')
      glow.addColorStop(0.95, '#d28de982')
      glow.addColorStop(1, '#fffcfa')
      dot(0, 0, 109, glow)
      for (const d of [-1, 1]) {
        ctx.beginPath()
        ctx.ellipse(0, 0, 121, 40, d * (0.38 + 0.17 * sin(t * TAU)), 0, TAU)
        ctx.strokeStyle = d === 1 ? '#ae3a7399' : '#fff3f7'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      seq(5, (j) => {
        const a = (j * TAU) / 5 + t * 0.68
        scope(0, 0, a, 1, 0.93, () => {
          const ring = new Path2D('M0 0C30 -12 59 -44 82 0Q58 39 0 0Z')
          shape(ring, '#e5b6ff57', '#a55097', 1.6)
          line(
            [
              [12, 0],
              [42, -18, 59, -32, 82, 0]
            ],
            '#fff6f7',
            2
          )
          line(
            [
              [9, 0],
              [64, 0]
            ],
            '#f7e7ff',
            1.4
          )
          glint(82, 0, 10, '#fffdeb')
        })
      })
      seq(10, (j) => {
        const a = (j * TAU) / 10 - t * 1.45
        shard(cos(a) * 112, sin(a) * 112, a + PI * 0.5, 1, 1)
        if (j % 2 === 0) leaf(cos(a) * 135, sin(a) * 135, t * 5 + j, 0.79, 0.96, j + 3 * t)
      })
      jewel(0, 0, 0.99, 0.96)
    })
  }
  function distress(t: number) {
    const k = ease(t * 1.34),
      fade = 1 - clamp((t - 0.66) * 2.97)
    scope(0, 0, 0, 1, fade, () => {
      seq(62, (j) => {
        const v = j / 62
        if (v > k) return
        const age = k - v
        const x = v * 74 + age * 26 + age * 20 * sin(v * 15 + t * 5) + age * 9 * sin(j * 33),
          y = 88 - 226 * v + 9 * sin(2 * j) * age
        const s = 9 + age * 19 + 6 * cos(j * 3)
        halo(x, y, s, 'rgba(171,35,28,' + (0.84 - age * 0.64) + ')')
        halo(x + 3, y, 6 + age * 11, 'rgba(241,66,42,' + (0.56 - age * 0.37) + ')')
      })
      const X = 74 * k,
        Y = 88 - 226 * k
      halo(X, Y, 37, '#ff521ecf')
      glint(X, Y, 16, '#fff8c0')
      if (k > 0.73) {
        const v = ease((k - 0.73) / 0.27)
        seq(22, (j) =>
          halo(
            X + v * (12 + (j % 18)) * sin(j * 2.4),
            Y + v * (8 + (j % 15)) * cos(j * 2.4),
            v * (15 + (j % 8)),
            '#cd2b20b0'
          )
        )
        glint(X, Y, 16 * (1 - v), '#ffe7a5')
      }
      seq(12, (j) => {
        const u = (t + j * 0.12) % 1
        glint(X + sin(j * 2.4) * u * 34, Y + u * 48, 4, '#ffc983', 1 - u)
      })
    })
  }

  return (kind: Gesture, t: number, width: number, height: number, angle: number) => {
    switch (kind) {
      case 'click':
        if (theme === 'bleach') slash(0, 0, angle, 1, t)
        else if (theme === 'inuyasha') shikon(0, 0, t)
        else grapple(0, 0, t)
        break
      case 'double':
        doubleFX(t)
        break
      case 'context':
        rightFX(t)
        break
      case 'reward': {
        const grow = ease(t * 3)
        if (theme === 'bleach') {
          for (const side of [-1, 1]) butterfly(side * 31 * grow, -32 * t, side * 0.46, grow, 1, t * 15)
        } else if (theme === 'inuyasha') {
          const radius = 69 * (1 - grow)
          seq(5, i => {
            const a = i * TAU / 5 + t * 2
            shard(radius * cos(a), radius * sin(a), a, 0.8, 1 - grow)
          })
          jewel(0, 0, grow * 1.45, grow)
        } else shield(0, 0, grow, 1, t)
        break
      }
      case 'save':
        stamp(t)
        break
      case 'hover':
        hoverFX(t, width, height)
    }
  }
}
