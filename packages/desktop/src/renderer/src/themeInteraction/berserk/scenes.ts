import { dot, ease, fill, glint, stroke, wash, type Frame, type Pen } from '../arcs/ink'
import { feather, line, ring, seed, sparks, white } from '../arcs/particles'
import { counter, nightfall } from './gestures'
import { blood, brand, cut, eclipse, ember, greatsword, thrust } from './ink'

export function ironTransition(c: Pen, opening: boolean, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  const size = Math.min(width / 520, height / 252)
  c.scale(size, size)
  nightfall(c, t, opening)
}

export function forgeSpark(c: Pen, width: number, height: number, t: number) {
  c.translate(width / 2, height / 2)
  c.rotate(0.32)
  fill(c, '#f57130', 'M-15 1L-3 -5 22 -1 1 4Z')
  glint(c, 0, 0, 14, white)
  sparks(c, t, ember, 28, 18)
}

function hawkBanner(c: Pen, t: number) {
  c.save()
  c.translate(0, 17 * (1 - ease(t * 2)))
  line(c, -18, 45, -18, -60, white, 2)
  const banner = 'M-16 -57Q12 -70 48 -48L33 -32 43 -12Q4 -25 -16 -13Z'
  fill(c, '#821c13', banner)
  stroke(c, '#f28c63', 1.8, banner)
  c.save()
  c.translate(2, -23)
  c.rotate(0.3)
  c.scale(0.5, 0.5)
  feather(c, white)
  c.restore()
  sparks(c, t, ember, 63, 28)
  c.restore()
}

function bonfire(c: Pen, t: number) {
  for (let i = 0; i < 24; i++) {
    const phase = (seed(i) + t * 1.5) % 1
    const x = Math.sin(i + t) * (60 - 35 * phase)
    const y = 8 - phase * (82 + seed(i + 6) * 87)
    wash(c, x, y, 5 + 28 * (1 - phase), '#f7491ebb')
    dot(c, x, y, 2.2 * (1 - phase), white)
  }
  wash(c, 0, -9, 95, '#ff864699')
  sparks(c, t, '#ffbf62', 144, 31)
}

export function ironResponse(c: Pen, { kind, origin, width, height, slot, t }: Frame) {
  if (kind === 'scene') {
    const x = slot === 1 ? 0.32 : slot === 2 ? 0.718 : 0.705
    const y = slot === 1 ? 0.36 : slot === 2 ? 0.34 : 0.7
    const scale = height / (slot === 1 ? 846 : 459)
    c.translate(x * width, y * height)
    c.scale(scale, scale)
    if (slot === 3) bonfire(c, t)
    else {
      eclipse(c, t, true)
      if (t > 0.42) cut(c, (t - 0.42) / 0.58, -0.55, ember)
    }
    return
  }
  c.translate(origin.x, origin.y)
  const size = Math.min(width, height)
  if (kind === 'save') {
    c.scale(size / 205, size / 205)
    const progress = ease(t * 2.7)
    ring(c, 0, 0, 79 * progress, ember, 2)
    ring(c, 0, 0, 75 * progress, blood, 1)
    wash(c, 0, 0, 92, '#c61e1699')
    brand(c, progress)
    sparks(c, t, ember, 85, 23)
  } else if (kind === 'reward') {
    c.scale(size / 175, size / 175)
    hawkBanner(c, t)
  } else {
    c.scale(size / 502, size / 502)
    if (kind === 'context') thrust(c, t)
    else if (kind === 'double') counter(c, t)
    else greatsword(c, t)
  }
}

export function driftingAsh(c: Pen, slot: number, seconds: number, full: boolean, width: number, height: number) {
  c.clearRect(0, 0, width, height)
  c.save()
  c.scale(width / 900, height / 300)
  const fire = slot === 3
  const x = slot === 1 ? 288 : fire ? 634 : 646
  const y = fire ? 207 : slot === 1 ? 109 : 101
  const radius = slot === 1 ? 29 : fire ? 41 : 74
  c.globalAlpha = 0.55 + Math.sin(seconds * 1.45) * 0.23
  if (fire) wash(c, x, y, radius * 2, '#ff8d4777')
  else {
    c.beginPath()
    c.arc(x, y, radius, seconds * 0.53, seconds * 0.53 + 1.4)
    c.strokeStyle = '#ff9963'
    c.lineWidth = 1.35
    c.stroke()
  }
  for (let i = 0; i < (full ? 54 : 22); i++) {
    const p = (seed(i + 21) + seconds * (0.09 + 0.1 * seed(i))) % 1
    const u = fire ? x + 104 * (seed(i + 4) - 0.5) : seed(i + 4) * (slot === 1 ? 293 : 870)
    const v = (fire ? 213 : 306) - p * (fire ? 201 : 270)
    const drift = 16 * Math.sin(0.7 * seconds + i) - p * 30
    c.globalAlpha = Math.sin(p * Math.PI) * 0.82
    const color = i % 3 ? '#fa7840' : '#f8daac'
    line(c, u + drift, v, u + drift + 1, v + 1 + seed(i) * 2.4, color, seed(i + 3) + 0.84)
    if (i % 5 === 0) wash(c, u + drift, v, 6, '#ff3f1688')
  }
  c.restore()
}
