import { dot, ease, fill, oval, stroke, trace, turn, wash, type Frame, type Pen } from '../arcs/ink'
import { bird, crest, fire, flare, gold, ice, lightning, noise, sparks, wall, white } from './ink'
import { coordinate, steamBurst, tide } from './gestures'

function sunset(c: Pen, t: number) {
  wash(c, 0, 9, 56, '#d96235aa')
  wash(c, 0, 9, 31, fire)
  dot(c, 0, 7, 8, '#ffe7a4')
  for (let i = 0; i < 9; i++) {
    const x = (noise(i) - 0.5) * 94
    c.beginPath()
    c.moveTo(0, 7)
    c.lineTo(x, -18)
    c.lineTo(x + 4, -18)
    c.fillStyle = '#ffcd821c'
    c.fill()
  }
  wall(c, 19)
  for (let i = 0; i < 5; i++) bird(c, -33 + i * 12 + t * 17, -i * 3 + 3 * Math.sin(i), 0.24, t * 7 + i, '#201e22')
  sparks(c, t, 29, 42)
}

function memory(c: Pen, t: number) {
  const spread = ease(2.2 * t)
  for (let i = 0; i < 7; i++) {
    c.save()
    const angle = turn * i / 7 + 0.48 * t
    c.rotate(angle)
    c.translate((21 + 11 * noise(i)) * spread, 0)
    const edge = 'M-2 -12L10 -4 6 2 -9 10 -6 -8Z'
    const reflection = c.createLinearGradient(0, -12, 0, 10)
    const colors = i % 2 ? ['#332435', '#d26b4c', '#fff1a3', '#723f35'] : ['#122341', '#4294bb', '#ebf9fc', '#278cae']
    colors.forEach((color, j) => reflection.addColorStop(j / 3, color))
    c.fillStyle = reflection
    c.fill(new Path2D(edge))
    stroke(c, i % 2 ? gold : ice, 0.46, edge)
    dot(c, 2, 0, 1.8, white)
    bird(c, -1, -4, 0.17, t, '#102436')
    flare(c, -2, -12, 2.4, ice)
    c.restore()
  }
  sparks(c, t, 28, 46, ice)
}

function key(c: Pen, t: number) {
  wash(c, 0, 0, 45, '#ff962e61')
  sparks(c, t, 31, 43)
  c.rotate(-1.13 + (1 - ease(t * 2.4)) * Math.PI)
  for (let i = 0; i < 3; i++) oval(c, 0, -20, 11 - 2 * i, 11 - 2 * i, i === 1 ? '#a46531' : gold, 1.5)
  const brass = c.createLinearGradient(-3, 0, 4, 0)
  brass.addColorStop(0, '#8f4c23')
  brass.addColorStop(0.48, white)
  brass.addColorStop(1, '#c47d3e')
  c.fillStyle = brass
  c.fillRect(-2.5, -10, 5, 40)
  fill(c, gold, 'M2 19H12V22H9V26H12V30H2Z')
  for (const y of [-11, -8, -5, 15, 17, 29]) c.fillRect(-4, y, 8, 1.7)
  flare(c, -7, -28, 6)
  flare(c, 3, 28, 4)
}

export function writeEmbers(c: Pen, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2 - 6)
  flare(c, 0, 0, 6, fire)
  for (let i = 0; i < 9; i++) {
    const x = Math.sin(i * 23 + t) * (5 + 19 * t)
    const y = -(4 + noise(i) * 19) * t
    dot(c, x, y, 0.45 + noise(i + 8), i % 2 ? gold : fire)
  }
}

