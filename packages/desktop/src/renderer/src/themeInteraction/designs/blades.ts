import {
  dot,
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
  vine,
  dual,
  ripple,
  projectile,
  type Design,
  type Shape
} from './motion'
import { flock, streak } from './flick'
import { trace } from '../arcs/ink'

const jewel: Shape = (c, f) => {
  wash(c, 0, 0, 13, '#ed9fef')
  dot(c, 0, 0, 8, '#844492')
  dot(c, -1, -1, 7, '#e3a0ed')
  oval(c, 0, 0, 7, 7, '#83345c', 0.8)
  glint(c, -3, -3, 4 + sin(f.a), '#fff')
}
const thread: Shape = (c, f) => {
  for (const side of [-1, 1]) {
    const y = side * (7 + 2 * cos(f.a))
    c.beginPath()
    c.moveTo(-20, 0)
    c.bezierCurveTo(-8, y * 2, 8, -y * 2, 20, 0)
    trace(c, side === -1 ? '#bc3528' : '#d28f39', 1.6)
  }
  put(c, f, jewel, 0, 0, 7)
}
const shard = icon('M-3 10L-6 1L4 -10L6 2Z', '#dea9ee', '#9b5ba3')
export const inuyasha: Design = {
  charge: layers(spiral(shard, 10, 4, 6, true), plant(jewel, 17)),
  release: layers(spiral(shard, 22, -1.2, 10), ripple('#b85695', 18, 2)),
  circle: layers(orbit(jewel, 19, 33, 5, 0.2), orbit(shard, 4, 14, 9, -0.45)),
  middle: layers(plant(thread, 23), plant(jewel, 21)),
  combo: layers(dual(jewel, jewel, 16, 1, 26, true), orbit(shard, 7, 30, 9, 1)),
  wheel: (c, f) => {
    for (let i = 0; i < 15; i++) {
      const a = f.a * 0.5 + (i * turn) / 15
      put(c, f, i % 3 ? jewel : shard, 35 * cos(a), 36 * sin(a) * cos(a), 5, a)
    }
  },
  flick: streak(jewel, '#c54345', 2.5, 23),
  stroke: layers(line('M-19 4L0 -4L19 4', '#bc3e35', 2), plant(shard, 10)),
  arrival: flight(jewel, 7, 13, 18),
  departure: flight(shard, 9, 12, 4, true),
  dwell: layers(plant(jewel, 20), orbit(shard, 5, 25, 5, 0.35, 0.43)),
  selection: thread
}

const feather = layers(
  icon('M-8 9Q-13 -1 8 -10L6 -4L3 -2L6 -2L1 4L-4 5L-2 6Z', '#e2e8d5', '#23544b'),
  icon('M-8 9L8 -10Q-8 -3 -8 9', '#307474'),
  line('M-10 11L5 -6', '#9a6a35', 1.1)
)
const hook = layers(line('M-10 1H9L2 -5M9 1L0 6', '#374c51', 2), line('M-10 0H8', '#f6e1c7', 0.7))
const wings: Shape = (c, f) => {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const y = 16 - i * 5 + 7 * sin(f.a + i * 0.3)
      put(c, f, feather, side * (7 + i * 2.6), y, side * (11 + i), side * (0.82 - i * 0.14), i, 13)
    }
  }
}
export const attackOnTitan: Design = {
  charge: layers(dual(hook, hook, 16, 4, 12), fan(feather, 7, 22, 2.5)),
  release: layers(wings, flight(feather, 4, 9, -21)),
  circle: orbit(feather, 14, 32, 13, -0.51),
  middle: layers(dual(hook, hook, 20, 0, -23, true), wings),
  combo: layers(spiral(feather, 15, 0.6, 11), plant(hook, 21)),
  wheel: drift(feather, 11, 9, 8, 0.86, 21),
  flick: layers(streak(hook, '#233742', 1.4, 7), streak(hook, '#4d837a', 1, -9)),
  stroke: layers(line('M-19 -2H19M-19 3H19', '#344048'), plant(hook, 11)),
  arrival: flight(feather, 8, 16, -20),
  departure: flight(hook, 2, 14, 20, true, PI),
  dwell: dual(feather, feather, 18, 13, -13),
  selection: (c, f) => {
    for (let i = -2; i <= 2; i++) put(c, f, feather, i * 8, 1, 8, sin(f.a) * 0.28)
  }
}

