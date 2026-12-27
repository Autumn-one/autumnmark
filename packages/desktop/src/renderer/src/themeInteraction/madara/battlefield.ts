import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import { prepareSprite } from '../sprite'

const PI = Math.PI
const TAU = 2 * PI
const { sin, cos, pow, min, max } = Math
const clamp = (v: number, lo = 0, hi = 1) => min(hi, max(lo, v))
const noise = (i: number) => {
  const n = sin(238.41 * i + 1.5) * 7315.898
  return n - Math.floor(n)
}
const out = (u: number) => 1 - (1 - clamp(u)) ** 3
const ramp = (v: number, lo: number, hi: number) => clamp((v - lo) / (hi - lo))
const fade = (t: number, a = 0.06, b = 0.58) => ramp(t, 0, a) * (1 - ramp(t, b, 1))

function at(
  g: Pen,
  x: number,
  y: number,
  angle: number,
  size: number,
  alpha: number,
  fn: () => void
) {
  if (alpha < 0.003 || size < 0.0001) return
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(size, size)
  g.globalAlpha *= clamp(alpha)
  fn()
  g.restore()
}
function disk(g: Pen, x: number, y: number, r: number, color: string | CanvasGradient) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fillStyle = color
  g.fill()
}
export function ring(g: Pen, r: number, color: string, width: number, a = 0, b = TAU) {
  g.beginPath()
  g.arc(0, 0, r, a, b)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
function path(g: Pen, p: Path2D, color: string | CanvasGradient, width?: number) {
  if (width) {
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke(p)
  } else {
    g.fillStyle = color
    g.fill(p)
  }
}
export function beam(
  g: Pen,
  x: number,
  y: number,
  dx: number,
  dy: number,
  w: number,
  color: string
) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(dx, dy)
  g.lineWidth = w
  g.strokeStyle = color
  g.stroke()
}
export function light(
  g: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  alpha = 1
) {
  if (alpha <= 0 || rx <= 0 || ry <= 0) return
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha *= clamp(alpha)
  g.translate(x, y)
  g.scale(rx, ry)
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  grad.addColorStop(0, color)
  grad.addColorStop(0.28, color + '87')
  grad.addColorStop(1, color + '00')
  g.fillStyle = grad
  g.fillRect(-1, -1, 2, 2)
  g.restore()
}
const textures: (HTMLCanvasElement | undefined)[] = []
let preparing: Promise<void> | undefined

export function prepareMadara() {
  if (!preparing) {
    preparing = import('./battle.webp?inline')
      .then(async({ default: url }) => {
        const image = new Image()
        image.src = url
        await image.decode()
        const k = image.naturalWidth / 2
        for (const idx of [0, 2, 3]) {
          textures[idx] = prepareSprite(image, {
            crop: [k * (idx % 2 + 0.008), k * (Math.floor(idx / 2) + 0.006), k * 0.984, k * 0.977]
          })
        }
      })
      .catch(() => {
        preparing = undefined
      })
  }
  return preparing
}

