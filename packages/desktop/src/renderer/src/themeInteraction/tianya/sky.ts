import type { Pen } from '../arcs/ink'
import { transform, layer, dot, fog, glow, line, arc } from './ink'
import { range } from './math'
import mistUrl from './ink.webp?url'
import stormUrl from './storm.webp?url'
import moonUrl from './moon.webp?url'

let mist: HTMLImageElement | undefined
let storm: HTMLImageElement | undefined
let moonDisc: HTMLImageElement | undefined

function load(url: string) {
  const image = new Image()
  image.src = url
  return image
}

// Each pane draws the same baked noise. Decode it only for active Tianya gestures.
export function prepareTianya(circle: boolean, middle: boolean) {
  if (!mist) mist = load(mistUrl)
  if (circle && !moonDisc) moonDisc = load(moonUrl)
  if (middle && !storm) storm = load(stormUrl)
}

export function cloud(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  opacity = 1,
  thunder = false
) {
  const texture = thunder ? storm : mist
  if (texture?.naturalWidth) {
    transform(c, x, y, angle, 1, () => c.drawImage(texture, -w, -h, w * 2, h * 2), opacity)
  } else {
    layer(c, opacity, () => fog(c, x, y, w, thunder ? '#25224a' : '#103464', h, angle))
  }
}

export function moon(c: Pen, x: number, y: number, radius: number, t: number) {
  transform(c, x, y, 0, radius / 65, () => {
    glow(c, 0, 0, 149, '#5bcaff', 0.76)
    if (moonDisc?.naturalWidth) c.drawImage(moonDisc, -65, -65, 130, 130)
    else dot(c, 0, 0, 65, '#ecffff')
    dot(c, 3, -6, 57, '#fffce953')
    arc(c, 65, '#fffce4', 1.5)
    arc(c, 69, '#fffce3c4', 0.65, 1 + t, 5.95 + t)
    arc(c, 73, '#ffe3a894', 0.8, 3 - t, 5 - t)
    layer(c, 0.57, () => {
      for (let i = 0; i < 10; i++) {
        const h = 13 + i * 4.6
        const l = Math.sqrt(65 * 65 - h * h)
        const from = -l + (i % 2) * l
        line(
          c,
          [
            [from, h],
            [from + l * 0.49, h]
          ],
          '#65b2d6',
          range(i, 0.5, 1.6)
        )
      }
    })
  })
}
