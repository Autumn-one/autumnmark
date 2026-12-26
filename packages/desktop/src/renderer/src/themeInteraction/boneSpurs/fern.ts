import { unit as clamp, ease, turn as tau, type Pen } from '../arcs/ink'
import {
  alpha,
  arc,
  brush,
  deep,
  dot,
  generator,
  gradient,
  haze,
  light,
  line,
  mix,
  path,
  place,
  red,
  shadow,
  smooth,
  sparkle,
  streak,
  thrown,
  type Curve
} from './ink'
import { spur, eruption, grow, rise, lift } from './growth'
import { fragment } from './spurs'
import { redPetal } from './camellia'

const { sin, cos, PI, abs, min, pow } = Math
const gold = '#cd8f49'

function brokenGround(
  g: Pen,
  x: number,
  y: number,
  r: number,
  depth: number,
  seed: number,
  lit = 0
) {
  if (r < 0.5) return
  const rand = generator(seed * 343 + 1761)
  place(g, x, y, -0.025, r / 100, depth / 35, () => {
    shadow(g, 0, 1, 0, 119, 41, '#0d251dc0')
    const p = new Path2D()
    for (let i = 0; i < 62; i++) {
      const a = (tau * i) / 62
      const l = 0.85 + 0.27 * rand()
      p.lineTo(99 * cos(a) * l, 31 * sin(a) * l)
    }
    path(g, p, '#0a2623')
    for (let i = 0; i < 26; i++) {
      const alpha = i * 2.39996,
        rad = 32 + rand() * 62
      const X = cos(alpha) * rad,
        Y = sin(alpha) * rad * 0.32
      const width = 6 + rand() * 23,
        h = 4 + rand() * 13
      place(g, X, Y, rand() * 0.43 - 0.15, width / 16, h / 12, () => {
        path(g, 'M-16 3L-10 -4L-5 -7L9 -5L16 2L7 8L-9 7Z', '#102e2b')
        path(g, 'M-16 3L-10 -4L-5 -7L9 -5L4 1L-7 4Z', i % 4 === 0 ? '#81917d' : '#436255')
        path(g, 'M-7 4L4 1L9 -5L16 2L7 8Z', i % 3 === 0 ? '#234a40' : '#122b26')
        line(g, 'M-11 -3L-5 -7L8 -5', i % 4 ? '#93a69095' : '#c2b799', 1)
        if (lit > 0) alphaFlash(g, lit, i)
      })
    }
  })
}

function alphaFlash(g: Pen, k: number, i: number) {
  alpha(g, k, () => line(g, 'M-14 3L-4 1L4 -4L12 -1', i % 4 ? '#f19b47' : '#fff8bf', 1.25))
}

function fissures(g: Pen, x: number, y: number, r: number, t: number, seed: number) {
  const rand = generator(seed)
  if (t < 0.02 || r < 1) return
  place(g, x, y, -0.05, 1, 0.4, () => {
    for (let i = 0; i < 23; i++) {
      const a = rand() * tau
      const reach = r * (0.68 + 0.34 * rand()) * t
      place(g, 0, 0, a, reach * 0.01, reach * 0.01, () => {
        const bend = rand() * 10
        const p = new Path2D()
        p.moveTo(6, -1)
        p.lineTo(39, 4)
        p.lineTo(53, -5)
        p.lineTo(70, bend)
        p.lineTo(89, 3)
        p.lineTo(100, -2)
        p.lineTo(89, 4)
        p.lineTo(69, bend + 2)
        p.lineTo(53, -2)
        p.lineTo(41, 7)
        p.lineTo(16, 3)
        path(g, p, i % 6 ? '#123632cf' : '#992e24df')
        line(g, 'M69 ' + bend + 'l2 -8 9 -4 6 -12', deep, 0.76)
      })
    }
  })
}

