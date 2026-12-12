import { rasterizeImage } from './clipboard'
import { dataURLToFile } from './dataURLToFile'
import { embedImage } from './embedImage'
import { diskImageFile } from './diskImage'
import { t } from '@/i18n'

export const imageFormats = ['png', 'jpeg', 'webp'] as const
export type ImageFormat = typeof imageFormats[number]

function animatedGif(bytes: Uint8Array) {
  let pos = 13 + (bytes[10] & 128 ? 3 << ((bytes[10] & 7) + 1) : 0)
  let frames = 0
  while (pos < bytes.length) {
    const block = bytes[pos++]
    if (block === 0x3b) return frames > 1
    if (block === 0x21) pos++
    else if (block === 0x2c) {
      frames++
      if (frames > 1) return true
      const flags = bytes[pos + 8]
      pos += 10 + (flags & 128 ? 3 << ((flags & 7) + 1) : 0)
    } else return true
    while (pos < bytes.length && bytes[pos]) pos += 1 + bytes[pos]
    pos++
  }
  return true
}

export function canConvertStillImage(bytes: Uint8Array, mime: string) {
  if (mime === 'image/gif') return !animatedGif(bytes)
  if (mime === 'image/jpeg' || mime === 'image/bmp' || mime.endsWith('icon')) return true
  const png = mime === 'image/png' || mime === 'image/apng'
  if (!png && mime !== 'image/webp') return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let pos = png ? 8 : 12; pos + 8 <= bytes.length;) {
    const tag = view.getUint32(pos + (png ? 4 : 0))
    // acTL (PNG) and ANIM/ANMF (WebP) precede their respective frame payloads.
    if (tag === 0x6163544c || tag === 0x414e494d || tag === 0x414e4d46) return false
    const size = view.getUint32(pos + (png ? 0 : 4), !png)
    pos += png ? 12 + size : 8 + size + (size % 2)
  }
  return true
}

export async function convertStillImage(source: string, documentPath: string, target: ImageFormat) {
  const embedded = await embedImage(source, documentPath)
  const input = await diskImageFile(embedded) ?? dataURLToFile(embedded)
  if (!input) throw new Error(t('embeddedImage.invalid'))
  const mime = `image/${target}` as const
  if (input.type === mime) return input
  const bytes = new Uint8Array(await input.arrayBuffer())
  if (!canConvertStillImage(bytes, input.type)) throw new Error(t('mediaConversion.protectedImage'))
  const output = await rasterizeImage(input, mime)
  return new File([output], 'image.' + target, { type: mime })
}
