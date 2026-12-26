import { responseCanvas } from '../../canvas'

export function fernSelection(
  host: HTMLElement,
  full: boolean,
  available: () => boolean,
  signal: AbortSignal
) {
  const contrast = window.matchMedia('(forced-colors: active)')
  let playback: AbortController | undefined

  function stop() {
    playback?.abort()
    playback = undefined
  }

  function enabled() {
    return !signal.aborted && host.isConnected && available() && !contrast.matches
  }

  async function start(nativeKey?: KeyboardEvent) {
    if (playback || !enabled()) return

    // Selection and clipboard handling stay with the editor even while the artwork is decoding.
    const controller = new AbortController()
    playback = controller
    const options = { capture: true, passive: true, signal: controller.signal }
    for (const event of [
      'pointerdown',
      'wheel',
      'copy',
      'cut',
      'paste',
      'beforeinput',
      'compositionstart'
    ]) {
      document.addEventListener(event, stop, options)
    }
    window.addEventListener(
      'keydown',
      (event) => {
        if (['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') return
        stop()
      },
      options
    )
    window.addEventListener('blur', stop, options)
    window.addEventListener('resize', stop, options)
    contrast.addEventListener('change', stop, options)

    try {
      // Chromium can select the editing host natively without going through the menu command.
      // Let its default action finish before checking the selection.
      if (nativeKey) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        if (controller.signal.aborted) return
        const selection = document.getSelection()
        if (
          nativeKey.defaultPrevented ||
          !selection ||
          selection.isCollapsed ||
          !host.contains(selection.anchorNode) ||
          !host.contains(selection.focusNode)
        ) {
          stop()
          return
        }
      }
      const { createFernScene, loadArt, duration } = await import('./scene')
      if (controller.signal.aborted) return
      const art = await loadArt()
      if (controller.signal.aborted) return
      if (!enabled()) {
        stop()
        return
      }
      const pen = responseCanvas(window.innerWidth, window.innerHeight, 'select-all', 2660000)
      if (!pen) {
        stop()
        return
      }
      let frame = 0
      controller.signal.addEventListener(
        'abort',
        () => {
          cancelAnimationFrame(frame)
          pen.canvas.remove()
        },
        { once: true }
      )
      pen.canvas.dataset.design = 'ivoryDance'
      pen.canvas.style.zIndex = '101'
      const paint = createFernScene(pen, art, full)
      const started = performance.now()
      const tick = (now: number) => {
        const elapsed = now - started
        if (!enabled() || elapsed >= duration) {
          stop()
          return
        }
        try {
          paint(elapsed)
        } catch (error) {
          stop()
          console.warn('Cannot render the Kimimaro selection scene', error)
          return
        }
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    } catch (error) {
      if (controller.signal.aborted) return
      stop()
      console.warn('Cannot load the Kimimaro selection scene', error)
    }
  }

  host.addEventListener('autumnmark:document-selected', () => void start(), { signal })
  host.addEventListener(
    'keydown',
    (event) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== 'a' ||
        !(event.target instanceof Element) ||
        !event.target.matches('.mu-editor')
      )
        return
      void start(event)
    },
    { passive: true, signal }
  )
  return { stop }
}
