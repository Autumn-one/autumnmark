import type { AnimeTheme, InteractionOptions } from '@shared/themeExperience'
import { coverBounds, coverSelector } from '../../themeCovers/library'
import type { Cue } from '../../themeExperience/registry'
import type { painter } from '../paint'
import { animeTrail } from './trail'

export function animeGestures(host: HTMLElement, theme: AnimeTheme, options: InteractionOptions,
  draw: ReturnType<typeof painter>['draw'], play: (cue: Cue) => void, allowed: () => boolean,
  excluded: string, capture: AddEventListenerOptions) {
  const trail = animeTrail(host, theme, options.level === 'full')
  let single = 0
  let hover = 0
  let story = 0
  let hovered: Element | undefined
  let angle = -0.46

  function resetHover() {
    window.clearTimeout(hover)
    hovered = undefined
    trail.reset()
  }

  function clear() {
    resetHover()
    window.clearTimeout(single)
    window.clearTimeout(story)
  }

  function blocked(event: MouseEvent) {
    return !allowed() || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey ||
      !(event.target instanceof Element) || !!event.target.closest(excluded)
  }

  function pointerDown() {
    angle = trail.angle()
    resetHover()
  }

  function click(event: MouseEvent) {
    const point = { x: event.clientX, y: event.clientY, angle }
    const onCover = options.scene && event.target instanceof Element && !!event.target.closest(coverSelector)
    if (!options.click && !onCover) return
    // Wait through the desktop double-click interval without delaying native selection.
    window.clearTimeout(single)
    single = window.setTimeout(() => {
      if (!allowed()) return
      draw(point, 'click')
      play(onCover ? 'scene' : 'tap')
      if (onCover) {
        window.clearTimeout(story)
        story = window.setTimeout(() => {
          if (allowed()) play('story')
        }, 900)
      }
    }, 500)
  }

  function move(event: PointerEvent) {
    if (event.buttons || event.pointerType === 'touch' || blocked(event) || !(event.target instanceof Element)) {
      resetHover()
      return
    }
    const point = { x: event.clientX, y: event.clientY }
    trail.follow(point)
    window.clearTimeout(hover)
    const cover = event.target.closest(coverSelector)
    if (!cover) hovered = undefined
    if (!options.scene || !cover || hovered === cover) return
    hover = window.setTimeout(() => {
      if (!allowed() || !cover.isConnected || !cover.matches(':hover')) return
      const bounds = coverBounds(cover)
      if (!bounds.width || !bounds.height) return
      hovered = cover
      draw(point, 'hover', bounds)
    }, 710)
  }

  host.addEventListener('mousedown', event => {
    if (event.detail === 2) window.clearTimeout(single)
  }, capture)
  if (options.click) {
    host.addEventListener('dblclick', event => {
      if (event.button !== 0 || blocked(event)) return
      clear()
      draw({ x: event.clientX, y: event.clientY }, 'double')
    }, capture)
    host.addEventListener('contextmenu', event => {
      if (blocked(event)) return
      clear()
      draw({ x: event.clientX, y: event.clientY }, 'context')
    }, capture)
  }
  if (options.hover) {
    host.addEventListener('pointermove', move, capture)
    host.addEventListener('pointerleave', resetHover, capture)
    host.addEventListener('pointercancel', resetHover, capture)
  }
  window.addEventListener('blur', clear, capture)
  return { clear, pointerDown, click }
}
