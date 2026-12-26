import { type Pen, unit as cl } from '../../arcs/ink'
import { alpha, generator as rng, gradient as grad, place, type Curve } from '../ink'
import { band, bell, glint, glow, mountainSpike, rock, step, strokeXY } from './drawing'
import { centerFor, portal, type Anchor, type Pillar } from './field'

const { min, cos, sin, PI } = Math

// Coordinates are the painted figure's pivot on the spire in its original drawing space.
const poses = [
  { base: [1235, 754], tilt: 0.0837497, size: 0.377 },
  { base: [1666, 612], tilt: 0.0306592, size: 0.409 },
  { base: [1498, 760], tilt: -0.047, size: 0.463 }
]

const appearances = [
  { id: 'left', start: 1.25, full: 2.22, fade: 2.76, end: 3.28, q: 0.449 },
  { id: 'far', start: 3.32, full: 4.24, fade: 4.77, end: 5.29, q: 0.495 },
  { id: 'right', start: 5.34, full: 6.76, fade: 7.66, end: 8.38, q: 0.462 }
]
function shotAt(seconds: number) {
  const pose = appearances.findIndex((shot) => seconds > shot.start && seconds < shot.end)
  if (pose < 0) return
  const { id, start, full, fade, end, q } = appearances[pose]
  const enter = cl((seconds - start) / (full - start))
  const leave = cl((seconds - fade) / (end - fade))
  return {
    pose,
    id,
    q,
    age: min(seconds, fade) - start + 0.54 * leave,
    out: cl((enter - 0.11) / 0.89) * (1 - 0.48 * leave - 0.52 * step(0, 1, leave)),
    visible: step(0, 0.195, enter) * (1 - step(0.64, 1, leave)),
    pulse:
      leave > 0
        ? 0.41 * bell(leave - 0.74, 0.128)
        : 0.97 * bell(enter - 0.274, 0.116) + 0.36 * bell(enter - 0.887, 0.064),
    debris: cl((enter - 0.31) / 0.76)
  }
}
type Shot = NonNullable<ReturnType<typeof shotAt>>

function seamFlares(g: Pen, d: number, s: Shot, w: number) {
  const travel = step(0, 0.65, d)
  const light = s.pulse + 0.19 * bell(d - 0.42, 0.46)
  const shift = 99 * (1 - s.visible)
  const rand = rng(6861)
  place(
    g,
    0,
    shift - 84,
    0,
    w,
    1,
    () => {
      glow(g, -3, -5, 139, '#ffc76796', 1.66)
      for (let j = 0; j < 16; j++) {
        const x = (rand() - 0.53) * 99
        const y = -154 + rand() * 284
        const dx = -4 + 16 * rand()
        let last: [number, number] = [-3, 8]
        for (let i = 1; i <= 6; i++) {
          const v = i / 6
          const a = x * v + dx * cos(8 * v + j) + 4 * rand()
          const b = y * v + 14 * rand()
          strokeXY(g, ...last, a, b, '#442f2786', 2.1)
          strokeXY(g, last[0], last[1] - 2, a, b - 2, '#ffe49a', 1.5 - 0.97 * v)
          last = [a, b]
        }
      }
      glint(g, -23, -43, 7 + 18 * light, 0.42)
    },
    (0.96 - 0.54 * travel) * light
  )
}
function occlude(g: Pen, bone: HTMLImageElement, p: Pillar, s: Shot, dir: number, k: number) {
  const [x, y] = centerFor(p, s.q)
  const bx = ((p.x - x) * p.c + (p.y - y) * p.b) / (k * dir)
  const by = ((p.y - y) * p.c - (p.x - x) * p.b) / k
  const wid = min(1.39, (p.h * p.thick) / (k * 1190))
  const rand = rng(4726)
  const rim = s.pose === 2 ? 81 : s.pose === 0 ? 6 : 13
  const middle: Curve = (u) => [
    (u - 0.5) * 164 * wid,
    rim - (u - 0.5) ** 2 * 158 + 7 * sin(u * PI * 6.2) + 5 * cos(u * 31)
  ]
  g.save()
  const path = new Path2D()
  for (let i = 0; i <= 44; i++) path.lineTo(...middle(i / 44))
  path.lineTo(164, 368)
  path.lineTo(-168, 375)
  path.closePath()
  g.clip(path)
  g.globalCompositeOperation = 'destination-out'
  mountainSpike(
    g,
    bone,
    bx,
    by,
    p.h / k,
    0,
    p.thick,
    p.bank,
    p.light,
    p.progress,
    p.side * dir,
    s.pose === 2 ? 0.38 : 0.99
  )
  g.restore()
  const hot = s.pose === 2 ? 0.12 : 0.52
  alpha(g, hot, () => {
    const shade = grad(g, -81, 8, 63, -18, '#e1b570', '#fff4d3', '#f3e6c9', '#a8a991', '#1a3435')
    band(g, middle, (u) => 6.4 * sin(PI * u), shade, '#ffe1a0', 1.4, 42)
    for (let i = 0; i < 12; i++) {
      const f = 0.09 + 0.78 * rand()
      const [x, y] = middle(f)
      const len = 10 + 28 * rand()
      const t = (rand() - 0.58) * 0.74
      band(
        g,
        (v) => [x + len * t * v + 2 * sin(6 * v + i), y + len * v],
        (v) => 2.93 * (1 - v),
        i % 3 ? '#f3d999b5' : '#634a3886',
        null,
        0,
        12
      )
    }
  })
}
function slipstream(g: Pen, phase: number, pose: number, d: number) {
  const v = (1 - step(0.67, 1, d)) * step(0.048, 0.37, d)
  const r = rng(4590)
  const height = pose === 2 ? 111 : 48
  const n = pose === 2 ? 13 : 8
  alpha(g, 0.32 * v + 0.25 * step(0.3, 0.61, d), () => {
    for (let j = 0; j < n; j++) {
      const x = -52 + cos(j * 2 + phase * 3) * (59 + 32 * r())
      const y = height - 47 + 39 * r() + 11 * sin(j + phase * 2.8) - (44 * j) / n
      const width = 63 + 78 * r()
      place(g, x, y, 0.083 * sin(phase + j), 1, 0.18 + 0.16 * r(), () =>
        glow(g, 0, 0, width, j % 3 ? '#fcecc598' : '#ebddb389')
      )
    }
  })
}
function chips(g: Pen, bone: HTMLImageElement, s: Shot, phase: number) {
  const u = s.debris
  if (u <= 0 || u >= 1) return
  alpha(g, (1 - step(0.26, 0.94, u)) * s.visible, () => {
    const r = rng(227 + s.pose)
    for (let j = 0; j < 21; j++) {
      const side = j % 2 ? -1 : 1
      const x = side * (22 + r() * 44 + u * (62 + r() * 149))
      const y = -44 + 79 * r() - u * (41 + 99 * r()) + u * u * 216
      const size = 1 + r() * 6.3
      if (j % 4) rock(g, bone, x, y, size * 0.77, phase * 3.1 + j, j)
      else strokeXY(g, x, y, x + size * 1.4, y - size * 1.2, '#ffc677b3', 1.23)
    }
  })
}

