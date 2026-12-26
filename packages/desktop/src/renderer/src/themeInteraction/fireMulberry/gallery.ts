import type { Pen } from '../arcs/ink'
import type { duelEffects } from '../duelGallery'
import { fireMulberry } from './gestures'
import { ribbon } from './paint'
import { mulberryPage, mulberryResponse, mulberryWriting } from './scenes'

export function paintMulberryEffect(c: Pen, kind: (typeof duelEffects)[number], t: number) {
  const phase = { t, a: t * 3, power: 1, i: 1, accent: '#ff985f' }
  c.globalCompositeOperation = 'lighter'
  if (kind === 'arrival' || kind === 'departure') {
    c.translate(-480, -230)
    mulberryPage(c, kind === 'arrival', 960, 460, t)
  } else if (kind === 'writing') {
    c.scale(5, 5)
    mulberryWriting(c, 0, 0, t)
  } else if (kind === 'hover' || kind === 'stroke') {
    const points = Array.from({ length: 2 + Math.round(68 * t) }, (_, i) => ({
      x: i * 10 - 340,
      y: Math.sin(i * 0.13) * 69
    }))
    ribbon(c, points, phase.a, kind === 'stroke', 1.5)
  } else if (kind === 'selection') {
    c.scale(3, 3)
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate((i - 2) * 40, 0)
      fireMulberry.selection(c, { ...phase, i, firstInRow: i === 0, lastInRow: i === 4 })
      c.restore()
    }
  } else if (
    kind === 'click' ||
    kind === 'context' ||
    kind === 'scene' ||
    kind === 'save' ||
    kind === 'reward'
  ) {
    const width = kind === 'scene' ? 960 : 460
    c.translate(-width / 2, -230)
    mulberryResponse(c, {
      kind,
      t,
      width,
      height: 460,
      slot: 1,
      origin: { x: 0, y: 0 },
      full: true,
      side: 1,
      step: 0
    })
  } else if (kind === 'charge') {
    c.scale(0.74, 0.74)
    if (t < 0.38) fireMulberry.charge(c, { ...phase, power: t / 0.38 })
    else fireMulberry.release(c, { ...phase, t: (t - 0.38) / 0.62 })
  } else {
    if (kind === 'flick') c.translate(300, 0)
    if (kind === 'circle') c.translate(0, 25)
    const scale = kind === 'circle' ? 0.63 : kind === 'combo' ? 0.75 : 1
    c.scale(scale, scale)
    fireMulberry[kind](c, { ...phase, a: kind === 'flick' ? -0.18 : phase.a })
  }
}
