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

const pine: Shape = (c, f) => {
  c.rotate(0.08 * sin(f.a + f.i))
  stroke(c, '#5c3f2d', 1.5, 'M-1 10L0 -7M0 1L-6 -3M0 4L5 -1')
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(0, 3 - 4.8 * i)
    c.scale(1 - i * 0.21, 0.7)
    fill(c, i % 2 ? '#418272' : '#205343', 'M0 -7L-10 4L-5 3L-8 6L0 2L9 6L6 3L10 4Z')
    c.restore()
  }
}
const moon: Shape = (c, f) => {
  wash(c, 0, 0, 12, '#efc655')
  dot(c, 0, 0, 7.6, '#f4c469')
  oval(c, 0, 0, 7.4, 7.4, '#b88538', 0.7)
  stroke(c, '#fff3c4', 1, 'M-6 -1Q-5 -6 1 -6')
  glint(c, 5, -4, 3 + sin(f.a), '#fff6cc')
}
const ridge: Shape = (c, f) => {
  fill(c, '#69917e74', 'M-20 6L-13 -2L-9 0L-3 -6L5 3L13 -4L20 6V10H-20Z')
  fill(c, '#225e52a1', 'M-20 9L-8 1L-3 5L3 2L14 7L20 9V10H-20Z')
  put(c, f, pine, -10, 3, 7 * ease(f.t))
  put(c, f, pine, 9, 0, 9 * ease(f.t))
}
const mist = layers(
  line('M-20 0Q0 -8 20 0Q7 -2 -2 3T-20 3', '#649f93', 1.4),
  line('M-13 7Q2 3 16 6', '#d0a157')
)
export const pineInk: Design = {
  charge: layers(row(pine, 5, 14, 37), plant(moon, 15, 0, -20)),
  release: layers(plant(ridge, 22), drift(mist, 5, 9, 8, 0)),
  circle: layers(orbit(pine, 11, 32, 11, 0.19), plant(moon, 17)),
  middle: layers(plant(moon, 26, 8, -19), plant(ridge, 24, 0, 15), plant(mist, 18, 0, 21)),
  combo: layers(row(pine, 8, 21, 42, 1.7), flight(moon, 1, 12, -26)),
  wheel: layers(
    (c, f) => {
      put(c, f, ridge, 10 * sin(f.a * 0.25), 6, 18)
      put(c, f, moon, -8, -10, 12)
    },
    drift(mist, 6, 9, 7, 0, 3)
  ),
  flick: streak(moon, '#24554bbd', 6, 12),
  stroke: layers(mist, plant(pine, 11)),
  arrival: row(pine, 6, 20, 36, 2.2),
  departure: flight(mist, 4, 14, 10, true),
  dwell: layers(plant(moon, 17, 10, -10), plant(pine, 19, -7, 5), ripple('#418e7e', 5, 2)),
  selection: ridge
}

const petal = layers(
  icon('M0 10Q-13 -3 -4 -9L0 -6L4 -10Q13 -4 0 10', '#f9abc5', '#b44d71'),
  line('M0 8L-2 0', '#fff0d7')
)
const sakura: Shape = (c, f) => {
  for (let i = 0; i < 5; i++) {
    c.rotate(turn / 5)
    put(c, f, petal, 0, -5, 5 + 0.7 * sin(f.a + i))
  }
  dot(c, 0, 0, 2.4, '#be4561')
  dot(c, 0, 0, 1.2, '#ffe68d')
}
const twig = layers(
  line('M-20 6L-8 2L4 3L12 -2L20 6M-8 2L-11 -6M-8 2L-1 -4', '#774332', 1.6),
  plant(sakura, 5, -10, -4),
  plant(sakura, 8, 9, 0)
)
export const sakuraBreeze: Design = {
  charge: layers(spiral(petal, 14, 3, 6, true), plant(sakura, 18, 0, 0, 0.18)),
  release: spiral(petal, 28, -1.9, 9),
  circle: layers(orbit(sakura, 8, 34, 10, 0.34), spiral(petal, 12, 3, 6, true)),
  middle: layers(plant(twig, 23, 0, -8), drift(petal, 13, 6, 16, 0.84, 23)),
  combo: layers(dual(sakura, sakura, 19, 16, 12), spiral(petal, 11, 1.2, 9)),
  wheel: drift(petal, 20, 7, 17, 1.1, -14),
  flick: flock(petal, 12, 11, -17),
  stroke: layers(plant(petal, 6, -10, -4, -1), plant(sakura, 10, 6, 3)),
  arrival: flight(sakura, 6, 12, -8),
  departure: flight(petal, 11, 9, 18, true),
  dwell: layers(plant(twig, 15), plant(petal, 6, 6, 16, 0.4)),
  selection: twig
}

