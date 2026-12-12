import { realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { hasMarkdownExtension } from 'common/filesystem/paths'
import { mediaFileKey } from './mediaDocuments'
import { diskImageSource, streamHash, targetImages, writeImageStream } from './imageStream'
import { scanImageSpans } from './imageSpans'
import type { ImageStorage } from './imageTransform'

async function readSource(pathname: string) {
  if (typeof pathname !== 'string' || !path.isAbsolute(pathname) || !hasMarkdownExtension(pathname))
    throw new Error('Expected a Markdown file')
  const target = await realpath(pathname)
  if (!hasMarkdownExtension(target)) throw new Error('Expected a Markdown file')
  const info = await stat(target, { bigint: true })
  if (!info.isFile()) throw new Error('Expected a file')
  const file = await diskImageSource(target)
  if (!file) throw new Error('Unsupported Markdown encoding')
  const spans = await scanImageSpans(file.source)
  const hash = mediaFileKey(info, target) + '/' + await streamHash(target)
  return { target, hash, source: file.source, spans }
}

export async function inspectImageStorage(pathname: string) {
  const { spans, hash } = await readSource(pathname)
  const compact = spans.filter(span => span.kind === 'compact').length
  const base64 = spans.filter(span => span.kind === 'base64').length
  return { compact, base64, hash }
}

export class ImageSourceChanged extends Error {}

export async function prepareImageConversion(pathname: string, format: ImageStorage, expected: string) {
  if (format !== 'compact' && format !== 'base64') throw new Error('Invalid image encoding')
  const { target, hash, source, spans } = await readSource(pathname)
  if (hash !== expected) throw new ImageSourceChanged('Document changed since scan')
  if (!targetImages(spans, format).length) return
  const compact = format === 'compact'
  const encoding = { encoding: compact ? 'utf16le' : 'utf8', isBom: compact }

  // Compression can take long enough for an external editor to save over the original.
  async function verifyTarget() {
    const info = await stat(target, { bigint: true })
    if (mediaFileKey(info, target) + '/' + await streamHash(target) !== expected)
      throw new ImageSourceChanged('Document changed during conversion')
  }
  return {
    target, encoding,
    write: async() => {
      await verifyTarget()
      return writeImageStream(target, source, spans, format, verifyTarget)
    }
  }
}

export type ImageConversion = NonNullable<Awaited<ReturnType<typeof prepareImageConversion>>>
