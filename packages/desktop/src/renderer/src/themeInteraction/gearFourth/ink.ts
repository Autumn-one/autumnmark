import type { Pen } from '../arcs/ink'
import { hand } from './hands'

export const PI = Math.PI,
  tau = 2 * PI
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const range = (v: number, l: number, h: number) => clamp((v - l) / (h - l))
export const ease = (x: number) => 1 - (1 - clamp(x)) ** 3
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const windowed = (x: number, a: number, b: number, c: number, d: number) =>
  smooth(range(x, a, b)) * (1 - smooth(range(x, c, d)))
export const rnd = (x: number) => {
  const r = Math.sin(x * 77.109 + 8.719) * 38712.867
  return r - Math.floor(r)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const polar = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r]
export const ink = '#12080f',
  deep = '#06050a',
  red = '#ff172b',
  ruby = '#b30025',
  gold = '#ffab39',
  hot = '#ffe1a1',
  silk = '#fff1dc',
  white = '#fffdf5'
export function painter(c: Pen) {
  const at = (x: number, y: number, angle = 0, s = 1, alpha = 1, sy = s) => {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(s, sy)
    c.globalAlpha *= clamp(alpha)
  }
  const end = () => c.restore()
  function shape(p: string | Path2D, fill?: string | CanvasGradient, stroke?: string, width = 1) {
    const path = typeof p === 'string' ? new Path2D(p) : p
    if (fill) {
      c.fillStyle = fill
      c.fill(path)
    }
    if (stroke && width > 0) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke(path)
    }
  }
  function line(pts: number[], stroke: string | null, w: number, fill?: string) {
    const p = new Path2D()
    p.moveTo(pts[0], pts[1])
    for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1])
    if (fill) p.closePath()
    shape(p, fill, stroke ?? undefined, w)
  }
  const poly = (pts: number[], fill: string) => line(pts, null, 0, fill)
  function fill(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    border?: string,
    sw?: number
  ) {
    const p = new Path2D()
    p.ellipse(x, y, Math.abs(w), Math.abs(h), 0, 0, tau)
    shape(p, color, border, sw)
  }
  function light(x: number, y: number, r: number, color: string, alpha = 1) {
    if (alpha <= 0 || r < 1) return
    at(x, y, 0, 1, alpha)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(0.23, color + 'a0')
    g.addColorStop(1, color + '00')
    c.globalCompositeOperation = 'screen'
    fill(-r, -r, r * 2, r * 2, g)
    end()
  }
  function lance(x: number, y: number, a: number, l: number, w: number, color: string) {
    const ax = Math.cos(a),
      ay = Math.sin(a)
    poly(
      [
        x,
        y,
        x + l * 0.24 * ax - w * ay * 0.54,
        y + l * 0.24 * ay + w * ax * 0.54,
        x + l * ax,
        y + l * ay,
        x + l * 0.19 * ax + w * ay * 0.46,
        y + l * 0.19 * ay - w * ax * 0.46
      ],
      color
    )
  }
  function brush(x: number, y: number, a: number, l: number, w: number, color: string, seed = 0) {
    at(x, y, a)
    poly(
      [
        0,
        0,
        8,
        -w * 0.38,
        l * 0.3,
        -w * 0.6,
        l * 0.72,
        -w * 0.38,
        l,
        -w * 0.46,
        l * 0.91,
        0,
        l * 0.96,
        w * 0.19,
        l * 0.31,
        w * 0.42,
        3,
        w * 0.52
      ],
      color
    )
    for (let i = 0; i < 23; i++) {
      const y = (rnd(i + seed) - 0.53) * w * 1.32
      lance(
        rnd(13 + i) * l * 0.18 - 9,
        y,
        (rnd(i * 31) - 0.5) * 0.028,
        l * (0.4 + rnd(i * 17) * 0.6),
        rnd(i * 9) * w * 0.13,
        color
      )
    }
    end()
  }
  function crescent(
    r: number,
    k: number,
    angle: number,
    len: number,
    width: number,
    color: string,
    seed = 1
  ) {
    if (r < 1 || width < 0.01 || len === 0) return
    at(0, 0, angle, 1, 1, k)
    const p = new Path2D()
    const n = Math.ceil(Math.abs(len) * 18)
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        a = u * len
      const b = r + width * (0.16 * rnd(seed + j) + 0.5) * Math.sin(PI * u)
      if (j === 0) p.moveTo(b, 0)
      else p.lineTo(...polar(a, b))
    }
    for (let j = n; j >= 0; j--) {
      const u = j / n
      p.lineTo(...polar(u * len, r - width * (0.5 + rnd(j * 3 + seed) * 0.32) * Math.sin(PI * u)))
    }
    shape(p, color)
    end()
  }
  function wave(r: number, k: number, a: number, w: number, bright = silk) {
    c.save()
    for (let j = 0; j < 3; j++) {
      crescent(r, k, a, j === 0 ? 1.96 : 1.73, w, bright, j)
      crescent(r + w * 1.1, k, a + 0.18, 1.14, w * 0.23, bright, j + 1)
      crescent(r - w * 0.58, k, a + 0.4, 1.56, w * 0.23, ink, j + 2)
      c.rotate(a)
      c.scale(1, k)
      c.rotate(tau / 3)
      c.scale(1, 1 / k)
      c.rotate(-a)
    }
    end()
  }
  function arcBolt(a: number, r: number, w: number, seed: number, color = red) {
    at(0, 0, a)
    const points = [0, 0]
    for (let i = 1; i < 12; i++) {
      points.push(
        (r * (i + (rnd(i * 5 + seed) - 0.5) * 1.6)) / 12,
        (rnd(i * 9 + seed) - 0.5) * r * 0.19
      )
    }
    points.push(r, 0)
    for (const [hue, m, off] of [
      [color + '48', 3.3, 0],
      [color, 1.75, 0],
      [ink, 1, 0.05],
      [white, 0.18, -0.58]
    ] as const) {
      const pts: number[] = []
      for (let j = 0; j < points.length; j += 2) {
        const s = (1 - j / 24) * (0.41 + rnd(j + seed))
        pts.push(points[j], points[j + 1] + (off - m * 0.56) * w * s)
      }
      for (let j = 24; j >= 0; j -= 2) {
        const s = (1 - j / 24) * (0.41 + rnd(j + seed))
        pts.push(points[j], points[j + 1] + (off + m * 0.56) * w * s)
      }
      poly(pts, hue)
    }
    for (const i of [4, 12, 18]) {
      const x = points[i],
        y = points[i + 1],
        d = r * (rnd(i + seed) - 0.5) * 0.53
      poly(
        [
          x,
          y,
          x + r * 0.084,
          y + d * 0.42,
          x + r * 0.06,
          y + d * 0.49,
          x + r * 0.24,
          y + d,
          x + r * 0.083,
          y + d * 0.49,
          x + r * 0.11,
          y + d * 0.42,
          x + w,
          y
        ],
        color
      )
    }
    end()
  }
  function burst(t: number, r: number, count: number, seed: number, dir = 0, spread = tau) {
    if (t < 0 || t >= 1) return
    at(0, 0, 0, 1, 1 - t * t)
    for (let i = 0; i < count; i++) {
      const z = i + seed,
        a = dir + (rnd(z) - 0.5) * spread
      const d = r * (0.14 + rnd(z * 17)) * (1 - (1 - t) ** (1 + rnd(z * 51) * 2))
      const [x, y] = polar(a, d),
        s = r * (0.002 + rnd(z * 5) ** 4 * 0.016)
      const hue = [gold, hot, red, silk, '#ff4a14'][i % 5]
      const h = y + r * 0.19 * t * t * (rnd(i) * 1.4)
      if (i % 7 === 0) {
        at(x, h, a + t * 9, s * 0.83)
        poly([-1, -1, 0.49, -1.2, 1, 0.1, -0.19, 1.42, -0.83, 0.14], ink)
        poly([-1, -1, 0.49, -1.2, 0.2, -0.8, -0.83, 0.14], hue)
        end()
      } else {
        lance(x, h, a + t * 0.25, s * (2 + rnd(i) * 10) * (1 - 0.66 * t), s, hue)
        if (i % 9 === 2) light(x, h, s * 5, '#ff5508', 0.71)
      }
    }
    end()
  }
  function rays(t: number, r: number, n: number, seed = 0, alpha = 1) {
    at(0, 0, 0, 1, alpha)
    for (let i = 0; i < n; i++) {
      const j = i + seed,
        a = tau * rnd(j)
      const start = r * (0.24 + rnd(j * 4) * 0.93) * (1 + t * 0.38)
      const [x, y] = polar(a, start)
      const l = r * (1.3 + rnd(j + 13) * 3)
      const w = (0.004 + rnd(j * 7) ** 5 * 0.135) * r
      const col = [ink, '#ff2637a4', '#fff1c596', '#bd0b1c', deep, '#ff7139cf'][i % 6]
      lance(x, y, a, l, w, col)
      if (i % 4 === 1) lance(x + 4, y + 9, a + 0.003, l * 0.7, w * 0.18, hot)
    }
    end()
  }
  function vapor(x: number, y: number, a: number, s: number, t: number, alpha = 1, dir = 1) {
    at(x, y, a, s, alpha, s * dir)
    c.transform(1, 0, Math.sin(t * 5) * 0.13, 1, 0, 0)
    shape(
      'M-32 4 C20 -28 71 33 117 2 C143 -16 128 -48 108 -43 C94 -39 98 -24 111 -27 C105 -21 91 -25 91 -35 C89 -54 118 -66 135 -49 C150 -55 171 -44 168 -28 C211 -22 192 25 233 14 Q203 31 187 6 C170 -14 167 34 118 28 C49 23 48 -5 -32 4Z',
      '#bca9aa',
      ink,
      1.6
    )
    shape(
      'M-32 4 C20 -28 71 33 117 2 C143 -16 128 -48 108 -43 C94 -39 98 -24 111 -27 C99 -18 89 -32 96 -43 Q111 -62 134 -43 C148 -53 164 -42 163 -26 C195 -25 188 7 207 12 Q184 -14 161 4 Q140 21 115 21 Q148 15 147 -12 C125 49 52 -7 -32 4Z',
      silk
    )
    shape(
      'M83 4 Q128 4 119 -26 C128 -16 128 8 83 4 M139 -37 Q157 -45 157 -23 Q150 -37 139 -37 M150 29 C190 10 198 62 247 30 Q211 60 183 37 Q163 24 150 29',
      white
    )
    end()
  }
  function tube(points: number[], w: number, t = 1, tail = 0, hue = red) {
    const pos = (u: number): number[] => {
      const f = clamp(u) * ((points.length >> 1) - 1)
      const i = Math.min(Math.floor(f) * 2, points.length - 4)
      return [
        mix(points[i], points[i + 2], f - i / 2),
        mix(points[i + 1], points[i + 3], f - i / 2)
      ]
    }
    const arr = pos(tail)
    for (let i = 2; i < points.length - 2; i += 2) {
      const f = i / (points.length - 2)
      if (f > tail && f < t) arr.push(points[i], points[i + 1])
    }
    arr.push(...pos(t))
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (const [width, dy, col] of [
      [1.13, 0, '#ff193544'],
      [1, 0, hue],
      [0.92, 0, deep],
      [0.61, -0.08, '#3e0b21'],
      [0.45, -0.095, '#100a15'],
      [0.126, -0.32, ruby],
      [0.042, -0.37, '#ff9690'],
      [0.036, 0.32, hue]
    ] as const) {
      const p = arr.map((v, i) => (i % 2 ? v + dy * w : v))
      line(p, col, width * w)
    }
    if (w > 36) {
      for (let i = 2; i < arr.length; i += 2) {
        const dx = arr[i] - arr[i - 2],
          dy = arr[i + 1] - arr[i - 1],
          l = Math.hypot(dx, dy)
        at(arr[i - 2], arr[i - 1], Math.atan2(dy, dx))
        lance(0, w * 0.19, 0, l * 0.82, w * 0.078, '#970c27')
        lance(l * 0.08, -w * 0.33, 0, l * 0.8, w * 0.062, '#fff4e6')
        for (let j = 0; j < 24; j++) {
          const v = j + 4 * i
          const k = rnd(v) * l * 0.88
          lance(
            k,
            w * (rnd(v * 21) - 0.5) * 1.11,
            -0.016,
            l * (0.06 + rnd(2 * v) * 0.21),
            w * (0.006 + 0.039 * rnd(v * 7)),
            [ruby, '#f5353d', deep, deep][j % 4]
          )
        }
        end()
      }
    }
    return arr.slice(-2)
  }
  function punch(x: number, y: number, angle: number, s: number, z = 1, alpha = 1, flip = 1) {
    const front = z >= 0.75
    const img = hand(front ? 'strike' : 'charge')
    if (!img) return
    at(x, y, angle, s * flip, alpha, s)
    const width = front ? 234 : 260
    const top = front ? -79 : -87
    light(5, 0, 147, '#ff280b', 0.51)
    const snap = windowed(z, 0.62, 0.72, 0.81, 0.94)
    if (snap > 0) {
      at(0, 0, 0, 1, snap)
      for (let j = 0; j < 26; j++) {
        const h = 152 * (rnd(j) - 0.5)
        lance(
          -237 + rnd(j * 14) * 90,
          h,
          -0.08,
          117 + rnd(j * 23) * 131,
          1 + 8 * rnd(j * 41),
          [silk, red, ruby, deep][j % 4]
        )
      }
      end()
    }
    if (front) c.scale(-1, 1)
    else {
      const g = c.createLinearGradient(-198, 0, -96, 0)
      g.addColorStop(0, '#0c061000')
      g.addColorStop(0.46, '#08040aff')
      g.addColorStop(1, '#100307ff')
      shape('M-198 -39 Q-142 -27 -89 -54 L-74 66 Q-117 48 -205 78Z', g)
      for (let i = 0; i < 17; i++)
        lance(
          -198 + rnd(i) * 27,
          51 * rnd(i + 77) - 7,
          -0.18,
          79 + rnd(i * 11) * 42,
          7 * rnd(i * 7),
          [ruby, deep, deep, '#771220'][i % 4]
        )
    }
    c.drawImage(img, front ? -117 : -152, top, width, (width * img.height) / img.width)
    if (front) {
      light(29, -65, 19, '#ff3621', 0.67)
      lance(-4, -60, -0.18, 76, 1.64, white)
      lance(25, -81, 1.27, 39, 1.39, white)
    } else {
      at(-142, 12, -0.08)
      crescent(60, 0.3, Math.PI * 0.5, Math.PI, 11, red)
      crescent(64, 0.28, Math.PI * 0.5, Math.PI, 5, silk)
      end()
      light(-2, -65, 17, '#ff3e1b', 0.66)
      lance(-59, -51, -0.31, 104, 1.73, white)
    }
    end()
  }
  function palm(thrust: number, recoil: number, reach: number) {
    const img = hand('palm')
    if (!img) return
    const width = 218 + 109 * thrust - 42 * recoil
    const height = (width * img.height) / img.width
    const turn = -0.38 + 0.415 * thrust + 0.11 * recoil
    const x = width * 0.027 * Math.cos(turn) - height * 0.44 * Math.sin(turn)
    const y = height * 0.44 * Math.cos(turn) + width * 0.027 * Math.sin(turn)
    const w = width * 0.223
    at(x, y, -0.31 + turn * 0.5, 1)
    const profile = new Path2D()
    profile.moveTo(-w, -w * 0.58)
    profile.bezierCurveTo(-w, w * 0.5, -w * 1.9, w * 1.62, -w * 2.2, reach)
    profile.lineTo(w * 2.6, reach)
    profile.bezierCurveTo(w * 1.93, w * 2.17, w, w * 1.19, w, -w * 0.54)
    const g = c.createLinearGradient(-w * 1.44, 0, w * 1.8, 0)
    for (const [u, col] of [
      [0, '#510813'],
      [0.09, red],
      [0.18, '#180408'],
      [0.41, '#070408'],
      [0.63, '#0e0409'],
      [0.72, '#340410'],
      [0.84, '#cb101e'],
      [1, deep]
    ] as const)
      g.addColorStop(u, col)
    shape(profile, g, red, 4)
    c.clip(profile)
    for (let j = 0; j < 100; j++) {
      const xx = (rnd(j) - 0.5) * w * 3.6
      lance(
        xx,
        w * (-0.42 + rnd(j * 5) * 2.1),
        PI / 2 - (0.16 * xx) / w,
        w * (0.73 + rnd(j * 13) * 5),
        w * 0.11,
        [deep, '#a10c21', deep, '#ff3b3844'][j % 4]
      )
    }
    at(0, 0, 0, w)
    shape(
      'M-.82 -.34 Q-.92 1.6 -1.63 2.23 L-1.19 2.02 -1.5 2.79 Q-.36 1.23 -.82 -.34 M.27 -.69 Q.09 .94 .72 1.63 L.52 .83 .8 1.04Z',
      '#080307'
    )
    shape(
      'M-1.37 1.82 Q-.91 .93 -.91 -.36 L-.77 .14 Q-.9 1.3 -1.37 1.82 M.71 .01 Q.75 .88 1.48 2.68 L.81 1.43 L.97 1.92 Q.6 1.14 .71 .01',
      red
    )
    shape(
      'M-1.11 1.41 Q-.91 .98 -.86 .03 Q-.8 1.08 -1.11 1.41 M.98 .94 L1.28 2.38 1.07 1.73Z',
      silk
    )
    end()
    end()
    at(0, 0, turn)
    light(0, 0, width * 0.91, '#ff330e', 0.53)
    c.drawImage(img, -width * 0.5, -height * 0.5, width, height)
    at(width * 0.041, height * 0.483, -0.16)
    crescent(width * 0.42, 0.18, Math.PI * 0.155, Math.PI * 0.82, 9, red)
    crescent(width * 0.39, 0.18, Math.PI * 0.181, Math.PI * 0.8, 6, white)
    end()
    end()
  }
  function steamRing(t: number, r: number, alpha = 1, num = 5, dir = 1) {
    for (let j = 0; j < num; j++) {
      const a = (j / num) * tau + 0.23 + dir * t * 0.91
      const [x, y] = polar(a, r)
      vapor(x, y, a + dir * 1.91, Math.min(1, r / 205) * (0.56 + 0.48 * rnd(j)), t, alpha, dir)
    }
  }
  function strike(t: number, r: number, amount = 1, seed = 16) {
    if (t < 0 || t >= 1) return
    const e = ease(t)
    at(0, 0, 0, 1, 1 - smooth(range(t, 0.42, 1)))
    light(0, 0, r * 0.89, '#ff240c', 0.83 * (1 - t))
    for (let j = 0; j < Math.ceil(amount * 6); j++) {
      const a = (j * tau) / Math.ceil(amount * 6) + 0.36
      arcBolt(
        a,
        r * (0.71 + 0.48 * rnd(j + seed)) * (0.54 + e),
        r * 0.038 * (1 - t),
        j * 23 + seed + Math.floor(t * 10) * 3
      )
    }
    for (let i = 0; i < 42; i++) {
      const a = rnd(i + seed) * tau,
        d = 0.08 + 0.8 * rnd(i * 9 + seed) ** 2
      lance(0, 0, a, r * d * (0.36 + e), r * 0.104 * (1 - t) ** 3, [gold, red, hot, white][i % 4])
    }
    wave(r * (0.08 + 0.79 * e), 0.83, t * 0.55, r * 0.036 * (1 - t), red)
    wave(r * (0.03 + 0.72 * e), 0.95, -0.7 * t, r * 0.045 * (1 - t), white)
    wave(r * (0.01 + 0.94 * e), 0.49, -0.43, r * 0.018 * (1 - t), hot)
    light(0, 0, r * 0.54, '#ffbe1c', 1 - clamp(t * 3))
    end()
    burst(t, 1.24 * r, Math.round(100 * amount), seed)
  }
  function word(
    txt: string,
    x: number,
    y: number,
    size: number,
    alpha = 1,
    tilt = -0.113,
    hue = silk
  ) {
    at(x, y, tilt, size / 100, alpha)
    c.font = '100px GearBrush, KaiTi, serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    const w = c.measureText(txt)?.width ?? txt.length * 100
    brush(-w * 0.56, 21, -0.043, w * 1.2, 69, ink, 17)
    brush(-w * 0.53, 50, -0.032, w * 1.11, 12, red, 3)
    c.strokeStyle = deep
    c.lineWidth = 9
    c.strokeText(txt, 0, 2)
    c.fillStyle = hue
    c.fillText(txt, 0, 2)
    end()
  }
  return {
    at,
    end,
    line,
    shape,
    brush,
    fill,
    oval,
    lance,
    light,
    poly,
    burst,
    rays,
    vapor,
    wave,
    steamRing,
    crescent,
    arcBolt,
    tube,
    punch,
    palm,
    strike,
    word
  }
}
