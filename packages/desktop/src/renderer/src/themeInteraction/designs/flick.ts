import { cos, layers, PI, put, sin, type Flick, type Shape } from './motion'
import { distance } from '../pointerPath'

export function ribbon(color: string, width: number, bend = 0): Flick {
  return (c, { trail, power }) => {
    const last = trail.length - 1
    if (!last) return
    c.beginPath()
    for (const side of [1, -1]) {
      let prevX = 0
      let prevY = 0
      for (let j = 0; j <= last; j++) {
        const i = side === 1 ? j : last - j
        const { x, y, angle } = trail[i]
        const u = i / last
        const offset = power * (bend * sin(PI * u) + side * width * (1 - u))
        const px = x - sin(angle) * offset
        const py = y + cos(angle) * offset
        if (j === 0) c.lineTo(px, py)
        else c.quadraticCurveTo(prevX, prevY, (prevX + px) / 2, (prevY + py) / 2)
        prevX = px
        prevY = py
      }
      c.lineTo(prevX, prevY)
    }
    const tip = trail[0]
    const radius = Math.max(...trail.map(p => distance(tip, p)))
    const ink = c.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, radius)
    ink.addColorStop(0, color)
    ink.addColorStop(0.52, color)
    ink.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = ink
    c.fill()
  }
}

export function streak(subject: Shape, color: string, width: number, curve: number, size = 11): Flick {
  return layers(ribbon(color, width, curve * 0.35), (c, f) => {
    const tip = f.trail[0]
    put(c, f, subject, tip.x, tip.y, size * f.power, tip.angle - curve / 36)
  })
}

export function flock(subject: Shape, count: number, size: number, bend: number, rotation = 0): Flick {
  return (c, f) => {
    const n = Math.min(count, f.trail.length)
    for (let i = n - 1; i >= 0; i--) {
      const u = i / n
      const { x, y, angle } = f.trail[Math.round(u * (f.trail.length - 1))]
      const offset = (bend * sin(PI * u) + (i % 2 ? -1 : 1) * u * 15) * f.power
      c.save()
      c.globalAlpha *= 1 - u
      put(c, f, subject, x - sin(angle) * offset, y + cos(angle) * offset,
        size * f.power * (1 - u * 0.55), angle + rotation, i)
      c.restore()
    }
  }
}
