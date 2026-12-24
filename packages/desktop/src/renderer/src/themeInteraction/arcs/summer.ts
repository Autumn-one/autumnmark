import { dot, ease, fill, focus, glint, oval, stroke, trace, turn, unit, wash, type Frame, type Pen } from './ink'

function ball(c: Pen, t: number) {
  c.save()
  c.translate(0, 13 - 27 * Math.abs(Math.sin(t * 8)) * (1 - t))
  c.rotate(turn * t)
  dot(c, 0, 0, 17, '#ef8a37')
  oval(c, 0, 0, 17, 17, '#713925', 1.5)
  stroke(c, '#713925', 1.4, 'M-17 0H17M0 -17V17M-10 -14Q2 0 -10 14M10 -14Q-2 0 10 14')
  c.restore()
}

function tram(c: Pen, t: number) {
  c.save()
  c.translate(0, Math.sin(t * 26))
  stroke(c, '#2b5e56', 1.7, 'M-11 -15L-1 -23L9 -15M-13 -23H9M-47 17H46')
  fill(c, '#266652', 'M-32 11V-9Q-32 -16 -25 -16H25Q32 -16 32 -9V11Z')
  fill(c, '#fff0b9', 'M-32 -9H32V6H-32Z')
  for (let x = -28; x < 28; x += 10) {
    c.fillStyle = '#588385'
    c.fillRect(x, -8, 7, 9)
  }
  for (const side of [-1, 1]) dot(c, side * 21, 13, 4, '#344e4e')
  wash(c, 31, 5, 12, '#ffcf58')
  dot(c, 30, 5, 2.5, '#fffea7')
  c.restore()
}

export function coastLine(c: Pen, f: Frame) {
  const { t, kind, slot } = f
  focus(c, f)
  if (kind === 'context') {
    const red = Math.floor(t * 6) % 2
    stroke(c, '#244b50', 6, 'M0 32V-20M-17 -31L17 -8M17 -31L-17 -8')
    stroke(c, '#edb22c', 3.5, 'M-17 -31L17 -8M17 -31L-17 -8')
    for (let i = 0; i < 2; i++) {
      const x = i * 18 - 9
      dot(c, x, 4, 10, '#183943')
      dot(c, x, 4, 6, red === i ? '#ed4934' : '#82483d')
    }
    c.translate(0, 27)
    c.rotate(-1.3 + ease(2 * t) * 1.3)
    stroke(c, '#263838', 5, 'M0 0H39')
    c.setLineDash([6, 6])
    stroke(c, '#f9c443', 4, 'M0 0H39')
    return
  }
  if (kind === 'double') {
    c.translate(0, 5)
    const drop = ease((t - 0.45) * 2)
    stroke(c, '#294869', 1.4, 'M-16 0L-9 24H9L16 0M-8 0L5 23M8 0L-5 23M-14 8H14M-11 16H11')
    c.save()
    c.translate(-32 + 32 * ease(2 * t), -12 - 20 * Math.sin(Math.min(t * 2, 1) * Math.PI) + drop * 34)
    c.scale(0.59, 0.59)
    ball(c, t)
    c.restore()
    oval(c, 0, 0, 18, 3.5, '#be3c24', 2.5)
    return
  }
  if (kind === 'hover' || kind === 'reward' || (kind === 'scene' && slot === 2)) {
    ball(c, t)
  } else if (kind === 'scene' && slot === 3) {
    dot(c, 0, 13 - 32 * t, 22, '#ffb451cc')
    for (let i = 0; i < 5; i++) {
      c.translate(-12, 3 * Math.cos(i * 2))
      const wing = 7 * Math.sin(t * 14 + i)
      c.beginPath()
      c.moveTo(t * 56, wing)
      c.quadraticCurveTo(t * 56 + 6, 1, t * 56 + 9, 3)
      c.quadraticCurveTo(t * 56 + 12, 1, t * 56 + 18, wing)
      trace(c, '#385360', 1.7)
    }
  } else if (kind === 'scene' && slot === 4) {
    c.translate(77 * t - 44, 10)
    for (const x of [-23, 23]) {
      c.save()
      c.translate(x, 0)
      oval(c, 0, 0, 15, 15, '#26585b', 2)
      c.rotate(t * 6)
      stroke(c, '#5c8588', 0.8, 'M-15 0H15M0 -15V15M-11 -11L11 11M11 -11L-11 11')
      c.restore()
    }
    stroke(c, '#ef6723', 2.4, 'M-23 0L-8 -17L0 0H-23M0 0L15 -18H-8M-11 -23L-8 -17M23 0L12 -26H20')
    stroke(c, '#224041', 3, 'M-17 -23H-7')
  } else if (kind === 'scene' && slot === 5) {
    for (let i = 0; i < 18; i++) {
      const r = Math.sqrt(i) * 7
      c.save()
      c.translate(r * Math.cos(2.4 * i), r * Math.sin(2.4 * i))
      const p = ease(t * 2.5 - i * 0.08)
      for (let j = 0; j < 4; j++) {
        c.rotate(turn / 4)
        dot(c, 5 * p, 0, 5 * p, i % 2 ? '#729cd8' : '#ad95da')
      }
      dot(c, 0, 0, 2 * p, '#fff9bd')
      c.restore()
    }
  } else {
    if (kind === 'scene') c.translate(-122 + 181 * t, 12)
    else if (kind === 'click') c.translate(-18 + 36 * t, 0)
    tram(c, t)
  }
}

