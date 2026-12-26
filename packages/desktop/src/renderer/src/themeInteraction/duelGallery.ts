import type { Pen } from './arcs/ink'
import { dorothy } from './dorothy/gestures'
import { braid, portal } from './dorothy/magic'
import { westWind, writeWind } from './dorothy/scenes'
import { berserk, emberTrail } from './berserk/gestures'
import { forgeSpark, ironResponse, ironTransition } from './berserk/scenes'
import { jietianGate, jietianResponse, monv, rainbowTrail, writingPetal } from './monv'
import { huang, featherTrail as goldenTrail } from './huang/gestures'
import { huangPage, huangResponse, rune } from './huang/scenes'
import { danxin, danxinTrail, mistGate, timing } from './danxin/gestures'
import { cinnabar, danxinResponse } from './danxin/scenes'
import { willow, willowTrail } from './willow/gestures'
import { willowBud, willowResponse, willowTransition } from './willow/scenes'
import { featherTrail, twinShi } from './twinShi/gestures'
import { arenaTransition, boneGlyph, duelResponse } from './twinShi/scenes'

const duels = {
  monv: {
    gestures: monv, trail: rainbowTrail, transition: jietianGate,
    type: writingPetal, response: jietianResponse, accent: '#ffba5c'
  },
  'huang-tiandi': {
    gestures: huang, trail: goldenTrail, transition: huangPage,
    type: rune, response: huangResponse, accent: '#efc781'
  },
  'xianni-danxin': {
    gestures: danxin, trail: danxinTrail, transition: mistGate,
    type: cinnabar, response: danxinResponse, accent: '#87e2ce'
  },
  'willow-god': {
    gestures: willow, trail: willowTrail, transition: willowTransition,
    type: willowBud, response: willowResponse, accent: '#90dfbe'
  },
  dorothy: {
    gestures: dorothy, trail: braid, transition: portal, response: westWind, accent: '#ffa2cf',
    type(c: Pen, x: number, y: number, t: number) {
      c.translate(x - 60, y - 50)
      writeWind(c, 120, 100, t)
    }
  },
  'twin-shi': {
    gestures: twinShi, trail: featherTrail, transition: arenaTransition,
    type: boneGlyph, response: duelResponse, accent: '#ffba45'
  },
  berserk: {
    gestures: berserk, trail: emberTrail, transition: ironTransition,
    type: forgeSpark, response: ironResponse, accent: '#ff512b'
  }
}

export const duelEffects = [
  'click', 'context', 'charge', 'middle', 'circle', 'hover', 'combo', 'stroke', 'flick',
  'dwell', 'wheel', 'arrival', 'departure', 'scene', 'selection', 'writing', 'save', 'reward'
] as const

export function paintDuelEffect(c: Pen, theme: keyof typeof duels, kind: typeof duelEffects[number], t: number) {
  const { gestures, trail, transition, type, response, accent } = duels[theme]
  const phase = { t, a: t * 6, power: 1, i: 0, accent }
  if (theme === 'huang-tiandi' && kind === 'wheel') {
    c.translate(-480, -230)
    const down = t < 0.5
    const progress = down ? 2 * t : 2 * (1 - t)
    gestures.wheel(c, {
      ...phase, a: progress * 4, i: down ? 1 : -1, t: 1,
      viewport: { x: 936, y: 34 + progress * 385, width: 960, height: 460, scale: 1 }
    })
  } else if (kind === 'arrival' || kind === 'departure') {
    c.translate(-480, -230)
    transition(c, kind === 'arrival', 960, 460, t)
  } else if (kind === 'writing') {
    c.scale(4, 4)
    type(c, 0, 0, t)
  } else if (kind === 'hover' || kind === 'stroke') {
    const points = Array.from({ length: 2 + Math.round(66 * t) }, (_, i) => ({
      x: i * 10 - 330, y: Math.sin(i * 0.1) * 70
    }))
    if ((theme === 'xianni-danxin' || theme === 'monv' || theme === 'huang-tiandi') && kind === 'stroke') {
      gestures.stroke(c, { ...phase, path: points })
      return
    }
    if (kind === 'hover') {
      trail(c, points)
      return
    }
    for (let i = 1; i < points.length; i += 3) {
      c.save()
      c.translate(points[i].x, points[i].y)
      c.rotate(Math.atan2(points[i].y - points[i - 1].y, 10))
      gestures.stroke(c, { ...phase, i })
      c.restore()
    }
  } else if (kind === 'selection') {
    c.scale(3, 3)
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate((i - 2) * 40, 0)
      gestures.selection(c, { ...phase, i, firstInRow: i === 0, lastInRow: i === 4 })
      c.restore()
    }
  } else if (kind === 'click' || kind === 'context' || kind === 'scene' || kind === 'save' || kind === 'reward') {
    if (kind === 'scene') {
      if (theme === 'dorothy') c.translate(-960 * 0.54, -460 * 0.51)
      else if (theme === 'monv') c.translate(-960 * 0.31, -460 * 0.52)
      else if (theme === 'huang-tiandi') c.translate(-960 * 0.68, -460 * 0.5)
      else if (theme === 'xianni-danxin') c.translate(-960 * 0.651, -460 * 0.664)
      else if (theme === 'willow-god') c.translate(-960 * 0.495, -460 * 0.49)
      else if (theme === 'berserk') c.translate(-960 * 0.718, -460 * 0.34)
      else c.translate(-960 * 0.67, -460 * 0.52)
    }
    const size = kind === 'save' ? 380 : theme === 'willow-god' ? 530 : 760
    if ((theme === 'huang-tiandi' || theme === 'xianni-danxin') && kind !== 'scene') c.translate(-size / 2, -size / 2)
    response(c, {
      kind, t, width: kind === 'scene' ? 960 : size, height: kind === 'scene' ? 460 : size,
      origin: { x: 0, y: 0 }, full: true, slot: theme === 'berserk' ? 2 : 1, step: 0, side: 1
    })
  } else if (kind === 'charge') {
    const zoom = theme === 'dorothy' ? 5.5 : theme === 'huang-tiandi' ? 7 : 4
    c.scale(zoom, zoom)
    if (theme === 'xianni-danxin') {
      const elapsed = t * (timing.charge + timing.release)
      const a = elapsed / 260
      if (elapsed < timing.charge) gestures.charge(c, { ...phase, a, power: elapsed / timing.charge })
      else gestures.release(c, { ...phase, a, t: (elapsed - timing.charge) / timing.release })
      return
    }
    if (t < 0.38) gestures.charge(c, { ...phase, t: theme === 'dorothy' ? t / 0.38 : t, power: t / 0.38 })
    else gestures.release(c, { ...phase, t: (t - 0.38) / 0.62 })
  } else {
    if (theme === 'monv' && kind === 'wheel') {
      gestures.wheel(c, { ...phase, viewport: { x: 480, y: 230, width: 960, height: 460, scale: 1 } })
      return
    }
    if (kind === 'wheel') c.rotate(Math.PI / 2)
    if (kind === 'flick') c.translate(-60, 0)
    if (theme === 'huang-tiandi') c.scale(7, 7)
    else c.scale(4, 4)
    gestures[kind](c, phase)
  }
}
