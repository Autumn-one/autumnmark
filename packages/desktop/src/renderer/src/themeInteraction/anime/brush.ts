export const { PI, sin, cos } = Math
export const TAU = 2 * PI
export const clamp = (v: number) => Math.min(1, Math.max(0, v))
export const ease = (x: number) => 1 - (1 - clamp(x)) ** 3
export function seq(n: number, fn: (i: number) => void) {
  for (let i = 0; i < n; i++) fn(i)
}

function butterflyPaths() {
  const wing = new Path2D(
    'M0 1C4 -13 14 -16 29 -21Q23 -12 23 -7Q20 -7 20 -4Q17 0 13 0Q19 1 17 5Q14 6 15 9Q11 9 14 19Q10 14 9 11Q4 14 0 2Z'
  )
  const vein = new Path2D(
    'M1 0Q10 -12 23 -17L13 -7L17 -9Q9 -2 1 0M4 1Q11 -3 19 -4Q13 0 4 1M2 2Q9 3 11 9Q5 9 2 2M3 1L15 2L13 5Z'
  )
  const flecks = new Path2D('M20 -9l4 -5 -3 6ZM18 -5l2 -2 -1 2ZM13 6l1 2 -2 -1ZM7 9l1 1 -2 0Z')
  const body = new Path2D('M0 -5Q3 0 0 11Q-3 0 0 -5')
  const feelers = new Path2D('M-5 -11Q0 -8 0 -4Q0 -9 5 -12M0 -3V5')
  return { wing, vein, flecks, body, feelers }
}

let wings: ReturnType<typeof butterflyPaths> | undefined

export function paintButterfly(c: CanvasRenderingContext2D, t: number) {
  wings ??= butterflyPaths()
  const { wing, vein, flecks, body, feelers } = wings
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side * (0.13 + 0.87 * Math.abs(cos(t + side * 0.09))), 1)
    c.rotate(0.09 * sin(2 * t))
    const fire = c.createLinearGradient(3, 0, 24, -12)
    fire.addColorStop(0, '#720722')
    fire.addColorStop(0.48, '#ef122a')
    fire.addColorStop(0.92, '#ffbb83')
    c.fillStyle = '#080610'
    c.fill(wing)
    c.lineWidth = 0.64
    c.strokeStyle = fire
    c.stroke(wing)
    c.fillStyle = fire
    c.fill(vein)
    c.fillStyle = '#ffad86'
    c.fill(flecks)
    c.restore()
  }
  c.fillStyle = '#100711'
  c.fill(body)
  c.strokeStyle = '#ff9c76'
  c.lineWidth = 0.62
  c.stroke(feelers)
}

