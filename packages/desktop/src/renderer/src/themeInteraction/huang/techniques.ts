import { ease, turn, unit, type Pen } from '../arcs/ink'
import { sprite } from './art'
import { brush, seeded, gold, ivory, blue, green, violet, red } from './brush'

const { sin, cos } = Math

function heavensHand(c: Pen, t: number) {
  const { span, life, phase, disc, mark, line, ray, dust, sigil, shock } = brush(c, t)
  const charge = span(0, 0.42),
    impact = span(0.43, 1),
    drop = span(0.36, 0.475)
  const aura = life(0, 0.58, 0.1)
  disc(0, 25, 230, gold, 0.4 * aura)
  sigil(0, 18 + 136 * drop, 134 + 110 * charge, 0.52 - charge * 0.24, phase * 1.2, aura)
  sigil(0, 60 - 220 * charge, 150 * charge, 0.23, -phase * 1.15, aura * 0.86)
  dust(1 - charge, 169, gold, 365, 242, 0, 0, 1, 0, 1.7)
  for (let i = 0; i < 23; i++) {
    const angle = i * 2.399 - phase,
      x = cos(angle) * 162,
      y = 21 + sin(angle) * 47
    line(x, y, x, y - (15 + seeded(i) * 153) * charge, 1, gold, 0.48 * aura * charge)
  }
  sprite(c, 'bone', 0, -32, 214, life(0, 0.43, 0.092))
  mark(0, 16, 18 + 25 * charge, ivory, aura)
  const fall = 1 - drop * drop
  sprite(c, 'hand', 0, -8 - 207 * fall, 644, life(0.345, 0.96, 0.16))
  if (drop > 0)
    for (let i = 0; i < 46; i++) {
      const x = (seeded(i) - 0.5) * 577,
        y = 140 - 390 * fall - seeded(i + 22) * 255
      line(
        x,
        y,
        x + 9,
        y - 52 - seeded(i + 7) * 100,
        1 + seeded(2 * i),
        i % 4 === 0 ? ivory : gold,
        0.73 * sin(drop * Math.PI)
      )
    }
  disc(0, 142, 243, gold, 0.82 * life(0.419, 0.705, 0.055))
  shock(0, 146, impact, 577, gold)
  shock(0, 146, span(0.504, 0.95), 435, ivory, 0.12)
  dust(impact, 164, gold, 473, 267, 0, 137, -1, 115)
  ray(0, 144, 953, 0, gold, life(0.417, 0.87, 0.05))
}

function kunpeng(c: Pen, t: number) {
  const { span, life, phase, disc, mark, ring, ray, dust, shock } = brush(c, t)
  const q = span(0.09, 0.83)
  disc(0, 76, 320, blue, life(0.02, 0.98) * 0.27)
  for (let k = 0; k < 28; k++) {
    const s = 201 + seeded(k + 352) * 87
    const a = turn * seeded(k) + phase * 1.3,
      len = (0.1 + 2.1 * seeded(k + 911)) * ease(t * 3)
    const col = k % 4 === 0 ? gold : blue
    ring(0, 5, s, 0.65, col, life(0, 0.89, 0.19) * 0.7, 1 + seeded(3 * k), a, len, -0.21)
    mark(cos(a) * s, sin(a) * s * 0.65, 3 + 5 * seeded(k), col, life(0, 0.65, 0.14))
  }
  sprite(c, 'tail', -70, 50, 385, life(0.035, 0.41, 0.12))
  sprite(c, 'kun', 0, 0, 670, life(0.195, 0.96, 0.18), 0, [
    0,
    1 - ease(span(0.16, 0.44)),
    1,
    ease(span(0.16, 0.44))
  ])
  dust(span(0.12, 0.89), 160, blue, 436, 214, 0, 86, -1, 123, -0.9)
  dust(span(0.29, 1), 129, gold, 451, 225, 0, -55, 1, -92, 0.32)
  for (let j = 0; j < 16; j++) {
    const p = unit((q - seeded(j) * 0.38) * 1.63),
      side = j % 2 ? -1 : 1
    const x = side * (103 + ease(p) * (157 + seeded(j + 86) * 202))
    const y = -108 - sin(p * 2.7) * seeded(j + 23) * 119 + 95 * p * p
    sprite(
      c,
      'quill',
      x,
      y,
      29 + seeded(j + 18) * 50,
      0.9 * sin(p * Math.PI),
      side * (p * 2.9 + j * 0.9)
    )
  }
  shock(-24, 143, q, 444, blue)
  ray(0, -98, 874, -0.1, gold, 0.62 * life(0.31, 0.68, 0.126))
}

