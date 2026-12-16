import { realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { hasMarkdownExtension } from 'common/filesystem/paths'
import type { LinkedMedia } from '@shared/types/ipc'
import type { MarkdownEdit } from '@shared/markdownEdits'
import { diskVideoReferences } from '@shared/diskVideo'
import { mediaFileKey } from './mediaDocuments'
import { diskImageSource, streamHash, targetImages, writeImageStream } from './imageStream'
import { rewriteSpans, scanImageSpans, type TextSource } from './imageSpans'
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
  const hash = mediaFileKey(info, target) + '/' + await streamHash(target)
  return { target, hash, source: file.source }
}

export async function inspectImageStorage(pathname: string) {
  const { source, hash } = await readSource(pathname)
  const links: LinkedMedia[] = []
  const spans = await scanImageSpans(source, false, undefined, links)
  const compact = spans.filter(span => span.kind === 'compact').length
  const base64 = spans.filter(span => span.kind === 'base64').length
  return { compact, base64, hash, links }
}

export class ImageSourceChanged extends Error {}

function withLinkEdits(source: TextSource, edits: MarkdownEdit[]): TextSource {
  let offset = 0
  for (const { start, end, text } of edits) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < offset || end < start || typeof text !== 'string')
      throw new Error('Invalid media edit')
    offset = end
  }
  return () => rewriteSpans(source, edits, async function* (edit, input) {
    for await (const _part of input) {
      // The shared reader must reach the next untouched character before yielding the replacement.
    }
    yield edit.text
  })
}

export async function prepareImageConversion(pathname: string, format: ImageStorage, expected: string, edits: MarkdownEdit[] = []) {
  if (format !== 'compact' && format !== 'base64') throw new Error('Invalid image encoding')
  const { target, hash, source: original } = await readSource(pathname)
  if (hash !== expected) throw new ImageSourceChanged('Document changed since scan')
  // Feed new links and existing attachments through one writer so an interrupted conversion
  // cannot leave an intermediate document saved with the default insertion preference.
  const hasEdits = edits.length > 0
  const source = hasEdits ? withLinkEdits(original, edits) : original
  const spans = await scanImageSpans(source, hasEdits)
  if (!hasEdits && !targetImages(spans, format).length) return
  const videos = edits.some(edit => diskVideoReferences().test(edit.text))
  const compact = format === 'compact'
  const encoding = { encoding: compact ? 'utf16le' : 'utf8', isBom: compact }

  // Compression can take long enough for an external editor to save over the original.
  async function verifyTarget() {
    const info = await stat(target, { bigint: true })
    if (mediaFileKey(info, target) + '/' + await streamHash(target) !== expected)
      throw new ImageSourceChanged('Document changed during conversion')
  }
  return {
    target, encoding, hasEdits,
    write: async() => {
      await verifyTarget()
      return writeImageStream(target, source, spans, format, verifyTarget, videos)
    }
  }
}

export type ImageConversion = NonNullable<Awaited<ReturnType<typeof prepareImageConversion>>>
