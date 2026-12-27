import { isAnimeTheme, type InteractionOptions } from '@shared/themeExperience'
import { prepareMulberry } from './fireMulberry/sprites'
import { prepareStamps } from './doublePupils/stamps'
import { animeGestures } from './anime/gestures'
import { sceneFor, type Cue } from '../themeExperience/registry'
import { startGust } from '../themeMotion/haku/weather'
import { painter } from './paint'
import { prepareHuang } from './huang/art'
import { prepareMoon } from './moon/textures'
import { prepareDanxin } from './danxin/brush'
import { prepareWillow } from './willow/art'
import { prepareShiYi } from './shiYi/ink'
import { prepareWind } from './dorothy/magic'
import { pageTimes } from './gearFourth'
import { prepareHands } from './gearFourth/hands'
import { prepareGates } from './eightGates/sprites'
import { prepareHeaven } from './heaven/textures'
import { youjiTimes } from './youji'
import { prepareYouji } from './youji/sprites'
import { sixPathTimes } from './sixPaths'
import { prepareMadara } from './madara'
import { prepareShisui } from './shisui/ink'
import { writingTimes } from './shisui/reactions'
import { prepareShanks } from './shanks/art'
import { timings as shanksTimings } from './shanks/effects'
import { chapterSlot } from './bijuu'
import { prepareLions } from './moonLions/art'
import { pointerGestures } from './pointer'
import { selectionArt } from './selection'
import { arcFor } from './arcs'
import { spineTrail } from './boneSpurs/whip'
import { prepareGrove, prepareJoints, prepareSpurs } from './boneSpurs/spurs'
import { fernSelection } from './boneSpurs/selectAll'
import { hoverTrail } from './hoverTrail'
import { techniqueAt } from './jujutsu'
import { chapterScene, cutBounds } from './fujihana'
import { coverBounds, coverScene, coverSelector, hasCovers } from '../themeCovers/library'

const crossing = 'autumnmark.valley.crossing'

export function storyStep(effect: string, state: number, side: number, slot = 1) {
  if (effect === 'ripple' && slot <= 2) return { step: state, next: (state + 1) % 3, complete: state === 2 }
  if (effect === 'lights' && (slot === 1 || slot === 5)) {
    const complete = state === -side
    return { step: Number(complete), next: complete ? 0 : side, complete }
  }
  return { step: 0, next: 0, complete: true }
}

