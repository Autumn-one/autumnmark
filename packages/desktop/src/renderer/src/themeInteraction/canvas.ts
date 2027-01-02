export interface Point {
  x: number
  y: number
}

// Muya owns the editable subtree and serializes it when copying a selection.
export function responseCanvas(width: number, height: number, kind: string, pixelBudget = Infinity, parent = document.body) {
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d')
  if (!pen) return
  const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(pixelBudget / (width * height)))
  canvas.width = width * ratio
  canvas.height = height * ratio
  canvas.className = 'theme-response'
  canvas.dataset.response = kind
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: width + 'px', height: height + 'px',
    pointerEvents: 'none', zIndex: '100', userSelect: 'none'
  })
  pen.scale(ratio, ratio)
  parent.append(canvas)
  return pen
}

const falloff = '#000 58%, #000e 68%, #0008 79%, #0002 91%, transparent 99%'
const fadeIn = 'transparent 1%, #0002 5%, #0008 11%, #000 22%'
const fadeOut = '#000 78%, #0008 89%, #0002 95%, transparent 99%'

export function trailCanvas(size: number, kind: string) {
  const pen = responseCanvas(size, size, kind)
  if (pen) pen.canvas.style.maskImage = `radial-gradient(closest-side, ${falloff})`
  return pen
}

// Fade the composited light once so overlapping sparks cannot build the cut edge back up.
// The pane itself is a natural boundary. A full-width slash only needs to fade vertically.
export function positionCanvas(
  pen: CanvasRenderingContext2D, bounds: DOMRect, area: DOMRect, spot?: { center: Point; radius: number }
) {
  const { left, top } = area
  pen.canvas.style.left = left + 'px'
  pen.canvas.style.top = top + 'px'
  const atLeft = left <= Math.max(0, bounds.left)
  const atTop = top <= Math.max(0, bounds.top)
  const atRight = area.right >= Math.min(window.innerWidth, bounds.right)
  const atBottom = area.bottom >= Math.min(window.innerHeight, bounds.bottom)
  const across = atLeft && atRight
  const tall = atTop && atBottom
  if (!across && !tall) {
    // Pointer canvases are trimmed at the pane edges. Keep the peak under the pointer.
    const shape = spot
      ? `${spot.radius}px at ${spot.center.x - left}px ${spot.center.y - top}px`
      : 'ellipse closest-side'
    pen.canvas.style.maskImage = `radial-gradient(${shape}, ${falloff})`
  } else if (across !== tall) {
    const start = (across ? atTop : atLeft) ? '#000' : fadeIn
    const end = (across ? atBottom : atRight) ? '#000' : fadeOut
    pen.canvas.style.maskImage = `linear-gradient(to ${across ? 'bottom' : 'right'}, ${start}, ${end})`
  }
  pen.beginPath()
  pen.rect(bounds.left - left, bounds.top - top, bounds.width, bounds.height)
  pen.clip()
}

// Trail samples stay in viewport coordinates even when a split pane moves under the pointer.
export function beginTrailFrame(pen: CanvasRenderingContext2D, host: HTMLElement, center: Point, size: number) {
  const bounds = host.getBoundingClientRect()
  const left = center.x - size / 2
  const top = center.y - size / 2
  pen.canvas.style.transform = `translate3d(${left}px, ${top}px, 0)`
  pen.clearRect(0, 0, size, size)
  pen.save()
  pen.translate(-left, -top)
  pen.beginPath()
  pen.rect(bounds.left, bounds.top, bounds.width, bounds.height)
  pen.clip()
}
