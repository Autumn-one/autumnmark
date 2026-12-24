import { coordinates, dot, ease, fill, focus, oval, stroke, trace, turn, wash, type Frame, type Pen } from './ink'

export function leaf(c: Pen, x: number, y: number, angle: number, size: number, color: string) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size * (0.72 + 0.28 * Math.sin(angle)))
  fill(c, color, 'M-11 1Q-8 -9 2 -6L1 -4L13 -3Q6 9 -4 6L-3 4Z')
  stroke(c, '#ffefab', 1, 'M-14 2L8 -2M-4 1L1 4M1 0L4 -3')
  c.restore()
}

export function sunlitLeaves(c: Pen, f: Frame) {
  const { kind, t } = f
  focus(c, f)
  if (kind === 'context') {
    c.rotate(-t * 2)
    for (let j = 0; j < 5; j++) {
      c.rotate(turn / 5)
      leaf(c, 20, 0, 0.7, 1.5, j % 2 ? '#679233' : '#e1952d')
    }
    return
  }
  if (kind === 'double') {
    const y = 17 - 33 * ease(t * 1.6)
    wash(c, 0, y, 30, '#f7a524')
    dot(c, 0, y, 17, '#ffda36')
    fill(c, '#427548', 'M-46 23L-22 -6L-5 8L17 0L21 5L34 1L47 23Z')
    for (let j = 0; j < 6; j++) leaf(c, 65 * t - j * 12, 18 + Math.sin(j + 7 * t) * 6, t + j, 0.6, '#92b93d')
    return
  }
  if (kind === 'hover') {
    leaf(c, t * 18 - 9, t * 20 - 10, t * 4, 1.4, '#608934')
    return
  }
  const count = kind === 'scene' ? (f.full ? 15 : 9) : kind === 'reward' ? 8 : 5
  const rise = ease(t * 2)
  const r = kind === 'scene' ? 67 : 29
  wash(c, 0, 17 - rise * 29, 32, '#ffbb35')
  dot(c, 0, 17 - rise * 29, rise * 13, '#ffdf72')
  for (let i = 0; i < count; i++) {
    const a = i * turn / count + t * 5
    const x = r * rise * Math.sin(a)
    const y = 17 * Math.cos(a) - 48 * t + 24
    leaf(c, x, y, a + 4 * t, 0.64 + 0.24 * Math.cos(a), ['#8da932', '#e49629', '#55822c'][i % 3])
  }
}

function dart(c: Pen, t: number) {
  c.save()
  c.rotate(9 * t)
  for (let i = 0; i < 4; i++) {
    c.rotate(turn / 4)
    fill(c, '#3f5352', 'M-5 -4Q3 -6 1 -21Q11 -11 5 4L0 6Z')
    fill(c, '#bfe4d9', 'M1 -21Q11 -11 5 0Z')
  }
  dot(c, 0, 0, 3, '#ffe4b3')
  c.restore()
}

export function unroll(c: Pen, f: Frame) {
  const { t, kind } = f
  focus(c, f)
  if (kind === 'context') {
    c.rotate(-0.3)
    c.scale(1, ease(3 * t))
    fill(c, '#ffe5a2', 'M-15 -34H15V34H-15Z')
    stroke(c, '#ad3422', 2, 'M-12 -30H12V30H-12ZM0 -26V-14M0 14V26')
    oval(c, 0, 0, 10, 10, '#ad3422', 2)
    stroke(c, '#ad3422', 2, 'M-5 -4H5V4H-5V0H1')
    return
  }
  if (kind === 'double') {
    for (let j = 0; j < 3; j++) {
      c.rotate(turn / 3)
      c.save()
      c.translate(0, -28 * Math.sin(Math.PI * t))
      c.scale(0.74, 0.74)
      dart(c, t)
      c.restore()
    }
    return
  }
  if (kind === 'hover' || kind === 'save') {
    dart(c, t)
    return
  }
  c.rotate(-0.17 - 0.3 * (1 - ease(t * 3)))
  const w = (kind === 'scene' ? 64 : 32) * ease(t * 2.3)
  c.fillStyle = '#ffedc0'
  c.fillRect(-w, -19, 2 * w, 38)
  c.fillStyle = '#c77430'
  for (const side of [-1, 1]) {
    c.fillRect(-w, 16 * side - 1, w * 2, 2)
    c.save()
    c.translate(side * w, 0)
    stroke(c, '#333d3d', 5, 'M0 -25V25')
    stroke(c, '#818439', 8, 'M0 -19V19')
    stroke(c, '#dacf72', 2, 'M-1 -19V19')
    c.restore()
  }
  if (kind === 'scene') {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * w * 0.62, 0)
      c.scale(0.6, 0.6)
      dart(c, t)
      c.restore()
    }
  }
  const stamp = ease((t - 0.16) * 4)
  c.scale(stamp, stamp)
  oval(c, 0, 0, 12, 12, '#bc4327', 2)
  stroke(c, '#bc4327', 2.2, 'M-6 -6H6V6H-6V-1H2V3M0 -9V-3')
}

