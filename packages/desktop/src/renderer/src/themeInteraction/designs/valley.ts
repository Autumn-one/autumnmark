import {
  dot,
  ease,
  fill,
  glint,
  oval,
  stroke,
  turn,
  unit,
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
  vine,
  dual,
  ripple,
  projectile,
  type Design,
  type Shape
} from './motion'
import { trace } from '../arcs/ink'

const cliff = layers(
  icon('M-10 8L-7 -7L-2 -10L3 -2L6 -5L10 9Z', '#946543', '#583923'),
  icon('M-7 -7L-2 -10L2 8L-5 4Z', '#d8b071'),
  line('M3 5L-1 0L1 -2M-9 5L-5 -1', '#654b40')
)
const pebble = layers(
  icon('M-9 3L-7 -4L2 -6L9 -1L7 4L-3 6Z', '#8a6852'),
  line('M-7 -3L1 -5L7 -1', '#f7cb8d', 2)
)
const river = layers(
  icon('M-20 -10H20L7 -3L-9 2L-20 -1ZM-20 10L2 4L10 3L20 -1V10Z', '#699d9c9c'),
  line('M-20 0L-6 2L6 -2L20 0M-20 4L2 6L7 2L20 4', '#11798a', 1.2)
)
const skip: Shape = (c, f) => {
  const x = 72 * f.t - 36
  put(c, f, pebble, x, 6 - Math.abs(sin(f.t * PI * 3)) * (35 - f.t * 25), 7, f.a)
  for (let i = 0; i < 4; i++) {
    const p = unit(3 * f.t - i)
    if (p > 0) oval(c, i * 24 - 36, 8, 13 * p, 6 * p, '#1c8992', 1.7 * (1 - p))
  }
}
export const valleyRift: Design = {
  charge: layers(plant(pebble, 16, 0, -9), ripple('#30a0a0', 9, 3)),
  release: skip,
  circle: layers(ripple('#478f9b', 28, 5), orbit(pebble, 3, 24, 9, 0.8, 0.6)),
  middle: layers(dual(cliff, cliff, 20, 30, 4), skip),
  combo: layers(row(cliff, 6, 14, -41), plant(river, 21, 0, 18)),
  wheel: (c, f) => {
    for (let i = 0; i < 5; i++) {
      const p = (f.a * 0.16 + i / 5) % 1
      const x = 83 * p - 42
      const y = 17 * sin(i * 5)
      oval(c, x, y, 7 * p, 23 * p, '#158b94', 1.6 * (1 - p))
      put(c, f, pebble, x - 4, y, 6 * sin(PI * p), f.a * 0.5)
    }
  },
  flick: projectile(pebble, '#358f9d', 3, -30),
  stroke: layers(river, plant(pebble, 7)),
  arrival: row(cliff, 5, 17, 36, 2),
  departure: flight(pebble, 3, 9, -26, true),
  dwell: layers(dual(cliff, cliff, 14, 23, 5), ripple('#699997', 7, 2)),
  selection: river
}

function spark(color: string): Shape {
  return (c, f) => {
    wash(c, 0, 0, 12, color)
    glint(c, 0, 0, 7 + 2 * sin(f.a), '#fffbd2')
  }
}
const amber = spark('#ff932d')
const cyan = spark('#47c6ff')
const knot: Shape = (c, f) => {
  const y = 7 * sin(f.a + f.i * PI)
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(-20, side * y)
    c.bezierCurveTo(-5, side * y, 5, -side * y, 20, -side * y)
    trace(c, side === 1 ? '#76d1ee' : '#ffb959', 2)
    put(c, f, side === 1 ? cyan : amber, 11, -side * y, 5)
  }
}
export const valleyReunion: Design = {
  charge: dual(cyan, amber, 17, 3, -12),
  release: layers(plant(knot, 19), ripple('#f7deb3', 32, 3)),
  circle: layers(orbit(amber, 7, 33, 7, 0.48, 0.68), orbit(cyan, 7, 27, 8, -0.48)),
  middle: layers(plant(knot, 23, 0, 0, 0.4), dual(amber, cyan, 21, 0, 18, true)),
  combo: layers(spiral(amber, 12, 3, 8), spiral(cyan, 12, -3, 8)),
  wheel: (c, f) => {
    for (let i = 0; i < 17; i++) {
      const x = i * 5 - 40
      const y = 13 * sin(x / 9 - f.a)
      put(c, f, amber, x, y, 4 + 2 * cos(i + f.a))
      put(c, f, cyan, x, -y, 4 + 2 * sin(i + f.a))
    }
  },
  flick: layers(projectile(amber, '#ffae54', 2, 24), projectile(cyan, '#65d0ff', 2, -24)),
  stroke: (c, f) => put(c, f, f.i % 2 ? amber : cyan, 0, sin(f.i + f.a) * 5, 11),
  arrival: layers(flight(amber, 3, 11, 17), flight(cyan, 3, 11, -17)),
  departure: layers(flight(cyan, 4, 10, 9, true), flight(amber, 2, 8, -15, true)),
  dwell: layers(plant(knot, 15), dual(amber, cyan, 12, 5, 6)),
  selection: knot
}

