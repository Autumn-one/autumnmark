import { unit as clamp, ease, type Pen } from '../arcs/ink'
import { beginTrailFrame, responseCanvas, type Point } from '../canvas'
import {
  alpha,
  deep,
  dot,
  generator,
  mix,
  place,
  red,
  shadow,
  smooth,
  sparkle,
  textureShadow,
  type Pair
} from './ink'
import { redPetal } from './camellia'
import { rise } from './growth'
import { fragment, tip, vertebra } from './spurs'

const { min, max, round, PI, sin, cos, atan2 } = Math
const stride = 3
const maxLength = 460

interface Sample extends Point {
  stamp: number
  s: number
}

interface Link extends Point {
  s: number
  d: number
  t: number
  fade: number
  angle: number
  nx: number
  ny: number
  w: number
  v: number
  side: number
}

// Sample in units of distance from the tip. This keeps joints connected across mouse polling rates.
function links(history: Sample[], clock: number, life: number) {
  const head = history[history.length - 1].s
  const length = min(head - history[0].s, maxLength)
  const path: Link[] = []
  let cursor = history.length - 1
  for (let d = 0; d <= length; d += stride) {
    const arc = head - d
    while (cursor > 1 && history[cursor - 1].s > arc) cursor--
    const a = history[cursor - 1],
      b = history[cursor]
    const f = clamp((arc - a.s) / (b.s - a.s))
    const t = clamp((clock - mix(a.stamp, b.stamp, f)) / life)
    const fade = 1 - max(rise(d, 301, maxLength - 301), rise(t, 0.56, 0.44))
    if (fade <= 0.001) break
    const w = (26 - (12 * d) / 483) * (0.76 + 0.24 * fade) * (1 - 0.15 * t)
    const v = d * 0.031 - 0.0037 * clock
    path.push({
      x: mix(a.x, b.x, f),
      y: mix(a.y, b.y, f),
      s: arc,
      d,
      t,
      fade,
      w,
      v,
      side: w * (1.24 + 0.23 * sin(v * 0.51)) * sin(v),
      angle: 0,
      nx: 0,
      ny: 0
    })
  }
  for (let j = 0; j < path.length; j++) {
    const point = path[j]
    const prev = path[max(0, j - 4)],
      next = path[min(path.length - 1, j + 4)]
    const angle = atan2(prev.y - next.y, prev.x - next.x)
    const flick = point.t * point.t * 6 * sin(0.035 * point.s + clock * 0.006)
    point.nx = -sin(angle)
    point.ny = cos(angle)
    point.x += flick * point.nx
    point.y += flick * point.ny
    point.angle = angle
  }
  return path
}

const along = (p: Link, across: number): Pair => [p.x + p.nx * across, p.y + p.ny * across]

