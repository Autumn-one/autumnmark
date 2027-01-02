import { themePlugin } from '@shared/themePlugin'
import { pluginFrame } from '../themeExperience/pluginFrame'
import { type InteractionOptions } from '@shared/themeExperience'
import { sceneFor, type Cue } from '../themeExperience/registry'
import { painter } from './paint'
import { pointerGestures } from './pointer'
import { selectionArt } from './selection'
import { hoverTrail } from './hoverTrail'
import { coverBounds } from '../themeCovers/library'

export function attachInteraction(host: HTMLElement, id: string, options: InteractionOptions,
  play: (cue: Cue) => void, respectReduced: boolean, pauseTyping: boolean, activePane = () => true,
  pointerReady = () => true) {
  const plugin = themePlugin(id)
  if (plugin && options.level !== 'off') {
    let active: boolean | 'hidden' = true
    const { send, dispose, changeDocument } = pluginFrame(host, plugin, {
      layer: 'interaction', settings: { ...options, reduce: respectReduced, pause: pauseTyping }, play, active: activePane, pointerReady
    })
    return {
      bufferedScroll: (progress: number) => send('progress', progress),
      focus: () => send('focus'),
      setActive(state: boolean | 'hidden') {
        active = state
        send('active', state)
      },
      changeDocument: (previous: boolean, slot = 1) => changeDocument(previous, slot, active),
      celebrate: (cue: Cue) => send('celebrate', cue),
      dispose
    }
  }
  const scene = sceneFor(id)
  if (!scene || options.level === 'off') return
  const effect = scene.effect

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  const { signal } = controller
  const capture = { capture: true, passive: true, signal }

  const brush = painter(host, scene, options.level === 'full')

  const full = options.level === 'full'

  let composing = false
  let activity: boolean | 'hidden' = true
  let lastDisturbance = -Infinity
  let lastClick = -Infinity
  let lastType = -Infinity
  let down: { x: number; y: number } | undefined
  let pending = 0
  let title: Element | null = null
  let headingFrame = 0
  const animations = new Set<Animation>()
  const available = (allowInactive = false) =>
    (allowInactive ? activity !== 'hidden' : activity === true) &&
    !document.hidden && !composing && !(respectReduced && reduced.matches)
  const heading = () => host.querySelector('.mu-container > h1:is(.mu-atx-heading,.mu-setext-heading):first-of-type')
  const muted = () => pauseTyping && performance.now() - lastType < 1500
  const excluded = 'button, a, input, select, textarea, video, audio, .mu-link, .mu-inline-image, .mu-embedded-image, .mu-embedded-video, [role="button"]'
  const allowed = (allowInactive = false) => available(allowInactive) && !muted()

  const pointer = pointerGestures(host, id, scene, options, allowed, activePane, excluded, signal, pointerReady)
  const trail = options.hover
    ? (hoverTrail(host, scene, full))
    : undefined
  const selection = options.selection ? selectionArt(host, id, scene, options.level === 'full', available, muted, signal) : undefined

  function reset() {
    pointer?.reset()
    selection?.reset()
    clear()
  }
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
    if (pointer?.suppressTap() || !available(true) || !start || !(event.target instanceof Element) ||
      event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return
    if (event.detail !== 1 || performance.now() - lastClick < 150) return
    const point = { x: event.clientX, y: event.clientY }
    if (options.writing && event.target.matches('.mu-task-list-checkbox:checked')) {
      brush.draw(point, 'reward')
      play('task')
      return
    }
    if (event.target.closest(excluded) || muted()) return
    if (document.getSelection()?.isCollapsed === false) return

    const title = heading()
    const cover = options.scene && title ? coverBounds(title) : undefined
    const x = cover ? (point.x - cover.left) / cover.width : -1
    const y = cover ? (point.y - cover.top) / cover.height : -1

    const onCover = cover && x >= 0.46 && x <= 1 && y >= 0 && y <= 1
    if (onCover ? !options.scene : !options.click) return
    lastClick = performance.now()
    if (onCover) {
      brush.draw(point, 'scene', cover)
      play('scene')
      window.clearTimeout(pending)
      pending = window.setTimeout(() => {
        if (!available() || muted()) return

        play('story')
      }, 360)
      if (effect === 'pineMoon') {
        for (const cloud of host.querySelectorAll('.am-title-fx .am-haze')) move(cloud, 62, -8)
      }
    } else {
      brush.draw(point, 'click')
      play('tap')
    }
  }
  function secondaryGesture(event: MouseEvent, kind: 'context' | 'double') {
    if (kind === 'double' && pointer?.suppressTap()) return
    if (event.button !== (kind === 'context' ? 2 : 0) || !available(true) || muted() ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      !(event.target instanceof Element) || event.target.closest(excluded)) return
    // Native word selection is already active on dblclick. Leave it and the context menu untouched.
    clear()

    brush.draw({ x: event.clientX, y: event.clientY }, kind)
  }
  function hover(event: PointerEvent) {
    if (event.buttons || event.pointerType === 'touch' || !pointerReady() || !available() || muted() ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      !(event.target instanceof Element) || event.target.closest(excluded)) {
      trail?.reset()
      return
    }
    const { clientX: x, clientY: y } = event
    trail?.follow({ x, y }, event.target)
    const now = performance.now()
    if (now - lastDisturbance < 115 || animations.size >= 10) return
    lastDisturbance = now
    const layer = host.querySelector(':scope > .theme-motion-scene')
    if (!layer) return
    const nearby = []
    for (const el of layer.querySelectorAll('.am-fall, .am-butterfly, .am-haze')) {
      if (animations.size + nearby.length >= 10) break
      const rect = el.getBoundingClientRect()
      const dx = rect.left + rect.width / 2 - x
      const dy = rect.top + rect.height / 2 - y
      if (Math.hypot(dx, dy) < 100) nearby.push({ el, dx, dy })
    }
    for (const { el, dx, dy } of nearby) move(el, Math.sign(dx || 1) * 35, dy * 0.4 - 9)
  }
  function celebrate(cue: 'save' | 'heading' | 'milestone') {
    if (!options.writing || !available()) return
    const bounds = host.getBoundingClientRect()
    const top = Math.max(bounds.top, 0)
    const first = cue === 'heading' ? heading() : null
    const box = first ? coverBounds(first) : undefined
    const point = { x: bounds.left + bounds.width * 0.72, y: top + 64 }
    if (first && box) {
      const focus = { x: box.left + box.width * 0.7, y: box.top + box.height * 0.55 }
      brush.draw(focus, 'scene', box)
    } else if (cue === 'save') brush.draw(point, 'save', new DOMRect(bounds.left, top, bounds.width, 36))
    else brush.draw(point, 'reward')
    play(cue)
  }
  if (options.click || options.scene || options.writing) {
    host.addEventListener('pointerdown', event => {
      down = event.isPrimary ? { x: event.clientX, y: event.clientY } : undefined
    }, capture)
    host.addEventListener('click', gesture, capture)
  }
  if (options.click) {
    host.addEventListener('dblclick', event => secondaryGesture(event, 'double'), capture)
    host.addEventListener('contextmenu', event => secondaryGesture(event, 'context'), capture)
  }

  if (trail) {
    host.addEventListener('pointermove', hover, capture)
    host.addEventListener('pointerdown', trail.reset, capture)
    host.addEventListener('pointerleave', trail.reset, { signal })
    host.addEventListener('pointercancel', trail.reset, capture)
    window.addEventListener('blur', trail.reset, { signal })
    host.addEventListener('compositionstart', trail.reset, capture)
    if (pauseTyping) host.addEventListener('beforeinput', trail.reset, capture)
  }
  host.addEventListener('compositionstart', () => {
    composing = true
    pointer?.reset()
    selection?.reset()
  }, capture)

  host.addEventListener('compositionend', () => { composing = false }, capture)

  host.addEventListener('beforeinput', () => {
    if (pauseTyping) pointer?.reset()
    selection?.reset()

    lastType = performance.now()
    if (options.writing) title = heading()
  }, capture)
  host.addEventListener('input', () => {
    lastType = performance.now()
    if (!options.writing || composing) return

    cancelAnimationFrame(headingFrame)
    headingFrame = requestAnimationFrame(() => {
      if (signal.aborted || !available()) return
      if (!title && heading()) {
        celebrate('heading')
        return
      }
    })
  }, capture)
  document.addEventListener('scroll', () => {
    pointer?.scroll()
    clear()
  }, capture)
  function refreshVisibility() {
    reset()
    if (available()) selection?.refresh()
  }
  document.addEventListener('visibilitychange', refreshVisibility, { signal })
  reduced.addEventListener('change', refreshVisibility, { signal })
  return {
    celebrate,
    bufferedScroll: undefined,
    focus: undefined,
    changeDocument() {
      composing = false
      lastDisturbance = -Infinity
      lastClick = -Infinity
      lastType = -Infinity
      title = null
      refreshVisibility()
    },
    setActive(value: boolean | 'hidden') {
      activity = value
      if (activity !== true) reset()
      else selection?.refresh()
    },
    dispose() {
      controller.abort()
      reset()
    }
  }
}
