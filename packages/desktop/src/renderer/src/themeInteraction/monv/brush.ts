import type { Pen } from '../arcs/ink'
export type Vertex = [number, number]

const { sin, cos, PI, abs, min, max, pow } = Math
export const TAU = 2 * PI
export const clamp = (x: number, u = 0, v = 1) => min(v, max(u, x))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const fract = (x: number) => x - Math.floor(x)
export const rand = (i: number) => fract(sin(i * 32.63 + 1.25) * 30513.289)
export const out = (t: number) => 1 - pow(1 - clamp(t), 3)
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a))
export const wave = (t: number, a = 0.1, b = 0.65) => ramp(t, 0, a) * ramp(t, 1, b)
export const prismatic = [
  '#db62ff',
  '#859bff',
  '#73dcff',
  '#7eefe8',
  '#d7ef9d',
  '#ffcf65',
  '#ff8d39',
  '#fe5c6d',
  '#fc77bb',
  '#f783fa'
]

const halos = new Map<string, OffscreenCanvas>()
let outline: Path2D | undefined
export function brush(c: Pen, pink = false) {
  const gold = pink ? '#ffbf99' : '#ffba5c'
  const rose = pink ? '#ff77c6' : '#ff5075'
  const ice = pink ? '#d4acff' : '#86cafa'
  const pearl = '#fff3cf'
  function blend(alpha: number, fn: () => void) {
    if (alpha <= 0) return
    c.save()
    c.globalAlpha *= clamp(alpha)
    fn()
    c.restore()
  }
  function at(x: number, y: number, a: number, r: number, fn: () => void) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(r, r)
    fn()
    c.restore()
  }
  function line(
    points: Vertex[],
    w: number,
    color: string | CanvasGradient,
    alpha = 1,
    close = false
  ) {
    if (points.length < 2 || w <= 0 || alpha <= 0) return
    const old = c.globalAlpha
    c.globalAlpha *= clamp(alpha)
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    c.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
    if (close) c.closePath()
    c.stroke()
    c.globalAlpha = old
  }

  function glow(x: number, y: number, r: number, col: string, alpha = 1, ry = r) {
    if (alpha <= 0 || r < 0.1 || ry < 0.1) return
    let img = halos.get(col)
    if (!img) {
      if (typeof OffscreenCanvas === 'undefined') {
        blend(alpha, () => {
          const gradient = c.createRadialGradient(x, y, 0, x, y, r)
          gradient.addColorStop(0, col)
          gradient.addColorStop(1, col + '00')
          c.fillStyle = gradient
          c.fillRect(x - r, y - ry, 2 * r, 2 * ry)
        })
        return
      }
      img = new OffscreenCanvas(192, 192)
      const k = img.getContext('2d')
      if (!k) return
      const g = k.createRadialGradient(96, 96, 0, 96, 96, 96)
      for (const [pos, a] of [
        [0, 'ff'],
        [0.11, 'ca'],
        [0.25, '82'],
        [0.5, '35'],
        [0.8, '0b'],
        [1, '00']
      ] as const)
        g.addColorStop(pos, col + a)
      k.fillStyle = g
      k.fillRect(0, 0, 192, 192)
      halos.set(col, img)
    }
    const old = c.globalAlpha
    c.globalAlpha *= clamp(alpha)
    c.drawImage(img, x - r, y - ry, r * 2, ry * 2)
    c.globalAlpha = old
  }
  function flare(x: number, y: number, r: number, col: string, alpha = 1, tilt = 0) {
    if (r <= 0 || alpha <= 0) return
    blend(alpha, () =>
      at(x, y, tilt, r, () => {
        glow(0, 0, 1.8, col, 0.51)
        glow(0, 0, 3.6, col, 0.83, 0.094)
        glow(0, 0, 1.9, pearl, 1, 0.049)
        glow(0, 0, 0.078, col, 0.91, 1.43)
        glow(0, 0, 0.31, '#ffffff')
        c.scale(0.48, 0.31)
        c.fillStyle = '#fffdec'
        c.beginPath()
        c.moveTo(-0.85, 0)
        c.quadraticCurveTo(0, -0.018, 0, -0.57)
        c.quadraticCurveTo(0.02, -0.025, 0.85, 0)
        c.quadraticCurveTo(0.02, 0.03, 0, 0.57)
        c.quadraticCurveTo(-0.035, 0.02, -0.85, 0)
        c.fill()
      })
    )
  }
  function arc(
    x: number,
    y: number,
    r: number,
    w: number,
    col: string,
    a = 1,
    start = 0,
    end = TAU,
    ry = r
  ) {
    if (r <= 0.05 || ry <= 0.05 || a <= 0 || w <= 0) return
    const old = c.globalAlpha
    c.globalAlpha *= clamp(a)
    c.strokeStyle = col
    c.lineWidth = w
    c.beginPath()
    c.ellipse(x, y, r, ry, 0, start, end)
    c.stroke()
    c.globalAlpha = old
  }
  function thread(pts: Vertex[], col: string, w: number, a = 1) {
    line(pts, w * 7, col, a * 0.055)
    line(pts, w * 3, col, a * 0.18)
    line(pts, w * 1.4, col, a * 0.62)
    line(pts, w * 0.46, '#ffffed', a)
  }
  function ray(a: number, from: number, to: number, w: number, col: string, alpha: number) {
    const y = sin(a)
    const x = cos(a)
    const g = c.createLinearGradient(from * x, from * y, to * x, to * y)
    g.addColorStop(0, col)
    g.addColorStop(0.57, col + '54')
    g.addColorStop(1, col + '00')
    line(
      [
        [from * x, from * y],
        [to * x, to * y]
      ],
      w,
      g,
      alpha
    )
  }
  function dust(t: number, count: number, radius: number, speed: number, col: string, alpha = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(i + 1) * TAU + t * speed * (0.49 + rand(i))
      const u = fract(rand(i + 693) + t * 0.67)
      const r = radius * (0.53 + u * 0.56 + rand(i + 48) * 0.19)
      const x = cos(a) * r,
        y = sin(a) * r
      const op = wave(u, 0.21, 0.5) * alpha
      const s = rand(i + 204)
      glow(x, y, 1.2 + s * s * 5, col, op)
      if (s > 0.6) glow(x, y, 1.65, pearl, op)
    }
  }
  function band(r: number, rot: number, n: number, col: string, strength: number, depth = 1) {
    if (r < 3) return
    blend(strength, () =>
      at(0, 0, rot, 1, () => {
        arc(0, 0, r, 1.4, col, 0.85)
        arc(0, 0, r - 3, 0.6, pearl, 0.68)
        arc(0, 0, r * 0.9, 1, col, 0.74)
        arc(0, 0, r * 0.89, 5, col, 0.1)
        for (let i = 0; i < n; i++) {
          at(0, 0, (TAU * i) / n, r, () => {
            const b = PI / n
            line(
              [
                [0.99, 0],
                [1.03, -b * 0.23],
                [1.075, 0],
                [1.03, b * 0.23],
                [0.99, 0]
              ],
              0.004,
              col
            )
            line(
              [
                [1, 0],
                [1.086, 0]
              ],
              0.002,
              pearl
            )
            line(
              [
                [cos(b) * 0.9, -sin(b) * 0.9],
                [0.94, -b * 0.31],
                [0.97, 0],
                [0.94, b * 0.31],
                [cos(b) * 0.9, sin(b) * 0.9]
              ],
              0.003,
              col,
              0.7
            )
            if (depth) {
              for (let h = -3; h <= 3; h++) {
                const angle = (h * b) / 3.5
                const l = h % 2 === 0 ? 0.975 : 0.962
                line(
                  [
                    [0.95 * cos(angle), 0.95 * sin(angle)],
                    [l * cos(angle), l * sin(angle)]
                  ],
                  0.003,
                  pearl,
                  0.9
                )
              }
            }
            if (i % 2 === 0) glow(1.027, 0, 0.04, col, 0.9)
          })
        }
      })
    )
  }
  function sparks(
    t: number,
    n: number,
    r: number,
    col: string,
    spread = TAU,
    origin = 0,
    offset = 0,
    gravity = 0,
    seed = 0
  ) {
    if (t <= 0 || t > 1.1) return
    for (let j = 0; j < n; j++) {
      const i = j + seed,
        z = rand(i + 72),
        p = clamp((t - rand(i + 16) * 0.15) * (0.92 + z * 0.32))
      const a = origin + (rand(i) - 0.5) * spread
      const dist = r * (0.21 + rand(i + 4) * 0.9) * out(p) + offset
      const x = cos(a) * dist,
        y = sin(a) * dist + gravity * p * p
      const alpha = wave(p, 0.04, 0.26)
      const len = 1 + (1 - p) ** 3 * rand(i + 3) * r * 0.14
      const color = z < 0.55 ? col : pearl
      line(
        [
          [x, y],
          [x - cos(a) * len, y - sin(a) * len - gravity * 0.04 * p]
        ],
        0.45 + z * 1.7,
        color,
        alpha
      )
      if (z > 0.62) glow(x, y, z * 8, col, alpha)
    }
  }
  function darken(x: number, y: number, r: number, opacity: number) {
    blend(opacity, () => {
      c.globalCompositeOperation = 'source-over'
      glow(x, y, r, '#04010c', 1)
      glow(x, y, r * 0.82, '#05020d', 1)
    })
  }
  if (!outline) {
    outline = new Path2D(
      'M-1 0C-.48 -.12 -.52 -.59 .08 -.63 Q.93 -.77 1 -.18 Q.9 .06 .67 .065 Q.93 .16 .87 .37 C.77 .79 -.03 .64 -.39 .3 Q-.64 .058 -1 0'
    )
  }
  const petalOutline = outline
  function petal(x: number, y: number, a: number, r: number, fold: number, col: string, alpha = 1) {
    if (alpha <= 0 || r < 0.1) return
    blend(alpha, () =>
      at(x, y, a, r, () => {
        c.scale(1, 0.08 + 0.92 * abs(cos(fold)))
        const g = c.createLinearGradient(-0.65, 0.46, 0.2, -0.58)
        g.addColorStop(0, col + '27')
        g.addColorStop(0.5, col + 'b5')
        g.addColorStop(0.8, col + 'd6')
        g.addColorStop(1, '#ffe9da')
        c.globalCompositeOperation = 'source-over'
        c.fillStyle = g
        c.fill(petalOutline)
        c.lineWidth = 0.045
        c.strokeStyle = '#ffe3c9'
        c.stroke(petalOutline)
        c.globalCompositeOperation = 'lighter'
        if (r > 6) {
          line(
            [
              [-0.96, 0],
              [0.02, -0.055],
              [0.8, 0.1]
            ],
            0.025,
            pearl,
            0.9
          )
          line(
            [
              [-0.53, -0.02],
              [-0.28, -0.12],
              [-0.05, -0.36],
              [0.36, -0.05],
              [0.01, 0.21],
              [-0.25, -0.03],
              [0, -0.19],
              [0.23, -0.04],
              [0.02, 0.08]
            ],
            0.033,
            pearl,
            0.95
          )
          line(
            [
              [-0.38, 0.2],
              [0.03, 0.36],
              [0.44, 0.16],
              [0.64, 0.28]
            ],
            0.021,
            gold,
            0.77
          )
          line(
            [
              [-0.19, -0.32],
              [0.22, -0.51],
              [0.55, -0.27],
              [0.47, -0.13]
            ],
            0.024,
            pearl,
            0.88
          )
          glow(-0.06, -0.05, 0.45, col, 0.5)
        }
      })
    )
  }
  function pulse(t: number, size: number, col: string) {
    const u = out(t)
    arc(0, 0, size * u, 3 * (1 - t) + 0.1, col, wave(t, 0.04, 0.31))
    arc(0, 0, size * u, 12 * (1 - t) + 0.1, col, wave(t, 0.04, 0.35) * 0.12)
    arc(0, 0, size * u * 0.87, 0.9, pearl, wave(t, 0.08, 0.35))
  }
  function beam(
    t: number,
    angle: number,
    reach: number,
    col: string,
    bend = 0,
    thick = 4,
    x0 = 0,
    y0 = 0
  ) {
    if (t <= 0 || t >= 1) return
    const head = out(t * 1.42),
      tail = clamp(t * 1.4 - 0.4) ** 1.65
    at(x0, y0, angle, 1, () => {
      const x = reach * head
      const y = sin(PI * head) * bend
      const data: Vertex[] = []
      for (let j = 0; j <= 21; j++) {
        const s = lerp(tail, head, j / 21)
        data.push([s * reach, sin(s * PI) * bend])
      }
      blend(wave(t, 0.06, 0.45), () => {
        thread(data, col, thick * 0.81)
        for (let l = -1; l <= 1; l += 2) {
          const side = data.map<Vertex>(([x, y], j) => [
            x,
            y + l * (thick * 1.8 * sin((PI * j) / 21) + sin(j * 0.62 + t * 11) * thick * 0.57)
          ])
          line(side, thick * 0.18, col, 0.77)
        }
        for (let j = 1; j <= 9; j++) {
          const [px, py] = data[j * 2]
          glow(px, py, thick * 7, col, 0.28, thick * 4)
        }
        flare(x, y, thick * 4, col, 1, -0.12)
        glow(x, y, thick * 14, col, 0.82, thick * 2)
      })
    })
  }

  return {
    gold,
    rose,
    ice,
    pearl,
    blend,
    at,
    line,
    glow,
    flare,
    arc,
    thread,
    ray,
    dust,
    band,
    sparks,
    darken,
    petal,
    pulse,
    beam
  }
}