export function attachInteraction(host: HTMLElement, id: string, options: InteractionOptions,
  play: (cue: Cue) => void, respectReduced: boolean, pauseTyping: boolean, activePane = () => true) {
  const scene = sceneFor(id)
  if (!scene || options.level === 'off') return
  const preset = scene
  const effect = scene.effect
  const gates = effect === 'eightGates'
  if (gates) void prepareGates()
  const gear = effect === 'gearFourth'
  if (gear) void prepareHands()
  if (effect === 'fireMulberry') void prepareMulberry()
  const wind = effect === 'westWind'
  if (wind) void prepareWind()
  if (effect === 'heavenWheel') prepareHeaven(options.middle || options.scene || options.writing)
  if (effect === 'shiYi') prepareShiYi()
  const arc = arcFor(effect)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  const { signal } = controller
  const capture = { capture: true, passive: true, signal }
  const anime = isAnimeTheme(id) ? id : undefined
  const brush = painter(host, scene, options.level === 'full')
  const kimimaro = id === 'kimimaro'
  const jujutsu = id === 'jujutsu'
  const shanks = effect === 'shanks'
  if (shanks) void prepareShanks()
  const bijuu = effect === 'bijuu'
  const lions = effect === 'moonLions'
  if (lions) void prepareLions()
  const hinata = id === 'hinata'
  const clickEffect = hinata ? 'twin-lions' : kimimaro ? 'spikes' : 'click'
  const fujihana = id === 'fujihana'
  const chapterTimes = id === 'youji' ? youjiTimes : id === 'six-paths' ? sixPathTimes : undefined
  if (id === 'youji') void prepareYouji()
  const madara = id === 'madara'
  if (madara) void prepareMadara()
  const mar = id === 'mar-heaven'
  const parasyte = id === 'parasyte'
  const tempest = id === 'tempest'
  const moon = effect === 'soulPearl'
  if (moon) void prepareMoon()
  const danxin = effect === 'danxin'
  if (danxin) void prepareDanxin()
  const willow = effect === 'willow'
  if (willow) void prepareWillow()
  const huang = effect === 'huang'
  if (huang) void prepareHuang()
  const pupils = effect === 'doublePupils'
  if (pupils) void prepareStamps()
  const mulberry = effect === 'fireMulberry'
  const duel = huang || pupils || mulberry || effect === 'jietian' || effect === 'shiYi' || effect === 'twinShi' || effect === 'berserk'
  const sandBone = effect === 'sandBone'
  const eren = id === 'eren'
  const geass = id === 'code-geass'
  const shisui = effect === 'shisui'
  if (shisui) void prepareShisui()
  const crow = effect === 'crowMoon'
  const wideGate = willow || danxin
  const caretEffects = chapterTimes || gear || bijuu || shisui || shanks || lions || wind || crow || madara || fujihana || parasyte || eren || tempest || geass || duel || willow || danxin || sandBone
  const full = options.level === 'full'
  if (kimimaro) {
    prepareSpurs()
    if (options.hover || options.flick) prepareJoints()
    if (options.wheel || options.circle) prepareGrove()
  }
  let state = 0
  let previousCover: Element | null = null
  let previousSlot: number | undefined
  let composing = false
  let activity: boolean | 'hidden' = true
  let lastDisturbance = -Infinity
  let lastClick = -Infinity
  let lastType = -Infinity
  let lastEmber = -Infinity
  let down: { x: number; y: number; cover?: Element | null } | undefined
  let pending = 0
  let title: Element | null = null
  let gateTimer = 0
  let pageFrame = 0
  let headingFrame = 0
  let caretFrame = 0
  let rewardFrame = 0
  const animations = new Set<Animation>()
  const available = (allowInactive = false) =>
    (allowInactive ? activity !== 'hidden' : activity === true) &&
    !document.hidden && !composing && !(respectReduced && reduced.matches)
  const heading = () => host.querySelector('.mu-container > h1:is(.mu-atx-heading,.mu-setext-heading):first-of-type')
  const muted = () => pauseTyping && performance.now() - lastType < 1500
  const excluded = 'button, a, input, select, textarea, video, audio, .mu-link, .mu-inline-image, .mu-embedded-image, .mu-embedded-video, [role="button"]'
  const allowed = (allowInactive = false) => available(allowInactive) && !muted()
  const gestures = anime ? animeGestures(host, anime, options, brush.draw, play, allowed, excluded, capture) : undefined
  const pointer = pointerGestures(host, id, scene, options, allowed, activePane, excluded, signal, play)
  const trail = options.hover && !anime
    ? (kimimaro ? spineTrail(host, full, () => pointer?.suppressTrail() ?? false) : hoverTrail(host, scene, full))
    : undefined
  const selection = options.selection ? selectionArt(host, id, scene, options.level === 'full', available, muted, signal) : undefined
  // An explicit Select All command can follow the last keystroke immediately.
  const fern = kimimaro && options.selection
    ? fernSelection(host, full, () => available() && activePane(), signal)
    : undefined
  function reset() {
    cancelAnimationFrame(rewardFrame)
    fern?.stop()
    pointer?.reset()
    selection?.reset()
    clear()
  }
  function clear(keepGate = false) {
    gestures?.clear()
    window.clearTimeout(pending)
    cancelAnimationFrame(headingFrame)
    cancelAnimationFrame(caretFrame)
    if (!keepGate) {
      window.clearTimeout(gateTimer)
      cancelAnimationFrame(pageFrame)
    }
    brush.reset(keepGate)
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
  function shine(heading: Element) {
    const box = heading.getBoundingClientRect()
    const from = { x: box.left, y: box.bottom }
    const to = { x: box.right, y: box.bottom - 4 }
    brush.respond(from, 'cut', chapterScene(heading, preset), cutBounds(from, to))
  }
  function pulseHeading(heading: Element) {
    const box = heading.getBoundingClientRect()
    const page = getComputedStyle(heading, '::after')
    const margin = page.display === 'none' ? 0 : parseFloat(page.width) || 0
    if (mar || wind) {
      const range = document.createRange()
      range.selectNodeContents(heading.querySelector('.mu-content') ?? heading)
      const textEnd = range.getBoundingClientRect().right
      const right = box.right - margin
      const fits = right - textEnd >= 40
      const left = fits ? textEnd : box.left
      const y = fits ? box.top + box.height / 2 : box.bottom
      brush.draw({ x: left, y }, 'chapter', new DOMRect(left, y - 12, right - left, 24))
      return
    }
    const start = { x: box.left, y: box.bottom }
    brush.draw(start, 'nerve', new DOMRect(start.x, start.y - 6, box.width - margin, 12))
  }
  function swipe(event: PointerEvent) {
    const start = down
    if (!start?.cover || !available() || muted() || event.button !== 0 || !event.isPrimary ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !(event.target instanceof Element) ||
      start.cover !== event.target.closest(coverSelector) || event.target.closest(excluded) ||
      document.getSelection()?.isCollapsed === false) return
    const end = { x: event.clientX, y: event.clientY }
    if (Math.hypot(end.x - start.x, end.y - start.y) < 20) return
    const box = coverBounds(start.cover)
    if (Math.min(start.x, end.x) < box.left + box.width * 0.4) return
    const artwork = coverScene(id, start.cover, preset)
    down = undefined
    brush.respond(start, 'cut', artwork, cutBounds(start, end))
    brush.draw(end, 'scene', box, 0, 1, artwork)
    play('scene')
  }
  function crownTask(checkbox: Element) {
    // Muya can scroll the checked row into view on the next frame, clearing pointer effects.
    cancelAnimationFrame(rewardFrame)
    rewardFrame = requestAnimationFrame(() => {
      rewardFrame = requestAnimationFrame(() => {
        if (!available(true) || !host.contains(checkbox) || !checkbox.matches(':checked')) return
        const box = checkbox.getBoundingClientRect()
        const list = checkbox.closest('li')?.parentElement
        if (pupils && list && !list.querySelector('.mu-task-list-checkbox:not(:checked)')) {
          const x = Math.min(box.right + 155, host.getBoundingClientRect().right - 90)
          brush.draw({ x, y: box.top - 48 }, 'allDone')
        }
        brush.draw({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, 'reward')
      })
    })
  }
  if (mulberry && options.writing) {
    host.addEventListener('change', event => {
      const target = event.target
      if (!available(true) || !(target instanceof Element) || !target.matches('.mu-task-list-checkbox:checked')) return
      crownTask(target)
      play('task')
    }, capture)
  }
  function gesture(event: MouseEvent) {
    const start = down
    down = undefined
    if (pointer?.suppressTap() || !available(true) || !start || !(event.target instanceof Element) ||
      event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return
    if (event.detail !== 1 || performance.now() - lastClick < 150) return
    const point = { x: event.clientX, y: event.clientY }
    if (options.writing && !mulberry && event.target.matches('.mu-task-list-checkbox:checked')) {
      if (fujihana) {
        const item = event.target.closest('li')
        const list = item?.parentElement
        if (!item || !list) return
        const box = item.getBoundingClientRect()
        const end = { x: Math.min(point.x + 240, box.right), y: point.y - 5 }
        const artwork = chapterScene(item, preset)
        brush.respond(point, 'cut', artwork, cutBounds(point, end))
        if (!list.querySelector('.mu-task-list-checkbox:not(:checked)')) {
          brush.respond({ x: Math.min(end.x + 38, box.right - 28), y: point.y }, 'stamp', artwork)
        }
      } else if (shisui || mar || pupils) crownTask(event.target)
      else brush.draw(point, jujutsu ? 'flash' : 'reward')
      play('task')
      return
    }
    if (event.target.closest(excluded) || muted()) return
    if (document.getSelection()?.isCollapsed === false) return
    if (gestures) {
      gestures.click(event)
      return
    }
    const title = hasCovers(id) ? event.target.closest(coverSelector) : heading()
    const cover = (options.scene || hinata || jujutsu) && title
      ? (jujutsu ? title.getBoundingClientRect() : coverBounds(title)) : undefined
    const x = cover ? (point.x - cover.left) / cover.width : -1
    const y = cover ? (point.y - cover.top) / cover.height : -1
    const valley = effect === 'ripple' || effect === 'lights'
    const onCover = cover && x >= (chapterTimes || bijuu || shisui || shanks || lions || gates || valley || madara || jujutsu || tempest || duel || willow || danxin || sandBone ? 0 : 0.46) && x <= 1 && y >= (valley ? 0.36 : 0) && y <= 1
    if (onCover ? !options.scene : !options.click) return
    lastClick = performance.now()
    if (onCover) {
      if (effect === 'frost' && title) startGust(title)
      const artwork = title ? coverScene(id, title, preset) : preset
      const side = x < 0.5 ? -1 : 1
      const sameCover = previousCover === title && previousSlot === artwork.slot
      const result = storyStep(effect, sameCover ? state : 0, side, artwork.slot)
      previousSlot = artwork.slot
      previousCover = title
      state = result.next
      const reunion = effect === 'lights' && result.step === 1 && sessionStorage.getItem(crossing) === 'landed'
      brush.draw(point, hinata ? 'twin-lions' : 'scene', cover, reunion ? 2 : result.step, side, artwork)
      play('scene')
      window.clearTimeout(pending)
      if (result.complete) pending = window.setTimeout(() => {
        if (!available() || muted()) return
        if (effect === 'ripple' && result.step === 2) sessionStorage.setItem(crossing, 'landed')
        if (reunion) sessionStorage.removeItem(crossing)
        play('story')
      }, valley ? 1060 : 360)
      if (effect === 'pineMoon') {
        for (const cloud of host.querySelectorAll('.am-title-fx .am-haze')) move(cloud, 62, -8)
      }
    } else {
      const chapter = gear || wind || mar || parasyte || tempest ? event.target.closest('.mu-container > h2') : null
      if (chapter && gear) {
        const box = chapter.getBoundingClientRect()
        brush.draw(point, 'chapter', new DOMRect(box.left, box.bottom - 56, box.width, 96))
      } else if (chapter && tempest) brush.draw(point, 'chapter')
      else if (chapter) pulseHeading(chapter)
      else if (fujihana) {
        const subheading = event.target.closest('.mu-container > :is(h2, h3, h4)')
        if (subheading) shine(subheading)
        else brush.respond(point, 'click', chapterScene(event.target, preset))
      } else {
        const kind = jujutsu ? techniqueAt(event.target, point) : clickEffect
        const artwork = arc && title ? coverScene(id, title, preset) : preset
        brush.draw(point, kind, undefined, 0, 1, artwork)
      }
      play('tap')
    }
  }
  function secondaryGesture(event: MouseEvent, kind: 'context' | 'double') {
    if ((chapterTimes || gear || bijuu || shisui || shanks || lions || duel || willow || danxin || crow) && kind === 'double' && !options.combo) return
    if (kind === 'double' && pointer?.suppressTap()) return
    if (event.button !== (kind === 'context' ? 2 : 0) || !available(true) || muted() ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      !(event.target instanceof Element) || event.target.closest(excluded)) return
    // Native word selection is already active on dblclick. Leave it and the context menu untouched.
    clear()
    const cover = event.target.closest(coverSelector)
    const artwork = fujihana ? chapterScene(event.target, preset) : cover ? coverScene(id, cover, preset) : preset
    const response = kimimaro && kind === 'double' ? 'forest' : kind
    brush.draw({ x: event.clientX, y: event.clientY }, response, undefined, 0, 1, artwork)
  }
  function hover(event: PointerEvent) {
    if (((chapterTimes || gear || bijuu || shisui || shanks || lions || moon || gates || crow || pupils || madara || mulberry || effect === 'jietian' || wind || huang || willow || danxin || effect === 'moonBlade' || effect === 'kiSurge' || effect === 'dragonSeal') && pointer?.suppressTrail()) ||
      event.buttons || event.pointerType === 'touch' || !available() || muted() ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      !(event.target instanceof Element) || event.target.closest(excluded)) {
      trail?.reset()
      return
    }
    const { clientX: x, clientY: y } = event
    trail?.follow({ x, y }, event.target)
    const now = performance.now()
    if ((arc && hasCovers(id)) || now - lastDisturbance < 115 || animations.size >= 10) return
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
    const box = first ? (jujutsu ? first.getBoundingClientRect() : coverBounds(first)) : undefined
    const point = { x: bounds.left + bounds.width * 0.72, y: top + 64 }
    if (first && box && wind) {
      brush.draw(point, 'reward')
    } else if (first && box) {
      const focus = { x: box.left + box.width * 0.7, y: box.top + box.height * 0.55 }
      const artwork = coverScene(id, first, preset)
      brush.draw(focus, hinata ? 'twin-lions' : 'scene', box, 0, 1, artwork)
    } else if (cue === 'milestone' && (parasyte || tempest)) brush.draw(point, 'milestone')
    else if (cue === 'save' && (gear || shisui || shanks || lions || moon || willow || danxin)) {
      brush.draw({ x: bounds.right - 84, y: Math.min(window.innerHeight, bounds.bottom) - 82 }, 'save')
    } else if (cue === 'save' && (tempest || duel || crow)) brush.draw({ x: bounds.right - 84, y: top + 85 }, 'save')
    else if (cue === 'save' && jujutsu) brush.draw(point, 'stamp')
    else if (cue === 'save' && (mar || wind)) {
      brush.draw({ x: bounds.right - 100, y: top + 90 }, 'save')
    } else if (cue === 'save' && anime) {
      const firstCover = heading()
      const area = firstCover ? coverBounds(firstCover) : undefined
      const visible = area && area.top >= top && area.bottom <= Math.min(window.innerHeight, bounds.bottom)
      brush.draw(visible ? { x: area.left + area.width * 0.62, y: area.top + area.height / 2 } : point, 'save')
    } else if (cue === 'save' && kimimaro) brush.draw(point, 'seal')
    else if (cue === 'save') brush.draw(point, 'save', new DOMRect(bounds.left, top, bounds.width, 36))
    else brush.draw(point, jujutsu ? 'flash' : 'reward')
    play(cue)
  }
  if (options.click || options.scene || options.writing) {
    host.addEventListener('pointerdown', event => {
      if (chapterTimes || gear || bijuu || shisui || shanks || lions || moon || gates || hinata || crow || effect === 'jietian' || effect === 'fireOath' || effect === 'kiSurge') clear()
      else brush.clearTrails()
      gestures?.pointerDown()
      const cover = fujihana && options.scene && event.target instanceof Element && !event.target.closest(excluded)
        ? event.target.closest(coverSelector) : null
      down = event.isPrimary ? { x: event.clientX, y: event.clientY, cover } : undefined
    }, capture)
    host.addEventListener('click', gesture, capture)
  }
  if (options.click) {
    host.addEventListener('dblclick', event => secondaryGesture(event, 'double'), capture)
    host.addEventListener('contextmenu', event => secondaryGesture(event, 'context'), capture)
  }
  if ((id === 'six-paths' || bijuu) && options.selection) {
    host.addEventListener('pointerup', event => {
      const selected = document.getSelection()
      if (event.button !== 0 || !allowed() || !selected?.rangeCount || selected.isCollapsed ||
        !host.contains(selected.anchorNode) || !host.contains(selected.focusNode)) return
      const rect = selected.getRangeAt(0).getBoundingClientRect()
      const size = Math.min(full ? 530 : 320, Math.max(165, rect.width * 1.25))
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      if (id === 'six-paths') {
        const diameter = full ? 430 : 280
        brush.draw({ x, y }, 'memory', new DOMRect(x - diameter / 2, y - diameter * 0.68, diameter, diameter))
        return
      }
      brush.draw({ x, y }, 'sand-bind', new DOMRect(x - size / 2, y - size * .28, size, size * .56))
    }, capture)
  }
  if (fujihana && options.scene) {
    host.addEventListener('pointerup', swipe, capture)
    host.addEventListener('pointercancel', () => { down = undefined }, capture)
  }
  if (willow && options.scene) {
    let timer = 0
    const cancel = () => window.clearTimeout(timer)
    host.addEventListener('pointerover', event => {
      if (event.buttons || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
      const cover = event.target.closest(coverSelector)
      if (!cover || (event.relatedTarget instanceof Node && cover.contains(event.relatedTarget))) return
      cancel()
      timer = window.setTimeout(() => {
        if (!allowed() || !activePane() || !host.contains(cover) || !cover.matches(':hover')) return
        const box = coverBounds(cover)
        brush.draw({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, 'scene', box, 0, 1,
          coverScene(id, cover, preset))
      }, 460)
    }, capture)
    host.addEventListener('pointerdown', cancel, capture)
    host.addEventListener('pointerleave', cancel, { signal })
    signal.addEventListener('abort', cancel, { once: true })
  }
  if (pupils && options.hover) {
    host.addEventListener('pointerover', event => {
      if (!allowed() || event.buttons || !(event.target instanceof Element) || event.target.closest(excluded)) return
      const element = event.target.closest('.mu-container > :is(h2,h3,.mu-block-quote)')
      if (!element || (event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) return
      const box = element.getBoundingClientRect()
      const kind = element.matches('.mu-block-quote') ? 'quote' : 'chapter'
      brush.draw({ x: box.left, y: box.bottom }, kind, new DOMRect(box.left, box.bottom - 46, box.width, 92))
    }, capture)
  }
  if (fujihana && options.hover) {
    host.addEventListener('pointerover', event => {
      if (!available() || muted() || event.buttons || !(event.target instanceof Element) || event.target.closest(excluded)) return
      const subheading = event.target.closest('.mu-container > :is(h2, h3, h4)')
      if (!subheading || (event.relatedTarget instanceof Node && subheading.contains(event.relatedTarget))) return
      shine(subheading)
    }, capture)
  }
  if (trail) {
    host.addEventListener('pointermove', hover, capture)
    host.addEventListener('pointerdown', trail.reset, capture)
    host.addEventListener('pointerleave', trail.reset, { signal })
    host.addEventListener('pointercancel', trail.reset, capture)
    window.addEventListener('blur', trail.reset, { signal })
    host.addEventListener('compositionstart', trail.reset, capture)
    if (shisui || shanks || lions || pauseTyping) host.addEventListener('beforeinput', trail.reset, capture)
  }
  host.addEventListener('compositionstart', () => {
    composing = true
    pointer?.reset()
    selection?.reset()
    if (moon || gates || hinata || mar || gestures || caretEffects || effect === 'kiSurge') clear()
  }, capture)
  function typingEffect() {
    if (!available()) return
    const selection = document.getSelection()
    if (!selection?.isCollapsed || !selection.rangeCount || !host.contains(selection.anchorNode)) return
    const element = selection.anchorNode?.parentElement
    if (!element || element.closest(excluded)) return
    const chapter = parasyte ? element.closest('.mu-container > h2') : null
    if (chapter) {
      pulseHeading(chapter)
      return
    }
    const rect = selection.getRangeAt(0).getBoundingClientRect()
    if (!rect.height) return
    const artwork = fujihana ? chapterScene(element, preset) : preset
    brush.respond({ x: rect.x, y: rect.bottom - 3 }, 'type', artwork)
  }
  host.addEventListener('compositionend', () => { composing = false }, capture)
  if (caretEffects && options.writing && !pauseTyping) {
    // Composition and input can commit the same text before Muya finishes placing the caret.
    const schedule = () => {
      if (!available()) return
      cancelAnimationFrame(caretFrame)
      caretFrame = requestAnimationFrame(typingEffect)
    }
    host.addEventListener('compositionend', schedule, capture)
    host.addEventListener('input', schedule, capture)
  }
  host.addEventListener('beforeinput', () => {
    if (shisui || shanks || lions || pauseTyping) pointer?.reset()
    selection?.reset()
    if ((moon || gates || hinata || mar || gestures || caretEffects || effect === 'kiSurge') && pauseTyping) clear()
    lastType = performance.now()
    if (options.writing) title = heading()
  }, capture)
  host.addEventListener('input', event => {
    if ((mar || mulberry) && event.target instanceof Element && event.target.matches('.mu-task-list-checkbox')) return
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
  document.addEventListener('scroll', () => {
    pointer?.scroll()
    // A tab restores its scroll offset after the gate has opened at the viewport edge.
    clear(!!chapterTimes || gear || bijuu || shisui || shanks || lions || gates || wind || madara || crow || mar || geass || duel || wideGate)
  }, capture)
  function refreshVisibility() {
    reset()
    if (available()) selection?.refresh()
  }
  document.addEventListener('visibilitychange', refreshVisibility, { signal })
  reduced.addEventListener('change', refreshVisibility, { signal })
  return {
    celebrate,
    bufferedScroll: pointer?.bufferedScroll,
    focus() {
      if (!pupils || !options.writing || !allowed() || !activePane()) return
      const box = host.getBoundingClientRect()
      brush.draw({ x: box.left + box.width / 2, y: box.top + box.height * 0.45 }, 'focus')
    },
    changeDocument(previous: boolean, previousSlot = 1) {
      fern?.stop()
      if (id === 'youji') pointer?.reset()
      if ((!chapterTimes && !gear && !bijuu && !shisui && !shanks && !lions && !gates && !wind && !madara && !crow && !eren && !tempest && !mar && !geass && !duel && !wideGate && !sandBone) || !(options.arrival || options.departure)) return
      cancelAnimationFrame(pageFrame)
      if (chapterTimes || gear || bijuu || shisui || shanks || lions) {
        window.clearTimeout(gateTimer)
        brush.reset()
      }
      pageFrame = requestAnimationFrame(() => {
        if (!activePane() || !allowed()) return
        const box = host.getBoundingClientRect()
        if (shanks) {
          const top = Math.max(0, box.top)
          const left = Math.max(0, box.left)
          const width = Math.min(window.innerWidth, box.right) - left
          const height = Math.min(window.innerHeight, box.bottom) - top
          const area = new DOMRect(left, top, width, height)
          const origin = { x: left, y: top }
          const leaving = previous && options.departure
          if (leaving) brush.draw(origin, 'leave', area)
          if (options.arrival) {
            gateTimer = window.setTimeout(() => {
              if (!signal.aborted && activePane() && allowed()) brush.draw(origin, 'open', area)
            }, leaving ? shanksTimings.departure : 0)
          }
          return
        }
        if (bijuu) {
          const transition = (kind: 'open' | 'leave', slot: number) => {
            const bounds = host.getBoundingClientRect()
            const x = Math.max(0, bounds.left)
            const y = Math.max(0, bounds.top)
            const width = Math.min(bounds.right, window.innerWidth) - x
            const height = Math.min(bounds.bottom, window.innerHeight) - y
            brush.draw({ x, y }, kind, new DOMRect(x, y, width, height), 0, 1, { ...preset, slot })
          }
          const leaving = previous && options.departure
          if (leaving) transition('leave', previousSlot)
          if (options.arrival) {
            gateTimer = window.setTimeout(() => {
              if (signal.aborted || !activePane() || !allowed()) return
              transition('open', chapterSlot(host))
            }, leaving ? 610 : 0)
          }
          return
        }
        if (shisui || lions) {
          const width = Math.min(box.right, window.innerWidth) - Math.max(0, box.left)
          const height = Math.min(width / (shisui ? 2.55 : 4), box.height * (full ? 0.52 : 0.34))
          const x = Math.max(0, box.left)
          const leaving = previous && options.departure
          if (leaving) {
            const y = box.bottom - height
            brush.draw({ x, y }, 'leave', new DOMRect(x, y, width, height))
          }
          if (options.arrival) {
            gateTimer = window.setTimeout(() => {
              if (signal.aborted || !activePane() || !allowed()) return
              const y = box.top + Math.min(80, box.height * 0.1)
              brush.draw({ x, y }, 'open', new DOMRect(x, y, width, height))
            }, leaving ? (shisui ? writingTimes.leave : 560) : 0)
          }
          return
        }
        if (crow) {
          const width = box.width
          const height = Math.min(box.height * 0.5, full ? 325 : 210)
          const x = box.left
          if (previous && options.departure) {
            const y = box.bottom - height
            brush.draw({ x, y }, 'leave', new DOMRect(x, y, width, height))
          }
          if (options.arrival) brush.draw({ x, y: box.top }, 'open', new DOMRect(x, box.top, width, height))
          return
        }
        if (pupils) {
          const size = Math.min(full ? 630 : 380, box.width, box.height)
          const x = box.left + (box.width - size) / 2
          const y = box.top + (box.height - size) / 2
          const gate = new DOMRect(x, y, size, size)
          if (previous && options.departure) brush.draw({ x, y }, 'leave', gate)
          if (options.arrival) {
            window.clearTimeout(gateTimer)
            gateTimer = window.setTimeout(() => {
              if (!signal.aborted && activePane() && allowed()) brush.draw({ x, y }, 'open', gate)
            }, previous && options.departure ? 920 : 0)
          }
          return
        }
        if (chapterTimes || gates || gear) {
          const top = Math.max(box.top, 0)
          const height = Math.min(box.bottom, window.innerHeight) - top
          const area = new DOMRect(box.left, top, box.width, height)
          const origin = { x: box.left, y: top }
          if (previous && options.departure) brush.draw(origin, 'leave', area)
          if ((chapterTimes || gear) && options.arrival && previous && options.departure) {
            gateTimer = window.setTimeout(() => {
              if (!signal.aborted && activePane() && allowed()) brush.draw(origin, 'open', area)
            }, chapterTimes ? chapterTimes.departure : pageTimes.leave)
          } else if (options.arrival) brush.draw(origin, 'open', area)
          return
        }
        if (tempest) {
          const width = Math.min(full ? 258 : 180, box.width * 0.48)
          const height = width * 0.7
          const y = box.top + box.height * 0.36
          if (previous && options.departure) {
            const x = box.right - width
            brush.draw({ x, y }, 'leave', new DOMRect(x, y, width, height))
          }
          if (options.arrival) brush.draw({ x: box.left, y }, 'open', new DOMRect(box.left, y, width, height))
          return
        }
        if (madara) {
          const top = Math.max(0, box.top)
          const bottom = Math.min(window.innerHeight, box.bottom)
          const height = Math.min((bottom - top) * 0.45, full ? 320 : 170)
          if (previous && options.departure) {
            brush.draw({ x: box.left, y: bottom - height }, 'leave', new DOMRect(box.left, bottom - height, box.width, height))
          }
          if (options.arrival) brush.draw({ x: box.left, y: top }, 'open', new DOMRect(box.left, top, box.width, height))
          return
        }
        if (mulberry) {
          const top = Math.max(0, box.top)
          const height = Math.min(window.innerHeight, box.bottom) - top
          const width = box.width
          const depth = height * (full ? 0.52 : 0.3)
          const x = box.left
          if (previous && options.departure) {
            const y = top + height - depth
            brush.draw({ x, y }, 'leave', new DOMRect(x, y, width, depth))
          }
          if (options.arrival) brush.draw({ x, y: top }, 'open', new DOMRect(x, top, width, depth))
          return
        }
        const width = huang
          ? Math.min(box.width * 0.9, full ? 810 : 430)
          : wideGate ? Math.min(box.width, full ? 1440 : 770) : Math.min(full ? 336 : 224, box.width * 0.68)
        const height = huang
          ? Math.min(width * 0.58, box.height * 0.46)
          : wideGate ? Math.min(width / 3, box.height * 0.4) : width * 0.48
        const x = box.left + (box.width - width) / 2
        const top = Math.max(box.top, 0)
        const bottom = Math.min(box.bottom, window.innerHeight)
        if (previous && options.departure) {
          brush.draw({ x, y: bottom - height }, 'leave', new DOMRect(x, bottom - height, width, height))
        }
        if (options.arrival) brush.draw({ x, y: top }, 'open', new DOMRect(x, top, width, height))
      })
    },
    setActive(value: boolean | 'hidden') {
      activity = value
      if (activity !== true) reset()
      else selection?.refresh()
    },
    dispose() {
      cancelAnimationFrame(pageFrame)
      controller.abort()
      reset()
    }
  }
}
