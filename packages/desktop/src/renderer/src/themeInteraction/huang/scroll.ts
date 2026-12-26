import { unit } from '../arcs/ink'
import type { Point } from '../canvas'

export function watchHuangScroll(host: HTMLElement, signal: AbortSignal, onTravel: (blade: Point, delta: number) => void) {
  const pane = host.closest('.document-body')
  const preview = host.tagName === 'MAIN'
  const locate = () => preview ? document.documentElement :
    host.querySelector<HTMLElement>(':scope > :is(.editor-component, .split-preview)')
  let viewport: HTMLElement | null = null
  let previous = 0
  let bufferedRatio = 0

  function updateSword() {
    if (!viewport || pane?.classList.contains('large-file-document')) return
    const ratio = unit(viewport.scrollTop / Math.max(1, viewport.scrollHeight - viewport.clientHeight))
    viewport.style.setProperty('--huang-progress', (ratio * 100).toFixed(2) + '%')
    return ratio
  }

  function travel(ratio: number, delta: number) {
    if (!viewport || !delta) return
    const rect = viewport.getBoundingClientRect()
    const x = viewport.clientLeft > 0 ? rect.left + 12 : Math.min(rect.right - 6, rect.left + viewport.clientWidth + 12)
    const y = (preview ? 0 : rect.top) + 17 + ratio * (viewport.clientHeight - 58)
    onTravel({ x, y }, delta)
  }

  function scroll(event: Event) {
    if (!viewport || event.target !== (preview ? document : viewport)) return
    const delta = viewport.scrollTop - previous
    previous = viewport.scrollTop
    if (!delta) return
    const ratio = updateSword()
    travel(ratio ?? bufferedRatio, delta)
  }

  const resize = new ResizeObserver(updateSword)
  function bindViewport() {
    const next = locate()
    if (next === viewport) return
    resize.disconnect()
    viewport = next
    if (!next) return
    previous = next.scrollTop
    next.classList.add('am-huang-scroll')
    resize.observe(next)
    const column = host.querySelector('.mu-container')
    if (column) resize.observe(column)
    updateSword()
  }

  // Muya replaces the mount element while initializing. Its wrapper survives document changes.
  const mounts = new MutationObserver(bindViewport)
  mounts.observe(host, { childList: true })
  bindViewport()
  pane?.setAttribute('data-huang-scroll', '')
  const target = preview ? document : host
  target.addEventListener('scroll', scroll, { capture: true, passive: true, signal })
  signal.addEventListener('abort', () => {
    mounts.disconnect()
    resize.disconnect()
    viewport?.style.removeProperty('--huang-progress')
    viewport?.classList.remove('am-huang-scroll')
    pane?.removeAttribute('data-huang-scroll')
  }, { once: true })

  // A paged seek can replace the rendered slice without changing its local scrollTop.
  return (ratio: number, prior?: number) => {
    bufferedRatio = ratio
    if (!viewport || prior === undefined || !pane?.classList.contains('large-file-document')) return
    travel(ratio, (ratio - prior) * viewport.clientHeight)
  }
}
