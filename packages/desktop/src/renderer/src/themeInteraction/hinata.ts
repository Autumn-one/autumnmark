import { focus, type Frame } from './arcs/ink'
import type { Point } from './canvas'

type Pen = CanvasRenderingContext2D
const turn = 2 * Math.PI
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3

function lionPaths() {
  return {
    mane: new Path2D(
      'M16 -19 Q4 -39 -22 -40 L-13 -32 Q-40 -38 -49 -48 Q-46 -32 -29 -25 ' +
      'Q-54 -30 -68 -20 Q-49 -21 -39 -11 Q-55 -14 -72 2 Q-51 -4 -40 3 ' +
      'Q-59 10 -61 26 Q-45 14 -34 16 Q-43 25 -47 40 Q-24 25 -18 29 L-26 44 ' +
      'Q-7 39 13 24 L1 3Z'
    ),
    head: new Path2D(
      'M-28 -8 C-45 -26 -26 -39 -15 -24 Q3 -30 15 -17 L16 -11 L27 -4 ' +
      'Q31 3 24 9 L13 6 L2 5 Q1 16 18 19 L22 17 L19 25 Q9 36 -6 21 ' +
      'L-21 28 L-14 16 L-39 19 L-28 6 L-45 5 L-23 -4Z'
    ),
    brow: new Path2D('M-22 -16 Q-13 -17 12 -9 Q5 -7 0 -3 Q-14 -5 -22 -16Z'),
    eye: new Path2D('M-13 -13 Q-1 -12 9 -8 Q-5 -4 -13 -13Z'),
    nose: new Path2D('M17 -4 Q21 -6 28 -4 L24 2 L20 1Z'),
    mouth: new Path2D('M-2 2 Q12 2 25 7 Q14 9 21 19 Q13 25 7 19 Q1 14 -2 2Z'),
    fangs: new Path2D('M15 5 L21 6 Q21 11 16 15Z M8 4 L13 5 L10 10Z M14 20 L18 20 L13 14Z'),
    crest: new Path2D(
      'M-30 -18 Q-32 -32 -18 -22 Q-25 -23 -30 -18 M11 -3 L19 3 L11 2 ' +
      'M-16 -20 Q-3 -29 12 -16 Q-1 -21 -16 -20 M-26 6 Q-16 -3 -8 -2 L-14 1Z ' +
      'M-26 11 Q-11 3 -5 -2 Q-9 7 -26 11 M-10 14 Q4 25 17 24 Q1 30 -10 14'
    )
  }
}

let paths: ReturnType<typeof lionPaths> | undefined

function drawLion(g: Pen, t: number) {
  paths ??= lionPaths()
  const blue = g.createLinearGradient(-54, -31, 12, 30)
  blue.addColorStop(0, '#8e98ff66')
  blue.addColorStop(0.33, '#405dcb')
  blue.addColorStop(0.68, '#148fee')
  blue.addColorStop(1, '#85f6ff')
  g.fillStyle = blue
  g.strokeStyle = '#85eaff'
  g.lineWidth = 1.5
  g.fill(paths.mane)
  g.stroke(paths.mane)

  for (let i = 0; i < 9; i++) {
    const y = (i - 4) * 7
    const wave = Math.sin(t * 15 + i * 1.2)
    const tip = -71 - i % 3 * 7 + wave * 8
    const end = y * 1.6 + wave * 13
    g.beginPath()
    g.moveTo(-7, y * 0.5)
    g.bezierCurveTo(-34, y * 1.7 + wave * 17, -58, y - 19, tip, end)
    g.bezierCurveTo(-59, y - 4, -33, y * 1.7 + wave * 21, -7, y * 0.5)
    g.fillStyle = i % 2 ? '#55dfffba' : '#5267d5aa'
    g.fill()
    g.strokeStyle = i % 2 ? '#c8fcff' : '#81aeff'
    g.lineWidth = 0.85
    g.stroke()
  }

  g.fillStyle = blue
  g.fill(paths.head)
  g.lineWidth = 1.6
  g.strokeStyle = '#bffaff'
  g.stroke(paths.head)
  g.fillStyle = '#22439b'
  g.fill(paths.brow)
  g.fill(paths.nose)
  g.fill(paths.mouth)
  g.fillStyle = '#7decff'
  g.fill(paths.crest)
  g.fillStyle = '#fff'
  g.fill(paths.fangs)
  g.shadowBlur = 7
  g.shadowColor = '#91faff'
  g.fill(paths.eye)
}

function shield(g: Pen, t: number, full: boolean, accent: string) {
  const radius = 61 * ease(t / 0.38) + 22 * ease((t - 0.72) / 0.28)
  g.save()
  g.rotate((1 - ease(t / 0.48)) * 1.8 + t * 0.38)
  g.strokeStyle = '#567ed8ab'
  g.lineWidth = 1
  g.beginPath()
  g.arc(0, 0, radius, 0, turn)
  g.stroke()
  g.strokeStyle = '#50cafa'
  g.lineWidth = 2
  for (let i = 0; i < 8; i++) {
    g.rotate(turn / 8)
    g.beginPath()
    g.arc(0, 0, radius + 4, -0.32, 0.32)
    g.stroke()
    if (full) {
      g.fillStyle = '#5854ab'
      for (let j = 0; j < 3; j++) {
        const x = radius + 9 + j * 4
        if (i & (1 << j)) {
          g.fillRect(x, -7, 2.3, 14)
        } else {
          g.fillRect(x, -7, 2.3, 5.5)
          g.fillRect(x, 1.5, 2.3, 5.5)
        }
      }
    }
  }
  g.restore()

  const count = full ? 40 : 22
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + t * 0.8
    const distance = radius + (i * 13 % 29) * Math.sin(t * Math.PI)
    const x = Math.cos(angle) * distance * 1.35
    const y = Math.sin(angle) * distance
    const size = 1.4 + 1.3 * Math.sin(i * 7 + t * 9)
    g.fillStyle = i % 3 ? '#57c8ff' : accent
    g.beginPath()
    g.moveTo(x - size, y)
    g.lineTo(x, y - size * 1.7)
    g.lineTo(x + size, y)
    g.lineTo(x, y + size * 1.7)
    g.fill()
  }
}

