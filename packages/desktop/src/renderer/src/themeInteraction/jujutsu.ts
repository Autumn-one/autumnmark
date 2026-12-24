import type { Point } from './canvas'
import type { Scene } from '../themeExperience/registry'

type Pen = CanvasRenderingContext2D
const frost = '#89d2ff'
const colors: Record<Technique, string> = {
  void: '#467fff',
  stamp: '#ff4152',
  dust: '#80caff',
  tap: '#467fff',
  blue: '#3896ff',
  red: '#ff3b51',
  flash: '#ff263e',
  purple: '#ac62ff',
  bolt: '#b58aff',
  slash: '#fe384f',
  cut: '#ffc0ad',
  shadow: '#66dec9',
  nail: '#ff9849',
  echo: '#84bcff'
}

export function isTechnique(kind: string): kind is Technique {
  return Object.hasOwn(colors, kind)
}

const duration = {
  void: 1950,
  blue: 1250,
  red: 1170,
  purple: 1850,
  flash: 1060,
  shadow: 1680,
  nail: 1360,
  bolt: 1220,
  echo: 1450,
  cut: 900,
  slash: 1420,
  stamp: 1510,
  dust: 620,
  tap: 780
}
const tau = Math.PI * 2
const { sin, cos, min, max } = Math
const clamp = (v: number) => min(1, max(0, v))

function rand(i: number) {
  const t = sin(i * 341.438 + 77.37) * 12458.817
  return t - Math.floor(t)
}
const ease = (progress: number) => 1 - (1 - progress) ** 3
const fade = (progress: number) => sin(Math.PI * clamp(progress))
// Fixed samples keep each strand on the same path across animation frames.
const grain = Array.from({ length: 180 }, (_, i) => [
  rand(i),
  rand(i + 1523),
  rand(i + 3421),
  rand(i + 5700),
  rand(i + 8400)
])

