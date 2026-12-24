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
  dual,
  ripple,
  projectile,
  type Design,
  type Shape
} from './motion'
import { streak } from './flick'
import { trace } from '../arcs/ink'

const compass: Shape = (c, f) => {
  oval(c, 0, 0, 9, 9, '#b98234', 1.6)
  c.rotate(f.a * 0.44)
  fill(c, '#156c77', 'M-2 -2L0 -10L2 -2L9 0L2 2L0 10L-2 2L-9 0Z')
  fill(c, '#ffdc91', 'M0 0L0 -10L2 -2L9 0L0 0V10L-2 2L-9 0Z')
}
const planet: Shape = (c, f) => {
  c.rotate(-0.38)
  oval(c, 0, 0, 11, 4, '#986c30')
  dot(c, 0, 0, 7, '#28858a')
  dot(c, 2, -1, 5, '#7ec9c6')
  c.beginPath()
  c.ellipse(0, 0, 11, 4, 0, 0, PI)
  trace(c, '#d69f47', 1.4)
  dot(c, cos(f.a) * 11, sin(f.a) * 4, 1.3, '#a24d29')
}
const map = layers(
  line('M-20 -7H20M-20 7H20M-15 -7V7M15 -7V7', '#b3834b'),
  (c) => oval(c, 0, 0, 19, 6, '#407d7d', 0.8),
  plant(planet, 7)
)
export const planetaryAtlas: Design = {
  charge: layers(plant(compass, 29), orbit(planet, 3, 33, 8, 0.65, 0.55)),
  release: layers(plant(map, 22), spiral(planet, 8, 3, 11)),
  circle: layers(orbit(compass, 8, 36, 7, -0.12), plant(planet, 23)),
  middle: layers(plant(planet, 31), orbit(compass, 3, 37, 10, 0.6, 0.43)),
  combo: layers(dual(planet, planet, 20, 18, 12, true), plant(compass, 11)),
  wheel: (c, f) => {
    put(c, f, compass, -9, 0, 20, f.a)
    for (let i = 1; i < 4; i++) oval(c, -9, 0, 18 + i * 6, 12 + i * 3, '#ac874b')
    put(c, f, planet, -9 + 36 * cos(f.a), 21 * sin(f.a), 11)
  },
  flick: streak(planet, '#b69041', 2, 31, 14),
  stroke: layers(plant(compass, 10, -9), plant(planet, 8, 9)),
  arrival: flight(planet, 4, 15, -16),
  departure: flight(map, 4, 11, 11, true),
  dwell: layers(plant(compass, 19), orbit(planet, 1, 27, 9, 0.52, 0.76)),
  selection: map
}

const stars = [
  [
    [-9, 5],
    [-6, -5],
    [1, -2],
    [5, -9],
    [8, 6]
  ],
  [
    [-9, -6],
    [-4, 3],
    [1, 2],
    [7, -3],
    [3, 8]
  ],
  [
    [-8, 7],
    [-1, -6],
    [6, -2],
    [-2, 2],
    [9, 6]
  ],
  [
    [-9, 1],
    [-2, 7],
    [3, -9],
    [8, -4]
  ]
]
const sign: Shape = (c, f) => {
  const points = stars[f.i % stars.length]
  c.rotate((Math.floor(f.i / 4) * PI) / 5)
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  trace(c, '#e2b85a', 0.9)
  for (const [x, y] of points) glint(c, x, y, 2.7 + cos(f.a + x), '#fff3ba')
}
const dial: Shape = (c, f) => {
  oval(c, 0, 0, 10, 10, '#d3a54e', 0.6)
  oval(c, 0, 0, 7, 7, '#56d3bc', 0.7)
  c.rotate(f.a * 0.24)
  for (let i = 0; i < 12; i++) {
    c.rotate(PI / 6)
    stroke(c, '#f9d46f', 0.68, 'M0 -10V-7')
  }
  stroke(c, '#ffeba8', 0.9, 'M0 0V-9')
}
export const zodiacCosmos: Design = {
  charge: layers(plant(dial, 30), plant(sign, 13)),
  release: layers(spiral(sign, 12, 2.4, 8), ripple('#68bfad', 45, 2)),
  circle: layers(plant(dial, 43), orbit(sign, 12, 35, 6, 0.24)),
  middle: layers(plant(sign, 27), orbit(dial, 4, 33, 10, -0.33)),
  combo: layers(row(sign, 5, 10, -35), dual(dial, dial, 13, 18, 18, true)),
  wheel: (c, f) => {
    put(c, f, dial, 0, 20, 30, f.a * 0.4)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6 + f.a * 0.64
      put(c, f, sign, cos(a) * 36, 20 + sin(a) * 36, 8, a, i)
    }
  },
  flick: streak(sign, '#6fe9c4', 1.6, 18),
  stroke: layers(plant(dial, 10), plant(sign, 5)),
  arrival: flight(sign, 6, 11, 10),
  departure: flight(dial, 3, 19, -21, true),
  dwell: layers(plant(sign, 16), orbit(sign, 3, 28, 8, 0.21)),
  selection: (c, f) => {
    stroke(c, '#68bfad', 0.8, 'M-20 0L-10 -3M10 4L20 0')
    put(c, f, sign, 0, 0, 12, 0, f.i % 12, 8)
  }
}

