import { coordinates, dot, ease, fill, focus, glint, oval, stroke, trace, turn, type Frame, type Pen } from './ink'

function plane(c: Pen) {
  fill(c, '#3471ad', 'M-21 -13L25 0L-21 13L-13 0Z')
  fill(c, '#b2e4ff', 'M-19 -11L22 0L-13 1Z')
  fill(c, '#f5fdff', 'M-17 10L21 0L-10 3Z')
  fill(c, '#e96a52', 'M-12 1L14 0L-10 3L-12 9Z')
}

export function paperFlight(c: Pen, f: Frame) {
  const { t, kind } = f
  coordinates(c, f)
  if (kind === 'reward') {
    c.rotate(-0.23)
    const r = 32 + 10 * (1 - ease(t * 4))
    for (const radius of [r, r - 4]) oval(c, 0, 0, radius, radius, '#d35346', 1.6)
    stroke(c, '#d35346', 1.7, 'M20 -20Q27 -23 38 -20T57 -20M24 -14Q32 -17 42 -14T60 -14')
    plane(c)
    return
  }
  const cover = kind === 'scene'
  const span = cover ? 0.84 * f.width * 100 / f.height : kind === 'save' ? 125 : 44
  if (cover) c.translate(span * 0.09, 74)
  else c.translate(kind === 'save' ? -112 : -20, 9)
  const altitude = cover ? 46 : 18
  const progress = t * 2.6
  c.setLineDash([3, 4])
  c.beginPath()
  for (let i = 0; i <= 50; i++) {
    const u = t * i / 50
    c.lineTo(span * u, -altitude * Math.sin(u * 2.6))
  }
  trace(c, '#4479b8', 1.4)
  c.translate(span * t, -altitude * Math.sin(progress))
  c.rotate(Math.atan2(-altitude * 2.6 * Math.cos(progress), span))
  plane(c)
}

export function violetQuill(c: Pen, f: Frame) {
  const { kind, t } = f
  focus(c, f)
  if (kind === 'hover') {
    c.rotate(t)
    fill(c, '#ffe6ae', 'M-4 -16A17 17 0 1 0 16 4A15 15 0 0 1 -4 -16')
    return
  }
  const span = kind === 'scene' || kind === 'save' ? 98 : 29
  const p = ease(t * 1.2)
  c.translate(-span, 18)
  c.beginPath()
  for (let i = 0; i <= 48; i++) {
    const u = p * i / 48
    c.lineTo(span * 1.6 * u + 6 * Math.sin(u * 19), Math.sin(u * 38) * 4 + 4 * Math.cos(19 * u))
  }
  trace(c, '#d694fa', 1.5)
  c.translate(span * 1.6 * p + 6 * Math.sin(p * 19), Math.sin(p * 38) * 4 + 4 * Math.cos(19 * p))
  glint(c, 0, 0, 8, '#ffe9ae')
  c.rotate(Math.sin(19 * p) * 0.12)
  fill(c, '#c38bec', 'M5 -10Q0 -40 38 -54L33 -31L25 -28L31 -27Q23 -12 5 -10')
  fill(c, '#f7caff', 'M5 -10Q1 -25 14 -38L16 -30L18 -42L38 -54Z')
  stroke(c, '#ffdf9e', 1.6, 'M0 0Q15 -29 33 -48')
}

export function encore(c: Pen, f: Frame) {
  const { kind, t } = f
  focus(c, f)
  const spread = ease(2.7 * t)
  if (kind === 'scene') {
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(64, -52)
      c.rotate(0.46 + 0.28 * Math.sin(t * 6))
      const beam = c.createLinearGradient(0, 0, 0, 114)
      beam.addColorStop(0, '#fff6c5cc')
      beam.addColorStop(1, '#ffce7900')
      c.fillStyle = beam
      c.fill(new Path2D('M-3 0H3L35 114H-35Z'))
      c.restore()
    }
  }
  c.translate(0, 21)
  for (let i = -5; i <= 5; i++) {
    c.save()
    c.rotate(i * spread * 0.25)
    const height = 56 - Math.abs(i) * 4
    c.scale(1, height / 56)
    fill(c, i % 2 ? '#b47430' : '#ffce79', 'M0 0L-4 -48L0 -56L4 -48Z')
    stroke(c, '#6b3a28', 1.2, 'M0 -15V-44')
    glint(c, 0, -56, 4 * (1 + Math.sin(turn * t + i)), '#fff1ad')
    c.restore()
  }
  dot(c, 0, 0, 11, '#8a2234')
  oval(c, 0, 0, 11, 11, '#efbd69', 2)
  glint(c, 0, 0, 8, '#ffeb9c')
}
