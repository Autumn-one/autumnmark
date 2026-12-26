import { featuredPack } from '../../util/featuredPacks'
import type { Pen } from '../arcs/ink'
import { grad, hash, offscreen, polygon, TAU } from './particles'

const { atan2, min, sin } = Math

function edgeMask(g: Pen, w: number, h: number, d = 0.11) {
  g.fillStyle = grad(g, 0, 0, w, 0, [
    [0, '#0000'],
    [d, '#000'],
    [1 - d, '#000'],
    [1, '#0000']
  ])
  g.fillRect(0, 0, w, h)
}

function fadeY(g: Pen, w: number, h: number, stops: [number, number][]) {
  g.fillStyle = grad(
    g,
    0,
    0,
    0,
    h,
    stops.map(([p, j]) => [p, 'rgba(0,0,0,' + j + ')'])
  )
  g.fillRect(0, 0, w, h)
}

// The seven tips fan out from the same vanishing point in the middle panel of battle.webp.
const tips = [
  [34, 819],
  [125, 897],
  [274, 922],
  [516, 968],
  [753, 921],
  [894, 886],
  [973, 817]
]
export const lances = tips.map(([x, y], i) => {
  const dx = x - 516,
    dy = y - 540,
    d = Math.hypot(dx, dy)
  return {
    x,
    y,
    a: atan2(dy, dx),
    d,
    len: i === 3 ? 322 : min(286, d * 0.48),
    w: i === 3 ? 68 : i % 2 ? 39 : 32
  }
})

function plates(art: HTMLCanvasElement) {
  function cut(x: number, y: number, w: number, h: number, mask: (g: Pen) => void) {
    return offscreen(w, h, (g) => {
      g.drawImage(art, -x, -y)
      g.globalCompositeOperation = 'destination-in'
      mask(g)
      if (w === 1024) edgeMask(g, w, h, y === 963 ? 0.036 : 0.136)
    })
  }
  const altar = cut(0, 0, 1024, 464, (g) =>
    fadeY(g, 1024, 464, [
      [0, 0],
      [0.025, 1],
      [0.97, 1],
      [1, 0]
    ])
  )
  const inner = cut(338, 52, 348, 348, (g) => {
    g.beginPath()
    g.arc(174, 174, 168, 0, TAU)
    g.fill()
  })
  const halo = cut(271, 0, 482, 464, (g) => {
    g.beginPath()
    g.arc(241, 226, 231, 0, TAU)
    g.arc(241, 226, 169, 0, TAU, true)
    g.fill()
  })
  const core = cut(478, 120, 68, 204, (g) => {
    polygon(g, [35, 0, 65, 100, 36, 204, 5, 105], '#000')
  })
  const sky = cut(0, 464, 1024, 250, (g) =>
    fadeY(g, 1024, 250, [
      [0, 0],
      [0.14, 1],
      [0.43, 1],
      [0.87, 0],
      [1, 0]
    ])
  )
  const spears = lances.map(({ x, y, a, w, len }) => {
    return offscreen(2 * w, len + 6, (g) => {
      g.save()
      g.translate(w, len)
      g.rotate(Math.PI / 2 - a)
      g.drawImage(art, -x, -y)
      g.restore()
      g.globalCompositeOperation = 'destination-in'
      fadeY(g, w * 2, len + 6, [
        [0, 0],
        [0.17, 1],
        [1, 1]
      ])
      polygon(
        g,
        [w * 0.53, 0, w * 1.44, 0, w * 1.98, len * 0.56, w, len + 5, 0, len * 0.61],
        '#000'
      )
    })
  })
  const wings = cut(0, 963, 1024, 573, (g) => {
    fadeY(g, 1024, 573, [
      [0, 0],
      [0.022, 1],
      [0.925, 1],
      [1, 0]
    ])
  })
  const feather = offscreen(216, 80, (g) => {
    g.translate(8, 45)
    const shades = grad(g, 0, -26, 0, 31, [
      [0, '#fffce5'],
      [0.23, '#ffe1ac'],
      [0.48, '#da8343'],
      [0.59, '#ffe4ae'],
      [1, '#fffcdb']
    ])
    g.beginPath()
    g.moveTo(1, 0)
    g.bezierCurveTo(58, -30, 128, -36, 193, -20)
    g.bezierCurveTo(112, 7, 63, 34, 1, 0)
    g.fillStyle = shades
    g.fill()
    g.globalAlpha = 0.67
    for (let i = 0; i < 96; i++) {
      const u = i / 96,
        x = 184 * u,
        y = 6 * sin(u * 4) - 14 * u
      for (const s of [-1, 1]) {
        let r = Math.sin(Math.PI * u) ** 0.75 * (s < 0 ? 32 : 19) * (1.04 - 0.27 * hash(i))
        if (i % 21 === 0) r *= 0.72
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo(x + r * 0.4, y + s * r * 0.98, x + r * 1.5, y + s * r)
        g.quadraticCurveTo(x + r * 0.75, y + s * r, x - 3, y)
        g.fillStyle = i % 3 === 0 ? '#7c330eaa' : shades
        g.fill()
      }
    }
    g.beginPath()
    g.moveTo(-6, 1)
    g.bezierCurveTo(91, 10, 128, -14, 195, -20)
    g.strokeStyle = '#fff9d9'
    g.lineWidth = 1.7
    g.stroke()
  })
  return { altar, inner, halo, core, sky, spears, wings, feather }
}

let revision: number | undefined
let loading: Promise<void> | undefined
export let artwork: ReturnType<typeof plates> | undefined

async function decode() {
  const pack = await featuredPack('seven-gods')
  if (artwork && pack.revision === revision) return
  const image = new Image()
  image.src = pack.media['themeInteraction/sevenGods/battle.webp']
  await image.decode()
  // Keep the light from the black-backed atlas while letting the document show through its shadows.
  const atlas = offscreen(image.naturalWidth, image.naturalHeight, (g) => {
    g.drawImage(image, 0, 0)
    const pixels = g.getImageData(0, 0, image.naturalWidth, image.naturalHeight)
    const data = pixels.data
    for (let i = 0; i < data.length; i += 4) {
      const alpha = Math.max(data[i], data[i + 1], data[i + 2])
      data[i + 3] = alpha
      if (!alpha) continue
      for (let channel = 0; channel < 3; channel++) data[i + channel] *= 255 / alpha
    }
    g.putImageData(pixels, 0, 0)
  })
  artwork = plates(atlas)
  revision = pack.revision
}

export function prepareBattle() {
  if (!loading) {
    loading = decode()
      .catch((error) => {
        console.warn('Unable to load seven-gods artwork', error)
      })
      .finally(() => {
        loading = undefined
      })
  }
  return loading
}
