import type { bindCover } from './motion'

type Painter = ReturnType<typeof bindCover>

export function createNamekRenderer(host: HTMLElement, full: boolean) {
  const painters = new Map<number, Painter | undefined>()
  let disposed = false

  async function prepare(slot: number) {
    // The fifth illustration may arrive later than the initial theme stylesheet.
    const variable = slot === 1 ? '--cover-art' : '--am-art-5'
    const url = getComputedStyle(host)
      .getPropertyValue(variable)
      .trim()
      .replace(/^url\(["']?|["']?\)$/g, '')
    if (!url.startsWith('data:image/webp;base64,')) return
    painters.set(slot, undefined)
    try {
      const img = new Image()
      img.src = url
      const [motion] = await Promise.all([import('./motion'), img.decode()])
      if (disposed || img.naturalWidth !== 1800 || img.naturalHeight !== 600) return
      const paint = motion.bindCover(img, slot === 5, full)
      painters.set(slot, paint)
    } catch {
      // Leave the CSS illustration in place if the pack or canvas is unavailable.
    }
  }

  return {
    draw(pen: CanvasRenderingContext2D, slot: number, seconds: number, width: number, height: number) {
      if (slot !== 1 && slot !== 5) return
      if (!painters.has(slot)) void prepare(slot)
      painters.get(slot)?.(pen, seconds, width, height)
    },
    dispose() {
      disposed = true
      painters.clear()
    }
  }
}
