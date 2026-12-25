import type { Frame, Pen } from '../arcs/ink'
import {
  amber,
  azure,
  chapter,
  clash,
  crown,
  crystals,
  frost,
  gate,
  gem,
  glow,
  group,
  knight,
  rand,
  slam,
  spark,
  storeGems,
  summon
} from './ink'

const { sin, cos, PI } = Math
const centers = [0.42, 0.687, 0.665, 0.735, 0.73]

export function marGate(c: Pen, t: number, width: number, height: number, leaving: boolean) {
  c.translate(width / 2, height / 2)
  c.scale(height / 186, height / 186)
  gate(c, t, leaving)
}

export function marChapter(c: Pen, t: number, width: number, height: number) {
  c.translate(width / 2, height / 2)
  chapter(c, t, width - 16)
}

export function magicStones(c: Pen, { kind, t, width, height, origin, slot, full }: Frame) {
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (kind === 'scene') {
    const center = centers[slot - 1]
    const scale = (height / 250) * (full ? 1 : 0.8)
    group(c, width * center, height * (slot === 3 ? 0.66 : 0.5), 0, scale, () => {
      switch (slot) {
        case 1:
          slam(c, t)
          break
        case 2:
          crystals(c, t)
          break
        case 3:
          summon(c, t, 1)
          break
        case 4:
          clash(c, t, true)
          break
        case 5:
          frost(c, t)
          break
      }
    })
    return
  }
  const size = Math.min(width, height) / (kind === 'click' ? 285 : 230)
  group(c, origin.x, origin.y, 0, size, () => {
    switch (kind) {
      case 'click':
        slam(c, t)
        break
      case 'context':
        knight(c, t)
        break
      case 'double':
        frost(c, t)
        break
      case 'reward':
        crown(c, t)
        break
      case 'save':
        storeGems(c, t)
        break
      case 'hover':
        spark(c, 0, 0, 9 * (1 - t), '#50bdff')
        break
    }
  })
}

export function drawMagic(
  c: Pen,
  slot: number,
  seconds: number,
  full: boolean,
  width: number,
  height: number
) {
  c.clearRect(0, 0, width, height)
  const count = full ? 22 : 12
  const time = seconds * 1.1
  const size = height / 320
  const x = width * centers[slot - 1]
  const y = height * (slot === 3 ? 0.66 : 0.47)
  group(c, x, y, 0, size, () => {
    if (slot === 2) glow(c, 0, 0, 85, '#fff4bc', 0.19 + sin(time * 2) * 0.1)
    if (slot === 4) glow(c, -20, -84, 35, '#ff192b', 0.36 + sin(time * 3) * 0.26)
    for (let i = 0; i < count; i++) {
      const p = (rand(i + 30) + time * (0.09 + rand(i) * 0.15)) % 1
      const a = i * 2.4 + p * 2.5
      const d = 25 + p * (110 + rand(i) * 130)
      const v = sin(PI * p)
      let dx = cos(a) * d
      let dy = sin(a) * d * 0.5 - p * 42
      let color = '#ffd274'
      if (slot === 1) {
        dx = 15 * Math.sin(a) + 17
        dy = 144 - 288 * p
      } else if (slot === 3) {
        dx = ((i % 3) - 1) * 91 + 18 * cos(a)
        dy = 14 - p * 78
        color = ['#ff9372', '#ffcf58', '#70dfff'][i % 3]
      } else if (slot === 4) {
        dx = 252 * cos(a)
        dy = 67 * sin(a) - dx * 0.18
        color = '#ff3860'
      } else if (slot === 5) {
        dx = 460 * (rand(i) - 0.5) + sin(a) * 19
        dy = p * 338 - 155
        color = '#9feeff'
      }
      c.save()
      c.globalAlpha *= v * 0.9
      if (slot === 2 && i % 6 === 0) gem(c, dx, dy, 6 * v, i % 4 ? amber : azure, a, false)
      else spark(c, dx, dy, (1 + rand(i) * 6) * v, color, 0.1)
      c.restore()
    }
  })
}