function sprite(
  g: Pen,
  idx: number,
  x: number,
  y: number,
  size: number,
  angle = 0,
  alpha = 1,
  mode: GlobalCompositeOperation = 'screen'
) {
  const tile = textures[idx]
  if (!tile || alpha < 0.005) return
  at(g, x, y, angle, size, alpha, () => {
    g.globalCompositeOperation = mode
    g.drawImage(tile, -0.5, -0.5, 1, 1)
  })
}
function drawTomoe(g: Pen, color: string) {
  const mark = new Path2D(
    'M-1 0 C-1 -1.49 .55 -2.41 1.78 -2.09 Q.73 -1.9 .57 -.81 A1 1 0 1 1 -1 0'
  )
  path(g, mark, color)
}
function tomoe(g: Pen, d: number, r: number, ang: number, color: string) {
  at(g, 0, 0, ang, 1, 1, () => at(g, 0, -d, 0, r, 1, () => drawTomoe(g, color)))
}
export function pupil(g: Pen, kind: 'ripple' | 'moon' | 'eye', spin: number) {
  const purple = kind === 'ripple'
  const moon = kind === 'moon'
  const shadow = purple ? '#211333' : '#160509'
  const core = purple ? '#e7c6ff' : moon ? '#ff1510' : '#fe1308'
  const edge = purple ? '#6b45b4' : '#870617'
  const grad = g.createRadialGradient(-0.09, -0.2, 0.13, 0, 0, 1)
  grad.addColorStop(0, core)
  grad.addColorStop(0.66, purple ? '#b693eb' : '#ee1311')
  grad.addColorStop(0.95, edge)
  grad.addColorStop(1, shadow)
  disk(g, 0, 0, 1, grad)
  ring(g, 0.985, purple ? '#f0d5ff' : '#ff7760', 0.018)
  for (let i = 0; i < 212; i++) {
    const a = (TAU * i) / 212
    const r = 0.3 + 0.61 * noise(i)
    beam(g, r * cos(a), r * sin(a), 0.93 * cos(a), 0.93 * sin(a), 0.005, '#31001121')
  }
  if (purple) {
    for (let j = 1; j < 6; j++) ring(g, j * 0.166, shadow, 0.024)
    disk(g, 0, 0, 0.114, shadow)
  } else {
    const levels = moon ? [0.28, 0.55, 0.805] : [0.525]
    levels.forEach((d, k) => {
      ring(g, d, moon ? '#39030c' : '#510209', moon ? 0.022 : 0.029)
      for (let j = 0; j < 3; j++)
        tomoe(
          g,
          d,
          moon ? 0.08 : 0.15,
          spin * (k % 2 === 0 ? 1 : -1) + (j * TAU) / 3 + k * 1.05,
          shadow
        )
    })
    disk(g, 0, 0, moon ? 0.13 : 0.22, shadow)
  }
  ring(g, 0.908, '#fffaeb7a', 0.027, 3.84, 4.68)
  disk(g, -0.29, -0.36, 0.066, '#fff4dbb2')
}
function fan(g: Pen) {
  const fanBody = new Path2D(
    'M0 -1C-.37 -1 -.5 -.72 -.43 -.43C-.4 -.285 -.32 -.27 -.43 -.1C-.72 .36 -.53 .88 0 .88C.53 .88 .72 .36 .43 -.1C.32 -.27 .4 -.285 .43 -.43C.5 -.72 .37 -1 0 -1Z'
  )
  beam(g, 0, 0.6, 0, 1.86, 0.12, '#211519')
  beam(g, -0.02, 0.68, -0.02, 1.85, 0.028, '#efa277')
  const grad = g.createLinearGradient(-0.55, 0, 0.55, 0)
  grad.addColorStop(0, '#b18461')
  grad.addColorStop(0.45, '#fff1d7')
  grad.addColorStop(0.51, '#fff2d4')
  grad.addColorStop(1, '#b3896a')
  path(g, fanBody, '#ffe8ae', 0.15)
  path(g, fanBody, '#271c26', 0.12)
  path(g, fanBody, grad)
  beam(g, 0, -1, 0, 0.88, 0.026, '#321621')
  for (const j of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      at(g, j * (k === 1 ? 0.215 : 0.248), -0.59 + 0.51 * k, 0, 0.092, 1, () =>
        drawTomoe(g, '#20151c')
      )
    }
  }
}
function glowstar(g: Pen, r: number, col: string, t = 1) {
  light(g, 0, 0, r * 1.8, r * 0.15, col, 0.9 * t)
  light(g, 0, 0, r * 0.052, r * 0.56, col, 0.82 * t)
  light(g, 0, 0, r * 0.51, r * 0.5, col, 0.9 * t)
  light(g, 0, 0, r * 1.35, r * 0.022, '#fffadb', t)
}
function ripple(g: Pen, r: number, k: number, col: string, flatten = 1, w = 2) {
  if (k < 0 || k >= 1) return
  g.save()
  g.scale(1, flatten)
  g.globalAlpha *= pow(1 - k, 1.35)
  const d = r * (0.13 + out(k) * 0.87)
  g.shadowColor = col
  g.shadowBlur = 8
  ring(g, d, col, w * (1 - k) + 0.8)
  g.shadowBlur = 0
  ring(g, d * 0.94, '#fffaedaa', 0.76)
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7 + k
    ring(g, d * (0.89 + noise(i) * 0.22), col, 1.4, a, a + 0.25 + noise(i + 7) * 0.5)
  }
  g.restore()
}
function burst(g: Pen, t: number, r: number, col: string, count = 60, squash = 1, invert = false) {
  if (t < 0 || t > 1) return
  g.save()
  g.globalCompositeOperation = 'lighter'
  const alpha = g.globalAlpha
  for (let i = 0; i < count; i++) {
    const dt = ramp(t, noise(i + 94) * 0.15, 0.47 + 0.53 * noise(i + 32))
    if (dt <= 0 || dt >= 1) continue
    const a = i * 2.39996
    const len = r * (0.29 + 0.8 * noise(i))
    const k = invert ? 1 - dt : dt
    const d = (0.06 + 0.94 * out(k)) * len
    const tail = d - (0.02 + 0.31 * noise(2 * i)) * (1 - k) ** 1.7 * len
    g.globalAlpha = alpha * (1 - dt ** 2) * 0.9
    beam(
      g,
      cos(a) * tail,
      sin(a) * squash * tail,
      cos(a) * d,
      sin(a) * squash * d,
      0.5 + noise(i * 11) * 2,
      i % 5 ? col : '#fff3db'
    )
  }
  g.restore()
}
function bolt(
  g: Pen,
  x: number,
  y: number,
  len: number,
  angle: number,
  width: number,
  color: string,
  seed: number
) {
  const p = new Path2D()
  p.moveTo(0, 0)
  for (let i = 1; i <= 23; i++) {
    const u = i / 23
    const offset =
      ((noise(i + seed) - 0.5) * 0.55 + sin(i * 1.44) * 0.34) * sin(u * PI) * len * 0.15
    p.lineTo(u * len, offset)
    if (i === 7 || i === 14) {
      p.lineTo((u + 0.08) * len, offset + 0.013 * len)
      p.lineTo((u + 0.14) * len, offset + (noise(seed + i * 7) - 0.5) * len * 0.34)
      p.moveTo(u * len, offset)
    }
  }
  at(g, x, y, angle, 1, 1, () => {
    path(g, p, color + '44', width * 5.2)
    path(g, p, color, width * 1.9)
    path(g, p, '#fffdff', width * 0.58)
  })
}
export function dragon(g: Pen, x: number, y: number, angle: number, size: number, alpha: number) {
  at(g, x, y, angle, 1, alpha, () => {
    g.scale(-1, 1)
    light(g, 0, 0, size * 0.7, size * 0.49, '#ff3204', 0.41)
    sprite(g, 3, size * 0.27, 0, size, 0, 0.94)
  })
}

