import { focus, type Frame } from './arcs/ink'
import { positionCanvas, responseCanvas, type Point } from './canvas'

type Pen = CanvasRenderingContext2D
const ink = '#294c43'
const vermilion = '#ae382e'
const turn = Math.PI * 2
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const rise = (v: number) => 1 - (1 - clamp(v)) ** 3

function ivory(g: Pen, halfWidth: number) {
  const bone = g.createLinearGradient(-halfWidth, 0, halfWidth, 0)
  bone.addColorStop(0, '#9a8369')
  bone.addColorStop(0.24, '#ddcbb1')
  bone.addColorStop(0.6, '#fffdf0')
  bone.addColorStop(1, '#bda587')
  return bone
}

function disc(g: Pen, x: number, y: number, radius: number, color: string) {
  g.beginPath()
  g.arc(x, y, radius, 0, turn)
  g.fillStyle = color
  g.fill()
}

export function spike(g: Pen, height: number, width: number, bend: number) {
  if (height < 1) return
  g.beginPath()
  g.moveTo(-width, 0)
  g.quadraticCurveTo(-width * 0.65, -height * 0.64, bend, -height)
  g.quadraticCurveTo(width + bend * 0.6, -height * 0.57, width, 0)
  g.quadraticCurveTo(0, width * 0.8, -width, 0)
  g.fillStyle = ivory(g, width)
  g.fill()
  g.strokeStyle = ink
  g.lineWidth = 0.95
  g.stroke()
  g.beginPath()
  g.moveTo(-width * 0.48, -1)
  g.quadraticCurveTo(-width * 0.37, -height * 0.35, bend * 0.7, -height * 0.78)
  g.strokeStyle = '#897359'
  g.stroke()
}

function bloom(g: Pen, t: number, full: boolean) {
  const count = full ? 14 : 10
  for (let i = 0; i < count; i++) {
    const growth = rise((t - i % 3 * 0.038) / 0.33)
    const radius = 12 + 10 * growth + 26 * t * t
    g.save()
    g.rotate(i * turn / count + 0.09 * growth)
    g.translate(0, -radius)
    const length = i % 2 ? 28 : 46
    spike(g, length * growth * (1 - t ** 3), 4.6 * growth, i % 2 ? -6 : 7)
    disc(g, 0, 0, 1.9, vermilion)
    g.rotate(Math.PI / count)
    disc(g, 3, -38 * growth, 1.7 * (1 - t), i % 3 ? ink : vermilion)
    g.restore()
  }
}

function grove(g: Pen, t: number, full: boolean) {
  g.translate(0, 43)
  disc(g, 27, -26 - 40 * rise(t / 0.52), 22, '#c45642bc')
  for (let layer = 0; layer < 2; layer++) {
    g.save()
    if (!layer) g.globalAlpha *= 0.52
    const count = full ? 8 : 5
    for (let i = -count; i <= count; i++) {
      const x = (i + (layer ? 0 : 0.37)) * 97 / count
      const growth = rise((t - Math.abs(x) * 0.0022 - layer * 0.075) / 0.31)
      const height = (68 + 29 * Math.cos(4 * i + layer) - Math.abs(x) * 0.38) * growth
      g.save()
      g.translate(x, layer * 5)
      spike(g, height, (layer ? 6 : 4) * growth, 10 * Math.sin(i * 3.7) + x * 0.12)
      g.restore()
    }
    g.restore()
  }
  g.fillStyle = ink
  g.fill(new Path2D('M-115 5L-74 1L-67 4L-31 0L-17 2L7 -3L41 2L60 0L99 4L115 5L63 8L76 10L-59 9L-34 7Z'))
  for (let i = 0; i < 3; i++) {
    g.save()
    g.translate(-45 + t * 76 + i * 15, -68 - t * 21 + i % 2 * 7)
    g.scale(1, Math.cos(t * 19 + i))
    g.strokeStyle = ink
    g.lineWidth = 1.6
    g.stroke(new Path2D('M-6 -2Q-2 -2 0 1Q2 -2 6 -2'))
    g.restore()
  }
}

