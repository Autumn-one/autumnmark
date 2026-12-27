import { afterEach, describe, expect, it, vi } from 'vitest'
import { featuredThemes } from 'common/theme'
import { defaults, gestureKeys } from '@shared/themeExperience'
import { coverMove, gearPreviews } from '@/themeInteraction/gearFourth'
import { moonResponse } from '@/themeInteraction/moon'
import { designs } from '@/themeInteraction/designs'
import { duelEffects, paintDuelEffect } from '@/themeInteraction/duelGallery'
import { attachInteraction } from '@/themeInteraction'
import { selectedRows } from '@/themeInteraction/selection'
import { pointerGestures } from '@/themeInteraction/pointer'
import { prepareSprite } from '@/themeInteraction/sprite'
import { positionCanvas } from '@/themeInteraction/canvas'
import { scenes } from '@/themeExperience/registry'

// Record paths and transforms only. A different color or gradient cannot make a duplicate pass.
function geometryProbe() {
  const calls: unknown[][] = []
  class Path {
    constructor(readonly path = '') {}
    moveTo(...args: number[]) { calls.push(['moveTo', ...args]) }
    lineTo(...args: number[]) { calls.push(['lineTo', ...args]) }
    quadraticCurveTo(...args: number[]) { calls.push(['quadraticCurveTo', ...args]) }
    bezierCurveTo(...args: number[]) { calls.push(['bezierCurveTo', ...args]) }
    closePath() { calls.push(['closePath']) }
    ellipse(...args: number[]) { calls.push(['ellipse', ...args]) }
    arc(...args: number[]) { calls.push(['arc', ...args]) }
    rect(...args: number[]) { calls.push(['rect', ...args]) }
  }
  vi.stubGlobal('Path2D', Path)
  const gradient = { addColorStop() {} }
  const c = new Proxy({} as CanvasRenderingContext2D, {
    get(_, name) {
      if (name === 'createLinearGradient' || name === 'createRadialGradient') return () => gradient
      if (name === 'globalAlpha') return 1
      return (...args: unknown[]) => {
        if (args.some(value => typeof value === 'number' && !Number.isFinite(value))) {
          throw new Error('Invalid coordinate in ' + String(name))
        }
        calls.push([name, ...args])
      }
    }
  })
  return { calls, c }
}

afterEach(() => vi.unstubAllGlobals())

