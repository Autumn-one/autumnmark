import type { Pen } from '../arcs/ink'
import type { Point } from '../canvas'
import {
  glow,
  local,
  stroke,
  arc,
  poly,
  paintLight,
  star,
  specks,
  bolt,
  token,
  sphere,
  shock,
  flow,
  seal,
  mist,
  tau,
  clamp,
  fraction,
  ramp,
  ease,
  noise,
  jadeLight,
  ice,
  amber,
  crimson,
  ivory
} from './brush'

const { PI, sin, cos, min, exp, floor } = Math

// Times are milliseconds. Charge and release share the same orbital phase until the cores meet.
export function coldCores(c: Pen, t: number, power: number) {
  const d = clamp(power),
    a = t * 0.0027 + power * 1.8,
    radius = 142 - d * 86
  glow(c, 0, 0, 306, ice, 0.6)
  glow(c, 0, 0, 121, jadeLight, 0.56)
  seal(c, 164 + d * 52, a * 0.24, false, 0.54 + d * 0.46)
  local(c, 0, 0, -0.3, 1, 0.85, () =>
    flow(c, t, 239 + d * 57, [ice, jadeLight, ivory], 5, 1, 0.77, 0.7)
  )
  for (let i = 0; i < 3; i++) {
    const angle = a + (i * tau) / 3
    const trail = (u: number) => {
      const b = angle - u * 2.85,
        r = radius * (1 + u * 0.94)
      return [r * cos(b), r * sin(b)]
    }
    poly(c, 42, trail, ice, 1)
    paintLight(c, ice, 2.9, 0.87)
    const [x, y] = trail(0)
    glow(c, x, y, 104, ice, 0.68)
    if (d > 0.5) bolt(c, x, y, 0, 0, 1 + d * 1.3, 14 * i + floor(t / 82), d * 0.67, ice, 1)
    sphere(c, x, y, 14 + d * 10, ice, t + i * 213)
  }
  for (let j = 0; j < 142; j++) {
    const u = 1 - ((t * 0.0013 + noise(j + 1)) % 1)
    const ang = j * 54 + t * 0.002 - u * 2.9
    const r = u * 281 + 26
    glow(c, cos(ang) * r, sin(ang) * r * 0.87, noise(j) * 7 + 1, j % 3 ? ice : ivory, sin(u * PI))
  }
  star(c, 0, 0, 20 + d * 14, amber, d)
  arc(c, 249, amber, 3, 0.25)
  arc(c, 249, ivory, 2.3, 1, -PI / 2, tau * d)
  star(c, 249 * sin(tau * d), -249 * cos(tau * d), 13, amber)
}