function pixelWing(c: Pen, t: number) {
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side * (0.42 + 0.58 * Math.abs(Math.cos(t * 14))), 1)
    const rows = ['00011', '00122', '01221', '1221', '0112', '01221', '0011']
    for (const [i, row] of rows.entries()) {
      for (const [j, cell] of [...row].entries()) {
        if (cell === '0') continue
        c.fillStyle = cell === '1' ? '#217cbe' : '#ffca37'
        c.fillRect(j * 5, (i - 4) * 5, 5, 5)
      }
    }
    c.restore()
  }
  c.fillStyle = '#1a528d'
  c.fillRect(-2, -9, 4, 20)
}

export function pixelWings(c: Pen, f: Frame) {
  const { t, kind, slot } = f
  focus(c, f)
  if (kind === 'context') {
    const rows = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']
    const p = 7 + Math.sin(t * 12)
    for (const [j, row] of rows.entries()) {
      for (const [k, cell] of [...row].entries()) {
        if (cell === '0') continue
        c.fillStyle = k === 1 && j === 1 ? '#fff8bf' : j < 3 ? '#fd7a36' : '#ea4521'
        c.fillRect((k - 3.5) * p, (j - 3) * p, p, p)
      }
    }
    return
  }
  if (kind === 'double') {
    for (let j = 0; j < 5; j++) {
      const a = j * turn / 5 + t * 2
      c.save()
      c.translate(29 * Math.sin(a), 26 * Math.cos(a))
      c.scale(0.57, 0.57)
      pixelWing(c, t + j)
      c.restore()
    }
    return
  }
  if (kind === 'hover') {
    c.rotate(0.3)
    pixelWing(c, t)
    return
  }
  const chapter = kind === 'scene' ? slot : 1
  if (chapter === 2) {
    stroke(c, '#246795', 3, 'M0 40V-24M-12 37H12')
    dot(c, 0, -22, 15, '#ef6535')
    stroke(c, '#fff7bd', 5, 'M-9 -22H9')
  } else if (chapter === 3) {
    for (let i = 1; i <= 3; i++) {
      c.beginPath()
      c.arc(0, 18, 13 * i + 9 * t, -2.32, -0.82)
      trace(c, '#2282c7', 3.8)
    }
    dot(c, 0, 18, 5, '#feb82f')
  } else if (chapter === 4) {
    const w = 25 * ease(t * 2)
    c.fillStyle = '#6fe9ef88'
    c.fillRect(-w, -37, w * 2, 62)
    c.strokeStyle = '#2273aa'
    c.lineWidth = 2
    c.strokeRect(-w, -37, w * 2, 62)
    oval(c, 0, 25, 46 * t, 9 * t, '#42a9bf', 2)
  } else if (chapter === 5) {
    stroke(c, '#814b32', 8, 'M-24 24L22 13M23 24L-22 13')
    fill(c, '#f76323', 'M0 15Q-28 7 -16 -19L-9 -5L2 -30Q32 7 0 15')
    wash(c, 0, 3, 24, '#ffce47')
  } else {
    c.translate(Math.sin(t * 6) * 11, 14 - t * 33)
    pixelWing(c, t)
  }
  for (let i = 0; i < (f.full ? 24 : 13); i++) {
    const p = (t + 0.37 * i) % 1
    c.fillStyle = chapter === 5 || i % 3 === 0 ? '#ffba20' : '#2bbace'
    const size = 5 * (1 - p)
    c.fillRect(40 * Math.sin(i * 7), 30 - p * 71, size, size)
  }
}