// The local gesture faces into the page. The full-page transition has a different scale and horizon.
export function fireWave(c: Pen, t: number) {
  const heat = fade(t, 0.12, 0.46)
  const front = -39 + 70 * out(t * 0.91)
  light(c, front - 6, 0, 35, 24, '#ff3706', heat * 0.64)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 24; i++) {
    const side = (i / 23 - 0.5) * 2
    const u = ramp(t, noise(i) * 0.18, 0.58 + noise(i + 27) * 0.41)
    if (u <= 0 || u >= 1) continue
    const phase = 13 * u + 8 * noise(i + 72)
    const reach = 65 + noise(i + 48) * 24 - side ** 2 * 17
    const tip = -43 + reach * (1 - (1 - u) ** 2)
    const base = -43 + reach * u ** 1.6
    const length = tip - base
    const y = side * (10 + 26 * u) + 4 * sin(phase)
    const curl = 5 * sin(phase + 1.2) + side * 4
    const width = (1.4 + 3.6 * noise(i + 35)) * sin(PI * u)
    const alpha = fade(u, 0.21, 0.52) * (1 - side ** 2 * 0.59)
    const flame = new Path2D()
    flame.moveTo(base, y * 0.47)
    flame.bezierCurveTo(base + length * 0.49, y - width * 2, tip - length * 0.22, y + curl, tip, y - curl)
    flame.bezierCurveTo(tip - length * 0.26, y + curl + width, base + length * 0.46, y + width, base, y * 0.47)
    const fire = c.createLinearGradient(base, 0, tip, 0)
    fire.addColorStop(0, '#ff2d0000')
    fire.addColorStop(0.36, '#ff3a0966')
    fire.addColorStop(0.72, '#ff9a22ce')
    fire.addColorStop(1, '#ff4b0c22')
    at(c, 0, 0, 0, 1, alpha, () => {
      path(c, flame, fire)
      light(c, tip - length * 0.3, y, 13, 7, '#ff3704', 0.4)
    })
  }
  for (let i = 0; i < 56; i++) {
    const u = ramp(t, noise(i + 83) * 0.4, 0.57 + noise(i) * 0.43)
    if (u <= 0 || u >= 1) continue
    const x = -35 + (68 + noise(i + 22) * 38) * (1 - (1 - u) ** 2)
    const y = (noise(i + 3) - 0.5) * (14 + 97 * u) + 3 * sin(13 * u + i)
    at(c, x, y, y * 0.021, 1, sin(u * PI), () => {
      beam(c, -5 * (1 - u), 0, 0, 0, 0.38 + noise(i + 46), i % 3 ? '#ff671f' : '#ffe68a')
    })
  }
}