export function goldenCore(c: Pen, t: number, power: number, elapsed: number) {
  const impact = t - 213
  if (impact < 0) {
    const k = fraction(t, 0, 213)
    const scale = (0.5 + power * 0.5) * (1 - k * k)
    local(c, 0, 0, k * 0.83, scale, 1 - k * k, () => coldCores(c, elapsed, power))
    return
  }
  const rise = ease(fraction(impact, 0, 470)),
    fade = 1 - ramp(impact, 910, 1480)
  const spin = impact * 0.001
  local(c, 0, 0, 0, 0.85 + power * 0.21, fade, () => {
    glow(c, 0, 0, 540, amber, 0.78)
    const kick = exp(-impact * 0.004)
    glow(c, 0, 0, 700, ivory, kick, 0.85)
    glow(c, 0, 0, 930, amber, kick + 0.2, 0.072)
    glow(c, 0, 0, 39, amber, 0.7, 17)
    for (let j = 0; j < 97; j++) {
      const ang = j * 54.2,
        lum = noise(j * 3),
        r = (0.16 + lum) * 470 * (0.4 + 0.6 * rise),
        R1 = 22 + rise * 26
      const da = 0.002 + noise(j) * 0.017
      c.fillStyle = j % 3 ? '#ffb43b' : '#ffefd2'
      c.save()
      c.globalAlpha *= kick * 0.53 + 0.07 * (1 - rise) + 0.04
      c.beginPath()
      c.moveTo(cos(ang) * R1, sin(ang) * R1)
      c.lineTo(cos(ang + da) * r, sin(ang + da) * r)
      c.lineTo(cos(ang - da) * r, sin(ang - da) * r)
      c.fill()
      c.restore()
    }
    local(c, 0, 0, -0.28 + spin * 0.28, 0.45 + 0.55 * rise, 0.94, () =>
      flow(c, t * 1.18, 346, [amber, ivory, ice, amber], 6, -1, 0.57, 0.83)
    )
    local(c, 0, 0, 0.13, 1, 0.62, () => seal(c, 335, -spin, true, 0.88), 0.32)
    for (let i = 0; i < 7; i++) {
      const ang = (i * tau) / 7 + spin * 0.12,
        r = 164 + noise(i) * 208
      bolt(
        c,
        0,
        0,
        r * cos(ang),
        r * sin(ang),
        1.84,
        831 + i * 8 + floor(t / 97),
        kick + 0.25,
        i % 2 ? amber : crimson,
        3
      )
    }
    shock(c, impact / 952, 526, amber, 0.38)
    shock(c, impact / 1020, 330, amber)
    shock(c, (impact - 172) / 1000, 556, ice, 0.6)
    specks(c, impact / 1450, 546, 450, amber, 934, 62)
    specks(c, impact / 1160, 408, 140, ivory, 45, 6)
    const size = 32 + 17 * rise + sin(t * 0.015) * 2
    glow(c, 0, 0, 178, amber, 0.91)
    sphere(c, 0, 0, size, amber, t)
    for (let i = 0; i < 11; i++) {
      const a = i * 0.87 + spin
      local(c, 0, 0, a, 1, 0.74, () =>
        arc(c, size + 6 + sin(i + spin * 7) * 5, ivory, i % 2 ? 1.1 : 2.1, 0.92, a, 1.1)
      )
    }
    glow(c, 0, 0, 56, ivory, 0.58)
    star(c, size * 0.58, -size * 0.72, 29, amber)
    star(c, -size * 0.72, size * 0.58, 12, ivory)
  })
}

export function dragonWard(c: Pen, t: number, dir = 1) {
  const grow = ease(fraction(t, 0, 670)),
    end = 1 - ramp(t, 2090, 2820),
    q = ramp(t, 260, 1120)
  local(c, 0, 0, 0, (0.12 + 0.88 * grow) * (0.93 + 0.07 * end), end, () => {
    glow(c, 0, 0, 446, jadeLight, 0.65)
    glow(c, 0, 0, 210, ice, 0.38)
    const spin = t * 0.00042 * dir
    seal(c, 262, spin, false, 0.9)
    seal(c, 128, -spin * 0.91, true, 0.59)
    local(c, 0, 0, -0.22, 1, 0.59, () =>
      flow(c, t, 368, [jadeLight, ice, ivory], 4, dir, 0.56, 0.74)
    )
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 - spin
      arc(c, 273 + 6 * cos(t * 0.005 + i), jadeLight, 1.6, 0.67, a, 0.44)
      const x = cos(a) * 280,
        y = sin(a) * 280
      local(c, x, y, a, 1, 0.95, () => {
        glow(c, 0, 0, 41, jadeLight, 0.9)
        poly(
          c,
          4,
          (_, n) =>
            [
              [0, -8],
              [17, 0],
              [0, 8],
              [-17, 0],
              [0, -8]
            ][n],
          ivory,
          1.2
        )
        star(c, 0, 0, 7, jadeLight)
      })
    }
    for (let j = 0; j < 115; j++) {
      const u = (noise(j * 5) + t * 0.00056) % 1
      const a = j * 1.7 + u * 2 * dir,
        r = 100 + u * 250
      glow(c, r * cos(a), r * sin(a), noise(j) * 8 + 2, j % 4 ? jadeLight : amber, sin(u * PI))
    }
    if (q > 0) {
      c.save()
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, 303, -0.74, -0.74 + q * tau * dir, dir < 0)
      c.closePath()
      c.clip()
      token(c, 'ring', 0, 0, 395, -dir * 0.21 + spin * 0.31, 1)
      c.restore()
      if (q < 1)
        star(c, cos(q * tau * dir - 0.74) * 180, sin(q * tau * dir - 0.74) * 180, 33, jadeLight)
    }
    token(c, 'jade', 0, sin(t * 0.004) * 5, 135, -0.12 + sin(spin * 4) * 0.09, ramp(t, 140, 440))
    star(c, 14, -16, 11, jadeLight, 0.36 + sin(t * 0.009) * 0.23)
    shock(c, t / 1000, 403, jadeLight)
    shock(c, (t - 716) / 1050, 476, ivory, 0.54)
    specks(c, (t - 844) / 1880, 405, 208, jadeLight, 19, 48)
    if (t > 1880) glow(c, 0, 0, 126, jadeLight, 1 - end)
  })
}