export function paths(c: Pen, frame: Frame) {
  const { width, height, t, kind, slot } = frame
  const scale = height / 100
  c.scale(scale, scale)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (kind === 'scene') {
    c.translate(slot === 4 ? 226 : 155, 51)
    switch (slot) {
      case 2:
        tide(c, t)
        break
      case 3:
        steamBurst(c, t, 1)
        break
      case 4:
        coordinate(c, t)
        break
      case 5:
        for (let i = 0; i < 6; i++) bird(c, i * 18 - 68 + t * 86, 20 - 54 * t + Math.cos(i * 3) * 11, 0.42, t * 7 + i)
        break
      default:
        lightning(c, 62, -1.21, t * 25, 0.66)
        sparks(c, t, 46, 53)
    }
    return
  }
  c.translate(width / scale * (kind === 'save' ? t : 0.5), 50)
  switch (kind) {
    case 'context':
      key(c, t)
      break
    case 'double':
      memory(c, t)
      break
    case 'reward':
      crest(c, t)
      break
    case 'save':
      bird(c, 0, 0, 1.64, t * 9)
      sparks(c, t, 11, 34)
      break
    case 'hover':
      flare(c, 0, 0, 12, ice)
      break
    case 'click':
      wash(c, 0, 0, 35, '#ff8d3170')
      for (let i = 0; i < 7; i++) {
        lightning(c, (22 + noise(i) * 21) * ease(t * 2.5), i * turn / 7, 30 * t + i, 0.62)
      }
      sparks(c, t, 32, 48)
      flare(c, 0, 0, 8)
  }
}

export function turnPage(c: Pen, opening: boolean, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  c.scale(width / 144, height / 74)
  if (opening) {
    sunset(c, t)
    const gap = ease(t * 1.85) * 41
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(gap, 0)
      const shade = c.createLinearGradient(0, 0, 24, 0)
      shade.addColorStop(0, '#86472f')
      shade.addColorStop(0.42, '#382625')
      shade.addColorStop(1, '#131a1d00')
      c.fillStyle = shade
      c.fillRect(0, -28, 25, 56)
      c.fillStyle = gold
      c.fillRect(0, -28, 0.6, 56)
      oval(c, 5, 0, 2, 2, gold, 0.7)
      c.restore()
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const y = 8 + i
      c.beginPath()
      c.moveTo(-58, y)
      c.bezierCurveTo(-19, y - 2.2 * i, 17, y + 2 * i, 58, y)
      trace(c, '#90dbff73', 0.35)
    }
    for (let i = 0; i < 128; i++) {
      const x = (noise(i) - 0.5) * 102 + t * 9
      const y = 12 - noise(i + 5) ** 2 * 40 * Math.sin(Math.PI * t)
      dot(c, x, y, 0.34, ice)
      if (i % 11 === 0) flare(c, x, y, 1.9, ice)
    }
  }
}

export function drawHorizon(c: Pen, slot: number, time: number, full: boolean, width: number, height: number, text: DOMRect) {
  c.clearRect(0, 0, width, height)
  c.save()
  const scale = height / 300
  c.scale(scale, scale)
  const pale = slot === 2 || slot === 4
  const glow = pale ? ice : gold
  const horizon = [174, 166, 221, 229, 124][slot - 1] ?? 174
  const x = [518, 520, 384, 680, 703][slot - 1] ?? 518
  c.globalAlpha = 0.23 + 0.12 * Math.sin(time * 1.7)
  flare(c, x, horizon, 34, glow)
  for (let i = 0; i < (full ? 34 : 18); i++) {
    const u = (time * (0.033 + 0.042 * noise(i + 9)) + noise(i + 5)) % 1
    const px = (slot === 4 ? 730 : 510) * noise(i) + 23 * Math.sin(3 * i + time)
    const py = slot === 2 ? 176 + noise(i + 3) * 110 : 300 * (1 - u)
    if (px * scale < text.right + 9 && py * scale > text.top - 24 && py * scale < text.bottom + 26) continue
    c.globalAlpha = Math.sin(u * Math.PI) * 0.79
    if (slot === 2) {
      c.fillStyle = white
      c.fillRect(px, py, 8 * Math.sin(u * Math.PI), 1.3)
    } else {
      wash(c, px, py, 5, glow + '77')
      dot(c, px, py, 0.75 + noise(i + 3) * 0.9, glow)
    }
  }
  if (slot === 1 || slot === 5) {
    for (let i = 0; i < 3; i++) {
      const flight = time * 0.066 % 1
      c.globalAlpha = Math.sin(flight * Math.PI) * 0.78
      bird(c, 293 + flight * 191 + i * 21, 98 - flight * 73 + i * 9, 0.38, time * 3 + i, '#101a21')
    }
  }
  c.restore()
}
