import { ease, glint, oval, stroke, turn, wash, type Frame, type Pen } from '../arcs/ink'
import { bead, blue, gold, gust, light, pink, scatter } from './magic'

const anchors = [[0.54, 0.51], [0.42, 0.44], [0.76, 0.73], [0.67, 0.76], [0.8, 0.22]]

export function starWind(c: Pen, slot: number, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  c.save()
  const [x, y] = anchors[slot - 1] ?? anchors[0]
  c.translate(width * x, height * y)
  c.scale(height / 300, height / 300)
  c.globalAlpha = full ? 0.88 : 0.57
  if (slot === 4) scatter(c, seconds * 0.6, 320, full ? 44 : 22, true)
  else {
    const p = 0.5 + Math.sin(seconds * 1.8) * 0.33
    wash(c, 0, 0, 28 + p * 21, slot === 2 ? '#ff94bc50' : '#c9dbff6b')
    glint(c, -7, -7, p * 14, '#fff6de')
    scatter(c, seconds * 0.13, slot === 5 ? 150 : 107, full ? 24 : 12)
  }
  c.restore()
}

export function quillWind(c: Pen, width: number, height: number, t: number) {
  const span = Math.max(width - 16, 0)
  const x = 8 + span * ease(t)
  const y = height / 2
  stroke(c, gold, 1, `M8 ${y}H${x}`)
  bead(c, x, y, 3)
  glint(c, x + 3, y - 2, 6, '#fff7e1')
}

export function writeWind(c: Pen, width: number, height: number, t: number) {
  const x = width * (0.36 + t * 0.26)
  light(c, 'quill', x, height * (0.52 - 0.25 * t), 0.67 * width)
  glint(c, x - width / 5, height * (0.7 - 0.25 * t), 4, gold)
}

export function westWind(c: Pen, { t, kind, slot, width, height, origin, full }: Frame) {
  const size = Math.min(width, height) / 100
  c.lineCap = 'round'
  if (kind === 'scene') {
    const [x, y] = anchors[slot - 1] ?? anchors[0]
    c.translate(width * x, height * y)
    c.scale(size, size)
    const radius = ease(t * 2.8)
    if (slot === 1) {
      for (let i = 0; i < 3; i++) gust(c, t + i * 0.33, 52 * radius, i * 0.45 - 0.6, i ? pink : blue)
      wash(c, 0, 0, 28, '#fff2bd9e')
    } else if (slot === 2) {
      c.rotate(0.36)
      light(c, 'broom', 100 - t * 176, 0, 90)
      oval(c, 0, 0, 10 + 7 * t, 44 * radius, gold, 0.8)
    } else if (slot === 3) {
      c.rotate(-0.58)
      for (let i = 0; i < 7; i++) {
        const p = (t + i / 7) % 1
        const dx = Math.sin(i * 2.4) * p * 63
        const dy = -p * 60
        oval(c, dx, dy, 3, 4, gold, 0.8)
        bead(c, dx, dy - 3, 1.7)
      }
    } else if (slot === 4) {
      for (let i = 0; i < 4; i++) {
        c.save()
        c.scale(i % 2 ? -1 : 1, 1)
        c.translate(-72 * radius, sinWave(t, i) * 5)
        stroke(c, i < 2 ? blue : '#e4faff', 0.9, 'M0 -45L19 -20L10 -23L31 -5L25 -7L45 8')
        c.restore()
      }
    } else {
      gust(c, t * 0.7, 30 * radius, -0.7, gold, 0.83)
      for (let i = 0; i < 10; i++) glint(c, 7 * i - 20, 38 + sinWave(i, 0) * 12,
        4 * ease(t * 3 - i * 0.16), gold)
    }
    scatter(c, t, 80, full ? 38 : 18, slot === 4)
    return
  }
  c.translate(origin.x, origin.y)
  c.scale(size, size)
  const k = ease(t * 4)
  if (kind === 'context') {
    c.scale(-1, 1)
    light(c, 'zipper', 0, 0, 82 * k)
    glint(c, -32 * k, 32 * k, 6, gold)
    scatter(c, t, 42, 15)
  } else if (kind === 'save' || kind === 'reward') {
    light(c, kind === 'save' ? 'seal' : 'quill', 0, -7 * t, 62 * k)
    glint(c, 0, -20 * k, 8, gold)
    scatter(c, t, 47, 16)
  } else {
    const radius = kind === 'double' ? 43 : 37
    light(c, 'flash', 0, 0, radius * 2 * k, t * 0.4)
    gust(c, t, radius * k, -0.38, pink)
    if (kind === 'double') gust(c, -t, 32 * k, 0.38, blue)
    scatter(c, t, 46, full ? 24 : 10)
  }
}

function sinWave(t: number, phase: number) {
  return Math.sin(turn * t + phase)
}
