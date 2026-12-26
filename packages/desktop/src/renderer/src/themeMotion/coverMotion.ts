import { coverSelector, touchesHeading } from '../themeCovers/library'
import { tempestWind } from '../themeInteraction/tempest'
import { drawHorizon } from '../themeInteraction/eren/scenes'
import { starWind } from '../themeInteraction/dorothy/scenes'
import { drawMagic } from '../themeInteraction/mar/scenes'
import { drawRoses } from '../themeInteraction/geass'
import { driftingAsh } from '../themeInteraction/berserk/scenes'
import { coverSparks } from '../themeInteraction/monv'
import { celestialDust } from '../themeInteraction/huang/scenes'
import { willowDew } from '../themeInteraction/willow/scenes'
import { jadeDust } from '../themeInteraction/shiYi'
import { prepareMulberry } from '../themeInteraction/fireMulberry/sprites'
import { mulberryLights } from '../themeInteraction/fireMulberry/scenes'
import { jadeLights } from '../themeInteraction/doublePupils/ink'
import { duelLights } from '../themeInteraction/twinShi/scenes'
import { driftingSand } from '../themeInteraction/sandBone/scenes'
import { drawSpores } from '../themeInteraction/parasyte/scenes'
import { drawHinataInk } from './hinataInk'
import { createHakuRenderer } from './haku'
import { createNamekRenderer } from './namek'
import { drawFujihana } from './fujihana'
import { isAnimeTheme, type AnimeTheme } from '@shared/themeExperience'
import { coverPainter } from '../themeInteraction/anime/ambient'

interface Cover {
  pen: CanvasRenderingContext2D
  slot: number
  start: number
  width: number
  height: number
  paint?: ReturnType<typeof coverPainter>
  text: DOMRect
}