function wake(g: Pen, x: number, y: number, r: number, t: number, k = 1, near = false) {
  if (t <= 0 || t >= 1) return
  const p = ease(t),
    rad = r * (0.19 + 0.81 * p),
    ripple = generator(773)
  place(g, x, y, -0.06, 1, 0.346, () => {
    if (near) {
      g.beginPath()
      g.rect(-r * 1.2, 0, r * 2.4, r * 1.2)
      g.clip()
    }
    alpha(g, (1 - smooth(t)) * k, () => {
      for (let j = 0; j < 35; j++) {
        const a = tau * ripple()
        const d = rad * (0.933 + 0.122 * ripple())
        arc(
          g,
          0,
          0,
          d,
          a,
          a + 0.04 + 0.67 * ripple(),
          j % 4 === 0 ? red : j % 5 === 0 ? gold : deep,
          0.79 + ripple() ** 2 * 4
        )
      }
    })
  })
}

function sky(g: Pen, t: number, amount: number, impact: number, direction: number) {
  const start = ease((t - 0.047) / 0.265)
  if (start <= 0) return
  const rand = generator(7408)
  const moonX = -66 * direction,
    moonY = -91 + (1 - start) * 87 - 13 * (t - 0.48)
  const rad = 88 * start * (1 + 0.045 * impact)
  const inkTrack: Curve = (u) => {
    const a = PI * 0.72 + u * tau
    const r = (194 + 9 * sin(3 * a + t * 0.6) + 4 * sin(4 * a + 1.2)) * (0.87 + 0.13 * start)
    return [r * cos(a), r * sin(a) * 0.98 - 3]
  }
  alpha(g, amount, () => {
    haze(g, 0, -9, 222, '#48988235')
    brush(
      g,
      inkTrack,
      (u) => sin(PI * u) ** 0.62 * (17 + 15 * cos(u * 22)),
      '#18443c',
      174,
      0.004,
      0.388 * start
    )
    brush(
      g,
      inkTrack,
      (u) => sin(PI * u) ** 0.67 * (23 + 18 * cos(u * 22)),
      '#123a30',
      217,
      0.489,
      0.859 * start
    )
    brush(
      g,
      (u) => {
        const [x, y] = inkTrack(u)
        return [x * 1.062, y * 1.058]
      },
      (u) => 1.9 * sin(PI * u),
      red,
      131,
      0,
      0.716 * start,
      false
    )
    brush(
      g,
      (u) => {
        const [x, y] = inkTrack(u)
        return [x * 1.083, y * 1.093]
      },
      (u) => 5 * (1 - u),
      '#274d43',
      432,
      0.058,
      0.287 * start
    )
    haze(g, moonX, moonY, rad * 1.44, '#f1a45261')
    const sun = g.createRadialGradient(moonX - rad * 0.25, moonY - rad * 0.32, 0, moonX, moonY, rad)
    sun.addColorStop(0, '#ee633e')
    sun.addColorStop(0.64, '#c73022')
    sun.addColorStop(1, '#951d1a')
    dot(g, moonX, moonY, rad, sun)
    arc(g, moonX, moonY, rad + 0.5, -2.8, 1.16, '#8b201e', 1.1)
    arc(g, moonX, moonY, rad + 4, -3.31, -0.43, '#b9783e', 0.88)
    g.save()
    g.beginPath()
    g.arc(moonX, moonY, rad, 0, tau)
    g.clip()
    for (let j = 0; j < 162; j++) {
      dot(
        g,
        moonX + (rand() * 2 - 1) * rad,
        moonY + (rand() * 2 - 1) * rad,
        0.5 + 2.2 * rand() ** 3,
        j % 3 ? '#ffe19749' : '#6f26166a',
        0.43 + rand() * 0.7
      )
    }
    for (let j = 0; j < 13; j++) {
      const y = moonY + (rand() - 0.48) * rad
      dot(
        g,
        moonX + rad * (rand() * 1.78 - 0.89) + direction * 26 * (t - 0.5),
        y,
        6 + rand() * 44,
        j % 3 ? '#ffca8969' : '#fbea9f89',
        0.46 + 1.46 * rand(),
        -0.048
      )
    }
    g.restore()
    for (let j = 0; j < 3; j++) {
      const p = new Path2D()
      p.moveTo(-198, 76)
      let h = 0
      for (let x = -199; x < 202; x += 2) {
        h = 0.8 * h + 7 * (rand() - 0.5)
        const ridge = -43 + 30 * j + 18 * cos(x * 0.035 + j * 1.41) + 14 * sin(x * 0.07 + j) + h
        p.lineTo(x, ridge + pow(abs(x) / 201, 8) * 85 + (1 - start) * 57)
      }
      p.lineTo(198, 76)
      path(
        g,
        p,
        gradient(
          g,
          0,
          -73 + j * 22,
          0,
          76,
          ['#527b6ccf', '#2a544be0', '#183932'][j],
          '#9caa8e9d',
          '#d6d7ba00'
        )
      )
    }
    for (let i = 0; i < 7; i++) {
      const x = moonX + direction * (i * 14 - 63 + (t - 0.37) * 137)
      const y = moonY - 15 - 22 * sin(i * 3.7) - t * 43 + 0.58 * i
      const b = sin(47 * t + 3.1 * i)
      place(g, x, y, 0.13 * sin(i), direction * (0.74 + 0.39 * cos(i)), 0.68 + 0.51 * b, () => {
        path(g, 'M-9 -4 Q-4 -5 0 -.7 Q3 -4 10 -5 Q5 -4 0 2 Q-6 -4 -9 -4Z', '#152d26')
      })
    }
  })
}

