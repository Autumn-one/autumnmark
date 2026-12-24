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
import { flock, ribbon, streak } from './flick'
import { trace } from '../arcs/ink'

const thorn = layers(
  icon('M-10 9Q-4 -3 10 -9Q0 2 -10 9', '#d45454'),
  line('M-7 5L-7 -3L-2 1M2 -4L9 0L4 3', '#fa9584', 1.7)
)
const eclipse: Shape = (c, f) => {
  wash(c, 0, 0, 13, '#be242e')
  dot(c, 0, 0, 9, '#e74742')
  dot(c, 4 * cos(f.a * 0.6), -2, 7.5, '#2b121b')
  stroke(c, '#ea976d', 1, 'M-8 5L0 1L-2 4L7 -3')
}
const bramble: Shape = (c, f) => {
  stroke(c, '#ad312c', 3, 'M-20 4Q-5 -9 3 0T20 4')
  for (let i = 0; i < 4; i++) put(c, f, thorn, i * 10 - 15, 0, 7, sin(f.a + i * 2))
}
export const xianniTeng: Design = {
  charge: layers(plant(eclipse, 24), spiral(thorn, 14, -3, 10, true)),
  release: layers(fan(thorn, 11, 29, 3.2), plant(eclipse, 15, 0, -12)),
  circle: layers(orbit(bramble, 7, 31, 9, -0.15), plant(eclipse, 18)),
  middle: layers(plant(eclipse, 35), plant(bramble, 22, 0, 11)),
  combo: layers(row(thorn, 8, 16, -45), flight(eclipse, 1, 17, -20)),
  wheel: layers(drift(thorn, 10, 7, 7, 0.3, 23), (c, f) =>
    put(c, f, bramble, 0, 0, 22, sin(f.a) * 0.25)
  ),
  flick: streak(thorn, '#e94349', 6, 16, 17),
  stroke: layers(bramble, plant(eclipse, 7)),
  arrival: flight(bramble, 5, 10, -10),
  departure: spiral(thorn, 19, -5, 10, true),
  dwell: layers(plant(eclipse, 18), row(thorn, 6, 7, 20)),
  selection: bramble
}

const gate = layers(
  icon('M-9 -6H9L7 -2H-7Z', '#e5b754', '#814b2b'),
  line('M-6 -9V10M6 -9V10M-9 0H9', '#9c5425', 1.8),
  line('M-9 -8Q0 -4 9 -8', '#ffe098', 1.4)
)
const cog: Shape = (c, f) => {
  c.rotate(f.a * 0.36)
  for (let i = 0; i < 12; i++) {
    c.rotate(turn / 12)
    stroke(c, '#b46b19', 1.3, 'M0 -4V-10')
  }
  oval(c, 0, 0, 7, 7, '#efaa2d', 2)
  oval(c, 0, 0, 4, 4, '#8a401c', 1)
}
const stairs = line('M-20 8H-14V3H-8V-2H-3V-6H3V-2H8V3H14V8H20', '#b77928', 2)
export const xianniHeaven: Design = {
  charge: layers(plant(cog, 35), plant(gate, 14)),
  release: layers(dual(gate, gate, 17, 27, 14), row(cog, 5, 9, -38)),
  circle: layers(orbit(gate, 6, 34, 9, 0.24), plant(cog, 23)),
  middle: layers(plant(stairs, 22, 0, 18), plant(gate, 21, 0, -8), plant(cog, 10, 0, -31)),
  combo: layers(fan(gate, 5, 20, 2.7), ripple('#bc8223', 19, 4)),
  wheel: (c, f) => {
    for (let i = -1; i <= 1; i++) {
      put(c, f, cog, i * 27, i * 8, i ? 12 : 17, i ? -f.a * 0.9 : 0)
    }
  },
  flick: streak(cog, '#e3ad39', 3, -18, 14),
  stroke: layers(stairs, plant(gate, 7, 0, -5)),
  arrival: row(gate, 4, 13, 32, 2),
  departure: flight(cog, 5, 12, -15, true),
  dwell: dual(cog, cog, 16, 15, -6),
  selection: layers(stairs, plant(cog, 6, 0, 3))
}

