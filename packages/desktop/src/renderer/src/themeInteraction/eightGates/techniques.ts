import { ease, type Pen } from '../arcs/ink'
import {
  gateBrush,
  TAU,
  pi,
  hi,
  red,
  fire,
  gold,
  ice,
  rand,
  clamp,
  mix,
  range,
  rise,
  windowed,
  at,
  gates
} from './ink'
import { sprites } from './sprites'

const { sin, cos, pow, abs, min } = Math

export function techniques(ctx: Pen, w: number, h: number, unit: number) {
  const {
    layer,
    frame,
    glow,
    path,
    dart,
    arc,
    brokenRing,
    blade,
    sparks,
    speed,
    shade,
    stamp,
    lettering,
    leaf,
    vapor
  } = gateBrush(ctx, w, h, unit)
  function charge(x: number, y: number, p: number, tick: number) {
    const a = tick * 6,
      size = unit * (0.196 - 0.101 * ease(p)),
      fired = p >= 0.99
    glow(x, y, size * 2.42, '#c00801', 0.75)
    vapor(x, y + size * 0.36, size * 2.3, tick * 1.26, fire, 0.58)
    for (let i = 0; i < 95; i++) {
      const off = rand(i) * TAU,
        z = (tick * (0.9 + rand(i + 10)) + rand(i + 9)) % 1
      const g = off + z * 0.48
      const [xx, yy] = at(x, y, size * (0.28 + 2.08 * pow(1 - z, 2)), g)
      layer(sin(z * pi), () =>
        dart(xx, yy, g + pi, size * (0.1 + 0.33 * rand(i + 4)), size * 0.012, i % 3 ? red : hi)
      )
    }
    brokenRing(x, y, size, 0.99, a, red, 1, 1.7)
    brokenRing(x, y, size * 0.7, 0.98, -a * 1.35, hi, 0.64, 1)
    for (let i = 0; i < 8; i++) {
      const ang = (TAU * i) / 8 - pi * 0.5
      const [xx, yy] = at(x, y, size * 1.27, ang)
      const on = i < Math.floor(p * 8)
      frame(xx, yy, ang + 0.76, 1, () => {
        ctx.fillStyle = on ? hi : '#812118'
        ctx.fillRect(-5, -5, 10, 10)
      })
      if (on) glow(xx, yy, 18, red, 0.9)
    }
    glow(x, y, size * (0.36 + 0.19 * sin(tick * 11) ** 2), gold, 0.94)
    if (fired) glow(x, y, unit * 0.43, '#fff2c4', 0.94, 0.026)
    stamp(x, y, gates[min(7, Math.floor(8 * p))], size * 0.67, '#bd1b0d')
  }
  function night(x: number, y: number, p: number) {
    const dragon = sprites.dragon
    shade(windowed(p, 0, 0.07, 0.55, 0.97) * 0.89)
    const aimX = clamp(x, 0.11 * w, 0.88 * w),
      aimY = clamp(y, unit * 0.37, h - unit * 0.35)
    const side = aimX > w * 0.58 ? -1 : 1
    const hit = range(p, 0.22, 1)
    const headX =
      aimX +
      side *
        ((1 - rise(p, 0, 0.32) ** 1.55) * w * 0.9 -
          unit * 0.059 * hit -
          unit * 0.65 * range(p, 0.58, 1) ** 2)
    const headY = aimY - (headX - aimX) * side * 0.13
    const k = windowed(p, 0, 0.075, 0.66, 0.93)
    layer(k, () => {
      glow(headX + side * unit * 0.22, headY, unit * 0.95, '#dd0c02', 0.53, 0.57)
      speed(aimX, aimY, p, '#982117a9')
      for (let i = 0; i < 83; i++) {
        const z = (p * 1.6 + rand(i + 15)) % 1
        const yy = unit * (rand(i + 37) - 0.5) * 1.22,
          xx = unit * (0.07 + z * 1.42)
        layer(0.22 + rand(i) * 0.66, () =>
          dart(
            headX + side * xx,
            headY + yy - xx * 0.125,
            side === 1 ? -0.114 : pi + 0.114,
            unit * rand(54 + i) * 0.82,
            0.8 + rand(13 + i) ** 3 * 5,
            i % 7 ? red : hi
          )
        )
      }
      for (let i = 0; i < 4; i++) {
        const r = unit * (0.34 + 0.25 * i + 0.15 * sin(p * 6))
        arc(
          headX + side * r * 0.92,
          headY,
          r,
          r * 0.64,
          -0.14,
          side > 0 ? 2.02 : 5.11,
          2.22,
          3 - i * 0.65,
          i % 2 ? '#ffbe9760' : '#ff3a29a8'
        )
      }
      if (dragon?.width) {
        frame(headX, headY, -0.13 * side, 1, () => {
          ctx.scale(side, 1)
          const dw = min(w * 1.23, unit * 1.94) * (0.78 + 0.25 * rise(p, 0, 0.28) + 0.14 * hit)
          const dh = (dw * dragon.height) / dragon.width
          layer(1, () => ctx.drawImage(dragon, -dw * 0.09, -dh * 0.52, dw, dh), 'screen')
          const eye = dw * 0.139
          glow(eye, -dh * 0.176, dw * 0.176, '#ff3513', 0.65, 0.11)
          glow(eye, -dh * 0.176, dw * 0.06, '#fff7dd', 0.93, 0.075)
        })
      }
    })
    if (hit > 0) {
      const l = ease(hit)
      brokenRing(
        aimX,
        aimY,
        unit * l * 0.61,
        0.31,
        -p * 2,
        '#ff6241',
        0.76 * (1 - hit),
        2.1,
        side * 1.37
      )
      sparks(aimX, aimY, unit * 0.91, 192, hit, red, 7, 0.54)
      glow(aimX, aimY, unit * 0.2, hi, 0.65 * (1 - hit) ** 5)
      glow(aimX, aimY, w * 0.55, '#ff3210', 0.85 * (1 - hit) ** 4, 0.018)
    }
    lettering(
      0,
      range(p, 0.12, 1),
      side === 1 ? w * 0.049 : w * 0.63,
      h * 0.844,
      unit * 0.316,
      '死',
      '#cf2214'
    )
  }
  function noon(x: number, y: number, p: number) {
    const k = windowed(p, 0.03, 0.19, 0.65, 0.95)
    const sx = mix(x, clamp(x, w * 0.33, w * 0.67), rise(p, 0, 0.28))
    const sy = mix(y, clamp(y, h * 0.36, h * 0.59), rise(p, 0, 0.28))
    shade(k * 0.91, '#02070b')
    layer(k, () => {
      speed(sx, sy, p, '#88d6fcb0', 153)
      glow(sx, sy, unit * 0.65, '#227ccc', 0.58)
      for (let j = 0; j < 7; j++) {
        const u = range(p, j * 0.045, 0.71 + j * 0.04)
        const rr = unit * (0.085 + ease(u) * 0.64)
        brokenRing(sx, sy, rr, 0.8, j + p * 3, ice, 0.56 * (1 - u), 1 + j * 0.28, -0.06)
      }
      const tiger = sprites.tiger
      if (tiger?.width) {
        const b = min(w * 0.96, unit * 1.39) * (0.1 + 0.94 * rise(p, 0.035, 0.42) + 0.35 * p ** 4)
        layer(1, () => ctx.drawImage(tiger, sx - b * 0.5, sy - b * 0.325, b, (b * 2) / 3), 'screen')
        glow(sx, sy - b * 0.065, b * 0.48, '#c4f8ff', 0.51, 0.025)
      }
      for (let i = -1; i <= 1; i += 2) {
        for (let j = 0; j < 3; j++) {
          const dx = i * unit * (0.2 + j * 0.065)
          const z = range(p, 0.26 + j * 0.045, 0.82)
          layer(sin(z * pi), () =>
            dart(
              sx + dx * 1.83,
              sy - unit * 0.42,
              pi * 0.5 + i * 0.42,
              unit * (0.22 + z * 0.82),
              8 - j * 1.2,
              ice
            )
          )
        }
      }
    })
    sparks(sx, sy, unit * 0.88, 137, range(p, 0.23, 1), ice, 7, 0.03)
    lettering(1, range(p, 0.13, 1), w * 0.067, h * 0.815, unit * 0.31, '惊', '#25658a')
  }
  function peacock(x: number, y: number, p: number) {
    const k = windowed(p, 0, 0.18, 0.57, 1)
    const ox = mix(x, clamp(x, w * 0.32, w * 0.68), rise(p, 0, 0.19))
    const oy = mix(y, clamp(y, h * 0.62, h * 0.8), rise(p, 0, 0.19))
    shade(0.85 * k)
    glow(ox, oy, unit * 0.7, '#c22b05', 0.5 * k)
    for (let j = 0; j < 3; j++) {
      const count = 23 - 6 * j
      for (let i = 0; i < count; i++) {
        const n = i + j * 116,
          r = (i / (count - 1) - 0.5) * 2
        const a = r * (1.45 - j * 0.09) - pi / 2
        const u = range(p, 0.028 + j * 0.083 + abs(r) * 0.15, 0.78 + j * 0.088 + abs(r) * 0.046)
        if (u <= 0 || u >= 1) continue
        const power = windowed(u, 0, 0.13, 0.55, 1)
        const rad = (0.585 - j * 0.151 + 0.058 * rand(n) + 0.09 * abs(r)) * unit
        const len = rad * (ease(u * 1.65) * 0.91 + u * 0.12)
        const s = (0.91 + 0.16 * rand(n + 2)) * unit * 0.033 * (1 - j * 0.106)
        layer(power, () =>
          frame(ox, oy, a, 1, () => {
            const trail = len * (0.03 + 0.65 * range(u, 0.48, 1))
            const sway = s * 0.54 * sin(18 * u + i)
            path(
              [
                trail,
                0,
                len * 0.58,
                sway - s * 0.48,
                len * 0.46,
                sway - s * 0.55,
                len * 0.91,
                -s * 0.8,
                len,
                -s,
                len + 1.9 * s,
                0,
                len,
                s,
                len * 0.61,
                sway + s * 0.32,
                len * 0.73,
                sway,
                trail,
                0.35 * s
              ],
              '#b51802'
            )
            path(
              [trail, 0, len * 0.88, -s * 0.39, len + 1.57 * s, 0, len * 0.89, s * 0.43],
              '#ff8c18'
            )
            for (let l = 0; l < 5; l++) {
              const m = n * 7 + l
              const off = (rand(m) - 0.5) * s * 2.9
              const lx = len * (0.54 + 0.52 * rand(m + 24))
              dart(
                lx,
                off,
                pi + off * 0.002,
                len * (0.14 + 0.37 * rand(m + 17)),
                s * (0.025 + 0.081 * rand(m + 15)),
                l === 1 ? hi : l === 2 ? gold : '#fe5114'
              )
            }
            glow(len, 0, 3.3 * s, '#ff4400', 0.79)
            frame(len, 0, sway * 0.006, s, () => {
              ctx.beginPath()
              ctx.moveTo(-3, 0)
              ctx.bezierCurveTo(-1.69, -0.19, -0.1, -1.69, 1.34, -0.66)
              ctx.lineTo(2.38, 0)
              ctx.bezierCurveTo(1.2, 0.21, 1.03, 1.68, -0.96, 0.44)
              ctx.lineTo(-0.64, 0.64)
              ctx.fillStyle = j === 0 ? '#ff7419' : '#ff4a09'
              ctx.fill()
              arc(0.4, 0, 1.03, 0.57, 0, -2.59, 5.31, 0.13, '#ffe892')
              ctx.fillStyle = '#fff8c8'
              ctx.beginPath()
              ctx.ellipse(0.57, 0, 0.62, 0.369, 0, 0, TAU)
              ctx.fill()
              dart(0, 0, pi, 2.47, 0.29, '#ffd46c')
            })
          })
        )
      }
    }
    sparks(ox, oy, unit * 0.68, 163, range(p, 0.1, 1), gold, 3, -0.76)
    glow(ox, oy, unit * 0.3, '#ff7414', k)
    glow(ox, oy, unit * 0.14, '#fffce4', k)
    lettering(
      3,
      range(p, 0.16, 1),
      w * 0.5 - unit * 0.226,
      h * 0.858,
      unit * 0.435,
      '景',
      '#c9410b'
    )
  }
  function fist(x: number, y: number, p: number, i: number, dim = 1) {
    if (p <= 0 || p >= 1) return
    const a = [-0.68, 2.55, -2.04, 0.65, -1.61][i]
    const s = unit * (0.74 + 0.092 * i)
    const dist = 0.8 * s * (1 - rise(p, 0, 0.22))
    const k = windowed(p, 0, 0.121, 0.45, 1) * dim
    layer(k, () =>
      frame(x, y, a, 1, () => {
        const beam = s * (0.61 + 0.07 * i)
        const breadth = s * (0.072 + 0.008 * i)
        const ramp = ctx.createLinearGradient(dist, 0, dist + beam, 0)
        ramp.addColorStop(0, '#ffeab0dc')
        ramp.addColorStop(0.48, '#ff6d3948')
        ramp.addColorStop(1, '#ff302000')
        path(
          [
            dist,
            -breadth,
            beam + dist,
            -breadth * 1.84,
            beam + dist,
            breadth * 1.84,
            dist,
            breadth
          ],
          ramp
        )
        for (let j = 0; j < 40; j++) {
          const z = rand(j + 11) * 2 - 1
          const r = z * breadth
          layer(0.18 + 0.78 * rand(j + 39), () =>
            dart(
              dist,
              r,
              0.068 * z,
              beam * (0.18 + 0.76 * rand(j)),
              0.5 + rand(48 + j) ** 4 * 4.6,
              j % 4 ? '#fff6db' : '#fb4023'
            )
          )
        }
        for (let j = 0; j < 6; j++) {
          const o = j * 0.107
          const rr = breadth * (1.07 + o * 0.85 + sin(3 * p + j) * 0.2)
          const xx = dist + o * s
          brokenRing(xx, 0, rr, 0.27, j + p * 2, hi, 0.95 - j * 0.108, 1.13, pi / 2)
        }
        for (let j = 0; j < 3; j++) {
          blade(dist, 0, (j * TAU) / 3 + p * 0.65, breadth * 1.28, 2.1, breadth * 0.19, hi, 0.85)
        }
        sparks(dist, 0, s * 0.39, 78, p, fire, i, 0.2)
      })
    )
    const z = range(p, 0.17, 1)
    if (z > 0) {
      glow(x, y, s * 0.27, '#ff2405', k * 0.8)
      glow(x, y, s * 0.11, hi, k)
      brokenRing(x, y, s * (0.08 + 0.247 * ease(z)), 0.8, 0.3 * z, hi, (1 - z) * dim, 1.2, a)
    }
  }
  function unseal(x: number, y: number, p: number, wind: number) {
    const k = windowed(p, 0, 0.18, 0.67, 0.995)
    const cx = mix(x, clamp(x, w * 0.32, w * 0.68), rise(p, 0, 0.32))
    const cy = mix(y, clamp(y, h * 0.388, h * 0.615), rise(p, 0, 0.32))
    const radius = unit * (0.081 + 0.212 * rise(p, 0, 0.43) + 0.089 * range(p, 0.58, 1) ** 3)
    const surge = range(p, 0.45, 1)
    shade(0.89 * k)
    layer(k, () => {
      glow(cx, cy, radius * 1.79, '#b00f04', 0.71)
      vapor(cx, cy + radius * 0.78, radius * 2.4, p * 2.3, '#ef2107', 0.8 * surge)
      for (let j = 0; j < 3; j++) {
        const s = radius * (0.75 + 0.2 * j)
        brokenRing(
          cx,
          cy,
          s,
          1,
          wind * p * (j % 2 ? -4 : 5),
          j === 1 ? hi : red,
          0.84,
          j === 1 ? 0.94 : 1.94
        )
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + wind * (p * 2 + j * 0.31)
          blade(
            cx,
            cy,
            a,
            s * (0.92 + 0.032 * rand(i)),
            0.95,
            s * 0.068,
            j % 2 ? '#ff7e36' : '#ea230c',
            1
          )
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = ((i + 1) * wind * TAU) / 8 - pi / 2
        const [xx, yy] = at(cx, cy, radius, a)
        const on = p > 0.06 + i * 0.054
        frame(cx, cy, a, 1, () => {
          dart(radius * 0.13, 0, 0, radius * 0.77, on ? 3 : 1, on ? '#fa4717' : '#70372d')
          dart(radius * 1.1, 0, 0, radius * (0.15 + 0.49 * surge), 5.5, on ? gold : fire)
        })
        if (on) glow(xx, yy, radius * 0.38, i === 6 ? ice : red, 0.9)
        stamp(xx, yy, gates[i], radius * 0.244, on ? (i === 6 ? '#206782' : '#bf1e0f') : '#301714')
      }
      const level = min(7, Math.floor(range(p, 0, 0.49) * 8))
      glow(cx, cy, radius * 0.48, red, 0.94)
      stamp(cx, cy, gates[level], radius * (0.42 + 0.15 * rise(p, 0.45, 0.61)))
    })
    if (surge > 0) {
      speed(cx, cy, surge, '#f32b14b5', 116)
      sparks(cx, cy, unit * 0.75, 195, surge, red, 9, 0.045)
      brokenRing(cx, cy, unit * (0.21 + 0.69 * ease(surge)), 1, p * 8, hi, (1 - surge) ** 2, 1.5)
      glow(cx, cy, w * 0.71, hi, (1 - surge) ** 4, 0.016)
    }
  }
  function opening(p: number) {
    const k = windowed(p, 0, 0.1, 0.64, 1)
    const cols = ['#42fcb1', '#56c9ff', '#ff2b13']
    for (let i = 0; i < 3; i++) {
      const u = range(p, i * 0.175, 0.625 + 0.185 * i)
      const full = windowed(u, 0, 0.23, 0.5, 1)
      if (full <= 0) continue
      const x = w * 0.8,
        y = h * 0.89
      layer(full, () => {
        vapor(x, y + h * 0.17, unit * 1.04, p * 3.8, cols[i], 0.7)
        glow(x, y, unit * 0.5, cols[i], 0.42, 1.8)
        for (let j = 0; j < 43; j++) {
          const dx = (rand(j + 25) - 0.5) * unit * 0.69
          const a = -pi / 2 + (dx / unit) * 0.51
          const len = unit * (0.15 + 0.94 * rand(j + 62))
          const bottom = y + h * 0.22 - u * len * 0.53
          const width = (2 + rand(j) * 10) * (1 - u)
          if (j % 4 === 0) dart(x + dx, bottom, a, len, width * 0.38, j % 3 ? cols[i] : '#fffbc9')
          else
            layer(0.74, () =>
              frame(x + dx, bottom, a, 1, () => {
                const end = len * (0.6 + rand(j) * 0.31)
                const sway = width * (3 + rand(j) * 5) * sin(8 * u + j)
                ctx.beginPath()
                ctx.moveTo(0, 0)
                ctx.bezierCurveTo(end * 0.58, sway * 0.5, end * 0.51, sway * 1.48, end, 0)
                ctx.bezierCurveTo(
                  end * 0.44,
                  sway * 1.49 - width * 2,
                  end * 0.7,
                  sway * 0.7 - width,
                  0,
                  0
                )
                ctx.fillStyle = cols[i]
                ctx.fill()
              })
            )
        }
        for (let j = 0; j < 4; j++)
          brokenRing(
            x,
            y - j * unit * 0.045,
            unit * (0.19 + 0.52 * ease(u)) * (1 - j * 0.077),
            0.14,
            4 * p + j,
            cols[i],
            (1 - u) * 0.9,
            2.2,
            -0.08
          )
        sparks(x, y, unit * 0.85, 86, u, cols[i], i, -0.75)
      })
    }
    const index = min(7, Math.floor(p * 14))
    glow(
      w * (0.56 + 0.037 * index),
      h * 0.87,
      unit * 0.11,
      index < 6 ? '#68ffc1' : index === 6 ? ice : red,
      k * 0.83
    )
    if (p > 0.42) {
      layer(k, () => stamp(w * 0.8, h * 0.59, '死', unit * 0.119))
    }
  }
  function extinguish(p: number) {
    const k = windowed(p, 0, 0.095, 0.45, 1)
    const r = w * (1 - pow(p, 1.46))
    glow(r, h * 0.76, unit * 0.48, '#bc1202', 0.44 * k)
    layer(k, () => {
      for (let i = 0; i < 118; i++) {
        const z = clamp(p * 1.48 - 0.54 * rand(i + 36))
        const x = mix(w * (0.58 + rand(i) * 0.45), w * 0.04, z) + unit * 0.12 * sin(z * 7 + i)
        const y =
          h *
          (0.75 +
            0.18 * rand(i + 51) -
            0.49 * z +
            0.117 * sin(z * 6 + i * 28) -
            0.38 * rand(i + 97))
        if (i % 9 === 0)
          leaf(
            x,
            y,
            2 * i - 9 * z,
            unit * (0.024 + 0.012 * rand(i + 3)),
            i % 2 ? '#c42c16' : '#f36a25'
          )
        else
          dart(
            x,
            y,
            pi * 0.87 + sin(i + z),
            unit * 0.073 * (1 - z),
            unit * 0.003,
            i % 4 ? red : gold
          )
      }
      for (let i = 0; i < 3; i++) {
        blade(
          r,
          h * 0.62,
          -0.12 - p * 1.9,
          unit * (0.31 + i * 0.11),
          2.2,
          unit * 0.009,
          i === 1 ? '#ff9e52' : '#cb2c17',
          0.37
        )
      }
    })
  }
  function cyclone(
    x: number,
    y: number,
    envelope: number,
    swirl: number,
    flow = Math.abs(swirl)
  ) {
    const k = windowed(envelope, 0, 0.21, 0.59, 1)
    const reach = rise(envelope, 0, 0.27)
    layer(k, () => {
      glow(x, y, unit * 0.49, '#c3210b', 0.34)
      for (let i = 0; i < 15; i++) {
        const raw = (i / 15 + flow * 0.8) % 1
        const f = raw < 0 ? raw + 1 : raw
        const ry = y + unit * (0.28 - 0.53 * f)
        const rad = unit * (0.09 + f ** 1.42 * 0.36) * reach
        blade(
          x,
          ry,
          swirl * 11 + i,
          rad,
          4.45,
          unit * 0.018,
          i % 3 ? '#ff3c13' : '#ffdea4',
          0.24
        )
        arc(x, ry, rad, rad * 0.26, 0, swirl * 6 + i, 3.1, 1.18, '#fdd59f')
        for (let j = 0; j < 2; j++) {
          const a = swirl * (8 + rand(i + 6) * 3) + i + j * pi
          leaf(
            x + cos(a) * rad,
            ry + sin(a) * rad * 0.28,
            a + 5 * flow,
            unit * (0.008 + rand(i + j + 51) * 0.023),
            j ? '#da3114' : '#ffc16c'
          )
        }
      }
      sparks(x, y, unit * 0.43, 50, flow, red, 12, -0.6, true)
    })
  }
  function heartbeat(x: number, y: number, p: number) {
    for (let i = 0; i < 3; i++) {
      const u = range(p, i * 0.228, 0.471 + i * 0.24)
      if (u <= 0 || u >= 1) continue
      const k = windowed(u, 0, 0.13, 0.29, 1)
      const size = unit * (0.018 + 0.15 * ease(u))
      brokenRing(x, y, size, 1, -u, red, k, 1)
      glow(x, y, unit * 0.123, fire, k)
      glow(x, y, unit * 0.04, hi, k)
      layer(k, () =>
        frame(x, y, 0.02, unit * 0.22, () => {
          path(
            [
              -1, 0, -0.3, 0, -0.21, -0.06, -0.18, 0, -0.1, 0.026, 0, -0.3, 0.08, 0.24, 0.17,
              -0.026, 0.2, 0, 1, 0
            ],
            hi,
            0.009
          )
        })
      )
    }
  }
  function kick(x: number, y: number, p: number, wind: number) {
    const s = unit * (0.21 + 0.195 * ease(p))
    const k = windowed(p, 0, 0.22, 0.5, 1)
    layer(k, () =>
      frame(x, y, wind, 1, () => {
        for (let i = 0; i < 13; i++) {
          const a = pi * 0.83 + 1.55 * p + i * 0.068
          const r = s * (0.63 + rand(i + 9) * 0.47)
          blade(
            0,
            0,
            a,
            r,
            2.85,
            unit * (0.01 + rand(i) * 0.045),
            i === 6 ? hi : i % 2 ? fire : '#ff792b',
            0.53
          )
          arc(0, 0, r, r * 0.53, 0, a + 0.018, 3.1, 1.62, hi)
          if (i % 3 === 0) leaf(cos(a) * r, sin(a) * r * 0.43, a + p * 4, unit * 0.024, gold)
        }
        glow(s * 0.06, 0, s, fire, 0.38, 0.35)
      })
    )
    sparks(x, y, s, 48, p, red, 64)
  }

  return {
    charge,
    night,
    noon,
    peacock,
    fist,
    unseal,
    opening,
    extinguish,
    cyclone,
    heartbeat,
    kick,
    shade,
    lettering,
    sparks,
    brokenRing,
    speed,
    glow
  }
}
