import type { Pen } from '../arcs/ink'
import {
  PI,
  tau,
  range,
  ease,
  smooth,
  windowed,
  rnd,
  polar,
  deep,
  ink,
  red,
  ruby,
  gold,
  hot,
  silk,
  white,
  type painter
} from './ink'

type Art = ReturnType<typeof painter>

function drawCompression(art: Art, t: number) {
  const { at, end, lance, vapor, wave, light } = art
  const pull = ease(t / 0.26)
  at(0, 0, 0, 1, 1 - smooth(range(t, 0.28, 0.47)))
  for (let i = 0; i < 62; i++) {
    const angle = i * 2.4 + pull * 0.6
    const phase = (rnd(i * 13) + t * 4) % 1
    const r = 28 + (1 - phase) ** 2 * (565 + rnd(i) * 238)
    lance(...polar(angle, r), angle + PI - 0.14, r * 0.5, 1 + 7 * phase, i % 3 ? silk : red)
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i * tau) / 6 + pull * 1.2
    const r = 410 - pull * 284
    vapor(...polar(angle, r), angle + 2.4, 0.47 + r / 512, pull, 0.84)
  }
  wave(44 + (1 - pull) * 335, 0.83, pull, 10, white)
  light(0, 0, 92 + pull * 210, '#ff3015')
  end()
}

function harden(c: Pen, art: Art, t: number, width: number) {
  const { at, end, shape, fill, punch, lance, wave, vapor, arcBolt, light } = art
  const swell = smooth(range(t, 0.1, 0.38))
  const snap = ease(range(t, 0.41, 0.5))
  const pressure = smooth(range(t, 0.125, 0.428))
  const pulse = Math.sin(pressure * 2 * PI) ** 2
  const height = 69 + 97 * swell + 13 * pulse
  const reach = 108 + 104 * swell - 74 * pressure - 25 * pulse + 260 * snap
  at(reach, 28 - 77 * swell, -0.32, 1, windowed(t, 0.065, 0.145, 0.444, 0.505))
  const arm = new Path2D()
  arm.moveTo(-width, -height * 0.63)
  arm.bezierCurveTo(-504, -height * 1.18, -338, -height * 1.34, -144, -height * 0.36)
  arm.lineTo(-144, height * 0.7)
  arm.bezierCurveTo(-337, height * 1.53, -505, height * 1.43, -width, height * 0.87)
  arm.closePath()
  const lacquer = c.createLinearGradient(0, -height, 0, height * 1.2)
  lacquer.addColorStop(0, red)
  lacquer.addColorStop(0.09, '#5d071b')
  lacquer.addColorStop(0.29, '#110912')
  lacquer.addColorStop(0.76, deep)
  lacquer.addColorStop(1, ruby)
  shape(arm, lacquer, red, 5)
  c.save()
  c.clip(arm)
  const front = -556 + 403 * pressure
  fill(front, -height * 1.5, 780, 3 * height, '#b43a24')
  for (let i = 0; i < 5; i++) {
    at(front + (i % 2) * 62, (i - 2) * height * 0.44, -0.1, 0.8 + 0.38 * swell)
    shape(
      'M-153 -39 C-108 -56 -43 -7 15 -40 Q4 -13 -45 -10 C12 26 70 -53 111 -18 C156 16 92 44 77 17 Q72 3 91 -1 Q81 14 102 12 C124 4 98 -25 63 1 C26 31 0 60 -161 40Z',
      ink,
      red,
      3
    )
    end()
  }
  for (let j = 0; j < 40; j++) {
    const y = (rnd(j * 17) - 0.48) * height * 2.42
    lance(
      -800 + rnd(j + 1) * 560,
      y,
      -y * 0.0014,
      43 + rnd(j) * 258,
      2 + 8 * rnd(j * 41),
      j % 3 ? ruby : hot
    )
  }
  c.restore()
  punch(0, 0, 0.045, 1.03 + 1.19 * swell + snap * 1.18, snap)
  for (let i = 0; i < 4; i++) {
    const clampAt = range(t, 0.14 + i * 0.055, 0.23 + i * 0.055)
    at(-272 - i * 49 - 379 * (1 - clampAt), 18, -0.12, 1, clampAt)
    wave(height * (0.97 + i * 0.07), 0.28, PI * 0.5, 14, i % 2 ? red : silk)
    end()
  }
  if (pressure > 0.5) {
    for (let i = 0; i < 5; i++) {
      const angle = (i * tau) / 5 + 0.51
      at(...polar(angle, 172), angle, 1, (pressure - 0.5) * 2)
      arcBolt(0, 197 + 97 * rnd(i), 8, i + Math.floor(t * 16))
      end()
    }
    light(-111, -108, 70, '#ff3715', pressure)
  }
  vapor(-458, -height, -0.15, 1.34, t * 3, swell)
  vapor(-251, height, 0.23, 1.12, t * 2, swell, -1)
  end()
}

