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
    position: 'fixed', width: width + 'px', height: height + 'px',
    pointerEvents: 'none', zIndex: '100', userSelect: 'none'
  })
  pen.scale(ratio, ratio)
  parent.append(canvas)
  return pen
}

export function positionCanvas(pen: CanvasRenderingContext2D, bounds: DOMRect, left: number, top: number) {
  pen.canvas.style.left = left + 'px'
  pen.canvas.style.top = top + 'px'
  pen.beginPath()
  pen.rect(bounds.left - left, bounds.top - top, bounds.width, bounds.height)
  pen.clip()
}