function seal(g: Pen, t: number) {
  const crossing = rise(t / 0.39)
  for (const side of [-1, 1]) {
    g.save()
    g.translate(side * 42 * (1 - crossing), 8 * (1 - crossing))
    g.rotate(side * (0.3 - 1.08 * crossing))
    g.fillStyle = ivory(g, 7)
    g.strokeStyle = ink
    g.lineWidth = 1.6
    const blade = new Path2D('M0 -61Q-9 -35 -7 -13Q-6 -4 -10 6L-6 5L-4 29Q-15 42 0 40Q15 42 4 29L6 5L10 6Q6 -4 7 -13Q9 -35 0 -61Z')
    g.fill(blade)
    g.stroke(blade)
    g.beginPath()
    g.moveTo(0, -48)
    g.lineTo(-2, -7)
    g.strokeStyle = '#ae987a'
    g.stroke()
    g.fillStyle = vermilion
    g.fillRect(-5, 12, 10, 17)
    g.strokeStyle = '#f5b17e'
    g.stroke(new Path2D('M-4 18L4 14M-4 23L4 19M-4 28L4 24'))
    g.restore()
  }
  const impact = clamp((t - 0.29) / 0.19)
  if (!impact) return
  g.translate(0, -32 * (1 - impact))
  g.rotate(-0.09)
  g.globalAlpha *= impact
  const scale = 1 + 0.4 * (1 - impact)
  g.scale(scale, scale)
  g.fillStyle = vermilion
  g.fillRect(-17, -17, 34, 34)
  g.strokeStyle = '#fff0cd'
  g.lineWidth = 1.25
  g.strokeRect(-14.5, -14.5, 29, 29)
  g.font = 'bold 24px KaiTi, "Noto Serif SC", serif'
  g.fillStyle = '#fff4dc'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('存', 0, 1)
}

export type BoneEffect = 'spikes' | 'forest' | 'seal'

export function boneResponse(kind: BoneEffect, point: Point, bounds: DOMRect, full: boolean) {
  const forest = kind === 'forest'
  const stamp = kind === 'seal'
  const size = forest ? 256 : 166
  const scale = Math.min(full ? 1 : 0.68, bounds.width / size, bounds.height / 166)
  const width = size * scale
  const height = (forest ? 130 : 166) * scale
  const x = stamp ? Math.min(point.x, bounds.right - width / 2) : point.x
  // Root the grove above the selected word unless it would be clipped by the top edge.
  const top = Math.max(bounds.top, 0)
  let y = point.y - height / 2
  if (forest) y = point.y - height - 4 < top ? point.y + 12 : point.y - height - 4
  if (stamp) y = Math.max(top, Math.min(y, bounds.bottom - height))
  const rect = new DOMRect(x - width / 2, y, width, height)
  return {
    rect,
    duration: forest ? 1350 : stamp ? 1140 : 730,
    paint(g: Pen, t: number) {
      g.translate(width / 2, height / 2)
      g.scale(scale, scale)
      g.lineJoin = 'round'
      if (forest) grove(g, t, full)
      else if (stamp) seal(g, t)
      else bloom(g, t, full)
    }
  }
}

interface Joint extends Point {
  angle: number
  time: number
}