const shuttle = layers(
  icon('M-9 0L-10 -7L-4 -3L-2 -6L8 -3L11 0L8 3L-2 6L-4 3L-10 7Z', '#d1e8ff', '#7185df'),
  (c) => dot(c, 4, 0, 2.4, '#2165a7'),
  icon('M-7 -2L-16 0L-7 2Z', '#6ee7fa')
)
const port = layers(
  icon('M-10 -5H-4V5H-10ZM4 -5H10V5H4Z', '#3b5097', '#82d9ff'),
  line('M-7 -5V5M7 -5V5M-9 0H9M0 0V-8', '#fff', 0.8),
  (c) => dot(c, 0, 0, 3, '#99acef')
)
const route = line('M-20 5Q0 -8 20 5M-20 8Q0 -5 20 8', '#77d9ff', 1)
export const nightOrbit: Design = {
  charge: layers(plant(port, 22), orbit(shuttle, 2, 36, 10, 0.7, 0.64)),
  release: projectile(shuttle, '#70cefb', 6, -26, 15),
  circle: layers(
    (c) => oval(c, 0, 0, 39, 31, '#abcdff'),
    orbit(shuttle, 1, 39, 11, 1.1, 0.8),
    plant(port, 14, 0, 0, 0.27)
  ),
  middle: layers(plant(route, 23), dual(port, shuttle, 16, 9, -16)),
  combo: layers(flight(shuttle, 7, 13, -20), spiral(port, 5, 2, 8)),
  wheel: layers(drift(port, 5, 7, 12, -0.45), drift(shuttle, 3, 10, 17, 0)),
  flick: streak(shuttle, '#8fb9ff', 4, 2, 16),
  stroke: layers(route, plant(port, 7)),
  arrival: flight(shuttle, 2, 16, -26),
  departure: flight(shuttle, 5, 11, 4, true, PI),
  dwell: layers(plant(port, 16), orbit(shuttle, 1, 24, 7, -0.68)),
  selection: layers(route, (c, f) => put(c, f, shuttle, 7 * sin(f.a), -2, 8))
}

const galaxy: Shape = (c, f) => {
  wash(c, 0, 0, 10, '#b47bed')
  for (let arm = 0; arm < 3; arm++) {
    c.rotate(turn / 3)
    for (let j = 0; j < 24; j++) {
      const r = 1 + j * 0.4
      const a = j * 0.19 - f.a * 0.7
      dot(c, cos(a) * r, sin(a) * r, 0.8 - j * 0.019, arm === 1 ? '#7ee9ff' : '#f1b4ff')
    }
  }
  glint(c, 0, 0, 4, '#fff6d4')
}
const dust: Shape = (c, f) => {
  for (let i = 0; i < 18; i++) {
    const y = sin(i * 0.45 + f.a) * 5
    dot(c, i - 9, y, 0.4 + (i % 3) * 0.4, i % 2 ? '#91f3ff' : '#e08cfd')
  }
}
export const spiralGalaxy: Design = {
  charge: layers(spiral(dust, 12, 5, 9, true), plant(galaxy, 23)),
  release: layers(spiral(galaxy, 7, 4.5, 14), spiral(dust, 18, -3, 7)),
  circle: layers(plant(galaxy, 34), orbit(dust, 11, 37, 12, -0.5)),
  middle: dual(galaxy, galaxy, 25, 2, 21, true),
  combo: layers(orbit(galaxy, 4, 25, 16, 0.77), plant(dust, 15)),
  wheel: (c, f) => {
    put(c, f, galaxy, 0, 0, 36, -0.3, 0, 25 + 10 * sin(f.a))
    put(c, f, galaxy, 27 * cos(f.a), 19 * sin(f.a), 11)
  },
  flick: streak(galaxy, '#d5a4ff', 6, -16, 15),
  stroke: (c, f) => put(c, f, galaxy, 0, 0, 14, f.i, f.i, 8),
  arrival: flight(dust, 10, 14, -15),
  departure: spiral(galaxy, 7, -3.8, 12, true),
  dwell: plant(galaxy, 32),
  selection: layers(plant(dust, 10, -10), plant(dust, 10, 10), plant(galaxy, 8))
}

