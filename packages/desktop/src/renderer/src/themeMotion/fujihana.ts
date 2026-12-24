import { slotScene, slots } from '../themeCovers/library'
import { scenes, type Scene } from '../themeExperience/registry'

type Pen = CanvasRenderingContext2D
type Stroke = (t: number) => number[]
const clamp = (t: number) => Math.min(1, Math.max(0, t))
const noise = (n: number) => Math.abs(Math.sin(n * 71.27 + 1) * 43758.5453) % 1

function line(c: Pen, points: number[][], color: string, width: number, opacity = 1) {
  if (opacity <= 0 || width <= 0 || points.length < 2) return
  c.save()
  c.strokeStyle = color
  c.lineWidth = width
  c.globalAlpha *= clamp(opacity)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.stroke()
  c.restore()
}
function glow(c: Pen, x: number, y: number, r: number, col: string, a: number) {
  if (r <= 0 || a <= 0) return
  c.save()
  c.globalAlpha *= clamp(a)
  c.globalCompositeOperation = 'lighter'
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(0.26, col + '80')
  g.addColorStop(1, col + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}
function twinkle(c: Pen, x: number, y: number, r: number, col: string, opacity: number) {
  if (r <= 0 || opacity <= 0) return
  glow(c, x, y, r * 1.5, col, 0.39 * opacity)
  c.save()
  c.translate(x, y)
  c.rotate(0.2)
  c.fillStyle = '#fffce6'
  c.globalAlpha *= clamp(opacity)
  c.beginPath()
  c.moveTo(0, -r)
  for (let j = 0; j < 4; j++) {
    c.quadraticCurveTo(0, 0, r, 0)
    c.rotate(Math.PI / 2)
  }
  c.fill()
  c.restore()
}
export function petal(c: Pen, x: number, y: number, r: number, a: number, spin: number, k: number) {
  c.save()
  c.translate(x, y)
  c.rotate(spin)
  c.scale(r * (0.34 + 0.66 * Math.abs(Math.sin(spin * 0.72))), r)
  c.globalAlpha *= clamp(a)
  c.fillStyle = ['#c898ee', '#f6c8dd', '#ae8adf', '#ffe1f2'][k % 4]
  c.beginPath()
  c.moveTo(0, 1)
  c.bezierCurveTo(-0.52, 0.19, -1.04, -1.16, -0.17, -0.85)
  c.bezierCurveTo(0.81, -1.55, 0.83, 0.13, 0, 1)
  c.fill()
  c.restore()
}
export function butterfly(
  c: Pen,
  x: number,
  y: number,
  r: number,
  a: number,
  t: number,
  k: number
) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.sin(3 * t + k) * 0.5 + 0.25)
  c.globalAlpha *= clamp(a)
  c.scale(r, r)
  for (const n of [-1, 1]) {
    c.save()
    c.scale(n * (0.25 + 0.73 * Math.abs(Math.sin(t * 9 + k))), 1)
    c.fillStyle = k % 2 ? '#dcacfa' : '#9df7ec'
    c.strokeStyle = '#ffe9fa'
    c.lineWidth = 0.065
    c.beginPath()
    c.moveTo(0, 0.18)
    c.bezierCurveTo(1.55, 0.8, 0.62, 1.04, 0.15, 0.52)
    c.bezierCurveTo(-0.07, 0.25, -0.05, -0.69, 0.87, -0.89)
    c.bezierCurveTo(1.31, -0.98, 0.98, 0.26, 0, 0.18)
    c.fill()
    c.stroke()
    c.restore()
  }
  c.restore()
}
function ribbon(
  c: Pen,
  fn: Stroke,
  phase: number,
  tail: number,
  width: number,
  col: string,
  opacity: number,
  steps = 58
) {
  const start = clamp(phase - tail)
  const end = clamp(phase)
  if (start >= end || opacity <= 0) return
  const reverse = new Float32Array(2 * (steps + 1))
  c.save()
  c.globalAlpha *= clamp(opacity)
  c.beginPath()
  for (let n = 0; n <= steps; n++) {
    const u = n / steps
    const t = start + (end - start) * u
    const [x, y] = fn(t)
    const [x1, y1] = fn(t + 0.0005)
    const length = Math.hypot(x1 - x, y1 - y) || 1
    const thick =
      width *
      Math.pow(Math.sin(u * Math.PI), 0.74) *
      (0.48 + u * 0.6) *
      (1 + 0.11 * Math.sin(17 * u))
    const dx = ((y1 - y) * thick) / length
    const dy = ((x1 - x) * thick) / length
    c.lineTo(x + dx, y - dy)
    reverse[2 * n] = x - dx
    reverse[2 * n + 1] = y + dy
  }
  for (let n = steps; n >= 0; n--) c.lineTo(reverse[2 * n], reverse[2 * n + 1])
  c.fillStyle = col
  c.fill()
  c.restore()
}
export function arc(c: Pen, fn: Stroke, phase: number, width: number, ink: string, opacity = 1) {
  const trail = 0.73
  const alpha = opacity * clamp((1.72 - phase) * 1.6) * clamp(phase * 8)
  if (alpha <= 0) return
  ribbon(c, fn, phase, trail, width * 2, ink, 0.19 * alpha)
  ribbon(c, fn, phase, trail, width, ink, 0.87 * alpha)
  ribbon(c, fn, phase, trail * 0.84, width * 0.43, '#fffbdc', alpha)
  const [x, y] = fn(clamp(phase))
  twinkle(c, x, y, Math.min(24, width * 3.8), ink, alpha * clamp(5 - phase * 4))
}
export function bolt(
  c: Pen,
  x: number,
  y: number,
  ex: number,
  ey: number,
  seed: number,
  s: number,
  a: number,
  branch = false
) {
  if (a <= 0) return
  const count = branch ? 10 : 23
  const pts = []
  for (let i = 0; i <= count; i++) {
    const u = i / count
    const d = (noise(i * 1.32 + seed) - 0.5) * s * Math.sin(Math.PI * u)
    const px = x + (ex - x) * u + d * 0.58
    const py = y + (ey - y) * u + d
    pts.push([px, py])
    if (!branch && i % 5 === 3)
      bolt(
        c,
        px,
        py,
        px + s * (noise(i + seed) * 2 - 1),
        py + s * (noise(seed + i + 4) > 0.5 ? -1 : 0.7),
        i + seed * 0.8,
        s * 0.3,
        a * 0.82,
        true
      )
  }
  const ink = branch ? '#65bfff' : '#ffd257'
  line(c, pts, ink, branch ? 3 : 11, 0.26 * a)
  line(c, pts, ink, branch ? 1.4 : 4, 0.88 * a)
  line(c, pts, '#ffffec', branch ? 0.7 : 1.84, a)
}
function rainOfPetals(
  c: Pen,
  w: number,
  h: number,
  t: number,
  count: number,
  opacity: number,
  from = 0
) {
  for (let k = 0; k < count; k++) {
    const cycle = (noise(k + 40) + t * (0.084 + 0.103 * noise(k + 15))) % 1
    const x =
      w * (from + (1 - from) * noise(k + 201)) +
      Math.sin(t * 0.98 + k) * w * 0.034 -
      cycle * w * 0.07
    const y = h * (cycle * 1.25 - 0.1)
    const fade = Math.min(clamp(cycle * 8), clamp((1 - cycle) * 8))
    petal(c, x, y, 2 + 5.8 * noise(k + 14), opacity * fade, t * 1.52 + k * 4 + cycle, k)
  }
}

