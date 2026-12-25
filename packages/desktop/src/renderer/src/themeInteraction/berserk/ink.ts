import { dot, ease, fill, glint, stroke, trace, turn, wash, type Pen } from '../arcs/ink'
import { feather, fracture, line, ring, seed, sparks, white } from '../arcs/particles'

export const ember = '#ff512b'
export const blood = '#ae2319'
export const steel = '#dde6f5'

export function brand(c: Pen, t: number) {
  const mark = 'M0 -69V66M-26 -55L25 -22 0 0 32 24 0 58 -32 24 0 0 -25 -22 26 -55'
  c.save()
  c.setLineDash([Math.max(1, 640 * t), 660])
  stroke(c, '#230706', 11, mark)
  stroke(c, ember, 7, mark)
  stroke(c, '#ffd29d', 1.6, mark)
  c.restore()
}

export function eclipse(c: Pen, t: number, marked: boolean, spin = 1) {
  const radius = 110 * ease(t * 3) * (1 + 0.19 * t)
  if (radius < 1) return
  wash(c, 0, 0, radius * 2.25, '#a0180ce8')
  for (let i = 0; i < 104; i++) {
    const angle = i * 2.4 + spin * t * 0.11
    const x = Math.cos(angle)
    const y = Math.sin(angle)
    const length = radius * (1.04 + seed(i) * seed(i + 3) * 0.85)
    line(c, x * radius, y * radius, x * length, y * length, i % 7 ? blood : ember, 0.5 + seed(i) * 2.7)
  }
  for (let i = 0; i < 20; i++) {
    const start = i + spin * t * 2
    c.beginPath()
    c.arc(0, 0, radius + Math.sin(i) * 5 + 5, start, start + seed(i + 2) * 1.9)
    trace(c, i % 3 ? ember : '#ffbf85', seed(i) * 1.8)
  }
  wash(c, 0, 0, radius * 1.65, ember)
  dot(c, 0, 0, radius, '#070609')
  ring(c, 0, 0, radius, white, 1.6)
  ring(c, 0, 0, Math.max(0, radius - 2), ember, 2)
  glint(c, radius * Math.cos(t * 5), spin * radius * Math.sin(t * 5), 22, white)
  if (marked) {
    wash(c, 0, 0, radius, '#c116129e')
    c.save()
    c.scale(radius / 128, radius / 128)
    brand(c, ease((t - 0.12) * 2.5))
    c.restore()
  } else {
    for (let j = 0; j < 16; j++) {
      c.save()
      c.translate(Math.sin(17 * j) * 173, radius * 1.38)
      c.rotate(0.26 - seed(j) * 0.5)
      c.scale(1, radius * (0.31 + seed(j) * 0.75) / 90)
      const spear = 'M-1 30V-81L-5 -84 0 -103 5 -84 1 -81V30Z'
      fill(c, '#070606', spear)
      stroke(c, '#b33c23', 0.9, spear)
      c.restore()
    }
  }
}

export function cut(c: Pen, t: number, angle: number, color: string) {
  const x = -230 + 470 * ease(t * 3)
  const edge = 1 - ease((t - 0.2) * 1.3)
  c.save()
  c.rotate(angle)
  c.save()
  c.scale(1, 0.2 + 0.8 * edge)
  c.beginPath()
  c.rect(-270, -100, x + 270, 200)
  c.clip()
  fill(c, '#080607', 'M-253 39Q-39 -86 252 41Q-42 -35 -253 39Z')
  fill(c, color, 'M-246 39Q-34 -51 254 43Q-34 -22 -246 39Z')
  fill(c, white, 'M-235 35Q-38 -36 238 37Q-23 -22 -235 35Z')
  for (let i = 0; i < 19; i++) {
    const start = seed(i) * 375 - 215
    const y = start * start * 0.00089 - 22 + seed(i * 3) * 36
    line(c, start, y, start + 30 + seed(i + 4) * 42, y + start * 0.099, i % 4 ? white : color, seed(i) * 1.9)
  }
  c.restore()
  glint(c, x, (x / 245) ** 2 * 43 - 7, 28 * edge, white)
  if (t > 0.1) sparks(c, (t - 0.1) / 0.9, color, 147, 42)
  c.restore()
}

