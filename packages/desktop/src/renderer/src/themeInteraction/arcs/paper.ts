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
  if (kind === 'context') {
    c.rotate(-0.22)
    const w = 35 * ease(t * 3)
    c.fillStyle = '#fff6df'
    c.fillRect(-w, -23, 2 * w, 46)
    c.setLineDash([6, 6])
    c.lineWidth = 3
    for (const [j, color] of ['#d94c45', '#307ac1'].entries()) {
      c.lineDashOffset = j * 6 + t * 36
      c.strokeStyle = color
      c.strokeRect(-w, -23, w * 2, 46)
    }
    c.setLineDash([])
    c.scale(w / 35, 1)
    stroke(c, '#4377a9', 1.4, 'M-32 -20L0 4L32 -20M-30 19L-9 0M30 19L9 0')
    return
  }
  if (kind === 'double') {
    const a = t * turn
    c.setLineDash([3, 3])
    c.beginPath()
    c.arc(0, 0, 26, 0, a)
    trace(c, '#3074ae', 1.8)
    c.rotate(a)
    c.translate(26, 0)
    c.rotate(turn / 4)
    plane(c)
    return
  }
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
  if (kind === 'context') {
    c.rotate(Math.sin(5 * t) * 0.23)
    fill(c, '#9851bc', 'M-9 -10H9V-4Q30 1 22 25H-22Q-30 1 -9 -4Z')
    stroke(c, '#ffdc9d', 2, 'M-12 -10H12M-20 19H20M-12 -15H12')
    dot(c, 0, -34 + 32 * t, 4, '#ecb5ff')
    glint(c, -12, 7, 6, '#ffefd1')
    return
  }
  if (kind === 'double') {
    const w = 38 * ease(t * 3)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side * w / 38, 1)
      fill(c, '#f4d9fc', 'M0 -14Q15 -28 38 -25V18Q18 16 0 27Z')
      for (let j = 0; j < 4; j++) {
        c.translate(0, 8)
        stroke(c, '#8a5095', 1.3, 'M6 -15Q18 -21 31 -21')
      }
      c.restore()
    }
    glint(c, 0, 10 - 43 * t, 12, '#ffe1be')
    return
  }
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
  if (kind === 'hover') {
    c.rotate(t * 2 - 1)
    glint(c, 0, 0, 21, '#ffca62')
    glint(c, 14, -17, 7, '#fff2b5')
    return
  }
  const spread = ease(2.7 * t)
  if (kind === 'context') {
    c.rotate(-0.31 + t * 0.63)
    fill(c, '#ffce79', 'M-36 -20Q0 1 36 -20L27 8Q0 33 -27 8Z')
    fill(c, '#4b1830', 'M-26 -8Q-18 7 -5 2Q-10 -8 -26 -8M26 -8Q18 7 5 2Q10 -8 26 -8')
    glint(c, -29 + 58 * t, -10, 7, '#fff7d5')
    return
  }
  if (kind === 'double') {
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(28 * spread, 0)
      fill(c, '#962333', 'M0 -35H41V35H6Q8 15 18 8Q3 -3 0 -35')
      stroke(c, '#ffc05b', 2, 'M0 -35Q3 -3 18 8Q8 15 6 35M12 9H27')
      c.restore()
    }
    glint(c, 0, 0, 26 * spread, '#ffda7a')
    return
  }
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