interface Frame {
  // Elapsed seconds keep ambient particles continuous across the ten-second attack cycle.
  elapsed: number
  phase: number
  count: number
  pulse: number
  gentle: boolean
  ambient: boolean
  ink: string
}

function water(c: Pen, { elapsed, phase, count, pulse, ambient }: Frame) {
  if (ambient) {
    rainOfPetals(c, 450, 262, elapsed, 10, 0.52)
    glow(c, 895, 118, 30, '#6febff', 0.2 + 0.21 * pulse)
    glow(c, 648, 127, 137, '#ff422f', 0.045 + pulse * 0.09)
    const glint = clamp(((elapsed % 5) - 1.5) * 0.88)
    const f = glint * glint * (3 - 2 * glint)
    twinkle(c, 668 + 116 * f, 145 - 88 * f, 19, '#89e8ff', Math.sin(Math.PI * glint))
    for (let k = 0; k < count; k++) {
      const u = (noise(k + 28) + elapsed * (0.29 + noise(k + 189) * 0.45)) % 1
      const x = 275 + 685 * noise(k + 944) - 72 * u
      const y = 319 - 37 * noise(k + 244) - (58 + noise(k + 285) * 211) * u * (1 - u)
      const a = Math.sin(Math.PI * u)
      line(
        c,
        [
          [x, y],
          [x - 2, y + 4 * u - 2]
        ],
        k % 3 ? '#dffbff' : '#72ddeb',
        1 + 2 * noise(500 + k),
        a * 0.82
      )
    }
  }
  if (phase < 2.25) {
    const path = (u: number, offset = 0) => [
      190 + 801 * u,
      300 - 246 * u + 92 * Math.sin(u * 3.63) + offset
    ]
    for (let i = 0; i < 4; i++) {
      const q = phase * 1.06 - i * 0.083
      const fn: Stroke = (u) =>
        path(u, (i * 9 - 15) * Math.sin(Math.PI * u) + Math.sin(u * 15 + i * 2) * 3)
      if (i === 1) ribbon(c, fn, q, 0.76, 15, '#1276bf', 0.74)
      arc(c, fn, q, i === 1 ? 6.2 : 1.6, i % 2 ? '#52d4f5' : '#88fcff', 0.95)
    }
    for (let k = 0; k < 83; k++) {
      const u = noise(k * 5.65)
      const dt = phase - 0.12 - u * 0.94
      if (dt < 0 || dt > 0.96) continue
      const [px, py] = path(u)
      const x = px + dt * (noise(k + 14) * 156 - 53)
      const y = py - (24 + noise(k + 2) * 163) * dt + 150 * dt * dt
      const a = clamp(1 - dt / 0.92)
      line(
        c,
        [
          [x, y],
          [x + 3 * a, y - a * 5]
        ],
        '#b5faff',
        0.8 + noise(k + 827) * 3,
        a
      )
    }
  }
}

