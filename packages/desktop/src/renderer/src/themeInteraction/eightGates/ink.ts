import { ease } from '../arcs/ink'
import type { Pen } from '../arcs/ink'
import { sprites } from './sprites'

const { sin, cos, min, max, pow } = Math
export const TAU = 2 * Math.PI
export const pi = Math.PI
export const hi = '#fff4ce'
export const red = '#ff3215'
export const fire = '#ed150c'
export const gold = '#ffac4c'
export const ice = '#b3ecff'
export const gates = '开休生伤杜景惊死'

// Keep each particle on the same trajectory between frames.
export const rand = (n: number) => {
  const x = sin(n * 127.1 + 222.7) * 43758.5453
  return x - Math.floor(x)
}
export const clamp = (v: number, l = 0, h = 1) => max(l, min(h, v))
export const mix = (a: number, b: number, v: number) => a + (b - a) * v
export const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
export const rise = (v: number, a: number, b: number) => ease(range(v, a, b))
export const windowed = (v: number, a: number, b: number, c: number, d: number) =>
  range(v, a, b) * (1 - range(v, c, d))
export const at = (x: number, y: number, r: number, a: number) => [x + cos(a) * r, y + sin(a) * r]

export function gateBrush(ctx: Pen, w: number, h: number, unit: number) {
  const op = (v: number) => {
    ctx.globalAlpha *= clamp(v)
  }
  function layer(v: number, callback: () => void, mode?: GlobalCompositeOperation) {
    if (v <= 0) return
    ctx.save()
    op(v)
    if (mode) ctx.globalCompositeOperation = mode
    callback()
    ctx.restore()
  }
  function frame(x: number, y: number, a: number, k: number, callback: () => void) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.scale(k, k)
    callback()
    ctx.restore()
  }
  function glow(x: number, y: number, r: number, col: string, k = 1, ratio = 1) {
    if (r < 0.1 || k <= 0) return
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, ratio)
    op(k)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, col)
    g.addColorStop(0.3, col + '87')
    g.addColorStop(1, col + '00')
    ctx.fillStyle = g
    ctx.fillRect(-r, -r, 2 * r, 2 * r)
    ctx.restore()
  }
  function path(p: number[], c: string | CanvasGradient, l = 0) {
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
    if (l) {
      ctx.strokeStyle = c
      ctx.lineWidth = l
      ctx.stroke()
    } else {
      ctx.closePath()
      ctx.fillStyle = c
      ctx.fill()
    }
  }
  function dart(x: number, y: number, a: number, len: number, size: number, c: string) {
    const dx = cos(a),
      dy = sin(a),
      s = len * 0.25
    path(
      [
        x,
        y,
        x + s * dx - size * dy,
        y + s * dy + size * dx,
        x + dx * len,
        y + dy * len,
        x + s * dx + size * dy * 0.55,
        y + s * dy - size * dx * 0.55
      ],
      c
    )
  }
  function arc(
    x: number,
    y: number,
    rx: number,
    ry: number,
    tilt: number,
    a: number,
    len: number,
    l: number,
    c: string
  ) {
    if (rx < 1 || ry < 1 || l <= 0) return
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, tilt, a, a + len, len < 0)
    ctx.strokeStyle = c
    ctx.lineWidth = l
    ctx.stroke()
  }
  function brokenRing(
    x: number,
    y: number,
    r: number,
    ratio: number,
    turn: number,
    col: string,
    v: number,
    thick = 1,
    tilt = 0
  ) {
    if (r < 1 || v <= 0) return
    layer(v, () => {
      for (let i = 0; i < 12; i++) {
        const rr = r * (1 + rand(i + 12) * 0.12)
        arc(
          x,
          y,
          rr,
          rr * ratio,
          tilt,
          turn + (TAU * i) / 12,
          0.14 + rand(i + 3) * 0.9,
          thick * (0.6 + 3 * rand(i)),
          i % 5 ? col : hi
        )
      }
      arc(x, y, r * 0.98, r * ratio * 0.98, tilt, -turn, 5.4, thick, col)
    })
  }
  function blade(
    x: number,
    y: number,
    a: number,
    r: number,
    spread: number,
    k: number,
    color: string,
    tilt = 0.32
  ) {
    frame(x, y, 0, 1, () => {
      ctx.scale(1, tilt)
      const pts: number[] = [],
        back: number[] = []
      for (let i = 0; i <= 42; i++) {
        const u = i / 42,
          z = a + u * spread
        const d = k * sin(pi * u) * (0.3 + u * 1.6)
        pts.push(cos(z) * r, sin(z) * r)
        back.unshift(cos(z) * (r - d), sin(z) * (r - d))
      }
      path(pts.concat(back), color)
    })
  }
  function sparks(
    x: number,
    y: number,
    s: number,
    n: number,
    p: number,
    c = red,
    seed = 0,
    gravity = 0.26,
    loop = false
  ) {
    if (p <= 0 || (!loop && p >= 1)) return
    for (let i = 0; i < n; i++) {
      const j = i + seed * 71,
        a = TAU * rand(j + 2),
        d = rand(j + 8)
      const raw = p * (1.12 + rand(j + 3) * 0.33) - rand(j + 6) * 0.22
      if (raw <= 0) continue
      const u = loop ? raw % 1 : clamp(raw)
      const r = s * (0.08 + d * 0.94) * ease(u)
      const xx = x + cos(a) * r,
        yy = y + sin(a) * r + s * gravity * u * u
      const col = c === ice ? (i % 3 ? ice : '#ffffff') : i % 5 === 0 ? hi : i % 4 === 0 ? gold : c
      if (u <= 0 || u >= 1) continue
      const fade = loop ? min(1, u * 12) * (1 - u) : 1 - u
      ctx.save()
      op(fade * (0.5 + rand(i + 5)))
      dart(
        xx,
        yy,
        a + u * u * 1.4,
        s * (0.013 + 0.168 * d * (1 - u) ** 2),
        s * (0.001 + 0.005 * rand(j + 4)),
        col
      )
      if (i % 11 === 0) glow(xx, yy, s * 0.042, col, 0.7)
      ctx.restore()
    }
  }
  function speed(x: number, y: number, p: number, c: string, amount = 105) {
    layer(windowed(p, 0, 0.15, 0.54, 1), () => {
      for (let i = 0; i < amount; i++) {
        const a = TAU * rand(i + 113)
        const inner = unit * (0.22 + rand(i + 40) * 0.46 + ((p + rand(i + 94)) % 1) * 0.29)
        const [xx, yy] = at(x, y, inner, a)
        dart(
          xx,
          yy,
          a,
          unit * (0.06 + rand(i + 61) * 0.9),
          0.45 + pow(rand(i + 46), 6) * 6.5,
          i % 8 ? c : '#fff2da'
        )
      }
    })
  }
  function shade(opacity: number, color = '#050405') {
    layer(opacity, () => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, w, h)
    })
  }
  function stamp(x: number, y: number, letter: string, s: number, color = fire) {
    frame(x, y, -0.085, s, () => {
      ctx.fillStyle = color
      ctx.fillRect(-0.54, -0.54, 1.08, 1.08)
      ctx.lineWidth = 0.023
      ctx.strokeStyle = '#ffd1a2'
      ctx.strokeRect(-0.466, -0.466, 0.932, 0.932)
      ctx.scale(1 / 100, 1 / 100)
      ctx.font = 'bold 74px "Noto Serif SC", SimSun, serif'
      ctx.fillStyle = '#fff6d9'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(letter, 0, 4)
    })
  }
  function lettering(
    index: number,
    p: number,
    x: number,
    y: number,
    size: number,
    sign: string,
    col = red
  ) {
    const ink = sprites.titles
    if (!ink?.width || p <= 0 || p >= 1) return
    const wu = ink.width / 2,
      hu = ink.height / 2
    const u = rise(p, 0, 0.23)
    const f = windowed(p, 0, 0.11, 0.67, 0.98)
    layer(f, () =>
      frame(x - size * (1 - u) * 0.2, y, -0.09, 1, () => {
        for (let j = 0; j < 11; j++) {
          const dy = (rand(j + 70) - 0.5) * size * 0.16
          dart(
            -size * 0.1,
            dy + size * 0.11,
            -0.08 + rand(j + 8) * 0.09,
            size * (0.84 + rand(j) * 0.55) * u,
            size * 0.029,
            j % 3 ? '#150b09' : col
          )
        }
        layer(
          1,
          () => {
            const width = size * u
            ctx.drawImage(
              ink,
              (index % 2) * wu,
              Math.floor(index / 2) * hu,
              wu * u,
              hu,
              0,
              -size * 0.25,
              width,
              size * 0.5
            )
          },
          'screen'
        )
        if (sign && u > 0.92) stamp(size * 1.06, size * 0.084, sign, size * 0.15, col)
      })
    )
  }
  function leaf(x: number, y: number, a: number, s: number, c: string) {
    frame(x, y, a, s, () => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.moveTo(-1, 0)
      ctx.quadraticCurveTo(-0.04, -0.78, 1, -0.12)
      ctx.quadraticCurveTo(0.43, 0.6, -1, 0)
      ctx.fill()
      path([-0.95, 0, 0.6, -0.08, -1, 0.066], '#40130d')
    })
  }
  function vapor(x: number, y: number, s: number, phase: number, color: string, alpha: number) {
    layer(
      alpha,
      () =>
        frame(x, y, 0, s, () => {
          for (let i = 0; i < 13; i++) {
            const j = i * 3,
              z = (phase * 0.28 + rand(j)) % 1
            const base = (rand(53 + j) - 0.5) * 0.45,
              height = 0.18 + rand(j + 18) * 0.78
            const l: number[] = [],
              r: number[] = []
            for (let k = 0; k <= 32; k++) {
              const u = k / 32,
                v = u * height
              const dx =
                sin(v * 11 + phase * 2 + i) * (0.038 + v * 0.086) + 0.1 * sin(v * 5 + i) * u
              const a = base + dx + u * 0.12
              const b = -v - z * 0.44
              const off =
                (1 - u) *
                (0.008 + 0.041 * rand(j + 8)) *
                (0.65 + 0.35 * sin(v * 15 + i + phase * 3))
              l.push(a - off, b)
              r.unshift(a + off, b)
            }
            layer(sin(pi * z) * (0.25 + 0.68 * rand(i + 2)), () =>
              path(l.concat(r), i % 3 ? color : '#ff5b29')
            )
          }
        }),
      'screen'
    )
  }

  return {
    layer,
    frame,
    glow,
    path,
    dart,
    arc,
    brokenRing,
    blade,
    sparks,
    speed,
    shade,
    stamp,
    lettering,
    leaf,
    vapor
  }
}
