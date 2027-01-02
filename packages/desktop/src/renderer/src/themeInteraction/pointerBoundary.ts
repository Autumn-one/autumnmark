// Chromium can retarget a stationary mouse when a native dialog closes or a tab replaces
// the content under it. Keep this state on the pane, across its document-specific effects.
export function trackPanePointer(body: () => HTMLElement | null, signal: AbortSignal) {
  let waiting = false
  let position: { x: number; y: number } | undefined
  const capture = { capture: true, passive: true, signal }

  function interrupt() {
    waiting = true
    position = undefined
  }

  function resume() {
    waiting = false
    position = undefined
  }

  function observe(event: PointerEvent) {
    if (!waiting || event.pointerType !== 'mouse') return
    // Windows can retarget the old close button to the tab strip before re-entering the pane.
    if (!(event.target instanceof Node) || !body()?.contains(event.target)) return
    const { clientX: x, clientY: y } = event
    // The first movement delta can include the entire trip from the tab to the native dialog.
    if (!position) {
      position = { x, y }
    } else if (x !== position.x || y !== position.y) {
      resume()
    }
  }

  let blurred = false
  window.addEventListener('blur', () => {
    blurred = true
    interrupt()
  }, { signal })
  window.addEventListener('focus', () => {
    if (blurred) interrupt()
    blurred = false
  }, { signal })
  window.addEventListener('pointerover', observe, capture)
  window.addEventListener('pointermove', observe, capture)
  window.addEventListener('pointerdown', resume, capture)
  window.addEventListener('wheel', resume, capture)
  return { interrupt, ready: () => !waiting }
}

export function listenForPointerCrossings(boundary: HTMLElement, onCross: (event: PointerEvent) => void, signal: AbortSignal) {
  let menu: 'requested' | 'over-menu' | undefined
  const capture = { capture: true, passive: true, signal }
  boundary.addEventListener('pointerdown', () => { menu = undefined }, capture)
  boundary.addEventListener('contextmenu', () => { menu = 'requested' }, capture)

  function cross(event: PointerEvent) {
    if (event.target !== boundary) return
    // A native popup takes the pointer away from Chromium while the document is still under the cursor.
    if (menu && !event.relatedTarget && event.type === 'pointerleave' &&
      boundary.contains(document.elementFromPoint(event.clientX, event.clientY))) {
      menu = 'over-menu'
      return
    }
    const returning = menu === 'over-menu' && !event.relatedTarget && event.type === 'pointerenter'
    menu = undefined
    if (!returning) onCross(event)
  }

  boundary.addEventListener('pointerenter', cross, { signal })
  boundary.addEventListener('pointerleave', cross, { signal })
}
