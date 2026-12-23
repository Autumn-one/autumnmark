import type { Scene } from '../themeExperience/registry'

type Weather = 'clash' | 'cascade' | 'embers' | 'lightning' | 'rain'
type Pen = CanvasRenderingContext2D

export function isStorm(effect: Scene['effect']): effect is Weather {
  return (
    effect === 'clash' ||
    effect === 'cascade' ||
    effect === 'embers' ||
    effect === 'lightning' ||
    effect === 'rain'
  )
}

let brushes: ReturnType<typeof createBrushes> | undefined

// The preview, editor and click responses all use the same 900 × 300 artwork coordinates.
export function drawStorm(
  g: Pen,
  effect: Weather,
  width: number,
  height: number,
  seconds: number,
  full: boolean
) {
  brushes ??= createBrushes()
  g.save()
  g.scale(width / 900, height / 300)
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  g.lineJoin = 'round'
  brushes(g, effect, seconds, full)
  g.restore()
}

function createBrushes() {
  const turn = 2 * Math.PI
  const clamp = (x: number) => Math.max(0, Math.min(1, x))
  const fract = (x: number) => x - Math.floor(x)
  const tau = (x: number) => turn * x
  const envelope = (a: number) => Math.sin(Math.PI * clamp(a))
  const pulse = (t: number, c: number, w: number) => Math.exp(-((t - c) ** 2) / (w * w))
  const hash = (seed: number) => fract(Math.sin(13.045 * seed + 10.1) * 72451.043)
  const seeds = Array.from({ length: 340 }, (_, i) =>
    Array.from({ length: 8 }, (_, j) => hash(i * 8 + j))
  )
  const heat = ['#ff5421', '#ff9555', '#ffd67c']
  const ice = ['#439eea', '#81e8ff', '#ddfbff']
  function sprite(rgb: string) {
    const tex = document.createElement('canvas')
    tex.width = tex.height = 96
    const g = tex.getContext('2d')
    if (!g) return tex

    const fade = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    for (const [position, alpha] of [
      [0, 1],
      [0.13, 0.83],
      [0.35, 0.42],
      [0.64, 0.13],
      [1, 0]
    ] as const) {
      fade.addColorStop(position, 'rgba(' + rgb + ',' + alpha + ')')
    }
    g.fillStyle = fade
    g.fillRect(0, 0, 96, 96)
    return tex
  }
  const amber = sprite('255,86,14')
  const gold = sprite('255,183,65')
  const blue = sprite('26,161,255')
  const nimbus = sprite('147,224,249')
  const white = sprite('238,254,255')

  function glow(
    g: Pen,
    tex: HTMLCanvasElement,
    x: number,
    y: number,
    rx: number,
    alpha: number,
    ry = rx
  ) {
    if (alpha < 0.004) return
    g.globalAlpha = clamp(alpha)
    g.drawImage(tex, x - rx, y - ry, rx * 2, ry * 2)
  }
  function line(
    g: Pen,
    x: number,
    y: number,
    x2: number,
    y2: number,
    color: string,
    alpha: number,
    width = 1
  ) {
    g.globalAlpha = clamp(alpha)
    g.beginPath()
    g.lineWidth = width
    g.strokeStyle = color
    g.moveTo(x, y)
    g.lineTo(x2, y2)
    g.stroke()
  }
  function ring(
    g: Pen,
    x: number,
    y: number,
    rad: number,
    tilt: number,
    color: string,
    alpha: number,
    width = 1,
    angle = 0,
    portion = 1
  ) {
    if (alpha <= 0.002 || rad <= 0) return
    g.globalAlpha = clamp(alpha)
    g.lineWidth = width
    g.strokeStyle = color
    g.beginPath()
    g.ellipse(x, y, rad, rad * tilt, 0, angle, angle + portion * turn)
    g.stroke()
  }
  function rain(
    g: Pen,
    t: number,
    count: number,
    amplitude: number,
    xmin = 0,
    xmax = 900,
    ground = 300,
    wind = 0.17
  ) {
    const span = xmax - xmin
    for (let i = 0; i < count; i++) {
      const [a, b, c, d, e, f] = seeds[i]
      const speed = 205 + c * c * 480
      const phase = b + (t * speed) / (ground + 60)
      const y = fract(phase) * (ground + 60) - 36
      const k = wind + 0.018 * Math.sin(t * 1.6 + d)
      const x = xmin + fract(a + Math.floor(phase) * 0.381) * span - y * k
      const len = speed * (0.016 + 0.023 * e)
      const fade = clamp((x - xmin) / 80) * clamp((ground - y) / 32)
      line(
        g,
        x,
        y,
        x - len * k,
        y + len,
        '#b8e9ff',
        fade * amplitude * (0.13 + 0.4 * c) * (0.55 + 0.45 * f),
        0.5 + 0.87 * c
      )
    }
  }
  function water(
    g: Pen,
    t: number,
    num: number,
    x1: number,
    x2: number,
    y1: number,
    y2: number,
    amp: number
  ) {
    for (let i = 0; i < num; i++) {
      const [a, b, c, d, e, f] = seeds[160 + i]
      const phase = t / (0.76 + 0.91 * a) + d
      const p = fract(phase)
      const x = x1 + (x2 - x1) * fract(b + 0.381 * Math.floor(phase))
      const y = y1 + (y2 - y1) * fract(c + 0.609 * Math.floor(phase))
      const r = (12 + 24 * f) * Math.pow(p, 0.68)
      const v = amp * (1 - p) ** 1.65
      ring(g, x, y, r, 0.18, '#b2ebff', v * 0.7, 0.7 + 0.6 * e)
      ring(g, x, y, r * 0.67, 0.16, '#80daff', v * 0.55, 0.85, 1 + e, 0.56)
      if (p < 0.21) {
        const h = (2 + 6 * e) * envelope(p / 0.21)
        line(g, x, y, x - 0.45, y - h, '#e5fcff', v * 0.88, 1.12)
        glow(g, nimbus, x, y, 6, v * 0.8, 2)
      }
    }
  }
  function falls(g: Pen, t: number, x: number, y: number, w: number, h: number, gain: number) {
    for (let i = 0; i < 85; i++) {
      const [a, b, c, d, e] = seeds[18 + i]
      const stride = 100 + 135 * b
      const d0 = (stride * (Math.sqrt(1 + (550 * h) / stride ** 2) - 1)) / 275
      const s = fract(t / d0 + a) * d0
      const z = stride * s + 137.5 * s * s
      const x0 = x + w * (0.06 + c * 0.88) + (c - 0.5) * z * 0.042
      const len = Math.min(h - z, (5 + 21 * e) * (1 + z * 0.005))
      const fade = Math.min(1, z * 0.06, (h - z) * 0.05)
      line(
        g,
        x0,
        y + z,
        x0 + (c - 0.5) * len * 0.04,
        y + z + len,
        '#b4eeff',
        gain * fade * (0.13 + 0.4 * d),
        0.6 + b * 2.4
      )
    }
    for (let i = 0; i < 13; i++) {
      const [a, b, c, d] = seeds[i + 100]
      const age = fract(a + t * (0.14 + 0.15 * b))
      const dx = (c - 0.5) * w + age * (d - 0.5) * 36
      glow(
        g,
        nimbus,
        x + w / 2 + dx,
        y + h - age * h * 0.32,
        w * (0.18 + 0.38 * age),
        gain * 0.185 * envelope(age),
        h * (0.075 + 0.11 * age)
      )
    }
  }
  function spray(
    g: Pen,
    t: number,
    x: number,
    y: number,
    count: number,
    power: number,
    spread = 1,
    tint = nimbus
  ) {
    for (let i = 0; i < count; i++) {
      const [a, b, c, d, e, f] = seeds[i + 45]
      const dt = t - a * 0.27
      if (dt < 0 || dt > 0.52 + b * 0.72) continue
      const vx = (c - 0.5) * 390 * spread
      const vy = -55 - d * 245
      const px = x + vx * dt
      const py = y + vy * dt + 244 * dt * dt
      const v = power * clamp((1.05 - dt) * 2)
      const r = 0.57 + 1.5 * f
      line(g, px, py, px - vx * 0.013, py - (vy + 488 * dt) * 0.013, '#ecfcff', v * 0.91, r)
      if (e > 0.46) glow(g, tint, px, py, r * 4, v * 0.62)
    }
  }
  function sparks(
    g: Pen,
    t: number,
    count: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color: HTMLCanvasElement,
    gain: number,
    drift = -62
  ) {
    const colors = color === amber ? heat : ice
    for (let i = 0; i < count; i++) {
      const [a, b, c, d, e, f, u, k] = seeds[i + 7]
      const life = 1.15 + 1.94 * a
      const cycles = t / life + b
      const p = fract(cycles)
      const px =
        x + w * fract(c + Math.floor(cycles) * 0.381) + p * drift + Math.sin(8 * p + tau(u)) * 13
      const py = y - p * h * (0.4 + 0.72 * e) + 18 * Math.sin(tau(k) + p * 4)
      const v = envelope(p) * (0.53 + 0.47 * Math.sin(t * 3 + tau(d)) ** 2) * gain
      const r = 0.65 + 1.48 * f * f
      const vx = drift * 0.025 + 2.5 * Math.cos(p * 8 + tau(u))
      glow(g, color, px, py, r * 5.8, v * 0.75)
      line(g, px, py, px - vx, py + 1 + r * 1.56, colors[i % 3], v, r)
      line(g, px, py, px - vx * 0.25, py + r * 0.55, '#fff6cd', v * 0.86, r * 0.64)
    }
  }
  function comet(
    g: Pen,
    t: number,
    originX: number,
    originY: number,
    amount: number,
    tex: HTMLCanvasElement,
    speed: number,
    angleStart: number,
    sweep: number,
    scale = 1
  ) {
    if (t < 0 || t > 2.25) return
    for (let i = 0; i < amount; i++) {
      const [a, b, c, d, e, f, h] = seeds[i + 123]
      const age = t - d * 0.165
      const life = 0.38 + 1.35 * b
      if (age < 0 || age > life) continue
      const vel = speed * (0.22 + 0.88 * c)
      const theta = angleStart + a * sweep
      const u = vel * Math.cos(theta)
      const v = vel * Math.sin(theta)
      const drag = Math.exp(-1.45 * age)
      const s = (1 - drag) / 1.45
      const x = originX + s * u
      const y = originY + s * v + age * age * 63
      const opacity = (1 - age / life) ** 1.5 * scale
      const trace = 0.012 + 0.034 * f
      const x2 = x - trace * drag * u
      const y2 = y - trace * (drag * v + 126 * age)
      glow(g, tex, x, y, 4 + e * 8, opacity * 0.8)
      line(g, x2, y2, x, y, tex === amber ? '#ff7825' : '#5dcaff', opacity, 1.2 + h)
      line(g, (x + x2) * 0.5, (y + y2) * 0.5, x, y, '#fff7d2', opacity, 0.58 + e)
    }
  }
  function maple(g: Pen, t: number, x: number, y: number, size: number, rot: number) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    g.scale(size, size * (0.52 + 0.46 * Math.sin(3 * t)))
    g.globalAlpha = 0.94
    g.fillStyle = '#ed7030'
    g.beginPath()
    const verts = [
      [0, 5],
      [-11, 6],
      [-8, 3],
      [-15, -2],
      [-9, -2],
      [-11, -8],
      [-4, -2],
      [-3, -10],
      [0, -17],
      [3, -5],
      [6, -8],
      [5, -2],
      [14, -8],
      [12, -1],
      [16, 0],
      [8, 4],
      [10, 7]
    ]
    for (const [u, v] of verts) g.lineTo(u, v)
    g.closePath()
    g.fill()
    line(g, 0, 12, 0, -12, '#ffca76', 0.85, 1.1)
    line(g, 0, 4, 11, -4, '#ffa954', 0.79, 0.9)
    line(g, 0, 4, -9, -5, '#ffae5c', 0.79, 0.9)
    g.restore()
  }

  function filament(
    g: Pen,
    x: number,
    y: number,
    u: number,
    v: number,
    k: number,
    t: number,
    intensity: number,
    kind: HTMLCanvasElement,
    depth: number
  ) {
    if (intensity < 0.025) return
    const dx = u - x,
      dy = v - y
    const l = Math.hypot(dx, dy)
    const count = Math.max(6, Math.floor(l / 10))
    const path = new Path2D()
    path.moveTo(x, y)
    const offset = tau(hash(k))
    for (let i = 1; i <= count; i++) {
      const p = i / count
      const fine = (hash(i * 79 + 31 * k) - 0.5) * 19
      const wave =
        Math.sin(p * 14 + offset + t * 2.7) * l * 0.056 + Math.sin(p * 27 - offset - t * 4) * 5
      const delta = (fine + wave) * envelope(p)
      const a = x + dx * p + (delta * dy) / l
      const b = y + dy * p - (delta * dx) / l
      path.lineTo(a, b)
      if (depth && (i === Math.floor(count * 0.32) || i === Math.floor(count * 0.72))) {
        const sign = i < count / 2 ? -1 : 1
        const phi = Math.atan2(dy, dx) + sign * (0.36 + 0.9 * hash(k + i))
        filament(
          g,
          a,
          b,
          a + l * 0.31 * Math.cos(phi),
          b + l * 0.31 * Math.sin(phi),
          k + i * 8,
          t,
          intensity * 0.69,
          kind,
          0
        )
      }
    }
    const hot = kind === amber
    const width = depth ? 1 : 0.55
    for (const [w, a, col] of [
      [15, 0.08, hot ? '#ff2a0d' : '#257ffd'],
      [7, 0.19, hot ? '#ff5f16' : '#219ffc'],
      [3, 0.57, hot ? '#ff7b3e' : '#67dfff'],
      [1.15, 0.98, hot ? '#fff9ba' : '#ecffff']
    ] as const) {
      g.globalAlpha = clamp(intensity * a)
      g.lineWidth = w * width
      g.strokeStyle = col
      g.stroke(path)
    }
  }
  function tide(
    g: Pen,
    t: number,
    x: number,
    y: number,
    r: number,
    duration: number,
    strength: number,
    cold: boolean
  ) {
    if (t < 0 || t > duration) return
    const p = t / duration
    const rad = r * (1 - (1 - p) ** 2.2)
    const v = (1 - p) ** 1.55 * strength
    const pale = cold ? '#d3faff' : '#ffce8a'
    const blueLine = cold ? '#43caff' : '#ff5826'
    for (const [w, op] of [
      [10, 0.15],
      [4, 0.32],
      [1.5, 0.82]
    ]) {
      ring(g, x, y, rad, 0.24, w > 2 ? blueLine : pale, v * op, w)
    }
    ring(g, x, y, rad * 0.89, 0.24, pale, v * 0.8, 1.2, 0.12, 0.41)
    ring(g, x, y, rad * 0.72, 0.24, pale, v * 0.62, 1.4, 3.62, 0.27)
    glow(g, cold ? blue : amber, x, y, rad, v * 0.25, rad * 0.24)
  }
  function streak(g: Pen, x: number, y: number, r: number, a: number, alpha: number, tex = white) {
    if (alpha < 0.002) return
    g.save()
    g.translate(x, y)
    g.rotate(a)
    glow(g, tex, 0, 0, r, alpha, 2.8)
    glow(g, tex, 0, 0, r * 0.23, alpha, 6)
    glow(g, tex, 0, 0, r * 0.035, alpha * 0.77, r * 0.25)
    g.restore()
  }
  function ribbon(
    g: Pen,
    t: number,
    x: number,
    y: number,
    r: number,
    alpha: number,
    phase: number
  ) {
    if (alpha < 0.005) return
    g.save()
    g.translate(x, y)
    g.rotate(-0.49)
    g.scale(1, 0.245)
    const start = phase + t * 1.6
    const length = Math.PI * 1.27
    for (let j = 0; j < 22; j++) {
      const p = j / 22
      const a = start + p * length
      const rr = r * (0.95 + 0.05 * Math.sin(t * 1.2 + phase + 3 * p))
      const v = envelope(p) * alpha
      for (const [w, col, o] of [
        [14, '#ff4315', 0.1],
        [4, '#ff6a1b', 0.55],
        [1.9, '#ffe6a0', 0.98]
      ] as const) {
        g.beginPath()
        g.ellipse(0, 0, rr, rr, 0, a, a + length / 22 + 0.011)
        g.lineWidth = w
        g.strokeStyle = col
        g.globalAlpha = clamp(v * o)
        g.stroke()
      }
    }
    g.restore()
  }
  function valleyFx(g: Pen, t: number, dt: number, high: boolean, gain: number) {
    const k = high ? 1 : 0.42
    const wave = 0.52 + 0.43 * Math.sin(3 * t + 0.3)
    const impact = pulse(dt, 0.78, 0.23)
    const s = clamp(dt / 0.76)
    const x = 630
    const y = 269
    glow(g, amber, 458, 81, 150, (0.1 + 0.12 * wave) * gain)
    glow(g, blue, 790, 259, 128, (0.17 + 0.17 * (1 - wave)) * gain)
    sparks(g, t, high ? 54 : 17, 322, 281, 330, 340, amber, gain, -101)
    sparks(g, t + 0.75, high ? 30 : 12, 646, 315, 284, 193, blue, gain * 0.85, 84)
    const level = 0.19 + wave * 0.16 + impact * 0.48
    glow(g, amber, x - 31, y, 96, level * gain)
    glow(g, blue, x + 46, y, 123, level * gain)
    if (high) {
      const z = fract(t / 3.78)
      const electric = 0.19 + 0.68 * pulse(z, 0.52, 0.1)
      filament(g, 647, 272, 816, 211, 6 + Math.floor(t / 3.78), t, electric, blue, 1)
      filament(g, 760, 300, 908, 154, 15, t, 0.55 * electric, blue, 1)
      streak(g, x, y + 2, 71, -0.08, 0.2 + 0.25 * wave)
    }
    if (dt >= 2.7) return
    const launch = envelope(s)
    const warmX = 313 + 317 * s
    const coolX = 900 - 270 * s
    const py = 260 + 9 * s - 99 * (1 - s) ** 2
    glow(g, amber, warmX, py, 84, launch * 0.9 * k)
    glow(g, blue, coolX, py, 85, launch * 0.95 * k)
    streak(g, warmX, py, 86, 0.15, launch * k, gold)
    streak(g, coolX, py, 86, -0.19, launch * k, nimbus)
    if (high && s < 1) {
      filament(g, 916, 146, coolX, py, 77, t, 0.94 * launch, blue, 1)
      filament(g, 304, 244, warmX, py, 64, t, 0.72 * launch, amber, 1)
    }
    glow(g, white, x, y, 68, impact * k)
    streak(g, x, y, 315, -0.09, impact * k)
    if (high) {
      filament(g, x, y, 644, -8, 34, t, impact * 0.77, nimbus, 1)
      comet(g, dt - 0.7, x, y, 66, amber, 582, Math.PI * 0.85, Math.PI * 0.59)
      comet(g, dt - 0.7, x, y, 64, blue, 590, -1.45, 1.68)
      tide(g, dt - 0.71, x, y, 303, 1.39, 0.99, true)
      tide(g, dt - 0.83, x, y, 226, 1.48, 0.8, false)
    }
  }
  function riverFx(g: Pen, t: number, dt: number, high: boolean, gain: number) {
    falls(g, t, 551, 122, 148, 110, gain)
    water(g, t, high ? 26 : 13, 303, 895, 249, 299, gain)
    const impact = pulse(dt, 0.77, 0.34)
    glow(g, white, 631, 216, 95, (0.15 + impact * 0.6) * gain, 46)
    glow(g, gold, 635, 108, 77, (0.18 + 0.11 * Math.sin(t * 1.6)) * gain, 26)
    streak(g, 632, 261, 69, 0, (0.32 + 0.12 * Math.sin(t * 2.2)) * gain, gold)
    if (high) {
      for (let i = 0; i < 3; i++) {
        const p = fract(t * 0.119 + i * 0.347)
        const x = 370 + i * 215 - 60 * p + 22 * Math.sin(tau(p) + i)
        const y = -14 + p * 332 + 6 * Math.sin(tau(p) * 3)
        maple(g, t + i * 0.77, x, y, 0.38 + i * 0.07, 3.7 * p + 0.6 * Math.cos(9 * p + i))
      }
      spray(g, dt - 0.59, 632, 261, 43, 0.89, 0.8)
    }
    tide(g, dt - 0.59, 632, 262, 194, 1.81, gain, true)
    tide(g, dt - 0.89, 632, 262, 124, 1.71, gain * 0.94, false)
    tide(g, dt - 0.2, 494, 261, 66, 1.43, gain, true)
    tide(g, dt - 0.25, 782, 261, 66, 1.43, gain, true)
  }
  function emberFx(g: Pen, t: number, dt: number, high: boolean, gain: number) {
    const power = pulse(dt, 0.87, 0.47)
    const lit = 0.51 + 0.43 * Math.sin(t * 2.44)
    water(g, t, high ? 15 : 7, 291, 888, 262, 301, gain)
    sparks(g, t, high ? 106 : 36, 296, 312, 694, 381, amber, gain, -116)
    glow(g, amber, 556, 285, 205, (0.38 + 0.21 * lit + power * 0.25) * gain, 49)
    glow(g, amber, 754, 53, 161, (0.12 + 0.21 * lit) * gain, 61)
    if (high) {
      ribbon(g, t, 521, 283, 165, 0.37 + 0.21 * lit, 2)
      ribbon(g, t, 491, 279, 184, 0.24 + 0.27 * (1 - lit), 5)
      const s = clamp(dt / 1.5)
      ribbon(g, t * 1.9, 527, 246, 84 + s * 217, power * 0.94, t)
      ribbon(g, t * 1.7, 517, 241, 52 + s * 246, power, t + 2.8)
      comet(g, dt - 0.42, 531, 296, 111, amber, 630, 3.03, 3.29)
      spray(g, dt - 0.58, 389, 288, 44, 0.89, 0.79, gold)
    }
    tide(g, dt - 0.35, 531, 290, 265, 1.59, gain, false)
    streak(g, 531, 287, 199, -0.11, gain * (power + 0.15))
  }
  function electricFx(g: Pen, t: number, dt: number, high: boolean, gain: number) {
    const x = 785
    const y = 230
    const surge = pulse(dt, 0.67, 0.28) + pulse(dt, 1.37, 0.29) * 0.56
    const lit = 0.5 + 0.35 * Math.sin(t * 3.4)
    const cycle = fract(t / 3.23)
    const a = (0.16 + 0.24 * lit + 0.44 * pulse(cycle, 0.26, 0.095) + 0.7 * surge) * gain
    glow(g, blue, x, y, 175, (0.35 + 0.42 * lit + 0.5 * surge) * gain)
    glow(g, nimbus, x, y, 88, (0.41 + 0.4 * surge) * gain)
    sparks(g, t, high ? 58 : 19, 544, 323, 343, 218, blue, gain, -102)
    streak(g, x, y, 120 + 160 * surge, -0.18, a * 0.98, nimbus)
    const k = Math.floor((t + 0.6) / 3.23) * 8
    filament(g, x, y, 523, 304, k + 9, t, a, blue, 1)
    filament(g, x, y, 914, 69, k + 18, t, a * 0.87, blue, 1)
    if (high) {
      filament(g, x, y, 703, 318, k + 23, t, a * 0.8, blue, 0)
      const f = clamp((dt - 0.24) / 0.39)
      if (surge > 0.025) {
        filament(g, x, y, x - 388 * f, y - 84 * f, k + 3, t, surge, blue, 1)
        filament(g, x, y, x + 53 * f, y - 262 * f, k + 8, t, surge * 0.82, blue, 1)
        filament(g, x, y, x - 354 * f, y + 38 * f, k + 14, t, surge * 0.7, blue, 1)
      }
      comet(g, dt - 0.46, x, y, 79, blue, 617, 2.65, 3.98)
      comet(g, dt - 1.11, x, y, 31, blue, 377, -2.4, 4.19)
    }
  }
  function afterFx(g: Pen, t: number, dt: number, high: boolean, gain: number) {
    water(g, t, high ? 27 : 14, 252, 436, 226, 296, gain)
    water(g, t + 0.82, high ? 9 : 4, 438, 640, 270, 296, gain)
    water(g, t + 0.45, high ? 18 : 9, 680, 893, 248, 299, gain)
    falls(g, t, 595, 36, 82, 70, 0.47 * gain)
    const traverse = dt < 2.8 ? (dt - 0.27) / 1.95 : (fract((t + 0.6) / 6.8) - 0.19) * 2.1
    const p = clamp(traverse)
    const x = 551 + 179 * p
    const y = 194 - 52 * p
    const light = envelope(p) ** 2 * gain
    glow(g, gold, x, y, 31, light * 0.8)
    streak(g, x, y, 100, -0.276, light)
    glow(g, amber, 723, 263, 84, 0.27 * gain * (0.78 + 0.22 * Math.sin(t * 2)), 21)
    tide(g, dt - 0.42, 318, 231, 81, 1.68, gain, true)
    tide(g, dt - 0.95, 728, 269, 110, 1.84, gain, false)
    if (high) {
      for (const [u, v, delay] of [
        [318, 231, 0],
        [728, 269, 0.55]
      ]) {
        const z = dt - delay
        if (z < 0 || z > 0.42) continue
        const top = v * (z / 0.42) ** 2
        line(g, u, top, u + 2, top - 22, '#e1faff', 0.85, 1.65)
        glow(g, white, u, top, 4, 0.7, 9)
      }
    }
  }

  const scenes = {
    clash: valleyFx,
    cascade: riverFx,
    embers: emberFx,
    lightning: electricFx,
    rain: afterFx
  }
  return (g: Pen, effect: Weather, seconds: number, full: boolean) => {
    const count = effect === 'rain' ? 162 : effect === 'embers' ? 53 : 88
    const gain = full ? 1 : 0.46
    rain(
      g,
      seconds,
      full ? count : count / 2,
      gain * (effect === 'rain' ? 0.74 : 0.49),
      245,
      953,
      300,
      effect === 'cascade' ? 0.05 : 0.155
    )
    scenes[effect](g, seconds, seconds % 10, full, gain)
  }
}