// Root coordinates, lean, height, width and lateral spurs in the two middle layers.
const groveLayout = [
  [-171, 48, -35, 121, 0.79, 0],
  [-151, 38, 17, 148, 0.8, 1],
  [-123, 33, -13, 107, 0.81, 1],
  [-109, 24, 25, 135, 0.73, 1],
  [-74, 26, -18, 97, 0.81, 0],
  [-62, 19, 20, 113, 0.76, 1],
  [-34, 15, -12, 94, 0.89, 1],
  [1, 18, 24, 137, 0.7, 1],
  [26, 12, -13, 115, 0.73, 1],
  [51, 32, 35, 156, 0.69, 1],
  [84, 29, 44, 131, 0.7, 1],
  [114, 29, -17, 121, 0.79, 1],
  [134, 41, 37, 166, 0.8, 0],
  [163, 46, 26, 117, 0.74, 0],
  [-161, 83, 4, 96, 0.96, 1],
  [-130, 73, -47, 136, 0.83, 1],
  [-91, 62, 27, 83, 0.89, 2],
  [-66, 58, -21, 156, 0.86, 2],
  [-29, 68, -31, 100, 0.9, 0],
  [18, 51, 56, 115, 0.86, 1],
  [53, 63, -5, 181, 0.81, 1],
  [96, 54, 40, 131, 0.75, 2],
  [121, 69, -8, 112, 0.97, 2],
  [172, 77, 47, 105, 0.89, 1]
]

// The foreground also staggers the start of each eruption over the gesture's lifetime.
const sentinels = [
  [-164, 119, -50, 87, 1.02, 2, 0.288],
  [-115, 106, -33, 176, 0.84, 3, 0.325],
  [117, 100, 69, 155, 0.81, 3, 0.286],
  [146, 123, 54, 93, 1.15, 1, 0.361],
  [62, 83, 62, 234, 1.07, 2, 0.351],
  [-49, 100, -57, 223, 0.95, 2, 0.307],
  [-13, 109, 52, 326, 1.19, 4, 0.383],
  [46, 105, 43, 147, 1.15, 2, 0.422],
  [-83, 118, 49, 139, 0.89, 2, 0.441],
  [-25, 125, -24, 114, 0.85, 1, 0.467],
  [81, 127, 50, 137, 0.84, 2, 0.458]
]

