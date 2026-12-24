import { ease, unit as clamp, turn as tau, type Pen } from '../arcs/ink'
import { generator, deep, path, place, line, dot, gradient } from './ink'

const { sin, cos, sqrt, max } = Math

export function blade(
  g: Pen,
  x: number,
  y: number,
  length: number,
  angle: number,
  width: number,
  flip = 1
) {
  place(g, x, y, angle, length / 102, width * flip, () => {
    const contour = new Path2D('M0 0Q36 -35 86 -9L102 -7C77 -2 63 21 30 13Q12 10 0 0Z')
    path(
      g,
      contour,
      gradient(g, 0, 0, 94, -8, '#091e1c', '#123d34', '#467363', '#102f26'),
      deep,
      0.7
    )
    g.clip(contour)
    path(g, 'M0 0C32 0 66 -1 102 -7L95 15H0Z', '#011f23ab')
    path(g, 'M12 -6Q49 -25 84 -9Q43 -19 12 -6Z', '#b0c5a179')
    for (let i = 0; i < 9; i++) {
      const u = i * 8 + 9
      line(
        g,
        'M' + u + ' ' + -u * u * 0.00068 + 'q14 -6 16 -17m-16 17q11 4 14 16',
        '#aec2a555',
        0.75
      )
    }
    path(g, 'M-1 1Q57 0 102 -7Q49 1 0 2Z', '#c7b87a')
  })
}

export function redPetal(g: Pen, x: number, y: number, size: number, a: number, fold = 1) {
  place(g, x, y, a, size / 24, (size / 24) * fold, () => {
    path(
      g,
      'M-12 2C-6 -1 -8 -8 -2 -9C4 -11 5 -8 7 -9Q15 -7 11 0Q7 10 -12 2Z',
      gradient(g, -8, 2, 10, -5, '#801b18', '#b42a24', '#e45132', '#ff8660'),
      '#7c261b',
      0.42
    )
    path(g, 'M-12 2Q-2 2 4 -5C0 -1 5 0 12 -3Q10 8 -12 2Z', '#931e1cd6')
    path(g, 'M-10 2Q-3 2 10 -1Q4 4 -10 2Z', '#f78454')
    line(g, 'M-9 1Q-2 -1 -1 -7M-6 0Q4 -2 5 -6', '#ffca8670', 0.65)
  })
}

const petalArt = [
  'M0 2C-12 -4 -42 -19 -39 -46C-38 -54 -36 -58 -30 -59Q-27 -72 -12 -73Q-2 -78 7 -73C16 -75 23 -73 28 -65C46 -58 39 -41 33 -29Q26 -13 0 2Z',
  'M-1 4C-9 -9 -34 -15 -39 -41Q-46 -59 -31 -62C-27 -68 -28 -72 -19 -71C-7 -76 0 -68 8 -72Q22 -76 26 -66Q42 -64 39 -48C34 -22 16 -13 -1 4Z',
  'M3 2C-20 -9 -30 -18 -35 -39C-41 -63 -32 -63 -26 -64Q-19 -75 -11 -71Q-6 -68 1 -74Q13 -80 21 -67C39 -68 45 -46 31 -31C16 -18 15 -8 3 2Z'
]

