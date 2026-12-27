import { isFeaturedTheme } from 'common/theme'
import type { MotionPreferences } from './preferences'
import { createThemeScene } from './scene'
import { attachValleyStorm } from './valleyScar'
import { attachCoverMotion } from './coverMotion'
import { isAnimeTheme } from '@shared/themeExperience'
import './motion.css'

const typingIdleMs = 1500

// A document shares one sidebar across split panes. A root :has() would invalidate
// the entire editor whenever Chromium sees a transient canvas enter or leave the DOM.
const sidebarPanes = new Set<HTMLElement>()

function syncSidebar() {
  const panes = Array.from(sidebarPanes)
  const theme = panes[0]?.dataset.motionTheme
  if (theme) document.body.dataset.sidebarMotion = theme
  else delete document.body.dataset.sidebarMotion
  document.body.toggleAttribute('data-sidebar-paused', panes.some(pane => pane.hasAttribute('data-motion-paused')))
}

export function attachThemeMotion(host: HTMLElement, base: string, preferences: MotionPreferences,
  input?: HTMLElement, preview = false) {
  const { themeMotion, themeMotionReduce, themeMotionPauseTyping, themeMotionPauseBackground } = preferences
  if (!isFeaturedTheme(base) || (themeMotion !== 'gentle' && themeMotion !== 'full')) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let scene: HTMLElement | undefined
  let drawing: { refresh(): void; dispose(): void } | undefined
  let idle: number | undefined
  let composing = false
  let active: boolean | 'hidden' = true
  let events: AbortController | undefined

  function updatePause(): void {
    const background = themeMotionPauseBackground && (document.hidden || !active)
    const paused = active === 'hidden' || background || composing || idle !== undefined
    if (paused !== host.hasAttribute('data-motion-paused')) {
      host.toggleAttribute('data-motion-paused', paused)
      if (sidebarPanes.has(host)) syncSidebar()
    }
    drawing?.refresh()
  }

  function resume(): void {
    idle = undefined
    updatePause()
  }

  function typing(): void {
    window.clearTimeout(idle)
    idle = window.setTimeout(resume, typingIdleMs)
    updatePause()
  }

  function startComposition(): void {
    composing = true
    updatePause()
  }

  function endComposition(): void {
    composing = false
    typing()
  }

  function detach(): void {
    events?.abort()
    events = undefined
    window.clearTimeout(idle)
    idle = undefined
    composing = false
    drawing?.dispose()
    drawing = undefined
    scene?.remove()
    scene = undefined
    if (sidebarPanes.has(host)) {
      sidebarPanes.delete(host)
      syncSidebar()
    }
    delete host.dataset.motionTheme
    host.removeAttribute('data-motion-paused')
  }

  function refresh(): void {
    if (themeMotionReduce && reduced.matches) {
      detach()
      return
    }
    if (scene) return
    events = new AbortController()
    const { signal } = events
    if (base === 'kimimaro') {
      host.addEventListener('click', event => {
        if (!(event.target instanceof Element) || event.target.closest('a, button, input')) return
        const block = event.target.closest('.mu-container > :is(h1, h2, h3, h4, h5, h6, blockquote, .mu-thematic-break)')
        if (!block) return
        for (const animation of block.getAnimations({ subtree: true })) {
          if (animation instanceof CSSAnimation && animation.animationName.startsWith('am-bone-')) {
            animation.currentTime = animation.effect?.getTiming().delay ?? 0
          }
        }
      }, { signal })
    }
    if (input && themeMotionPauseTyping) {
      const options = { signal, capture: true }
      input.addEventListener('beforeinput', typing, options)
      input.addEventListener('input', typing, options)
      input.addEventListener('compositionstart', startComposition, options)
      input.addEventListener('compositionend', endComposition, options)
    }
    if (themeMotionPauseBackground) {
      document.addEventListener('visibilitychange', updatePause, { signal })
    }
    updatePause()
    host.dataset.motionTheme = base
    scene = createThemeScene(base, themeMotion === 'full', preview)
    host.append(scene)
    if ((base.startsWith('xianni-') || base === 'moon-lions' || base === 'jujutsu' || base === 'parasyte' || base === 'tempest' || base === 'valley-scar') && scene.querySelector('.am-air')) {
      sidebarPanes.add(host)
      syncSidebar()
    }
    const canvas = scene.querySelector<HTMLCanvasElement>('canvas.am-storm')
    if (canvas) drawing = attachValleyStorm(host, canvas, themeMotion === 'full')
    const layer = scene.querySelector<HTMLElement>('.am-cover-layer')
    if (layer && (base === 'monv' || base === 'hinata' || base === 'fujihana' || base === 'haku' || base === 'eren' || base === 'berserk' || base === 'twin-shi' || base === 'shi-yi' || base === 'huo-linger' || base === 'double-pupils' || base === 'huang-tiandi' || base === 'willow-god' || base === 'sand-bone' || base === 'dorothy' || base === 'mar-heaven' || base === 'tempest' || base === 'parasyte' || base === 'code-geass' || base === 'namek-awakening' || isAnimeTheme(base))) {
      drawing = attachCoverMotion(host, layer, themeMotion === 'full', base)
    }
  }

  if (themeMotionReduce) reduced.addEventListener('change', refresh)
  refresh()
  return {
    changeDocument(): void {
      composing = false
      window.clearTimeout(idle)
      idle = undefined
      if (scene) updatePause()
    },
    setActive(value: boolean | 'hidden'): void {
      active = value
      if (scene) updatePause()
    },
    dispose(): void {
      reduced.removeEventListener('change', refresh)
      detach()
    }
  }
}
