import { ease, fill, glint, turn, type Pen } from './ink'

export const white = '#fff7d7'
export const seed = (i: number) => Math.abs(Math.sin(i * 207.216 + 13) * 179.231) % 1

export function line(c: Pen, x: number, y: number, u: number, v: number, color: string | CanvasGradient, w = 1) {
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

export function fracture(c: Pen, angle: number, r: number, variant: number, color: string) {
  c.save()
  c.rotate(angle)
  let x = 0
  let y = 0
  for (let i = 1; i <= 9; i++) {
    const nextX = r * i / 9
    const nextY = (seed(i + variant) - 0.5) * r * 0.24
    line(c, x, y, nextX, nextY, '#070609', 5 - i * 0.46)
    line(c, x, y + 1, nextX, nextY + 1, color, 1.7 - i * 0.15)
    if (i % 3 === 0) line(c, x, y, x + r * 0.22, y + r * (seed(i) - 0.5) * 0.7, color, 0.7)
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
