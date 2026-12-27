import { oval, cos, sin, PI, put, layers, icon, line, plant, orbit, row, flight, dual, projectile, type Design, type Shape } from './motion'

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
  flick: projectile(plane, '#6ea4d9', 2, -22, 14),
  stroke: layers(line('M-20 0H-13M-9 0H-4M10 0H16', '#4473ab', 2), plant(plane, 9)),
  arrival: flight(plane, 2, 20, 12),
  departure: flight(plane, 4, 14, -24, true, PI),
  dwell: dual(post, plane, 15, 14, 15),
  selection: layers(stamps, (c, f) => put(c, f, f.i % 2 ? plane : post, 0, 0, 6.3))
}
