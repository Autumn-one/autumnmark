import {
  dot,
  ease,
  fill,
  glint,
  oval,
  stroke,
  turn,
  wash,
  cos,
  sin,
  PI,
  put,
  layers,
  icon,
  line,
  plant,
  orbit,
  spiral,
  fan,
  row,
  drift,
  flight,
  dual,
  ripple,
  type Design,
  type Shape
} from './motion'
import { flock, streak } from './flick'
import { spike } from '../kimimaro'
import { butterfly, petal } from '../../themeMotion/fujihana'
import { trace } from '../arcs/ink'

const tusk: Shape = (c, f) => {
  c.translate(0, 9)
  spike(c, 19, 3.4, 2 * sin(f.i * 4 + f.a * 0.2))
  dot(c, 0, -1, 1.5, f.accent)
}
const joint = layers(
  icon('M-10 -6L-4 -4L0 -9L4 -4L10 -6L7 0L10 5L3 3L0 9L-3 3L-10 5L-7 0Z', '#fff3d7', '#325749'),
  line('M-7 -4L0 2L7 -4M0 3V7', '#967150'),
  (c) => oval(c, 0, -2, 2, 3, '#793f35', 1.6)
)
const ribs: Shape = (c, f) => {
  for (let i = 0; i < 7; i++) {
    const p = ease(f.t * 2.3 - i / 5)
    const y = 33 - 10 * i
    put(c, f, joint, 0, y, 7, 0, i)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * 4, y)
      c.rotate(side * (1.72 - 0.65 * p))
      spike(c, (18 + 15 * sin(i * 0.6)) * p, 3.4, -side * 9)
      c.restore()
    }
  }
}
const thicket: Shape = (c, f) => {
  for (let i = 0; i < 7; i++) {
    const seed = f.i * 7 + i
    const x = (i + 0.5) * 40 / 7 - 20
    const bend = 2 + 2.6 * sin(seed * 2.47)
    const grow = ease(1.4 * f.t - i * 0.065)
    const spine = 3 + grow * (14 + 4.6 * cos(seed * 2.62))
    c.save()
    c.translate(x, 6 + sin(seed * 2))
    spike(c, spine, 2.6 + 0.7 * cos(seed), bend)
    if (seed % 3 === 1) {
      c.translate(0, -spine * 0.51)
      c.rotate(-0.57)
      spike(c, 7 * grow, 1.5, -1.8)
    }
    c.restore()
    c.save()
    c.translate(x + 1, 6.4 + 0.7 * cos(seed))
    c.scale(1, -1)
    spike(c, 2 + grow * (5.6 + 2.4 * sin(seed * 1.66)), 2.4, -bend * 0.65)
    c.restore()
    if (seed % 4 === 0) dot(c, x, 6.4, 0.88, '#b53828')
  }
}
export const kimimaro: Design = {
  charge: ribs,
  release: layers(fan(tusk, 13, 33, 3.3), row(joint, 8, 6, 35)),
  circle: layers(orbit(joint, 18, 34, 6, 0.26), orbit(tusk, 12, 26, 14, -0.42)),
  middle: layers(
    (c) => dot(c, 12, -18, 19, '#bd4435a0'),
    row(tusk, 9, 32, 44),
    fan(tusk, 7, 21, 1.9, 38)
  ),
  combo: (c, f) => {
    put(c, f, ribs, 0, 0, 8, 0.8 * sin(f.a))
    if (f.power > 0.8) put(c, f, ribs, 0, 0, 8, -0.8 * sin(f.a))
  },
  wheel: (c, f) => {
    for (let i = 0; i < 14; i++) {
      const x = i * 8 - 52
      const a = x / 13 - f.a
      put(c, f, joint, x, 17 * sin(a), 7, Math.atan(1.3 * cos(a)) + PI / 2)
    }
  },
  flick: streak((c, f) => put(c, f, tusk, 0, 0, 11, PI / 2), '#d6c3a5', 7, -3, 18),
  stroke: (c, f) => {
    put(c, f, joint, -8, 0, 10, PI / 2)
    put(c, f, tusk, 7, 0, 13, (f.i % 2) * PI)
  },
  arrival: row(tusk, 8, 21, 42, 2.3),
  departure: layers(row(joint, 8, 6, -24, -2), flight(tusk, 5, 13, -15, true, -PI / 2)),
  dwell: layers(plant(joint, 11), fan(tusk, 5, 19, 2.7, 6)),
  selection: thicket
}