// The overlay lives outside Muya so editing, copying and exporting never include a canvas.
export function attachCoverMotion(
  host: HTMLElement,
  layer: HTMLElement,
  full: boolean,
  theme: 'monv' | 'hinata' | 'fujihana' | 'haku' | 'eren' | 'berserk' | 'shi-yi' | 'huo-linger' | 'twin-shi' | 'double-pupils' | 'huang-tiandi' | 'willow-god' | 'sand-bone' | 'dorothy' | 'mar-heaven' | 'parasyte' | 'tempest' | 'code-geass' | 'namek-awakening' | AnimeTheme
) {
  const haku = theme === 'haku' ? createHakuRenderer(host) : undefined
  if (theme === 'huo-linger') void prepareMulberry()
  const namek = theme === 'namek-awakening' ? createNamekRenderer(host, full) : undefined
  const visible = new Map<Element, Cover>()
  const observed = new Set<Element>()
  const interval = 1000 / (full ? 32 : 20)
  let frame = 0
  let previous = 0
  let elapsed = 0
  let nextLayout = 0

  function layout(heading: Element, cover: Cover, origin: DOMRect) {
    const style = getComputedStyle(heading, '::before')
    const slot = Number(style.getPropertyValue('--am-slot')) || 1
    if (slot !== cover.slot) {
      if (namek) cover.pen.clearRect(0, 0, cover.width, cover.height)
      cover.start = elapsed
      cover.slot = slot
      cover.pen.canvas.dataset.slot = String(slot)
    }
    const bounds = heading.getBoundingClientRect()
    const text = heading.querySelector(':scope > .mu-content')?.getBoundingClientRect() ?? bounds
    const artWidth = parseFloat(style.width) || bounds.width
    let width = artWidth
    let x = bounds.left + (parseFloat(style.left) || 0)
    if (theme === 'code-geass') {
      x = bounds.left
      width = bounds.width
    } else if (theme === 'hinata') {
      // Each illustration leaves a different amount of clear paper on its left.
      const gutter = [0.29, 0.4, 0.34, 0.31, 0.19][slot - 1]
      width = Math.min(
        bounds.width * 0.55,
        Math.max(bounds.width * 0.36, bounds.width - artWidth * (1 - gutter))
      )
      x = bounds.left
    }
    const height = Math.min(bounds.height, parseFloat(style.height) || bounds.height)
    const top = bounds.top + (theme === 'monv' ? 0 : (bounds.height - height) / 2)
    const canvas = cover.pen.canvas
    const left = x - origin.left + 'px'
    const offset = top - origin.top + 'px'
    if (canvas.style.left !== left) canvas.style.left = left
    if (canvas.style.top !== offset) canvas.style.top = offset
    cover.text = new DOMRect(text.left - x, text.top - top, text.width, text.height)
    const ratio = Math.min(window.devicePixelRatio, 2)
    const pixels = Math.round(width * ratio)
    const rows = Math.round(height * ratio)
    if (canvas.width !== pixels || canvas.height !== rows) {
      canvas.width = pixels
      canvas.height = rows
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
      cover.pen.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    cover.width = width
    cover.height = height
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (now - previous < interval) return
    if (previous) elapsed += Math.min(now - previous, 100) / 1000
    previous = now
    // A new pin or rotation only changes the stylesheet, with no DOM resize.
    if (now >= nextLayout) {
      const origin = layer.getBoundingClientRect()
      for (const [heading, cover] of visible) layout(heading, cover, origin)
      nextLayout = now + 120
    }
    for (const [heading, { pen, slot, start, width, height, text, paint }] of visible) {
      if (width <= 0 || height <= 0) continue
      const seconds = elapsed - start
      if (paint) paint(slot, seconds, full, width, height)
      else if (namek) namek.draw(pen, slot, seconds, width, height)
      else if (haku) haku.draw(pen, heading, slot, seconds, full, width, height)
      else if (theme === 'tempest') tempestWind(pen, slot, seconds, full, width, height)
      else if (theme === 'eren') drawHorizon(pen, slot, seconds, full, width, height, text)
      else if (theme === 'dorothy') starWind(pen, slot, seconds, full, width, height)
      else if (theme === 'mar-heaven') drawMagic(pen, slot, seconds, full, width, height)
      else if (theme === 'code-geass') drawRoses(pen, slot, seconds, full, width, height)
      else if (theme === 'berserk') driftingAsh(pen, slot, seconds, full, width, height)
      else if (theme === 'monv') coverSparks(pen, slot, seconds, full, width, height)
      else if (theme === 'huang-tiandi') celestialDust(pen, slot, seconds, full, width, height)
      else if (theme === 'willow-god') willowDew(pen, slot, seconds, full, width, height)
      else if (theme === 'shi-yi') jadeDust(pen, seconds, full, width, height)
      else if (theme === 'huo-linger') mulberryLights(pen, slot, seconds, full, width, height)
      else if (theme === 'double-pupils') jadeLights(pen, slot, seconds, full, width, height)
      else if (theme === 'twin-shi') duelLights(pen, slot, seconds, full, width, height)
      else if (theme === 'sand-bone') driftingSand(pen, slot, seconds, full, width, height)
      else if (theme === 'parasyte') drawSpores(pen, slot, seconds, full, width, height)
      else if (theme === 'hinata') drawHinataInk(pen, slot, seconds, full, width, height, text)
      else drawFujihana(pen, slot, seconds, full, width, height, text)
    }
  }

  function refresh() {
    nextLayout = 0
    if (visible.size && !host.hasAttribute('data-motion-paused')) {
      if (!frame) frame = requestAnimationFrame(tick)
    } else {
      cancelAnimationFrame(frame)
      frame = previous = 0
    }
  }

  function remove(heading: Element) {
    visible.get(heading)?.pen.canvas.remove()
    visible.delete(heading)
  }

  const intersection = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !observed.has(target)) {
        remove(target)
      } else if (!visible.has(target)) {
        const canvas = document.createElement('canvas')
        const pen = canvas.getContext('2d')
        if (!pen) continue
        const paint = isAnimeTheme(theme) ? coverPainter(pen, theme) : undefined
        canvas.className = paint ? 'am-anime' : 'am-' + theme
        layer.append(canvas)
        visible.set(target, { pen, paint, slot: 0, start: 0, width: 0, height: 0, text: new DOMRect() })
      }
    }
    refresh()
  })

  function sync() {
    const headings = new Set(host.querySelectorAll(coverSelector))
    for (const heading of observed) {
      if (headings.has(heading)) continue
      intersection.unobserve(heading)
      observed.delete(heading)
      remove(heading)
    }
    for (const heading of headings) {
      if (observed.has(heading)) continue
      intersection.observe(heading)
      observed.add(heading)
    }
    refresh()
  }

  const changes = new MutationObserver((records) => {
    if (records.some(touchesHeading)) sync()
  })
  changes.observe(host, { subtree: true, childList: true })
  sync()
  return {
    refresh,
    dispose() {
      haku?.dispose()
      namek?.dispose()
      changes.disconnect()
      intersection.disconnect()
      cancelAnimationFrame(frame)
    }
  }
}
