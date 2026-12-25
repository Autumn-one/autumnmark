import { dot, ease, fill, glint, stroke, turn, unit, wash, type Pen } from '../arcs/ink'

export const gold = '#ffba45'
export const jade = '#69f6ff'
export const white = '#fff7d7'
export const seed = (i: number) => Math.abs(Math.sin(i * 207.216 + 13) * 179.231) % 1

export function line(c: Pen, x: number, y: number, u: number, v: number, color: string, w = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}

export function ring(c: Pen, x: number, y: number, r: number, color: string, width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, turn)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

export function sparks(c: Pen, t: number, color: string, reach: number, count: number) {
  const travel = ease(t)
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399
    const r = (0.12 + 0.88 * seed(i + 11)) * reach * travel
    const x = r * Math.cos(angle)
    const y = r * Math.sin(angle) + t * t * reach * 0.39
    const len = (1 - travel * 0.9) * (4 + 22 * seed(i))
    line(c, x, y, x - len * Math.cos(angle), y - len * Math.sin(angle), i % 6 ? color : white, seed(i + 9) * 2 + 0.35)
    if (i % 9 === 0) glint(c, x, y, 6, white)
  }
}

export function fracture(c: Pen, angle: number, r: number, variant: number) {
  c.save()
  c.rotate(angle)
  let x = 0
  let y = 0
  for (let i = 1; i <= 9; i++) {
    const nextX = r * i / 9
    const nextY = (seed(i + variant) - 0.5) * r * 0.24
    line(c, x, y, nextX, nextY, '#070609', 5 - i * 0.46)
    line(c, x, y + 1, nextX, nextY + 1, jade, 1.7 - i * 0.15)
    if (i % 3 === 0) line(c, x, y, x + r * 0.22, y + r * (seed(i) - 0.5) * 0.7, jade, 0.7)
    x = nextX
    y = nextY
  }
  c.restore()
}

export function feather(c: Pen, color: string) {
  fill(c, color, 'M0 0Q0 -19 12 -44L13 -34Q20 -55 30 -60Q32 -43 16 -34L24 -36 12 -22 18 -24Q11 -8 0 0Z')
  line(c, -5, 9, 22, -47, '#60442b')
  for (let i = 0; i < 6; i++) line(c, 4 + i * 2, -10 - i * 5, 11 + i * 2, -18 - i * 5, '#8b5738', 0.8)
}

export function seal(c: Pen, radius: number, angle: number, color: string, count = 10) {
  if (radius < 1) return
  c.save()
  c.rotate(angle)
  for (let i = 0; i < 3; i++) ring(c, 0, 0, radius * (1 - i * 0.095), color, i ? 0.8 : 1.6)
  c.scale(radius / 100, radius / 100)
  for (let i = 0; i < count; i++) {
    c.rotate(turn / count)
    stroke(c, color, 1.3, 'M0 -101L5 -87 0 -76 -5 -87Z')
    stroke(c, color, 0.9, 'M0 -71L17 -58 9 -41 0 -52 -9 -41 -17 -58Z')
    c.save()
    for (let j = 1; j < 6; j++) {
      c.rotate(turn / count / 6)
      line(c, 0, -98, 0, -93, color)
    }
    c.restore()
  }
  c.restore()
}

export function twinPupils(c: Pen, t: number) {
  const open = ease(t * 3) * ease((1 - t) * 3)
  c.save()
  c.rotate(-0.07)
  c.scale(1, open + 0.01)
  wash(c, 0, 0, 197, '#006a85aa')
  const eye = 'M-209 0Q-12 -135 209 0Q13 135 -209 0Z'
  fill(c, '#041921', eye)
  stroke(c, jade, 3, eye)
  stroke(c, jade, 1.5, 'M-234 2Q-16 -162 234 0M-223 5Q16 147 223 -2')
  wash(c, 0, 0, 110, '#69f6ff87')
  for (let i = 0; i < 86; i++) {
    const angle = i * turn / 86 + t * 1.8
    const r = 32 + seed(i) * 28
    const x = Math.sin(angle)
    const y = Math.cos(angle)
    line(c, x * r, y * r, x * 65, y * 65, i % 3 ? jade : white, 1.5)
  }
  seal(c, 67, -t * 3, jade, 12)
  dot(c, 0, 0, 37, '#075668')
  c.save()
  c.rotate(t * 1.76 - 1.48)
  for (const x of [-15, 15]) {
    dot(c, x, 0, 15, '#011219')
    ring(c, x, 0, 15, jade, 1.5)
    ring(c, x, 0, 11, '#105865')
  }
  c.restore()
  glint(c, -19, -21, 9, white)
  for (const x of [-205, 205]) glint(c, x, 0, 14, jade)
  c.restore()
}