export function createBrush(ctx: CanvasRenderingContext2D) {
  function scope(
    x: number,
    y: number,
    angle: number,
    size: number,
    alpha: number,
    draw: () => void
  ) {
    if (alpha <= 0 || size <= 0) return
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(size, size)
    ctx.globalAlpha *= clamp(alpha)
    draw()
    ctx.restore()
  }
  function dot(x: number, y: number, s: number, color: string | CanvasGradient) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, s, 0, TAU)
    ctx.fill()
  }
  function halo(x: number, y: number, r: number, color: string) {
    const fill = ctx.createRadialGradient(x, y, 0, x, y, r)
    fill.addColorStop(0, color)
    const edgeColor = color.startsWith('#')
      ? color.slice(0, 7) + '00'
      : color.replace(/,[^,]+\)$/, ',0)')
    fill.addColorStop(1, edgeColor)
    dot(x, y, r, fill)
  }
  function line(points: number[][], color: string, w = 1) {
    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    for (const pt of points.slice(1)) {
      if (pt.length === 2) ctx.lineTo(pt[0], pt[1])
      else if (pt.length === 4) ctx.quadraticCurveTo(pt[0], pt[1], pt[2], pt[3])
      else ctx.bezierCurveTo(pt[0], pt[1], pt[2], pt[3], pt[4], pt[5])
    }
    ctx.lineWidth = w
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function shape(path: Path2D, fill: string | CanvasGradient, stroke?: string, width = 1) {
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.stroke(path)
    }
  }
  function glint(x: number, y: number, size: number, color: string, alpha = 1) {
    scope(x, y, 0, size, alpha, () => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -1.6)
      ctx.quadraticCurveTo(0.08, -0.08, 1, 0)
      ctx.quadraticCurveTo(0.08, 0.08, 0, 1.6)
      ctx.quadraticCurveTo(-0.08, 0.08, -1, 0)
      ctx.quadraticCurveTo(-0.08, -0.08, 0, -1.6)
      ctx.fill()
    })
  }
  const maple = new Path2D(
    'M0 4L-6 6 -4 4 -10 4 -6 1 -13 -4 -9 -4 -10 -7 -4 -3 -6 -12 -2 -6 0 -16 2 -6 6 -12 4 -3 10 -7 9 -4 13 -4 6 1 10 4 4 4 6 6Z'
  )
  function leaf(x: number, y: number, r: number, s: number, a: number, u: number) {
    scope(x, y, r, s, a, () => {
      ctx.scale(0.3 + 0.7 * Math.abs(cos(u)), 1)
      const g = ctx.createLinearGradient(0, -13, 3, 7)
      g.addColorStop(0, '#f98129')
      g.addColorStop(1, '#a0160b')
      shape(maple, g, '#8c341858', 0.6)
      line(
        [
          [0, -12],
          [0, 3],
          [-1, 8, 2, 11]
        ],
        '#9b331c',
        0.75
      )
      for (const side of [-1, 1])
        line(
          [
            [side * 10, -4],
            [0, 3],
            [side * 5, -8]
          ],
          '#edaf6a',
          0.54
        )
    })
  }
  const plume = new Path2D(
    'M-18 4Q-15 -8 0 -6L-3 -3 3 -6Q10 -6 18 -11Q16 -6 11 -2L7 -2 9 0Q4 5 -5 4L-10 2 -8 4Z'
  )
  function feather(x: number, y: number, r: number, s: number, a: number, bright: boolean) {
    scope(x, y, r, s, a, () => {
      shape(plume, bright ? '#fffdf2' : '#eee1bb', bright ? '#f8e4bd' : '#98763f', 0.55)
      line(
        [
          [-25, 6],
          [-4, 3, 6, 0, 17, -10]
        ],
        bright ? '#ba9a60' : '#85613f',
        0.95
      )
      for (let j = -13; j < 6; j += 3)
        line(
          [
            [j, 1 - j * 0.21],
            [j + 3, -3 - j * 0.05]
          ],
          '#a787544d',
          0.6
        )
    })
  }
  function butterfly(x: number, y: number, rot: number, s: number, a: number, t: number) {
    scope(x, y, rot, s, a, () => paintButterfly(ctx, t))
  }
  const fragment = new Path2D('M0 -11L4 -2 2 8 -4 2Z')
  function shard(x: number, y: number, r: number, s: number, a: number) {
    scope(x, y, r, s, a, () => {
      shape(fragment, '#e49bdc', '#8c5388', 0.65)
      line(
        [
          [0, -10],
          [-1, 1],
          [2, 7]
        ],
        '#fff4ff',
        1.4
      )
      line(
        [
          [-4, 2],
          [-1, 1],
          [4, -2]
        ],
        '#b062bd',
        0.7
      )
    })
  }
  function jewel(x: number, y: number, s: number, alpha: number) {
    scope(x, y, 0, s, alpha, () => {
      halo(0, 0, 55, '#fa87ef99')
      const fill = ctx.createRadialGradient(-5, -7, 0, 0, 0, 19)
      for (const [k, v] of [
        [0, '#fff'],
        [0.26, '#fddfff'],
        [0.7, '#e097de'],
        [0.91, '#a14f9e'],
        [1, '#ffdbfb']
      ] as const)
        fill.addColorStop(k, v)
      dot(0, 0, 19, fill)
      line(
        [
          [5, 15],
          [15, 11, 15, 2]
        ],
        '#fff3ffbb',
        2
      )
      glint(-8, -10, 6, '#fff')
    })
  }
  const arrowhead = new Path2D('M0 0L-21 -6 -15 0 -21 6Z')
  function arrow(x: number, y: number, r: number, s: number, alpha: number) {
    scope(x, y, r, s, alpha, () => {
      line(
        [
          [-171, 0],
          [-10, 0]
        ],
        '#672920',
        3.1
      )
      line(
        [
          [-171, -1],
          [-10, -1]
        ],
        '#ffcca2',
        1.1
      )
      shape(arrowhead, '#7f4657', '#ffd4ce', 0.7)
      for (const sign of [-1, 1]) {
        seq(10, (j) =>
          line(
            [
              [-120 - j * 4, sign],
              [-134 - j * 4, 8 * sign]
            ],
            '#9a6259',
            3.8
          )
        )
        seq(10, (j) =>
          line(
            [
              [-120 - j * 4, sign],
              [-134 - j * 4, 8 * sign]
            ],
            '#fff7e7',
            3
          )
        )
      }
      halo(-6, 0, 30, '#fb90e9')
      glint(-5, 0, 9, '#fff8ce')
    })
  }
  function shield(x: number, y: number, s: number, a: number, t: number) {
    scope(x, y, 0, s, a, () => {
      const b = new Path2D('M-32 -30H32V3Q32 18 0 35Q-32 18 -32 3Z')
      shape(b, '#1d3831', '#c09854', 2.4)
      for (const sign of [-1, 1]) {
        ctx.save()
        ctx.scale(sign, 1)
        seq(6, (j) => {
          const k = ease((t - 0.04 * j) * 3)
          const u = 5 + j * 4
          const end = (38 - j * 3) * k + 4
          const top = u - (44 - j * 4) * k
          const blade = new Path2D()
          blade.moveTo(1, u - 7)
          blade.quadraticCurveTo(end - 5, top + 17, end, top)
          blade.quadraticCurveTo(end + 3, top + 20, 1, u + 1)
          shape(blade, sign === 1 ? '#eee8ca' : '#8bb8c5', '#273e37', 0.88)
        })
        ctx.restore()
      }
      line(
        [
          [0, -18],
          [0, 26]
        ],
        '#dfb66e',
        1.4
      )
    })
  }

  return {
    scope,
    dot,
    halo,
    line,
    shape,
    glint,
    leaf,
    feather,
    butterfly,
    shard,
    jewel,
    arrowhead,
    arrow,
    shield
  }
}