function line(
  ctx: Pen,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ink: string,
  w: number,
  alpha: number
) {
  ctx.globalAlpha = clamp(alpha)
  ctx.lineWidth = w
  ctx.strokeStyle = ink
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

function circle(
  ctx: Pen,
  x: number,
  y: number,
  r: number,
  ink: string,
  opacity: number,
  w = 0,
  start = 0,
  end = tau
) {
  if (r <= 0 || opacity <= 0) return
  ctx.globalAlpha = clamp(opacity)
  ctx.beginPath()
  ctx.arc(x, y, r, start, end)
  if (w) {
    ctx.lineWidth = w
    ctx.strokeStyle = ink
    ctx.stroke()
  } else {
    ctx.fillStyle = ink
    ctx.fill()
  }
}

function bloom(ctx: Pen, x: number, y: number, r: number, color: string, alpha: number) {
  if (r <= 0 || alpha < 0.002) return
  const bg = ctx.createRadialGradient(x, y, 0, x, y, r)
  bg.addColorStop(0, color)
  bg.addColorStop(0.28, color + '86')
  bg.addColorStop(0.63, color + '29')
  bg.addColorStop(1, color + '00')
  ctx.fillStyle = bg
  ctx.globalAlpha = clamp(alpha)
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function flare(ctx: Pen, x: number, y: number, r: number, color: string, a: number) {
  bloom(ctx, x, y, r * 2.6, color, 0.52 * a)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, 0.09)
  bloom(ctx, 0, 0, r * 3, color, a)
  bloom(ctx, 0, 0, r * 1.9, '#ffffff', 0.9 * a)
  ctx.restore()
  circle(ctx, x, y, r * 0.108, '#f3fbff', a)
}

function trail(
  c: Pen,
  progress: number,
  ink: string,
  count: number,
  range: number,
  inward = false
) {
  if (progress < 0 || progress > 1) return
  c.save()
  for (let i = 0; i < count; i++) {
    const [a, b, d, e, f] = grain[i]
    const u = clamp((progress - f * 0.18) / (1 - f * 0.28))
    const t = inward ? 1 - u * u : ease(u)
    const r = (0.25 + 0.75 * d) * range
    const angle = a * tau + (inward ? 2.6 * t : 0)
    const x = r * t * cos(angle)
    const y = r * t * sin(angle)
    const alpha = clamp(fade(u) * 1.7)
    const k = t - (inward ? -1 : 1) * (0.008 + e ** 4 * 0.17) * (inward ? 0.4 + u : 1 - u)
    line(
      c,
      x,
      y,
      r * k * cos(angle),
      r * k * sin(angle),
      i % 5 ? ink : '#ffffff',
      0.35 + b * 1.65,
      alpha
    )
    if (i % 7 === 0) bloom(c, x, y, 2 + e * 7, ink, alpha * 0.81)
  }
  c.restore()
}

function energy(c: Pen, x: number, y: number, r: number, ink: string, t: number, power: number) {
  if (r < 0.5) return
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = 'lighter'
  bloom(c, 0, 0, r * 2.8, ink, power * 0.59)
  for (let i = 0; i < 32; i++) {
    const [a, b, d, e] = grain[i]
    const angle = a * tau + t * (2.5 + d * 4.5) * (i % 2 ? 1 : -1)
    circle(
      c,
      0,
      0,
      (0.63 + b * 0.54) * r,
      ink,
      power * (0.37 + 0.63 * e),
      0.5 + e * 1.3,
      angle,
      angle + d * 1.85
    )
  }
  bloom(c, 0, 0, r, ink, power)
  bloom(c, 0, 0, r * 0.52, '#e5faff', power)
  flare(c, 0, 0, r * 0.99, ink, power)
  c.restore()
}

function wave(c: Pen, progress: number, color: string, r: number, scale = 1) {
  if (progress <= 0 || progress >= 1) return
  c.save()
  c.scale(1, scale)
  const size = ease(progress) * r
  const alpha = (1 - progress) ** 1.38
  circle(c, 0, 0, size, color, alpha * 0.46, 6)
  circle(c, 0, 0, size, '#e5faff', alpha * 1.3, 1.45)
  circle(c, 0, 0, size * 0.9, color, alpha, 0.8)
  c.restore()
}

function domain(c: Pen, progress: number, color: string) {
  const a = fade(progress) ** 0.64
  const r = 105 * (0.53 + 0.68 * ease(progress))
  c.save()
  c.rotate(-0.24)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 155; i++) {
    const [u, b, d, f, e] = grain[i]
    const t = (b + progress * 1.5) % 1
    const s = r * (0.75 + 1.71 * t * t)
    const x = cos(u * tau)
    const y = sin(u * tau)
    const alpha = fade(t) * a
    const k = s * (1 + 0.19 * f)
    line(c, s * x, s * y, k * x, k * y, i % 3 ? color : frost, 0.3 + 1.1 * d, alpha)
    if (i % 8 === 0) flare(c, s * x, s * y, 5 * e, frost, alpha)
  }
  for (let i = 0; i < 85; i++) {
    const [u, b, d, f] = grain[i]
    const t = u * tau + progress * (1 + d * 4)
    const s = r * (0.8 + 0.42 * b)
    circle(
      c,
      0,
      0,
      s,
      i % 4 ? color : frost,
      a * (0.25 + d * 0.66),
      0.45 + f * 0.96,
      t,
      t + 0.09 + 0.57 * d
    )
    if (i % 6 === 0) bloom(c, s * cos(t), s * sin(t), 16 + 24 * d, color, a * 0.61)
  }
  circle(c, 0, 0, r * 1.06, frost, a, 1.1)
  circle(c, 0, 0, r * 0.88, '#e2faff', a, 0.9)
  for (let i = 0; i < 3; i++) {
    const t = (i * tau) / 3 + progress * 3
    flare(c, r * cos(t), r * sin(t), 30, frost, a)
  }
  c.restore()
}