const prism = layers(
  icon('M0 -11L4 -6L5 4L0 10L-5 4L-4 -6Z', '#a4eaffbb', '#377c9a'),
  icon('M0 -11L0 10L-5 4L-4 -6Z', '#e9ffffdb'),
  icon('M0 -11L4 -6L0 -3L-4 -6Z', '#55b2db'),
  line('M-4 -6L0 -3L4 -6M0 -3V9M-5 4L0 1L5 4', '#fff', 0.8)
)
const snow: Shape = (c, f) => {
  for (let i = 0; i < 6; i++) {
    c.rotate(turn / 6)
    stroke(c, f.accent, 1.3, 'M0 0V-10M-3 -8L0 -5L3 -8M-2 -3L0 -2L2 -3')
    dot(c, 0, -9, 0.86, '#f1ffff')
  }
}
const freeze: Shape = (c, f) => {
  fill(c, '#84def5a1', 'M-20 -5L-8 -8L8 4L20 -5L13 9L-4 6L-20 9Z')
  fill(c, '#edffff9c', 'M-20 -9L-10 1L4 -12ZM-4 11L10 1L18 10Z')
  const x = 7 * sin(f.i * 6.8)
  const fracture = 'M-20 -4L-9 -2L' + x + ' 2L9 -5L20 3M-9 -2L-6 -10M' + x + ' 2L-4 10M9 -5L13 -10'
  stroke(c, '#478eb6aa', 1.65, fracture)
  stroke(c, '#edffff', 0.9, fracture)
  for (let i = 0; i < 6; i++) {
    const h = 2 + (0.6 + 0.35 * cos(i * 5 + f.i)) * 7 * ease(f.t)
    put(c, f, prism, -17 + 7 * i, (i % 2 ? -1 : 1) * 6.7, 9, 0.26, i, h)
  }
  if (f.i % 3 === 1) put(c, f, snow, x, -4, 6, -0.2)
  glint(c, x, 2, 4 + sin(f.a + f.i), '#fff')
}
const mirror: Shape = (c, f) => {
  const k = 1 + sin(f.a + f.i) * 0.32
  c.scale(k, 1.52)
  fill(c, '#95daecad', 'M-6 -7Q0 -12 6 -7V7Q0 10 -6 7Z')
  stroke(c, '#337d9a', 0.8, 'M-6 -7Q0 -12 6 -7V7Q0 10 -6 7Z')
  stroke(c, '#fff', 1.3, 'M-5 0L3 -7M-4 5L5 -3')
}
export const haku: Design = {
  charge: layers(spiral(snow, 13, -2, 6, true), plant(prism, 21, 0, 0, 0.32)),
  release: layers(spiral(prism, 18, 0.3, 12), spiral(snow, 10, -1.9, 5)),
  circle: layers(orbit(mirror, 9, 34, 8, 0.33, 0.66, true), plant(snow, 16, 0, 0, -0.24)),
  middle: layers(fan(prism, 9, 32, 2.2, 33), drift(snow, 12, 5, 9, 0.82, -18)),
  combo: layers(orbit(prism, 6, 19, 20, -0.34), plant(snow, 23, 0, 0, 0.66)),
  wheel: layers(drift(snow, 16, 5, 8, 0.63), drift(prism, 5, 7, 14, -0.3, 13)),
  flick: layers(flock(prism, 7, 14, -4, PI / 2), flock(snow, 3, 7, 10)),
  stroke: layers(freeze, plant(snow, 8)),
  arrival: layers(flight(snow, 5, 10, 16), row(mirror, 5, 11, -20)),
  departure: layers(
    (c, f) => {
      for (let i = 0; i < 6; i++) {
        put(c, f, mirror, (i - 3) * 15, -f.t * i * 4, 10 * (1 - f.t), -f.t * i, i)
      }
    },
    flight(prism, 8, 9, 23, true, -PI / 2)
  ),
  dwell: layers(plant(snow, 26, 0, 2, 0.12), orbit(snow, 5, 31, 5, -0.45)),
  selection: freeze
}