function paintWhip(g: Pen, path: Link[], clock: number) {
  if (path.length < 2) return
  const head = path[0].s
  const reach = path[path.length - 1].d
  function jointLine(
    a: Link,
    b: Link,
    off1: number,
    off2: number,
    color: string,
    w: number,
    opacity: number
  ) {
    if (w <= 0.06 || opacity <= 0.005) return
    const base = g.globalAlpha
    g.globalAlpha = base * clamp(opacity)
    g.beginPath()
    g.moveTo(...along(a, off1))
    g.lineTo(...along(b, off2))
    g.strokeStyle = color
    g.lineWidth = w
    g.stroke()
    g.globalAlpha = base
  }
  const shaft = min(62, reach * 0.55)
  for (let j = 1; j < path.length; j++) {
    const a = path[j - 1],
      b = path[j]
    const p = b.fade,
      body = ease((a.d - shaft * 0.72) / 24)
    if (body > 0) {
      jointLine(a, b, 0, 0, deep, b.w * 0.7, p * 0.86 * body)
      jointLine(a, b, 0, 0, '#8f201a', b.w * 0.34, p * body)
    }
    jointLine(a, b, a.side, b.side, '#a62b22', 2.9 * body, p)
    const sweep = (0.49 + 0.31 * cos(a.s * 0.16 + 0.4)) * body
    jointLine(a, b, -a.w * 1.04, -b.w * 1.04, deep, body * sweep, p * 0.52)
  }
  let d = shaft
  const chain: Link[] = []
  for (let j = 0; d <= reach && j < 34; j++) {
    const p = path[min(path.length - 1, round(d / stride))]
    chain.push(p)
    d += p.w * 0.78
  }
  for (let i = chain.length - 1; i >= 0; i--) {
    const p = chain[i]
    const size = p.w
    const scale = 0.77 + 0.23 * p.fade
    const offset = p.angle + PI / 2
    const tilt = sin(p.v + 0.77 + clock * 0.0021)
    alpha(g, p.fade, () => {
      place(g, p.x, p.y, offset, scale, scale, () => {
        shadow(g, 1, 3, 0, size * 1.17, size * 0.74, '#0a2b24ce')
        for (const sign of [-1, 1]) {
          const h = size * (1.07 + 0.37 * sin(3 * i + sign + 0.2))
          const wing = size * (0.99 + 0.38 * cos(3 * i + sign)) * 0.97
          if (i % 2 === 0 || i % 3 === sign + 1) {
            tip(g, sign * size * 0.29, 0, sign * wing, h, 1.16, 1 + i)
          }
        }
        g.save()
        textureShadow(g, 2.1, 1.1, '#172722b4')
        g.rotate(0.11 * tilt)
        vertebra(g, size, 0.34 + 0.22 * tilt)
        g.restore()
        if (i % 4 === 0) dot(g, 0, -size * 0.12, size * 0.085, '#961e19')
      })
    })
  }
  if (reach > 4) {
    const front = path[0],
      pivot = path[min(round(shaft / stride), path.length - 1)]
    alpha(g, front.fade, () => {
      g.save()
      textureShadow(g, 2.6, 1, '#151c17aa')
      const s = mix(6, 0, clamp(reach / 52))
      tip(
        g,
        pivot.x,
        pivot.y,
        front.x + s * cos(front.angle),
        front.y + s * sin(front.angle),
        1.47,
        0
      )
      g.restore()
      if (reach >= 61) sparkle(g, front.x, front.y, min(8, reach * 0.071), front.angle - 0.64)
    })
  }
  for (let j = 1; j < path.length; j++) {
    const a = path[j - 1],
      b = path[j]
    const p = a.fade
    if (cos(a.v) > 0 && a.d > shaft * 0.86) {
      const radius = (0.49 + 0.51 * p) * clamp(cos(a.v) * 4)
      jointLine(a, b, a.side, b.side, '#ab261b', 2.86 * radius, p)
      jointLine(a, b, a.side - 0.7, b.side - 0.7, '#ed7e4c', 0.77 * radius, p)
    }
  }
  const begin = Math.max(0, Math.floor((head - reach) / 17))
  for (let j = begin; j <= Math.floor(head / 17); j++) {
    const p = path[round((head - j * 17) / stride)]
    if (!p || p.d < shaft) continue
    const rand = generator(j * 7919 + 261)
    const sign = j % 2 ? 1 : -1
    const spread = p.w * (1.18 + rand() * 0.99) + 12 * p.t
    const [x, y] = along(p, sign * spread)
    alpha(g, p.fade * smooth((p.d - shaft) / 36), () => {
      if (j % 5 === 2)
        redPetal(
          g,
          x,
          y + 15 * p.t * p.t,
          14 + rand() * 6,
          p.angle + sign * 0.33 + 1.4 * p.t,
          0.72 + 0.2 * cos(j)
        )
      else if (j % 3 === 0) fragment(g, x, y + 11 * p.t, 4 + 6 * rand(), p.angle + 3 * p.t, j)
      else dot(g, x, y, 0.6 + rand() * 2, j % 4 ? deep : red, 0.76 + 2 * rand(), p.angle)
      dot(g, x + rand() * 9, y - 7, 0.64 + rand() * 0.68, deep)
    })
  }
}

export function spineTrail(host: HTMLElement, full: boolean, suppressed: () => boolean) {
  const samples: Sample[] = []
  const scale = full ? 0.515 : 0.375
  const life = full ? 527 : 390
  const size = Math.ceil(2 * scale * (maxLength + 76))
  let pen: Pen | undefined
  let frame = 0
  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    samples.length = 0
    pen?.canvas.remove()
    pen = undefined
  }
  function render(now: number) {
    const last = samples.at(-1)
    if (!last || !pen || now - last.stamp >= life || suppressed()) {
      reset()
      return
    }
    beginTrailFrame(pen, host, { x: last.x * scale, y: last.y * scale }, size)
    pen.scale(scale, scale)
    pen.globalAlpha = full ? 1 : 0.78
    paintWhip(pen, links(samples, now, life), now)
    pen.restore()
    frame = requestAnimationFrame(render)
  }
  function follow(point: Point) {
    if (suppressed()) return
    const stamp = performance.now()
    const x = point.x / scale,
      y = point.y / scale
    const last = samples.at(-1)
    if (!last || stamp - last.stamp > 238) {
      samples.length = 0
      samples.push({ x, y, stamp, s: 0 })
      return
    }
    const distance = Math.hypot(x - last.x, y - last.y)
    if (distance < 0.7) return
    const s = last.s + distance
    samples.push({ x, y, stamp, s })
    while (samples.length > 2 && (s - samples[1].s > maxLength || stamp - samples[1].stamp > life))
      samples.shift()
    if (!pen) {
      pen = responseCanvas(size, size, 'spine')
      if (!pen) return
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
    }
    if (!frame) frame = requestAnimationFrame(render)
  }
  return { follow, reset }
}