function reincarnation(c: Pen, t: number) {
  const { span, life, phase, disc, mark, ray, dust, sigil } = brush(c, t)
  const p = ease(span(0.02, 0.46)),
    v = life(0.036, 0.98, 0.17)
  disc(0, 0, 335, gold, v * 0.28)
  sigil(0, 0, 239 * p, 1, -phase * 0.56, v * 0.71, gold, 68)
  sigil(0, 0, 262 * p, 1, phase * 0.27, v * 0.33, blue, 32)
  sprite(c, 'cycle', 0, 2, 640, v, 0.29 - 1.8 * ease(t * 0.9) + span(0.65, 0.94) * 1.6)
  for (let j = 0; j < 136; j++) {
    const a = j * 2.399 - 4 * t + 0.33 * sin(j),
      speed = 1 + seeded(j) * 0.47
    const f = 1 - ((t * speed + seeded(j)) % 1),
      s = 47 + f * 330
    mark(
      cos(a) * s,
      sin(a) * s * 0.82,
      1 + 5 * seeded(j + 92),
      j % 2 ? blue : gold,
      sin(f * Math.PI) * v
    )
  }
  dust(1 - span(0.31, 0.97), 123, blue, 437, 292, 0, 0, 1, 0, 1.15)
  disc(0, 0, 126, ivory, life(0.75, 1, 0.085))
  ray(0, 0, 538, 0.1, blue, life(0.68, 1, 0.117))
}

function thunder(c: Pen, t: number) {
  const { span, life, disc, ray, dust, shock, bolt } = brush(c, t)
  const d = 1 - ease(span(0.012, 0.293))
  const k = life(0.055, 0.895, 0.146)
  const x = -85,
    y = 146
  sprite(c, 'bolt', 50 + 470 * d, -8 - 445 * d, 650, k)
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * 3.04
    const v = 0.27 + 0.72 * (0.5 + 0.5 * sin(t * 38 + i * 2.23)) ** 2
    bolt(
      x,
      y,
      x + cos(a) * 431,
      y - sin(a) * 348 - seeded(i) * 100,
      i * 181,
      4,
      life(0.157, 0.81, 0.146) * v
    )
  }
  disc(x, y, 190, violet, k * 0.73)
  shock(x, y, span(0.19, 0.91), 482, violet, 0.19)
  dust(span(0.17, 1), 182, violet, 393, 267, x, y, -1, 137)
  ray(x, y, 782, 0.02, violet, k)
}

function swordGrass(c: Pen, t: number) {
  const { span, life, ray, dust, shock } = brush(c, t)
  const p = ease(span(0.02, 0.57)),
    k = life(0.006, 0.88, 0.136)
  sprite(c, 'grass', 0, 2, 552, k, 0, [0, 1 - p, 1, p])
  shock(0, 148, span(0.06, 0.94), 321, green, 0.12)
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.236 - 1.57
    const len = p * (237 + seeded(i) * 170)
    ray(
      0.64 * len * cos(a),
      147 + 0.64 * len * sin(a),
      len * 0.76,
      a,
      green,
      0.64 * life(0.045 + 0.013 * i, 0.57, 0.16)
    )
  }
  dust(span(0.07, 0.99), 123, green, 336, 290, 0, 86, -1, 102)
  ray(-370 + ease(span(0.09, 0.7)) * 544, -64, 837, -0.39, gold, life(0.16, 0.85, 0.1))
}