const fork = layers(
  icon('M2 -11L-6 1L0 0L-3 11L7 -3L1 -2Z', '#d0ffff', '#419df2'),
  line('M-1 -4L-8 -2L-10 3M2 2L8 5L10 10', '#86dbff', 0.9)
)
const scar = layers(
  line('M-20 -4L-7 4L-10 -2L0 0L8 -8L6 -2L20 -4', '#fb8438', 3),
  line('M-20 5L-10 -3L-10 1L0 0L7 8L13 2L20 5', '#96eaff', 2.6),
  plant(fork, 9)
)
export const valleyScar: Design = {
  charge: layers(dual(amber, fork, 19, 2, 4), plant(scar, 18)),
  release: layers(spiral(fork, 12, -0.6, 13), spiral(amber, 16, 0.3, 8)),
  circle: layers(orbit(fork, 11, 32, 12, -0.35), plant(amber, 19)),
  middle: layers(plant(scar, 23), fan(fork, 5, 25, 2)),
  combo: layers(dual(fork, amber, 26, 0, 24, true), ripple('#e5f8ff', 10, 3)),
  wheel: drift(fork, 14, 8, 3, 0.13, 18),
  flick: projectile(fork, '#ff9149', 4, 10, 19),
  stroke: layers(plant(fork, 13), line('M-16 0H16', '#f90', 2)),
  arrival: flight(fork, 5, 16, -3),
  departure: flight(scar, 3, 11, 14, true),
  dwell: dual(amber, fork, 14, 12, 13),
  selection: scar
}

const raven: Shape = (c, f) => {
  const beat = 0.5 + 0.61 * cos(f.a * 2.6 + f.i)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, beat)
    fill(c, '#251f3b', 'M0 0Q5 -9 11 -7L8 -4L9 -3L4 -1L5 0L0 2Z')
    stroke(c, '#bf546a', 0.9, 'M0 1Q4 -7 10 -7')
    c.restore()
  }
  fill(c, '#161425', 'M0 -3L2 0L0 7L-2 0Z')
  dot(c, 0, -1, 1, '#ff422f')
}
const plume = layers(
  icon('M-9 8Q-9 -7 10 -10L7 -4L2 0L6 -1Q-2 8 -9 8', '#33263e', '#ad455c'),
  line('M-10 10L8 -8M-4 4V-1M1 -1L5 -2', '#dd5972', 0.85)
)
const moon: Shape = (c) => {
  dot(c, 0, 0, 9, '#cf3d3c')
  dot(c, -3, -3, 7, '#241c31')
}
export const akatsukiNight: Design = {
  charge: layers(plant(moon, 26), spiral(plume, 11, 3, 9, true)),
  release: layers(spiral(plume, 15, 2.4, 13), flight(raven, 5, 13, -16)),
  circle: layers(plant(moon, 21), orbit(raven, 7, 33, 11, 0.6, 1, true)),
  middle: layers(plant(moon, 34, 9, -5), drift(raven, 9, 10, 6, 0, -25)),
  combo: layers(plant(raven, 32), fan(plume, 6, 16, 3, 18)),
  wheel: drift(plume, 14, 9, 12, 0.57, 16),
  flick: projectile(raven, '#a62a4e', 7, -7, 15),
  stroke: layers(plant(plume, 14), (c) => dot(c, -11, 8, 2, '#ec5367')),
  arrival: flight(raven, 7, 16, -16),
  departure: flight(plume, 10, 14, 17, true),
  dwell: layers(plant(moon, 18, 11, -7), plant(raven, 18, -6, 9)),
  selection: (c, f) => {
    put(c, f, moon, 9, -1, 7)
    put(c, f, raven, -5, 1, 10)
  }
}