export function spineTrail(host: HTMLElement, full: boolean) {
  const spacing = full ? 13 : 10
  const limit = full ? 17 : 12
  const lifetime = full ? 520 : 390
  const radius = spacing * (limit + 2)
  const joints: Joint[] = []
  const body = new Path2D('M-6 2L-4 -2Q-5 -5 -7 -8L0 -5L5 -6L4 -2Q7 0 4 3L5 6L1 5L-6 8L-4 3Z')
  const ridge = new Path2D('M-4 -3L2 -2L-2 1L3 2M-4 4L-1 2')
  let last: (Point & { time: number }) | undefined
  let pen: Pen | undefined
  let frame = 0
  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    pen?.canvas.remove()
    pen = undefined
    last = undefined
    joints.length = 0
  }
  function render(now: number) {
    while (joints.length && now - joints[0].time > lifetime) joints.shift()
    if (!last || !joints.length || !pen) {
      reset()
      return
    }
    const left = last.x - radius
    const top = last.y - radius
    pen.clearRect(0, 0, radius * 2, radius * 2)
    pen.save()
    positionCanvas(pen, host.getBoundingClientRect(), left, top)
    pen.translate(-left, -top)
    for (const joint of joints) {
      const strength = clamp(1 - (now - joint.time) / lifetime)
      const size = spacing / 13 * (0.6 + strength * 0.4)
      pen.save()
      pen.translate(joint.x, joint.y)
      pen.rotate(joint.angle)
      pen.globalAlpha = strength * (full ? 0.96 : 0.72)
      pen.fillStyle = vermilion
      pen.fillRect(-spacing / 2, -1, spacing, 2)
      pen.scale(size, size)
      pen.fillStyle = ivory(pen, 6)
      pen.fill(body)
      pen.strokeStyle = ink
      pen.lineWidth = 1.1
      pen.stroke(body)
      pen.stroke(ridge)
      pen.restore()
    }
    pen.restore()
    frame = requestAnimationFrame(render)
  }
  function follow(point: Point) {
    const from = last
    const now = performance.now()
    if (!from || now - from.time > lifetime) {
      last = { ...point, time: now }
      return
    }
    const dx = point.x - from.x
    const dy = point.y - from.y
    const distance = Math.hypot(dx, dy)
    const count = Math.floor(distance / spacing)
    if (!count) return
    // Sample by distance to keep the chain connected at different mouse polling rates.
    const angle = Math.atan2(dy, dx)
    for (let i = Math.max(1, count - limit + 1); i <= count; i++) {
      const fraction = i * spacing / distance
      joints.push({ x: from.x + dx * fraction, y: from.y + dy * fraction, angle, time: now })
    }
    last = joints[joints.length - 1]
    if (joints.length > limit) joints.splice(0, joints.length - limit)
    if (!pen) pen = responseCanvas(radius * 2, radius * 2, 'spine')
    if (!frame) frame = requestAnimationFrame(render)
  }
  return { follow, reset }
}

export function ivoryDance(g: Pen, f: Frame) {
  focus(g, f)
  const { t, full, slot } = f
  if (f.kind === 'context') {
    for (const side of [-1, 1]) {
      for (let j = -2; j <= 2; j++) {
        g.save()
        g.translate(side * 5, j * 12)
        g.rotate(side * Math.PI / 2)
        spike(g, (33 - 2 * j * j) * rise(t * 3 - 0.15 * Math.abs(j)), 3, -side * 12)
        g.restore()
      }
    }
    disc(g, 0, 0, 6, vermilion)
    return
  }
  if (f.kind === 'reward' || slot === 2) {
    g.scale(0.56, 0.56)
    bloom(g, t, full)
    return
  }
  if (slot === 5) {
    g.scale(0.78, 0.78)
    grove(g, t, full)
    return
  }
  if (slot === 4) {
    g.rotate(-0.42)
    for (let i = 0; i < 18; i++) {
      const p = i / 18
      g.save()
      g.translate((p - 0.5) * 137, 13 * Math.sin(p * 12 - 9 * t))
      g.rotate(1.4 + 0.76 * Math.cos(p * 12 - 9 * t))
      spike(g, 22 * rise(3 * t - p), 5, 4)
      g.restore()
    }
    return
  }
  for (let i = -5; i <= 5; i++) {
    const grow = rise(t * 3 - Math.abs(i) * 0.19)
    g.save()
    if (slot === 3) {
      g.rotate(i * turn / 11 + t)
      g.translate(0, -8)
    } else {
      g.translate(i * 9, -38 + Math.abs(i) * 3)
      g.rotate(Math.PI + 0.21 * Math.sin(t * 5 + i * 0.6))
    }
    spike(g, (slot === 3 ? 34 : 62 - 6 * Math.abs(i)) * grow, 4 * grow, 7 * Math.sin(i * 4 + t))
    disc(g, 0, 0, 2 * grow, vermilion)
    g.restore()
  }
}