const lotus: Shape = (c, f) => {
  for (let i = -3; i <= 3; i++) {
    c.save()
    c.translate(0, 6)
    c.rotate(i * (0.33 + 0.12 * cos(f.a)))
    fill(c, i % 2 ? '#76cdec' : '#e4ade2', 'M0 1Q-6 -4 0 -14Q6 -4 0 1')
    stroke(c, '#f4f9ff', 0.6, 'M0 0V-11')
    c.restore()
  }
}
const pearl: Shape = (c, f) => {
  wash(c, 0, 0, 12, '#829bfd')
  oval(c, 0, 0, 8, 8, '#bbedff', 1.4)
  oval(c, 0, 0, 4 + sin(f.a), 6, '#fcddfa')
  dot(c, -2, -3, 2, '#fff')
}
const lake = layers(
  line('M-20 5Q-15 0 -10 5T0 5T10 5T20 5M-16 9H12', '#83dbff', 1.1),
  plant(lotus, 9, 0, -2)
)
export const xianniMoon: Design = {
  charge: layers(plant(lotus, 26, 0, 10), plant(pearl, 15, 0, -14)),
  release: layers(spiral(lotus, 8, 2, 14), ripple('#acdaff', 13, 5)),
  circle: layers(orbit(lotus, 8, 28, 11, 0.17), plant(pearl, 16)),
  middle: layers(plant(pearl, 30, 0, -12), plant(lake, 22, 0, 20)),
  combo: layers(dual(lotus, lotus, 16, 17, -12), spiral(pearl, 15, -3, 6)),
  wheel: layers(ripple('#7ac5ee', 18, 5), drift(pearl, 5, 9, 12, 0, -12)),
  flick: streak(pearl, '#b0a5ff', 5, 19),
  stroke: layers(plant(pearl, 8, -9), plant(lotus, 10, 7)),
  arrival: flight(lotus, 5, 15, 13),
  departure: flight(pearl, 6, 10, -20, true),
  dwell: layers(plant(lotus, 21), ripple('#91d2ed', 9, 3)),
  selection: lake
}

const scale = layers(
  icon('M-9 -6H9Q9 5 0 10Q-9 5 -9 -6', '#135c57', '#f4bd52', 1.3),
  line('M-6 -3Q0 8 6 -3M-5 -5H5', '#f9de90', 1.2)
)
const lance = layers(
  icon('M0 -11L5 1L0 7L-5 1Z', '#ffa62e', '#f9dd6a'),
  line('M0 -8V10', '#fffce0', 1.6)
)
const dragon: Shape = (c, f) => {
  for (let i = 0; i < 12; i++) {
    const x = i * 6 - 34
    const a = i * 0.53 - f.a
    put(c, f, scale, x, 18 * sin(a), 4 + i * 0.52, -PI / 2 + cos(a))
  }
  put(c, f, lance, 36, sin(5.83 - f.a) * 18, 11, PI / 2)
}
export const sevenGods: Design = {
  charge: layers(orbit(lance, 7, 23, 14, 0.68), plant(scale, 10)),
  release: fan(lance, 7, 34, 2.85, 34),
  circle: layers(orbit(scale, 21, 33, 6, 0.27), orbit(lance, 7, 17, 10, -0.7)),
  middle: layers(dragon, row(lance, 7, 12, -44)),
  combo: layers(plant(scale, 22), spiral(lance, 7, 0.25, 16)),
  wheel: dragon,
  flick: streak(lance, '#e19931', 5, -14),
  stroke: layers(plant(scale, 10, -9), plant(scale, 10, 9)),
  arrival: flight(scale, 7, 13, -16),
  departure: flight(lance, 7, 14, 13, true, -PI / 2),
  dwell: layers(orbit(lance, 7, 26, 7, 0.18, 0.6, true), plant(scale, 13)),
  selection: (c, f) => {
    for (let i = 0; i < 4; i++)
      put(c, f, scale, -15 + i * 10, i % 2 ? 3 : -3, 7, 0.16 * sin(f.a + i))
  }
}

const flame: Shape = (c, f) => {
  c.rotate(0.2 * sin(3 * f.a + f.i))
  fill(c, '#d84415', 'M-6 7Q-11 1 -4 -5L-4 1Q2 -3 0 -12Q8 -5 5 1L8 -2Q11 5 4 9Q0 11 -6 7')
  fill(c, '#ffc445', 'M-4 8Q-5 4 1 -4Q1 1 4 5Q4 11 -4 8')
  dot(c, 0, 6, 2, '#fff2a1')
}
const link: Shape = (c) => {
  oval(c, 0, 0, 9, 4.5, '#613f39', 3)
  oval(c, 0, 0, 9, 4.5, '#d9a570', 1)
}
const blaze: Shape = (c, f) => {
  for (let i = -2; i <= 2; i++) {
    const h = 5 + 4 * ease(f.t) + 2 * sin(f.a * 3 + i + f.i)
    put(c, f, flame, i * 8, 11 - h, 6, 0.2, i, h)
  }
}
export const marinefordEmbers: Design = {
  charge: layers(orbit(link, 12, 30, 10, -0.35), plant(flame, 21)),
  release: layers(spiral(link, 12, 0.4, 9), spiral(flame, 11, 1, 13)),
  circle: layers(orbit(flame, 14, 34, 10, 0.55), plant(link, 21, 0, 0, -0.22)),
  middle: layers(row(link, 5, 10, -28), plant(blaze, 24, 0, 6)),
  combo: layers(dual(flame, flame, 21, 5, 23, true), plant(flame, 27)),
  wheel: drift(flame, 14, 9, 7, 0.19, -32),
  flick: streak(flame, '#e13715', 9, -19, 18),
  stroke: layers(plant(link, 12), plant(flame, 8, 0, -7)),
  arrival: flight(flame, 5, 18, 13),
  departure: flight(link, 7, 12, -19, true),
  dwell: layers(plant(link, 22, 0, 12), plant(flame, 18)),
  selection: blaze
}

