import { nativeImage, type WebContents } from 'electron'
import { withExportPage } from './pdfExport'

// During encoding, Chromium and the clipboard may hold additional uncompressed copies.
const MAX_PIXELS = 32 * 1024 * 1024
const MAX_DIMENSION = 32767
const MAX_TILE_WIDTH = 8192
const TILE_HEIGHT = 3072

export class PngSizeError extends Error {}

export function pngScale(width: number, height: number): number {
  const longest = Math.max(width, height)
  const pixels = width * height
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) {
    throw new Error('Invalid PNG dimensions')
  }
  if (width > MAX_TILE_WIDTH || longest > MAX_DIMENSION || pixels > MAX_PIXELS) throw new PngSizeError()
  return width * 2 <= MAX_TILE_WIDTH && longest * 2 <= MAX_DIMENSION && pixels * 4 <= MAX_PIXELS ? 2 : 1
}

async function captureTiles(contents: WebContents, width: number, height: number): Promise<Buffer> {
  const scale = pngScale(width, height)
  const rowBytes = width * scale * 4
  const bitmap = height > TILE_HEIGHT ? Buffer.allocUnsafe(rowBytes * height * scale) : undefined
  for (let y = 0; y < height; y += TILE_HEIGHT) {
    const rows = Math.min(TILE_HEIGHT, height - y)
    const { data } = await contents.debugger.sendCommand('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y, width, height: rows, scale }
    })
    const png = Buffer.from(data, 'base64')
    const tile = nativeImage.createFromBuffer(png)
    const size = tile.getSize()
    if (size.width !== width * scale || size.height !== rows * scale) {
      throw new Error('Unexpected PNG tile dimensions')
    }
    if (!bitmap) return png
    const bytes = tile.toBitmap()
    if (bytes.length !== rowBytes * rows * scale) throw new Error('Incomplete PNG tile')
    bytes.copy(bitmap, y * scale * rowBytes)
  }
  if (!bitmap) throw new Error('Empty PNG')
  return nativeImage.createFromBitmap(bitmap, { width: width * scale, height: height * scale }).toPNG()
}

export async function renderExportPng(html: string): Promise<Buffer> {
  if (Buffer.byteLength(html) > 128 * 1024 * 1024) throw new PngSizeError()
  return withExportPage(html, async contents => {
    const client = contents.debugger
    client.attach()
    try {
      // A fixed CSS viewport makes the output independent of the monitor's scaling.
      await client.sendCommand('Emulation.setDeviceMetricsOverride', {
        width: 1080, height: 720, deviceScaleFactor: 1, mobile: false
      })
      const { width, height } = await contents.executeJavaScript(`(async () => {
        await document.fonts.ready
        const body = document.body
        const bounds = body.getBoundingClientRect()
        return {
          width: Math.ceil(Math.max(body.scrollWidth, bounds.width)),
          height: Math.ceil(Math.max(body.scrollHeight, bounds.height))
        }
      })()`)
      return await captureTiles(contents, width, height)
    } finally {
      if (!contents.isDestroyed() && client.isAttached()) client.detach()
    }
  }, { offscreen: true })
}