const bloom: Shape = (c, f) => {
  wash(c, 0, 0, 12, f.accent + '72')
  butterfly(c, 0, 0, 9, 1, f.a * 0.34, f.i)
}
const garland: Shape = (c) => {
  stroke(c, '#829b74', 1, 'M-7 -9Q2 -8 0 10')
  for (let i = 0; i < 7; i++)
    petal(c, (i % 2 ? -1 : 1) * (4 - i / 2), i * 2.5 - 6, 5 - i * 0.44, 1, i % 2 ? -0.6 : 0.6, i)
}
const wisteria: Shape = (c, f) => {
  stroke(c, '#8dbfad', 1, 'M-20 -8Q-9 -1 0 -7T20 -8')
  for (const x of [-14, -4, 8, 16])
    put(c, f, garland, x, -1, 6 + 3 * sin(x + f.i), 0.2 * sin(f.a + x))
}
export const fujihana: Design = {
  charge: layers(spiral(bloom, 9, 2.6, 9, true), ripple('#93dded', 12, 3)),
  release: layers(fan(garland, 8, 24, 4), spiral(bloom, 12, 1.9, 12)),
  circle: layers(orbit(garland, 15, 35, 10, 0.17), orbit(bloom, 4, 20, 10, -0.75)),
  middle: layers(row(garland, 7, 24, -38), flight(bloom, 5, 15, 12)),
  combo: layers(spiral(garland, 14, 3, 11), dual(bloom, bloom, 16, 9, 12, true)),
  wheel: layers(drift(bloom, 7, 8, 15, 0), drift(garland, 6, 10, 4, 0.2)),
  flick: streak(bloom, '#b78df7', 5, -22, 15),
  stroke: layers(wisteria, (c, f) => put(c, f, bloom, 0, 4, 7, sin(f.a))),
  arrival: flight(bloom, 6, 16, -18),
  departure: layers(spiral(garland, 10, 4, 9, true), flight(bloom, 3, 12, 12, true)),
  dwell: layers(plant(garland, 24, -14, -10), plant(bloom, 17, 6, 10)),
  selection: wisteria
}