const bolt = layers(
  icon('M5 -12L-7 1L-1 2L-5 12L7 -2H2Z', '#ffe569', '#b36812', 0.9),
  line('M1 -5L-3 0L3 -1L-2 6', '#fff', 1.3)
)
const aura = layers(
  icon('M-9 10L-10 -3L-6 2L-3 -9L0 -3L5 -12L6 -1L9 -5L7 9Z', '#ffa91f', '#de7808'),
  icon('M-6 8L-4 -2L0 3L4 -6L5 8Z', '#fffa96')
)
const voltage: Shape = (c, f) => {
  const y = 5 * sin(f.a * 4 + f.i)
  const path = 'M-20 3L-10 ' + y + 'L-12 5L3 -6L0 2L9 -2L6 5L20 3'
  stroke(c, '#ce7516', 5, path)
  stroke(c, '#ffeb44', 3, path)
  stroke(c, '#fff', 1, path)
}
export const namekAwakening: Design = {
  charge: layers(fan(aura, 5, 23, 1.6), spiral(bolt, 8, -0.6, 7, true)),
  release: layers(spiral(bolt, 14, 0.2, 14), fan(aura, 7, 33, 2.9, 37)),
  circle: layers(orbit(bolt, 9, 32, 12, -1), plant(aura, 14)),
  middle: layers(plant(aura, 33), plant(voltage, 24, 0, -4)),
  combo: layers(dual(bolt, bolt, 25, 14, -16), row(aura, 5, 12, 38)),
  wheel: (c, f) => {
    for (let i = -1; i <= 1; i++) put(c, f, voltage, 0, i * 14, 19, i * 0.2, i)
    put(c, f, bolt, 33 * sin(f.a), 0, 16)
  },
  flick: layers(streak(bolt, '#20adff', 10, 0, 17), ribbon('#fffbcb', 1.5)),
  stroke: layers(voltage, plant(bolt, 11)),
  arrival: flight(bolt, 6, 17, -10),
  departure: flight(aura, 4, 15, 17, true),
  dwell: layers(plant(aura, 16), orbit(bolt, 3, 25, 7, 1.3)),
  selection: layers(voltage, plant(aura, 5, 2, 5))
}

const bell: Shape = (c, f) => {
  c.rotate(0.55 * cos(f.a * 2.6))
  fill(c, '#d7b376', 'M-9 6Q-6 3 -6 -3A6 6 0 0 1 6 -3Q6 3 9 6Z')
  stroke(c, '#fff0c9', 1.1, 'M-8 5H8M-4 -1Q-4 -7 -1 -7')
  dot(c, 4 * sin(f.a * 2.6), 8, 2, '#ed5258')
}
const rain = line('M-8 2L-4 -9M-3 8L2 -6M4 10L8 -2', '#c3cbdf', 1.3)
const pulse = line('M-20 3H-10L-6 -2L-3 6L1 -9L4 8L7 0L10 3H20', '#ff5665', 2)
export const rainBells: Design = {
  charge: layers(drift(rain, 11, 6, 0, 0), plant(bell, 25)),
  release: layers(ripple('#f3cd99', 43, 5), plant(bell, 17)),
  circle: layers(orbit(bell, 12, 34, 7, 0.14, 1, true), plant(pulse, 14)),
  middle: layers(plant(bell, 27, 0, -9), plant(pulse, 22, 0, 21)),
  combo: layers(dual(bell, bell, 18, 17, 10), ripple('#fd6478', 15, 3)),
  wheel: (c, f) => {
    for (let i = 0; i < 19; i++) {
      const p = (f.a * 0.2 + i * 0.38) % 1
      const y = i * 4 - 36
      if (p < 0.75) put(c, f, rain, 92 * p - 43, y, 6, PI / 2 + 0.35)
      else oval(c, 30, y, 10 * (p - 0.75), 39 * (p - 0.75), '#dcdcf4', 1)
    }
  },
  flick: layers(
    (c, { trail, power }) => {
      const beats = [0, -6, 11, -19, 5, -7, 0]
      const start = Math.floor((trail.length - beats.length) / 2)
      c.beginPath()
      for (const [i, { x, y, angle }] of trail.entries()) {
        const offset = (beats[i - start] ?? 0) * power
        c.lineTo(x - sin(angle) * offset, y + cos(angle) * offset)
      }
      trace(c, '#ff5665', 3 * power)
    },
    flock(bell, 1, 10, 0)
  ),
  stroke: layers(pulse, plant(bell, 7, -11, -5)),
  arrival: flight(bell, 4, 14, 12),
  departure: flight(rain, 11, 11, 0, true),
  dwell: layers(plant(bell, 16, 0, -7), ripple('#9dabc2', 6, 3)),
  selection: layers(pulse, (c, f) => glint(c, 17 * sin(f.a), 2, 3, '#fff5ce'))
}