// The bone overlaps the waist. Mask a separate layer once per appearance so the
// cutout doesn't erase the forest or move relative to the spire as it fades.
function compose(
  g: Pen,
  W: number,
  bone: HTMLImageElement,
  cel: HTMLImageElement,
  p: Pillar,
  s: Shot,
  anchor: Anchor
) {
  const { dir, size: unit, y: origin } = anchor
  const cfg = poses[s.pose]
  const close = s.pose === 2
  const [ox, oy] = cfg.base
  const ratio = cl((origin - 24) / (unit * (close ? 390 : s.pose === 1 ? 267 : 337)))
  const aspect = cl(W / 1520)
  const view = close ? 0.58 + 0.42 * aspect : 0.86 + 0.14 * aspect
  const k = cfg.size * view * ratio
  const factor = g.canvas.width / 1260
  g.setTransform(factor, 0, 0, factor, 820 * factor, 550 * factor)
  g.clearRect(-820, -550, 1260, 790)
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  place(g, close ? 27 : -24, close ? 4 : 13, cfg.tilt - p.angle * dir, k, k, () => {
    g.drawImage(cel, -ox - 470, -oy - 103, 2584, 1104)
  })
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = grad(
    g,
    0,
    -321,
    0,
    51,
    '#ffdaa816',
    '#fdc47e0e',
    '#6f4f4206',
    '#40293221',
    '#23353e42'
  )
  g.fillRect(-821, -552, 1264, 798)
  g.globalCompositeOperation = 'source-over'
  occlude(g, bone, p, s, dir, unit)
  g.restore()
}

export function figures(
  g: Pen,
  W: number,
  bone: HTMLImageElement,
  cels: HTMLImageElement[],
  scale: number
) {
  const surface = document.createElement('canvas')
  const quality = min(1.8, Math.max(1, scale * 1.32))
  surface.width = 1260 * quality
  surface.height = 790 * quality
  const overlay = surface.getContext('2d')
  let prepared = -1
  return (seconds: number, pillars: Pillar[]) => {
    const s = shotAt(seconds)
    if (!s || !overlay) return
    const p = pillars.find((shaft) => shaft.id === s.id)
    if (!p) return
    const anchor = portal(W, p, s.q)
    const { x, y, dir, size, bend } = anchor
    if (s.pose !== prepared) {
      compose(overlay, W, bone, cels[s.pose], p, s, anchor)
      prepared = s.pose
    }
    place(
      g,
      x,
      y,
      bend,
      dir * size,
      size,
      () => {
        seamFlares(g, s.out, s, Math.max(0.38, cl((p.h * p.thick) / (size * 1220))))
        alpha(g, step(0.018, 0.79, s.out), () => {
          glow(g, -11, -21, 117, '#170e12d6', 1.66)
          g.shadowColor = '#ffb84670'
          g.shadowBlur = 6 * scale
          g.drawImage(surface, -820, -550, 1260, 790)
        })
        slipstream(g, s.age, s.pose, s.out)
        chips(g, bone, s, s.age)
      },
      s.visible
    )
    if (s.pose === 2) return anchor
  }
}