function moonSeal(c: Pen, t: number, radius: number, trace: readonly Point[] | undefined, spin: number, origin: number) {
  const tighten = out(ramp(t, 0.035, 0.24))
  const seal = new Path2D()
  if (trace?.length && tighten < 1) {
    // Preserve the drawn silhouette as it closes, then pull each point onto the lunar rim.
    for (const { x, y } of trace) {
      const scale = 1 + tighten * (radius / max(1, Math.hypot(x, y)) - 1)
      seal.lineTo(x * scale, y * scale)
    }
    seal.closePath()
  } else {
    seal.arc(0, 0, radius, 0, TAU)
  }
  c.save()
  c.lineJoin = 'round'
  c.shadowColor = '#ff2412'
  c.shadowBlur = 10
  path(c, seal, '#ff160777', 6)
  path(c, seal, '#ffdbad', 1.6)
  c.shadowBlur = 0
  const angle = origin + spin * (out(t / 0.55) * 3.7 + t * 2)
  for (let i = 0; i < 3; i++) {
    const a = angle + i * TAU / 3
    at(c, 0, 0, a, 1, tighten, () => {
      c.scale(1, spin)
      ring(c, radius * 1.04, '#ff5142', 2, -1.65, 0)
      ring(c, radius * 1.07, '#ffae8c', 1, -0.85, 0)
      light(c, radius, 0, 21, 21, '#ff2909')
      disk(c, radius, 0, 3, '#fff7df')
      for (let j = 1; j < 18; j++) {
        const d = radius * (1.04 + noise(j + 19 * i) * 0.13)
        const theta = -j * 0.094
        disk(c, d * cos(theta), d * sin(theta), 2.2 - j * 0.1, '#ff9975')
      }
    })
  }
  c.restore()
}