function flames(c: Pen, { elapsed, phase, count, pulse, ambient }: Frame) {
  if (ambient) {
    glow(c, 565, 112, 75 + 12 * pulse, '#ff981d', 0.42 + 0.21 * pulse)
    twinkle(c, 565, 112, 20 + pulse * 9, '#ffc46a', 0.59)
    for (let k = 0; k < count * 2; k++) {
      const u = (noise(10 + k) + elapsed * (0.13 + noise(k + 16) * 0.35)) % 1
      const x = 333 + 700 * noise(k + 85) - u * 121 + 18 * Math.sin(4 * u + k)
      const y = 333 - u * (120 + noise(k + 14) * 260)
      const a = Math.sin(Math.PI * u)
      const col = k % 3 ? '#ff7730' : '#ffe38a'
      glow(c, x, y, 4 + noise(k) * 9, col, a * 0.46)
      line(
        c,
        [
          [x, y],
          [x + 3 * noise(k + 38), y + 2 + noise(k) * 5]
        ],
        col,
        1 + 2 * noise(k + 55),
        a
      )
    }
  }
  if (phase < 2.5) {
    const base: Stroke = (u) => [399 + 630 * u, 255 + 61 * Math.sin(3.54 * u) - 52 * u]
    for (let k = 0; k < 53; k++) {
      const pos = noise(k + 42)
      const a = (phase - pos * 0.87) * 1.4
      if (a < 0 || a > 1) continue
      const [x, y] = base(pos)
      const size = (38 + 110 * noise(k + 245)) * Math.sin(Math.PI * a)
      const fn: Stroke = (u) => [
        x + Math.sin(u * 5 + phase * 8 + k) * size * 0.14 - u * size * 0.52,
        y - u * size
      ]
      ribbon(c, fn, 1, 1, size * 0.19, '#fc3720', 0.77, 16)
      ribbon(c, fn, 0.86, 1, size * 0.126, '#ffad16', 0.91, 14)
      ribbon(c, fn, 0.64, 1, size * 0.07, '#fff3a3', 0.91, 12)
    }
    arc(c, base, phase, 13, '#ff9418')
    arc(
      c,
      (u) => [308 + 622 * u, 268 - 232 * u - 86 * Math.sin(u * 2.8)],
      phase * 1.07 - 0.13,
      4,
      '#ff6421',
      0.93
    )
  }
}

function thunder(c: Pen, { elapsed, phase, count, pulse, ink, ambient }: Frame) {
  if (ambient) {
    for (let k = 0; k < count * 2; k++) {
      const u = (noise(k + 37) + elapsed * (0.63 + noise(k + 104) * 0.6)) % 1
      const x = 1100 * noise(k + 379) - 152 * u
      const y = 360 * u - 32
      line(
        c,
        [
          [x, y],
          [x - 9, y + 21]
        ],
        '#adceff',
        0.97,
        (x < 315 ? 0.1 : 0.29) * Math.sin(Math.PI * u)
      )
    }
    const p = clamp(((elapsed % 4) - 1) * 0.86)
    twinkle(c, 611 + p * 341, 187 - 139 * p, 21, '#fff288', Math.sin(p * Math.PI))
    glow(c, 528, 101, 46, '#f6a923', 0.18 * pulse)
  }
  if (phase < 1.8) {
    const k = Math.floor(phase * 9)
    const a = clamp(phase * 5) * clamp((1.51 - phase) * 1.3)
    bolt(c, 582, 202, 951, 39, k, 62, a)
    bolt(c, 793, -7, 583, 202, k + 48, 110, a * 0.69)
    glow(c, 580, 195, 128, '#fbb830', a * 0.31)
    arc(c, (u) => [312 + 652 * u, 282 - 234 * u], phase * 1.45 - 0.18, 5.5, ink)
    twinkle(c, 581, 194, 41, '#ffd85f', a)
  }
}