function spark(g: Pen, x: number, y: number, progress: number) {
  const u = clamp(progress)
  const arc = Math.min(34, Math.abs(x) * 0.18)
  g.save()
  g.globalAlpha *= 1 - u ** 3
  for (let i = 12; i >= 0; i--) {
    const p = Math.max(0, u - i * 0.027)
    const dx = x * (1 - p)
    const dy = y * (1 - p) - arc * Math.sin(p * Math.PI)
    const r = 1 - i / 13
    g.fillStyle = i === 0 ? '#fffbe6' : '#4775e9'
    g.shadowColor = '#43caff'
    g.shadowBlur = 7
    g.beginPath()
    g.arc(dx, dy, 3.8 * r, 0, turn)
    g.fill()
  }
  g.restore()
}

export function twinLions(point: Point, bounds: DOMRect, full: boolean, accent: string, cover?: DOMRect) {
  const left = Math.max(0, bounds.left)
  const top = Math.max(0, bounds.top, cover?.top ?? bounds.top)
  const right = Math.min(window.innerWidth, bounds.right)
  const bottom = Math.min(window.innerHeight, bounds.bottom, cover?.bottom ?? bounds.bottom)
  // The portraits occupy the right half of the artwork. Wide headings extend the paper to the left.
  const end = cover ? Math.min(right, cover.left + cover.width * 0.5) : right
  const space = cover ? Math.min(end - left, cover.width * 0.18 + (cover.left - left) * 0.45) : right - left
  const reach = cover ? (full ? 1 : 0.78) : (full ? 0.64 : 0.46)
  const scale = Math.max(0, Math.min(reach, space / 360, (bottom - top) / 210))
  const halfWidth = 180 * scale
  const halfHeight = 105 * scale
  const x = cover ? end - halfWidth : Math.max(left + halfWidth, Math.min(point.x, right - halfWidth))
  const y = cover ? (top + bottom) / 2 : Math.max(top + halfHeight, Math.min(point.y, bottom - halfHeight))
  const width = cover ? Math.max(end, Math.min(right, point.x + 12)) - (x - halfWidth) : 2 * halfWidth
  const height = cover ? bottom - top : 2 * halfHeight
  return {
    rect: new DOMRect(x - halfWidth, y - height / 2, width, height),
    duration: cover ? (full ? 1850 : 1420) : (full ? 1120 : 840),
    paint(g: Pen, progress: number) {
      g.translate(halfWidth, height / 2)
      if (cover && progress < 0.21) spark(g, point.x - x, point.y - y, progress / 0.21)
      const t = cover ? clamp((progress - 0.13) / 0.87) : progress
      if (t === 0) return
      g.globalAlpha *= clamp(t * 11)
      g.scale(scale, scale)
      g.lineJoin = 'round'
      shield(g, t, full, accent)
      const arrive = ease(t / 0.34)
      const depart = clamp((t - 0.68) / 0.32) ** 2
      const distance = 65 + 57 * (1 - arrive) + 38 * depart
      const size = (0.35 + arrive * 0.65) * (1 - depart * 0.58)
      for (const side of [-1, 1]) {
        g.save()
        g.translate(side * distance, side * (1 - arrive) * 50 - 4 * Math.sin(t * turn))
        g.scale(-side * size, size)
        g.rotate(0.25 * (1 - arrive) - 0.1 * depart)
        const halo = g.createRadialGradient(-13, 0, 11, -13, 0, 69)
        halo.addColorStop(0, '#196cf59c')
        halo.addColorStop(0.64, '#69e8ff65')
        halo.addColorStop(1, '#54b9ff00')
        g.fillStyle = halo
        g.fillRect(-82, -69, 138, 138)
        drawLion(g, t)
        g.restore()
      }
    }
  }
}

export function lionGuard(g: Pen, f: Frame) {
  focus(g, f)
  if (f.kind === 'hover') {
    spark(g, -26, 17, f.t * 0.86)
    spark(g, 26, 17, f.t * 0.86)
    return
  }
  if (f.kind === 'context') {
    g.scale(0.44, 0.44)
    shield(g, f.t, true, '#9973b5')
    return
  }
  if (f.kind === 'double') {
    g.rotate(f.t * turn)
    for (let j = 0; j < 8; j++) {
      g.rotate(turn / 8)
      g.beginPath()
      g.ellipse(0, -22, 6, 20 * ease(3 * f.t), 0.36, 0, turn)
      g.strokeStyle = j % 2 ? '#9258ab' : '#26bce9'
      g.lineWidth = 2
      g.stroke()
    }
    return
  }
  g.scale(0.37, 0.37)
  shield(g, f.t, f.full, '#ce7137')
  if (f.kind === 'save') {
    g.translate(18, 0)
    drawLion(g, f.t)
    return
  }
  for (const side of [-1, 1]) {
    g.save()
    g.translate((42 + 35 * (1 - ease(f.t * 3))) * side, 0)
    g.scale(-side * 0.78, 0.78)
    drawLion(g, f.t)
    g.restore()
  }
}