const silkFan: Shape = (c, f) => {
  c.translate(0, 6)
  const open = 0.75 + 0.4 * sin(f.a)
  for (let i = -6; i <= 6; i++) {
    c.save()
    c.rotate(i * 0.17 * open)
    fill(c, i % 2 ? '#df745d' : '#f6b887', 'M0 0L-1.7 -14H1.7Z')
    stroke(c, '#954d34', 0.45, 'M0 1V-10')
    c.restore()
  }
  dot(c, 0, 0, 1.6, '#814121')
}
const lantern = layers(
  icon('M-4 -8Q-12 0 -4 8H4Q12 0 4 -8Z', '#d9614b', '#8d4730'),
  line('M-4 -7H4M-4 7H4M0 7V11', '#643024', 1.6),
  line('M0 -6V6M-5 -1H5M-4 2H4', '#ffcf73')
)
export const moonlitSakura: Design = {
  charge: layers(plant(moon, 20, 0, -14), plant(silkFan, 26, 0, 10)),
  release: fan(lantern, 8, 23, 3.5),
  circle: layers(orbit(silkFan, 7, 31, 12, -0.32), plant(moon, 15)),
  middle: layers(plant(silkFan, 35), row(lantern, 5, 8, -28)),
  combo: dual(silkFan, silkFan, 22, 18, -20, true),
  wheel: (c, f) => {
    stroke(c, '#a97546', 1, 'M-42 -21Q0 8 42 -21')
    for (let i = -2; i <= 2; i++) {
      const a = 0.42 * sin(f.a + i)
      put(c, f, lantern, i * 16 + 8 * sin(a), 6 - i * i * 3, 10, -a)
    }
  },
  flick: streak(silkFan, '#c54f62', 9, -26, 14),
  stroke: (c, f) => put(c, f, silkFan, 0, 0, 13, (f.i % 2) * PI),
  arrival: row(lantern, 6, 12, -40, 2),
  departure: flight(silkFan, 3, 11, -20, true),
  dwell: layers(plant(moon, 15, 7, -7), plant(lantern, 15, -11, 4)),
  selection: layers(
    line('M-20 -7Q0 -1 20 -7', '#b56a35'),
    plant(lantern, 6, -9),
    plant(silkFan, 9, 7, 1)
  )
}

const letter: Shape = (c, f) => {
  const flap = -7 + cos(f.a) * 6
  fill(c, '#fff2ce', 'M-10 -6H10V7H-10Z')
  stroke(c, '#b94d54', 1, 'M-10 -6H10V7H-10ZM-10 7L0 -2L10 7')
  fill(c, '#ef9492', 'M-10 -6L0 ' + flap + 'L10 -6Z')
  dot(c, 0, flap, 2, '#ab263d')
}
const moth: Shape = (c, f) => {
  c.scale(0.58 + 0.4 * cos(f.a * 3 + f.i), 1)
  for (const side of [-1, 1]) {
    c.scale(side, 1)
    fill(c, '#dc6271', 'M0 0Q-16 -18 -8 -1Q-6 8 0 4Z')
    dot(c, -6, -3, 2, '#ffca82')
  }
  stroke(c, '#72302a', 1.4, 'M0 -4V6')
}
const wax = layers(
  (c) => dot(c, 0, 0, 9, '#b82c46'),
  (c) => oval(c, 0, 0, 7, 7, '#efc574'),
  plant(moth, 6)
)
export const begoniaLetter: Design = {
  charge: layers(plant(letter, 30), flight(moth, 3, 8, -20)),
  release: layers(plant(letter, 20, 0, 18), spiral(moth, 10, 1.8, 11)),
  circle: layers(orbit(moth, 8, 32, 10, 0.46, 0.85, true), plant(wax, 16)),
  middle: layers(plant(letter, 34), plant(wax, 12, 0, 7)),
  combo: layers(row(letter, 4, 11, 37), fan(moth, 4, 16, 2.3, 4)),
  wheel: layers(drift(moth, 7, 8, 11, 0, -18), (c, f) =>
    put(c, f, letter, 0, 0, 16, 0.36 * sin(f.a))
  ),
  flick: streak(letter, '#c94365', 3, 22, 13),
  stroke: layers(plant(wax, 9, -7), plant(moth, 8, 8, -5)),
  arrival: flight(moth, 5, 16, 17),
  departure: flight(letter, 5, 11, -14, true),
  dwell: layers(plant(letter, 14, -8, 6), plant(moth, 12, 8, -8)),
  selection: layers(line('M-20 -6L0 7L20 -6', '#c44a67', 1.4), plant(wax, 7))
}

