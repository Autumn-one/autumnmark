import type { Pen, Frame } from '../arcs/ink'
import type { Design, Phase, Shape } from '../designs/motion'
import type { Point } from '../canvas'
import { ink, red, ruby, gate, out, fade } from './ink'
import { techniques, type Cast } from './techniques'

export const duration = {
  charge: 1100,
  release: 1730,
  middle: 1530,
  combo: 1950,
  circle: 3280,
  arrival: 1430,
  departure: 1590,
  flick: 900,
  wheel: 1190,
  dwell: 1700
}

type Gesture = keyof typeof duration

// Pointer art translates to the gesture first. The moon and the two page transitions need the entire visible pane.
function gesture(kind: Gesture): Shape {
  return (c, f) => {
    const view = f.viewport ?? { x: 0, y: 0, width: 960, height: 540, scale: 1 }
    const whole = kind === 'circle' || kind === 'arrival' || kind === 'departure'
    const scale = whole ? 1 : view.scale
    const x = view.x / scale
    const y = view.y / scale
    const width = view.width / scale
    const height = view.height / scale
    c.translate(-view.x, -view.y)
    c.scale(scale, scale)
    const cast: Cast = {
      x,
      y,
      power: f.power,
      seconds: f.a,
      dir: f.i || 1,
      angle: f.a,
      wheel: kind === 'wheel'
    }
    const art = techniques(c, width, height)
    switch (kind) {
      case 'charge':
        art.charging(cast, f.t)
        break
      case 'release':
        art.amaterasu(cast, f.t)
        break
      case 'middle':
        art.bladeFX(cast, f.t)
        break
      case 'combo':
        art.yasaka(cast, f.t)
        break
      case 'circle':
        art.moonFX({ ...cast, radius: f.power }, f.t)
        break
      case 'arrival':
        art.arrival(cast, f.t)
        break
      case 'departure':
        art.departure(cast, f.t)
        break
      case 'flick':
      case 'wheel':
        art.projectile(cast, f.t)
        break
      case 'dwell': {
        const { iris } = ink(c, width, height)
        iris(x, y, 36 * out(f.t * 4), f.t * 3.2, 1, gate(f.t))
        art.eyeRings(x, y, 37, f.t * 3.2, f.t)
      }
    }
  }
}

function selection(c: Pen, f: Phase) {
  c.fillStyle = '#a1152e61'
  c.fillRect(-20, -9, 40, 18)
  c.fillStyle = '#ff5c55'
  c.fillRect(-20, 9, 40, 1.4)
  for (const side of [-1, 1]) {
    if (side < 0 ? f.firstInRow === false : f.lastInRow === false) continue
    c.save()
    c.translate(17 * side, 0)
    c.rotate(0.24 * side)
    c.scale(1, out(f.t))
    c.fillStyle = '#761629'
    c.strokeStyle = '#ff695a'
    c.lineWidth = 1.2
    const stake = new Path2D('M-2 -14L2 -14L1 7L0 14L-2 6Z')
    c.fill(stake)
    c.stroke(stake)
    c.restore()
  }
}

function stroke(c: Pen, { path, a, power }: Phase) {
  const points = path?.length
    ? path
    : [
      { x: -30, y: 10 },
      { x: 30, y: -10 }
    ]
  const { line } = ink(c, 0, 0)
  const { shuriken } = techniques(c, 0, 0)
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]
    const q = points[i]
    line(p.x, p.y, q.x, q.y, '#ff5653', 2.7 * power)
    line(p.x, p.y - 1, q.x, q.y - 1, '#ffe8cf', 0.9 * power)
  }
  for (let i = 0; i < 3; i++) {
    const at = points[Math.floor(fade((a % 1.3) - 0.12 * i) * (points.length - 1))]
    shuriken(at.x, at.y, 18 * power, 15 * a)
  }
}

export const itachi: Design = {
  charge: gesture('charge'),
  release: gesture('release'),
  middle: gesture('middle'),
  combo: gesture('combo'),
  flick: gesture('flick'),
  wheel: gesture('wheel'),
  arrival: gesture('arrival'),
  departure: gesture('departure'),
  circle: gesture('circle'),
  dwell: gesture('dwell'),
  selection,
  stroke
}

export function crowTrail(c: Pen, points: readonly Point[], full: boolean) {
  const { feather, light, line } = ink(c, 0, 0)
  const power = full ? 1 : 0.7
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]
    const q = points[i]
    const alpha = i / points.length
    c.save()
    c.globalAlpha *= alpha
    line(p.x, p.y, q.x, q.y, '#e9072360', alpha * 6)
    line(p.x, p.y, q.x, q.y, red, alpha * 2)
    if (i % 4 === 1) {
      feather(p.x, p.y, power * (0.18 + alpha * 0.34), Math.atan2(q.y - p.y, q.x - p.x) + 1 - alpha)
      light(p.x, p.y, 10, 7, ruby, 0.7)
    }
    c.restore()
  }
}

export function writing(
  c: Pen,
  kind: 'open' | 'leave' | 'type',
  t: number,
  width: number,
  height: number
) {
  if (kind !== 'type') {
    const { arrival, departure } = techniques(c, width, height)
    const draw = kind === 'open' ? arrival : departure
    draw(
      { x: kind === 'open' ? 0 : width, y: height * 0.5, seconds: 0, angle: 0, dir: 1, power: 1 },
      t
    )
    return
  }
  const { light, feather, sparks } = ink(c, width, height)
  light(width / 2, height / 2, 16, 11, ruby, 0.68)
  feather(
    width / 2 + Math.sin(t * 3) * 12,
    height * 0.6 - t * 34,
    0.28,
    t * 1.6 - 0.7,
    1 - t * 0.64
  )
  sparks(width / 2, height / 2, 35, t, 9)
}

export function crowMoon(c: Pen, { kind, t, width, height, origin, full }: Frame) {
  const art = techniques(c, width, height)
  const { place, sparks, light, iris, feather } = ink(c, width, height)
  const x = width / 2
  const y = height / 2
  const cast = { x, y, angle: 0, dir: 1, seconds: 0, power: 0.48 }
  if (kind === 'scene') {
    art.ravenFX({ ...cast, ...origin }, t)
  } else if (kind === 'context') {
    art.ravenFX(cast, t)
  } else if (kind === 'hover') {
    feather(x, y, 0.44, -t, 1 - t)
  } else if (kind === 'save' || kind === 'reward') {
    place(x, y, -0.18, (full ? 1 : 0.77) * (1 + (1 - out(t * 6)) * 1.2), gate(t), () => {
      light(0, 0, 87, 84, '#e11b29', 0.55)
      c.strokeStyle = red
      c.lineWidth = 3.2
      c.strokeRect(-26, -26, 52, 52)
      c.lineWidth = 1
      c.strokeRect(-22, -22, 44, 44)
      c.font = 'bold 39px KaiTi,serif'
      c.textAlign = 'center'
      c.fillStyle = '#ff6451'
      c.fillText('封', 0, 14)
    })
    sparks(x, y, width * 0.51, t, 18)
  } else if (kind === 'double') {
    iris(x, y, width * 0.29, out(t) * 5, 1, gate(t))
    art.eyeRings(x, y, width * 0.32, t * 4, t)
  } else {
    place(x, y, 0, width / 274, 1, () => art.tapFX({ ...cast, x: 0, y: 0 }, t))
  }
}
