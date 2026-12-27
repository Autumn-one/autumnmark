import type { Pen } from '../arcs/ink'
import type { Vec } from './brush'
import {
  tau,
  clamp,
  out,
  step,
  pulse,
  fract,
  rand,
  xy,
  ink,
  cream,
  sparks,
  group,
  opacity,
  blend,
  poly,
  path,
  disk,
  radial,
  gradient,
  glow,
  shine,
  ribbon,
  curve,
  arc,
  embers,
  shock,
  stampGlyph,
  spinSeal,
  flare
} from './brush'

const { sin, cos, abs, pow, PI, atan2, floor } = Math
export function sand(c: Pen, t: number, spin = 1) {
  const r = 142 * out(t * 3.8) * (1 - 0.3 * step(0.75, 1, t))
  const a = spin * (1.3 * out(t * 1.8) + t * 0.58)
  glow(c, 0, 0, 282, '#ff9a14', 0.32)
  for (let i = 0; i < 6; i++) {
    const origin = (i * PI) / 3 + a
    const pts = curve(70, (f, j) =>
      xy(
        origin + spin * f * 2.16,
        r * (1 + (0.66 + 0.08 * sin(18 * f + i + t * 8)) * (1 - f) ** 2) + rand(i + j) * 3
      )
    )
    const col = gradient(c, ...pts[0], ...pts[pts.length - 1], [
      '#a75c1b00',
      '#cf8737',
      '#ffd777',
      '#fff1bf'
    ])
    ribbon(c, pts, 27, col, 1.34)
    for (let k = 1; k < 4; k++)
      arc(c, r * (1.04 + 0.1 * k), origin + k * 0.36, 1.2 * spin, 2.4, '#ffdf91', 1, 1.4)
    for (let k = 0; k < 106; k++) {
      const n = k * 7 + i,
        p = fract(rand(n) * 2 + t * (0.25 + rand(n + 2)))
      const radius = r * (0.94 + 0.72 * p * p) + (rand(n + 15) - 0.5) * 52
      const [x, y] = xy(origin - p * 2.35 * spin, radius)
      disk(
        c,
        x,
        y,
        rand(n + 24) ** 3 * 3.8 + 0.45,
        ['#fed076', '#855128', '#ffefa8', '#d5953e'][k % 4],
        0,
        rand(n + 32) * 1.8 + 0.45,
        origin - p * 2.35 * spin
      )
    }
  }
  opacity(c, out((t - 0.09) * 5), () => {
    disk(
      c,
      0,
      0,
      r,
      radial(c, 0, 0, r, [
        [0, '#502512ec'],
        [0.57, '#23182df2'],
        [1, '#170f19']
      ])
    )
    group(c, 0, 0, a * 0.54, r / 150, r / 150, () => {
      disk(c, 0, 0, 149, '#ffdc85', 4)
      disk(c, 0, 0, 139, '#c57827', 2)
      disk(c, 0, 0, 126, '#ffd083', 1.5)
      disk(c, 0, 0, 63, '#ffcc68', 3)
      disk(c, 0, 0, 54, '#c0771f', 1.25)
      for (let j = 0; j < 8; j++)
        group(c, 0, 0, (j * PI) / 4, 1, 1, () => {
          path(
            c,
            'M0 -141 Q-3 -115 -27 -107 Q-6 -105 0 -75 Q6 -104 27 -107 Q4 -116 0 -141Z',
            '#ffda86'
          )
          path(c, 'M0 -122L-6 -108L0 -94L6 -108Z', '#251728')
          path(c, 'M5 -70L21 -93L38 -89L49 -114L48 -78L31 -81L19 -62Z', '#d99034')
          disk(c, 38, -131, 3, '#fff0ac')
          disk(c, 47, -125, 1.6, '#fff0ac')
        })
    })
    stampGlyph(c, '封', 89, '#ffdc85')
    for (let i = 0; i < 8; i++) {
      const p = (i * PI) / 4 + a * 0.54
      group(c, 0, 0, p, r / 150, r / 150, () => {
        path(c, 'M-9 -155L-28 -175L-8 -171L0 -199L6 -168L31 -180L10 -155Z', '#1c1832')
        path(c, 'M-3 -153L0 -184L4 -156Z', '#ffbe55')
      })
    }
  })
  shock(c, (t - 0.28) * 1.65, 305, '#ffe089')
  if (t > 0.22) flare(c, (t - 0.22) * 9, 126, '#ffc66c')
  embers(c, t, 82, 302, ['#e28c29', '#ffe395', '#96451a'], 1, 31)
}
export function flame(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  time: number,
  k: number,
  palette: string[]
) {
  const [deep, mid, light, core] = palette
  group(c, x, y, 0, w, h, () => {
    const center = (f: number) =>
      (sin(f * 7 - time * 7 + k) * 0.32 + cos(f * 4 - time * 5 + k) * 0.19) * f
    const flameLine = (n: number) => curve(34, (f) => [center(f * n), -f * n])
    const width = (f: number) =>
      pow(1 - f, 0.79) * (0.68 + 0.56 * sin(f * PI * 1.5) + 0.16 * sin(f * 10 + time * 11))
    ribbon(c, flameLine(1), 0.8, deep, 0.27, width)
    ribbon(c, flameLine(0.89), 0.64, mid, 0.19, width)
    ribbon(c, flameLine(0.72), 0.43, light, 0.19, width)
    ribbon(c, flameLine(0.51), 0.27, core, 0.2, width)
  })
}
export const blues = ['#123cff', '#007aff', '#36e5ff', '#e6ffff']
export const reds = ['#be260e', '#ff5504', '#ffb100', '#fff4a2']
export function blue(c: Pen, t: number) {
  const p = out(t * 3.6)
  group(c, 0, 4, -0.24, 1, 1, () => {
    glow(c, 0, 0, 224, '#036fff', 0.47)
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1,
        pts = curve(84, (f) => {
          const a = 2.1 + f * 4.25 * p
          return [sign * (40 + 114 * sin(a) * (1 - 0.3 * f)), (88 + 77 * f) * cos(a) - 19]
        })
      ribbon(c, pts, 45, '#1944fe', 0.36)
      ribbon(c, pts, 26, '#009dff', 0.32)
      ribbon(c, pts, 10, '#80fafa', 0.36)
    }
    for (let i = 0; i < 3; i++) {
      const f = out((t - i * 0.045) * 5)
      if (!f) continue
      const pt = curve(45, (u) => [
        122 - 253 * u * f + (i - 1) * 28 - 35 * sin(u * f * PI),
        -135 + 271 * u * f + (i - 1) * 24
      ])
      ribbon(c, pt, 34, '#102480', 0.31)
      ribbon(c, pt, 23, '#005aff', 0.42)
      ribbon(c, pt, 14, '#00dcff', 0.28)
      ribbon(c, pt, 6, '#ecffff', 0.25)
      for (let j = 0; j < 7; j++) {
        const [x, y] = pt[6 + j * 5]
        const h = (33 + 66 * rand(i * 33 + j)) * (1 + 0.17 * sin(j + t * 14)) * p
        flame(c, x, y, h * 0.38, h, t + j / 5, i + j, blues)
      }
      if (f < 1) shine(c, ...pt[pt.length - 1], 23, '#d7fdff')
    }
  })
  embers(c, t, 110, 251, blues.slice(1), 0.87, -69)
  flare(c, t * 4, 138, '#4de8ff')
}
export function coral(c: Pen, t: number) {
  group(c, 0, 75, 0, 1, 1, () => {
    glow(c, 0, 0, 275, '#00b9e5', 0.46)
    for (let j = 0; j < 3; j++) shock(c, t * 1.18 - j * 0.19, 340 - j * 38, '#9ffff3', 0.26)
    for (const side of [-1, 1]) {
      group(c, 0, 0, 0, side, 1, () => {
        for (let j = 0; j < 3; j++) {
          const f = out((t - j * 0.055) * 3)
          const pts = curve(64, (u) => {
            const a = -0.57 + u * 4.75 * f
            return [
              111 + j * 19 + sin(a) * (128 - 78 * u) + sin(4 * u + t * 11) * 6,
              -61 + (104 - 80 * u) * cos(a) - j * 17 + 70 * (1 - f)
            ]
          })
          ribbon(c, pts, 60 - j * 9, ['#133e78', '#068caa', '#12cabf'][j], 0.34)
          ribbon(
            c,
            pts.map(([x, y], z) => [x + 8, y - 14 + sin(z * 0.29 + t * 15) * 4]),
            16,
            '#d8fff5',
            1.3
          )
          for (let q = 0; q < 9; q++) {
            const [x, y] = pts[31 + q * 3]
            group(c, x, y, q * 0.22 + 0.6 + t * 0.3, 1, 1, () => {
              const foamy = curve(28, (g) => [g * 29, -g * 36 + sin(g * 5) * 11])
              ribbon(c, foamy, 11 - q * 0.5, '#dffff8', 0.85)
              disk(c, 29, -47, 2 + rand(q) * 3, '#f8fff7')
            })
          }
          for (let q = 0; q < 38; q++) {
            const [x, y] = pts[28 + floor(rand(q) * 36)]
            disk(c, x + rand(q + 2) * 22, y - rand(q + 9) * 34 * t, rand(q + 13) * 4, '#dfffee')
          }
        }
      })
    }
    function branch(
      x: number,
      y: number,
      a: number,
      len: number,
      l: number,
      k: number,
      f: number
    ): void {
      if (f <= 0 || l < 1) return
      const pts = curve(18, (z) => [
        x + len * z * out(f) * cos(a) + 4 * sin(z * 5) * z,
        y + len * z * out(f) * sin(a)
      ])
      c.lineCap = 'round'
      poly(c, pts, '#651c3b', l * 4.3)
      poly(c, pts, '#ff6258', l * 3)
      poly(
        c,
        pts.map(([x, y]) => [x - 1.6, y]),
        '#ffbc80',
        l * 0.8
      )
      const end = pts[pts.length - 1]
      disk(c, ...end, l * 1.5, '#ffb588')
      for (const sign of [-1, 1])
        branch(
          ...end,
          a + sign * (0.19 + 0.49 * rand(k + sign)),
          len * (0.68 + 0.21 * rand(k + 5)),
          l - 1,
          k * 3 + sign,
          f - 0.58
        )
    }
    for (let j = -2; j <= 2; j++)
      branch(0, 0, -PI / 2 + 0.54 * j, 68 - abs(j) * 7, 5, 13 + j, t * 10 - 0.32 - abs(j) * 0.43)
    embers(c, t, 100, 282, ['#a1fffa', '#ffffff', '#35c7dd'], 0.6, 65)
  })
}
export function lava(c: Pen, t: number) {
  const f = out(t * 3.4)
  group(c, 0, 99, 0, 1, 1, () => {
    glow(c, 0, -63, 282, '#ff3a00', 0.65)
    for (let j = 0; j < 17; j++) {
      const a = (j * tau) / 17
      const pts = curve(13, (u, k) =>
        xy(a + (rand(k + j * 7) - 0.5) * 0.45, u * (198 + rand(j) * 161) * f, 0.32)
      )
      poly(c, pts, '#46100b', 10)
      poly(c, pts, '#ff4902', 6)
      poly(c, pts, '#ffff9f', 2)
    }
    for (let j = 0; j < 15; j++) {
      const k = j - 7,
        amp = 1 - abs(k) / 10
      group(c, k * 20, 0, k * 0.082, 1, 1, () => {
        const h = (214 + rand(j) * 129) * amp * f * (1 - 0.7 * step(0.53, 1, t))
        flame(c, 0, 0, 52 + rand(j * 3) * 47, h, t, j, reds)
      })
    }
    for (let j = 0; j < 74; j++) {
      const p = step(rand(j) * 0.25, 1, t),
        vel = rand(j * 4)
      const x = (rand(j + 45) - 0.5) * 603 * (p + 0.29),
        y = -(125 + vel * 261) * 4 * p * (1 - p) + 88 * p
      const r = (3 + rand(j * 5) ** 3 * 16) * pulse(p)
      if (!r) continue
      group(c, x, y, t * 6 + j, r, r, () => {
        const pts = curve(7, (f, k) => xy(f * tau, 0.7 + 0.5 * rand(k + j)))
        poly(c, pts, '#210e12')
        poly(c, pts.slice(0, 4), '#8c2a11')
        poly(c, pts.slice(2, 6), '#ff9d28', 0.18)
        poly(c, [pts[1], [0, 0.1], pts[4]], '#e4500d', 0.12)
      })
    }
    glow(c, 0, 0, 84, '#ffbd19', 0.85)
    shock(c, t, 347, '#ffd675', 0.23)
    flare(c, t * 2.9, 194, '#fc6902')
  })
  embers(c, t, 177, 335, sparks, 1, 84)
}
export function steam(c: Pen, t: number, dir = 1) {
  group(c, 0, 0, dir === 1 ? 0 : PI, 1, 1, () => {
    const y = 131 - 280 * out(t * 0.85)
    glow(c, 0, y, 230, '#aecafa', 0.44)
    for (let i = 0; i < 45; i++) {
      const x = (rand(i + 53) - 0.5) * 460,
        f = fract(rand(i) + t * 1.4)
      const top = y - 85 + f * 260
      poly(
        c,
        [
          [x - 1, top + 90],
          [x, top],
          [x + 1.5, top + 110]
        ],
        '#f3e8d895'
      )
    }
    for (let i = 0; i < 3; i++) {
      const p = t * 1.42 - i * 0.19
      group(c, 0, y + 16 + i * 67, 0, 1, 1, () => shock(c, p, 257, '#d5eeff', 0.22))
    }
    for (const k of [-1, 1])
      group(c, 0, y, 0, k, 1, () => {
        for (let i = 0; i < 10; i++) {
          const f = fract(rand(i + 31) + t * 0.85),
            r = 19 + 41 * f
          const x = 21 + f * (94 + rand(i) * 137),
            b = 8 + f * 196 + 22 * sin(i)
          opacity(c, pulse(f, 0.15, 0.65), () => {
            const flow = curve(45, (g) => [
              x * g + 34 * g * sin(g * 5 + i * 0.16),
              b * g * g + 16 * sin(g * 4 + i)
            ])
            ribbon(
              c,
              flow,
              r * 1.44,
              gradient(c, 0, 0, x, b, ['#fefeff', '#c3d4e9ce', '#b2bbcd85']),
              0.32
            )
            group(c, x, b, i * 0.46 + t * 1.7, r / 43, r / 43, () => {
              path(
                c,
                'M-61 17 Q-69 -17 -47 -22 Q-28 -67 8 -48 Q47 -56 49 -21 Q83 19 42 31 Q20 69 -10 38 Q-40 53 -61 17',
                gradient(c, 0, -43, 0, 45, ['#ecf6ff', '#bed1df', '#5e709886'])
              )
              path(
                c,
                'M-33 -10Q-40 -42 -1 -38Q26 -38 22 -15Q13 3 -1 -11Q12 -5 15 -19Q9 -31 -8 -28Q-27 -24 -33 -10',
                '#f9fcff'
              )
              path(c, 'M-50 16Q-30 3 -9 11Q16 28 54 11Q24 45 -11 21Q-29 12 -50 16', '#8296b6')
            })
          })
        }
        const main = curve(62, (f) => [6 + 241 * f * f, 8 + 337 * f - 74 * f * f + 8 * sin(f * 7)])
        ribbon(c, main, 28, gradient(c, 0, 0, 188, 238, ['#ffffff', '#f5dfab', '#faffff11']), 0.73)
        ribbon(c, main, 7, '#ffffed', 0.95)
      })
    for (const k of [-1, 1]) {
      group(c, k * 36, y, k * 0.09, 1, 1, () => {
        const width = 18 + 4 * sin(t * 5)
        poly(
          c,
          [
            [0, -98],
            [-width, 157],
            [0, 121],
            [width, 157]
          ],
          gradient(c, 0, -79, 0, 161, ['#ffbc3d', '#fffee3', '#dbf6ff', '#aee9ff00'])
        )
        glow(c, 0, -75, 54, '#e1f4ff', 0.64)
        shine(c, 0, -77, 14, '#fff6ce')
      })
    }
    embers(c, t, 77, 233, ['#f2bf67', '#daeeff', '#fffcda'], 0.95, 41)
  })
}
export function mist(c: Pen, t: number) {
  for (let j = 0; j < 50; j++) {
    const p = fract(j * 0.365 + t * 0.69),
      d = sin(j * 2.79)
    glow(
      c,
      d * (80 + 155 * p),
      92 - 241 * p + sin(j) * 39,
      39 + 90 * p,
      j % 3 ? '#9969ff' : '#52efcb',
      0.16 * sin(p * PI)
    )
  }
  for (let j = 23; j >= 0; j--) {
    const a = rand(j + 28) * tau
    const f = step(j === 0 ? 0 : rand(j) * 0.37, j === 0 ? 0.89 : 0.62 + rand(j + 8) * 0.4, t)
    if (f === 0 || f === 1) continue
    const r = (j === 0 ? 69 : 9 + rand(j * 5) ** 2 * 39) * out(f * 1.7)
    const x = j === 0 ? 0 : cos(a) * (90 + 104 * rand(j + 32)) + 18 * sin(j + t * 9)
    const y = 65 - f * 148 + (j === 0 ? 0 : sin(a) * 93)
    group(c, x, y, 0, r / 50, r / 50, () => {
      if (f > 0.73) {
        shock(c, (f - 0.73) / 0.27, 105, '#beffc0')
        embers(c, (f - 0.73) / 0.27, 19, 120, ['#bcfff4', '#d099ff', '#ffffff'])
        return
      }
      disk(
        c,
        0,
        0,
        50,
        radial(c, -6, 1, 56, [
          [0, '#380c5a52'],
          [0.6, '#794d9b74'],
          [0.82, '#b3a7efaf'],
          [0.9, '#f6deffcb'],
          [1, '#baefea66']
        ])
      )
      disk(
        c,
        0,
        0,
        50,
        gradient(c, -40, -40, 40, 40, ['#fffafc', '#c284ff', '#ff96db', '#6cfaff', '#efffe0']),
        1.8
      )
      arc(c, 42, 3.43, 1.65, 5.5, '#fffafe')
      arc(c, 45, 0.38, 1.55, 4, '#90fff1')
      disk(c, -16, -28, 7, '#fff3ff', 0, 3, -0.4)
      shine(c, 32, 32, 8, '#ffffcc')
      disk(c, -29, -19, 2.4, 'white')
    })
  }
}
export function scales(c: Pen, t: number) {
  const pos = (p: number): Vec => [p * 600 - 300, sin(p * 6.1 + 0.4) * 88 - 13]
  const head = clamp(t * 1.56)
  blend(c, 'lighter', () => {
    for (let j = 0; j < 6; j++) {
      const pts = curve(86, (u) => {
        const p = head - (1 - u) * 0.78,
          [x, y] = pos(p)
        return [x, y + sin(p * 6.3 + 1) * (j - 2.5) * 10 * (1 - u)]
      })
      ribbon(c, pts, 2.3, j % 2 ? '#cdc11f' : '#6d9c35', 0.65)
    }
    for (let i = 0; i < 246; i++) {
      const p = rand(i + 56) * 0.9 + 0.05,
        q = t * 1.56 - p
      if (q < 0 || q > 1.1) continue
      const [x, y] = pos(p)
      const k = (rand(i + 78) - 0.5) * 2,
        dx = x - 29 * q + sin(q * 6 + i) * q * 53,
        dy = y + k * (8 + q * 187) + 43 * q
      const size = (1 + 6 * rand(i) ** 3) * pulse(q, 0.04, 0.54)
      const col = ['#a9d756', '#ffc63d', '#fffbb7', '#54dabb'][i % 4]
      if (i % 9 === 0) shine(c, dx, dy, size * 1.95, col)
      else {
        if (i % 4 === 0) glow(c, dx, dy, 17, col, (0.4 * size) / 6)
        disk(c, dx, dy, size, col, 0, size * (0.1 + abs(sin(q * 14 + i)) * 0.45), i + t * 7)
      }
    }
  })
}
export function octopus(c: Pen, t: number, retract = false) {
  const p = retract ? 1 - t : t
  const f = 0.06 + 0.94 * out(p * 2.56)
  const gold = '#ffae79'
  glow(c, 0, 0, 262, '#cb264b', 0.38)
  group(c, 0, 0, 0, 1, 1, () => shock(c, p * 1.16, 250, '#da6348', 0.95))
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4 + p * 0.9
    group(c, 0, 0, a, 1, 1, () => {
      const pts = curve(72, (u) => {
        const q = u * f
        const r = j % 2 ? 220 : 184
        return [64 * q + r * (sin(q * 2.24) * 0.91), q * q * 147 + 29 * sin(q * 5 + t * 4) * q]
      })
      const w = (u: number) => pow(1 - u, 0.82) * (0.89 + 0.16 * sin(u * PI * 2))
      ribbon(c, pts, 65, '#c85b56', 0.19, w)
      ribbon(c, pts, 58, '#100c1b', 0.13, w)
      ribbon(
        c,
        pts.map(([x, y], i) => [x, y - w(i / 72) * 17]),
        7,
        '#753344',
        0.36,
        w
      )
      ribbon(
        c,
        pts.map(([x, y], i) => [x, y - w(i / 72) * 22]),
        1.8,
        '#ffa18b',
        0.2,
        w
      )
      for (let i = 15; i < 68; i += 5) {
        const [x, y] = pts[i],
          r = w(i / 72) * 9
        const a = atan2(pts[i + 1][1] - y, pts[i + 1][0] - x)
        disk(c, x, y + 1.24 * r, r, '#b76766', 0, r * 0.77, a)
        disk(c, x, y + 1.24 * r, r * 0.63, '#32182a', 0, r * 0.51, a)
        disk(c, x - r * 0.12, y + 1.54 * r, r * 0.38, '#fdc7a5', 0, 0.75, a)
      }
    })
  }
  for (let i = 0; i < 135; i++) {
    const a = rand(i) * tau,
      [x, y] = xy(a, (105 + rand(i + 130) * 164) * f),
      r = rand(i + 9) ** 3 * 8 + 0.43
    disk(c, x, y, r * 2, ink, 0, r, a)
    if (i % 3 === 0) disk(c, x - 1, y - 2, r * 0.35, '#ee8384')
  }
  disk(c, 0, 0, f * 88, '#100b17')
  opacity(c, out((p - 0.18) * 5), () => {
    group(c, 0, 0, 0, f, f, () => spinSeal(c, 80, -p * 0.44, gold, '#d24432', '墨'))
  })
}
export function charge(c: Pen, strength: number, time: number) {
  const s = clamp(strength)
  const radius = 20 + 73 * s ** 0.86 + sin(time * 21) * s * 1.7
  glow(c, 0, 0, radius * 3.35, '#5826e3', 0.64)
  for (let i = 0; i < 10; i++) {
    const sign = i % 2 ? 1 : -1,
      a = (i * tau) / 10 + time * sign * 0.52
    const pts = curve(46, (f, k) => {
      const r = radius + 8 + (1 - f) ** 2 * (100 + rand(i) * 151)
      return xy(a + sign * f * f * 0.88, r + 3 * sin(k * 3 + time * 24))
    })
    const shade = i % 5 === 0 ? '#ff87ba' : '#777aff'
    ribbon(
      c,
      pts,
      4 + s * 8,
      gradient(c, ...pts[0], ...pts[45], [shade + '00', shade + '62', shade]),
      0.54
    )
  }
  for (let i = 0; i < 150; i++) {
    const p = fract(rand(i + 42) + time * (0.49 + rand(i) * 0.46)),
      bright = i % 5 === 0
    const a = (i * tau) / 150 + time * 0.43 + p * p * 1.42
    const r = radius * 0.91 + (1 - p) * (151 + rand(i) * 137)
    const [x, y] = xy(a, r, 0.89)
    const w = (1.7 + rand(i + 4) ** 2 * 8) * sin(p * PI) ** 0.55
    const edge = bright ? '#ff79ab' : '#74baff'
    if (i % 4 === 0) glow(c, x, y, w * 3.4, edge, 0.51)
    disk(c, x, y, w + 1, edge)
    disk(c, x, y, w, bright ? '#fff8fa' : '#07051c')
    disk(c, x - w * 0.32, y - w * 0.46, w * 0.25, bright ? 'white' : '#546bea')
  }
  for (let j = 0; j < 3; j++) {
    group(c, 0, 0, -0.36 + j * 0.56, 1, 0.37 + j * 0.12, () => {
      arc(c, radius * 1.69, time * 4 + j * 2.4, 4.7, 6, j === 1 ? '#ff98b2' : '#a99bff')
      arc(c, radius * 1.85, -time * 3 + j, 3.1, 2, '#ecd4ff')
    })
  }
  disk(
    c,
    0,
    0,
    radius + 9,
    radial(c, 0, 0, radius + 9, [
      [0, ink],
      [0.71, '#190c47'],
      [0.9, '#dcbcff'],
      [0.96, '#a874fa'],
      [1, '#9957ff00']
    ])
  )
  disk(
    c,
    0,
    0,
    radius,
    radial(c, 4, -7, radius, [
      [0, '#030208'],
      [0.64, '#0e0620'],
      [0.82, '#221149'],
      [0.98, '#5430a7'],
      [1, '#bdb9ff']
    ])
  )
  for (let i = 0; i < 23; i++) {
    const a = rand(i) * tau + time * (1.45 + rand(i)),
      r = radius * (0.56 + rand(i + 38) * 0.44)
    arc(c, r, a, 0.5 + rand(i + 1) * 1.19, 0.6 + rand(i + 4) * 2, i % 3 ? '#9561ff66' : '#da7cff4d')
  }
  for (let j = 0; j < 7; j++) {
    const a = (j * tau) / 7 + time
    const pts = curve(18, (t, i) =>
      xy(
        a + t * 0.67,
        radius + rand(floor(time * 16) * 33 + i + j * 3) * (12 + 23 * s) * sin(t * PI)
      )
    )
    poly(c, pts, j % 2 ? '#f8c5ff' : '#b4ceff', 1.5)
  }
  shine(c, ...xy(2.42, radius), 13 + 9 * s, '#ffabff')
  shine(c, ...xy(-0.57, radius), 8 + 8 * s, '#a0f7ff')
  if (s >= 1) arc(c, radius + 15, time * 4, 5.95, 2.5, cream)
}
export function blast(c: Pen, t: number) {
  const p = out(t * 2.65)
  glow(c, 0, 0, 340, '#b03bff', 1 - t)
  for (let j = 0; j < 66; j++) {
    const a = j * 2.4 + 0.26 * sin(j)
    const r = (98 + rand(j) * 358) * p
    const p1 = xy(a, r * 0.13),
      p2 = xy(a, r)
    const w = 0.015 + rand(j * 2) * 0.04
    const col = j % 3 ? '#ffa838' : '#bc73ff'
    opacity(c, 1 - t, () =>
      poly(
        c,
        [p1, xy(a + w, r * 0.4), p2, xy(a - w, r * 0.4)],
        gradient(c, ...p1, ...p2, ['#fffbe1', col, col + '00'])
      )
    )
  }
  for (let j = 0; j < 4; j++) {
    group(c, 0, 0, j * 0.73, 1, 1, () =>
      shock(c, t * 1.52 - j * 0.12, 410 - j * 35, j % 2 ? '#b582ff' : '#ffbb6d', j === 0 ? 1 : 0.34)
    )
  }
  for (const side of [-1, 1]) {
    group(c, 0, 0, 0, side, 1, () => {
      for (let j = 0; j < 5; j++) {
        const arcpts = curve(60, (z, k) => {
          const a = sin(PI * z),
            d = sin(z * 12 + t * 6 + j * 3)
          return [z * (355 + j * 17) * p, (72 - j * 47) * a * p + d * 8 + rand(k + j) * 6]
        })
        ribbon(
          c,
          arcpts,
          16 + rand(j + 31) * 13,
          gradient(c, 0, 0, 371, 0, ['#fffe8d', '#ff6616', '#c72d0b00']),
          1.2
        )
        ribbon(c, arcpts, 4, cream, 0.95)
      }
      for (let j = 0; j < 24; j++) {
        const v = rand(j + 99),
          u = clamp(t * 1.4 - rand(j + 24) * 0.2)
        const x = (95 + rand(j + 45) * 334) * out(u),
          y = -v * 259 * sin(u * PI) + 138 * u
        const r = 3 + rand(j) * 13
        if (u > 0 && u < 1)
          group(c, x, y, u * 7 + j, r, r, () => {
            poly(
              c,
              [
                [-1, -1],
                [0.53, -0.8],
                [1, 0.65],
                [-0.1, 1],
                [-1, 0]
              ],
              '#211125'
            )
            poly(
              c,
              [
                [-1, -1],
                [0.53, -0.8],
                [-0.27, -0.24],
                [-1, 0]
              ],
              '#ff9629'
            )
            poly(
              c,
              [
                [-1, -1],
                [0.53, -0.8],
                [1, 0.65]
              ],
              cream,
              0.11
            )
          })
      }
    })
  }
  for (let j = 0; j < 11; j++) {
    const r = (1 - t) * 56
    const [x, y] = xy((j * tau) / 11, p * (64 + rand(j) * 38))
    glow(c, x, y, r * 1.88, '#ff4600', 0.84)
    disk(
      c,
      x,
      y,
      r,
      radial(c, x, y, r, [
        [0, '#fffac7'],
        [0.56, '#ffb72e'],
        [1, '#ff4a0a00']
      ])
    )
  }
  flare(c, t * 1.75, 312, '#ffdf7e')
  opacity(c, 1 - clamp(t * 1.55), () => disk(c, 0, 0, 94 * (1 - t), '#fff8d5'))
  embers(c, t, 206, 422, ['#fff2af', '#ff5e00', '#b891ff'], 0.88, 78)
}
export function drops(c: Pen, t: number) {
  for (let k = 0; k < 47; k++) {
    const [x, y] = xy(k * 2.41, (48 + rand(k) * 141) * out(t * 2.8), 0.74)
    const r = rand(k + 4) ** 4 * 13 + 1
    disk(c, x, y, r * 1.7, '#d65443', 0, r, k * 2.41)
    disk(c, x + 1, y + 2, r * 1.7, ink, 0, r, k * 2.41)
  }
  disk(c, 0, 0, 58 * out(t * 4), ink)
  group(c, 0, 0, -0.18, out(t * 4), out(t * 4), () => {
    c.strokeStyle = '#ed5944'
    c.lineWidth = 5
    c.strokeRect(-31, -31, 62, 62)
    stampGlyph(c, '墨', 50, '#ffc291')
  })
}
export function bind(c: Pen, t: number) {
  const spread = out(t * 3.3)
  for (const k of [-1, 1])
    group(c, 0, 0, 0, k, k, () => {
      const pts = curve(60, (u, i) => [
        -198 + 396 * u * spread,
        47 + 6 * sin(u * 7 + t * 8) + rand(i) * 2
      ])
      ribbon(c, pts, 18, '#eb932e', 1.4)
      ribbon(c, pts, 5, '#ffed99', 0.66)
      for (let i = 0; i < 140; i++) {
        const p = fract(rand(i) + t * 0.82)
        const x = -211 + p * 422,
          y = 42 + rand(i + 42) * 27 + 32 * sin(p * 13 + t * 6) * (1 - spread)
        disk(c, x, y, rand(i + 4) * 3 + 1, i % 2 ? cream : '#ffc048', 0, rand(i) * 2)
      }
      group(c, 198 * spread, 0, 0, 1, 1, () => {
        const shape =
          'M-29 -63L12 -63L30 -19L21 0L30 19L12 63L-29 63L-7 47L5 48L15 24L-1 0L15 -24L5 -48L-7 -47Z'
        path(c, shape, '#1a1831')
        path(c, shape, '#ffbf55', 3)
        shine(c, 16, 0, 22, '#ffaf40')
      })
    })
  opacity(c, out((t - 0.16) * 4), () => {
    disk(c, 0, 0, 63, '#251724')
    disk(c, 0, 0, 62, '#ffcb72', 4)
    disk(c, 0, 0, 55, '#ff9b3a', 1.5)
    stampGlyph(c, '缚', 85, '#ffdf85')
  })
}
