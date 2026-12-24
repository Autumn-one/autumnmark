import {
  dot,
  fill,
  oval,
  stroke,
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

const ball: Shape = (c, f) => {
  c.rotate(f.a * 1.6)
  dot(c, 0, 0, 9, '#e37833')
  oval(c, 0, 0, 9, 9, '#643a29')
  stroke(c, '#643a29', 1, 'M-9 0H9M0 -9V9M-6 -6Q0 0 -6 6M6 -6Q0 0 6 6')
}
const hoop = layers(
  line('M-9 -3L-5 9H5L9 -3M-8 -2L4 9M8 -2L-4 9M-4 -3L5 5M4 -3L-5 5', '#39969d'),
  (c) => oval(c, 0, -4, 10, 2, '#d64629', 2)
)
const shot: Shape = (c, f) => {
  const p = Math.min(1, f.t * 1.35)
  put(c, f, hoop, 27, 10, 16)
  put(c, f, ball, 65 * (1 - (1 - p) ** 1.5) - 38, 20 - sin(PI * p) * 49, 10)
}
const track = line('M-20 6H20M-20 -7H20M-8 6L1 -7M1 6L10 -7', '#549b81', 1.2)
export const shonanSummer: Design = {
  charge: (c, f) => put(c, f, ball, 0, 13 - 32 * Math.abs(sin(f.a * 2)), 14),
  release: shot,
  circle: layers(orbit(ball, 5, 35, 9, 0.86), plant(hoop, 18)),
  middle: layers(plant(track, 23, 0, 25), shot),
  combo: layers(spiral(ball, 10, 2.5, 11), plant(hoop, 19)),
  wheel: (c, f) => {
    const p = (f.a / PI) % 1
    const h = 25 * Math.abs(sin(f.a))
    put(c, f, track, 0, 18, 19)
    put(c, f, ball, 62 * p - 31, 4 - h, 11, f.a, 0, 9 + h * 0.12)
    oval(c, 62 * p - 31, 14, 8 - h * 0.16, 1, '#894421')
  },
  flick: streak(ball, '#e6ac2d', 3, -32, 10),
  stroke: layers(track, plant(ball, 9)),
  arrival: flight(ball, 4, 14, -28),
  departure: flight(hoop, 3, 14, 12, true),
  dwell: layers(plant(ball, 12, 0, -8), plant(hoop, 18, 0, 12)),
  selection: layers(track, (c, f) => put(c, f, ball, 8 * sin(f.a), 0, 8))
}

const wing: Shape = (c, f) => {
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side * (0.64 + 0.33 * cos(f.a * 3 + f.i)), 1)
    fill(c, '#2288e8', 'M1 5V-3H4V-6H7V-9H11V0H8V3H5V6Z')
    fill(c, '#8ce9ff', 'M3 1V-2H7V-5H9V0H6V2Z')
    c.restore()
  }
  fill(c, '#e28c19', 'M-2 -4H2V8H-2Z')
}
const pixelStar = icon(
  'M-2 -9H2V-4H5V-2H9V2H5V4H2V9H-2V4H-5V2H-9V-2H-5V-4H-2Z',
  '#ffc428',
  '#b86b13'
)
const cloud = layers(
  icon('M-10 5V-1H-6V-5H-3V-8H3V-4H6V-1H10V5Z', '#f5ffff', '#47b2df'),
  line('M-8 3H7', '#b7d9fa', 2)
)
const platform: Shape = (c, f) => {
  fill(c, '#317bd2', 'M-20 10V6H-14V2H-8V5H4V8H13V3H20V10Z')
  put(c, f, f.i % 3 === 0 ? wing : pixelStar, -2, -2 - Math.round(2 * cos(f.a)), 6)
}
export const augustStory: Design = {
  charge: layers(plant(wing, 23), row(pixelStar, 4, 7, -40)),
  release: layers(spiral(pixelStar, 13, 1, 8), flight(wing, 1, 18, -28)),
  circle: layers(orbit(pixelStar, 9, 32, 7, 0.32), plant(wing, 20)),
  middle: layers(row(cloud, 5, 13, -36), plant(platform, 22, 0, 15)),
  combo: layers(plant(pixelStar, 25), orbit(wing, 4, 30, 10, 1.1, 0.65, true)),
  wheel: layers(drift(cloud, 6, 9, 1, 0), drift(pixelStar, 11, 5, 7, 0)),
  flick: streak(wing, '#8ad4ff', 5, -9, 13),
  stroke: layers(platform, plant(cloud, 6, 9, -7)),
  arrival: flight(wing, 3, 16, -20),
  departure: flight(pixelStar, 8, 8, 18, true),
  dwell: layers(plant(cloud, 23, 0, 10), plant(wing, 17, 0, -10)),
  selection: platform
}

