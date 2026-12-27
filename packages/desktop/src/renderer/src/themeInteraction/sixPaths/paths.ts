import type { Pen } from '../arcs/ink'
import {
  ink,
  pi,
  tau,
  noise,
  mix,
  ramp,
  ease,
  smooth,
  envelope,
  violet,
  lilac,
  pale,
  sun,
  blue
} from './ink'
const { sin, cos } = Math

export function paths(c: Pen) {
  const { arc, ball, glow, path, ray, rune, ripple, rock, flash, sparks } = ink(c)
  function restore(x: number, y: number, t: number) {
    const a = envelope(t, 0, 0.98, 0.2)
    const build = ease(ramp(t, 0.04, 0.55))
    for (let i = 0; i < 23; i++) {
      const ang = (tau * i) / 23
      const f = 1 - smooth(ramp(t, 0.024 * (i % 9), 0.55))
      const pts: number[][] = []
      for (let j = 0; j < 12; j++) {
        const d = 56 + j * 26,
          angle = ang + 0.14 * (noise(i * 71 + j) - 0.5)
        pts.push([x + cos(angle) * d, y + sin(angle) * d * 0.74])
      }
      path(pts.slice(0, Math.ceil(12 * f)), '#24172c', 7, a)
      path(pts.slice(0, Math.ceil(12 * f)), violet, 2, a)
      const [xx, yy] = pts[Math.floor(11 * f)]
      glow(xx, yy, 44, lilac, a * f)
    }
    for (let i = 0; i < 85; i++) {
      const theta = i * 2.4
      const q = ease(ramp(t, 0.15 * noise(i + 56), 0.45 + 0.21 * noise(i + 43)))
      const d = (1 - q) * (120 + 260 * noise(i + 400)) + 67
      rock(
        x + cos(theta) * d,
        y + sin(theta) * d * 0.67,
        4 + noise(i + 100) * 17,
        theta + q * 5,
        i,
        envelope(q, 0, 1, 0.12)
      )
    }
    glow(x, y, 245, lilac, a)
    for (let i = 0; i < 44; i++) {
      const q = (noise(i + 531) + t * 2.2) % 1
      const b = i * 2.4 + t
      const xx = x + cos(b) * (85 + 39 * noise(i + 941)),
        yy = y + sin(b) * 53 + 52 - q * 175
      const d = 16 + (1 - q) * 31
      const opacity = a * sin(pi * q)
      const tip = xx + sin(q * 6 + i) * 29
      const p = [
        [xx - d * 0.42, yy],
        [xx, yy - d * 0.69],
        [tip, yy - d * 2.28],
        [xx + d * 0.35, yy - d * 0.85],
        [xx + d * 0.4, yy],
        [xx, yy + d * 0.56]
      ]
      glow(xx, yy, 54, '#8b36ff', opacity * 0.8)
      path(p, '#a54fff', 0, opacity * 0.7)
      path(p.slice(1, 4), '#f0baff', 1.3, opacity)
      glow(xx, yy, d, '#b16eff', opacity, 0.53, -pi * 0.5)
    }
    c.save()
    c.translate(x, y + 82 * (1 - build))
    c.scale(0.63 + 0.37 * build, 0.63 + 0.37 * build)
    const crown = [
      [-84, -84],
      [-34, -53],
      [0, -99],
      [34, -53],
      [84, -84],
      [72, 47],
      [0, 90],
      [-72, 47]
    ]
    path(crown, '#24102f', 0, a)
    path(crown, '#ce90ff', 7, a * 0.6, true)
    path(crown, pale, 1.6, a, true)
    path(
      crown.map(([xx, yy]) => [xx * 0.88, yy * 0.87]),
      violet,
      1.5,
      a,
      true
    )
    for (let i = -1; i <= 1; i++) {
      const yy = i === 0 ? -92 : -79
      glow(i * 80, yy, 34, lilac, a)
      ball(i * 80, yy, 3, pale, a)
    }
    rune('王', 0, 4, 96, violet, a)
    rune('王', 0, 2, 93, pale, a)
    c.restore()
    if (t > 0.49) {
      const q = ramp(t, 0.49, 1)
      sparks(x, y, q, 84, 340, violet, -90)
      arc(x, y, 87 + ease(q) * 244, pale, 2, 1 - q, 0.32)
      flash(x, y, 1.33, lilac, envelope(q, 0, 0.65, 0.22))
    }
  }
  function spirit(x: number, y: number, t: number, memory = false) {
    const a = envelope(t, 0, 1, 0.21)
    const center = memory ? y : y + 79
    const f = smooth(t)
    const top = center - (memory ? 147 : 345) * f
    const mid = x + sin(t * tau) * 32
    for (let j = 0; j < 3; j++) {
      const radius = (0.3 + ((t + j * 0.33) % 1)) * 144
      arc(x, center, radius, blue, 2, a * (1 - radius / 209), 0.194)
    }
    glow(x, center, 212, blue, a * 0.5, 0.22)
    for (let i = 0; i < 25; i++) {
      const p: number[][] = []
      const phase = i * 2.4 + t * 6
      const start = (noise(i + 127) - 0.5) * (memory ? 268 : 214)
      for (let k = 0; k <= 40; k++) {
        const u = k / 40
        const dx = sin(phase + u * 8) * 43 * sin(u * pi)
        const xx = mix(x + start, mid, u) + dx * (0.3 + noise(i + 38))
        const yy = mix(center, top, u) + sin(u * 5 + i) * 9
        p.push([xx, yy])
      }
      path(p, i % 3 ? blue : violet, 1 + noise(i + 19) * 5, a * (i % 4 ? 0.34 : 0.54))
      if (i % 3 === 0) path(p, pale, 1, a * 0.87)
      const b = (t * 1.4 + noise(i + 50)) % 1
      const [px, py] = p[Math.floor(40 * b)]
      glow(px, py, 17, blue, a)
      if (i % 3 === 1 || memory)
        rune(
          '雨天隠魂道心夢雲迴視聽'[i % 11],
          px,
          py,
          12 + noise(i + 77) * 12,
          pale,
          a * sin(pi * b),
          sin(i + t) * 0.42
        )
    }
    for (let i = 0; i < 53; i++) {
      const b = (noise(i + 69) + t) % 1
      const xx = x + (noise(i + 31) - 0.5) * 320 + 29 * sin(i + 5 * t)
      const yy = center - 272 * b
      ray(xx, yy, 1.54, 7 + noise(i) * 28, 1.3, blue, a * sin(pi * b))
    }
    glow(mid, top, 94, blue, a)
    glow(mid, top, 41, pale, a)
    if (memory) {
      const yy = y - 24
      const width = 115 * ease(t * 5)
      for (const k of [-1, 1])
        path(
          [
            [x + k * (width - 16), yy],
            [x + width * k, yy],
            [x + width * k, yy + 48],
            [x + (width - 16) * k, yy + 48]
          ],
          pale,
          2,
          a
        )
      glow(x, y + sin(t * 6) * 20, width * 1.28, blue, a, 0.08)
    } else {
      const bulb = 20 + 18 * sin(pi * t)
      for (let k = 0; k < 3; k++) {
        const p: number[][] = []
        for (let i = 0; i <= 50; i++) {
          const angle = (tau * i) / 50,
            d = bulb * (1 + 0.31 * cos(3 * angle + k + t * 9))
          p.push([mid + cos(angle) * d, top + sin(angle) * d * 1.43])
        }
        path(p, blue, 1.75, a)
      }
      flash(mid, top, 0.74, blue, a * 0.68)
    }
  }
  function water(x: number, y: number, t: number, scale = 1, ink = false) {
    const a = envelope(t, 0, 1, 0.16),
      R = ease(t) * 61 * scale
    const tone = ink ? violet : '#acc6ff'
    for (let i = 0; i < 3; i++) {
      const rad = R * (1 - i * 0.26)
      arc(x, y, rad, tone, 1.6, a * (1 - t * 0.77), 0.31)
      arc(x, y, rad + 0.7, pale, 1.9, a * 0.91, 0.31, 0, t * 5 + i, t * 5 + i + 0.8)
    }
    glow(x, y, R * 1.21, tone, 0.42 * a, 0.31)
    for (let j = 0; j < 10; j++) {
      const dx = (noise(j + 45) - 0.5) * 92 * scale,
        dy = scale * (-42 - noise(j) * 103) * t * (1 - t) * 2
      const xx = x + dx * t,
        yy = y + dy
      ray(xx, yy, 1.5 + dx * 0.01, 7 * scale, 1.65 * scale, j % 2 ? tone : pale, a)
    }
    if (ink) ripple(x, y, 14 * scale, a, violet, 0.75)
  }
  function rainfall(x: number, y: number, t: number, ink = false) {
    for (let i = 0; i < (ink ? 5 : 12); i++) {
      const q = ramp(t, i * (ink ? 0.074 : 0.048), i * (ink ? 0.074 : 0.048) + 0.44)
      const xx = x + (ink ? (i - 2) * 29 : (i - 5.5) * 40),
        yy = y + sin(i * 0.81) * (ink ? 15 : 53)
      if (q <= 0 || q >= 1) continue
      ray(xx, yy, -1.37, 160 * (1 - q) ** 5, 1.2, blue, (1 - q) * 0.87)
      water(xx, yy, q, 0.95 + noise(i) * 0.68, ink)
    }
  }
  function vision(x: number, y: number, t: number) {
    const a = envelope(t, 0, 0.99, 0.17)
    const d = ease(t * 3.3) * 176
    const nodes = Array.from({ length: 6 }, (_, i) => {
      const angle = (i * pi) / 3 - 0.48 + t * 0.23
      return [x + cos(angle) * d, y + sin(angle) * d * 0.78]
    })
    const q = ease(ramp(t, 0.22, 0.53))
    for (const [j, [xx, yy]] of nodes.entries()) {
      for (let i = j + 1; i < 6; i++) {
        const [x2, y2] = nodes[i]
        const p = [
          [xx, yy],
          [mix(xx, x2, q), mix(yy, y2, q)]
        ]
        path(p, lilac, 6, a * 0.21)
        path(p, violet, 1.1, a * 0.9)
        const b = (t * 1.6 + i * 0.23) % 1
        glow(mix(xx, x2, b), mix(yy, y2, b), 12, violet, a * q)
      }
    }
    const names = ['天道', '修罗道', '人间道', '畜生道', '饿鬼道', '地狱道']
    nodes.forEach(([xx, yy], i) => {
      const b = a * ease((t - 0.047 * i) * 9)
      glow(xx, yy, 62, lilac, b)
      ripple(xx, yy, 24, b)
      rune(names[i], xx, yy + 41, 16, pale, b)
    })
    glow(x, y, 115, lilac, a)
    ripple(x, y, 47 * q, a)
    flash(x, y, 0.63, violet, envelope(t, 0.29, 0.71, 0.19))
  }
  function blades(x: number, y: number, t: number, rods: boolean) {
    for (let i = 0; i < (rods ? 5 : 3); i++) {
      const u = ramp(t, 0.08 * i, 0.69 + 0.074 * i)
      const a = envelope(u, 0, 1, 0.22)
      c.save()
      c.translate(x + (i - 1) * 32, y + i * 4)
      c.rotate(rods ? 1.53 + (i - 2) * 0.37 : -0.91 + i * 0.059)
      if (rods) {
        const q = ease(u * 2.1)
        c.translate(-350 * (1 - q), 0)
        const shape = [
          [-197, -6],
          [1, -6],
          [34, 0],
          [1, 6],
          [-197, 6]
        ]
        path(shape, '#0c0a16', 0, a)
        path(shape, '#dba8f5', 1.3, a, true)
        path(
          [
            [-196, -3],
            [2, -3],
            [26, 0]
          ],
          '#8d768d',
          1.4,
          a
        )
        if (u > 0.29) {
          const k = (u - 0.29) / 0.71
          arc(16, 0, 76 * ease(k), violet, 2, a, 0.22, pi / 2)
          sparks(20, 0, k, 22, 109, violet, 14, 1, i * 70)
          glow(17, 0, 60, lilac, a)
        }
      } else {
        const q = ease(u * 2) * 420
        const p = [
          [-206, 2],
          [q - 214, -20],
          [q - 178, 2],
          [q - 208, 13]
        ]
        path(p, '#ff5e4a', 0, a)
        path(
          [
            [-203, 2],
            [q - 214, -10],
            [q - 178, 2]
          ],
          pale,
          0,
          a
        )
        for (let j = 0; j < 7; j++)
          path(
            [
              [-200 + j * 22, 4],
              [q - 233 + j * 4, -18],
              [q - 192 + j, 3]
            ],
            sun,
            0.8,
            a * 0.88
          )
        glow(q - 214, 0, 97, sun, a)
      }
      c.restore()
    }
    if (!rods) sparks(x, y, t, 105, 278, sun, 70)
  }

  return { restore, spirit, water, rainfall, vision, blades }
}