function shatteredRim(g: Pen, weight: number, impact: number) {
  const rand = generator(2331)
  alpha(g, weight, () => {
    for (let i = 0; i < 84; i++) {
      const a = rand() * PI
      const ca = cos(a),
        sa = sin(a)
      const rad = 149 + rand() * 64
      const x = rad * ca,
        y = 89 + rad * sa * 0.39 - 12 * ca
      const rk = (3 + 14 * rand() ** 1.53) * weight
      const h = rk * (0.39 + 0.5 * rand())
      place(g, x, y, rand() * 0.8 - 0.45, rk / 9, h / 6, () => {
        path(g, 'M-10 2L-4 -3L1 -7L9 -5L11 2L4 6L-7 5Z', i % 3 ? '#102e28' : '#25453f')
        path(g, 'M-10 2L1 -7L9 -5L2 0L-6 3Z', i % 3 ? '#627467' : '#909785')
        line(g, 'M-10 2L1 -7L9 -5', i % 3 ? '#9f9c7d' : '#dad3ad', 0.67)
        if (i % 4 === 1) alphaFlash(g, impact, i)
      })
    }
    for (let i = 0; i < 16; i++) {
      const a = rand() * PI
      const x = 192 * cos(a),
        y = 90 + 78 * sin(a) - 11 * cos(a)
      const X = x + (10 + 31 * rand()) * cos(a),
        Y = y + sin(a) * rand() * 42
      line(
        g,
        'M' + x + ' ' + y + ' L' + mix(x, X, 0.5) + ' ' + mix(y, Y, 0.37) + ' l6 6 L' + X + ' ' + Y,
        i % 5 ? deep : red,
        0.46 + rand() * 0.91
      )
    }
  })
}