export function kunpeng(c: Pen, t: number) {
  const spread = 0.3 + 0.7 * ease(t * 3)
  wash(c, 0, 0, 116, '#ffba45ac')
  for (const direction of [-1, 1]) {
    c.save()
    c.scale(spread * direction, spread)
    for (let j = 0; j < 19; j++) {
      const x = 263 - j * 11
      const y = -130 + Math.sin(j / 17 * Math.PI) * 54 + j * 11 + 45 * Math.sin(t * 5.1 + j * 0.05)
      const bend = -96 + j * 6 + Math.sin(t * 4) * 39
      const path = 'M3 10 Q73 ' + bend + ' ' + x + ' ' + y + ' Q' + (0.56 * x) + ' ' + (bend + 38) + ' 2 16Z'
      fill(c, j % 2 ? '#ba642d99' : '#e2a54266', path)
      stroke(c, gold, 1.6, path)
      stroke(c, white, 1.1, 'M6 14 Q79 ' + (bend + 9) + ' ' + (x - 2) + ' ' + y)
      if (j % 4 === 0) glint(c, x, y, 7, white)
    }
    fill(c, '#e4a555', 'M0 24Q21 64 18 92L2 70 -2 90 -7 36Z')
    c.restore()
  }
  const crest = 'M-4 61L-11 10 -8 -20 -16 -30 -8 -29Q5 -44 20 -28L21 -21 11 -25 8 -12 12 11Z'
  fill(c, '#c3762d', crest)
  stroke(c, white, 2.2, crest)
  glint(c, 3, -30, 8, white)
  sparks(c, t, gold, 162, 27)
}

export function tenCaves(c: Pen, t: number, spin: number) {
  const radius = 148 * ease(t * 3)
  wash(c, 0, 0, 183, '#155d90db')
  seal(c, radius, -spin, gold)
  seal(c, radius * 0.43, spin * 2, jade, 8)
  for (let j = 0; j < 10; j++) {
    const a = turn * j / 10 - spin
    const x = Math.cos(a) * radius * 0.77
    const y = Math.sin(a) * radius * 0.77
    wash(c, x, y, 32, '#ffba45bf')
    dot(c, x, y, 15, '#071524')
    ring(c, x, y, 15, '#ffdd81', 2.2)
    ring(c, x, y, 11, gold)
    glint(c, x + 10, y - 10, 8, white)
  }
  fill(c, gold, 'M0 -55L14 -8 5 24 0 49 -6 21 -15 -4Z')
  wash(c, 0, 0, 66, '#ffba45ba')
  glint(c, 0, 0, 24, white)
}

export function gather(c: Pen, power: number, angle: number) {
  const radius = 35 + power * 46
  wash(c, 0, 0, radius * 2, '#69f6ff88')
  seal(c, radius * 1.5, angle * 0.26, jade, 12)
  for (let i = 0; i < 47; i++) {
    const phi = i * 2.399 + angle * 0.23
    const r = ((seed(i) + 1 - angle * 0.4 % 1) % 1) * 165
    line(c, r * Math.cos(phi), r * Math.sin(phi), (r + 10) * Math.cos(phi - 0.07), (r + 10) * Math.sin(phi - 0.07), i % 4 ? jade : white, 1.5)
  }
  glint(c, 0, 0, 12 + power * 30, white)
}

export function judgment(c: Pen, t: number) {
  const width = Math.sin(Math.PI * unit(0.1 + t * 0.9))
  for (let j = 0; j < 7; j++) {
    let last = 0
    for (let k = 1; k <= 9; k++) {
      const x = (seed(k * 23 + j * 81 + Math.floor(t * 12)) - 0.5) * k * 18
      line(c, last, -(k - 1) * 35, x, -k * 35, j % 3 ? jade : white, j % 3 ? 1 : 2)
      last = x
    }
  }
  c.save()
  c.scale(width, 1)
  fill(c, jade, 'M-20 -310L-9 0 0 78 8 0 26 -310Z')
  fill(c, white, 'M-11 -310L0 33 11 -310Z')
  c.restore()
  c.save()
  c.scale(1, 0.34)
  seal(c, 234 * ease(t * 2), t * 1.7, jade)
  c.restore()
  sparks(c, t, gold, 181, 54)
  glint(c, 0, 0, 58, white)
}
