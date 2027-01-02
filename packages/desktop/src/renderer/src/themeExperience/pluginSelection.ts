const documentSelected = 'autumnmark:document-selected'

export function listenForDocumentSelection(
  host: HTMLElement,
  signal: AbortSignal,
  send: (type: string, value?: unknown) => void,
  enabled: () => boolean
) {
  let pending = 0
  let announced = false
  const capture = { capture: true, passive: true, signal }

  function reset() {
    if (pending) cancelAnimationFrame(pending)
    pending = 0
    announced = false
  }

  function notify() {
    reset()
    if (!enabled()) return
    announced = true
    send('event', { name: documentSelected, active: true })
  }

  function interrupt() {
    // Installed themes already stop playback on blur. Keep keys and clipboard contents in the editor.
    if (announced) send('blur')
    reset()
  }

  host.addEventListener(documentSelected, notify, { signal })
  host.addEventListener('keydown', event => {
    const editor = event.target
    if (event.defaultPrevented || event.isComposing || event.repeat || event.shiftKey || event.altKey ||
      !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'a' ||
      !(editor instanceof Element) || !editor.matches('.mu-editor')) return

    // Chromium can select natively without the menu command. Wait for its default action.
    reset()
    pending = requestAnimationFrame(() => {
      pending = 0
      const selection = document.getSelection()
      if (!event.defaultPrevented && selection && !selection.isCollapsed &&
        editor.contains(selection.anchorNode) && editor.contains(selection.focusNode)) notify()
    })
  }, { passive: true, signal })

  window.addEventListener('keydown', event => {
    if (!pending && !announced) return
    if (['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') return
    interrupt()
  }, capture)
  for (const type of ['copy', 'cut', 'paste']) window.addEventListener(type, interrupt, capture)
  for (const type of ['pointerdown', 'wheel', 'beforeinput', 'compositionstart']) {
    window.addEventListener(type, event => {
      if (!pending && !announced) return
      if (event.target instanceof Node && host.contains(event.target)) reset()
      else interrupt()
    }, capture)
  }
  window.addEventListener('blur', reset, { signal })
  signal.addEventListener('abort', reset, { once: true })
  return reset
}