export function swordStrike(c: Pen, t: number) {
  const impact = t - 1440,
    plunge = ramp(t, 970, 1440)
  const formed = ease(fraction(t, 0, 680)),
    rot = t * 0.00041
  const death = ramp(impact, 0, 790)
  const end = 1 - ramp(impact, 1180, 2120)
  const recoil = impact > 0 ? exp(-impact * 0.006) * 10 : 0
  local(c, recoil * cos(t * 0.07), recoil * sin(t * 0.1), 0, 1, end, () => {
    glow(c, 0, 0, 360, amber, 0.39 * (1 - death))
    if (death < 1) {
      local(c, 0, 0, 0, 0.21 + 0.79 * formed + 0.37 * death, (1 - death) * formed, () => {
        seal(c, 234, -rot, true)
        c.save()
        c.filter = 'sepia(1) saturate(2.2)'
        token(c, 'ring', 0, 0, 339, -0.4 + rot, 0.94)
        c.restore()
        for (let i = 0; i < 36; i++) {
          const angle = (i * tau) / 36 + rot
          local(c, 0, 0, angle, 1, 0.87, () => {
            const offset = 213 + sin(t * 0.005 + i) * 8
            c.beginPath()
            c.moveTo(-3, offset)
            c.lineTo(0, offset + 53)
            c.lineTo(3, offset)
            c.lineTo(0, offset - 5)
            c.closePath()
            stroke(c, amber, 1.55, 0.9)
            poly(c, 1, (u) => [0, offset - 17 + 69 * u], ivory, 1.12, 0.92)
            poly(c, 1, (u) => [-7 + 14 * u, offset - 1], amber, 2, 0.92)
          })
        }
      })
    }
    const lift = 1 - ramp(impact, 390, 1150)
    const sword = ramp(t, 230, 830)
    const a = 0.82
    local(c, 0, 0, a, 1, sword, () => {
      const y = -178 + plunge * 211
      const strength = ramp(t, 480, 1290)
      glow(c, 0, y - 115, 95, crimson, 0.86, 3.8)
      glow(c, 0, y - 122, 220, crimson, strength * 0.61, 2.4)
      for (let i = 0; i < 6; i++) {
        const sx = (i % 2 ? 1 : -1) * (18 + noise(i) * 105)
        bolt(
          c,
          sx,
          -660 + noise(i + 5) * 190,
          0,
          y - 35,
          1.4 + i * 0.38,
          floor(t / 94) + 77 * i,
          strength * 0.78 * lift,
          crimson,
          3
        )
      }
      token(c, 'sword', 0, y - 187, 394, 0, lift)
      star(c, 0, y - 6, 24, crimson, lift)
      if (impact > 0) {
        const length = 670 * ease(fraction(impact, 0, 314))
        poly(c, 1, (u) => [0, -783 + u * (783 + length)], crimson, 6, lift)
        paintLight(c, crimson, 5, lift)
        glow(c, 0, 0, 43, crimson, lift, 22)
        glow(c, 0, 0, 6, ivory, lift, 108)
        for (let i = 0; i < 9; i++) {
          const side = i % 2 ? -1 : 1,
            angle = (0.26 + noise(i) * 2.41) * side
          const d = (250 + noise(i * 3) * 308) * ease(fraction(impact, 0, 416))
          bolt(
            c,
            0,
            0,
            d * sin(angle),
            d * cos(angle),
            2 + 2.5 * noise(i),
            34 * i + floor(t / 79),
            min(1, lift + 0.11),
            crimson,
            6
          )
        }
        glow(c, 0, 0, 510, crimson, 0.8 * lift)
        glow(c, 0, 0, 555, ivory, 0.73 * exp(-impact * 0.007))
        star(c, 0, 0, 75 + 25 * sin(t * 0.011), amber, lift)
        shock(c, impact / 865, 495, crimson, 0.98)
        shock(c, (impact - 113) / 1060, 670, amber, 0.28)
        specks(c, impact / 1530, 630, 420, amber, 54, 185)
        specks(c, impact / 1910, 580, 130, crimson, 15, 270)
        const f = fraction(impact, 0, 1910)
        for (let i = 0; i < 86; i++) {
          const arg = noise(i * 7 + 4) * tau
          const d = (0.17 + noise(i * 24)) * 511 * ease(f)
          const X = cos(arg) * d,
            Y = sin(arg) * d + f * f * 285
          local(c, X, Y, arg + f * i * 0.47, noise(i * 4) * 1.3 + 0.19, 1 - f, () => {
            c.fillStyle = i % 3 ? '#e88c2555' : '#ffc76a44'
            c.beginPath()
            c.moveTo(0, 0)
            c.lineTo(40 * noise(9 + i) + 5, -7)
            c.lineTo(7, 10 * noise(43 + i))
            c.closePath()
            c.fill()
            stroke(c, i % 4 ? amber : ivory, 0.97, 0.91)
          })
        }
      }
    })
  })
}