function lightning(c: Pen, progress: number, color: string, black: boolean) {
  const s = ease(min(progress * 4, 1))
  const fadeOut = clamp((1 - progress) * 1.7)
  const a = clamp(progress * 18) * fadeOut
  c.save()
  c.scale(s, s)
  if (black) {
    c.globalCompositeOperation = 'source-over'
    bloom(c, 0, 0, 108, '#05020c', a)
  }
  const jitter = progress < 0.19 ? Math.floor(progress * 28) : 5
  for (let i = 0; i < 10; i++) {
    const k = i * 23 + jitter
    const rot = (i * tau) / 10 + 0.22 * rand(k)
    const r = (0.47 + 0.53 * rand(k + 7)) * (i % 3 === 0 ? 196 : 146)
    c.save()
    c.rotate(rot)
    const path = new Path2D()
    const pts = [[0, 0]]
    for (let j = 1; j <= 9; j++)
      pts.push([(r * j) / 9, (rand(k + 10 + j) - 0.5) * r * 0.23 + sin(j * 2) * 5])
    for (let j = 0; j < pts.length; j++) {
      const [x, y] = pts[j]
      path.lineTo(x, y - (9 - j) * 0.68)
    }
    for (let j = 9; j >= 0; j--) {
      const [x, y] = pts[j]
      path.lineTo(x - 3, y + (9 - j) * 0.9)
    }
    path.closePath()
    c.lineJoin = 'bevel'
    c.shadowColor = color
    c.shadowBlur = 9
    c.strokeStyle = color
    c.lineWidth = 4.5 * fadeOut
    c.globalAlpha = a
    c.stroke(path)
    c.shadowBlur = 0
    c.strokeStyle = black ? '#ff8371' : '#fcf2ff'
    c.lineWidth = 0.97
    c.stroke(path)
    c.fillStyle = black ? '#05020b' : '#ddd2ff'
    c.fill(path)
    c.restore()
  }
  c.globalCompositeOperation = 'lighter'
  trail(c, progress, color, 78, 178)
  flare(c, 0, 0, 48 * (1 - progress), color, a)
  c.restore()
}

function cuts(c: Pen, progress: number, color: string, many: boolean) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  const n = many ? 8 : 1
  for (let i = 0; i < n; i++) {
    const t = clamp((progress - i * 0.055) * 1.85)
    if (!t || t >= 1) continue
    const a = clamp((1 - t) * 1.75)
    c.save()
    c.rotate(i % 2 ? 0.86 : -0.52)
    if (i) c.translate(0, (i % 4 < 2 ? 1 : -1) * (14 + Math.floor(i / 4) * 28))
    const r = 210
    const tip = (ease(min(t * 3, 1)) * 2 - 1) * r
    const tail = -r + 2 * r * t * t
    line(c, tail, 0, tip, 0, color, 7, a * 0.27)
    line(c, tail, 0, tip, 0, color, 2.2, a)
    line(c, tail, 0, tip, 0, '#fff7f1', 0.95, a)
    flare(c, tip, 0, 19, color, a)
    c.restore()
  }
  trail(c, progress, color, 50, 135)
  c.restore()
}

function stamp(c: Pen, progress: number, col: string) {
  const a = clamp((1 - progress) * 2) * clamp(progress * 10)
  c.save()
  c.rotate(-0.21)
  const s = 0.9 + 1.4 * (1 - clamp(progress * 4)) ** 3
  c.scale(s, s)
  c.shadowBlur = 12
  c.shadowColor = col
  c.globalAlpha = a
  c.lineWidth = 2
  c.strokeStyle = '#ff8376'
  c.fillStyle = '#641420'
  c.fillRect(-26, -26, 52, 52)
  c.strokeRect(-26, -26, 52, 52)
  c.lineWidth = 1
  c.strokeRect(-22, -22, 44, 44)
  c.fillStyle = '#ffe5cf'
  c.font = '36px "Jujutsu Brush", KaiTi, serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('封', 0, 1)
  c.restore()
  trail(c, clamp((progress - 0.18) / 0.82), '#ff6151', 38, 97)
}

