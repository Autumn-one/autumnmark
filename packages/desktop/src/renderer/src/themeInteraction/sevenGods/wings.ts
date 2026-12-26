import type { Pen } from '../arcs/ink'
import { artwork } from './art'
import {
  TAU,
  arc,
  bolt,
  burst,
  chip,
  clamp,
  cream,
  gate,
  glow,
  gold,
  hash,
  polygon,
  ramp,
  red,
  ring,
  rise,
  scope,
  smooth,
  star,
  washRing
} from './particles'

const { cos, sin, abs } = Math

function plume(g: Pen, x: number, y: number, w: number, angle: number, turn: number, op = 1) {
  scope(g, op, () => {
    g.translate(x, y)
    g.rotate(angle)
    g.scale(w / 200, (w / 200) * (0.08 + 0.92 * abs(cos(turn))))
    if (artwork) g.drawImage(artwork.feather, -12, -43)
    else polygon(g, [0, 0, 98, -15, 194, -20, 66, 15], gold)
  })
}

export function wings(g: Pen, t: number) {
  const h = t - 1.94,
    frame = Math.floor(t * 16)
  const pre = gate(t, 0, 0.54, 1.43, 1.79)
  const light = gate(h, -0.02, 0.088, 0.44, 1.48)
  const press = smooth(t, 0.26, 1.76)

  scope(g, pre, () => {
    glow(g, 0, 47, 656, 270, '#ce722c', 0.37)
    for (const side of [-1, 1]) {
      scope(g, 1, () => {
        g.scale(side, 1)
        for (let layer = 0; layer < 3; layer++) {
          const n = 24 - 3 * layer
          for (let i = n - 1; i >= 0; i--) {
            const k = 17 * i + layer * 35,
              z = i / n,
              q = (t * 0.45 + hash(k)) % 1
            const a =
              0.78 - 1.31 * z - 0.15 * sin(z * 3.14) - 0.51 * (1 - rise(t, 0, 0.54)) + press * 0.21
            const arm = (1 - z) * 33 + z * 124 + layer * 14
            const x = (1 - press) * 162 + 95 + cos(a) * arm + sin(t * 5 + k) * 8
            const y = 76 + sin(a) * arm * 1.61 - 60 * z + layer * 27 + 12 * cos(t * 3 + z * 7)
            const len =
              (183 + z * z * 337 + hash(k) * 46 - 61 * layer) * (0.68 + rise(t, 0, 0.79) * 0.32)
            const ang = a - 0.29 * (1 - z) - press * 0.15 + 0.058 * cos(t * 4 + k * 0.3)
            plume(g, x, y, len, ang, q * 1.26 + k, 0.12 + 0.088 * layer)
            if (i % 4 === 0) glow(g, x, y, 96, 30, gold, 0.22)
          }
        }
      })
    }
    for (let i = 0; i < 76; i++) {
      const k = i * 3.12,
        u = (t * 0.654 + hash(k)) % 1,
        a = hash(k + 1) * TAU,
        r = 62 + 570 * (1 - u)
      const x = r * cos(a),
        y = 35 + r * sin(a) * 0.71
      plume(
        g,
        x,
        y,
        12 + hash(k + 2) * 102,
        a + Math.PI + sin(k + 2 * t) * 0.3,
        k + 4 * t,
        sin(u * Math.PI) * 0.93
      )
    }
  })
  scope(g, gate(t, 0.44, 0.88, 1.62, 1.78), () => {
    glow(g, 0, 0, 184, 225, '#ff3219', 0.34)
    for (let j = 0; j < 3; j++) {
      const r = (119 + j * 36) * (1 - 0.85 * smooth(t, 1.32, 1.82)),
        a = (t * 1.21 - 3.4 * smooth(t, 0.98, 1.8)) * (j === 1 ? -1 : 1)
      arc(g, 0, 0, r, 0, TAU, j % 2 ? gold : red, 1.6)
      ring(g, a, r, 1, 0, j % 2 ? gold : red, 13)
      for (let i = 0; i < 18; i++) {
        const theta = a + (i * TAU) / 18
        arc(g, 0, 0, r - 7, theta, theta + 0.25, cream, 0.97)
        if (i % 2 === 0) glow(g, r * cos(theta), r * sin(theta), 13, 13, red, 1)
      }
    }
  })
  if (h < 0) {
    const size = (0.38 + 0.8 * rise(t, 0, 1.2)) * (1 - 0.8 * smooth(t, 1.54, 1.84))
    scope(g, smooth(t, 0, 0.26), () => {
      g.scale(size, size)
      glow(g, 0, 0, 124, 196, red, 0.64)
      if (artwork) g.drawImage(artwork.core, -34, -106)
      star(g, 0, 0, 70, cream, 0.96)
    })
    if (t > 1)
      scope(g, gate(t, 1, 1.47, 1.68, 1.79), () => {
        for (let j = 0; j < 6; j++) {
          const a = (j * TAU) / 6 + t
          bolt(g, 0, 0, 225 * cos(a), 180 * sin(a), 22, frame + j, red, 1.45)
        }
      })
    glow(g, 0, 0, 210, 1.3, red, smooth(t, 1.68, 1.93))
    return
  }
  scope(g, light, () => {
    glow(g, 0, 0, 720, 349, '#f52808', 0.24)
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7 + 0.32 * sin(i * 3.13) + t * 0.04
      bolt(
        g,
        0,
        0,
        596 * cos(a),
        397 * sin(a),
        48,
        i * 52 + Math.floor(frame * 0.4) * 0.13,
        '#ff1806',
        0.52 + 0.68 * hash(i)
      )
    }
    const w = 1024 * (0.76 + 0.26 * rise(h, 0, 0.27) + 0.2 * smooth(h, 0.42, 1.36))
    scope(g, 1, () => {
      g.globalCompositeOperation = 'screen'
      if (artwork) g.drawImage(artwork.wings, -w / 2, (-w * 273) / 1024, w, (w * 573) / 1024)
    })
    ring(g, t * 1.2, 385, 0.24, -0.23, red, 13)
    ring(g, t * 1.14, 490, 0.28, 0.27, '#ff5c21', 8)
    star(g, 0, 0, 98, cream, 0.35)
  })
  if (h < 0.32) {
    const f = 1 - smooth(h, 0.032, 0.188)
    glow(g, 0, 0, 980, 453, '#ff7246', f * 0.93)
    glow(g, 0, 0, 172, 778, cream, f * 0.88)
    star(g, 0, 0, 340, cream, f)
  }
  washRing(g, h / 0.86, 900, 0, 0.7, '#ff4526', 2.1)
  washRing(g, (h - 0.04) / 1.27, 929, 0, 0.24, gold)
  burst(g, h / 1.23, 0, 0, '#ff371e', 214, 859, 31, 0.76, 165)
  burst(g, h / 1.17, 0, 0, cream, 121, 644, 144, 0.97, 89)
  for (let i = 0; i < 97; i++) {
    const k = i * 13.4,
      a = hash(k + 1) * TAU,
      u = clamp(h / (0.7 + hash(k + 2) * 1.46))
    const r = rise(u) * (0.13 + hash(k + 3)) * (i % 3 === 0 ? 912 : 463)
    const x = r * cos(a),
      y = r * sin(a) * 0.7 + 251 * u * u
    scope(g, 1 - smooth(u, 0.38, 1), () =>
      chip(
        g,
        x,
        y,
        (3 + hash(k + 4) ** 3 * 19) * (1 + u),
        a + u * 4,
        k + u * 8,
        i,
        i % 4 ? cream : red
      )
    )
  }
  for (let j = 0; j < 55; j++) {
    const k = 11.812 * j,
      a = hash(k + 3) * TAU,
      u = clamp((h - hash(k) * 0.26) / (1.3 + hash(k + 1) * 1.35))
    const r = 72 + (1 - (1 - u) ** 5) * (130 + hash(k + 4) * 541)
    const x = r * cos(a) + 49 * sin(k + u * 5),
      y = r * sin(a) * 0.64 + 292 * u * u
    const z = 14 + hash(k + 6) ** 3 * 121
    plume(
      g,
      x,
      y,
      z,
      a + u * 4.9 + 0.34 * sin(u * 8 + j),
      k + u * 6.8,
      gate(u, 0, 0.065, 0.43, 1) * 0.97
    )
  }
  const end = ramp(h, 0.69, 2.64)
  if (end > 0) {
    const x = 38 + cos(end * 6) * 89,
      y = -177 + end * 390
    glow(g, x, y, 127, 50, '#ffb466', sin(end * Math.PI) * 0.36)
    plume(g, x, y, 129, 2.52 + 0.54 * sin(end * 7), end * 4.1, gate(end, 0, 0.23, 0.77, 0.99))
  }
}