export function battlefield(c: Pen, W: number, H: number) {
  const R = min(W * 0.73, H)
  function flareEye(t: number, x: number, y: number) {
    const r = R * 0.19 + 22
    at(c, x, y, 0, 1, 1, () => {
      const s = out(t / 0.26) * (1 - 0.44 * ramp(t, 0.7, 1))
      burst(c, t, r * 3.2, '#fb2917', 56, 0.76)
      ripple(c, r * 2, t, '#ff4131')
      at(c, 0, 0, 0, r * s, fade(t, 0.03, 0.48), () => {
        light(c, 0, 0, 2.75, 2.75, '#e40703', 0.99)
        for (let i = 0; i < 3; i++) {
          const a = (i * TAU) / 3 + out(t) * 3.86
          ring(c, 1.14, '#ff2819', 0.06, a, a + 1.4)
          ring(c, 1.25, '#ff7c64', 0.019, a - 0.45, a + 0.36)
        }
        pupil(c, 'eye', out(t / 0.82) * 4.21)
        glowstar(c, 3.2, '#fe2514', 1 - ramp(t, 0.06, 0.38))
      })
    })
  }
  function counter(t: number, x: number, y: number) {
    const r = R * 0.33
    at(c, x, y, 0, 1, 1, () => {
      light(c, 0, 0, r * 2.8, r * 1.72, '#ff7328', fade(t) * 0.63)
      burst(c, t / 0.35, r * 3.8, '#ff4322', 64, 0.7, true)
      const u = ramp(t, 0.3, 1)
      burst(c, u, r * 4.4, '#ffca87', 99, 0.82)
      for (let i = 0; i < 3; i++) {
        ripple(c, r * 3.9, u - 0.085 * i, '#ffe7bb', 0.48 + i * 0.09, 4)
      }
      at(
        c,
        0,
        -0.06 * r,
        -0.9 + out(t / 0.5) * 1.48,
        r * (0.74 + 0.45 * out(t / 0.43) + 0.2 * u),
        fade(t, 0.12, 0.57),
        () => {
          fan(c)
          for (let j = 0; j < 5; j++) {
            const a = j * 1.25 + 4.3 * out(t)
            ring(c, 1.1 + 0.064 * j, '#fff1ce', 0.023, a, a + 0.95)
            ring(c, 1.29 + 0.064 * j, '#ff7646', 0.013, a + 0.7, a + 1.2)
          }
        }
      )
      glowstar(c, r * 3, '#ffc77b', fade(u, 0.08, 0.14))
    })
  }
  function charge(t: number, x: number, y: number, phase: number) {
    const r = R * (0.13 + t * 0.19)
    at(c, x, y, 0, 1, 1, () => {
      light(c, 0, 0, r * 2.25, r * 2.25, '#8b39ff', 0.72)
      burst(c, (phase / 670) % 1, r * 3.5, '#b186ff', 68, 1, true)
      burst(c, ((phase + 344) / 670) % 1, r * 3.5, '#ee9eff', 58, 0.9, true)
      at(c, 0, 0, 0, r, 0.9, () => {
        pupil(c, 'ripple', 0)
        ring(c, 1.125, '#e4bfff', 0.062, -PI / 2, -PI / 2 + TAU * t)
        for (let i = 0; i < 3; i++) {
          const a = phase * 0.005 + (TAU * i) / 3
          ring(c, 1.25, '#bd6aff', 0.034, a, a + 1.1)
        }
      })
      if (t > 0.94) glowstar(c, r * 1.9, '#e087ff', 0.52 + 0.24 * sin(phase / 84))
    })
  }
  function impact(t: number, x: number, y: number, r: number, seed: number) {
    if (t < 0 || t >= 1) return
    at(c, x, y, 0, 1, 1, () => {
      const hit = fade(t, 0.07, 0.18)
      light(c, 0, 0, 2 * W, H * 1.66, '#fc4810', hit * 0.64)
      for (let j = 0; j < 3; j++) ripple(c, W * 0.72, t - 0.08 * j, '#ffb351', 0.16 + 0.075 * j, 7)
      burst(c, t, r * 3.6, '#fe9731', 124, 0.74)
      for (let i = 0; i < 17; i++) {
        const a = i * 2.41 + seed
        const l = r * (0.7 + 1.6 * noise(54 + i)) * out(t / 0.3)
        if (t < 0.75) {
          at(c, 0, 0, a, 1, 1 - t / 0.75, () => {
            const jag = new Path2D('M0 0')
            for (let j = 1; j < 14; j++)
              jag.lineTo((l * j) / 14, (noise(i * j + seed) - 0.5) * l * 0.115)
            path(c, jag, '#1e0f0a', 4.1)
            path(c, jag, '#ffa32a', 1.4)
          })
        }
      }
      for (let j = 0; j < 12; j++) {
        const ran = noise(j + seed)
        const u = ramp(t, 0.09 * ran, 0.71 + 0.29 * ran)
        const dx = (j % 2 ? 1 : -1) * out(u) * r * (0.24 + ran * 1.56)
        const dy = -(1 - (1 - u) ** 2) * r * (0.1 + noise(j + 19) * 0.64)
        sprite(
          c,
          2,
          dx,
          dy,
          (0.52 + 0.66 * ran) * r * (1.36 + u),
          -0.6 + ran,
          fade(u, 0.15, 0.18) * 0.48
        )
      }
      glowstar(c, r * 4.2, '#ffb62b', hit)
      for (let i = 0; i < 50; i++) {
        const u = ramp(t, noise(i) * 0.12, 1)
        const dx = (noise(i + seed) - 0.5) * u * r * 5.7
        const dy = -(0.6 + noise(i + 5) * 4) * u * r + 4.5 * u * u * r
        at(
          c,
          dx,
          dy,
          noise(i * 29) * u * 12,
          r * (0.01 + 0.068 * noise(i + 33)),
          fade(u, 0.06, 0.54),
          () => {
            const p = new Path2D('M-1 0L-.45 -.69L.84 -.37L.46 .8L-.3 .64Z')
            path(c, p, '#281622')
            path(c, p, '#ff6532', 0.11)
            path(c, new Path2D('M-1 0L-.45 -.69L.84 -.37L0 0Z'), '#c04c27')
          }
        )
      }
    })
  }
  function meteor(t: number, x: number, y: number, power: number) {
    const ty = clamp(y, H * 0.58, H * 0.79)
    const tx = clamp(x, W * 0.22, W * 0.78)
    at(c, 0, 0, 0, 1, fade(t, 0.09, 0.73), () => {
      c.fillStyle = '#11081a8f'
      c.fillRect(0, 0, W, H)
      light(c, tx, H * 0.14, W * 0.8, H * 0.61, '#7731af', 0.44)
    })
    for (let j = 0; j < (power > 0.69 ? 2 : 1); j++) {
      const begin = j * 0.237
      const u = (t - begin) / 0.439
      const dir = j ? -1 : 1
      const dx = tx - (j ? -0.055 : 0.04) * W
      const r = R * (j ? 0.485 : 0.345) * (0.69 + 0.31 * power)
      if (u >= 0 && u < 1) {
        const d = 1 - u ** 2
        const px = dx + dir * W * 0.178 * d
        const py = ty - r * 0.48 - d * (ty + r * 0.32)
        const s = r * (0.73 + 0.34 * u)
        at(c, px, py, 0.21 * dir, 1, 1, () => {
          light(c, 0, 0, 2.2 * s, 2 * s, '#ff5409', 0.9)
          for (let i = 0; i < 54; i++) {
            const ax = (noise(i) - 0.5) * s * 1.92
            const by = -s * (0.3 + 1.9 * ((noise(i * 7) + t * 5) % 1))
            beam(
              c,
              ax,
              by,
              ax * 0.74,
              by + s * 0.65,
              noise(2 * i) * s * 0.037,
              i % 3 ? '#ff502566' : '#ffe16c99'
            )
          }
          light(c, 0, -s, s, 2.6 * s, '#f94312', 0.71)
          disk(c, -0.025 * s, -0.03 * s, s * 0.805, '#150b16')
          sprite(c, 0, 0, 0, s * 2.24, -dir * u * 0.25)
          light(c, 0, 0.72 * s, 1.4 * s, 0.49 * s, '#fb5819', 0.9)
          glowstar(c, s * 0.79, '#ff9912', 0.34)
        })
      }
      impact((t - begin - 0.424) / 0.337, dx, ty, r, j * 67 + 4)
    }
  }
  function blade(t: number, x: number, y: number, laser = false) {
    const col = laser ? '#cb32ff' : '#2b85ff'
    const axis = laser ? 0.081 : -0.34
    const span = W * 1.4
    const u = out(ramp(t, 0.09, 0.45))
    const px = clamp(x, W * 0.25, W * 0.75)
    const py = clamp(y, H * 0.35, H * 0.65)
    at(c, px, py, axis, 1, fade(t, 0.04, 0.55), () => {
      light(c, 0, 0, W * 1.25, H * 1.32, col, 0.33)
      if (!laser) {
        for (let i = 0; i < 12; i++) {
          const flip = i % 2 ? -1 : 1
          const a = flip * (i * 0.115 + 0.37)
          at(c, 0, H * 0.24, a, 1, fade(t, 0.16, 0.28) * 0.87, () => {
            const d = (0.4 + noise(i) * 0.5) * R * out(t / 0.32)
            const stroke = new Path2D()
            stroke.moveTo(0, 0)
            stroke.quadraticCurveTo(d * 0.1, -d * 0.33, 0, -d * 0.55)
            stroke.lineTo(d * 0.1, -d * 0.8)
            stroke.lineTo(d * 0.04, -d)
            stroke.lineTo(-d * 0.06, -d * 0.54)
            stroke.lineTo(-d * 0.1, 0)
            path(c, stroke, '#0d59eb58')
            path(c, stroke, '#60edffc2', 1.5)
          })
        }
      }
      const tip = -span * 0.74 + u * span * 1.48
      const factor = 1 - ramp(t, 0.43, 1)
      const front = laser ? 0 : W * 0.13
      const amp = (laser ? 0.023 : 0.043) * R * factor
      for (let i = 0; i < 24; i++) {
        const q = (noise(i) * 2 - 1) * amp * 2
        const a = i % 2 ? col + '6f' : '#d2ebffb8'
        beam(c, tip - noise(4 * i + 32) * span, q, tip + 60, q + noise(i) * 8, noise(i + 3) * 2, a)
      }
      if (!laser) {
        const base = front * (0.88 - t)
        for (let j = 0; j < 7; j++) {
          const l = span * (0.39 + noise(j) * 0.31)
          const off = base + (j - 3) * R * 0.013
          const end = clamp(tip - l * 0.11, -l, l)
          const width = j === 3 ? 1 : 0.19
          const arc = new Path2D()
          arc.moveTo(-l, off - front)
          arc.quadraticCurveTo((end - l) / 2, off + front * 1.34 * width, end, off - front)
          arc.quadraticCurveTo((end - l) / 2, off + front * 0.43 * width, -l, off - front)
          path(c, arc, j === 3 ? '#89efffd9' : '#2a80ff28')
          path(c, arc, j === 3 ? '#ebffff' : '#82ecff6e', j === 3 ? 2.8 : 1.05)
        }
        for (let j = 0; j < 38; j++) {
          const dx = (noise(j) - 0.5) * W * 1.5
          const dy = (noise(j + 34) - 0.5) * H * out(t)
          const sx = R * (0.026 + noise(j) * 0.074)
          const sy = sx * 0.24
          if (dx > tip) continue
          const shard = new Path2D()
          shard.moveTo(dx, dy)
          shard.lineTo(dx + sx, dy + sy)
          shard.lineTo(dx - sx * 0.4, dy + sy * 0.34)
          path(c, shard, j % 3 ? '#7eeeff96' : '#d7ffff')
        }
      }
      if (u > 0.22) {
        c.save()
        c.beginPath()
        c.rect(-span, -H, span + tip, H * 2)
        c.clip()
        light(c, 0, 0, W * 1.6, amp * 6, col, 0.92)
        light(c, 0, 0, W, amp * 1.6, laser ? '#fe9afe' : '#51c5ff', 1)
        beam(c, -span, 0, span, 0, amp * 0.68 + 0.49, '#fff')
        c.restore()
      }
      glowstar(c, R * 1.55, col, fade(t, 0.32, 0.44))
      at(c, tip, 0, 0, 1, 1, () => glowstar(c, R, col))
      if (t > 0.23) {
        at(c, 0, 0, 0, 1, 1, () => {
          burst(c, ramp(t, 0.25, 1), W * 0.62, col, 82, 0.45)
          for (let i = 0; i < (laser ? 10 : 4); i++) {
            const p = ((i + 0.5) / (laser ? 10 : 4) - 0.5) * W
            const a = (i % 2 ? -1 : 1) * (1 + noise(i))
            const seed = i + Math.floor(t * 15)
            if (p < tip) bolt(c, p, 0, R * (0.14 + 0.37 * noise(i + 3)) * factor, a, 1.9, col, seed)
          }
        })
      }
    })
  }
  function moon(t: number, x: number, y: number, trace?: readonly Point[], spin = 1, origin = -PI / 2) {
    const u = out(ramp(t, 0.06, 0.48))
    const r = R * 0.393 * u
    const px = x + (W / 2 - x) * u
    const py = y + (H * 0.46 - y) * u
    const a = fade(t, 0.06, 0.76)
    const dusk = c.createRadialGradient(px, py, 0, px, py, max(W, H) * 0.78)
    dusk.addColorStop(0, 'rgba(28,0,7,' + a * 0.95 + ')')
    dusk.addColorStop(0.54, 'rgba(28,0,7,' + a * 0.68 + ')')
    dusk.addColorStop(1, '#1c000700')
    c.fillStyle = dusk
    c.fillRect(0, 0, W, H)
    at(c, px, py, 0, 1, a, () => {
      light(c, 0, 0, W * 0.95, H * 0.92, '#ed070e', 0.67)
      for (let i = 0; i < 112; i++) {
        const angle = TAU * noise(13 * i) + spin * 0.122 * t
        const length = W * (0.1 + noise(i) * 0.67) * u
        const spread = 0.003 + 0.034 * noise(i * 1.3)
        const ray = new Path2D()
        ray.moveTo(0, 0)
        ray.lineTo(cos(angle) * length, sin(angle) * length)
        ray.lineTo(cos(angle + spread) * length, sin(angle + spread) * length)
        ray.closePath()
        path(c, ray, i % 3 ? '#ff494419' : '#ff16113b')
      }
      ripple(c, W * 0.63, ramp(t, 0.31, 0.97), '#ff4437')
      ripple(c, W * 0.44, ramp(t, 0.36, 1), '#ff8277')
      light(c, 0, 0, r * 1.7, r * 1.7, '#ff3216', 1)
      at(c, 0, 0, -0.34, r, 1, () => {
        pupil(c, 'moon', spin * out(t / 0.65) * 2.6)
        for (let i = 0; i < 30; i++) {
          const a = noise(i) * TAU
          const d = noise(i + 7) * 0.84
          disk(c, cos(a) * d, sin(a) * d, noise(i + 4) * 0.102, '#58000d20')
        }
        ring(c, 1.01, '#ffbca9', 0.018)
      })
      for (let i = 0; i < 16 && r > 0; i++) {
        const j = i % 2 === 0 ? 1 : -1
        const h = (noise(i + 4) * 1.8 - 0.9) * r
        const dx = j * r * (0.21 + noise(i + 5) * 1.68) + j * (1 - t) * r * 0.7
        const l = j * W * (0.13 + 0.39 * noise(i))
        const cloud = new Path2D()
        cloud.moveTo(dx, h)
        for (let k = 0; k < 36; k++) {
          cloud.lineTo(dx + (l * k) / 36, h - (noise(i * k + 1) + 0.3) * k * 0.0019 * R)
        }
        cloud.lineTo(dx + l, h + noise(i) * R * 0.043)
        path(c, cloud, i % 4 ? '#1c0711b4' : '#46050fb5')
      }
      at(c, 0, 0, 0, 1, 1 - ramp(t, 0.49, 0.72), () => {
        moonSeal(c, t, R * (0.18 + 0.255 * u), trace, spin, origin)
      })
      glowstar(c, W * 0.74, '#ff2616', fade(ramp(t, 0.28, 0.71), 0.28, 0.35))
    })
  }
  function fire(t: number) {
    const p = out(t * 0.81)
    const x = W * (p * 1.53 - 0.25)
    light(c, x, H * 0.53, W * 0.62, H, '#ff5500', fade(t) * 0.65)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 12; i++) {
        const u = ramp(t, 0.015 + i * 0.023 + j * 0.025, 0.48 + i * 0.039 + 0.06 * j)
        if (u <= 0 || u >= 1) continue
        const r = R * (0.48 + noise(i + 3) * 0.56)
        const s = r * (0.32 + 0.82 * out(u))
        const dx = ((i - 1) * W) / 10 + u * R * 0.32
        const dy = H * (1 - 0.37 * out(u) - u * u * 0.51 + j * 0.27)
        const k = fade(u, 0.19, 0.52)
        light(c, dx, dy, s * 0.57, s * 0.56, '#f13209', k * 0.79)
        at(c, dx, dy, -0.38 + noise(i + 14 * j) * 0.65, 1, k, () => {
          if (i % 3 === 1) c.scale(-1, 1)
          sprite(c, 2, 0, 0, s, 0, j ? 0.76 : 0.68, j ? 'source-over' : 'screen')
        })
      }
    for (let i = 0; i < 116; i++) {
      const n = (t * 1.32 + noise(i)) % 1
      const dx = x - R * n * 2.2 + noise(i + 3) * 0.42 * R
      const dy = H * (noise(i + 55) - n * 0.48)
      beam(
        c,
        dx,
        dy,
        dx + R * 0.073 * n,
        dy - 0.022 * R,
        noise(i) * 2.8,
        i % 4 ? '#ff822d' : '#fff7af'
      )
    }
  }
  function limbo(t: number, x: number, y: number) {
    const k = fade(t, 0.24, 0.42)
    const r = R * 0.205
    const phase = out(t / 0.43) * (1 - ramp(t, 0.46, 0.8) ** 2)
    light(c, x, y, W * 0.85, H, '#6022dd', k * 0.5)
    for (let i = 0; i < 4; i++) {
      const dx = x + [-0.326, -0.164, 0.164, 0.326][i] * W * phase
      const dy = y + [-1, 1, 1, -1][i] * H * 0.13 * phase
      at(c, dx, dy, (i - 1.5) * 0.16 * phase, r, fade(t, 0.12, 0.66), () => {
        const rift = new Path2D(
          'M0 -2.23 Q-.44 -.9 -.51 -.82 L-.36 -.78 C-1.28 .04 -.3 .98 0 2.1 C.13 1.3 .35 1.04 .57 .68 L.42 .77 Q1.08 .1 .27 -1.32 L.32 -1.08Z'
        )
        path(c, rift, '#10081eca')
        path(c, rift, '#d5a6ffae', 0.017)
        for (let j = 0; j < 18; j++) {
          const off = (noise(j + 2) * 2 - 1) * 0.85
          const height = noise(j + 12) * 2 - t * 2
          beam(c, off, height, off + 0.075, height - noise(j + 3), 0.012, '#c28aff77')
        }
        light(c, 0, 0, 1.9, 2.72, '#af84ff', 0.72)
        c.scale(0.39 + 0.38 * (1 - phase), 0.62 + 0.27 * (1 - phase))
        pupil(c, 'ripple', 0)
        glowstar(c, 1.7, '#d591ff', 0.83)
      })
    }
    at(c, x, y, 0, 1, 1, () => {
      burst(c, ramp(t, 0.19, 0.86), W * 0.42, '#ac82ff', 80, 0.59, true)
      ripple(c, R * 0.56, t, '#b477ff', 0.92)
      glowstar(c, R * 2.2, '#bb77ff', fade(ramp(t, 0.67, 0.99), 0.34, 0.51))
    })
  }

  function fireTrail(t: number) {
    for (let j = 0; j < 4; j++) {
      const u = ramp(t, j * 0.07, 0.79 + j * 0.07)
      if (u <= 0 || u >= 1) continue
      const point = (v: number): [number, number] => [
        (v * 1.46 - 0.21) * W,
        H * (0.5 + sin(v * 6.5 + j * 1.65) * 0.24)
      ]
      const [x, y] = point(u)
      const [px, py] = point(u - 0.03)
      for (let i = 0; i < 28; i++) {
        const a = point(u - 0.009 * i)
        const b = point(u - 0.009 * i - 0.01)
        beam(c, ...a, ...b, (28 - i) * 0.66, '#ff2e0b4a')
        beam(c, ...a, ...b, (28 - i) * 0.104, '#ffb145')
      }
      dragon(c, x, y, Math.atan2(y - py, x - px), R * (0.42 - 0.044 * j), fade(u, 0.14, 0.81))
    }
  }

  return { flareEye, counter, charge, meteor, blade, moon, fire, limbo, fireTrail }
}