function spell(c: Pen, progress: number, kind: Technique, col: string) {
  const a = fade(progress)
  c.globalCompositeOperation = 'lighter'
  if (kind === 'void') {
    domain(c, progress, col)
  } else if (kind === 'blue') {
    trail(c, progress, col, 180, 177, true)
    energy(c, 0, 0, 33 * a ** 0.6, col, progress, a)
    circle(c, 0, 0, (1 - progress) * 124, col, a ** 2, 1.5)
  } else if (kind === 'red') {
    energy(c, 0, 0, 35 * fade(clamp(progress * 1.7)), col, progress, a)
    for (let i = 0; i < 3; i++) wave(c, (progress - i * 0.091) * 1.17, col, 143 - i * 18)
    trail(c, progress, col, 130, 197)
  } else if (kind === 'purple') {
    const f = clamp(progress / 0.49)
    if (progress < 0.51) {
      const x = (1 - f ** 2) * 100
      const y = sin(f * tau) * 21
      for (const side of [-1, 1]) {
        const shade = side === 1 ? colors.red : colors.blue
        energy(c, x * side, y * side, 22 * clamp(f * 6), shade, progress * 2, clamp(f * 6))
      }
    }
    const t = clamp((progress - 0.45) / 0.55)
    energy(c, 0, 0, 38 * fade(t) ** 0.67, col, t, fade(t))
    wave(c, t, col, 141)
    trail(c, t, col, 175, 198)
    c.save()
    c.rotate(-0.12)
    c.scale(1, 0.14)
    bloom(c, 0, 0, 245 * ease(t), '#b072ff', fade(t))
    bloom(c, 0, 0, 188 * ease(t), '#ffeaff', fade(t) ** 3)
    c.restore()
  } else if (kind === 'flash' || kind === 'bolt') {
    lightning(c, progress, col, kind === 'flash')
  } else if (kind === 'slash' || kind === 'cut') {
    cuts(c, progress, col, kind === 'slash')
  } else if (kind === 'shadow') {
    c.globalCompositeOperation = 'source-over'
    c.scale(1, 0.47)
    circle(c, 0, 0, 131 * ease(progress), '#02090f', a * 0.88)
    for (let i = 0; i < 5; i++) wave(c, progress * 1.38 - i * 0.124, col, 165)
    for (let i = 0; i < 48; i++) {
      const [b, d, e] = grain[i]
      const x = cos(b * tau) * d * 152 * ease(progress)
      const y = sin(b * tau) * d * 80 * ease(progress)
      line(c, x, y, x - 5, y - a * e * 97, col, 0.85, a * 0.67)
      circle(c, x - 5, y - a * e * 97, 2 + e * 2, '#01090f', a)
    }
  } else if (kind === 'nail') {
    for (let i = 0; i < 3; i++) {
      const t = clamp((progress - i * 0.11) * 1.27)
      if (t === 0) continue
      c.save()
      c.translate((i - 1) * 41, i % 2 ? 21 : -7)
      const v = clamp(t * 4)
      c.rotate(0.69)
      const tip = -172 * (1 - v) ** 2
      line(c, 0, tip - 52, 0, tip, col, 4, 1 - t)
      line(c, -8, tip - 51, 8, tip - 51, '#fff7d9', 4, 1 - t)
      line(c, 0, tip - 51, 0, tip, '#fff7df', 1, 1 - t)
      const impulse = clamp((t - 0.2) / 0.8)
      wave(c, impulse, col, 66)
      flare(c, 0, tip, 27, col, fade(t))
      trail(c, impulse, col, 52, 84)
      c.restore()
    }
  } else if (kind === 'echo') {
    for (let i = 0; i < 2; i++) {
      const t = clamp((progress - i * 0.27) * 1.43)
      wave(c, t, i ? col : '#eef5ff', i ? 129 : 75)
      trail(c, t, col, 34, i ? 125 : 78)
    }
  } else if (kind === 'stamp') {
    c.globalCompositeOperation = 'source-over'
    stamp(c, progress, col)
  } else {
    if (kind === 'tap') wave(c, progress, col, 35)
    flare(c, 0, 0, kind === 'tap' ? 13 : 7, col, a)
    trail(c, progress, frost, kind === 'tap' ? 23 : 10, kind === 'tap' ? 50 : 29)
  }
}