function butterflies(c: Pen, { elapsed, phase, pulse, gentle, ambient }: Frame) {
  if (ambient) {
    rainOfPetals(c, 960, 330, elapsed, 17, 0.72, 0.38)
    glow(c, 559, 137, 164, '#ffc9a1', 0.07 + 0.09 * pulse)
    for (let k = 0; k < (gentle ? 3 : 7); k++) {
      const u = (elapsed * 0.074 + noise(k + 81)) % 1
      const x = 319 + 604 * u
      const y = 165 + 74 * Math.sin(u * 6 + k) + 22 * Math.cos(elapsed * 2 + k * 15)
      const a = 0.85 * Math.sin(u * Math.PI)
      glow(c, x, y, 11, '#e9b0ff', a * 0.47)
      butterfly(c, x, y, 3 + 5 * noise(k + 3), a, elapsed, k)
    }
  }
  if (phase < 3) {
    for (let k = 0; k < 18; k++) {
      const u = clamp((phase - k * 0.038) * 0.51)
      const a = Math.sin(u * Math.PI)
      const x = 570 + (noise(k + 133) - 0.52) * 825 * u + 21 * Math.sin(k + 8 * u)
      const y = 153 + u * (380 * noise(k + 161) - 263) + 24 * Math.sin(9 * u + k)
      glow(c, x, y, 22, '#d288ff', 0.38 * a)
      butterfly(c, x, y, 8 + 9 * noise(k + 53), a, elapsed, k)
    }
    arc(c, (u) => [287 + 755 * u, 163 + 98 * Math.sin(6 * u)], phase * 0.87, 2.3, '#fcd5fc')
  }
}

function wisteria(c: Pen, { elapsed, phase, count, pulse, ambient }: Frame) {
  if (ambient) {
    glow(c, 683, 145, 167 + 20 * pulse, '#ff9851', 0.19 + 0.1 * pulse)
    for (const x of [449, 570, 796, 864])
      glow(c, x, x === 449 || x === 864 ? 234 : 201, 36, '#ff9615', 0.26 + pulse * 0.25)
    rainOfPetals(c, 1020, 320, elapsed, Math.round(count * 0.84), 0.87, 0.23)
  }
  if (phase < 3.75) {
    const spread = clamp(phase * 0.35)
    for (let k = 0; k < 98; k++) {
      const u = clamp((spread * 2 - noise(k) * 0.71) * 0.9)
      const x = 681 + (noise(k + 114) - 0.7) * 980 * u + 42 * Math.sin(k + u * 9) * u
      const y = 156 + u * (noise(k + 25) - 0.6) * 460 + 120 * u * u + u * 32 * Math.sin(k + u * 9)
      const a = Math.sin(u * Math.PI)
      petal(c, x, y, noise(k + 64) * 9 + 2, a, u * 7 + k, k)
      if (k % 7 === 0) twinkle(c, x, y, 8, '#ffce9d', a)
    }
    glow(c, 684, 153, 250, '#ffbc96', 0.58 * Math.sin(Math.PI * spread))
  }
}

const gallery = slots.map((slot) => slotScene('fujihana', slot, scenes.fujihana))
const forms = { water, embers: flames, lightning: thunder, butterfly: butterflies, petal: wisteria }

// All five paths use a 960 × 320 coordinate system aligned with the uncropped illustration.
export function drawForm(
  c: Pen,
  scene: Scene,
  seconds: number,
  full: boolean,
  width: number,
  height: number,
  ambient = false
) {
  if (width <= 0 || height <= 0) return
  const frame = {
    elapsed: seconds,
    phase: seconds % 10,
    count: full ? 51 : 18,
    pulse: 0.5 + 0.5 * Math.sin(seconds * 1.8),
    gentle: !full,
    ambient,
    ink: scene.primary
  }
  const paint = Object.hasOwn(forms, scene.effect)
    ? forms[scene.effect as keyof typeof forms]
    : water
  c.save()
  c.scale(width / 960, height / 320)
  if (!full) c.globalAlpha *= 0.53
  paint(c, frame)
  c.restore()
}

export function drawFujihana(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number,
  text: DOMRect
) {
  c.clearRect(0, 0, width, height)
  drawForm(c, gallery[slot - 1] ?? scenes.fujihana, seconds, full, width, height, true)
  c.clearRect(text.x - 2, text.y - 2, text.width + 4, text.height + 4)
}
