import type { Frame, Pen } from '../arcs/ink'
import {
  amber,
  arc,
  bolt,
  crimson,
  ease,
  flow,
  glow,
  ice,
  ivory,
  jadeLight,
  local,
  seal,
  shock,
  specks,
  sphere,
  star,
  token
} from './brush'
import { timing } from './gestures'
import { divineSense, jadeSlip } from './spells'

export function cinnabar(c: Pen, width: number, height: number, t: number) {
  local(c, width / 2, height / 2, 0, 0.72, 1, () => {
    star(c, 0, 0, 8, amber)
    specks(c, t, 43, 24, amber, 12, -25)
    shock(c, t, 42, amber, 0.35)
  })
}

function chapter(c: Pen, { width, height, slot, t }: Frame) {
  const radius = height / 100
  const x = [0, 0.651, 0.904, 0.742, 0.733, 0.568][slot]
  const y = [0, 0.664, 0.437, 0.84, 0.51, 0.43][slot]
  local(c, width * x, height * y, 0, radius, Math.sin(Math.PI * t), () => {
    switch (slot) {
      case 2:
        seal(c, 29, t * 1.5, false, 0.8)
        shock(c, t, 44, jadeLight, 0.8)
        specks(c, t, 32, 56, ivory, 6, -4)
        break
      case 3:
        flow(c, t * 900, 32, [amber, ice, ivory], 3, 1, 0.28)
        star(c, 0, 0, 10, amber)
        shock(c, t, 65, amber, 0.24)
        break
      case 4:
        for (let i = 0; i < 5; i++) {
          const a = i * 1.4
          bolt(
            c,
            0,
            0,
            Math.cos(a) * 40,
            Math.sin(a) * 34,
            0.5,
            Math.floor(t * 18) + i,
            1,
            crimson,
            3
          )
        }
        specks(c, t, 58, 87, amber, 29, 11)
        break
      case 5:
        arc(c, 10, crimson, 0.6, 0.95, t * 7, 4)
        glow(c, 0, 0, 19, crimson, 0.68)
        bolt(c, 0, 0, 39, 0, 0.48, Math.floor(t * 12), 0.9, crimson, 2)
        break
      default:
        local(c, 0, 1, -0.07, 1, 0.96, () => seal(c, 24, t * 2), 0.32)
        specks(c, t, 22, 68, jadeLight, 37, -17)
        star(c, 3, -7, 5, ivory)
    }
  })
}

export function danxinResponse(c: Pen, f: Frame) {
  const { kind, t, width, height } = f
  if (kind === 'scene') {
    chapter(c, f)
    return
  }
  const size = Math.min(width, height)
  c.translate(width / 2, height / 2)
  if (kind === 'context') {
    c.scale(size / 414, size / 414)
    jadeSlip(c, t * timing.context)
  } else if (kind === 'save') {
    local(c, 0, 0, 0, size / 240, ease(t * 5), () => {
      token(c, 'jade', 0, 0, 115, 0.16, 1)
      seal(c, 94, t * 0.9)
      star(c, 12, 6, 15, jadeLight)
    })
  } else if (kind === 'reward') {
    local(c, 0, 0, 0, size / 246, 1, () => {
      sphere(c, 0, -33 * ease(t), 18, amber, t * 900)
      specks(c, t, 114, 63, amber, 44, -24)
      shock(c, t, 104, jadeLight, 0.33)
    })
  } else {
    c.scale(size / 317, size / 317)
    divineSense(c, t * timing.click)
    if (kind === 'double') {
      c.rotate(Math.PI)
      divineSense(c, Math.max(0, t * timing.double - 173))
    }
  }
}
