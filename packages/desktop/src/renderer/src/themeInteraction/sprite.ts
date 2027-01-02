interface SpriteOptions {
  crop?: readonly [number, number, number, number]
  feather?: number | 'ellipse'
  blackMatte?: boolean
}

// Screen blending inside a transparent canvas still paints the black backing over the page.
function removeMatte(c: CanvasRenderingContext2D) {
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height)
  const rgba = pixels.data
  for (let i = 0; i < rgba.length; i += 4) {
    const peak = Math.max(rgba[i], rgba[i + 1], rgba[i + 2])
    rgba[i + 3] *= peak / 255
    if (!peak) continue
    for (let j = i; j < i + 3; j++) rgba[j] *= 255 / peak
  }
  c.putImageData(pixels, 0, 0)
}

// Mask each tile at decode time. A destination-in pass on the live canvas would erase other layers.
export function prepareSprite(image: HTMLImageElement, options: SpriteOptions = {}) {
  const { crop = [0, 0, image.naturalWidth, image.naturalHeight], feather = 0.08, blackMatte } = options
  const [x, y, w, h] = crop
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  const c = canvas.getContext('2d')
  if (!c) return
  const { width, height } = canvas
  c.drawImage(image, x, y, w, h, 0, 0, width, height)
  if (blackMatte) removeMatte(c)
  c.globalCompositeOperation = 'destination-in'
  if (feather === 'ellipse') {
    c.translate(width / 2, height / 2)
    c.scale(width / 2, height / 2)
    const mask = c.createRadialGradient(0, 0, 0.52, 0, 0, 0.99)
    mask.addColorStop(0, '#000')
    mask.addColorStop(0.25, '#000e')
    mask.addColorStop(0.75, '#0002')
    mask.addColorStop(1, '#0000')
    c.fillStyle = mask
    c.fillRect(-1, -1, 2, 2)
  } else {
    for (const [dx, dy] of [[width, 0], [0, height]]) {
      const mask = c.createLinearGradient(0, 0, dx, dy)
      mask.addColorStop(0, '#0000')
      mask.addColorStop(feather * 0.2, '#0001')
      mask.addColorStop(feather, '#000')
      mask.addColorStop(1 - feather, '#000')
      mask.addColorStop(1 - feather * 0.2, '#0001')
      mask.addColorStop(1, '#0000')
      c.fillStyle = mask
      c.fillRect(0, 0, width, height)
    }
  }
  return canvas
}