const impacts = [0.63, 0.808, 0.917]

// The steam rises independently of the landings. Successive arcs lose height and flight time.
function lift(t: number) {
  const [first, second, third] = impacts
  if (t < first) return 191 * (1 - range(t, 0.475, first) ** 2)
  const phase = t < second ? range(t, first, second) : range(t, second, third)
  return 4 * phase * (1 - phase) * (t < second ? 106 : 39)
}

function land(art: Art, t: number) {
  const { at, end, wave, burst, vapor, lance } = art
  for (let i = 0; i < impacts.length; i++) {
    const u = (t - impacts[i]) / 0.23
    if (u < 0 || u >= 1) continue
    const speed = ease(u)
    at(0, 237, 0, 1 - i * 0.17, 1 - u)
    wave(52 + 590 * speed, 0.143, -0.028, 25 * (1 - u), white)
    for (const side of [-1, 1]) {
      at(0, 0, 0, side, 1, 1)
      burst(u, 427, 44, 17 + i, -0.34, 0.68)
      lance(0, 0, -0.02, 705, 14 * (1 - speed), gold)
      vapor(49 + 252 * speed, -24 - 54 * u, -0.14, 1.6, u)
      end()
    }
    end()
  }
}

function emblem(c: Pen, art: Art, t: number) {
  const { at, end, oval, shape, crescent, vapor, brush, word } = art
  const rise = ease(range(t, 0.452, 0.557))
  const y = 42 - lift(t)
  at(0, y, -0.07, 0.42 + 0.58 * rise, windowed(t, 0.45, 0.51, 0.916, 0.996))
  oval(0, 0, 199, 196, ink, red, 5)
  for (let i = 0; i < 4; i++) {
    at(0, 0, (i * PI) / 2 + 0.74 * t)
    shape(
      'M-52 -182 C15 -212 75 -116 170 -209 Q156 -153 63 -138 Q179 -127 231 -188 C201 -100 89 -56 3 -123Z',
      deep,
      ruby,
      4
    )
    crescent(211, 1, -1.83, 1.3, 12, red, i)
    crescent(222, 1, -1.75, 0.86, 3, hot)
    end()
  }
  for (const side of [-1, 1]) {
    at(0, 0, 0, side, 1, 1)
    const exhaust = Math.sin(t * 27) * 15
    vapor(131, 115, -1.05, 1.45, t, 1, -1)
    vapor(276, -102 + exhaust, -0.42, 1.31, t)
    vapor(113, 142, -0.23, 1.51, t)
    end()
  }
  word('四档', 0, -27, 192, 1, -0.044)
  brush(-142, 107, -0.02, 289, 39, ruby)
  c.font = 'italic 900 23px Arial, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = white
  c.fillText('G E A R   F O U R T H', 0, 102)
  end()
}

export function transformation(c: Pen, art: Art, t: number, width: number, height: number) {
  const { at, end, fill, light, rays, strike, steamRing, burst } = art
  at(0, 0, 0, 1, windowed(t, 0, 0.11, 0.89, 1))
  fill(-width, -height, width * 2, height * 2, '#0c040bd9')
  light(0, 0, 578, '#d91610', 0.5 + 0.28 * Math.sin(t * PI))
  rays(1 - t, 571, 117, 42, 0.88)
  if (t < 0.47) drawCompression(art, t)
  if (t > 0.065 && t < 0.505) harden(c, art, t, width + 550)
  if (t > 0.433) {
    const release = range(t, 0.433, 0.79)
    strike(release, 601, 1.36, 77)
    steamRing(release, 134 + 431 * ease(release), 1 - release, 9)
    burst(range(t, 0.442, 1), 760, 124, 17)
    land(art, t)
    emblem(c, art, t)
  }
  end()
}