function trueDragon(c: Pen, t: number) {
  const { span, life, phase, disc, ring, ray, dust } = brush(c, t)
  const v = life(0.083, 0.98, 0.16)
  for (let i = 0; i < 26; i++) {
    const s = 193 + 92 * seeded(i),
      a = seeded(i + 9) * turn - phase
    ring(
      0,
      10,
      s,
      0.69,
      i % 3 ? red : gold,
      0.65 * life(0, 0.82),
      0.8 + seeded(85 + i) * 3,
      a,
      0.4 + seeded(i) * 2.3,
      -0.43
    )
  }
  sprite(c, 'dragon', 11, 6, 690, v)
  disc(0, -17, 92, red, 0.48 * v)
  dust(span(0.08, 0.9), 202, red, 415, 286, 0, -17, 1, -62, -0.44)
  dust(span(0.216, 1), 120, gold, 460, 236, -26, 0, 1, 99)
  ray(-32, -76, 514, -0.023, red, 0.88 * life(0.23, 0.64, 0.115))
}

function caverns(c: Pen, t: number) {
  const { span, life, phase, layer, disc, mark, line, ring, ray, dust, sigil, shock } = brush(c, t)
  const collapse = ease(span(0.588, 0.92)),
    v = life(0, 0.96, 0.12)
  const amp = 1 - collapse
  ring(0, 0, 356 * amp, 0.55, gold, 0.47 * v)
  ring(0, 0, 343 * amp, 0.55, gold, 0.35 * v)
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (turn * i) / 10 + span(0.44, 0.92) ** 2 * 2.1
    const x = cos(a) * 356 * amp,
      y = sin(a) * 196 * amp
    const born = span(i * 0.036, 0.14 + i * 0.036)
    const R = (40 + 11 * sin(a) + 11) * ease(born)
    disc(x, y, R * 1.74, i % 2 ? gold : blue, 0.33 * v)
    layer(v * born, () => {
      c.fillStyle = '#040813'
      c.beginPath()
      c.arc(x, y, R * 0.72, 0, turn)
      c.fill()
      sigil(x, y, R, 1, (i % 2 ? phase : -phase) + i, 0.93, gold, 24)
      for (let j = 0; j < 9; j++)
        ring(
          x,
          y,
          R * (0.8 + seeded(j + i) * 0.39),
          1,
          j % 2 === 1 ? gold : ivory,
          0.72,
          1 + seeded(j) * 2,
          seeded(j + i) * turn + phase * 1.65,
          seeded(j) * 3
        )
      mark(x + R * cos(a + phase), y + R * sin(a + phase), 10, ivory)
      disc(x, y, R * 0.67, blue, 0.48)
      for (let j = 0; j < 20; j++) {
        const arcA = j * 2.399 + phase
        const k = 0.31 + seeded(j) * 0.62
        ring(x, y, k * R, 0.79, j % 2 ? blue : gold, 0.6, 1.4, arcA, 1.1, -0.56)
        mark(x + cos(arcA) * R * 1.17, y + sin(arcA) * R * 1.17, 1.7 + seeded(i + j) * 4, gold)
      }
    })
    for (let j = 1; j <= 15; j++) {
      const pt = (q: number) => [
        x * (1 - q) + sin(q * 3.14) * cos(a + 1.57) * 57,
        y * (1 - q) + sin(q * 3.14) * sin(a + 1.57) * 44
      ]
      const [u, v] = pt(j / 15),
        [dx, dy] = pt((j - 1) / 15)
      line(u, v, dx, dy, 1.6, gold, 0.54 * life(0.3, 0.815))
      const q = (j / 15 + t * 1.5) % 1
      const [sx, sy] = pt(q)
      mark(sx, sy, 1 + seeded(j) * 4, ivory, sin(q * 3.14) * life(0.26, 0.85))
    }
    dust(span(i * 0.029, 0.935), 24, gold, 1.7 * R, R, x, y, 1, -32, 0.45)
  }
  sprite(c, 'bone', 0, 3, 247, life(0.28, 0.91, 0.129))
  disc(0, 0, 157, gold, life(0.28, 0.93) * 0.35)
  ray(0, 0, 884, 0, gold, life(0.6, 0.988, 0.133))
  shock(0, 0, span(0.69, 1), 493, ivory, 0.52)
  dust(span(0.715, 1), 98, gold, 407, 251)
}

