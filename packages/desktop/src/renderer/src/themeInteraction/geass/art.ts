import { ease, unit as clamp, turn as tau, type Pen } from '../arcs/ink'

type Paint = string | CanvasGradient | null
const rise = (n: number, s = 0.12) => ease(n / s)
const fade = (n: number, s = 0.52) => 1 - clamp((n - s) / (1 - s)) ** 1.6
export const noise = (n: number) => {
  const v = Math.sin(n * 127.13 + 32) * 43758.545
  return v - Math.floor(v)
}
export const gold = '#ffd28b',
  rose = '#ff395b',
  ivory = '#fff2cb',
  violet = '#bd96ff',
  ink = '#180b29',
  ruby = '#a71038'
const birdD =
  'M-50 -21 Q-30 -15 -18 -6 L-19 0 -6 5 0 14 6 5 19 0 18 -6 Q30 -15 50 -21 L26 -1 26 5 9 11 0 25 -9 11 -26 5 -26 -1Z'
const kingD =
  'M-4 -67H4V-58H13V-51H4V-40L25 -48 16 -23 20 -17 12 -13 Q8 18 25 33L24 40 31 47 31 54H-31V47L-24 40 -25 33Q-8 18 -12 -13L-20 -17 -16 -23 -25 -48 -4 -40V-51H-13V-58H-4Z'
const knightD =
  'M-31 42Q-30 23 -9 5Q0 -4 -2 -13L-20 -5 -31 -11 -29 -19 -16 -36 -14 -52 -3 -43Q26 -42 32 -6Q35 13 28 32L34 42Z'