const quill = layers(
  icon('M-8 8Q-7 -11 9 -10L6 -3L3 -2L6 -2Q-2 7 -8 8', '#aa72dc', '#ffe4f6'),
  line('M-10 11L6 -7', '#ffeab7', 1.3)
)
const page = layers(
  icon('M-7 -9L5 -9L8 -6V9H-7Z', '#623f83', '#fcc7ef'),
  line('M-4 -4H4M-4 0H5M-4 4H1', '#e9d6ff')
)
const script = line('M-20 5Q-9 8 -6 -3C-5 -12 -13 -5 -9 1Q-6 9 1 2T4 5Q11 8 20 5', '#edb5ff', 1.8)
export const violetDiary: Design = {
  charge: layers(plant(page, 22), plant(quill, 16, 13, -10, 0.16)),
  release: layers(plant(script, 20), flight(quill, 1, 13, 6)),
  circle: layers(orbit(quill, 10, 32, 11, -0.43), plant(page, 15)),
  middle: layers(dual(page, page, 20, 16, 6), plant(quill, 15, 19, -13)),
  combo: fan(page, 6, 24, 3.4),
  wheel: drift(page, 11, 8, 7, -0.55, 22),
  flick: streak(quill, '#d790fc', 3, -9, 17),
  stroke: layers(script, plant(quill, 9, 4, -5)),
  arrival: flight(quill, 3, 18, 16),
  departure: flight(page, 6, 9, -24, true),
  dwell: layers(plant(quill, 21), plant(script, 12, -3, 15)),
  selection: layers(script, (c, f) => glint(c, 12 * sin(f.a), 4, 4, '#ffe0ab'))
}

const mask = layers(
  icon('M-10 -6Q0 -2 10 -6Q9 6 0 9Q-9 6 -10 -6', '#f5bc54', '#ffecb2'),
  line('M-7 -1L-3 0M7 -1L3 0M-4 3Q0 7 4 3', '#512242', 1.6)
)
const drape = layers(
  icon('M-10 -10H10Q10 2 1 5L5 10H-10Z', '#a52442', '#ffb543'),
  line('M-7 -10Q-8 2 0 5M0 -10Q2 -1 0 5M-4 4H3', '#fc8d5b')
)
const curtain: Shape = (c, f) => {
  const gap = 21 * ease(f.t * 2)
  put(c, f, mask, 0, 0, gap)
  put(c, f, drape, -17 - gap, 0, 18, 0, 0, 30)
  put(c, f, drape, 17 + gap, 0, -18, 0, 1, 30)
}
export const grandTheatre: Design = {
  charge: dual(drape, drape, 21, 20, -11),
  release: curtain,
  circle: layers(orbit(mask, 9, 34, 9, 0.21), plant(drape, 15)),
  middle: layers(fan(drape, 9, 26, 3.8), plant(mask, 24)),
  combo: layers(row(mask, 5, 12, 32), ripple('#fcc54b', 30, 3)),
  wheel: (c, f) => {
    const gap = 0.5 + 0.46 * cos(f.a)
    curtain(c, { ...f, t: gap / 2 })
  },
  flick: flock(drape, 4, 19, -13),
  stroke: layers(line('M-18 5Q0 -8 18 5', '#fdd77d', 2), plant(mask, 10)),
  arrival: flight(mask, 4, 16, 19),
  departure: flight(drape, 5, 19, 6, true),
  dwell: layers(plant(mask, 21), orbit(mask, 3, 28, 6, 0.4, 0.5, true)),
  selection: layers(
    plant(drape, 9, -11),
    (c, f) => put(c, f, drape, 11, 0, -9, 0, 0, 9),
    plant(mask, 7)
  )
}