function sever(c: Pen, t: number) {
  const { span, life, line, ray, dust } = brush(c, t)
  const cut = ease(span(0.02, 0.53)),
    v = life(0.076, 0.972, 0.15)
  sprite(c, 'slash', 0, 9, 752, v, 0, [0, 0, cut, 1])
  const x = -480 + 960 * cut
  ray(x * 0.55, -x * 0.155, 984, -0.257, gold, life(0.014, 0.806, 0.12))
  sprite(c, 'sword', x - 152, -x * 0.255 + 47, 358, life(0, 0.45, 0.12), -0.25)
  dust(span(0.152, 0.915), 124, blue, 463, 205, 0, 0, 1, 44, -0.35)
  dust(span(0.12, 0.995), 113, gold, 480, 115, 0, 0, 1, -30, -0.2)
  for (let i = 0; i < 59; i++) {
    const x = 831 * (seeded(i) - 0.5),
      v = span(0.32, 0.96)
    const y = -x * 0.244 + (i % 2 ? -1 : 1) * seeded(i + 42) * v ** 1.6 * 284
    line(x, y, x + 4, y - 7, 2, i % 2 ? blue : gold, life(0.36, 0.976, 0.13))
  }
}

function tide(c: Pen, t: number, direction: number) {
  const { span, life, dust, shock } = brush(c, t)
  const f = direction,
    v = life(0.02, 0.946, 0.18)
  const d = 1 - ease(span(0.02, 0.44))
  sprite(c, 'tail', -13, f * (d * 185 - span(0.65, 1) * 143), 535, v)
  dust(span(0.118, 0.953), 172, blue, 402, 312, 0, 131, -1, 87)
  for (let i = 0; i < 3; i++)
    shock(0, 128 + i * 14, span(0.11 + i * 0.1, 0.84 + i * 0.079), 415, blue, 0.19)
}

function flyingSword(c: Pen, t: number) {
  const { span, life, ray, dust } = brush(c, t)

  const x = 1270 * ease(t * 0.69) - 850
  sprite(c, 'sword', x, 0, 640, life(0.014, 0.979, 0.17))
  ray(x - 164, 0, 1130, 0.016, gold, life(0.045, 0.95, 0.124))
  dust(span(0.2, 1), 75, gold, 428, 106, 0, 0, 1, 76)
}

function supremeBone(c: Pen, t: number) {
  const { span, life, phase, disc, ray, dust, sigil } = brush(c, t)
  const v = life(0.004, 0.96, 0.24)
  disc(0, -8, 243, gold, (0.33 + 0.21 * cos(phase * 2.8)) * v)
  sigil(0, 134, 175, 0.19, phase * 0.45, v)
  sprite(c, 'bone', 0, -8, 472, v, 0, [0, 1 - ease(span(0, 0.6)), 1, 1])
  dust(span(0.028, 0.967), 89, gold, 212, 182, 0, 89, 1, -147, 0.93)
  ray(0, 124, 426, 0, gold, 0.8 * v)
}

function tower(c: Pen, t: number) {
  const { span, life, phase, layer, ray, dust, sigil, shock } = brush(c, t)
  const k = life(0.002, 0.969, 0.168),
    q = ease(span(0, 0.44))
  sprite(c, 'pagoda', 0, -29 - 201 * (1 - q), 473, k)
  sigil(0, 136, 247, 0.179, phase * 0.48, k)
  shock(0, 134, span(0.221, 0.831), 433, gold)
  dust(span(0.22, 0.958), 120, gold, 317, 247, 0, 124, -1, 62)
  ray(0, 132, 593, 0, gold, k)
  layer(life(0.435, 1, 0.136), () => {
    c.translate(165, 8)
    c.rotate(0.1)
    c.lineWidth = 3
    c.strokeStyle = '#ff794d'
    c.strokeRect(-30, -33, 60, 66)
    c.font = '49px KaiTi,serif'
    c.fillStyle = '#ff9a65'
    c.textAlign = 'center'
    c.fillText('荒', 0, 16)
  })
}

const arts = {
  heavensHand,
  kunpeng,
  reincarnation,
  thunder,
  swordGrass,
  trueDragon,
  caverns,
  sever,
  tide,
  flyingSword,
  supremeBone,
  tower
}
export type Technique = keyof typeof arts

// All techniques use a centered 1,000-unit stage, independent of the editor zoom.
export function cast(c: Pen, technique: Technique, t: number, width: number, direction = 1) {
  c.save()
  c.scale(width / 1000, width / 1000)
  c.globalCompositeOperation = 'screen'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  arts[technique](c, t, direction)
  c.restore()
}