const flower: Shape = (c, f) => {
  for (let i = 0; i < 5; i++) {
    c.rotate(turn / 5)
    fill(c, i % 2 ? '#b698ed' : '#8465cc', 'M0 2Q-6 -3 0 -10Q6 -3 0 2')
    stroke(c, '#f7e7ff', 0.6, 'M0 0V-7')
  }
  dot(c, 0, 0, 1.9 + sin(f.a) * 0.4, '#fff5be')
}
const arrow = layers(
  line('M-10 0H9M-6 0L-9 -3M-6 0L-9 3', '#fff5e4', 1.3),
  icon('M10 0L3 -3V3Z', '#8cfaf0')
)
const soul: Shape = (c, f) => {
  wash(c, 0, 0, 10, '#75d9e7')
  glint(c, 0, 0, 5 + 2 * sin(f.a + f.i), '#fff')
}
const bow = layers(line('M-10 -32Q26 0 -10 32L-27 0Z', '#d7b7ff', 1.8), plant(arrow, 25))
export const kikyoStarlight: Design = {
  charge: layers(bow, spiral(soul, 12, 1, 8, true)),
  release: layers(projectile(arrow, '#84efff', 2, -3, 20), spiral(flower, 8, 2, 7)),
  circle: layers(orbit(soul, 17, 35, 7, 0.43), plant(flower, 23, 0, 0, -0.2)),
  middle: layers(fan(flower, 5, 21, 3.6), flight(arrow, 3, 12, -16)),
  combo: layers(row(flower, 5, 10, 30), drift(soul, 9, 7, 14, 0)),
  wheel: layers(drift(soul, 13, 6, 12, 0), drift(flower, 5, 6, 24, 1.5)),
  flick: streak(arrow, '#e3d1ff', 2, 18, 16),
  stroke: layers(line('M-18 0H18', '#b3e6ff'), plant(arrow, 13)),
  arrival: flight(arrow, 3, 19, 12),
  departure: flight(soul, 10, 8, -24, true),
  dwell: layers(plant(flower, 19), orbit(soul, 5, 23, 7, -0.6, 0.68)),
  selection: vine(flower, '#97ecdb', 1.6, 8, 9)
}

const sword = layers(
  icon('M-1.5 4L-1 -8L0 -12L1 -8L1.5 4Z', '#abecff', '#24639e'),
  line('M-4 3Q0 5 4 3M0 5V10', '#3152a2', 1.6),
  line('M0 10Q7 13 4 17', '#eb819d', 1.2)
)
const silk: Shape = (c, f) => {
  const y = 7 * sin(f.a + f.i * 0.3)
  for (const side of [1, -1]) {
    c.beginPath()
    c.moveTo(-20, 0)
    c.bezierCurveTo(-14, y * side * 3, 10, -y * side * 3, 20, 0)
    trace(c, side === 1 ? '#58acdc' : '#df759f', side === 1 ? 4 : 1.7)
  }
}
const dance = layers(plant(silk, 21), plant(sword, 17, 0, -4, 1.3))
export const tianyaDance: Design = {
  charge: layers(orbit(silk, 3, 17, 11, 1), plant(sword, 17)),
  release: dual(sword, sword, 20, 3, -15, true),
  circle: layers(orbit(sword, 8, 30, 9, 0.73), plant(silk, 12)),
  middle: layers(ripple('#3c90d6', 10, 4), dance),
  combo: layers(spiral(sword, 10, 2, 10), dance),
  wheel: (c, f) => {
    for (let i = 0; i < 3; i++) put(c, f, silk, 0, (i - 1) * 14, 23, sin(f.a + i) * 0.3, i)
    put(c, f, sword, 22 * sin(f.a), 8 * cos(f.a), 11, f.a)
  },
  flick: flock(sword, 5, 17, -24, PI / 2),
  stroke: layers(silk, plant(sword, 9, 0, 0, 0.8)),
  arrival: flight(silk, 4, 13, 19),
  departure: layers(
    (c, f) => put(c, f, silk, -20 * f.t, 0, 20 * (1 - f.t), f.a),
    flight(sword, 1, 16, -12, true, -PI / 2)
  ),
  dwell: layers(plant(sword, 16, -5, -8), ripple('#8cbdea', 12, 3)),
  selection: silk
}