export function greatsword(c: Pen, t: number) {
  const impact = ease(t * 3.8)
  c.save()
  c.globalAlpha *= 1 - t
  wash(c, 0, 0, 98, '#9a1c16b0')
  for (let j = 0; j < 9; j++) fracture(c, j * 2.399, (39 + seed(j) * 82) * impact, j, blood)
  for (let j = 0; j < 31; j++) {
    const a = j * 2.399
    const r = (29 + 138 * seed(j)) * impact
    c.save()
    c.translate(Math.cos(a) * r, Math.sin(a) * r + 92 * t * t)
    c.rotate(t * 8 + j)
    const scale = 0.2 + seed(j + 12) * 0.81
    c.scale(scale, scale)
    fill(c, '#17100e', 'M-7 0L-3 -7 7 -3 3 5Z')
    stroke(c, '#ca7051', 1.4, 'M-7 0L-3 -7 7 -3 3 5Z')
    c.restore()
  }
  c.restore()
  if (t < 0.55) {
    c.save()
    c.globalAlpha *= 1 - ease((t - 0.26) * 3.5)
    c.rotate(0.45 - 1.08 * impact)
    c.translate(Math.min(1, t * 3.9) * 310 - 120, 0)
    fill(c, '#502d22', 'M-352 -6H-306V6H-352Z')
    const blade = 'M-306 -34H-35L0 0 -35 34H-306Z'
    fill(c, '#141010', blade)
    stroke(c, '#d5c5b1', 2.5, blade)
    fill(c, '#f9dfc4', 'M-306 25H-178L-168 20 -161 25H-36L0 0 -35 34H-306Z')
    fill(c, '#ab907f', 'M-306 -34H-35L0 0 -37 -28H-306Z')
    stroke(c, '#d9bea1', 2, 'M-310 -40H-296V40H-310Z')
    for (let i = 0; i < 45; i++) {
      const n = -290 + seed(i) * 231
      line(c, n, 25, n + 4 + seed(i + 7) * 16, 22 - seed(i + 4) * 40, '#806756', 1)
    }
    c.restore()
  }
  cut(c, t, -0.63, ember)
}

export function thrust(c: Pen, t: number) {
  const x = ease(t * 3) * 385 - 209
  c.save()
  c.rotate(-0.12)
  c.save()
  c.globalAlpha *= 1 - t
  for (let i = 0; i < 3; i++) line(c, x - 385, 6 * i, x, i * 2, steel, 1.7 - i * 0.45)
  fill(c, steel, 'M-265 1Q-12 -4 235 -35Q33 -2 -265 3Z')
  c.restore()
  wash(c, x, -12, 48, '#bad5f9a8')
  glint(c, x, -12, 34, steel)
  for (let i = 0; i < 7; i++) {
    c.save()
    c.translate(-140 + i * 49 + Math.sin(i + 5 * t) * 24, -20 - seed(i) * 94 + 133 * t)
    c.rotate(i + t * 3)
    const scale = 0.38 + seed(i) * 0.42
    c.scale(scale, scale)
    feather(c, i % 2 ? white : steel)
    c.restore()
  }
  c.restore()
}

export function barrel(c: Pen, power: number, angle: number) {
  const radius = 35 + power * 46
  wash(c, 0, 0, radius * 2, '#ff471e99')
  for (let i = 0; i < 3; i++) {
    dot(c, 0, 0, radius - i * 8, i ? '#151212' : '#363035')
    ring(c, 0, 0, radius - i * 8, i === 2 ? ember : '#a38c76', 2.5)
  }
  for (let i = 0; i < 12; i++) {
    const a = turn * i / 12
    dot(c, Math.cos(a) * (radius - 7), Math.sin(a) * (radius - 7), 2.3, '#dac1a6')
  }
  c.beginPath()
  c.arc(0, 0, radius + 6, -Math.PI / 2, turn * power - Math.PI / 2)
  trace(c, white, 3)
  for (let i = 0; i < 47; i++) {
    const phi = i * 2.399 + angle * 0.23
    const r = ((seed(i) + 1 - angle * 0.4 % 1) % 1) * 165
    line(c, r * Math.cos(phi), r * Math.sin(phi), (r + 10) * Math.cos(phi - 0.07), (r + 10) * Math.sin(phi - 0.07), i % 4 ? ember : white, 1.7)
  }
  wash(c, 0, 0, radius, ember)
  glint(c, 0, 0, 12 + power * 30, white)
}

export function blast(c: Pen, t: number) {
  const spread = ease(t * 1.65)
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4
    const r = spread * (46 + 107 * seed(i))
    wash(c, Math.cos(a) * r, Math.sin(a) * r - 52 * t, 30 + 65 * seed(i + 2), i % 3 ? '#524139a0' : '#2c2527c0')
  }
  c.save()
  c.rotate(-0.16)
  c.scale(1, 0.66)
  ring(c, 0, 0, 220 * spread, '#ffdfad', 3 * (1 - spread) + 0.6)
  c.restore()
  wash(c, 0, 0, 215, '#ff481c80')
  for (let i = 0; i < 29; i++) {
    const length = (42 + seed(i) * 116) * Math.sin((0.08 + 0.92 * t) * Math.PI)
    c.save()
    c.rotate(i * 2.399)
    fill(c, i % 2 ? '#ff5b24' : '#ffc458', 'M0 -13L' + length + ' 0 0 12Z')
    c.restore()
  }
  wash(c, 0, 0, 98, '#fff4d6bf')
  glint(c, 0, 0, 82 * (1 - t), white)
  sparks(c, t, '#ffbf54', 208, 88)
}
