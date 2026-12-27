import type { Pen } from '../arcs/ink'
import {
  ink,
  pi,
  tau,
  noise,
  sat,
  ramp,
  ease,
  smooth,
  envelope,
  violet,
  lilac,
  pale,
  fire,
  sun
} from './ink'
const { sin, cos, pow, min, max } = Math
const facets: number[][][] = []
for (let j = 0; j < 15; j++) {
  for (let i = 0; i < 28; i++) {
    const point = (k: number, l: number) => {
      const id = (k % 28) * 61 + l
      const a = (k * tau) / 28 + (noise(id + 71) - 0.5) * 0.176 + 0.068 * sin(l * 1.8)
      const h = (l / 15 - 0.5) * pi + (noise(id + 100) - 0.5) * 0.11 * sin((pi * l) / 15)
      const d = 0.973 + noise(id + 808) * 0.12 + 0.036 * cos(a * 6 + l * 1.67)
      return [cos(a) * cos(h) * d, sin(h) * d, sin(a) * cos(h) * d]
    }
    const A = point(i, j),
      B = point(i + 1, j),
      C = point(i + 1, j + 1),
      D = point(i, j + 1)
    facets.push([A, B, C], [C, D, A])
  }
}

export function gravity(c: Pen) {
  const { arc, ball, glow, path, ray, ripple, rock, bolt, flash, sparks, fog } = ink(c)
  function pulse(x: number, y: number, t: number, ultimate = false) {
    const wind = ultimate ? 0.23 : 0.055
    const u = ramp(t, wind, 1)
    const wave = 1 - pow(1 - u, 3.6)
    const s = ultimate ? 1.72 : 1
    const rad = wave * 289 * s
    const a = envelope(t, 0, 1, 0.2)
    const shock = envelope(u, 0, 0.55, 0.06)
    if (t < wind + 0.05) {
      const f = min(1, t / wind)
      glow(x, y, 130 * (1 - f) + 45, violet, a * 2)
      for (let i = 0; i < 4; i++) arc(x, y, (1 - f) * 135 + 8 * i, pale, 1.5, a)
      ripple(x, y, 36 * f, ramp(t, wind + 0.05, wind))
    }
    if (!u) return
    const ink = ultimate ? '#ff835f' : violet
    glow(x, y, rad * 1.13, ink, shock * 0.44)
    for (let i = 0; i < 118; i++) {
      const theta = i * 2.39996
      const d = rad * (0.95 + noise(i) * 0.91)
      const thickness = 1 + noise(i + 30) * 5
      const len = rad * (0.15 + 0.61 * noise(i + 56))
      ray(
        x + d * cos(theta),
        y + d * sin(theta),
        theta + pi,
        len,
        thickness,
        i % 4 ? ink : pale,
        a * (1 - u) * 0.62
      )
    }
    for (let k = 0; k < 4; k++) {
      const q = 1 - pow(1 - sat(u * 1.14 - k * 0.062), 3.6)
      const R = q * (1 - k * 0.109) * 282 * s
      if (R < 1) continue
      const alpha = (1 - q * 0.7) * ramp(u, 1, 0.48)
      arc(x, y, R, '#291343', 12 * (1 - q) + 3, alpha * 0.85)
      arc(x, y, R + 3, ink, 18 * (1 - q) + 6, alpha * 0.37)
      arc(x, y, R, pale, 1.6 + (1 - q) * 4, alpha)
      for (let i = 0; i < 17; i++) {
        const st = (i * tau) / 17 + q * 0.31 + k * 0.4
        const w = 2 + 13 * noise(k * 31 + i)
        const rad = R + (noise(i + 83) - 0.5) * 11
        arc(x, y, rad, ink, w, alpha * 0.54, 1, 0, st, st + 0.31)
        arc(x, y, rad + w * 0.4, pale, w * 0.33, alpha, 1, 0, st, st + 0.26)
      }
    }
    for (let k = 0; k < 3; k++) {
      const R = rad * (1.2 + k * 0.17)
      arc(x, y + 19, R, ink, 8, a * 0.4, 0.22 + k * 0.04)
      arc(x, y + 19, R - 4, pale, 2, a * 0.8, 0.22 + k * 0.04)
    }
    for (let i = 0; i < (ultimate ? 135 : 65); i++) {
      const l = sat(u * 1.24 - noise(i + 87) * 0.14)
      const angle = i * 2.4
      const d = (0.38 + noise(i + 100)) * s * 320 * ease(l)
      const xx = x + cos(angle) * d,
        yy = y + sin(angle) * d * 0.77 + 122 * l * l
      const size = (2 + noise(i + 900) ** 3 * 17) * s * (0.65 + l * 0.7)
      const opacity = envelope(l, 0, 1, 0.23)
      if (i % 3 === 0) ray(xx, yy, angle + pi, (1 - l) * 65, size * 0.4, ink, 0.7 * opacity)
      rock(xx, yy, size, angle + l * 7, i, opacity, ultimate)
    }
    if (ultimate)
      for (let i = 0; i < 19; i++) {
        const angle = (tau * i) / 19
        fog(
          x + cos(angle) * rad * 0.76,
          y + sin(angle) * rad * 0.33 + 70,
          (35 + noise(i) * 31) * wave,
          u,
          i,
          a * 0.76
        )
      }
    sparks(x, y, u, 125, 420 * s, ink, 44)
    flash(x, y, s * (1.65 - u), ink, 1 - ramp(u, 0.01, 0.39))
  }
  function attract(x: number, y: number, t: number) {
    const a = envelope(t, 0, 0.9, 0.14)
    const f = ease(ramp(t, 0, 0.72))
    const radius = 13 + 29 * f
    glow(x, y, 240, lilac, 0.64 * a)
    for (let i = 0; i < 84; i++) {
      const base = i * 2.4 + t * 0.38
      const u = sat((t - noise(i + 81) * 0.28) * 1.69)
      const q = 1 - pow(u, 2.4)
      const R = 230 + 240 * noise(i + 922)
      const p: number[][] = []
      for (let k = 0; k <= 14; k++) {
        const d = q + k * 0.018
        const angle = base + 0.65 * (1 - d) ** 2
        p.push([x + cos(angle) * d * R, y + sin(angle) * d * R * 0.72])
      }
      const alpha = envelope(u, 0, 1, 0.12)
      path(p, i % 2 ? lilac : violet, i % 6 === 1 ? 6 : 1.6, alpha * 0.52)
      path(p.slice(0, 7), pale, 1.1, alpha)
      const [xx, yy] = p[0]
      if (i % 3 !== 1) rock(xx, yy, 2 + 17 * noise(i + 223) ** 3, base - t * 8, i, alpha)
      else glow(xx, yy, 11, violet, 0.7 * alpha)
    }
    for (let k = 0; k < 7; k++) {
      const q = 1 - ((t * 1.6 + k / 7) % 1)
      const rad = radius + 240 * q * q
      arc(x, y, rad, violet, 9 * (1 - q), a * 0.32 * (1 - q), 0.86, -0.3)
      arc(x, y, rad, pale, 1.25, a * (1 - q), 0.86, -0.3)
    }
    glow(x, y, 110, violet, a)
    ball(x, y, radius * 1.18, '#0a0317', a)
    ripple(x, y, radius * 0.9, a * 0.65)
    arc(x, y, radius * 1.16, pale, 2.5, a)
    for (let i = 0; i < 5; i++)
      arc(
        x,
        y,
        radius * (1.5 + i * 0.15),
        pale,
        1.5,
        a * 0.68,
        0.48,
        (i * pi) / 5 + t * 3,
        0.8,
        3.6
      )
    flash(x, y, 0.92, violet, envelope(t, 0.68, 0.99, 0.14))
    if (t > 0.79) sparks(x, y, (t - 0.79) * 4.76, 41, 72, violet)
  }
  function planet(x: number, y: number, radius: number, t: number, a: number, build: number) {
    const theta = t * 1.12
    const draw: [number, number[][], string, number, number, boolean][] = []
    for (let i = 0; i < facets.length; i++) {
      const face = facets[i]
      const b = ramp(build, noise(i + 21) * 0.78, 1)
      if (!b) continue
      const ext = 1 + (1 - b) ** 4 * 0.8 + noise(i + 671) ** 3 * 0.046
      const pts = face.map(([X, Y, Z]) => {
        const xx = X * cos(theta) + Z * sin(theta)
        const zz = Z * cos(theta) - X * sin(theta)
        return [xx * 0.94 + Y * 0.342, Y * 0.94 - xx * 0.342, zz]
      })
      const avg = (k: number) => (pts[0][k] + pts[1][k] + pts[2][k]) / 3
      const nx = avg(0),
        ny = avg(1),
        nz = avg(2)
      if (nz < -0.14) continue
      const l = sat(-0.55 * nx - 0.8 * ny + 0.06 * nz + 0.51 * (noise(i + 119) - 0.38))
      const edge = nz < 0.3
      const shade = 8 + Math.round(l * 83 + noise(i + 240) * 21 + (edge ? 25 : 0))
      const poly = pts.map(([xx, yy]) => [x + xx * radius * ext, y + yy * radius * ext])
      const faceColor = 'rgb(' + shade * 1.13 + ',' + shade * 0.88 + ',' + (shade + 11) + ')'
      draw.push([nz, poly, faceColor, i, a * min(1, b * 4), edge])
    }
    draw.sort((A, B) => A[0] - B[0])
    for (const [nz, poly, color, i, alpha, edge] of draw) {
      path(poly, color, 0, alpha)
      path(poly, '#0f0a19', 0.74, alpha * 0.72, true)
      if (noise(99 + i) < 0.23 || edge)
        path(poly.slice(0, 2), edge ? '#ffd6a6' : '#d6987c', edge ? 1.8 : 1, alpha * 0.82)
      if (noise(321 + i) < 0.12 && nz > 0.3)
        path(poly.slice(1), fire, 1.08, alpha * (1 - build * 0.7))
    }
  }
  function star(x: number, y: number, t: number, room = 240) {
    const asc = smooth(ramp(t, 0.12, 0.45))
    const up = min(115, room - 93)
    const yy = y - max(0, up) * asc
    const charge = ramp(t, 0, 0.245)
    const body = smooth(ramp(t, 0.31, 0.75))
    const fade = envelope(t, 0.003, 1, 0.132)
    const bright = envelope(t, 0.2, 0.84, 0.15)
    const size = charge * 24 + body * 79
    const dark = '#0a0614'
    glow(x, yy, 160 + size * 2, fire, fade * (0.36 + 0.38 * body))
    glow(x, yy, 112 + size, violet, fade)
    if (t < 0.52)
      for (let i = 0; i < 9; i++) {
        const q = (i / 9 + t * 3) % 1
        arc(x, yy, (1 - q) ** 2 * 151 + size, lilac, 3, q * 0.77 * fade, 0.87, i + 3 * t, 0, 4.3)
        arc(x, yy, (1 - q) ** 2 * 151 + size, pale, 1.1, q * 0.86 * fade, 0.87, i + 3 * t, 0, 3.8)
      }
    for (let i = 0; i < 20; i++) {
      const ang = i * 2.4
      const d = size * (1 + noise(i + 700) * 0.08)
      const alpha = fade * (0.4 + 0.6 * sin(t * 26 + i) ** 2)
      const xx = x + cos(ang) * d,
        yyy = yy + sin(ang) * d
      ray(
        xx,
        yyy,
        ang,
        (18 + 52 * noise(i + 900)) * charge,
        2 + (i % 5),
        i % 3 ? fire : pale,
        alpha
      )
      if (i % 2 === 0 && t < 0.72)
        bolt(
          xx,
          yyy,
          x + cos(ang) * (d + 70),
          yy + sin(ang) * (d + 78),
          fire,
          alpha * charge,
          i + Math.floor(t * 20),
          9,
          9
        )
    }
    for (let j = 0; j < 3; j++) {
      const radius = (130 + 70 * j) * (1 - (t - 0.36) * 0.26)
      arc(x, yy, radius, '#fd997a', 1.25, bright * 0.74, 0.23, (j - 1) * 0.42)
      arc(x, yy, radius + 2, sun, 4, bright * 0.5, 0.23, (j - 1) * 0.42, t * 7, t * 7 + 1.3)
    }
    for (let i = 0; i < 173; i++) {
      const begin = 0.065 + 0.47 * noise(i + 411)
      const q = ramp(t, begin, begin + 0.28 + noise(i + 270) * 0.1)
      const f = 1 - pow(q, 1.9)
      const angle = i * 2.399 + q * 0.28
      const d = (0.45 + noise(i + 321) * 0.86) * 371 * f + size * 0.67
      const xx = x + cos(angle) * d
      const yyy = yy + sin(angle) * d * 0.7 + f * 112
      const rad = (2 + 17 * noise(i + 83) ** 2) * (0.71 + 0.55 * q)
      const a = envelope(q, 0, 1, 0.15) * fade
      if (i % 4 === 2) ray(xx, yyy, angle, 89 * q, rad * 0.31, sun, 0.55 * a)
      rock(xx, yyy, rad, angle + t * 6, i, a, i % 3 === 0)
    }
    ball(x, yy, size + 2, '#fee1bb', fade)
    ball(x, yy, size, dark, fade)
    if (body > 0) planet(x, yy, size, t, fade, body)
    if (body > 0.3) {
      const layerAlpha = fade * ramp(t, 0.47, 0.71)
      for (let i = 0; i < 136; i++) {
        const ang = i * 2.4 + t * 0.71
        const d = (0.49 + noise(i + 700) * 0.57) * size
        const px = x + d * cos(ang),
          py = yy + d * sin(ang)
        const s = (2 + 10 * noise(i + 66) ** 3) * body
        rock(px, py, s, ang * 2, i, layerAlpha * 0.91, ang % tau > 4.8)
      }
      for (let i = 0; i < 9; i++) {
        const ang = i * 2.4
        const d = 0.41 * size
        const pts: number[][] = []
        for (let j = 0; j < 12; j++) {
          const dist = d + j * 0.055 * size
          const rad = ang + 0.165 * (noise(i * 19 + j + 111) - 0.5)
          pts.push([x + cos(rad) * dist, yy + sin(rad) * dist])
        }
        path(pts, '#120b16', 3, layerAlpha * 0.72)
        path(pts.slice(4), fire, 1.25, layerAlpha * 0.9)
      }
    }
    if (body < 0.58) {
      arc(x, yy, size + 3, pale, 1.2, fade)
      glow(x, yy, size * 4, fire, charge * 0.3)
    }
    for (let i = 0; i < 56; i++) {
      const theta = i * 2.399 + t * 0.6,
        glowRadius = size * (1.08 + 0.94 * noise(i + 70))
      const xx = x + cos(theta) * glowRadius,
        yyy = yy + sin(theta) * glowRadius * 0.87
      const a = fade * body
      rock(xx, yyy, 2 + noise(i + 112) ** 3 * 12, theta - t * 3, i, a, i % 3 === 1)
      if (i % 3 === 0) glow(xx, yyy, 10, sun, a)
    }
    if (t > 0.64) {
      const q = ramp(t, 0.64, 1)
      sparks(x, yy, q, 83, 350, sun)
      flash(x - size * 0.62, yy - size * 0.56, 1.14, sun, envelope(q, 0, 0.44, 0.14) * 0.78)
      arc(x, yy, 112 + ease(q) * 203, sun, 2.3, 1 - q, 0.33, -0.17)
    } else flash(x, yy, 0.9, violet, envelope(t, 0.14, 0.37, 0.09))
  }

  return { star, pulse, attract }
}
