import { dot, ease, fill, focus, glint, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function blade(c: Pen, color: string) {
  const edge = 'M0 -37L4 -24V12H-4V-24Z'
  fill(c, color, edge)
  stroke(c, '#ffffff', 1, edge)
  stroke(c, '#345575', 1, 'M0 -29V10')
  stroke(c, '#a77642', 3, 'M-10 9L0 14L10 9M0 13V28')
  dot(c, 0, 13, 3, color)
}

function pearl(c: Pen, radius: number, color: string) {
  wash(c, 0, 0, radius * 2.2, color)
  dot(c, 0, 0, radius, '#2e3563')
  dot(c, -0.06 * radius, -0.1 * radius, radius * 0.89, color)
  dot(c, -radius * 0.36, -radius * 0.5, radius * 0.24, '#ffffff')
  oval(c, 0, 0, radius, radius, '#eeedff')
}

export function bloodMoon(c: Pen, f: Frame) {
  const { kind, t, slot } = f
  focus(c, f)
  const open = ease(2.7 * t)
  if (kind === 'scene' && slot === 3) {
    c.translate(-64 + 102 * open, 22 - 39 * open)
    c.rotate(1.16)
    wash(c, 0, -8, 37, '#65ee51')
    blade(c, '#79de7d')
    return
  }
  if (kind === 'scene' && slot === 4) {
    pearl(c, 19 * open, '#b5a7f7')
    for (let i = 0; i < 3; i++) {
      c.rotate(t * 2 + turn / 3)
      oval(c, 0, 0, 38, 18, '#e5caff', 1.5)
    }
    return
  }
  const oldTree = kind === 'scene' && slot === 5
  const r = kind === 'hover' ? 14 : 24
  const y = 12 - open * 24
  wash(c, 0, y, r * 1.8, '#ed322c')
  dot(c, 0, y, r, oldTree ? '#fcaa4d' : '#c42431')
  oval(c, 0, y, r - 2, r - 2, '#ffac7e')
  if (kind === 'hover') return
  if (oldTree) {
    c.translate(-27, 40)
    c.scale(open, open)
    fill(c, '#431b25', 'M-7 0L6 -23L-1 -42L-34 -63L1 -47L19 -80L7 -44L17 -33L39 -47L15 -25L8 0Z')
    stroke(c, '#431b25', 2, 'M-14 -54L-12 -73M12 -62L32 -70L42 -83M23 -35L52 -37')
    return
  }
  if (kind === 'scene' && slot === 2) {
    for (let i = 0; i < 8; i++) {
      c.rotate(turn / 8)
      const distance = 52 - 27 * open
      glint(c, distance, 0, 8, '#ffca91')
      stroke(c, '#fb4537', 2, 'M23 0H58')
    }
    return
  }
  c.translate(0, 28)
  for (let i = -4; i <= 4; i++) {
    const h = ease(3 * t - Math.abs(i) * 0.22) * (16 + Math.cos(i * 3) * 7)
    c.fillStyle = '#471328'
    c.fillRect(i * 8 - 4, -h, 8, h + 3)
    c.fillStyle = '#ff8f5b'
    c.fillRect(i * 8, 3 - h, 2, 4)
  }
  const cut = unit((t - 0.18) * 3)
  c.beginPath()
  for (let i = 0; i <= 20 * cut; i++) c.lineTo(-40 + i * 4, -3 - i * 2 + Math.sin(i * 53) * 4)
  trace(c, '#ff2b23', 4)
  trace(c, '#ffdf9f', 1.2)
}

export function heavenWheel(c: Pen, f: Frame) {
  const { t, kind, slot } = f
  focus(c, f)
  const scene = kind === 'scene'
  const gold = '#c58829'
  const rise = ease(t * 2.8)
  if (scene && slot === 2) {
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(27 * (i - 2), 40 - 60 * ease(t * 2.5 - 0.19 * i))
      wash(c, 0, 0, 24, '#ffc659')
      blade(c, '#ffe58e')
      c.restore()
    }
    return
  }
  if (scene && slot === 5) {
    c.translate(0, -102 + 86 * rise)
    wash(c, 0, 0, 53, '#ffcf42')
    c.rotate(Math.PI)
    const hand = 'M-14 46L-13 22L-28 0Q-30 -9 -22 -5L-13 4L-17 -27Q-15 -34 -10 -29L-5 -5L-6 -37Q-2 -44 2 -37L3 -6L6 -30Q10 -37 13 -29L11 -3L16 -19Q22 -23 22 -15L18 14L12 22L13 46Z'
    fill(c, '#ffde83ab', hand)
    stroke(c, '#c68017', 1.45, hand)
    return
  }
  if (scene && slot === 3) pearl(c, 12 * rise, '#ffca48')
  if (scene && slot === 4) {
    for (const side of [-1, 1]) wash(c, side * (1 - rise) * 76, 0, 38, side < 0 ? '#f44725' : '#f8d34c')
  }
  c.rotate(t * 1.2)
  c.scale(rise, rise)
  for (const r of [21, 28, 32]) oval(c, 0, 0, r, r, gold, 1.3)
  for (let i = 0; i < 12; i++) {
    c.rotate(turn / 12)
    stroke(c, '#a26316', 1.4, 'M0 -21V-30M-3 -32L0 -43L3 -32')
    fill(c, '#ffb929', 'M0 -4L-3 -14L0 -20L3 -14Z')
    glint(c, 0, -30, 5, '#fff9c4')
  }
}

export function soulPearl(c: Pen, f: Frame) {
  const { t, kind, slot } = f
  focus(c, f)
  const scene = kind === 'scene'
  if (scene && slot === 2) {
    c.rotate(0.4)
    for (let i = -3; i <= 3; i++) {
      c.save()
      c.translate(i * 21, 107 * ((t + i * 0.218 + 1) % 1) - 53)
      c.scale(0.72, -0.72)
      blade(c, '#89cfff')
      c.restore()
    }
    return
  }
  const parting = scene && slot === 4
  const distance = scene && slot === 3 ? 53 : parting ? 54 * t : 26 * (1 - ease(t * 1.7))
  for (const side of [-1, 1]) {
    const color = side === -1 ? '#74d9ff' : '#f0aafa'
    c.beginPath()
    for (let i = 0; i < 33; i++) {
      const p = i / 32
      const a = p * 5 + t * 5
      const r = 7 + p * 33
      c.lineTo(side * (distance + Math.cos(a) * r), side * Math.sin(a) * r * 0.68)
    }
    trace(c, color, 1.6)
    glint(c, side * (distance + Math.cos(5 + 5 * t) * 40), side * Math.sin(5 + t * 5) * 27, 7, '#fffff4')
    if (distance > 1) wash(c, side * distance, 0, 18, color)
  }
  if (parting) {
    for (let i = 0; i < 12; i++) {
      c.save()
      c.translate(59 * Math.sin(i + t), (i * 33 + 86 * t) % 88 - 44)
      c.rotate(i + t * 5)
      fill(c, '#ffa7ce', 'M0 5Q-9 -3 2 -6Q6 0 0 5')
      c.restore()
    }
  } else if (scene && slot === 5) {
    pearl(c, 23 * ease(2 * t), '#85deff')
  } else {
    c.rotate(-0.48)
    fill(c, '#e4fbff', 'M-3 -23A23 23 0 1 0 22 6A21 21 0 0 1 -3 -23')
    if (kind !== 'hover') pearl(c, 7, '#e9aef1')
  }
}
