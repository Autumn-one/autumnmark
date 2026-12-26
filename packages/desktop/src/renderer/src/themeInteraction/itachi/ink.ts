import type { Pen } from '../arcs/ink'

const { PI, sin, cos, min, max } = Math
export const tau = 2 * PI
export const clamp = (v: number) => min(1, max(0, v))
export const fade = (v: number, a = 0, b = 1) => clamp((v - a) / (b - a))
export const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
export const out = (v: number) => 1 - (1 - clamp(v)) ** 3
export const gate = (t: number, attack = 0.1, off = 0.65) =>
  smooth(t / attack) * smooth((1 - t) / (1 - off))
export const n = (a: number) => {
  const r = sin(a * 31.21 + 63.7) * 64846.261
  return r - Math.floor(r)
}
export const black = '#09070d'
export const ruby = '#ea0f29'
export const ivory = '#fff1db'
export const red = '#ff3b3d'

export function ink(c: Pen, W: number, H: number) {
  function place(x: number, y: number, a: number, s: number, opacity: number, fn: () => void) {
    if (opacity <= 0.001 || !s) return
    c.save()
    c.translate(x, y)
    if (a) c.rotate(a)
    c.scale(s, s)
    c.globalAlpha *= clamp(opacity)
    fn()
    c.restore()
  }
  function path(
    p: string | Path2D,
    fill: string | CanvasGradient | null,
    stroke?: string,
    width = 1
  ) {
    const q = typeof p === 'string' ? new Path2D(p) : p
    if (fill) {
      c.fillStyle = fill
      c.fill(q)
    }
    if (stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke(q)
    }
  }
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    color: string | CanvasGradient,
    lw = 1
  ) {
    c.strokeStyle = color
    c.lineWidth = lw
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.stroke()
  }
  function disk(x: number, y: number, r: number, color: string | CanvasGradient) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, max(0, r), 0, tau)
    c.fill()
  }
  function arc(
    x: number,
    y: number,
    r: number,
    a: number,
    b: number,
    color: string | CanvasGradient,
    lw = 1
  ) {
    c.strokeStyle = color
    c.lineWidth = lw
    c.beginPath()
    c.arc(x, y, max(0, r), a, b)
    c.stroke()
  }
  function stops(g: CanvasGradient, colors: string[]) {
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }
  function wash(x: number, y: number, r: number, colors: string[]) {
    return stops(c.createRadialGradient(x, y, 0, x, y, r), colors)
  }
  function light(x: number, y: number, r: number, h: number, col = red, alpha = 1) {
    if (r <= 0 || h <= 0 || alpha <= 0) return
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.globalCompositeOperation = 'lighter'
    c.translate(x, y)
    c.scale(r, h)
    c.fillStyle = wash(0, 0, 1, [col, col + '8a', col + '36', col + '0d', col + '00'])
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function veil(alpha: number, color = '#08050c') {
    c.save()
    c.globalAlpha *= clamp(alpha)
    c.fillStyle = color
    c.fillRect(0, 0, W, H)
    c.restore()
  }
  function flare(x: number, y: number, r: number, a = 0, color = red, strength = 1) {
    place(x, y, a, r / 120, strength, () => {
      light(0, 0, 150, 17, color, 0.76)
      light(0, 0, 164, 2.8, ivory, 0.95)
      light(0, 0, 20, 19, color, 0.87)
      light(0, 0, 2, 26, ivory, 0.6)
    })
  }
  function inkRays(
    x: number,
    y: number,
    rad: number,
    t: number,
    count: number,
    angle = 0,
    spread = tau,
    color = black
  ) {
    for (let i = 0; i < count; i++) {
      const a = angle + (n(i + 30) - 0.5) * spread
      const len = rad * (0.1 + n(i + 241) * 0.45)
      const r = rad * (0.5 + n(i + 341) * 0.5) * (0.4 + 0.82 * out(t))
      const w = rad * (0.003 + n(i + 372) * 0.032)
      const u = cos(a),
        v = sin(a)
      const q = new Path2D()
      q.moveTo(x + u * (r - len), y + v * (r - len))
      q.lineTo(x + u * r + v * w, y + v * r - u * w)
      q.lineTo(x + u * (r + w * 1.6), y + v * (r + w * 1.6))
      q.closePath()
      path(q, color)
      disk(x + u * (r + w * 3.4), y + v * (r + w * 3.4), w * 0.43, color)
    }
  }
  function sparks(
    x: number,
    y: number,
    r: number,
    t: number,
    count = 50,
    dir = 0,
    spread = tau,
    palette = [ivory, red, ruby]
  ) {
    if (t <= 0 || t > 1) return
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < count; i++) {
      const p = fade(t, n(i + 123) * 0.17, 0.65 + n(i + 5) * 0.35)
      if (p <= 0 || p >= 1) continue
      const a = dir + spread * (n(i + 328) - 0.5)
      const radius = r * (0.32 + 0.8 * n(i + 485)) * out(p)
      const tail = radius * (0.01 + 0.2 * n(i + 344)) * (1 - p)
      const X = x + cos(a) * radius,
        Y = y + sin(a) * radius + p * p * r * 0.11
      const color = palette[i % palette.length]
      const u = 1 + n(i + 26) * 2.4
      c.save()
      c.globalAlpha *= gate(p, 0.03, 0.37)
      line(X, Y, X - cos(a) * tail, Y - sin(a) * tail, color, u * 0.64)
      if (i % 4 === 0) light(X, Y, u * 3, u * 3, color, 0.48)
      c.restore()
    }
    c.restore()
  }
  const vane =
    'M-36 4Q-10 -11 26 -5L17 -2L31 -4Q43 -3 52 -8C47 -4 46 0 35 3L28 3L33 5L25 8L19 8L23 9Q11 14 0 13L-6 10L-3 13L-10 12L-18 9L-13 12Q-21 12 -36 4Z'
  function feather(x: number, y: number, s: number, a: number, alpha = 1, roll = 1) {
    place(x, y, a, s, alpha, () => {
      c.scale(1, roll)
      path(
        vane,
        stops(c.createLinearGradient(-40, 0, 42, 0), ['#090810', '#24202b', '#090910', '#07060a']),
        '#b9364277',
        0.84
      )
      path('M-52 9Q-22 -1 20 0L38 -4Q14 3 -9 2Q-32 4 -52 10Z', '#ab3843')
      path(
        'M-28 3Q-9 -6 29 -5M-5 2L6 9M2 2L14 8M10 1L25 6M21 0L35 2M-16 4L-8 9M-6 0L6 -5',
        null,
        '#62515a99',
        0.76
      )
      path('M-37 4Q-26 -2 -12 -4', null, '#ef5c4daa', 1)
    })
  }
  function crow(x: number, y: number, s: number, a: number, beat: number, dir = 1, alpha = 1) {
    place(x, y, a, s, alpha, () => {
      c.scale(dir, 1)
      const up = sin(beat)
      for (const back of [1, 0]) {
        if (!back) {
          path(
            'M-16 1L-48 12L-42 15L-46 18L-36 19L-38 21L-30 19L-14 10Q9 13 20 3L31 1Q27 -3 22 -4Q16 -13 7 -6Q-5 -7 -16 1Z',
            '#090811',
            '#6d1b28',
            0.8
          )
          disk(17, -4, 1.35, '#fd353b')
          light(17, -4, 5, 4, ruby, 0.7)
        }
        const f = back ? -sin(beat + 0.43) * 0.53 - 0.19 : up
        const U = f * 32,
          V = f * 53 - cos(beat) * 9
        const end = back ? -15 : -43
        const wing = new Path2D()
        wing.moveTo(8, -2)
        wing.quadraticCurveTo(9, U * 0.64, back ? 14 : -2, U)
        wing.quadraticCurveTo(-7, U * 1.27, end, V)
        for (let i = 0; i < 7; i++) {
          const t = i / 7
          const xx = end - 7 * sin(t * PI) + (-17 - end) * t
          const yy = V * (1 - t) + U * t * 0.38
          wing.quadraticCurveTo(xx + 6, yy - f * 3, xx + 11, yy - f * 7)
          wing.lineTo(xx, yy + f * (7 - t * 4))
        }
        wing.lineTo(-14, 3)
        wing.closePath()
        path(wing, back ? '#110b13' : '#09080f', '#701723', 0.86)
        if (!back) {
          for (let i = 0; i < 5; i++)
            line(-10 + i * 3, U * 0.65, -32 + i * 4, V * (0.59 + i * 0.053), '#322631', 0.83)
          line(-1, U, end * 0.72, V * 0.93, '#c73236', 0.78)
        }
      }
    })
  }
  function flock(x: number, y: number, r: number, t: number, N = 12, s = 1, dir = 0) {
    for (let i = 0; i < N; i++) {
      const p = fade(t, n(i + 38) * 0.23, 0.74 + n(i + 86) * 0.26)
      if (p >= 1 || p <= 0) continue
      const a = dir ? -PI / 2 + dir * (0.42 + n(i + 9) * 1.64) : -PI * 1.25 + n(i + 923) * PI * 1.53
      const d = r * (0.44 + n(i + 17) * 0.78) * (0.1 + out(p) * 0.64 + p * 0.38)
      const X = x + d * cos(a),
        Y = y + d * sin(a) * 0.69 - r * p * 0.19
      const size = (0.27 + n(i + 59) ** 2 * 1.11) * s * (0.36 + 1.12 * p)
      const side = Math.sign(cos(a)) || 1
      crow(X, Y, size, sin(i) * 0.34 - 0.18 * side, p * 14 + 3 * i, side, gate(p, 0.11, 0.64))
    }
  }
  function scatter(x: number, y: number, r: number, t: number, count = 20, dir = 0) {
    for (let i = 0; i < count; i++) {
      const p = fade(t, n(i + 65) * 0.2, 0.7 + n(i + 49) * 0.3)
      const a = dir ? -PI * 0.5 + dir * (0.48 + n(i + 29) * 2) : n(i + 147) * tau
      const d = r * (0.22 + 0.78 * n(i + 24)) * out(p)
      const X = x + d * cos(a) + sin(i + p * 7) * 24,
        Y = y + d * sin(a) * 0.7 + p * p * r * 0.34
      feather(
        X,
        Y,
        0.2 + n(i + 363) ** 3 * 1.1,
        a + p * (i % 2 ? 3 : -3),
        gate(p, 0.1, 0.5),
        sin(i + p * 6)
      )
    }
  }
  function tomoe(x: number, y: number, a: number, s: number, color = black) {
    place(x, y, a, s, 1, () =>
      path('M-9 1A10 10 0 1 1 9 5Q4 17 -16 19Q-5 14 -4 9Q-10 6 -9 1Z', color)
    )
  }
  const blade = 'M-17 -13C-24 -73 54 -116 91 -29C49 -81 38 -11 24 4Q0 14 -17 -13Z'
  function iris(x: number, y: number, r: number, rotation: number, mangekyo = 0, alpha = 1) {
    place(x, y, rotation, r / 100, alpha, () => {
      light(0, 0, 205, 205, '#ed0019', 0.88)
      disk(0, 0, 103, '#16010c')
      disk(0, 0, 99, wash(0, 0, 99, ['#8c0711', '#ff2024', '#eb0921', '#ff2532', '#760013']))
      for (let i = 0; i < 148; i++) {
        const a = (i * tau) / 148
        const u = cos(a),
          v = sin(a),
          l = 48 + n(i) * 36
        line(l * u, l * v, 95 * u, 95 * v, i % 3 ? '#69011166' : '#ff818244', 0.42 + n(3 * i) * 1.9)
      }
      arc(0, 0, 96, 0, tau, '#06040a', 3)
      arc(0, 0, 100, 0, tau, '#ff453b', 1.3)
      if (mangekyo < 1)
        place(0, 0, 0, 1, 1 - mangekyo, () => {
          arc(0, 0, 59, 0, tau, '#32050d', 1.7)
          for (let i = 0; i < 3; i++) {
            const a = (i * tau) / 3 - PI / 2
            tomoe(59 * cos(a), 59 * sin(a), a + 1.6, 1.42)
          }
        })
      if (mangekyo > 0)
        for (let i = 0; i < 3; i++) {
          place(0, 0, (i * tau) / 3, 0.58 + mangekyo * 0.42, mangekyo, () => path(blade, black))
        }
      disk(0, 0, 21 + mangekyo * 6, black)
      if (mangekyo > 0) disk(0, 0, 9 * mangekyo, '#eb1a2b')
      place(0, 0, -rotation, 1, 1, () => {
        arc(0, 0, 87, 3.55, 4.31, '#ffddd774', 3)
        disk(-37, -48, 5, '#fff3e97c')
        disk(-27, -55, 2.9, '#fff0eba0')
        arc(0, 0, 91, 0.66, 1.7, '#ff6e66ab', 2)
      })
    })
  }

  return {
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
    feather,
    flock,
    scatter,
    tomoe,
    iris
  }
}
