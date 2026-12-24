import { unit as sat, ease as out, turn as tau, type Pen } from '../arcs/ink'
import {
  inks,
  fire,
  gold,
  spot,
  halo,
  line,
  poly,
  flash,
  burst,
  ray,
  lightning,
  ribbon,
  silk,
  ramp,
  smooth,
  rand,
  type Curve
} from './brush'
import { fog, paintHand } from './textures'

const { sin, cos, pow, max, min, abs, exp, floor, PI: pi } = Math
export function coil(c: Pen, t: number, power: number) {
  const p = sat(power),
    q = t * 5.8
  c.save()
  c.rotate(-0.28)
  for (let i = 0; i < 2; i++) {
    c.save()
    c.rotate(i * pi)
    const pal = i ? gold : fire
    const wave = sin(q + i * 0.87)
    const w = 118 + 15 * wave - p * 31
    const h = 41 + 16 * p + 10 * cos(q * 0.65)
    fog(c, w * 0.45, -12, 173, 80, 0.4 + 0.33 * p, -0.12, i === 1)
    const stream = silk(w + 36, -32 + 28 * wave, w * 0.55, 48 + wave * 6, w * 0.28, -h * 1.65, 0, 0)
    ribbon(
      c,
      stream,
      (k) => (4 + p * 9) * sin(pi * k) ** 0.7 * (0.83 + 0.24 * sin(k * 9 - q)),
      pal,
      51 + i
    )
    const loop = silk(-w * 0.26, -h, w * 1.22, -h * 1.36, w * 0.86, h * 0.76, 1, 2)
    ribbon(
      c,
      loop,
      (k) => (3.1 + p * 2) * sin(pi * k),
      [pal[1], pal[2], pal[3], pal[4]],
      721 + i,
      0.92,
      0.75
    )
    for (let j = 0; j < 17; j++) {
      const bend = sin(0.75 * j + q * 0.68)
      const f = silk(
        w + 9 * j * 0.25,
        -58 + 6 * j + 20 * wave,
        w * 0.31,
        42 + bend * 56,
        w * 0.28,
        -h * 1.86 + bend * 48,
        0,
        0
      )
      const path = []
      for (let k = 0; k <= 38; k++) path.push(f(k / 38))
      line(
        c,
        path,
        j % 3 === 0 ? '#fff3a9' : pal[2 + (j % 3)],
        j % 4 === 0 ? 1.25 : 0.53,
        0.55 + 0.24 * bend
      )
      const progress = (j * 0.38197 + t * 0.82) % 1
      const [x, y] = f(progress)
      spot(c, x, y, j % 3 === 0 ? 1.7 : 0.84, pal[2], 0.8)
      if (j % 4 === 0) flash(c, x, y, 5)
    }
    if (p > 0.54) {
      c.globalAlpha *= smooth(0.54, 0.87, p)
      lightning(c, 0, 0, w * 0.82, -h * 0.48, 1.3, 95 + i + floor(6 * t), 1, pal)
    }
    c.restore()
  }
  for (let i = 0; i < 78; i++) {
    const r = (1 - ((i * 0.61803 + t * 0.76) % 1)) ** 1.6 * 127
    const a = i * 3.12 + t * 2
    const x = r * cos(a),
      y = r * sin(a) * 0.64
    const w = 0.38 + sin(i * 23) ** 8 * 1.65
    line(
      c,
      [
        [x, y],
        [x * 0.93, y * 0.93]
      ],
      i % 2 ? '#ec962a' : '#aa1510',
      w,
      0.66 * (1 - r / 127)
    )
  }
  const pulse = 1 + 0.048 * cos(t * 15)
  const R = (6 + 12 * p) * pulse
  halo(c, 0, 0, 58, '#f84609', 0.95)
  halo(c, 0, 0, R * 1.7, '#ffb823', 1, 1, 0, 'lighter')
  spot(c, 0, 0, R, '#9d2215')
  halo(c, -2, -2, R * 1.11, '#ff7a10', 1)
  for (let i = 0; i < 4; i++) {
    const path = []
    for (let k = 0; k <= 32; k++) {
      const a = t * 3 + i * 1.57 + k * 0.088
      const rad = R * (0.44 + 0.019 * k + 0.09 * sin(a * 4 + i))
      path.push([rad * cos(a), rad * sin(a)])
    }
    line(c, path, i % 2 ? '#fff4a2' : '#ffb418', 1.4)
  }
  if (p > 0.62) {
    c.save()
    c.globalAlpha *= smooth(0.62, 0.9, p)
    for (let j = 0; j < 4; j++) {
      const a = 1.18 + j * 1.55
      const l = (52 + 17 * sin(t * 4 + j)) * p
      lightning(
        c,
        0,
        0,
        l * cos(a),
        l * sin(a),
        1.65,
        41 + 7 * j + floor(8 * t),
        1,
        j % 2 ? gold : fire,
        0.237
      )
    }
    c.restore()
  }
  flash(c, 0, 0, 35 + 25 * p + 1.3 * sin(q))
  c.restore()
}
export function strike(c: Pen, t: number, small = false) {
  const shot = out(ramp(0.03, 0.39, t)),
    s = smooth(0.36, 0.99, t)
  const wave = out(t * 2.7)
  const spin = -0.92 - 0.09 * shot
  c.save()

  if (!small) {
    c.save()
    c.globalAlpha *= 1 - s
    fog(c, 0, -6, 268 * wave, 186 * wave, 0.83, spin)
    fog(c, 35, -19, 168 * wave, 110 * wave, 0.72, 0.8)
    fog(c, -31, 18, 193 * wave, 70, 0.5, 0.21, true)
    c.rotate(spin)
    const cut = silk(-130 * shot, 6, -32, 7, 40, -12, 163 * shot, -4)
    const aperture = sin(pi * min(1, t * 1.12)) ** 0.6
    for (const side of [-1, 1]) {
      const a = rand(side + 581)
      for (let k = 0; k < 21; k++) {
        const start = a() * 160 - 80
        const d = (1 - abs(start) / 86) * aperture
        const y = side * (22 + a() * 49) * d
        const x = start + side * a() * 44 * d
        const size = (5 + a() * 18) * d
        const fragment: number[][] = [
          [x - size, y * 1.11],
          [x, y - side * size * 0.35],
          [x + size * 0.71, y + side * size],
          [x + 0.25 * size, y + 0.32 * size * side]
        ]
        poly(c, fragment, inks[k % 3], 0.68)
        line(c, fragment.slice(0, 3), k % 2 ? '#df801d' : '#ffd37a', 0.95, 0.95)
      }
    }
    ribbon(
      c,
      cut,
      (k) => 29 * sin(k * pi) ** 2 * (0.93 + 0.07 * sin(k * 16)),
      ['#18263a', '#080e24', '#3b1c27', '#73141c'],
      58
    )
    for (const side of [-1, 1]) {
      const n = rand(side === 1 ? 88 : 94)
      for (let i = 0; i < 4; i++) {
        const a = i * 45 - 72
        const end = a + (n() - 0.25) * 98
        const height = side * (47 + n() * 61) * wave
        lightning(
          c,
          a,
          0,
          end,
          height,
          1 + n() * 2,
          131 + i + 12 * side,
          1,
          i % 2 === 0 ? gold : fire,
          0.185
        )
      }
    }
    c.restore()
    burst(c, t * 1.19, 105, 169, 58, spin + pi / 2, 2.4, gold, 1, true)
    burst(c, t * 1.19, 72, 146, 68, spin - pi / 2, 2.55, fire, 1, true)
  } else {
    halo(c, 0, 0, 96, '#ec310b', 0.4)
    burst(c, t, 68, 128, 51, 0.05, tau, fire, 0.72)
  }
  c.rotate(small ? -0.45 : spin)
  const l = small ? 118 : 164
  const head = l * (shot - s * 0.32),
    tail = l * (-0.86 + s * 0.9)
  c.globalAlpha *= 1 - smooth(0.46, 0.96, t)
  const f = silk(tail, 10, -31, -8, 23, 1, head, -5)
  const width = (small ? 7 : 11) * (1 - 0.57 * s)
  ribbon(c, f, (k) => width * pow(sin(k * pi), 1.3), fire, 819)
  halo(c, 0, 0, 140, '#ff4305', 0.84, 0.135)
  if (small) {
    lightning(c, tail, 11, head, -8, 5.4, 81 + floor(t * 7), 2, fire, 0.135)
    lightning(c, 0, 0, -72, 49, 2.7, 51 + floor(t * 5), 1, fire, 0.22)
    lightning(c, 8, 0, 82, -57, 2.6, 112 + floor(t * 6), 1, fire, 0.19)
  }
  if (!small) {
    poly(
      c,
      [
        [tail, 10],
        [1, -7],
        [head, -6],
        [4, 6]
      ],
      '#ff3924',
      0.87
    )
    poly(
      c,
      [
        [tail, 10],
        [0, -3],
        [head, -6],
        [0, 4]
      ],
      '#fff9c9',
      1
    )
    lightning(c, -83, 9, head - 15, -7, 2.25, 180 + floor(5 * t), 1, gold, 0.032)
    for (let k = 0; k < 6; k++) {
      const a = pow(k / 5, 2) * 25 + 8
      const ix = -117 + k * 6 + 124 * pow(t, 2.2)
      line(
        c,
        [
          [ix, a],
          [head * (0.68 + 0.21 * sin(k)), a - 15]
        ],
        k % 2 ? '#ff7027' : '#c22717',
        0.65,
        0.73
      )
    }
  }
  burst(c, t * 1.3, 65, 154, 892, pi, 0.51, fire, 0.88)
  flash(c, 5, 0, small ? 48 : 51 + 61 * exp(-6 * abs(t - 0.23)), 1.1)
  c.restore()
}
export function samsara(c: Pen, t: number, spin = 1) {
  const draw = out(ramp(0, 0.6, t))
  const ash = smooth(0.59, 1, t)
  const growth = 0.74 + 0.26 * draw + 0.1 * ash
  const a = spin * (0.35 + 2.5 * t)
  c.save()
  c.scale(growth, growth)
  c.scale(spin, 1)
  c.rotate(a * spin)
  for (let side = 0; side < 2; side++) {
    c.save()
    c.rotate(side * pi)
    const palette = side
      ? ['#753614', '#bc5912', '#ee9424', '#ffd963', '#fff7be']
      : ['#070f1f', '#152238', '#263a51', '#3e4c5d', '#d3a24a']
    const n = rand(168 + side)
    const sweep = pi * 0.995 * draw
    function arc(u: number, d = 0, shift = 0): [number, number] {
      const angle = -1.26 + sweep * u + shift
      const r = 122 - 44 * pow(max(u, 0), 2.5) + d + 1.6 * sin(9 * u + side)
      return [r * cos(angle), r * sin(angle)]
    }
    fog(c, 91, 12, 106, 204, 0.46 * draw, 0.21, side === 1)
    c.save()
    c.globalAlpha *= smooth(0.99, 0.68, t)
    ribbon(
      c,
      arc,
      (u) => (6 + 27 * u) * sin(pi * u) ** 0.62 * (0.93 + 0.07 * cos(33 * u)),
      palette,
      1031 + side,
      0.98,
      1.35
    )
    for (let j = 0; j < 42; j++) {
      const dist = (n() - 0.5) * 64,
        delta = n() * 0.4 - 0.15
      const path = []
      const stop = 41 + n() * 13
      const start = floor(n() * 29)
      for (let k = start; k < stop; k++) {
        const u = k / 54
        path.push(arc(u, dist * (0.64 + 0.44 * sin(u * 7 + j)) + 1.5 * sin(u * 14 + j), delta))
      }
      const color = j % 4 === 1 ? '#ffdc86' : palette[j % palette.length]
      line(c, path, color, 0.32 + n() ** 3 * 1.6, 0.49 + n() * 0.47)
    }
    const inner: Curve = (u) => arc(u, -27 * u - 6, -0.28)
    ribbon(
      c,
      inner,
      (u) => 5 * sin(pi * u),
      [palette[1], palette[2], palette[1], palette[4]],
      998,
      0.93,
      0.62
    )
    const [x, y] = arc(0.93)
    flash(c, x, y, side ? 27 : 18, 1.27)
    c.restore()
    for (let j = 0; j < 182; j++) {
      const u = (n() + t * 0.28) % 1
      const pos = arc(u, (n() - 0.5) * (32 + 60 * n()) - ash * n() * 53, 0.24 * n() - ash * n())
      const radius = 0.35 + pow(n(), 4) * 2.27
      const [x, y] = pos
      c.save()
      c.translate(x, y)
      c.rotate(u * pi + 0.65 + t * 2 + ash * j)
      const col = palette[floor(n() * 5)]
      if (j % 11 === 0) {
        c.scale(radius * 1.4, radius * 1.4)
        c.fillStyle = side ? '#ba351d' : '#c99948'
        c.beginPath()
        c.moveTo(0, -3.8)
        c.bezierCurveTo(-3.8, -1.5, -1, 2.5, 0, 3.6)
        c.bezierCurveTo(2.8, 0.2, 2.35, -1.2, 0, -3.8)
        c.fill()
      } else {
        if (side && j % 5 === 0) halo(c, 0, 0, radius * 4, '#ffba32', 0.7)
        spot(c, 0, 0, radius, col, 0.89)
      }
      c.restore()
    }
    c.restore()
  }
  c.restore()
  c.save()
  const reveal = smooth(0.29, 0.48, t) * smooth(0.88, 0.63, t)

  c.globalAlpha *= reveal
  c.scale(0.88 + 0.12 * reveal, 0.88 + 0.12 * reveal)
  halo(c, 0, 0, 73, '#fff9e6', 0.89)
  c.fillStyle = '#ae2417'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '104px "Xianni Brush", KaiTi, serif'
  c.rotate(-0.1)
  c.fillText('逆', 0, 5)
  flash(c, 34, 26, 17, -0.23)

  c.restore()
}
export function heaven(c: Pen, t: number) {
  const fall = smooth(0.045, 0.406, t)
  const scatter = smooth(0.54, 0.97, t)
  const impact = ramp(0.375, 0.98, t)
  const clash = out(ramp(0.345, 0.49, t))
  const lift = -49 * (1 - fall) - 14 * scatter + 3 * sin(12 * impact) * exp(-5 * impact)
  const drift = t * 24
  const force = exp(-7 * abs(t - 0.432))
  const radius = 0.85 + 0.15 * fall
  c.save()
  c.translate(0, lift)
  c.scale(radius, radius)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4
    const x = (105 + 39 * scatter) * cos(a) + 12 * cos(a * 3 + t)
    const y = -61 + (48 + 22 * scatter) * sin(a) + drift * 0.24
    fog(c, x, y, 172 + 20 * sin(a), 102, 0.36 + 0.36 * fall, 0.15 * sin(a + t))
  }
  c.save()
  c.globalAlpha *= smooth(0, 0.24, t) * smooth(0.95, 0.63, t)
  paintHand(c)
  c.restore()
  const n = rand(3422)
  c.save()
  c.globalAlpha *= smooth(0.02, 0.23, t) * smooth(0.96, 0.52, t) * 0.8
  for (let j = 0; j < 15; j++) {
    const a = j * 1.64 + 1.12 * t
    const f: Curve = (k) => [
      2 + (116 - j * 2) * cos(a + k * 1.5),
      -99 + (29 - j * 0.78) * sin(a + k * 1.5) + 0.9 * sin(k * 10 + j)
    ]
    const path = []
    for (let k = 0; k < 36; k++) path.push(f(k / 36))
    ray(c, path, ['#ffc451', '#f3a23e', '#fff9b4'][j % 3], n() * 1.85, 0.41 + n() * 0.43)
    const [x, y] = f(0.87)
    spot(c, x, y, n() + 0.45, '#ffe9ae')
  }
  c.restore()
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.globalAlpha *= smooth(0.12, 0.32, t) * smooth(0.83, 0.63, t)
    const j = floor(t * 9) + side * 12
    lightning(
      c,
      87,
      -57,
      153,
      -94 + 17 * sin(j),
      1.2,
      j + 41,
      1,
      side > 0 ? fire : ['#10255b', '#1162b2', '#1596ff', '#82d9ff', '#e6fdff']
    )
    lightning(c, 78, -27, 164, 6 - 13 * cos(j), 1.05, j + 74, 1, gold)
    c.restore()
  }
  c.restore()
  const y = lift - 3
  halo(c, 0, y, 66, '#ff9915', 0.71, 1, 0, 'screen')
  c.save()
  c.translate(0, y)
  c.rotate(-0.24)
  for (let i = 0; i < 17; i++) {
    const a = i * 2.01 + t * (i % 2 ? 5 : -4.5)
    const r = 27 + 25 * fall + n() * 25
    const path = []
    for (let k = 0; k < 27; k++) {
      const b = a + k * 0.073
      path.push([r * cos(b), r * 0.37 * sin(b)])
    }
    line(c, path, i % 3 === 0 ? '#fff09c' : '#ffb436', n() * 0.97 + 0.24, 0.58)
  }
  c.restore()
  if (t > 0.34) {
    c.save()
    c.globalAlpha *= smooth(0.9, 0.55, t)
    const f = silk(
      -81 + scatter * 77,
      118 - scatter * 96,
      -34,
      44,
      1,
      41,
      10 + 24 * clash,
      72 - clash * 149
    )
    c.globalAlpha *= smooth(0.34, 0.417, t)
    ribbon(c, f, (k) => (5 + 4 * force) * sin(pi * k), fire, 400, 0.96, 0.91)
    const tail = -86 + scatter * 49
    const heel = 119 - scatter * 75
    fog(c, -38, 57, 118, 45, 0.51, -0.96, true)
    for (let k = 0; k < 3; k++) {
      const drift = 4 * sin(t * 17 + k * 2)
      const end = 47 - clash * (90 + 20 * k)
      lightning(
        c,
        tail + drift + k * 8,
        heel - k * 4,
        16 + k * 10 + drift,
        end,
        k === 1 ? 4.3 : 1.73,
        7451 + k + floor(9 * t),
        1,
        fire,
        0.135
      )
    }
    lightning(c, -29, 48, -94, 61, 2.23, 575 + floor(10 * t), 1, fire, 0.192)
    lightning(c, -29, 48, -15, 111, 1.92, 881 + floor(12 * t), 1, fire, 0.228)
    burst(c, impact * 1.93, 95, 164, 30, 2.21, 0.65, fire, 0.92)
    c.restore()
    c.save()
    c.translate(0, -2)
    burst(c, impact * 1.42, 155, 186, 108, 0, tau, gold, 0.62, true)
    burst(c, impact * 1.37, 69, 150, 809, -0.85, 1.5, fire, 0.93)
    c.rotate(-0.13)
    c.globalAlpha *= smooth(0.68, 0.28, impact) * smooth(0, 0.11, impact)
    const R = 159 * out(impact * 2.7)
    for (let j = 0; j < 6; j++) {
      const d = R - j * 3.8,
        a = j * 0.38 + impact * 2.3 + floor(j / 3) * pi
      const fn: Curve = (u) => [d * cos(a + 1.88 * u), 0.21 * d * sin(a + 1.88 * u) + j * 1.4]
      ribbon(c, fn, (u) => (2.8 - 1.7 * impact) * sin(pi * u), gold, 271 + j, 0.89, 0.44)
    }
    c.restore()
  }
  flash(c, 0, y, 25 + 80 * force, -0.14)
  halo(c, 1, y, 46 + 60 * force, '#ffb71e', force * 0.63, 1, 0, 'lighter')
}