const comma = icon('M0 -9Q12 -4 6 5Q0 11 -5 5Q-9 -1 -2 -3Q4 -5 0 -9', '#130f18', '#c03a49')
const iris: Shape = (c, f) => {
  dot(c, 0, 0, 10, '#cf243e')
  oval(c, 0, 0, 8.6, 8.6, '#1a0a28')
  dot(c, 0, 0, 2.3, '#0d0a1b')
  c.rotate(f.a)
  for (let i = 0; i < 3; i++) {
    c.rotate(turn / 3)
    put(c, f, comma, 0, -6, 3.6, -1.7)
  }
}
const eyelid = layers(line('M-20 0Q0 -16 20 0Q0 16 -20 0', '#fb5768', 1.8), plant(iris, 8))
export const akatsukiMoon: Design = {
  charge: layers(plant(iris, 23), orbit(comma, 3, 32, 11, -0.4)),
  release: layers(spiral(iris, 9, 1, 10), ripple('#e93648', 36, 3)),
  circle: layers(plant(iris, 18), orbit(eyelid, 6, 34, 8, 0.5)),
  middle: layers(ripple('#de4151', 24, 2), plant(eyelid, 22)),
  combo: dual(iris, iris, 19, 20, 16),
  wheel: (c, f) => {
    put(c, f, eyelid, 0, 0, 22, 0, 0, 15 + f.power * 17)
    put(c, f, iris, 15 * sin(f.a * 0.5), 0, 13, -f.a * 2)
  },
  flick: projectile(comma, '#e5334e', 4, 18, 18),
  stroke: (c, f) => put(c, f, comma, 0, 0, 12, f.a),
  arrival: flight(iris, 3, 16, 18),
  departure: spiral(comma, 9, -3, 12, true),
  dwell: plant(iris, 25),
  selection: eyelid
}

const leaf = layers(
  icon('M-8 9Q-11 -5 8 -10Q11 7 -8 9', '#77ac46', '#44632d'),
  line('M-10 11L6 -7M-4 4V-3M0 0H6', '#e8ed96', 1.1)
)
const pinwheel: Shape = (c, f) => {
  c.rotate(f.a * 1.7)
  for (let i = 0; i < 4; i++) {
    c.rotate(PI / 2)
    fill(c, i % 2 ? '#e99025' : '#f0be44', 'M0 0L-5 -9Q3 -10 0 0')
  }
  dot(c, 0, 0, 2, '#ab4930')
}
export const konohaDawn: Design = {
  charge: layers(spiral(leaf, 10, 3, 9, true), plant(pinwheel, 14)),
  release: layers(spiral(leaf, 14, -2, 12), plant(amber, 19)),
  circle: layers(orbit(leaf, 12, 34, 10, 0.26), plant(pinwheel, 21)),
  middle: layers(plant(pinwheel, 36), drift(leaf, 7, 6, 16, 1)),
  combo: layers(row(pinwheel, 4, 12, 30), spiral(leaf, 8, 2.5, 7)),
  wheel: drift(leaf, 16, 8, 11, 1.32, 18),
  flick: projectile(pinwheel, '#c9b535', 3, 16),
  stroke: layers(plant(pinwheel, 9), line('M-19 8Q0 3 19 8', '#709833', 1.6)),
  arrival: flight(leaf, 9, 13, -14),
  departure: flight(pinwheel, 4, 10, 11, true),
  dwell: dual(leaf, pinwheel, 16, 10, 17),
  selection: vine(leaf, '#609338', 2, -6, 8)
}

const roll = layers(
  icon('M-9 -7H9V7H-9Z', '#fff0bd', '#864628'),
  line('M-9 -10V10M9 -10V10', '#6b813a', 3.5),
  line('M-5 -3V2M-2 -3V4M2 -3V0M5 -3V3', '#8e472a', 1.4)
)
const seal = layers(
  icon('M-9 -9H9V9H-9Z', '#b73721'),
  line('M-7 -7H7V7H-7ZM-3 -4H4V0H-3V4H4M0 -5V5', '#ffd88f', 1.4)
)
const parchment: Shape = (c, f) => {
  put(c, f, roll, 0, 0, 37 * ease(f.t * 3), 0, 0, 24)
  put(c, f, seal, 16, 7, 7 * ease(4 * f.t - 1))
}
export const konohaScroll: Design = {
  charge: layers(spiral(seal, 6, 1, 9, true), plant(roll, 18)),
  release: parchment,
  circle: layers(orbit(seal, 8, 34, 8, -0.46), plant(roll, 19)),
  middle: layers(fan(roll, 6, 21, 3), plant(seal, 17)),
  combo: layers(row(seal, 4, 11, -40), drift(leaf, 6, 6, 5, 0.3)),
  wheel: (c, f) => {
    put(c, f, roll, 0, 0, 34, 0, 0, 22)
    for (let i = 0; i < 4; i++) {
      const p = (i / 4 + f.a / turn) % 1
      put(c, f, seal, p * 54 - 27, -6, 6 * sin(PI * p))
    }
  },
  flick: projectile(seal, '#9e5638', 6, 0),
  stroke: layers(line('M-20 0H20', '#f5cd8f', 16), plant(seal, 8)),
  arrival: flight(roll, 3, 15, -9),
  departure: flight(seal, 6, 10, 6, true),
  dwell: layers(plant(roll, 20), plant(leaf, 9, 17, 12)),
  selection: layers(
    line('M-20 -8H20M-20 8H20', '#916428', 2),
    plant(roll, 9, -7),
    plant(seal, 5, 8, 1)
  )
}