const palm = layers(
  icon(
    'M-7 8L-9 1Q-10 -3 -6 -1L-5 1L-7 -6Q-6 -9 -4 -7L-2 -2L-3 -9Q-1 -11 0 -9L1 -3L2 -8Q4 -10 5 -7L4 -1L7 -5Q10 -6 9 -2L5 7Q1 11 -7 8',
    '#58bce4',
    '#1c679a'
  ),
  (c) => {
    oval(c, 0, 4, 3, 3, '#f8ffff')
    dot(c, 0, 4, 1.5, '#fff')
  }
)
const trigram: Shape = (c, f) => {
  for (let j = 0; j < 3; j++) {
    c.translate(0, j ? 5 : -5)
    stroke(c, j === 1 ? '#8c6db0' : '#c78537', 3, f.i & (1 << j) ? 'M-8 0H8' : 'M-8 0H-2M2 0H8')
  }
}
const seal: Shape = (c, f) => {
  oval(c, 0, 0, 10, 10, '#7670b8')
  c.rotate(f.a)
  fill(c, '#7d70b8', 'M0 -10A10 10 0 0 1 0 10A5 5 0 0 1 0 0A5 5 0 0 0 0 -10')
  dot(c, -1, -5, 1.5, '#8069bd')
  dot(c, 1, 5, 1.5, '#ffd471')
}
export const hinata: Design = {
  charge: layers(dual(palm, palm, 15, 12, 11), orbit(trigram, 8, 36, 8, 0.4)),
  release: layers(ripple('#4c9dd4', 42, 4), dual(palm, palm, 18, 17, 9, true)),
  circle: layers(plant(seal, 17), orbit(trigram, 8, 31, 10, -0.4)),
  middle: orbit(palm, 8, 24, 15, 0.25, 0.8),
  combo: layers(spiral(palm, 8, 1.1, 15), plant(seal, 14)),
  wheel: (c, f) => {
    put(c, f, seal, 0, 0, 12 + f.power * 5)
    for (let i = 0; i < 8; i++) {
      const a = f.a * 0.45 + (turn * i) / 8
      const r = 28 + 5 * sin(2 * a + f.a)
      put(c, f, trigram, cos(a) * r, sin(a) * r, 8, a + PI / 2, i)
    }
  },
  flick: streak(palm, '#65bce5af', 10, 12),
  stroke: (c, f) => {
    put(c, f, palm, -8, 0, 9, PI / 2)
    put(c, f, trigram, 9, 0, 7)
  },
  arrival: row(palm, 5, 11, 31),
  departure: flight(trigram, 8, 11, -24, true),
  dwell: layers(orbit(trigram, 8, 27, 6, 0.12), dual(palm, palm, 10, 9, 7)),
  selection: (c, f) => {
    for (const x of [-13, 13]) put(c, f, trigram, x, 0, 6, x * 0.04)
    put(c, f, seal, 0, 0, 8 * ease(f.t))
  }
}

function singularity(color: string): Shape {
  return (c, f) => {
    wash(c, 0, 0, 13, color)
    c.rotate(f.a + f.i)
    dot(c, 0, 0, 6, '#090624')
    oval(c, 0, 0, 6.4, 6.4, '#fff', 0.85)
    oval(c, 0, 0, 10, 3, color, 1.8)
    glint(c, -6, 0, 4, '#fff')
  }
}
const blue = singularity('#2b9aff')
const red = singularity('#ff3456')
const purple = singularity('#bd61ff')
const warp: Shape = (c, f) => {
  for (let i = -3; i <= 3; i++) {
    c.beginPath()
    c.moveTo(-20, i * 3)
    c.bezierCurveTo(-8, i * 3, -6, -i, 0, 0)
    c.bezierCurveTo(6, i, 8, i * 3, 20, i * 3)
    trace(c, i < 0 ? '#71dcff' : '#ff879e', 0.8)
  }
  put(c, f, purple, 0, 0, 6)
}
export const jujutsu: Design = {
  charge: dual(red, blue, 15, 0, 23),
  release: layers(spiral(purple, 11, -1.1, 8), plant(purple, 24)),
  circle: layers(orbit(blue, 9, 32, 6, 1), orbit(red, 5, 21, 5, -1.4, 0.5), plant(purple, 12)),
  middle: layers(plant(warp, 23), plant(purple, 19)),
  combo: (c, f) => {
    if (f.power < 0.8) put(c, f, blue, 0, 0, 30)
    else {
      put(c, f, purple, 0, 0, 30)
      put(c, f, warp, 0, 0, 22, -0.6)
    }
  },
  wheel: (c, f) => {
    const offset = 24 * cos(f.a * 0.74)
    put(c, f, warp, 0, 0, 20, sin(f.a) * 0.45)
    put(c, f, blue, -offset, 0, 12)
    put(c, f, red, offset, 0, 12)
    put(c, f, purple, 0, 0, 18 * Math.exp(-Math.abs(offset) / 6))
  },
  flick: streak(purple, '#b781ffbd', 13, 0, 17),
  stroke: (c, f) => put(c, f, f.i % 2 ? blue : red, 0, 0, 14),
  arrival: flight(blue, 4, 19, 8),
  departure: flight(red, 5, 17, -12, true),
  dwell: layers(spiral(blue, 10, 3, 7, true), plant(purple, 13)),
  selection: warp
}