export type Technique = keyof typeof duration

const words = new Map<string, Technique>([
  ['苍', 'blue'], ['蒼', 'blue'], ['Blue', 'blue'],
  ['赫', 'red'], ['Red', 'red'], ['茈', 'purple'], ['Purple', 'purple'],
  ['黑闪', 'flash'], ['黒閃', 'flash'], ['黑閃', 'flash'], ['Black Flash', 'flash'],
  ['逕庭拳', 'echo'], ['径庭拳', 'echo'], ['Divergent Fist', 'echo'],
  ['玉犬', 'echo'], ['鵺', 'bolt'], ['影之庭', 'shadow'], ['嵌合暗翳庭', 'shadow'],
  ['共鸣', 'nail'], ['共鳴', 'nail'], ['簪', 'red'], ['解', 'cut'], ['捌', 'slash']
])

export function techniqueAt(target: Element, point: Point): Technique {
  const ornament = target.closest('h2, .mu-block-quote:not(.mu-github-alert)')
  if (ornament) {
    const slot = Number(getComputedStyle(ornament).getPropertyValue('--jjk-chapter')) || 1
    const effects: Technique[] = ornament.matches('h2')
      ? ['blue', 'echo', 'bolt', 'nail', 'cut']
      : ['purple', 'flash', 'shadow', 'nail', 'slash']
    return effects[slot - 1] ?? 'tap'
  }
  if (target.closest('pre, code, figure') || !target.closest('.mu-paragraph, td, th')) return 'tap'
  const caret = document.caretPositionFromPoint(point.x, point.y)
  if (!caret || !(caret.offsetNode instanceof Text) || !target.contains(caret.offsetNode)) return 'tap'
  // A caret can resolve to the end of a line even when the click lands in its empty margin.
  const text = caret.offsetNode
  for (const match of text.data.matchAll(/「([^「」\n]{1,16})」/g)) {
    const end = match.index + match[0].length
    if (caret.offset < match.index || caret.offset > end) continue
    const kind = words.get(match[1])
    if (!kind) continue
    const range = new Range()
    range.setStart(text, match.index)
    range.setEnd(text, end)
    const inside = Array.from(range.getClientRects()).some(box =>
      point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom)
    if (inside) return kind
  }
  return 'tap'
}

export function coverTechnique(effect: Scene['effect']): Technique {
  switch (effect) {
    case 'flash':
    case 'shadow':
    case 'nail':
    case 'slash':
      return effect
    default:
      return 'void'
  }
}

export function techniqueResponse(kind: Technique, point: Point, full: boolean, cover?: DOMRect) {
  const power = full ? 1 : 0.68
  const reach = kind === 'dust' ? 32 : kind === 'tap' ? 60 : kind === 'stamp' ? 115 : 208
  const radius = Math.ceil(reach * power)
  const rect = cover ?? new DOMRect(point.x - radius, point.y - radius, 2 * radius, 2 * radius)
  const color = colors[kind]
  return {
    rect,
    duration: duration[kind],
    paint(c: Pen, t: number) {
      const scale = cover ? power * Math.min(1.25, cover.width / 760, cover.height / 260) : power
      if (cover) {
        c.beginPath()
        c.rect(0, 0, cover.width * 0.52, cover.height)
        c.clip()
        c.translate(cover.width * 0.25, cover.height * 0.5)
      } else {
        c.translate(radius, radius)
      }
      c.scale(scale, scale)
      spell(c, t, kind, color)
    }
  }
}