function corolla(g: Pen, i: number, tier: number) {
  const r = generator(2031 + i * 119 + tier * 392)
  const p = new Path2D(petalArt[i % 3])
  const palette = ['#fa7453', '#df432a', '#ef5941', '#f86c4e', '#d74b34']
  path(
    g,
    p,
    gradient(g, -7, 0, 9, -76, '#520c12', '#81131b', '#bc3023', palette[(i + 2 * tier) % 5]),
    '#86221c',
    0.8
  )
  g.save()
  g.clip(p)
  path(g, 'M-6 1C-18 -26 -37 -44 -32 -66Q-24 -52 -13 -57C-19 -36 -3 -27 -6 1Z', '#61081651')
  path(g, 'M22 -71C12 -67 18 -34 -1 -5Q28 -39 30 -67Z', '#63061938')
  path(g, 'M-25 -62C-7 -64 -3 -48 0 -37C-10 -55 -25 -44 -25 -62Z', '#ffbd782f')
  for (let k = 0; k < 12; k++) {
    const u = (r() - 0.5) * 81
    const v = r() * 3
    line(
      g,
      'M' + u * 0.11 + ' -8 Q' + (u * 0.77 + v) + ' -37 ' + u + ' ' + (-63 - r() * 20),
      k % 4 ? '#ffcca72b' : '#60091233',
      r() * 0.63 + 0.15
    )
  }
  path(
    g,
    'M-47 -53Q-32 -58 -23 -64C-8 -69 2 -61 14 -64Q28 -69 42 -48V-80H-45Z',
    gradient(g, 0, -52, 0, -74, '#97101c46', '#f5745269', '#ffcea486')
  )
  line(g, p, '#ffa27b', 1.7)
  g.restore()
  if ((i + tier) % 3 === 0) {
    path(
      g,
      'M-32 -58C-22 -79 -11 -65 3 -67C15 -70 23 -73 32 -59C17 -65 2 -49 -13 -56Q-27 -62 -32 -58Z',
      gradient(g, 1, -73, 3, -56, '#ed5336', '#ffe2b1', '#d23324'),
      '#921815',
      0.53
    )
  }
}

export function camellia(g: Pen, x: number, y: number, s: number, a: number, open = 1, drift = 0) {
  const r = generator(151)
  place(g, x, y, a, s, s * 0.9, () => {
    for (let k = 0; k < 3; k++) {
      const count = [8, 7, 5][k]
      const unfold = ease((open - 0.105 * k) * 1.29)
      for (let j = 0; j < count; j++) {
        const angle = (j * tau) / count + 0.43 * k - 0.05 + r() * 0.25 - 0.49 * (1 - unfold)
        const size = (1.1 - 0.24 * k) * (0.85 + 0.17 * r()) * (0.16 + 0.84 * unfold)
        const off = drift * (3 - k) * (0.68 + 0.27 * sin(j * 4.79)) * 24
        const lean = angle + drift * (1.56 + cos(j * 1.93))
        place(
          g,
          (2 + off) * sin(angle),
          -(3 + off) * cos(angle),
          lean,
          size * (1.07 + 0.24 * r()) * (1 - 0.59 * drift),
          size,
          () => corolla(g, j, k),
          1 - drift * (1 - k * 0.32)
        )
      }
    }
    dot(g, 0, -2, 15, '#6d1614', 11)
    for (let i = 0; i < 36; i++) {
      const b = r() * tau,
        dist = 2 + sqrt(r()) * 16
      const X = cos(b) * dist + 2,
        Y = sin(b) * dist * 0.7 - 6
      line(
        g,
        'M' + X * 0.38 + ' 5Q' + X * 0.48 + ' ' + (Y + 2) + ' ' + X + ' ' + Y,
        i % 2 ? '#fac558' : '#eda230',
        1.12
      )
      dot(g, X, Y, 1.2 + r() * 0.65, i % 3 ? '#ffd872' : '#fff2af', 0.78 + r() * 0.61, b)
    }
  })
}

export function falling(g: Pen, list: number[][], progress: number, spin = 0) {
  list.forEach(([x, y, size, tilt, fold], i) => {
    const t = progress * (0.94 + 0.05 * sin(i))
    const a = spin * (t - 0.86)
    const u = t * x * cos(a) - y * t * sin(a),
      v = y * t * cos(a) + x * t * sin(a)
    const s = clamp(t * 3.9) * size
    redPetal(
      g,
      u,
      v + max(0, t - 0.86) ** 2 * 138,
      s,
      tilt + 2.9 * (t - 0.88),
      fold * (0.69 + 0.34 * cos(i + t * 8))
    )
  })
}
