import { afterEach, describe, expect, it, vi } from 'vitest'
import { themeThumbnailBackdrop, themeThumbnailDocument, themeThumbnailSample } from '@/prefComponents/theme/previews'
import {
  abandonSpeculativeFrames,
  afterVisibleThumbnails,
  claimParkedFrame,
  createHydratedFrame,
  disposeAllThumbnailFrames,
  hasParkedFrame,
  markThemePanelActive,
  parkFrame,
  prewarmParkedFrames,
  scheduleThumbnailHydration
} from '@/prefComponents/theme/thumbnailFrames'

const installMoveBefore = () => {
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'moveBefore')
  Object.defineProperty(Element.prototype, 'moveBefore', {
    configurable: true,
    writable: true,
    value(this: Element, node: Node, child: Node | null) {
      this.insertBefore(node, child)
    }
  })
  return () => {
    if (original) Object.defineProperty(Element.prototype, 'moveBefore', original)
    else Reflect.deleteProperty(Element.prototype, 'moveBefore')
  }
}

describe('theme thumbnail documents', () => {
  it('strips @font-face rules, escapes </style> and caches sample markup per locale', () => {
    const t = vi.fn((key: string) => `<${key}>`)
    const sampleA = themeThumbnailSample(t, 'test-locale-a')
    const sampleB = themeThumbnailSample(t, 'test-locale-a')
    expect(sampleA).toBe(sampleB)
    expect(t).toHaveBeenCalledTimes(7)
    expect(sampleA).toContain('&lt;preferences.theme.sample.title&gt;')

    const cardDoc = themeThumbnailDocument('nord', {
      version: 1,
      id: 'local:nord:11111111-1111-4111-8111-111111111111',
      name: 'Custom',
      base: 'nord',
      values: { background: '#112233' },
      css: '/* </style><script>alert(1)</script> */'
    }, sampleA)
    expect(cardDoc).not.toContain('@font-face')
    expect(cardDoc).toContain('Content-Security-Policy')
    expect(cardDoc).toContain('\\3c /style>')
    expect(cardDoc).toContain('class="dark"')

    const swatchDoc = themeThumbnailDocument('light')
    expect(swatchDoc).not.toContain('@font-face')
    expect(swatchDoc).toContain('<span class="swatch">Aa</span>')
    expect(swatchDoc.length).toBeLessThan(cardDoc.length)

    expect(themeThumbnailBackdrop('nord')).toBe('#2e3440')
    expect(themeThumbnailBackdrop('nord', {
      version: 1,
      id: 'local:nord:11111111-1111-4111-8111-111111111111',
      name: 'Custom',
      base: 'nord',
      values: { background: '#112233' }
    })).toBe('#112233')
  })
})

describe('thumbnail frame cache and hydration scheduler', () => {
  afterEach(() => {
    disposeAllThumbnailFrames()
    document.body.replaceChildren()
    vi.useRealTimers()
  })

  it('reuses parked frames via moveBefore, updates stale HTML and releases unused speculative prewarm', () => {
    vi.useFakeTimers()
    const restoreMoveBefore = installMoveBefore()
    try {
      prewarmParkedFrames([
        { key: 'nord', renderHtml: () => '<!doctype html><html><body><h1>Nord</h1></body></html>' },
        { key: 'dracula', renderHtml: () => '<!doctype html><html><body><h1>Dracula</h1></body></html>' }
      ])
      vi.advanceTimersByTime(32)
      expect(hasParkedFrame('nord')).toBe(true)
      expect(hasParkedFrame('dracula')).toBe(true)

      const host = document.createElement('div')
      document.body.appendChild(host)
      const claimed = claimParkedFrame('nord', '<!doctype html><html><body><h1>Nord</h1></body></html>', host)
      expect(claimed).toBeInstanceOf(HTMLIFrameElement)
      if (!claimed) throw new Error('Expected a parked iframe')
      expect(claimed.parentElement).toBe(host)
      expect(hasParkedFrame('nord')).toBe(false)

      // Speculative frames that were never claimed expire after abandoning a hover.
      abandonSpeculativeFrames()
      vi.advanceTimersByTime(15_001)
      expect(hasParkedFrame('dracula')).toBe(false)

      // Once visited, parking preserves the frame across revisits and rewrites stale HTML in place.
      markThemePanelActive()
      parkFrame('nord', claimed, '<!doctype html><html><body><h1>Nord</h1></body></html>')
      expect(hasParkedFrame('nord')).toBe(true)
      const host2 = document.createElement('div')
      document.body.appendChild(host2)
      const reused = claimParkedFrame('nord', '<!doctype html><html><body><h1>Nord Updated</h1></body></html>', host2)
      expect(reused).toBe(claimed)
      expect(reused?.contentDocument?.body.textContent).toContain('Nord Updated')
    } finally {
      restoreMoveBefore()
    }
  })

  it('retains top-of-grid frames when unmounting more than the parking cap', () => {
    const restoreMoveBefore = installMoveBefore()
    try {
      const host = document.createElement('div')
      document.body.appendChild(host)
      for (let i = 0; i < 70; i++) {
        const frame = createHydratedFrame(host, `<!doctype html><html><body>${i}</body></html>`)
        parkFrame(`theme-${i}`, frame, `<!doctype html><html><body>${i}</body></html>`)
      }
      expect(hasParkedFrame('theme-0')).toBe(true)
      expect(hasParkedFrame('theme-63')).toBe(true)
      expect(hasParkedFrame('theme-64')).toBe(false)
    } finally {
      restoreMoveBefore()
    }
  })

  it('hydrates viewport-promoted thumbnails before off-screen cards and waits before expanding', () => {
    vi.useFakeTimers()
    let ioCallback: IntersectionObserverCallback | undefined
    const OriginalIO = globalThis.IntersectionObserver
    class MockIO {
      constructor(cb: IntersectionObserverCallback) { ioCallback = cb }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    globalThis.IntersectionObserver = MockIO as unknown as typeof IntersectionObserver

    try {
      const order: string[] = []
      const offscreen = document.createElement('div')
      const onscreen = document.createElement('div')
      document.body.append(offscreen, onscreen)
      scheduleThumbnailHydration(offscreen, () => order.push('offscreen'))
      scheduleThumbnailHydration(onscreen, () => order.push('onscreen'))

      const expanded = vi.fn()
      afterVisibleThumbnails(expanded)

      ioCallback?.([{ target: onscreen, isIntersecting: true } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
      vi.advanceTimersByTime(16)
      expect(order).toEqual(['onscreen'])
      vi.advanceTimersByTime(1)
      expect(expanded).toHaveBeenCalledOnce()

      vi.advanceTimersByTime(20)
      expect(order).toEqual(['onscreen', 'offscreen'])
    } finally {
      globalThis.IntersectionObserver = OriginalIO
    }
  })
})
