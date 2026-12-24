import type { Pen } from '../arcs/ink'
import type { Phase, Shape } from '../designs/motion'
import { charge } from './charge'
import { clamp } from './brush'
import { ultimate } from './fortress'
import { crossing, dwell, wheel } from './motion'

export const lifetime = {
  arrival: 1150,
  departure: 1190,
  charge: Infinity,
  release: 1220,
  middle: 3740,
  wheel: 1540,
  dwell: Infinity
}

export type TengEffect = keyof typeof lifetime
type View = NonNullable<Phase['viewport']>

// A combo can reuse the release on the standard 100-unit stage. Direct gestures
// have the pane dimensions so the fortress and the cursor's clear area fit at the edges.
function shot(draw: (c: Pen, pane: View, f: Phase) => void): Shape {
  return (c, f) => {
    c.save()
    const pane = f.viewport ?? { width: 500, height: 500, x: 250, y: 250, scale: 1 }
    if (!f.viewport) c.scale(0.2, 0.2)
    c.translate(-pane.x, -pane.y)
    draw(c, pane, f)
    c.restore()
  }
}

function boundary(arrive: boolean) {
  return shot((c, pane, { t }) => {
    const { width, height, x, y, scale } = pane
    const nearest = Math.min(x, width - x, y, height - y)
    const angle =
      nearest === x
        ? 0
        : nearest === width - x
          ? Math.PI
          : nearest === y
            ? Math.PI / 2
            : -Math.PI / 2
    crossing(
      c,
      pane,
      x - Math.cos(angle) * nearest,
      y - Math.sin(angle) * nearest,
      scale,
      t * (arrive ? 1.15 : 1.19),
      angle,
      arrive
    )
  })
}

export const tengGestures = {
  arrival: boundary(true),
  departure: boundary(false),
  dwell: shot((c, pane, { a }) => dwell(c, pane, pane.x, pane.y, pane.scale, 0.43 + a * 0.26)),
  charge: shot((c, pane, { a, power }) =>
    charge(c, pane.x, pane.y, pane.scale, power, 0.42 + a * 0.26, -1)
  ),
  release: shot((c, pane, { a, t, power }) =>
    charge(c, pane.x, pane.y, pane.scale, power, 0.42 + a * 0.26, (t * lifetime.release) / 1000)
  ),
  wheel: shot((c, pane, { a, t, i, power }) => {
    const elapsed = (t * lifetime.wheel) / 1000
    wheel(
      c,
      pane,
      pane.x,
      pane.y,
      pane.scale,
      elapsed,
      i < 0,
      1 + power * 0.15,
      Math.max(0, a * 0.26 - elapsed)
    )
  }),
  middle: shot((c, pane, { t }) => {
    const { width, height, x, y } = pane
    ultimate(
      c,
      pane,
      clamp(x, width * 0.28, width * 0.72),
      clamp(y, height * 0.4, height * 0.6),
      Math.min(height / 495, width / 567),
      (t * lifetime.middle) / 1000
    )
  })
}