const paths = new Map<string, Path2D>()
function build(c: Pen) {
  function step(
    x: number,
    y: number,
    theta: number,
    sx: number,
    sy: number,
    alpha: number,
    fn: () => void
  ) {
    if (alpha <= 0 || !sx || !sy) return
    c.save()
    c.translate(x, y)
    c.rotate(theta)
    c.scale(sx, sy)
    c.globalAlpha *= clamp(alpha)
    fn()
    c.restore()
  }
  function layer(alpha: number, fn: () => void) {
    step(0, 0, 0, 1, 1, alpha, fn)
  }
  function group(a: number, s: number, fn: () => void) {
    step(0, 0, a, s, s, 1, fn)
  }
  function glow(col: string, blur: number, fn: () => void) {
    c.save()
    c.shadowColor = col
    c.shadowBlur = blur
    fn()
    c.restore()
  }
  function shape(path: string | Path2D, fill: Paint, stroke?: string | null, w = 1) {
    if (typeof path === 'string') {
      let cached = paths.get(path)
      if (!cached) {
        cached = new Path2D(path)
        paths.set(path, cached)
      }
      path = cached
    }
    if (fill) {
      c.fillStyle = fill
      c.fill(path)
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = w
      c.stroke(path)
    }
  }
  function poly(
    points: [number, number][],
    fill: Paint,
    stroke?: string | null,
    w = 1,
    close = true
  ) {
    const path = new Path2D()
    path.moveTo(...points[0])
    for (const pair of points.slice(1)) path.lineTo(...pair)
    if (close) path.closePath()
    shape(path, fill, stroke, w)
  }
  function line(x: number, y: number, u: number, v: number, col: string, w = 1) {
    poly(
      [
        [x, y],
        [u, v]
      ],
      null,
      col,
      w,
      false
    )
  }
  function arc(r: number, col: string, w = 1, a = 0, b = tau) {
    const p = new Path2D()
    p.arc(0, 0, Math.max(0, r), a, b)
    shape(p, null, col, w)
  }
  function dot(x: number, y: number, r: number, col: string) {
    c.beginPath()
    c.fillStyle = col
    c.arc(x, y, r, 0, tau)
    c.fill()
  }
  function gradient(x1: number, y1: number, x2: number, y2: number, ...cols: string[]) {
    const grad = c.createLinearGradient(x1, y1, x2, y2)
    cols.forEach((col, i) => grad.addColorStop(i / (cols.length - 1), col))
    return grad
  }
  function halo(x: number, y: number, r: number, col: string, alpha = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col + '00')
    layer(alpha, () => {
      c.fillStyle = g
      c.fillRect(x - r, y - r, r * 2, r * 2)
    })
  }
  function gem(x: number, y: number, s: number, col: string, edge?: string | null, sy = 1.6) {
    poly(
      [
        [x - s, y],
        [x, y - s * sy],
        [x + s, y],
        [x, y + s * sy]
      ],
      col,
      edge,
      0.85
    )
  }
  function spark(x: number, y: number, s: number, col: string, theta = 0) {
    step(x, y, theta, s, s, 1, () =>
      shape('M0 -1L.088 -.12 .78 0 .088 .12 0 1 -.088 .12 -.78 0 -.088 -.12Z', col)
    )
  }
  function repeat(n: number, a: number, fn: (i: number) => void) {
    for (let i = 0; i < n; i++) group((i * tau) / n + a, 1, () => fn(i))
  }
  function burst(t: number, n: number, r: number, col: string, seed = 1) {
    for (let i = 0; i < n; i++) {
      const q = clamp((t - noise(i * 1.5 + seed) * 0.1) * 1.18)
      const a = noise(i + seed) * tau,
        d = (0.26 + 0.74 * noise(i + 5.8)) * r
      const x = Math.cos(a) * ease(q) * d,
        y = Math.sin(a) * ease(q) * d * 0.85 + q * q * 19
      const s = (0.5 + noise(22 - i) * 2.5) * (1 - q ** 1.9)
      step(x, y, a + q * 3, s, s, rise(q) * fade(q, 0.35), () => {
        if (i % 4) gem(0, 0, 1, i % 2 ? col : gold)
        else spark(0, 0, 3, ivory)
      })
    }
  }
  function seal(t: number, r: number, col: string, steps = 12) {
    const a = ease(t) * 0.72
    arc(r, col, 1.3)
    arc(r - 4, col, 0.55)
    repeat(steps, a, (i) => {
      arc(r + 5, col, i % 3 === 0 ? 2 : 0.8, 0, (tau / steps) * 0.53)
      line(0, -r + 1, 0, -r - 8, col, 1)
      if (i % 3 === 0) gem(0, -r, 3.7, ink, gold, 2.3)
    })
  }
  function bird(s: number) {
    group(0, s, () => {
      glow('#ff002b', 15, () => shape(birdD, '#ff163c', '#ff4660', 2.7))
      glow('#ff3451', 6, () =>
        shape(birdD, gradient(0, -21, 0, 24, '#fff5cc', '#ff7384', '#fff1cd'), '#ffafaf', 0.6)
      )
    })
  }
  function eye(t: number, s = 1) {
    group(0, s, () => {
      halo(0, 0, 119, '#ff002b', 0.48)
      halo(0, 0, 55, '#ff0033', 0.5)
      step(0, 0, 0, 1, 0.18 + 0.82 * rise(t, 0.18), 1, () => {
        const lid = 'M-101 0Q0 -94 101 0Q0 88 -101 0Z'
        shape(lid, gradient(0, -44, 0, 44, '#110411f2', '#800526eb', '#240512ec'), rose, 1.5)
        shape('M-114 -15Q-103 -4 -88 -7Q0 -90 101 0L119 -10Q103 1 87 4Q0 -79 -90 3Z', gold)
        dot(0, 0, 40, '#5a0217')
        arc(41, rose, 2)
        arc(36, '#fe8c88', 0.8)
        repeat(36, t * 0.5, (i) => line(0, -35, 0, i % 3 ? -30 : -25, i % 2 ? rose : '#ff907e', 1))
        dot(0, 0, 26, '#1b0518')
        bird(0.73)
        spark(24, -24, 12, ivory)
        line(-143, 0, -85, 0, rose)
        line(85, 0, 143, 0, rose)
      })
      layer(0.7 * fade(t, 0.27), () => group(t * 0.3, 1, () => seal(t, 42 + 47 * ease(t), rose)))
    })
  }
  function wings(t: number, n = 5) {
    for (const side of [1, -1]) {
      step(0, 0, 0, side, 1, 1, () => {
        for (let i = 0; i < n; i++) {
          const open = rise(t, 0.28)
          step(
            20 + i * 4,
            i * 5 - 3,
            (-0.43 + i * 0.18) * open,
            open * (1 - i * 0.073),
            1,
            1,
            () => {
              const metal = gradient(10, 0, 110, -15, '#421028', '#ff1945', '#ff9a93')
              shape('M0 9Q42 -8 118 -24L93 -4 56 -2 70 2 33 12Z', metal, '#ffb596', 0.7)
              shape('M4 8L96 -16 61 -5 45 2Z', '#fff1ccbb')
            }
          )
        }
      })
    }
  }
  function king() {
    const black = gradient(
      -30,
      0,
      30,
      0,
      '#12071e',
      '#744976',
      '#261232',
      '#080616',
      '#380f35',
      '#b72e59'
    )
    shape(kingD, black, gold, 1.4)
    shape(
      'M-18 -17H18M-14 -12H14M-23 33H23M-24 40H24M-30 48H30M-20 -42L0 -27 20 -42',
      null,
      gold,
      2.5
    )
    shape('M-7 -9L-2 -9Q-2 20 -11 28L-17 30Q-8 17 -7 -9Z', '#f3b9f585')
    gem(0, -31, 4.5, ruby, ivory, 2)
    spark(0, -55, 15, ivory)
  }
  function knight() {
    shape(knightD, gradient(-20, 0, 37, 5, '#572c5e', '#100a20', '#30204a', '#12091a'), gold, 1.7)
    shape(
      'M-28 -16L-20 -9 -13 -14 -4 -16 Q8 -7 -13 15L11 2 4 13 21 0 14 13 26 3Q26 -28 -4 -39Q18 -25 15 -8Q9 -19 -5 -22ZM-26 32H29L31 36H-28Z',
      gold
    )
    shape('M-3 -31L-12 -26 -9 -25Z', '#ff496a', rose, 1.5)
  }
  function grid(t: number, k = 1, width = 4, size = 23) {
    for (let i = -width; i < width; i++)
      for (let j = -width; j < width; j++) {
        const d = Math.hypot(i + 0.5, j + 0.5) / width
        const r = rise(t - 0.12 * d, 0.15)
        if (d > 1.19 || !r) continue
        const h = (i + j + width * 2) % 2
        const z = k > 1 ? ease(t) * noise(i * 9 + j) * k * 8 : 0
        step(
          (i - j) * size * (1 + z * 0.01),
          (i + j + 1) * size * 0.48 - z,
          z * 0.012,
          r,
          r,
          clamp(1.35 - d) * 0.95,
          () => {
            poly(
              [
                [-size, 0],
                [0, -size * 0.48],
                [size, 0],
                [0, size * 0.48]
              ],
              h ? '#eacab2' : '#23112d',
              '#dcb781',
              0.8
            )
          }
        )
      }
  }
  function rosette(t: number, spin: number) {
    const opening = rise(t, 0.27)
    halo(0, 0, 168, '#9b3ad5', 0.56)
    group(0, opening, () => {
      dot(0, 0, 110, '#200824dd')
      group(spin * (t * 0.37 - 0.43 * ease(t)), 1, () => {
        seal(t, 116, gold, 24)
        arc(106, rose, 1)
        repeat(12, 0, (i) => {
          shape(
            'M0 -104Q-37 -73 0 -37Q37 -73 0 -104Z',
            gradient(0, -104, 0, -37, i % 2 ? '#2e1752' : '#a61043', '#501555', '#e7265080'),
            gold,
            1
          )
          shape('M0 -100L-10 -79 0 -62 10 -79Z', i % 2 ? '#c4407d' : '#9752cf', '#ffe0a4', 0.7)
          gem(0, -79, 4, i % 2 ? ivory : rose)
          line(0, -61, 0, -40, gold, 0.7)
          gem(0, -54, 2, gold)
          group(tau / 24, 1, () => {
            gem(0, -96, 5, rose, gold)
            line(0, -87, 0, -57, gold, 0.9)
          })
        })
      })
      repeat(8, -t * 0.36, (i) => {
        arc(124, gold, 1, 0.04, 0.7)
        gem(0, -124, 4, rose, ivory, 2.3)
        if (i % 2 === 0) spark(0, -124, 13, ivory)
      })
      arc(49, ivory, 0.8)
      arc(43, gold, 2)
      dot(0, 0, 41, '#310617')
      halo(0, 0, 63, '#ff1540', 0.6)
      bird(0.96)
    })
  }
  function feather(x: number, y: number, a: number, s: number, alpha: number) {
    step(x, y, a, s, s, alpha, () => {
      shape(
        'M-4 28Q-30 -8 1 -43Q14 -30 10 -11L5 -6 11 -8Q11 11 -4 28Z',
        gradient(-13, 0, 13, 0, '#140720', '#653460', '#100818'),
        '#c78eaf',
        0.9
      )
      shape('M-9 38Q2 5 1 -39M-3 17L-11 3M-1 4L6 -4M0 -5L-7 -17', null, gold, 0.8)
    })
  }
  function petal(x: number, y: number, a: number, s: number, alpha: number) {
    step(x, y, a, s * (0.64 + 0.35 * Math.sin(a * 2)), s, alpha, () => {
      shape(
        'M0 -9C11 -16 17 -2 10 6Q5 13 -6 17Q-4 8 -10 4C-18 -6 -9 -14 0 -9Z',
        gradient(-11, -8, 9, 12, '#ff6c75', '#b90d3a', '#49071e'),
        '#e55977',
        0.65
      )
      shape('M-10 1Q4 0 12 -5L7 1Z', '#f84c7188')
    })
  }
  function shield(t: number) {
    const a = rise(t) * fade(t)
    layer(a, () => {
      halo(0, 0, 146, '#ab5aff', 0.47)
      group(0, 0.8 + 0.25 * rise(t, 0.21), () => {
        repeat(4, t * 0.55, () => {
          arc(89, violet, 1.5, 0, 0.98)
          arc(98, gold, 0.75, 0.18, 0.79)
          gem(0, 89, 4, '#9658ed', ivory)
        })
        for (const d of [-1, 1]) {
          step(0, 0, 0, d, 1, 1, () => {
            for (let i = 0; i < 4; i++)
              step(0, i * 10, 0.12 * i, rise(t, 0.24), 1, 1, () => {
                shape(
                  'M29 -28L135 -57 106 -29 36 -18Z',
                  gradient(30, 0, 124, 0, '#251339', '#713895', '#d9aef5'),
                  gold,
                  0.8
                )
              })
          })
        }
        shape(
          'M-66 -53L-16 -61 0 -72 16 -61 66 -53 60 2Q56 49 0 83Q-56 49 -60 2Z',
          gradient(0, -72, 0, 85, '#512069', '#170e2b', '#52184d'),
          gold,
          2.2
        )
        shape('M-59 -47L0 -60 59 -47 53 6Q50 39 0 75Q-50 39 -53 6Z', null, violet, 1.1)
        knight()
        gem(0, 57, 4, ruby, gold)
        spark(-55, -51, 14, ivory)
      })
    })
    burst(t, 26, 155, violet)
  }
  function charge(p: number) {
    halo(0, 0, 155, '#fc1542', 0.25 + 0.38 * p)
    arc(95, '#fcd6a47a', 1)
    glow(rose, 15, () => arc(95, rose, 4, -tau / 4, -tau / 4 + tau * p))
    repeat(16, p * tau * 0.32, (i) => {
      gem(0, -87, 3, p * 16 >= i ? gold : ink, rose)
      line(0, -78, 0, -69, rose)
    })
    repeat(20, 0, (i) => {
      const r = 41 + 94 * ((noise(i) + 1 - ((p * 2) % 1)) % 1)
      line(0, r, 0, r + 9 * p, gold)
      spark(0, r, 4, ivory)
    })
    bird(0.61 + p * 0.7)
  }
  function release(q: number, power: number) {
    layer(fade(q), () => {
      halo(0, 0, 203, '#ff0a33', 0.72)
      group(0, 0.55 + 0.45 * power + 0.15 * ease(q), () => {
        repeat(10, q * 0.34, (i) => {
          arc(90 + ease(q) * 36, i % 2 ? rose : gold, 1.5, 0.1, 0.48)
          gem(0, 112, 3, gold)
        })
        wings(0.05 + q)
        dot(0, 0, 47, '#4d041acc')
        arc(49, gold, 2)
        arc(42, rose, 2)
        bird(1.25)
      })
      spark(0, 0, 73 * (1 - rise(q, 0.28)), ivory)
    })
    burst(q, 56, 205, rose, 2)
  }
  function board(t: number, fall: boolean) {
    const a = rise(t) * fade(t)
    layer(a, () => {
      halo(0, 0, 149, !fall ? '#823cc9' : '#ca0c39', 0.55)
      step(0, 51, 0, 1, 1, 0.98, () => grid(t, fall ? 6 : 1))
      if (!fall) {
        const y = -112 * (1 - clamp(t / 0.23) ** 2) + 6
        step(0, 57, 0, 1, 0.38, fade(t, 0.25), () => {
          arc(44 + 86 * ease((t - 0.2) * 2), gold, 2)
          arc(37 + 66 * ease((t - 0.2) * 2), ivory, 1)
        })
        step(0, y, 0, 1.22, 1.22, 1, king)
        repeat(4, 0, (i) => {
          if (i % 2 !== 0) gem(0, 100, 3, gold)
        })
      } else {
        step(-7, 0, -Math.min(1, (t / 0.52) ** 1.55) * 1.97, 1.12, 1.12, 1, king)
        for (const d of [1, -1])
          step(0, 0, d * 0.71, rise(t, 0.21), 1, 1, () => {
            poly(
              [
                [-143, 0],
                [22, -6],
                [143, 0],
                [0, 4]
              ],
              rose
            )
            line(-134, 0, 132, 0, ivory, 1.8)
            spark(76, 0, 16, ivory)
          })
        step(0, -84, 0, 0.65, 0.65, 1, () => bird(1))
      }
    })
    burst(clamp((t - 0.18) / 0.82), !fall ? 16 : 38, 156, gold)
  }
  function gate(t: number, open: boolean) {
    const a = rise(t) * fade(t)
    const v = open ? rise(t, 0.52) : 1 - ease(t)
    layer(a, () => {
      for (const d of [-1, 1]) {
        step(0, 0, 0, d, 1, 1, () => {
          for (let j = -4; j <= 4; j++)
            for (let i = 0; i < 4; i++) {
              const n = noise(i * 7 + j),
                x = 24 + i * 23 + v * 48,
                z = open ? 1 - v : ease(t)
              step(
                x + z * n * 95,
                j * 22 + z * n * 80,
                z * n * 1.9,
                0.93,
                0.93,
                (1 - i * 0.18) * (0.9 - z * 0.44),
                () => {
                  poly(
                    [
                      [-11, -11],
                      [11, -11],
                      [11, 11],
                      [-11, 11]
                    ],
                    (i + j) % 2 ? '#352044' : open ? gold : '#97354f',
                    gold,
                    0.6
                  )
                }
              )
            }
          line(15 + 48 * v, -107, 15 + 48 * v, 107, gold, 1.2)
          gem(15 + 48 * v, 0, 6, rose, ivory)
        })
      }
      if (open) {
        group(0, 0.68 * v, king)
        spark(0, 50, 10, ivory)
      } else
        for (let i = 0; i < 5; i++)
          feather(
            i * 42 - 88 + Math.sin(i + t * 5) * 17,
            noise(i) * 105 - 98 + t * 125,
            -1 + t * 2 + i,
            0.7 + noise(i),
            1
          )
    })
  }
  function lance(t: number) {
    const a = rise(t) * fade(t)
    const x = clamp(t / 0.52) * 252 - 131
    layer(a, () => {
      halo(x, 0, 74, '#bd95ff', 0.6)
      for (let i = 0; i < 16; i++) {
        const y = noise(i) * 74 - 37
        line(x - 255 * noise(i + 44), y, x - 31, y * 0.42, i % 2 ? gold : violet, 0.9)
      }
      step(x, 0, 0, 1, 1, 1, () => {
        shape(
          'M-213 0L-63 -4 -78 -21 18 0 -78 21 -63 4Z',
          gradient(-125, 0, 15, 0, '#533478', '#ffefbd', '#fff'),
          gold
        )
        shape('M-90 -12L-4 0 -90 12 -66 0Z', '#6d4ba1')
        line(-225, 0, 31, 0, ivory, 2)
        spark(15, 0, 39, ivory)
      })
    })
  }
  function orbit(t: number) {
    halo(0, 0, 151, '#8455df', 0.45)
    repeat(3, t * 0.6, (i) =>
      step(0, 0, 0, 1, 0.47, 1, () => {
        arc(117, gold, 1.7)
        arc(122, violet, 0.8)
        const th = t * tau + i
        spark(117 * Math.cos(th), 117 * Math.sin(th), 17, ivory)
      })
    )
    repeat(12, -t * 0.33, () => gem(0, -128, 2.3, gold))
    dot(0, 0, 39, '#1c1032')
    arc(39, gold, 1)
    glow('#aef2d5', 10, () => shape('M18 -23 A29 29 0 1 0 18 23 A24 24 0 1 1 18 -23Z', '#d6ffd2'))
    spark(9, 0, 15, ivory)
    gem(9, 0, 3, rose)
  }
  return {
    step,
    layer,
    group,
    poly,
    line,
    gem,
    spark,
    burst,
    bird,
    eye,
    rosette,
    feather,
    petal,
    shield,
    charge,
    release,
    board,
    gate,
    lance,
    orbit
  }
}

const palettes = new WeakMap<Pen, ReturnType<typeof build>>()
export function palette(c: Pen) {
  const current = palettes.get(c)
  if (current) return current
  const next = build(c)
  palettes.set(c, next)
  return next
}