const sail: Shape = (c, f) => {
  c.rotate(sin(f.a + f.i) * 0.16)
  fill(c, '#96502b', 'M-10 4H10L5 9H-6Z')
  stroke(c, '#57351f', 1, 'M0 5V-11')
  fill(c, '#fff4cd', 'M-1 -9L-8 2H-1ZM1 -7L8 2H1Z')
  stroke(c, '#b27730', 0.9, 'M-1 -9L-8 2H-1ZM1 -7L8 2H1Z')
  fill(c, '#ea633a', 'M0 -11L7 -9L0 -7Z')
}
const swell = layers(
  icon('M-20 5Q-13 -6 -6 1Q4 8 10 -3Q18 -7 20 5V10H-20Z', '#1ab8cd9e'),
  line('M-20 5Q-13 -6 -6 1Q4 8 10 -3Q18 -7 20 5M-16 8Q-10 3 -4 7T10 5', '#157fae', 1.3)
)
const anchor = layers(
  (c) => oval(c, 0, -7, 3, 3, '#225682', 1.7),
  line('M0 -4V8M-6 -2H6M-9 1Q0 15 9 1M-9 5V1H-5M9 5V1H5', '#225682', 2)
)
export const merryVoyage: Design = {
  charge: layers(plant(anchor, 21), ripple('#1aabc0', 13, 4)),
  release: layers(flight(sail, 1, 26, -18), plant(swell, 24, 0, 14)),
  circle: layers(orbit(swell, 6, 34, 9, 0.36), plant(sail, 23)),
  middle: layers(plant(sail, 30, 0, -9), plant(swell, 23, 0, 13)),
  combo: layers(spiral(anchor, 6, 1.5, 10), dual(sail, sail, 16, 19, 8)),
  wheel: (c, f) => {
    for (let i = 0; i < 4; i++) {
      const p = (i / 4 + f.a * 0.12) % 1
      put(c, f, swell, p * 104 - 52, 9 + 5 * cos(p * 12), 9)
    }
    put(c, f, sail, -10 + 9 * sin(f.a * 0.3), -7 + 5 * sin(f.a), 17)
  },
  flick: streak(sail, '#39b8cf', 4, -8, 15),
  stroke: layers(swell, plant(anchor, 8, -7, -4)),
  arrival: flight(sail, 4, 17, 8),
  departure: flight(anchor, 3, 13, 20, true),
  dwell: layers(plant(sail, 17), ripple('#38a4c2', 8, 3)),
  selection: layers(swell, (c, f) => put(c, f, sail, 7 * cos(f.a), -3, 6))
}

const plane = layers(
  icon('M-10 -7L11 0L-9 8L-5 1Z', '#fffce8', '#386ea4'),
  icon('M-5 1L11 0L-5 5Z', '#629dd8'),
  line('M-5 1L11 0', '#316c9b')
)
const post = layers(
  (c) => oval(c, 0, 0, 9, 9, '#3575b5', 1.2),
  (c) => oval(c, 0, 0, 6, 6, '#3575b5', 0.8),
  line('M-10 -2H10M-10 2H10', '#d75e48', 1.3)
)
const stamps: Shape = (c) => {
  for (let i = -4; i < 4; i++) {
    c.fillStyle = i % 2 ? '#d35f47' : '#326aae'
    c.fillRect(i * 5, 6, 3.5, 3)
    c.fillRect(i * 5, -9, 3.5, 3)
  }
}
export const airmail: Design = {
  charge: layers(plant(stamps, 17, 0, 0, 0.3), plant(post, 18)),
  release: flight(plane, 6, 18, -20),
  circle: layers(orbit(plane, 4, 34, 12, 0.79), plant(post, 17)),
  middle: layers(plant(stamps, 22), plant(plane, 25, 0, 0, -0.09)),
  combo: layers(row(post, 4, 12, -38), projectile(plane, '#a8d7ed', 2, -24)),
  wheel: (c, f) => {
    for (let i = 0; i < 3; i++) {
      const a = f.a * 0.87 - i * 0.61
      const x = sin(a) * 30
      put(c, f, plane, x, cos(a) * 19, 12 - 2 * i, Math.atan2(-19 * sin(a), 30 * cos(a)))
    }
  },
  flick: streak(plane, '#6ea4d9', 2, -22, 14),
  stroke: layers(line('M-20 0H-13M-9 0H-4M10 0H16', '#4473ab', 2), plant(plane, 9)),
  arrival: flight(plane, 2, 20, 12),
  departure: flight(plane, 4, 14, -24, true, PI),
  dwell: dual(post, plane, 15, 14, 15),
  selection: layers(stamps, (c, f) => put(c, f, f.i % 2 ? plane : post, 0, 0, 6.3))
}