export function fernDance(g: Pen, t: number, dir: number, origin: number) {
  const pulse = (a: number, r = 0.081) => pow(clamp(1 - abs(t - a) / r), 2)
  const impact = pulse(0.413, 0.13) + 0.66 * pulse(0.264) + 0.5 * pulse(0.495)
  const last = rise(t, 0.712, 0.288)
  const alive = smooth(t / 0.042) * (1 - rise(t, 0.825, 0.175))
  if (!alive) return
  const side = -dir
  const loop = ease(t / 0.235),
    tilt = rise(t, 0.033, 0.252)
  const roll = (t - 0.55) * side
  const focus = rise(t, 0.21, 0.33)
  const cam = 1 + (focus - 1) * 0.077 + (t - 0.56) * 0.041 + 0.028 * impact
  const floor = 88
  const turn = (u: number) => origin + dir * tau * u
  const pathAt: Curve = (u) => {
    const a = turn(u)
    const r = 178 + 24 * tilt + 5 * sin(a * 5 + 2 * t)
    return [r * cos(a), tilt * 91 + r * sin(a) * (1 - 0.652 * tilt) - cos(a) * 12 * tilt]
  }
  g.save()
  g.globalAlpha *= alive
  g.translate(impact * 4 * cos(t * 325), impact * 5 * sin(391 * t))
  g.scale(cam, cam)
  sky(g, t, 1 - rise(t, 0.682, 0.286), impact, side)
  brush(g, pathAt, (u) => 5 + 3.1 * sin(16 * u), deep, 324, 0.69 * last, loop)
  brush(
    g,
    (u) => {
      const [x, y] = pathAt(u)
      return [x * 1.054, y * 1.054]
    },
    () => 2.1,
    red,
    64,
    0.64 * last,
    loop,
    false
  )
  if (t < 0.23) {
    const [x, y] = pathAt(loop)
    sparkle(g, x, y, 13 * (1 - rise(t, 0.156, 0.071)), turn(loop))
  }
  if (tilt > 0.01) {
    const wakeUp = ease((t - 0.103) / 0.151)
    const fadeGround = 1 - rise(t, 0.823, 0.177)
    alpha(g, tilt * fadeGround, () => {
      shadow(g, 0, floor, -0.064, 228, 83, '#09241ce6')
      fissures(g, 0, floor, 239, wakeUp, 931)
      brokenGround(g, 0, floor, 192 * wakeUp, 67 * wakeUp, 37, impact)
      wake(g, 0, floor, 242, (t - 0.083) / 0.356)
    })
    const bend: Curve = (u) => [
      216 * cos(tau * u + 0.4),
      -17 + 61 * sin(tau * u + 0.4) - 33 * cos(tau * u + 0.4) + 32 * (t - 0.4)
    ]
    brush(g, bend, () => 1.6, red, 374, 0, 0.55 * ease(t / 0.43), false)
    // Paint back to front so the bands of mist only veil more distant bones.
    const rand = generator(849)
    const directionDelay = (x: number) => (side === 1 ? x + 188 : 188 - x) / 378
    g.save()
    for (let band = 0; band < 3; band++) {
      const count = [29, 14, 10][band]
      for (let i = 0; i < count; i++) {
        let x: number, y: number, dx: number, h: number, w: number, n: number
        if (band === 0) {
          x = -175 + (352 * i) / (count - 1) + 6 * rand()
          y = 23 + 20 * pow(x / 182, 2)
          dx = rand() * 44 - 22 + x * 0.12
          h = 39 + rand() * 67 + 27 * (1 - abs(x) / 185)
          w = 0.57 + rand() * 0.25
          n = 0
        } else [x, y, dx, h, w, n] = groveLayout[i + (band === 2 ? 14 : 0)]
        const delay = 0.093 + band * 0.064 + directionDelay(x) * 0.121 + 0.045 * rand()
        const q = grow(t, delay, 0.116 + band * 0.026) * (1 - rise(t, 0.713 + rand() * 0.091, 0.18))
        if (q <= 0.001) continue
        const X = x + roll * (band - 2) * 7
        alpha(g, [0.45, 0.73, 0.98][band], () => {
          spur(g, X, y, dx, -h, w, i * 5 + band, q, {
            branches: n,
            mirror: i % 2 ? 1 : -1,
            shade: band * 0.36,
            glow: pulse(delay + 0.065, 0.074) * 0.4
          })
        })
      }
      if (band < 2) {
        const v = band === 0 ? -7 : 26
        const fog = rise(t, 0.163 + band * 0.053, 0.14) * (1 - rise(t, 0.664, 0.236))
        alpha(g, fog, () => {
          const fogTint = gradient(g, 0, v - 62, 0, v + 43, '#f5f3de00', '#cad6bf96', '#33544977')
          dot(g, 0, v + 12, 189, fogTint, 62)
        })
      }
    }
    g.restore()
    wake(g, -8, 95, 228, (t - 0.31) / 0.316, 1.17)
    shatteredRim(g, wakeUp * fadeGround, impact)
    g.save()
    g.scale(side, 1)
    for (let i = 0; i < sentinels.length; i++) {
      const [x, y, dx, h, w, n, delay] = sentinels[i]
      const acceleration = i === 6 ? 0.159 : 0.146
      const q = lift((t - delay) / acceleration)
      const sink = rise(t, 0.693 + 0.083 * abs(sin(i * 1.61)), 0.182)
      const height = q * (1 - sink)
      if (height <= 0.001) continue
      const X = x + (i - 4) * roll * 1.54
      const base = height * min(1, q * 5)
      const intensity = pulse(delay + 0.059, 0.074)
      if (h > 164)
        streak(
          g,
          X - 2,
          y,
          X + dx * height - 1,
          y - (h + 14) * height,
          2.4,
          deep,
          49 + i,
          0,
          0.93 * (1 - 0.7 * sink)
        )
      brokenGround(g, X, y, h * 0.157 * base, h * 0.046 * base, i * 6 + 10, intensity)
      spur(g, X, y, dx, -h, w, 2 * i + 1, height, {
        branches: n,
        shade: 1.15,
        glow: pulse(delay + 0.117, 0.064) * 0.88,
        mirror: i % 3 === 1 ? -1 : 1
      })
      brokenGround(g, X, y + 1, h * 0.128 * base, h * 0.033 * base, i * 7 + 4, intensity)
      eruption(g, X, y, h * 0.66, i * 19 + 4, (t - delay) / 0.301, 13)
      eruption(
        g,
        X + dx * 0.46,
        y - h * 0.45,
        h * 0.59,
        i * 17 + 52,
        (t - 0.711 - 0.037 * sin(i)) / 0.31,
        8
      )
    }
    g.restore()
    const groundShadow = gradient(g, 0, 66, 0, 151, '#143d3200', '#19383171', '#0b241eeb')
    alpha(g, focus * (1 - last), () => dot(g, 0, 116, 173, groundShadow, 36, -0.045))
    for (let i = 0; i < 17; i++) {
      const a = PI * (0.055 + (0.889 * i) / 16)
      const x = 181 * cos(a)
      const y = floor + 65 * sin(a) - 12 * cos(a)
      const h = 34 + 57 * abs(cos(i * 3.76)) ** 1.7
      const dx = 19 * sin(i * 41) + x * 0.16
      const delay = 0.221 + 0.128 * directionDelay(x) + 0.087 * abs(sin(i))
      const q = grow(t, delay, 0.148) * (1 - rise(t, 0.694 + 0.07 * abs(cos(i)), 0.168))
      if (q < 0.001) continue
      spur(g, x, y, dx, -h, 0.96, 21 + i, q, { branches: i % 3, shade: 1, mirror: i % 2 ? 1 : -1 })
      brokenGround(g, x, y, 21 * q, 8 * q, i * 37 + 123, pulse(delay + 0.018))
    }
    const arcTime = rise(t, 0.268, 0.282)
    const ring: Curve = (u) => {
      const a = u * PI * 1.21 - 0.188
      return [
        -side * 222 * cos(a),
        42 + 74 * sin(a) + 51 * cos(a) - 31 * (t - 0.44) + 9 * sin(6 * a + 4 * t)
      ]
    }
    brush(g, ring, (u) => 2.8 * sin(PI * u) ** 0.6, red, 74, 0.86 * last, 0.934 * arcTime, false)
    brush(
      g,
      (u) => {
        const [x, y] = ring(u)
        return [x, y - 9 * cos(19 * u)]
      },
      (u) => 1.15 * sin(PI * u),
      light,
      37,
      0.81 * last,
      0.84 * arcTime,
      false
    )
    wake(g, 0, floor, 236, (t - 0.406) / 0.462, 0.54, true)
    wake(g, 0, floor, 224, (t - 0.477) / 0.34, 0.42, true)
    wake(g, 0, floor, 224, (t - 0.743) / 0.249, 0.9, true)
    alpha(g, impact * 0.74, () => {
      haze(g, 0, 88, 132, '#fcc665b0')
      for (let j = 0; j < 9; j++) {
        const x = 79 * cos(j * 2.4)
        streak(g, x, 106, x * 2.36, -65 - 77 * abs(sin(j * 21)), 1.23, '#fbd38b', j + 28)
      }
    })
    const r = generator(621)
    const gust = lift((t - 0.278) / 0.316)
    const scatter = rise(t, 0.678, 0.31)
    for (let j = 0; j < 61; j++) {
      const a = tau * r() + side * (gust * 0.91 + t * 0.93)
      const radius = (98 + 126 * r()) * (0.4 + 0.58 * gust + scatter * 0.38)
      const x = radius * cos(a)
      const y = 63 + 0.86 * radius * sin(a) - 54 * gust + 70 * scatter
      if (j % 4 === 1) {
        redPetal(g, x, y, gust * (10 + 12 * r()), a + 7 * t, 0.76 + 0.29 * cos(j * 3.2 + t * 15))
      } else if (j % 3 === 2) {
        if (gust > 0) fragment(g, x, y, gust * (5 + 12 * r()), j * 2 + 7 * t, j)
      } else dot(g, x, y, 0.29 + 2.41 * r() * gust, j % 3 ? deep : red, 0.31 + rand() * 1.47, a)
    }
    thrown(g, 0.88 + 0.106 * tilt + 0.17 * last, 42, 105, 182, 241, 0.91)
    const burst = grow(t, 0.36, 0.245)
    if (burst > 0) {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.399 + t * 1.15 * dir
        const rad = (189 + 25 * sin(i * 3.11)) * burst
        const x = cos(a) * rad,
          y = sin(a) * rad
        const k = 1 - rise(t, 0.58, 0.24)
        if (i % 3 === 1) redPetal(g, x, y, (14 + 6 * cos(i)) * k, a + t * 8, 0.78)
        else if (i % 3 === 2) fragment(g, x, y, 13 * k, a * 2 - t * 6, i)
        else if (k > 0) sparkle(g, x, y, k * (5 + 4 * sin(t * 16 + i)), a)
      }
    }
  }
  g.restore()
}