describe('featured theme choreography', () => {
  it('anchors the fade to the pointer when a split pane crops the effect', () => {
    const { c } = geometryProbe()
    const canvas = document.createElement('canvas')
    const pen = Object.assign(Object.create(c), { canvas })
    const pane = new DOMRect(320, 64, 400, 500)
    positionCanvas(pen, pane, new DOMRect(320, 64, 104, 122), { center: { x: 324, y: 86 }, radius: 100 })
    expect(canvas.style.maskImage).toContain('100px at 4px 22px')
  })

  it('removes black backing without making translucent artwork opaque', () => {
    const data = new Uint8ClampedArray([0, 0, 0, 255, 128, 64, 0, 255, 0, 64, 128, 128])
    const { c } = geometryProbe()
    const write = vi.fn()
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement) {
      return Object.assign(Object.create(c), { canvas: this, getImageData: () => ({ data }), putImageData: write })
    })
    try {
      prepareSprite(new Image(), { crop: [0, 0, 3, 1], blackMatte: true })
      expect(write).toHaveBeenCalledWith({ data: new Uint8ClampedArray([
        0, 0, 0, 0, 255, 128, 0, 128, 0, 128, 255, 64
      ]) }, 0, 0)
    } finally {
      context.mockRestore()
    }
  })

  it.each(duelEffects)('uses the selected theme to replay %s in the gallery', kind => {
    const { c, calls } = geometryProbe()
    const signature = (theme: 'xianni-danxin' | 'dorothy' | 'twin-shi' | 'huang-tiandi' | 'willow-god' | 'berserk') => {
      calls.length = 0
      for (const t of [0.18, 0.52, 0.85]) paintDuelEffect(c, theme, kind, t)
      expect(calls.some(([name]) => name === 'fill' || name === 'stroke' || name === 'fillRect')).toBe(true)
      return JSON.stringify(calls)
    }
    const drawings = [signature('huang-tiandi'), signature('berserk'), signature('twin-shi'), signature('willow-god'), signature('dorothy'), signature('xianni-danxin')]
    expect(new Set(drawings).size).toBe(drawings.length)
  })

  it.each([...gestureKeys, 'release'] as const)('has distinct geometry for every %s', kind => {
    const { c, calls } = geometryProbe()
    const signatures = new Map<string, string>()
    for (const { id } of featuredThemes) {
      calls.length = 0
      for (const t of [0.2, 0.67, 1]) {
        designs[id][kind](c, { t, a: 3 * t, power: 1, i: 0, accent: '#888888' })
      }
      expect(calls.some(([name]) => name === 'fill' || name === 'stroke' || name === 'fillRect'), id).toBe(true)
      const signature = JSON.stringify(calls)
      expect(signatures.get(signature), id).toBeUndefined()
      signatures.set(signature, id)
    }
    expect(signatures.size).toBe(featuredThemes.length)
  })

  it('replays all Gear Fourth gestures and keeps the five cover techniques distinct', () => {
    const { c, calls } = geometryProbe()
    expect([1, 2, 3, 4, 5].map(coverMove)).toEqual(['click', 'charge', 'reward', 'circle', 'cobra'])
    expect(new Set(gearPreviews.map(effect => effect.label)).size).toBe(21)
    for (const effect of gearPreviews) {
      calls.length = 0
      for (const t of [0, 0.2, 0.48, 0.69, 1]) effect.paint(c, t)
      expect(calls.some(([name]) => name === 'fill' || name === 'stroke'), effect.label).toBe(true)
    }
  })

  it('keeps the five Moon Star covers distinct even before the sprites have decoded', () => {
    const { c, calls } = geometryProbe()
    const signatures = [1, 2, 3, 4, 5].map(slot => {
      calls.length = 0
      for (const t of [0.23, 0.52, 0.78]) {
        moonResponse(c, {
          kind: 'scene', slot, t, full: true, width: 800, height: 120,
          origin: { x: 590, y: 65 }, step: 0, side: 1
        })
      }
      expect(calls.some(([name]) => name === 'fill' || name === 'stroke')).toBe(true)
      return JSON.stringify(calls)
    })
    expect(new Set(signatures).size).toBe(5)
  })

  it('draws the Teng skull without its atlas and retries decoding on the next gesture', async() => {
    vi.resetModules()
    const { prepareTeng, ready } = await import('@/themeInteraction/teng/sprites')
    const { skull } = await import('@/themeInteraction/teng/crowd')
    const { c, calls } = geometryProbe()
    const decode = vi.fn().mockRejectedValueOnce(new Error('Unavailable image')).mockResolvedValue(undefined)
    vi.stubGlobal('Image', class {
      src = ''
      decode = decode
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await Promise.all([prepareTeng(), prepareTeng()])
      expect(decode).toHaveBeenCalledTimes(1)
      expect(ready()).toBe(false)
      skull(c, 0, 0, 1, 0, 8, 0.6, 1)
      expect(calls.some(([kind]) => kind === 'ellipse')).toBe(true)
      expect(calls.some(([kind]) => kind === 'drawImage')).toBe(false)
      calls.length = 0
      await prepareTeng()
      expect(ready()).toBe(true)
      skull(c, 0, 0, 1, 0, 8, 0.6, 1)
      const atlas = calls.find(([kind]) => kind === 'drawImage')?.[1]
      expect(atlas).toMatchObject({ src: expect.stringMatching(/^data:image\/webp;base64,/) })
    } finally {
      warn.mockRestore()
    }
  })

  it('merges adjacent formatted text without covering gaps or painting outside the viewport', () => {
    const box = { left: 10, top: 10, right: 100, bottom: 90 }
    const rects = [[0, 0, 43, 8], [0, 20, 43, 40], [43, 21, 56, 40], [78, 20, 111, 40], [10, 55, 44, 75]]
      .map(([left, top, right, bottom]) => ({ left, top, right, bottom }))
    expect(selectedRows(rects, box)).toEqual([
      { left: 10, top: 20, right: 56, bottom: 40 },
      { left: 78, top: 20, right: 100, bottom: 40 },
      { left: 10, top: 55, right: 44, bottom: 75 }
    ])
  })

  it('keeps a pending Namek charge across a late scroll but cancels on fresh wheel input', () => {
    vi.useFakeTimers()
    const { c, calls } = geometryProbe()
    let frame: FrameRequestCallback = () => {}
    vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => {
      frame = draw
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement) {
      return Object.assign(Object.create(c), { canvas: this })
    })
    const controller = new AbortController()
    const host = document.createElement('div')
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600))
    const theme = 'namek-awakening'
    const pointer = pointerGestures(host, theme, scenes[theme], defaults(theme), () => true, () => true, 'button', controller.signal)
    const fire = (name: string) => {
      const event = new MouseEvent(name, { clientX: 300, clientY: 220, buttons: name === 'pointerdown' ? 1 : 0 })
      Object.defineProperties(event, { pointerType: { value: 'mouse' }, isPrimary: { value: true } })
      host.dispatchEvent(event)
    }
    const painted = (kind: string) => {
      expect(document.querySelector('canvas.theme-response')?.getAttribute('data-response')).toBe(kind)
      calls.length = 0
      frame(performance.now() + 240)
      expect(calls.some(([name]) => name === 'fill')).toBe(true)
    }
    try {
      fire('pointerdown')
      pointer?.scroll()
      vi.advanceTimersByTime(800)
      painted('charge')
      fire('pointerup')
      painted('release')
      expect(pointer?.suppressTap()).toBe(true)
      fire('pointerdown')
      host.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, clientX: 300, clientY: 220 }))
      vi.advanceTimersByTime(510)
      painted('wheel')
    } finally {
      pointer?.reset()
      controller.abort()
      vi.restoreAllMocks()
      vi.useRealTimers()
    }
  })

  it('triggers the first middle-click before focus IPC arrives and protects it from boundary pointer events', () => {
    const { c } = geometryProbe()
    const origGetContext = HTMLCanvasElement.prototype.getContext
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement, kind: string) {
      if (kind === '2d') {
        return Object.assign(Object.create(c), { canvas: this }) as unknown as CanvasRenderingContext2D
      }
      return origGetContext.call(this, kind as never)
    } as never)
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {}
    }))
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})

    const pointer = (type: string, init: MouseEventInit = {}) => {
      const event = new MouseEvent(type, init)
      Object.defineProperty(event, 'pointerType', { value: 'mouse' })
      Object.defineProperty(event, 'isPrimary', { value: true })
      return event
    }

    const host = document.createElement('div')
    const child = document.createElement('p')
    host.append(child)
    document.body.append(host)
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600))

    // 1. Stale inactive window (setActive(false)) allows first middle-click, blocks passive edges; 'hidden' blocks all.
    const kimimaro = attachInteraction(host, 'kimimaro', { ...defaults('kimimaro'), hover: false }, () => {}, false, false)
    try {
      kimimaro?.setActive(false)
      host.dispatchEvent(pointer('pointerenter', { clientX: 20, clientY: 20 }))
      expect(document.querySelector('canvas[data-response="arrival"]')).toBeNull()

      child.dispatchEvent(pointer('pointerdown', { bubbles: true, button: 1, buttons: 4, clientX: 200, clientY: 200 }))
      const burst = document.querySelector('canvas[data-response="middle"]')
      expect(burst).not.toBeNull()

      // Boundary pointerleave + pointerenter on host (kimimaro / xianni-heaven) must not kill an active middle burst.
      kimimaro?.setActive(true)
      host.dispatchEvent(pointer('pointerleave', { clientX: 200, clientY: 200 }))
      host.dispatchEvent(pointer('pointerenter', { clientX: 200, clientY: 200 }))
      expect(document.querySelector('canvas[data-response="middle"]')).toBe(burst)

      // Hard-hidden state (hidden preview / inspect mode) must still suppress middle-click.
      kimimaro?.setActive('hidden')
      expect(document.querySelector('canvas[data-response="middle"]')).toBeNull()
      child.dispatchEvent(pointer('pointerdown', { bubbles: true, button: 1, buttons: 4, clientX: 200, clientY: 200 }))
      expect(document.querySelector('canvas[data-response="middle"]')).toBeNull()
    } finally {
      kimimaro?.dispose()
    }

    // 2. Releasing a middle press outside host clears lastMiddle so a later mouseup-only click still fires,
    //    and documentElement pointerleave must not cancel an active middle burst.
    const pine = attachInteraction(host, 'pine-ink', { ...defaults('pine-ink'), hover: false }, () => {}, false, false)
    try {
      child.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 1, buttons: 4, clientX: 150, clientY: 150 }))
      const first = document.querySelector('canvas[data-response="middle"]')
      expect(first).not.toBeNull()

      document.documentElement.dispatchEvent(pointer('pointerleave', { clientX: 150, clientY: 150 }))
      document.documentElement.dispatchEvent(pointer('pointerenter', { clientX: 150, clientY: 150 }))
      expect(document.querySelector('canvas[data-response="middle"]')).toBe(first)

      // Release outside host (e.g. dragged into sidebar/chrome during autoscroll).
      document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 1, clientX: 10, clientY: 10 }))

      // Next middle-click exits autoscroll with mouseup only.
      child.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 1, clientX: 160, clientY: 160 }))
      const second = document.querySelector('canvas[data-response="middle"]')
      expect(second).not.toBeNull()
      expect(second).not.toBe(first)
    } finally {
      pine?.dispose()
      host.remove()
      vi.restoreAllMocks()
    }
  })

  it('keeps the Eight Gates wheel cyclone advancing across sustained scroll, reversals, pauses and release', () => {
    vi.useFakeTimers()
    const { c, calls } = geometryProbe()
    let pending: FrameRequestCallback | undefined
    vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => {
      pending = draw
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {
      pending = undefined
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement) {
      return Object.assign(Object.create(c), { canvas: this })
    })
    const controller = new AbortController()
    const host = document.createElement('div')
    document.body.append(host)
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 960, 720))
    const theme = 'eight-gates'
    const pointer = pointerGestures(host, theme, scenes[theme], defaults(theme), () => true, () => true, 'button', controller.signal)

    const sampleFrame = () => {
      const draw = pending
      pending = undefined
      calls.length = 0
      draw?.(performance.now())
      const ellipses = calls.filter(([name]) => name === 'ellipse')
      const first = ellipses[0] as [string, number, number, number, number, number, number] | undefined
      let lastLeaf = -1
      for (let i = calls.length - 1; i >= 0; i--) {
        if (calls[i][0] === 'quadraticCurveTo') {
          lastLeaf = i
          break
        }
      }
      const sparkSlice = lastLeaf >= 0 ? calls.slice(lastLeaf + 1) : []
      return {
        y: first?.[2] ?? Number.NaN,
        angle: first?.[6] ?? Number.NaN,
        sparkFills: sparkSlice.filter(([name]) => name === 'fill').length,
        sparkGeometry: JSON.stringify(sparkSlice)
      }
    }

    const tick = (deltaY: number, x = 420, y = 340) => {
      host.dispatchEvent(new WheelEvent('wheel', { deltaY, clientX: x, clientY: y }))
    }

    const stepMs = (ms: number, onFrame?: (elapsed: number, frame: ReturnType<typeof sampleFrame>) => void) => {
      let last = sampleFrame()
      for (let elapsed = 16; elapsed <= ms; elapsed += 16) {
        vi.advanceTimersByTime(16)
        last = sampleFrame()
        onFrame?.(elapsed, last)
      }
      return last
    }

    try {
      tick(120)
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.theme-response[data-response="wheel"]')
      expect(canvas).not.toBeNull()

      // Sustained downward scrolling well past 476ms and 1360ms must not freeze or lose sparks.
      const samplesDown: ReturnType<typeof sampleFrame>[] = []
      stepMs(2000, (elapsed, frame) => {
        if (elapsed % 64 === 0) tick(120)
        if (elapsed === 608 || elapsed === 960 || elapsed === 1504 || elapsed === 1984) {
          samplesDown.push(frame)
        }
      })
      expect(document.querySelectorAll('canvas.theme-response')).toHaveLength(1)
      expect(document.querySelector('canvas.theme-response')).toBe(canvas)
      for (let i = 1; i < samplesDown.length; i++) {
        expect(samplesDown[i].angle).toBeGreaterThan(samplesDown[i - 1].angle)
        expect(samplesDown[i].y).not.toBeCloseTo(samplesDown[i - 1].y, 3)
        expect(samplesDown[i].sparkFills).toBeGreaterThan(10)
        expect(samplesDown[i].sparkGeometry).not.toBe(samplesDown[i - 1].sparkGeometry)
      }

      // Reversing scroll direction must invert angular velocity continuously without mirroring or recreating the canvas.
      const transformBefore = canvas?.style.transform
      const beforeReverse = sampleFrame()
      tick(-120, 460, 310)
      vi.advanceTimersByTime(16)
      const afterReverse = sampleFrame()
      expect(document.querySelector('canvas.theme-response')).toBe(canvas)
      expect(canvas?.style.transform).not.toBe(transformBefore)
      expect(afterReverse.angle).toBeLessThan(beforeReverse.angle)
      expect(Math.abs(afterReverse.angle - beforeReverse.angle)).toBeLessThan(0.25)

      // Scrolling up past zero-crossing continues smoothly without jumping.
      let previousAngle = afterReverse.angle
      let crossedZero = false
      for (let elapsed = 16; elapsed <= 2400; elapsed += 16) {
        vi.advanceTimersByTime(16)
        if (elapsed % 64 === 0) tick(-120, 460, 310)
        const current = sampleFrame()
        expect(current.angle).toBeLessThan(previousAngle)
        expect(previousAngle - current.angle).toBeLessThan(0.25)
        if (previousAngle >= 0 && current.angle < 0) crossedZero = true
        previousAngle = current.angle
      }
      expect(crossedZero).toBe(true)

      // Pausing into fade-out and resuming must not snap the vortex angle backwards.
      const atPause = stepMs(960)
      tick(-120, 460, 310)
      vi.advanceTimersByTime(16)
      const afterResume = sampleFrame()
      expect(afterResume.angle).toBeLessThan(atPause.angle)
      expect(atPause.angle - afterResume.angle).toBeLessThan(0.25)

      // After the last wheel event, motion keeps advancing during decay and cleans up at 1360ms.
      const decayA = stepMs(256)
      const decayB = stepMs(320)
      expect(decayB.angle).toBeLessThan(decayA.angle)
      expect(document.querySelector('canvas.theme-response')).toBe(canvas)

      stepMs(900)
      expect(document.querySelector('canvas.theme-response')).toBeNull()
    } finally {
      pointer?.reset()
      controller.abort()
      host.remove()
      vi.restoreAllMocks()
      vi.useRealTimers()
    }
  })
})
