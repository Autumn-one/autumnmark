import { coverScene, coverSelector } from '../themeCovers/library'
import { scenes } from '../themeExperience/registry'
import { drawStorm, isStorm } from './storm'

export function attachValleyStorm(host: HTMLElement, canvas: HTMLCanvasElement, full: boolean) {
  const pen = canvas.getContext('2d')
  if (!pen) return
  let frame = 0
  let previous = 0
  let elapsed = 0
  let nextCheck = 0
  let effect = scenes['valley-scar'].effect
  let visible = false
  const interval = 1000 / (full ? 36 : 20)

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (now - previous < interval || !pen) return

    // Pinning a new illustration changes only the stylesheet, not the heading or its dimensions.
    if (now >= nextCheck) {
      const title = host.querySelector(coverSelector)
      const preset = scenes['valley-scar']
      const updated = title ? coverScene('valley-scar', title, preset).effect : preset.effect
      if (effect !== updated) elapsed = 0
      effect = updated
      nextCheck = now + 120
    }
    if (previous) elapsed += Math.min(now - previous, 100) / 1000
    previous = now
    pen.clearRect(0, 0, canvas.width, canvas.height)
    if (isStorm(effect)) drawStorm(pen, effect, canvas.width, canvas.height, elapsed, full)
  }

  function refresh() {
    if (visible && !host.hasAttribute('data-motion-paused')) {
      if (!frame) frame = requestAnimationFrame(tick)
    } else {
      cancelAnimationFrame(frame)
      previous = frame = 0
    }
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio > 0
    refresh()
  })
  intersection.observe(canvas)
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    const ratio = Math.min(window.devicePixelRatio, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  })
  resize.observe(canvas)

  return {
    refresh,
    dispose() {
      intersection.disconnect()
      resize.disconnect()
      cancelAnimationFrame(frame)
    }
  }
}
