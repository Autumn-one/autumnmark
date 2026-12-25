import { dot, fill, glint, trace, turn, wash, type Pen } from '../arcs/ink'

export const gold = '#ffcc79'
export const fire = '#ff8c31'
export const ice = '#90dbff'
export const white = '#fffbdd'

export function noise(index: number) {
  const n = Math.sin(17.81 + index * 73.298) * 19431.77
  return n - Math.floor(n)
}

export function flare(c: Pen, x: number, y: number, r: number, color = gold) {
  wash(c, x, y, r, color + '95')
  c.save()
  c.translate(x, y)
  c.scale(1, 0.14)
  wash(c, 0, 0, r * 2.6, color)
  c.restore()
  glint(c, x, y, r * 0.62, white)
}

export function sparks(c: Pen, t: number, count: number, radius: number, color = gold) {
  c.save()
  c.globalAlpha *= 1 - t * 0.6
  for (let i = 0; i < count; i++) {
    const a = i * 2.4
    const distance = (0.3 + 0.68 * noise(i)) * radius * (1 - (1 - t) ** 4)
    const x = Math.cos(a) * distance
    const y = Math.sin(a) * distance * 0.74 - t * radius * 0.14
    if (i % 4 === 0) wash(c, x, y, 2.4, color + 'ab')
    dot(c, x, y, 0.25 + noise(i + 8) * 0.54, i % 3 ? color : white)
  }
  c.restore()
}

export function glow(c: Pen, color: string, weight: number) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  const opacity = c.globalAlpha
  c.globalAlpha = opacity * 0.13
  trace(c, color, weight * 5)
  c.globalAlpha = opacity * 0.52
  trace(c, color, weight * 2.5)
  c.globalAlpha = opacity
  trace(c, color === ice ? '#eeffff' : white, weight)
  c.restore()
}

export function lightning(c: Pen, length: number, angle: number, phase: number, width: number, color = fire) {
  c.save()
  c.rotate(angle)
  const deviation = (j: number, size: number, offset: number) =>
    Math.sin(j / 14 * Math.PI) * size * (Math.sin(offset + j * 2.49) * 0.039 + Math.cos(j + offset) * 0.07)
  const path = (size: number, offset: number, weight: number) => {
    c.beginPath()
    c.moveTo(0, 0)
    for (let j = 1; j < 14; j++) {
      c.lineTo(size * j / 14, deviation(j, size, offset))
    }
    c.lineTo(size, 0)
    glow(c, color, weight)
  }
  path(length, phase, width)
  for (const side of [-1, 1]) {
    c.save()
    const j = side < 0 ? 4 : 8
    c.translate(length * j / 14, deviation(j, length, phase))
    c.rotate(side * (0.48 + 0.34 * noise(phase)))
    path(length * 0.36, phase + 2, width * 0.48)
    c.restore()
  }
  c.restore()
}

export function bird(c: Pen, x: number, y: number, scale: number, phase: number, color = white) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.sin(phase * 0.52) * 0.21)
  c.scale(scale, scale * (0.75 + 0.38 * Math.cos(phase)))
  fill(c, color, 'M-20 -6Q-14 -6 -7 -4L0 1Q4 -7 18 -10L13 -7 16 -8Q7 -5 2 3L1 5 0 4Q-6 -1 -14 -3L-12 -3Z')
  c.restore()
}

export function wall(c: Pen, y: number) {
  const material = c.createLinearGradient(0, y - 10, 0, y)
  material.addColorStop(0, '#ac6434')
  material.addColorStop(1, '#1c2529')
  for (let i = -4; i <= 4; i++) {
    const x = i * 10 - 5
    c.fillStyle = material
    c.fillRect(x, y - 7, 10, 7)
    c.fillStyle = '#ffdb93'
    c.fillRect(x, y - 7, 10, 0.5)
    c.fillStyle = '#42302a'
    c.fillRect(x, y - 9, 1.7, 9)
    c.fillStyle = '#c59867'
    c.fillRect(x, y - 9, 0.42, 9)
  }
}

export function crystal(c: Pen, t: number, count: number) {
  wash(c, 0, 6, 43, ice + '65')
  for (let i = 0; i < count; i++) {
    const theta = (i / (count - 1) - 0.5) * 2.24
    c.save()
    c.translate(0, 13)
    c.rotate(theta)
    const rise = count > 5 ? Math.max(0, t - 0.34) * 18 : 0
    c.translate(0, -rise)
    c.scale(0.85, (1 - (1 - t) ** 6) * (0.69 + 0.41 * noise(i + 4)))
    fill(c, '#70a3c9', 'M0 5L-6 -21 -1 -38 6 -25 4 -6Z')
    fill(c, '#d2f6ff', 'M-6 -21L-1 -38 -2 -14 0 4Z')
    fill(c, '#f0feff', 'M-2 -14L-1 -38 6 -25Z')
    fill(c, '#abe2fa', 'M-2 -14L6 -25 3 -10Z')
    if (i % 2 === 0) flare(c, -1, -38, 3, ice)
    c.restore()
  }
  sparks(c, t, 27, 51, ice)
}

export function crest(c: Pen, t: number) {
  c.rotate(-0.1)
  const r = 1 + 0.8 * (1 - t) ** 9
  c.scale(r, r)
  wash(c, 0, 0, 43, fire + '69')
  for (const radius of [28, 30, 34]) {
    c.beginPath()
    c.arc(0, 0, radius, 0.15, turn - 0.19)
    trace(c, gold, 0.55)
  }
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    for (let i = 0; i < 6; i++) {
      const y = -21 + i * 6
      const x = 21 - i * 1.75
      c.beginPath()
      c.moveTo(0, i * 3.5)
      c.quadraticCurveTo(x * 0.5, y + 3, x, y)
      c.quadraticCurveTo(x - 2, y + 9, 0, 3 + i * 3.5)
      c.fillStyle = side < 0 ? '#75acbe' : '#fff2d5'
      c.fill()
      trace(c, '#253438', 0.35)
    }
    c.restore()
  }
  flare(c, 21, -21, 4)
  sparks(c, t, 23, 48)
}
