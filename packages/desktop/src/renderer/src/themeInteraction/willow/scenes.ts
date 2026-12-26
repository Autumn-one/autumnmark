import { dot, ease, glint, oval, turn, unit, wash, type Frame, type Pen } from '../arcs/ink'
import { gold, grove, jade, landscape, leaf, scatter, sprite } from './art'

export function willowDew(c: Pen, slot: number, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  const size = height / 300
  const count = full ? 27 : 12
  for (let i = 0; i < count; i++) {
    const p = (i * 0.618 + seconds * 0.14) % 1
    const x = width * (slot === 1 ? 0.31 + 0.25 * ((i * 0.77) % 1) : 0.42 + 0.56 * ((i * 0.77) % 1))
    const y = height * (1 - p)
    c.globalAlpha = Math.sin(p * Math.PI) * (full ? 0.82 : 0.56)
    const drift = Math.sin(p * turn + i) * 8 * size
    if (i % 6 === 0) leaf(c, x + drift, y, 13 * size, -p * 3 + i)
    else glint(c, x + drift, y, (1.7 + Math.cos(i + seconds * 2)) * size, gold)
  }
  c.globalAlpha = 1
}

export function willowTransition(c: Pen, entering: boolean, width: number, height: number, t: number) {
  const image = landscape(entering)
  const reach = ease(t * 1.65)
  const x = entering ? 0.25 * width : (0.06 + 0.88 * reach) * width
  const y = (entering ? 0.72 : 0.9 - 0.78 * reach ** 1.6) * height
  c.save()
  if (image) {
    c.save()
    c.beginPath()
    c.rect(0, 0, width * ease(t * 2.15), height)
    c.clip()
    c.globalAlpha *= 0.86 * Math.min(1, t * 6, (1 - t) * 3)
    c.drawImage(image, 0, 0, width, height)
    // The incoming and outgoing strips meet the page on opposite sides.
    const veil = c.createLinearGradient(0, 0, 0, height)
    veil.addColorStop(0, entering ? '#000' : '#0000')
    veil.addColorStop(0.5, '#000')
    veil.addColorStop(1, entering ? '#0000' : '#000')
    c.globalAlpha = 1
    c.globalCompositeOperation = 'destination-in'
    c.fillStyle = veil
    c.fillRect(0, 0, width, height)
    c.restore()
  }
  c.translate(x, y)
  const scale = height / 100
  c.scale(scale, scale)
  if (entering) {
    const opacity = c.globalAlpha
    for (let i = 0; i < 3; i++) {
      const r = (t * 1.3 + i / 3) % 1
      c.globalAlpha = opacity * (1 - r) * Math.sin(t * Math.PI)
      oval(c, 0, 0, 91 * r, 12 * r, gold, 0.65)
    }
    c.globalAlpha = opacity
    if (!image) sprite(c, 'gate', 0, -27, 84 * reach)
    else scatter(c, t, 46, 28, -t)
  } else {
    leaf(c, -14, 5, 18, -0.5)
    glint(c, 0, 0, 9, gold)
    for (let i = 1; i < 21; i++) {
      const lag = i * 2.1
      dot(c, -lag, lag * 0.4 + Math.sin(i + t * 17) * 3, 0.52, jade)
    }
  }
  c.restore()
}

export function willowBud(c: Pen, width: number, height: number, t: number) {
  const size = ease(3 * t)
  c.translate(width / 2 + 9, height / 2 - 8 * size)
  sprite(c, 'bud', 0, 0, 55 * size)
  glint(c, 0, 6, 4 * (1 - t), gold)
}

export function willowResponse(c: Pen, { kind, width, height, slot, t, origin }: Frame) {
  if (kind === 'scene') {
    const x = slot === 1 ? 0.495 : slot === 2 ? 0.62 : 0.81
    const y = slot === 1 ? 0.49 : slot === 2 ? 0.55 : 0.35
    c.translate(width * x, height * y)
    const scale = Math.min(width * 0.00265, height * 0.006)
    c.scale(scale, scale * (slot === 1 ? 0.65 : 0.92))
    grove(c, t, t * 1.4)
    return
  }
  c.translate(origin.x, origin.y)
  const scale = Math.min(width, height) / 100
  c.scale(scale, scale)
  const grow = ease(3.5 * t)
  if (kind === 'context') {
    sprite(c, 'canopy', 0, -4, 98 * grow)
    for (let i = 0; i < 9; i++) {
      const p = (t + i * 0.72) % 1
      glint(c, -37 + i * 8, -23 + p * 30, 1.7 * Math.sin(p * Math.PI), gold)
    }
  } else if (kind === 'save') {
    sprite(c, 'seal', 0, -12 * (1 - grow), 84 + 12 * (1 - grow))
    wash(c, 0, 0, 38 * grow, '#ffca653b')
    scatter(c, t, 37, 18)
  } else if (kind === 'reward') {
    sprite(c, 'book', 0, 14 - 25 * grow, 87 * grow)
    scatter(c, t, 41, 19)
  } else if (kind === 'double') {
    sprite(c, 'branch', 0, 0, 95 * grow)
    leaf(c, -26, 1, 18 * grow, -0.6)
    glint(c, 30, 6, 4, gold)
  } else if (kind === 'hover') {
    sprite(c, 'trail', 0, 0, grow * 86)
    leaf(c, 12, -4, 17, -0.44)
  } else {
    sprite(c, 'water', 4, -16 - 12 * (1 - grow), 91 * grow)
    glint(c, 0, 0, 9 * (1 - t), '#ffffe0')
    for (let i = 0; i < 2; i++) {
      const p = unit((t - i * 0.18) * 1.25)
      if (p === 0 || p === 1) continue
      c.save()
      c.globalAlpha *= 1 - p
      oval(c, 0, 0, 49 * ease(p), 10 * ease(p), gold, 0.88)
      c.restore()
    }
  }
}
