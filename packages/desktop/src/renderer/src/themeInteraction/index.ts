import type { InteractionOptions } from '@shared/themeExperience'
import { sceneFor, type Cue } from '../themeExperience/registry'
import { painter } from './paint'
import { arcFor } from './arcs'
import { spineTrail } from './kimimaro'
import { techniqueAt } from './jujutsu'
import { coverBounds, coverScene, coverSelector, hasCovers } from '../themeCovers/library'

const crossing = 'autumnmark.valley.crossing'

export function storyStep(effect: string, state: number, side: number) {
  if (effect === 'ripple') return { step: state, next: (state + 1) % 3, complete: state === 2 }
  if (effect === 'lights') {
    const complete = state === -side
    return { step: Number(complete), next: complete ? 0 : side, complete }
  }
  return { step: 0, next: 0, complete: true }
}

export function attachInteraction(host: HTMLElement, id: string, options: InteractionOptions,
  play: (cue: Cue) => void, respectReduced: boolean, pauseTyping: boolean) {
  const scene = sceneFor(id)
  if (!scene || options.level === 'off') return
  const preset = scene
  const effect = scene.effect
  const arc = arcFor(effect)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  const { signal } = controller
  const capture = { capture: true, passive: true, signal }
  const brush = painter(host, scene, options.level === 'full')
  const kimimaro = id === 'kimimaro'
  const jujutsu = id === 'jujutsu'
  const hinata = id === 'hinata'
  const clickEffect = hinata ? 'twin-lions' : kimimaro ? 'spikes' : 'click'
  const trail = kimimaro && options.hover ? spineTrail(host, options.level === 'full') : undefined
  let state = 0
  let previousCover: Element | null = null
  let composing = false
  let active = true
  let lastHover = -Infinity
  let lastClick = -Infinity
  let lastType = -Infinity
  let lastEmber = -Infinity
  let down: { x: number; y: number } | undefined
  let pending = 0
  let title: Element | null = null
  let headingFrame = 0
  const animations = new Set<Animation>()
  const available = () => active && !document.hidden && !composing && !(respectReduced && reduced.matches)
  const heading = () => host.querySelector('.mu-container > h1:is(.mu-atx-heading,.mu-setext-heading):first-of-type')
  const muted = () => pauseTyping && performance.now() - lastType < 1500
  const excluded = 'button, a, input, select, textarea, video, audio, .mu-link, .mu-inline-image, .mu-embedded-image, .mu-embedded-video, [role="button"]'
  function clear() {
    window.clearTimeout(pending)
    cancelAnimationFrame(headingFrame)
    brush.reset()
    trail?.reset()
    for (const animation of animations) animation.cancel()
    animations.clear()
    down = undefined
  }
  function move(element: Element, x: number, y: number) {
    const animation = element.animate([{ translate: '0 0' }, { translate: x + 'px ' + y + 'px' }, { translate: '0 0' }],
      { duration: 930, easing: 'ease-out', composite: 'add' })
    animations.add(animation)
    animation.oncancel = animation.onfinish = () => animations.delete(animation)
  }
  function gesture(event: MouseEvent) {
    const start = down
    down = undefined
    const doubleClick = kimimaro && options.click && event.detail === 2
    if (!available() || !start || !(event.target instanceof Element) ||
      event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return
    if (!doubleClick && (event.detail !== 1 || performance.now() - lastClick < 150)) return
    const point = { x: event.clientX, y: event.clientY }
    if (!doubleClick && options.writing && event.target.matches('.mu-task-list-checkbox:checked')) {
      brush.draw(point, jujutsu ? 'flash' : 'reward')
      play('task')
      return
    }
    if (event.target.closest(excluded) || muted()) return
    // Chromium has already selected the word by the time the second click arrives.
    if (!doubleClick && document.getSelection()?.isCollapsed === false) return
    const title = hasCovers(id) ? event.target.closest(coverSelector) : heading()
    const cover = (options.scene || hinata || jujutsu) && title
      ? (jujutsu ? title.getBoundingClientRect() : coverBounds(title)) : undefined
    const x = cover ? (point.x - cover.left) / cover.width : -1
    const y = cover ? (point.y - cover.top) / cover.height : -1
    const valley = id === 'valley-rift' || id === 'valley-reunion' || effect === 'ripple' || effect === 'lights'
    const onCover = cover && x >= (valley || jujutsu ? 0 : 0.46) && x <= 1 && y >= (valley ? 0.36 : 0) && y <= 1
    if (onCover ? !options.scene || doubleClick : !options.click) return
    lastClick = performance.now()
    if (onCover) {
      const artwork = title ? coverScene(id, title, preset) : preset
      const side = x < 0.5 ? -1 : 1
      const result = storyStep(hinata ? 'twin-lions' : artwork.effect, previousCover === title ? state : 0, side)
      previousCover = title
      state = result.next
      const reunion = id === 'valley-reunion' && artwork.effect === 'lights' && result.complete && sessionStorage.getItem(crossing) === 'landed'
      brush.draw(point, hinata ? 'twin-lions' : 'scene', cover, reunion ? 2 : result.step, side, artwork)
      play('scene')
      window.clearTimeout(pending)
      if (result.complete) pending = window.setTimeout(() => {
        if (!available() || muted()) return
        if (id === 'valley-rift' && artwork.effect === 'ripple') sessionStorage.setItem(crossing, 'landed')
        if (reunion) sessionStorage.removeItem(crossing)
        play('story')
      }, valley ? 1060 : 360)
      if (effect === 'ink') {
        for (const cloud of host.querySelectorAll('.am-title-fx .am-haze')) move(cloud, 62, -8)
      }
    } else if (doubleClick) {
      brush.draw(point, 'forest')
    } else {
      const kind = jujutsu ? techniqueAt(event.target, point) : clickEffect
      const artwork = arc && title ? coverScene(id, title, preset) : preset
      brush.draw(point, kind, undefined, 0, 1, artwork)
      play('tap')
    }
  }
  function hover(event: PointerEvent) {
    if (event.buttons || event.pointerType === 'touch' || !available() || muted() ||
      !(event.target instanceof Element) || event.target.closest(excluded)) {
      trail?.reset()
      return
    }
    const { clientX: x, clientY: y } = event
    trail?.follow({ x, y })
    if (performance.now() - lastHover < 115) return
    lastHover = performance.now()
    if (!trail) brush.draw({ x, y }, jujutsu ? 'dust' : 'hover')
    if (arc) return
    for (const el of host.querySelectorAll('.am-fall, .am-butterfly, .am-haze')) {
      if (animations.size >= 10) break
      const rect = el.getBoundingClientRect()
      const dx = rect.left + rect.width / 2 - x
      const dy = rect.top + rect.height / 2 - y
      if (Math.hypot(dx, dy) < 100) move(el, Math.sign(dx || 1) * 35, dy * 0.4 - 9)
    }
  }
  function celebrate(cue: 'save' | 'heading' | 'milestone') {
    if (!options.writing || !available()) return
    const bounds = host.getBoundingClientRect()
    const top = Math.max(bounds.top, 0)
    const first = cue === 'heading' ? heading() : null
    const box = first ? (jujutsu ? first.getBoundingClientRect() : coverBounds(first)) : undefined
    const point = { x: bounds.left + bounds.width * 0.72, y: top + 64 }
    if (first && box) {
      const focus = { x: box.left + box.width * 0.7, y: box.top + box.height * 0.55 }
      const artwork = arc || jujutsu ? coverScene(id, first, preset) : preset
      brush.draw(arc ? focus : point, 'scene', box, 0, 1, artwork)
    } else if (cue === 'save' && jujutsu) brush.draw(point, 'stamp')
    else if (cue === 'save' && kimimaro) brush.draw(point, 'seal')
    else if (cue === 'save') brush.draw(point, 'save', new DOMRect(bounds.left, top, bounds.width, 36))
    else brush.draw(point, jujutsu ? 'flash' : 'reward')
    play(cue)
  }
  if (options.click || options.scene || options.writing) {
    host.addEventListener('pointerdown', event => {
      if (hinata) clear()
      down = event.isPrimary ? { x: event.clientX, y: event.clientY } : undefined
    }, capture)
    host.addEventListener('click', gesture, capture)
  }
  if (options.hover) host.addEventListener('pointermove', hover, capture)
  if (trail) {
    host.addEventListener('pointerdown', trail.reset, capture)
    host.addEventListener('pointerleave', trail.reset, { signal })
    host.addEventListener('pointercancel', trail.reset, capture)
    host.addEventListener('compositionstart', trail.reset, capture)
    if (pauseTyping) host.addEventListener('beforeinput', trail.reset, capture)
  }
  host.addEventListener('compositionstart', () => {
    composing = true
    if (hinata) clear()
  }, capture)
  host.addEventListener('compositionend', () => { composing = false }, capture)
  host.addEventListener('beforeinput', () => {
    if (hinata && pauseTyping) clear()
    lastType = performance.now()
    if (options.writing) title = heading()
  }, capture)
  host.addEventListener('input', event => {
    lastType = performance.now()
    if (!options.writing || composing) return
    const ember = jujutsu && !pauseTyping && event instanceof InputEvent && event.inputType.startsWith('insert')
    cancelAnimationFrame(headingFrame)
    headingFrame = requestAnimationFrame(() => {
      if (signal.aborted || !available()) return
      if (!title && heading()) {
        celebrate('heading')
        return
      }
      if (!ember || lastType - lastEmber < 90) return
      const selection = document.getSelection()
      if (!selection?.isCollapsed || !selection.rangeCount || !host.contains(selection.anchorNode)) return
      const caret = selection.getRangeAt(0).getBoundingClientRect()
      if (!caret.height) return
      lastEmber = lastType
      brush.draw({ x: caret.left, y: caret.bottom }, 'dust')
    })
  }, capture)
  document.addEventListener('scroll', clear, capture)
  document.addEventListener('visibilitychange', clear, { signal })
  reduced.addEventListener('change', clear, { signal })
  return {
    celebrate,
    setActive(value: boolean) {
      active = value
      if (!active) clear()
    },
    dispose() {
      controller.abort()
      clear()
    }
  }
}
