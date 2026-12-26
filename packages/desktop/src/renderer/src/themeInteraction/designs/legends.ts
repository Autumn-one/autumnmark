import {
  dot,
  fill,
  glint,
  oval,
  stroke,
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
import { tengGestures } from '../teng'
import { skull } from '../teng/crowd'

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
  ...tengGestures,
  circle: layers(orbit(bramble, 7, 31, 9, -0.15), plant(eclipse, 18)),
  combo: layers(row(thorn, 8, 16, -45), flight(eclipse, 1, 17, -20)),
  flick: projectile((c, f) => skull(c, 0, 0, 0.09, -0.25, f.i, 0.7, 1), '#e94349', 6, 16, 17),
  stroke: layers(bramble, plant(eclipse, 7)),
  selection: bramble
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
  flick: projectile(lance, '#e19931', 5, -14),
  stroke: layers(plant(scale, 10, -9), plant(scale, 10, 9)),
  arrival: flight(scale, 7, 13, -16),
  departure: flight(lance, 7, 14, 13, true, -PI / 2),
  dwell: layers(orbit(lance, 7, 26, 7, 0.18, 0.6, true), plant(scale, 13)),
  selection: (c, f) => {
    for (let i = 0; i < 4; i++)
      put(c, f, scale, -15 + i * 10, i % 2 ? 3 : -3, 7, 0.16 * sin(f.a + i))
  }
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
  flick: layers(plant(pulse, 22), flight(bell, 1, 8, 0)),
  stroke: layers(pulse, plant(bell, 7, -11, -5)),
  arrival: flight(bell, 4, 14, 12),
  departure: flight(rain, 11, 11, 0, true),
  dwell: layers(plant(bell, 16, 0, -7), ripple('#9dabc2', 6, 3)),
  selection: layers(pulse, (c, f) => glint(c, 17 * sin(f.a), 2, 3, '#fff5ce'))
}
