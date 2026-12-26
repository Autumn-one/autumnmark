// A single scratch surface per texture size suffices because drawImage copies the frame synchronously.
export function texture(width: number, height: number) {
  let cache: { pen: OffscreenCanvasRenderingContext2D; image: ImageData; pixels: Uint32Array } | undefined
  return () => {
    if (cache) return cache
    if (typeof OffscreenCanvas === 'undefined') return
    const canvas = new OffscreenCanvas(width, height)
    const pen = canvas.getContext('2d')
    if (!pen) return
    const image = pen.createImageData(width, height)
    cache = { pen, image, pixels: new Uint32Array(image.data.buffer) }
    return cache
  }
}