const comet: Shape = (c, f) => {
  fill(c, '#a89cffaa', 'M-13 -5L6 -2L6 3L-8 4L-2 0Z')
  stroke(c, '#ffc4e4', 0.9, 'M-10 -3L5 0L-10 2')
  wash(c, 5, 0, 6, '#ffa6d9')
  glint(c, 5, 0, 4 + sin(f.a * 2), '#fff')
}
const wish = layers(
  icon('M0 -10L3 -3L10 -3L5 2L6 9L0 5L-6 9L-4 2L-10 -3L-3 -3Z', '#ffd6bb', '#ff92c4'),
  (c) => glint(c, 0, 0, 6, '#fff')
)
export const spiralNight: Design = {
  charge: layers(spiral(comet, 9, -4, 10, true), plant(wish, 14)),
  release: layers(flight(comet, 11, 14, 16), spiral(wish, 7, 1, 9)),
  circle: layers(orbit(comet, 7, 32, 14, 0.94), plant(wish, 19, 0, 0, -0.36)),
  middle: layers(plant(wish, 28), drift(comet, 11, 10, 0, 0, 24)),
  combo: layers(spiral(wish, 16, 2.3, 9), row(comet, 5, 10, -34)),
  wheel: drift(comet, 17, 10, 1, 0, -20),
  flick: streak(wish, '#e5aefc', 5, -4, 14),
  stroke: (c, f) => put(c, f, comet, 0, 0, 15, 0.18 * cos(f.a)),
  arrival: flight(comet, 8, 16, -5),
  departure: flight(wish, 7, 10, 24, true),
  dwell: layers(plant(wish, 16), orbit(comet, 3, 27, 9, 0.44, 0.5)),
  selection: (c, f) => {
    put(c, f, comet, -10, 2, 9, -0.43)
    put(c, f, comet, 8, -3, 12, -0.43)
  }
}

const sun: Shape = (c, f) => {
  wash(c, 0, 0, 13, '#fa6a1d')
  dot(c, 0, 0, 7, '#ed5316')
  oval(c, 0, 0, 7, 7, '#ffe57e', 1.2)
  for (let i = 0; i < 9; i++) {
    c.rotate(turn / 9)
    const height = 9 + 2 * cos(f.a * 2 + i)
    stroke(c, '#ff9338', 1, 'M-1 -7Q-2 ' + -height + ' 2 -7')
  }
}
const flare = icon('M-10 9Q0 -16 10 5Q1 -6 -10 9', '#ffb951', '#ff6735')
const corona: Shape = (c, f) => {
  fill(c, '#c74525aa', 'M-20 10Q0 -5 20 10Z')
  stroke(c, '#ffdc82', 1.8, 'M-20 10Q0 -5 20 10')
  put(c, f, flare, 0, 1, 15, sin(f.a + f.i) * 0.21)
}
export const celestialPlanet: Design = {
  charge: layers(plant(sun, 22), orbit(flare, 7, 28, 10, -0.52)),
  release: layers(plant(sun, 27), spiral(flare, 17, 1.2, 12)),
  circle: layers(orbit(flare, 12, 34, 11, 0.66), ripple('#f5652e', 26, 2)),
  middle: layers(plant(sun, 32, 0, -6), plant(corona, 23, 0, 24)),
  combo: layers(dual(sun, sun, 20, 0, 12, true), fan(flare, 7, 19, 3.5, 0)),
  wheel: layers(
    (c, f) => put(c, f, sun, -16, 0, 26 + sin(f.a) * 4),
    drift(flare, 8, 9, 4, 0.65, 16)
  ),
  flick: streak(sun, '#ff791f', 10, 18, 10),
  stroke: layers(line('M-20 0H20', '#d45a26', 3), plant(sun, 10)),
  arrival: flight(sun, 2, 20, -26),
  departure: flight(flare, 9, 16, 13, true),
  dwell: layers(plant(sun, 21), ripple('#ffd686', 10, 3)),
  selection: corona
}
