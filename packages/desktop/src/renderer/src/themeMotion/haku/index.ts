import { drawWeather } from './weather'
import type { bindWind } from './wind'

type Wind = ReturnType<typeof bindWind>

// Decode only the artwork actually displayed in this pane. The built-in gallery
// loads alternate slots asynchronously and exports the same inline WebP images.
export function createHakuRenderer(host: HTMLElement) {
  const painters = new Map<number, Wind>()
  const pending = new Set<number>()
  let disposed = false

  async function prepare(slot: number) {
    const variable = slot === 1 ? '--cover-art' : '--am-art-' + slot
    const url = getComputedStyle(host)
      .getPropertyValue(variable)
      .trim()
      .replace(/^url\(["']?|["']?\)$/g, '')
    if (!url.startsWith('data:image/webp;base64,')) return
    pending.add(slot)
    try {
      const image = new Image()
      image.src = url
      const [module] = await Promise.all([import('./wind'), image.decode()])
      if (!disposed) {
        const paint = module.bindWind(slot, image, window.devicePixelRatio)
        painters.set(slot, paint)
      }
    } catch {
      // A failed decode must leave the CSS illustration usable without retrying every frame.
      painters.set(slot, undefined)
    } finally {
      pending.delete(slot)
    }
  }

  function draw(
    pen: CanvasRenderingContext2D,
    heading: Element,
    slot: number,
    seconds: number,
    full: boolean,
    width: number,
    height: number
  ) {
    if (!painters.has(slot) && !pending.has(slot)) void prepare(slot)
    const windOnly = !!host.closest('[data-haku-wind-only]')
    pen.clearRect(0, 0, width, height)
    pen.save()
    pen.scale(width / 600, height / 200)
    const gust = drawWeather(pen, slot, seconds, full, heading, windOnly)
    painters.get(slot)?.(pen, seconds, full ? 1 : 0.53, gust)
    pen.restore()
  }

  return {
    draw,
    dispose() {
      disposed = true
      painters.clear()
    }
  }
}
