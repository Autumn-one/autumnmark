import { ease, turn, unit, type Pen } from '../arcs/ink'

const { sin, cos } = Math
export const gold = '#ffbd52',
  ivory = '#fff7ce',
  blue = '#55caff',
  green = '#89ffca',
  red = '#ff5930',
  violet = '#b883ff'

export function seeded(index: number) {
  const value = sin(index * 379.217 + 13.003) * 14071.938
  return value - Math.floor(value)
}

export function brush(c: Pen, t: number) {
  const span = (a: number, b: number) => unit((t - a) / (b - a))
  const life = (a: number, b: number, d = 0.14) => span(a, a + d) * (1 - span(b - d, b))
  const phase = t * turn
  function layer(k: number, f: () => void) {
    if (k <= 0) return
    c.save()
    c.globalAlpha *= unit(k)
    f()
    c.restore()
  }
  function disc(x: number, y: number, s: number, col: string, alpha = 1) {
    if (s < 0.01) return
    layer(alpha, () => {
      const grad = c.createRadialGradient(x, y, 0, x, y, s)
      grad.addColorStop(0, col)
      grad.addColorStop(0.23, col + '80')
      grad.addColorStop(0.64, col + '23')
      grad.addColorStop(1, col + '00')
      c.fillStyle = grad
      c.fillRect(x - s, y - s, s * 2, s * 2)
    })
  }
  function mark(x: number, y: number, s: number, col: string, alpha = 1) {
    if (s <= 0) return
    layer(alpha, () => {
      c.fillStyle = col
      c.beginPath()
      c.moveTo(x - s * 0.78, y)
      c.lineTo(x - s * 0.12, y - s * 0.12)
      c.lineTo(x, y - s * 1.3)
      c.lineTo(x + s * 0.12, y - s * 0.12)
      c.lineTo(x + s * 0.78, y)
      c.lineTo(x + s * 0.1, y + s * 0.1)
      c.lineTo(x, y + s * 1.3)
      c.lineTo(x - s * 0.1, y + s * 0.1)
      c.closePath()
      c.fill()
    })
  }
  function line(x: number, y: number, u: number, v: number, weight: number, color: string, a = 1) {
    if (weight <= 0) return
    layer(a, () => {
      c.lineWidth = weight
      c.strokeStyle = color
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
    })
  }
  function ring(
    x: number,
    y: number,
    s: number,
    ratio: number,
    col: string,
    a = 1,
    weight = 1,
    start = 0,
    len = turn,
    angle = 0
  ) {
    if (s <= 0.1 || weight <= 0) return
    layer(a, () => {
      c.lineWidth = weight
      c.strokeStyle = col
      c.beginPath()
      c.ellipse(x, y, s, s * ratio, angle, start, start + len)
      c.stroke()
    })
  }
  function ray(x: number, y: number, len: number, angle: number, col: string, k: number) {
    layer(k, () => {
      c.translate(x, y)
      c.rotate(angle)
      const grad = c.createLinearGradient(-len / 2, 0, len / 2, 0)
      grad.addColorStop(0, col + '00')
      grad.addColorStop(0.43, col)
      grad.addColorStop(0.51, ivory)
      grad.addColorStop(1, col + '00')
      for (let i = 0; i < 4; i++) {
        c.fillStyle = grad
        c.globalAlpha *= i === 1 ? 0.22 : 0.86
        c.fillRect(-len / 2, -(1.05 + i * i * 1.45), len, 2.1 + i * i * 2.9)
      }
      disc(0, 0, 48, col, 0.62)
      mark(0, 0, 19, ivory)
    })
  }
  function dust(
    p: number,
    count: number,
    col: string,
    A: number,
    B: number,
    x = 0,
    y = 0,
    side = 1,
    gravity = 0,
    twist = 0
  ) {
    if (p <= 0 || p >= 1) return
    const q = ease(p * 0.78)
    for (let i = 0; i < count; i++) {
      const rad = i * 2.399 + twist * p,
        v = 0.4 + 0.85 * seeded(i + 7)
      const dx = cos(rad) * v * A,
        dy = sin(rad) * v * B * side
      const xx = x + q * dx,
        yy = y + q * dy + gravity * p * p
      const brightness = unit(sin(Math.PI * p) * 2) * (0.35 + 0.65 * seeded(i + 9))
      const d = 1 + 2 * seeded(i * 4)
      const cc = i % 5 === 0 ? ivory : col
      const len = (0.005 + 0.042 * seeded(i + 34)) * (1 - p)
      if (i % 11 === 0) mark(xx, yy, d * 3, cc, brightness)
      else line(xx, yy, xx - dx * len, yy - (dy + 2 * p * gravity) * len, d * 0.62, cc, brightness)
      if (i % 4 === 0) disc(xx, yy, d * 3, cc, 0.55 * brightness)
    }
  }
  function sigil(
    x: number,
    y: number,
    S: number,
    tilt: number,
    spin: number,
    A: number,
    col = gold,
    spokes = 40
  ) {
    layer(A, () => {
      c.translate(x, y)
      c.scale(1, tilt)
      c.rotate(spin)
      for (const f of [0.73, 0.79, 0.95, 1]) ring(0, 0, S * f, 1, col, 0.82, f === 1 ? 2.2 : 0.9)
      for (let i = 0; i < spokes; i++) {
        const a = (turn * i) / spokes,
          b = a + (turn / spokes) * 0.7
        line(
          cos(a) * S * 0.82,
          sin(a) * S * 0.82,
          cos(a) * S * 0.91,
          sin(a) * S * 0.91,
          1.5,
          col,
          0.8
        )
        if (i % 4 === 0) {
          mark(cos(a) * S, sin(a) * S, S * 0.067, ivory)
          ring(0, 0, S * 1.04, 1, col, 0.45, 1, a, b - a)
        } else {
          line(
            cos(a) * S * 0.85,
            sin(a) * S * 0.85,
            cos(b) * S * 0.92,
            sin(b) * S * 0.92,
            1,
            col,
            0.72
          )
        }
      }
    })
  }

  function shock(x: number, y: number, p: number, S: number, col: string, ratio = 0.17) {
    if (p <= 0 || p >= 1) return
    const s = S * (1 - (1 - p) ** 2)
    ring(x, y, s, ratio, col, (1 - p) ** 2, 6 * (1 - p) + 0.65)
    ring(x, y, s * 0.92, ratio, col, 1 - p, 0.9)
    for (let j = 0; j < 16; j++)
      ring(
        x,
        y,
        s * (0.82 + seeded(j) * 0.24),
        ratio,
        j % 3 === 0 ? ivory : col,
        1 - p,
        1.3,
        seeded(j + 8) * turn + p,
        0.05 + seeded(j + 3) * 0.5
      )
  }
  function bolt(
    x: number,
    y: number,
    xx: number,
    yy: number,
    seed: number,
    level: number,
    a: number
  ) {
    const k = seed + Math.floor(t * 18) * 773
    if (level === 0) {
      line(x, y, xx, yy, 6, violet, 0.18 * a)
      line(x, y, xx, yy, 1.55, '#efe4ff', a)
      return
    }
    const dx = xx - x,
      dy = yy - y,
      b = (seeded(k) - 0.5) * 0.55
    const u = x + dx * 0.51 + b * dy,
      v = y + dy * 0.51 - b * dx
    bolt(x, y, u, v, seed + 41, level - 1, a)
    bolt(u, v, xx, yy, seed + 125, level - 1, a)
    if (level === 3 && seeded(k + 3) > 0.3)
      bolt(u, v, u + dx * 0.26 - dy * 0.57, v + dx * 0.57 + dy * 0.26, seed + 251, 2, a * 0.7)
  }

  return { span, life, phase, layer, disc, mark, line, ring, ray, dust, sigil, shock, bolt }
}