export function jadeSlip(c: Pen, t: number) {
  const q = ease(fraction(t, 0, 415)),
    out = 1 - ramp(t, 1030, 1750)
  local(c, 0, 0, 0, (0.26 + 0.74 * q) * (0.91 + 0.09 * out), out, () => {
    glow(c, 0, 0, 261, jadeLight, 0.44)
    local(c, 0, 53, -0.06, 1, 0.96, () => seal(c, 170, t * 0.001, false, 0.87), 0.3)
    local(c, 0, 0, 0.08, 1, 0.88, () =>
      flow(c, t * 0.73, 177, [jadeLight, amber], 3, 1, 0.53, 0.74)
    )
    token(c, 'jade', 0, -17 + cos(t * 0.006) * 5, 163, -0.2 + 0.15 * sin(t * 0.004), q)
    star(c, -17, -65, 13, ivory)
    star(c, 15, 35, 9, jadeLight)
    shock(c, t / 1180, 236, jadeLight, 0.49)
    specks(c, t / 1640, 200, 82, jadeLight, 92, -77)
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.00078 + i * 0.127) % 1,
        x = sin(i * 2.5) * 131,
        y = (0.6 - k) * 161
      glow(c, x, y, 3, jadeLight, sin(k * PI), 12)
    }
  })
}