export function ravenFlight(c: Pen, f: Frame) {
  const { kind, t } = f
  coordinates(c, f)
  if (kind === 'context') {
    c.translate(0, 9 - 16 * ease(2 * t))
    const cloud = 'M-32 12C-43 -8 -22 -19 -11 -10C4 -40 33 -23 26 -3C43 -2 41 14 24 15H-25Q-31 16 -32 12Z'
    fill(c, '#ad243d', cloud)
    stroke(c, '#ffe7cf', 1.7, cloud + 'M-11 -10Q-21 9 1 6Q22 4 13 -11')
    return
  }
  const scene = kind === 'scene'
  const count = scene ? (f.full ? 10 : 6) : kind === 'double' ? 6 : kind === 'reward' ? 3 : 1
  if (kind === 'hover') {
    c.rotate(2.1 * t)
    fill(c, '#a2526a', 'M0 18Q-17 -3 3 -23L6 -10L1 -5L7 -8Q10 4 0 18')
    stroke(c, '#e8a2a0', 1.3, 'M0 23Q-4 10 3 -19')
    return
  }
  for (let i = 0; i < count; i++) {
    const flight = ease(t * 1.2)
    const x = scene ? f.width * 100 / f.height * (0.85 - flight * (0.25 + i * 0.06)) : 24 * Math.sin(i * 4) * flight
    const y = scene ? 52 + 31 * Math.sin(i * 7 - t) * flight : 9 - flight * 19 + 16 * Math.sin(i * 2)
    c.save()
    c.translate(x, y)
    const size = scene ? 0.52 + i % 4 * 0.14 : kind === 'double' ? 0.52 : 1.12
    c.scale(size, size)
    c.rotate(0.22 * Math.cos(i + t * 5))
    wash(c, 0, 0, 27, '#e74a58')
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 0.24 + Math.cos(t * 18 + i) * 0.76)
      const wing = 'M0 2Q6 -18 29 -14L20 -11L25 -10L15 -8L18 -6Q9 -7 2 7Z'
      fill(c, '#161224', wing)
      stroke(c, '#ea7d89', 0.84, wing)
      c.restore()
    }
    fill(c, '#100e1b', 'M-2 -6L-8 -3L-3 -3L0 6L-4 13L6 11L3 4L4 -3Z')
    dot(c, -1, -3, 1, '#ff6a63')
    c.restore()
  }
}

export function crimsonIris(c: Pen, f: Frame) {
  const { t } = f
  focus(c, f)
  if (f.kind === 'hover') {
    c.rotate(f.t * turn)
    fill(c, '#ff4855', 'M-11 -5C0 -25 19 -13 14 7Q11 -3 5 -4C11 17 -20 14 -11 -5')
    return
  }
  if (f.kind === 'context') {
    const r = 26 * ease(2.7 * t)
    dot(c, 0, 0, r, '#ed3a4b')
    for (let j = 0; j < 5; j++) {
      const x = 33 * Math.sin(j * 4 + t * 1.9)
      c.beginPath()
      c.moveTo(x, 18 - j * 7)
      c.lineTo(x + 19, 12 - j * 7)
      c.lineTo(x + 38, 18 - j * 7)
      trace(c, '#230f24', 4)
    }
    return
  }
  if (f.kind === 'double') {
    c.rotate(t * 4)
    wash(c, 0, 0, 48, '#f52a41')
    for (let i = 0; i < 6; i++) {
      c.rotate(turn / 6)
      stroke(c, '#ff6e67', 2, 'M0 0Q32 -24 0 -41Q-32 -24 0 0Z')
    }
    dot(c, 0, 0, 9, '#170e1f')
    return
  }
  const scale = ease(3.5 * t)
  c.scale(scale, scale)
  wash(c, 0, 0, 47, '#ff2f37')
  dot(c, 0, 0, 31, '#240f19')
  dot(c, 0, 0, 29, '#db2735')
  oval(c, 0, 0, 18, 18, '#3f1721', 1.4)
  dot(c, 0, 0, 7 + 3 * Math.sin(t * 5), '#190e1d')
  c.rotate(turn * ease(t) * 0.73)
  for (let i = 0; i < 3; i++) {
    c.rotate(turn / 3)
    fill(c, '#1b0f19', 'M-4 -16C-8 -22 5 -26 10 -18Q7 -20 4 -19C8 -12 -1 -10 -4 -16')
  }
  dot(c, -10, -9, 3, '#ffcaba')
}
