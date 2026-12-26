import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { ink, black, ruby, red, ivory, tau, out, smooth, n, gate, fade } from './ink'

const { PI, abs, min, max, cos, sin, hypot } = Math

export interface Cast extends Point {
  power: number
  seconds: number
  dir: number
  angle: number
  radius?: number
  wheel?: boolean
}

export function techniques(c: Pen, W: number, H: number) {
  const {
    place,
    path,
    line,
    disk,
    arc,
    stops,
    wash,
    light,
    veil,
    flare,
    inkRays,
    sparks,
    flock,
    scatter,
    tomoe,
    iris
  } = ink(c, W, H)
  function brush(
    x: number,
    y: number,
    r: number,
    a: number,
    len: number,
    w: number,
    color: string | CanvasGradient
  ) {
    place(x, y, a, 1, 1, () => {
      const q = new Path2D()
      q.moveTo(r, 0)
      const step = 0.056
      for (let i = 0; i <= len; i += step) {
        const u = r + w * sin((PI * i) / len) * (0.32 + 0.08 * sin(i * 43))
        q.lineTo(u * cos(i), u * sin(i))
      }
      for (let i = len; i > 0; i -= step) {
        const u = r - w * sin((PI * i) / len) * (0.65 + 0.11 * sin(i * 28))
        q.lineTo(u * cos(i), u * sin(i))
      }
      q.closePath()
      path(q, color)
    })
  }
  function eyeRings(x: number, y: number, r: number, p: number, t: number) {
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + p
      brush(x, y, r * 1.12, a, 1.86, 9, '#140911')
      brush(x, y, r * 1.14, a + 0.12, 1.9, 2.5, red)
      brush(x, y, r * 1.24, a - t * 0.4, 1.21, 1.7, '#ffd3af')
      arc(x, y, r * 1.34, -a, -a + 0.97, '#db1319a3', 1)
    }
  }
  function tapFX(o: Cast, t: number) {
    const { x, y } = o
    const r = (36 + o.power * 27) * out(t * 4) * (1 - 0.39 * smooth((t - 0.64) / 0.36))
    const spin = out(t * 1.5) * 3.9
    place(x, y, 0, 1, gate(t, 0.045, 0.46), () => {
      light(0, 0, 145, 133, '#ec0418', 0.44)
      inkRays(0, 0, 89, t, 28, 0, tau, '#130910f2')
      iris(0, 0, r, spin)
      eyeRings(0, 0, r, spin, t)
      arc(0, 0, 18 + out(t) * 114, 0, tau, '#ff555454', 0.9)
      flare(0, 0, 118, -0.23, red, 1 - fade(t, 0.07, 0.39))
    })
    sparks(x, y, 148, t, 36)
  }
  function ravenFX(o: Cast, t: number) {
    const { x, y } = o
    const r = min(528, W * 0.52)
    place(x, y, 0, 1, gate(t, 0.05, 0.38), () => {
      light(0, 0, r * 0.84, r * 0.77, '#bf0d22', 0.89)
      inkRays(0, 0, 176, t, 65)
      disk(0, 0, 88 * (1 - t), wash(0, 0, 90, [black, '#0a060ee6', '#0a060e00']))
      for (let i = 0; i < 3; i++) {
        brush(
          0,
          0,
          (22 + out(t) * 138) * (i * 0.21 + 0.85),
          t * 3 + (i * tau) / 3,
          2.67,
          28 - i * 7,
          black
        )
        brush(
          0,
          0,
          (24 + out(t) * 142) * (i * 0.21 + 0.85),
          t * 3 + (i * tau) / 3,
          2.18,
          2.2,
          '#e32930'
        )
      }
      flare(0, -7, 128, 0, ruby, 0.85)
    })
    scatter(x, y, r * 0.8, t, 26)
    flock(x, y, r, t, 22, 1.2)
    sparks(x, y, r * 0.72, t, 56)
  }
  function charging(o: Cast, t: number) {
    const { x, y } = o
    const f = smooth(t),
      sec = o.seconds
    const spin = sec * 1.42 + f * 4.8
    const r = 36 + f * 56 + sin(sec * 7) * 2
    veil(0.12 + 0.29 * f)
    light(x, y, 245, 245, '#ff1027', 0.27 + 0.4 * f)
    iris(x, y, r, spin, smooth((t - 0.35) / 0.4))
    eyeRings(x, y, r, spin, sec)
    arc(x, y, r * 1.42, -PI / 2, -PI / 2 + tau * f, ivory, 2.6)
    for (let i = 0; i < 42; i++) {
      const p = (n(i) + sec * (0.66 + n(i + 272))) % 1
      const a = i * 2.4 + p * 0.93
      const q = r * (1.2 + 1.64 * (1 - p) ** 2)
      arc(x, y, q, a, a + 0.13 * p, i % 4 ? '#fd222b' : '#ffcfa6', 1.4 * p)
    }
    if (t >= 0.99) flare(x, y, r * 2.5, 0, ruby, 0.75)
  }
  function blackFire(x: number, y: number, w: number, h: number, phase: number, a: number) {
    if (w <= 0 || h <= 0) return
    place(x, y, a, w / 100, 1, () => {
      c.scale(1, h / w)
      const s = sin(phase),
        v = cos(phase * 1.52),
        u = sin(phase * 0.87)
      const g = new Path2D()
      g.moveTo(-47, 0)
      g.bezierCurveTo(-84, -34, -17 + s * 35, -28, -44 + s * 22, -76)
      g.quadraticCurveTo(-13 + s * 19, -64, -17 + s * 16, -52)
      g.bezierCurveTo(25, -90, -46 + u * 40, -101, 23 + s * 52, -148)
      g.bezierCurveTo(-17 + s * 65, -100, 38 + v * 16, -99, 21 + v * 21, -53)
      g.quadraticCurveTo(50, -58, 55 + u * 27, -99)
      g.bezierCurveTo(78, -53, 29, -43, 45, -24)
      g.bezierCurveTo(70, 5, 29, 21, -15, 14)
      g.closePath()
      path(g, '#120616', '#d61b35', 3.6)
      path(
        g,
        stops(c.createLinearGradient(0, -120, 0, 0), ['#0b0815', '#080610', '#110a1b', '#030207']),
        '#ffd0d8',
        0.88
      )
      c.save()
      c.clip(g)
      c.scale(0.82, 0.93)
      path(g, null, '#542040', 2)
      path('M-7 4C-49 -27 5 -34 -5 -71C25 -39 -4 -25 33 -9L19 9Z', '#030206', '#330e23', 2)
      c.restore()
    })
  }
  function amaterasu(o: Cast, t: number) {
    const { x, y, power } = o
    const R = min(W * 0.48, 320) * (0.52 + 0.48 * power)
    const erupt = out(t * 3.65)
    const intensity = gate(t, 0.052, 0.48)
    veil(0.46 * intensity)
    place(x, y, 0, 1, intensity, () => {
      light(0, 0, 1.85 * R, R, '#ed002a', 0.74)
      inkRays(0, 0, R * 0.96, t * 2, 81)
      for (let j = 0; j < 2; j++) {
        if (j)
          place(0, R * 0.13, 0, R * 0.01 * erupt, 1, () => {
            path(
              'M-92 -25Q-53 -18 -42 -28L-25 -21L-9 -31L9 -26L24 -29L39 -18Q67 -19 88 -22C63 -14 102 10 35 12C13 23 -51 23 -70 5Z',
              black
            )
          })
        for (let i = 0; i < 13; i++) {
          const dx = (i - 6) / 6,
            stage = t - abs(dx) * 0.09 - j * 0.04
          const f = gate(stage, 0.14, 0.7)
          const xx = dx * R * 0.88 * erupt
          const yy = R * (0.12 + 0.12 * j - 0.2 * dx * dx + 0.07 * sin(i * 5))
          const h = R * f * (0.17 + n(i + 10) * 0.36 + 0.31 * (1 - abs(dx))) * (0.98 - 0.53 * j)
          light(xx, yy - h * 0.55, R * 0.19, h, '#fd1042', 0.48)
          blackFire(
            xx,
            yy,
            R * (0.18 + 0.14 * n(i + j)) * f,
            h,
            i * 13.44 + t * 14 + j,
            dx * 0.49 + 0.16 * sin(i + t * 4)
          )
        }
      }
      for (let i = 0; i < 41; i++) {
        const u = (t * 1.58 + n(i)) % 1
        const xx = (n(i + 969) - 0.5) * R * 2 + sin(i + u * 8) * 22
        place(
          xx,
          R * (0.22 - u * 1.24),
          sin(i + u) * 0.55,
          gate(u, 0.15, 0.5) * (0.18 + n(i + 78) * 0.6),
          1,
          () => {
            path('M0 0Q-16 -8 6 -34Q4 -19 7 -13Q10 -7 0 0Z', black, '#ff4d69', 0.88)
          }
        )
      }
      place(0, R * 0.19, 0, R * 0.01 * erupt, 1, () => {
        path(
          'M-77 -9Q-56 3 -44 -10C-42 2 -27 -3 -26 -10Q-20 -7 -19 -2C-6 0 5 -10 13 -13Q11 -2 25 -6Q39 -12 53 -9Q56 -12 81 -18Q62 3 51 7L56 4Q48 11 26 10Q-5 21 -64 9L-49 9Z',
          '#06040a'
        )
        path('M-78 1Q-24 28 46 14Q-9 33 -78 1Z', '#07040a')
      })
      flare(0, 0, R * 1.7, -0.02, red, 1 - smooth((t - 0.04) / 0.21))
    })
    sparks(x, y, R * 1.4, t, 98, -PI / 2, 3.8, ['#ffbe9f', '#ff3640', '#ec0d37'])
  }
  function bladeFX(o: Cast, t: number) {
    const { x, y } = o,
      a = -0.63
    const R = hypot(W, H) * 0.74
    const f = gate(t, 0.12, 0.49)
    veil(f * 0.37)
    place(x, y, a, 1, f, () => {
      light(0, 0, R * 1.1, 240, '#f52806', 0.68)
      const u = out(t * 3.2)
      const length = R * 1.75
      const tip = R * (-1 + u * 1.92 + t * 0.22)
      for (let i = 0; i < 48; i++) {
        const px = tip - length * n(i)
        const py = (n(i + 51) - 0.5) * 122
        const lineLen = n(i + 65) * 88 + 28
        const shard = new Path2D()
        shard.moveTo(px, py)
        shard.lineTo(px + lineLen, py * 0.91)
        shard.lineTo(px + lineLen * 0.18, py + 2 + n(i + 442) * 6)
        path(shard, i % 3 ? '#eb130c83' : '#ff8d28c0')
      }
      place(tip, 0, 0, 1, 1, () => {
        c.scale(length / 950, 1)
        const body = new Path2D(
          'M0 -37Q-45 16 -116 20L-710 31L-804 18L-822 0L-801 -22L-740 -31L-101 -33Z'
        )
        path(body, '#ff4618', '#ac080e', 16)
        path(
          body,
          stops(c.createLinearGradient(0, -30, 0, 30), [
            '#fffeca',
            '#ff7a13',
            '#ee2405',
            '#ff5d10',
            '#fff698'
          ]),
          '#ffb223',
          5.4
        )
        path('M-4 -34L-754 -6L-778 -18L-403 -20L-700 -23Z', '#fffacc')
        path('M-76 -12L-734 18L-758 7L-742 3Z', '#ffbd46')
        for (let i = 0; i < 15; i++)
          place(-690 + i * 41, 0, -0.08, 1, 0.94, () => {
            path('M-20 0L4 -7L20 0L4 7Z', '#971109', '#ffac23', 1.5)
          })
        path('M-924 -10L-805 -10L-805 10L-924 10Z', '#51090d', '#ffa31d', 4)
        path('M-850 -64L-798 -52L-762 0L-798 52L-850 64L-816 11L-816 -11Z', '#d3290b', '#fff089', 5)
        disk(-803, 0, 22, '#ff941a')
        tomoe(-805, -2, -0.45, 1.15, '#7a0a06')
      })
      flare(tip - 64, 0, 267, 0, '#ff9c24')
      for (let j = 0; j < 4; j++) light(0, j * 7 - 12, R, 18, '#ffa024', 0.25)
      for (let i = 0; i < 6; i++) {
        const r = max(320, H) * (1.12 + i * 0.04)
        brush(
          -R * 0.18,
          r + 3 + i * 6,
          r,
          -2.35 + u * 0.32,
          1.37,
          16 - i * 2,
          i % 2 ? '#ffc851' : '#eb3e10'
        )
      }
    })
    sparks(x, y, R * 0.86, t, 142, a + PI, 3.6, ['#ff8c1f', '#fffeb4', '#ff3019'])
    flare(x, y, W * 0.84, a, '#ff6729', gate(t, 0.13, 0.38))
  }
  function moonFX(o: Cast, t: number) {
    const { x, y } = o
    const phase = smooth((t - 0.16) / 0.19)
    const X = x + (W * 0.5 - x) * phase,
      Y = y + (H * 0.425 - y) * phase
    const r = min(W * 0.33, H * 0.34)
    const v = gate(t, 0.12, 0.69)
    const a = o.dir * (0.4 + out(t * 2.3) * 5.73 + t * 1.34)
    const R = (o.radius || 70) * (1 - phase) + r * phase
    veil(v * 0.48)
    place(0, 0, 0, 1, gate(t - 0.12, 0.14, 0.57) * smooth((1 - t) / 0.23), () => {
      c.fillStyle = stops(c.createLinearGradient(0, 0, 0, H), [
        '#09050e',
        '#4c0413',
        '#ad091d',
        '#150412',
        '#13050b'
      ])
      c.fillRect(0, 0, W, H)
      light(X, Y, r * 2.8, r * 2.2, '#c80119', 0.93)
      disk(X, Y, r, wash(X, Y, r, ['#ff7160', '#fb3e38', '#fa1f27']))
      for (let i = 0; i < 162; i++) {
        const a = tau * n(i + 36),
          d = r * 0.91 * n(i + 81)
        disk(X + d * cos(a), Y + d * sin(a), r * 0.085 * n(i + 192), '#97001819')
      }
      for (let i = 0; i < 46; i++) {
        const xx = (n(i + 14) * 1.4 - 0.2 + 0.09 * t) * W,
          yy = (0.08 + n(i + 349) * 0.59) * H
        place(xx, yy, -0.04, W * 0.001, n(i + 467) * 0.65, () => {
          path('M-188 2L-76 -3L-54 -8L-27 -5L8 -9L56 -7L97 -2L180 1L41 3L26 6L-48 5Z', '#1b0410')
        })
      }
      const level = H * 0.766
      c.fillStyle = stops(c.createLinearGradient(0, level, 0, H), ['#e01129', '#640414', '#0c0510'])
      c.fillRect(0, level, W, H - level)
      for (let i = 0; i < 195; i++) {
        const f = n(i + 16)
        const xx = W * n(i) + sin(i + f * t * 7) * 18
        const yy = level + (H - level) * f
        line(xx, yy, xx + W * n(i + 21) * 0.15, yy, i % 5 ? '#110613b0' : '#ff413840', 1 + f * 3)
      }
      for (let i = 0; i < 39; i++) {
        const f = n(i + 82),
          xx = W * (n(i + 56) - 0.5) * (0.93 + t * 0.43) + W * 0.5
        const yy = level + (0.024 + f * 0.09) * H,
          h = H * (0.057 + 0.23 * f ** 4)
        place(xx, yy, (n(i + 58) - 0.5) * 0.25, h / 100, 1, () => {
          path(
            'M-5 4L-4 -76L-33 -76L-33 -83L-4 -83L-4 -100L4 -100L4 -83L33 -83L33 -76L4 -76L6 4Z',
            '#110510'
          )
          line(6, 4, 5, -76, '#fa3d31', 0.89)
          line(-4, 1, -2, 36, '#2b000dbb', 4)
        })
      }
      for (let j = 0; j < 2; j++) {
        const xx = j ? W * 0.91 : W * 0.09
        place(xx, H * 0.95, j ? 0.07 : -0.07, H * 0.0051, 1, () => {
          path(
            'M-4 0L-4 -68L-36 -69L-36 -76L-4 -76L-4 -104L4 -104L4 -76L36 -76L36 -69L4 -69L4 0Z',
            black
          )
        })
      }
    })
    place(X, Y, 0, 1, v, () => {
      iris(0, 0, R * (1 - 0.22 * phase), a, smooth(t / 0.2), 1 - 0.13 * phase)
      eyeRings(0, 0, R, a + 1, t)
      for (let i = 0; i < 3; i++) {
        brush(0, 0, R * (1.25 + t * 0.44), a + (i * tau) / 3, 1.76, 15, black)
        brush(0, 0, R * (1.27 + t * 0.44), a + 0.12 + (i * tau) / 3, 1.59, 3.4, '#ff3732')
      }
      flare(0, 0, R * 2.67, 0, ruby, 0.43)
    })
    sparks(X, Y, r * 2, t, 84)
    flock(X, Y, W * 0.55, fade(t, 0.24, 1), 13, 0.92)
    scatter(X, Y, r * 2.7, fade(t, 0.21, 1), 22)
  }
  function arrival(o: Cast, t: number) {
    const { x, y } = o
    const v = gate(t, 0.1, 0.48)
    const side = x > W * 0.5 ? 1 : -1
    const d = W * 0.72 * out(t * 1.5)
    place(0, 0, 0, 1, v, () => {
      const Y = y + (H * 0.46 - y) * smooth(t * 2)
      light(W / 2, Y, W * 0.65, 90, '#dc051a', 0.82)
      for (const j of [-1, 1]) {
        const h = (1 - out(t * 1.55)) * 0.46 * H
        const q = new Path2D()
        q.moveTo(0, j < 0 ? 0 : H)
        q.lineTo(W, j < 0 ? 0 : H)
        q.lineTo(W, j < 0 ? h : H - h)
        q.quadraticCurveTo(W * 0.6, j < 0 ? h * 0.37 : H - h * 0.37, 0, j < 0 ? h : H - h)
        path(q, '#09060cde', '#d41628', 2)
      }
      const X = side < 0 ? d : W - d
      flare(X, Y, W * 0.58, -0.037, red, 1)
      iris(X, Y, 48, 4 * t, 1, 0.7)
    })
    flock(side < 0 ? -15 : W + 15, y, W * 1.18, t, 18, 0.88, -side)
    scatter(x, y, W, t, 15, -side)
  }
  function departure(o: Cast, t: number) {
    const { x, y } = o
    const dir = x < W * 0.5 ? -1 : 1
    const u = out(t * 0.8)
    const X = x * 0.35 + W * 0.325 + dir * W * u * 0.34
    const Y = H * 0.52 + (y - H * 0.52) * t
    place(X, Y, -0.18 * dir, 1, gate(t, 0.07, 0.46), () => {
      light(0, 0, W * 0.3, 160, '#b3061f', 0.67)
      for (let i = 0; i < 18; i++) {
        const h = (n(i + 71) - 0.5) * H * 0.7
        const w = (n(i + 61) + 0.41) * W * 0.43
        const off = sin(i) * W * 0.23
        const q = new Path2D()
        q.moveTo(off, h)
        q.quadraticCurveTo(off - dir * w * 0.7, h + 27, off - dir * w, h - 20)
        q.lineTo(off - dir * w * 0.43, h + 18)
        path(q, i % 3 ? black : '#9b1226')
      }
    })
    scatter(X, Y, W * 0.52, t, 38, dir)
    flock(X - dir * W * 0.34, Y, W * 0.72, t, 27, 0.95, dir)
  }
  function shuriken(x: number, y: number, r: number, a: number, alpha = 1) {
    place(x, y, a, r / 50, alpha, () => {
      for (let i = 0; i < 4; i++)
        place(0, 0, PI * 0.5 * i, 1, 1, () => {
          path('M-13 -10Q-7 -22 -1 -50Q4 -28 16 -12L9 -6L-12 -1Z', '#211f2a', '#ffc5ac', 1)
          path('M-1 -50L0 -17L-12 -8Z', '#afb3ca')
          path('M-1 -50L2 -22L9 -18Z', '#55505b')
        })
      disk(0, 0, 16, '#302634')
      disk(0, 0, 8, '#0a0810')
      arc(0, 0, 8, 0, tau, '#ffd5b7', 1.6)
    })
  }
  function projectile(o: Cast, t: number) {
    const { x, y } = o
    const wheel = o.wheel
    const count = wheel ? 6 : 3
    for (let i = 0; i < count; i++) {
      const p = fade(t, i * 0.027, 0.77 + i * 0.031)
      if (!p || p >= 1) continue
      const a = o.angle + (wheel ? (i * tau) / 6 + o.dir * p * 1.25 : (i - 1) * 0.34)
      const d = wheel ? out(p) * 162 : (out(p) - 0.63) * 322
      place(x + cos(a) * d, y + sin(a) * d, a, 1, gate(p, 0.09, 0.68), () => {
        if (wheel) {
          light(0, 0, 118, 58, '#fc5c0c')
          path(
            'M-87 -18L-41 -14L-62 -36Q64 -22 20 16Q3 38 -87 26L-56 14L-114 -3L-38 6Z',
            '#fa4718',
            '#ff7a14',
            1
          )
          path('M-56 -11Q32 -26 15 7Q7 21 -58 16L-22 9Z', '#ffcb32')
        } else {
          flare(-51, 0, 128, 0, ruby)
          line(-151, 2, -9, 2, '#ffd0b3', 1)
          line(-100, 6, 0, 6, red, 2)
        }
        shuriken(0, 0, wheel ? 24 : 32, 17 * p)
        flare(0, -17, 37, 0.39, '#ffa645')
      })
    }
    sparks(x, y, 208, t, 31, o.angle, wheel ? tau : 2)
  }
  function yasaka(o: Cast, t: number) {
    const { x, y } = o
    const r =
      (o.power > 0.65 ? 164 : 118) *
      (0.2 + 0.8 * out(t * 3)) *
      (1 - 0.8 * smooth((t - 0.52) / 0.27))
    const a = t * 6 + 3 * out(t * 2)
    place(x, y, a, 1, gate(t, 0.05, 0.6), () => {
      light(0, 0, r * 2, r * 2, '#ed310e', 0.78)
      for (let i = 0; i < 3; i++) {
        const v = (i * tau) / 3
        arc(0, 0, r, v + 0.2, v + 2, '#ff6b12', 11)
        arc(0, 0, r, v + 0.2, v + 2, '#ffee87', 2.4)
        brush(0, 0, r * 1.32, v, 1.8, 7, '#fe4913')
        const X = r * cos(v),
          Y = r * sin(v)
        light(X, Y, 108, 108, '#fe6316')
        tomoe(X, Y, v, 3.83, '#ffc543')
        tomoe(X, Y, v, 3.47, '#d22a0b')
        disk(X, Y, 14, '#fff4a5')
        light(X, Y, 31, 31, '#ff9421')
      }
    })
    flare(x, y, 395, -0.24, '#ff8118', gate(fade(t, 0.56, 0.98)))
    sparks(x, y, 340, fade(t, 0.55, 1), 112, 0, tau, ['#ff6a17', '#ffb131', '#ffefb4'])
  }

  return {
    tapFX,
    ravenFX,
    charging,
    amaterasu,
    bladeFX,
    moonFX,
    arrival,
    departure,
    shuriken,
    projectile,
    yasaka,
    eyeRings
  }
}