export function divineSense(c: Pen, t: number, many = false) {
  const n = many ? 5 : 1
  for (let i = 0; i < n; i++) {
    const dt = t - i * 142
    if (dt < 0 || dt >= 914) continue
    const progress = dt / 920
    const a = 1 - ramp(progress, 0.19, 0.94)
    const dir = many ? i * 2.4 - 0.91 : -0.9
    local(c, many ? -cos(dir) * 61 : 0, many ? -sin(dir) * 39 : 0, dir, 1, a, () => {
      const len = many ? 420 : 202
      bolt(
        c,
        -len,
        -0.12 * len,
        0,
        0,
        2.71,
        i * 12 + floor(dt / 94),
        1 - ramp(dt, 170, 489),
        crimson,
        5
      )
      for (let j = 0; j < 5; j++) {
        const ang = 5.13 * j + 1.6,
          r = (many ? 111 : 73) * (0.43 + 0.64 * noise(j)) * ease(fraction(dt, 0, 190))
        bolt(c, 0, 0, r * cos(ang), r * sin(ang), 1.28, 45 * j + floor(dt / 111), 0.87, crimson, 2)
      }
      glow(c, 0, 0, many ? 150 : 96, crimson, 0.71)
      star(c, 0, 0, 29 * (1 - progress), crimson)
      specks(c, progress, many ? 156 : 118, 56, crimson, 13 + i, 30)
      specks(c, progress, 90, 24, ivory, 34)
      shock(c, progress, 82, crimson, 0.6)
    })
  }
  if (many) shock(c, (t - 520) / 900, 302, crimson)
}

export function tide(c: Pen, t: number, q: number, dir: number, enter: boolean) {
  const tint = enter ? jadeLight : ice
  const fade = sin(q * PI) ** 0.65
  for (let j = 0; j < 2; j++) {
    const sign = j ? 1 : -1,
      d = (enter ? ease(q) * 506 : 154 * q + 68) * sign
    const y = enter ? 0 : dir * (q - 0.5) * 264
    mist(c, d, y, 260, t + j * 500, fade, tint)
    for (let i = 0; i < 22; i++) {
      const p = (u: number) => {
        const x = u * 415 - 207,
          m = sin(i * 4.61)
        return [
          x + d,
          y +
            m * 27 +
            sin(u * 6.6 + i * 0.37 + t * 0.002) * 27 +
            cos(u * 4 + t * 0.003) * 35 +
            (enter ? x * sign * 0.18 : 0)
        ]
      }
      poly(c, 68, p, i % 5 ? tint : ivory, 0.65, fade * 0.32)
      if (i % 3 === 0) {
        const [x, y] = p(j ? q : 1 - q)
        star(c, x, y, 4 + i * 0.18, i % 2 ? jadeLight : ivory, fade * 0.8)
      }
    }
  }
  if (enter) {
    local(
      c,
      0,
      0,
      0,
      1,
      fade,
      () => seal(c, 63 + ease(q) * 270, q * 0.68, false, 0.86),
      0.38 + ease(q) * 0.42
    )
    glow(c, 0, 0, 266, amber, fade, 0.074)
    star(c, 0, 0, 18 + 18 * (1 - q), ivory, fade)
    shock(c, q, 501, jadeLight, 0.34)
    specks(c, q, 526, 168, jadeLight, 23, -43)
  }
}

