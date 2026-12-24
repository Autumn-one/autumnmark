import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { attachThemeMotion } from '@/themeMotion'
import type { MotionPreferences } from '@/themeMotion/preferences'

const settings: MotionPreferences = {
  themeMotion: 'full',
  themeMotionPauseBackground: true,
  themeMotionPauseTyping: true,
  themeMotionReduce: true,
  themeMotionDisableLargeFiles: true
}

describe('theme motion lifecycle', () => {
  let host: HTMLElement
  let media: EventTarget & { matches: boolean }

  beforeEach(() => {
    vi.useFakeTimers()
    host = document.createElement('div')
    media = Object.assign(new EventTarget(), { matches: false })
    vi.stubGlobal('matchMedia', vi.fn(() => media))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('leaves static themes and disabled motion untouched', () => {
    attachThemeMotion(host, 'nord', settings)
    attachThemeMotion(host, 'sakura-breeze', { ...settings, themeMotion: 'off' })
    expect(host.childElementCount).toBe(0)
    expect(window.matchMedia).not.toHaveBeenCalled()
  })

  it('shares sidebar motion until the last split pane leaves and releases pauses with their owner', () => {
    const first = attachThemeMotion(host, 'jujutsu', settings, host)
    const second = attachThemeMotion(document.createElement('div'), 'jujutsu', settings)
    const body = document.body
    expect(body.dataset.sidebarMotion).toBe('jujutsu')
    host.dispatchEvent(new Event('beforeinput'))
    expect(body.hasAttribute('data-sidebar-paused')).toBe(true)
    first?.dispose()
    expect(body.dataset.sidebarMotion).toBe('jujutsu')
    expect(body.hasAttribute('data-sidebar-paused')).toBe(false)
    media.matches = true
    media.dispatchEvent(new Event('change'))
    expect(body.dataset.sidebarMotion).toBeUndefined()
    media.matches = false
    media.dispatchEvent(new Event('change'))
    expect(body.dataset.sidebarMotion).toBe('jujutsu')
    second?.dispose()
    expect(body.dataset.sidebarMotion).toBeUndefined()
  })

  it('decorates the sidebar in gentle mode only in a preview with background particles', () => {
    const gentle = { ...settings, themeMotion: 'gentle' as const }
    const editor = attachThemeMotion(host, 'xianni-moon', gentle)
    expect(document.body.dataset.sidebarMotion).toBeUndefined()
    editor?.dispose()
    const preview = attachThemeMotion(host, 'xianni-moon', gentle, undefined, true)
    expect(document.body.dataset.sidebarMotion).toBe('xianni-moon')
    preview?.dispose()
    expect(document.body.dataset.sidebarMotion).toBeUndefined()
  })

  it('keeps composition and background pauses independent of the idle timeout', () => {
    const effect = attachThemeMotion(host, 'pine-ink', settings, host)
    const paused = () => host.hasAttribute('data-motion-paused')
    host.dispatchEvent(new Event('compositionstart'))
    host.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(3000)
    expect(paused()).toBe(true)
    host.dispatchEvent(new Event('compositionend'))
    vi.advanceTimersByTime(1000)
    host.dispatchEvent(new Event('beforeinput'))
    vi.advanceTimersByTime(1000)
    expect(paused()).toBe(true)
    effect?.setActive(false)
    vi.advanceTimersByTime(1000)
    expect(paused()).toBe(true)
    effect?.setActive(true)
    expect(paused()).toBe(false)
    effect?.dispose()
  })

  it('releases all layers on reduced motion and cannot restart after disposal', () => {
    const effect = attachThemeMotion(host, 'sakura-breeze', settings, host)
    expect(host.querySelectorAll('.am-air')).toHaveLength(1)
    host.dispatchEvent(new Event('beforeinput'))
    media.matches = true
    media.dispatchEvent(new Event('change'))
    expect(host.childElementCount).toBe(0)
    expect(host.dataset.motionTheme).toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
    media.matches = false
    media.dispatchEvent(new Event('change'))
    expect(host.querySelectorAll('.am-air')).toHaveLength(1)
    effect?.dispose()
    media.dispatchEvent(new Event('change'))
    host.dispatchEvent(new Event('input'))
    expect(host.childElementCount).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('honors independent overrides and omits background particles in gentle mode', () => {
    media.matches = true
    const effect = attachThemeMotion(host, 'sakura-breeze', {
      ...settings, themeMotion: 'gentle', themeMotionReduce: false,
      themeMotionPauseTyping: false, themeMotionPauseBackground: false
    }, host)
    host.dispatchEvent(new Event('input'))
    effect?.setActive(false)
    expect(host.querySelector('.am-title-fx')).not.toBeNull()
    expect(host.querySelector('.am-air')).toBeNull()
    expect(host.hasAttribute('data-motion-paused')).toBe(false)
    effect?.dispose()
  })
})