function compass(c: Pen, t: number) {
  dot(c, 0, 0, 30, '#fff1cc')
  oval(c, 0, 0, 30, 30, '#994e22', 2)
  oval(c, 0, 0, 26, 26, '#bd7c2f')
  c.rotate(Math.sin(13 * t) * 2 * (1 - t) ** 2 + 0.57)
  fill(c, '#d54c32', 'M-6 0L0 -24L6 0Z')
  fill(c, '#237685', 'M-6 0L0 24L6 0Z')
  dot(c, 0, 0, 3, '#ffc151')
}

export function seaChart(c: Pen, f: Frame) {
  const { kind, slot, t } = f
  focus(c, f)
  if (kind === 'context') {
    c.rotate(-0.18)
    fill(c, '#ffeeaf', 'M-39 -26L-11 -18L9 -26L39 -18V29L9 21L-11 29L-39 21Z')
    stroke(c, '#9e652e', 1.3, 'M-11 -18V29M9 -26V21')
    c.save()
    c.setLineDash([3, 3])
    c.lineDashOffset = -t * 35
    stroke(c, '#197585', 2, 'M-33 12C-4 -39 -2 38 25 -8')
    c.restore()
    stroke(c, '#cf4528', 3, 'M19 -14L31 -2M19 -2L31 -14')
    return
  }
  if (kind === 'double') {
    c.rotate(2.8 * ease(t))
    oval(c, 0, 0, 26, 26, '#985226', 6)
    oval(c, 0, 0, 26, 26, '#ffcb6a', 2)
    for (let j = 0; j < 8; j++) {
      c.rotate(turn / 8)
      stroke(c, '#ad6927', 3.3, 'M0 0V-40')
      dot(c, 0, -39, 3, '#985226')
    }
    dot(c, 0, 0, 9, '#207580')
    return
  }
  if (kind === 'reward' || kind === 'hover' || (kind === 'scene' && slot === 3)) {
    compass(c, t)
    return
  }
  const scene = kind === 'scene'
  if (scene && slot === 5) {
    dot(c, 18, 14 - 13 * Math.sin(t * Math.PI), 22, '#f691409c')
    for (let i = 0; i < 14; i++) glint(c, 40 * Math.sin(i * 8), 22 - 66 * ((i * 0.7 + t) % 1), 4, '#ffbc3f')
  }
  if (scene && slot === 2) {
    for (let i = 0; i < 26; i++) {
      const p = unit(t * 1.6 - (i % 6) * 0.09)
      dot(c, 23 + 36 * p * Math.cos(i * 5), 24 - 122 * p * (1 - p) * (1 + Math.sin(i)), 2, '#4dc7d4')
    }
  }
  if (scene && slot === 4) {
    for (let i = 0; i < 10; i++) dot(c, i * 14 - 65, 4 + 37 * t + 6 * Math.cos(i), 17, '#fffcdfaf')
    c.translate(0, 22 - 39 * t)
    c.rotate(-0.44)
  }
  if (scene && slot === 1) c.translate(-76 + 121 * t, 0)
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    for (let x = -42; x <= 42; x += 2) c.lineTo(x, 20 + i * 6 + 2 * Math.sin(x / 6 + t * 11 + i))
    trace(c, i === 1 ? '#29adba' : '#257c8d', 1.5)
  }
  c.rotate(0.13 * Math.sin(11 * t))
  fill(c, '#9b552a', 'M-28 9H30L18 21H-18Z')
  stroke(c, '#f5c663', 2, 'M-24 13H24')
  stroke(c, '#824526', 2, 'M-4 9V-32')
  fill(c, '#dc553c', 'M-4 -32L-19 -27L-4 -24Z')
  const sails = 'M-7 -23Q-23 -13 -26 5H-7ZM-1 -27Q22 -16 24 5H-1Z'
  fill(c, '#fff6d8', sails)
  stroke(c, '#337f92', 1.4, sails)
}