export function farewell(c: Pen, t: number, dx: number, dy: number) {
  const appear = ramp(t, 0, 390),
    leave = ramp(t, 978, 2100)
  const dist = 109 * appear + leave * 70
  const theta = sin(t * 0.0025) * 0.32
  local(c, 0, 0, theta, 1, appear * (1 - leave), () => {
    glow(c, -dist, 0, 164, jadeLight, 0.66)
    local(c, -dist, 0, -theta, 1, 0.85, () => seal(c, 99, -t * 0.00071, false, 0.79))
    token(c, 'jade', -dist, 0, 121, theta - 0.5, 1)
    for (let j = 0; j < 6; j++) {
      const p = (u: number) => [
        dist * (2 * u - 1),
        sin(u * tau + theta * 6 + j * 0.19) * sin(u * PI) * (13 + leave * 68) +
          4 * sin(u * 22 + j + t * 0.003)
      ]
      poly(c, 62, p, j % 2 ? crimson : amber, 0.84, 0.87)
      const [x, y] = p((t * 0.0006 + j / 6) % 1)
      star(c, x, y, 3, crimson, 0.84)
    }
    star(c, -dist + 18, 29, 11, ivory)
  })
  const X = dist * cos(theta) * (1 - leave) + dx * leave,
    Y = dist * sin(theta) * (1 - leave) + dy * leave - 102 * sin(PI * leave)
  local(c, X, Y, 0, appear, 1 - ramp(t, 1730, 2120), () => {
    glow(c, 0, 0, 114, crimson, 0.85)
    sphere(c, 0, 0, 25, crimson, t)
    local(c, 0, 0, t * 0.003, 1, 0.88, () =>
      bolt(c, -28, 0, 28, 0, 1.1, floor(t / 91), 0.82, crimson, 2)
    )
    for (let i = 0; i < 3; i++)
      arc(c, 34 + i * 4, i ? crimson : ivory, 1.14, 0.9, i * 2 + t * 0.004, 1.7)
    star(c, -12, -17, 10, ivory)
  })
  specks(c, fraction(t, 320, 2090), 246, 75, crimson, 19, -115)
}

export function furnace(c: Pen, t: number) {
  const a = ramp(t, 0, 480) * (1 - ramp(t, 1680, 2230))
  local(c, 0, 0, 0, 0.6 + 0.4 * a, a, () => {
    local(c, 0, 44, 0, 1, 0.81, () => seal(c, 111, t * 0.00063, true), 0.26)
    glow(c, 0, 0, 109, amber, 0.57)
    token(c, 'pot', 0, 0, 128, 0, 1)
    for (let i = 0; i < 51; i++) {
      const f = (noise(i) + t * (0.00042 + noise(i) * 0.00065)) % 1
      const x = sin(f * 5 + i) * 24 + sin(f * 4) * 18,
        y = -134 * f
      glow(c, x, y, 2 + noise(i) * 6, amber, sin(f * PI), 1.67)
    }
    star(c, -2, -48, 13 + sin(t * 0.009) * 4, amber)
    local(c, 0, -51, 0.14, 1, 0.83, () => flow(c, t, 64, [amber, ivory], 2, 1, 0.41))
  })
}

export function silkTrail(
  c: Pen,
  points: readonly Point[],
  t: number,
  strokeMode: boolean,
  alpha = 1
) {
  if (points.length < 2) return
  const p = points.length
  local(c, 0, 0, 0, 1, alpha, () => {
    for (let i = 1; i < p; i++) {
      const prev = points[i - 1],
        pt = points[i],
        u = i / (p - 1)
      const a = strokeMode ? 0.7 + 0.3 * sin(u * PI) : u
      c.beginPath()
      c.moveTo(prev.x, prev.y)
      c.lineTo(pt.x, pt.y)
      paintLight(c, strokeMode ? jadeLight : amber, strokeMode ? 1.3 : u * 1.54, 0.88 * a)
      const x = pt.x + 6 * sin(t * 0.009 + u * 6),
        y = pt.y + 6 * cos(t * 0.007 + u * 7)
      glow(c, x, y, 5, strokeMode ? amber : jadeLight, 0.65 * a)
      if (i % 3 === 0) glow(c, x + sin(i) * 9, y + cos(i) * 9 - (1 - u) * 26, 3, ivory, a)
      if (strokeMode && i % 10 === 0)
        local(c, x, y, t * 0.002, 1, 0.84, () => seal(c, 10, t * 0.003, true))
    }
    const { x, y } = points[points.length - 1]
    star(c, x, y, 9, strokeMode ? jadeLight : amber)
  })
}
