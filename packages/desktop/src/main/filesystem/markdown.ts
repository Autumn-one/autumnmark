import fsPromises from 'fs/promises'
import { lstatSync, statSync } from 'fs'
import type { BigIntStats } from 'node:fs'
import path from 'path'
import log from 'electron-log'
import iconv from 'iconv-lite'
import { LINE_ENDING_REG, LF_LINE_ENDING_REG, CRLF_LINE_ENDING_REG } from '../config'
import { isDirectory2, isFile2 } from 'common/filesystem'
import { isCodePath } from '@shared/sourceView'
import { hasMarkdownExtension, isMarkdownFile, isCodeFile } from 'common/filesystem/paths'
import { isDrawingPath } from '@shared/drawing'
import { expandCompactImages, hasCompactImages } from './imageStorage'
import { diskImageInfo, diskImageReferences, diskImageThreshold, imageStorageOverride } from '@shared/diskImage'
import {
  diskImageSource, forEditor, imageTextSource, indexPagedMedia, matchSavedImages, maxProjectedUnits, projectStreamedImages, rememberProjectedImages, savedImageFormat,
  shouldDeferCompact, streamHash, writeImageStream, type ImageBaseline, type ImageSaved, type PreviousImages
} from './imageStream'
import { scanImageSpans, stringSource, type MediaSpan, type TextSource } from './imageSpans'
import { type PagedMedia, type probeLargeMarkdown, scannedFileBaseline } from './largeFile'
import type { ImageStorage } from './imageTransform'
import { t } from '../i18n'
import { DocumentFileError, normalizeAndResolvePath, writeFile, writeFileChunks } from '../filesystem'
import { diskVideoReferences, diskVideoThreshold, inlineVideoThreshold } from '@shared/diskVideo'
import { expandDiskVideos, readVideoMarkdown } from './diskVideo'
import { guessEncoding } from './encoding'
import { writePreservingHardlinks } from './hardlinkWrite'
import { supportsCreationTime } from './creationTime'
import { getEncodingName, type Encoding } from 'common/encoding'
import type { LineEnding } from '@shared/types/files'
import type { DiskBaseline } from '@shared/types/files'
import { contentSha256 } from 'common/filesystem'

interface MarkdownDocumentOptions {
  adjustLineEndingOnSave: boolean
  lineEnding: LineEnding
  encoding: Encoding
  preferredImageStorage?: ImageStorage
  previousPath?: string
  previousSha256?: string
  onImageSaved?: (baseline: ImageBaseline) => void
  verifyTarget?: () => Promise<void>
}

interface MarkdownDocumentRaw {
  rawBaseline: DiskBaseline
  isPendingCreation?: boolean
  markdown: string
  filename: string
  pathname: string
  encoding: Encoding
  lineEnding: LineEnding
  adjustLineEndingOnSave: boolean
  trimTrailingNewline: number
  isMixedLineEndings: boolean
}

const getLineEnding = (lineEnding: LineEnding): string => {
  if (lineEnding === 'lf') {
    return '\n'
  } else if (lineEnding === 'crlf') {
    return '\r\n'
  }

  // This should not happen but use fallback value.
  log.error(`Invalid end of line character: expected "lf" or "crlf" but got "${lineEnding}".`)
  return '\n'
}

const convertLineEndings = (text: string, lineEnding: LineEnding): string => {
  return text.replace(LINE_ENDING_REG, getLineEnding(lineEnding))
}

export async function* normalizeStream(pages: AsyncIterable<string>, ending: LineEnding) {
  let carry = ''
  for await (const page of pages) {
    const text = carry + page
    carry = text.endsWith('\r') ? '\r' : ''
    yield convertLineEndings(carry ? text.slice(0, -1) : text, ending)
  }
  if (carry) yield getLineEnding(ending)
}

// These examples only explain a failed full-document check. Limiting them
// must never determine whether a save is safe.
const getUnrepresentableCharacterSample = (content: string, encoding: string): string[] => {
  const checked = new Set<string>()
  const sample: string[] = []
  for (const character of content) {
    if (checked.has(character)) continue
    checked.add(character)
    const encoded = iconv.encode(character, encoding)
    if (iconv.decode(encoded, encoding, { stripBOM: false }) !== character) {
      sample.push(character)
      if (sample.length === 8) break
    }
  }
  return sample
}

export function normalizeExplorerPath(pathname: string) {
  const isDir = isDirectory2(pathname)
  if (!isDir && !isFile2(pathname)) return null
  const resolved = normalizeAndResolvePath(pathname)
  return resolved ? { isDir, path: resolved } : null
}

export const normalizeMarkdownPath = (
  pathname: string
): { isDir: boolean; path: string } | null => {
  const isDir = isDirectory2(pathname)
  if (isDir || isMarkdownFile(pathname) || isCodeFile(pathname) || (isDrawingPath(pathname) && isFile2(pathname))) {
    const resolved = normalizeAndResolvePath(pathname)
    if (resolved) {
      return { isDir, path: resolved }
    } else {
      console.error(`[ERROR] Cannot resolve "${pathname}".`)
    }
  }
  return null
}

export const normalizeCliMarkdownPath = (pathname: string) => {
  try {
    lstatSync(pathname)
    return normalizeMarkdownPath(pathname)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      log.error(err)
      return null
    }
    if (!hasMarkdownExtension(pathname)) return null
    try {
      if (!statSync(path.dirname(path.resolve(pathname))).isDirectory()) return null
    } catch (parentError) {
      log.error(parentError)
      return null
    }
    return { isDir: false, path: path.resolve(pathname), allowMissing: true }
  }
}

export const loadCliMarkdownFile = async(
  pathname: string,
  defaultEncoding: string,
  ...args: Parameters<typeof loadMarkdownFile> extends [string, ...infer Rest] ? Rest : never
): Promise<MarkdownDocumentRaw> => {
  try {
    return await loadMarkdownFile(pathname, ...args)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    await fsPromises.stat(path.dirname(pathname))
    return {
      pathname,
      filename: path.basename(pathname),
      markdown: '',
      rawBaseline: { exists: false },
      isPendingCreation: true,
      encoding: { encoding: defaultEncoding, isBom: false },
      lineEnding: args[0],
      adjustLineEndingOnSave: args[0] !== 'lf',
      trimTrailingNewline: args[2] ?? 2,
      isMixedLineEndings: false
    }
  }
}

/** Writes the confirmed pathname verbatim; extension defaults belong in the save dialog. */
export const writeMarkdownFile = async(
  pathname: string,
  content: string,
  options: MarkdownDocumentOptions
): Promise<Encoding> => {
  const { adjustLineEndingOnSave, lineEnding } = options

  if (adjustLineEndingOnSave) {
    content = convertLineEndings(content, lineEnding)
  }
  const codeFile = isCodePath(options.previousPath || pathname)
  if (!codeFile && ((hasMarkdownExtension(pathname) && /data:image\//i.test(content)) || diskImageReferences().test(content))) {
    const plan = await planImageSave(options.previousPath || pathname, options.preferredImageStorage, options.previousSha256)
    if (plan.mode === 'compact' || plan.preserve || diskImageReferences().test(content)) {
      const written = await writeEmbeddedImages(pathname, stringSource(content), plan, {
        verify: options.verifyTarget, videos: diskVideoReferences().test(content),
        onSaved: options.onImageSaved, editorText: content
      })
      if (written) return written
    }
  }
  const { encoding, isBom } = options.encoding
  const buffer = iconv.encode(content, encoding, { addBOM: isBom })
  // iconv substitutes unrepresentable characters silently (#5614). Only strip
  // a BOM we requested so a leading U+FEFF in the document remains significant.
  if (iconv.decode(buffer, encoding, { stripBOM: !!isBom }) !== content) {
    const sample = getUnrepresentableCharacterSample(content, encoding)
    const examples = sample.length
      ? ` (${sample.map(character => JSON.stringify(character)).join(', ')})`
      : ''
    const error = new Error(
      `Cannot save using "${getEncodingName(options.encoding)}" because some characters${examples} cannot be represented. Open the Command Palette, run "Change Encoding", select UTF-8, and save again.`
    )
    error.name = 'EncodingLossError'
    return Promise.reject(error)
  }

  await writePreservingHardlinks(pathname, async target => {
    if (!codeFile && diskVideoReferences().test(content)) {
      await writeFileChunks(target, expandDiskVideos(content, encoding, !!isBom), options.verifyTarget)
    } else if (options.verifyTarget || supportsCreationTime) {
      // The staged writer can set metadata on its open handle without reopening the temporary file over SMB.
      await writeFileChunks(target, (async function* () { yield buffer })(), options.verifyTarget)
    } else {
      await writeFile(target, buffer)
    }
  })
  return options.encoding
}

type ProbedMarkdown = NonNullable<Awaited<ReturnType<typeof probeLargeMarkdown>>>

// Offsets count decoded characters. Only reuse them for the same bytes and decoder.
const projectedImages = new Map<string, MediaSpan[]>()

function rememberImageSpans(sha256: string, encoding: string, spans: MediaSpan[]) {
  if (!spans.length || spans.length > 4096) return
  projectedImages.set(sha256 + '/' + encoding, spans.map(span => ({ ...span })))
  const oldest = projectedImages.keys().next().value
  if (projectedImages.size > 16 && oldest) projectedImages.delete(oldest)
}

async function readProjectedStorage(pathname: string, file: ProbedMarkdown, source: TextSource, spans: MediaSpan[], deferCompact: boolean) {
  const rawSha256 = file.baseline.savedContent?.sha256 ?? await streamHash(pathname)
  const markdown = await projectStreamedImages(source, forEditor(spans, file.baseline.sizeBytes), deferCompact)
  rememberProjectedImages(file.baseline.fileVersion, spans, deferCompact)
  rememberImageSpans(rawSha256, file.encoding, spans)
  return {
    markdown,
    encoding: { encoding: file.encoding, isBom: file.bom },
    rawBaseline: { exists: true as const, sizeBytes: file.baseline.sizeBytes, mtimeMs: file.baseline.mtimeMs, rawSha256 }
  }
}

export const readMarkdownStorage = async(pathname: string, autoGuessEncoding: boolean, requireLossless = false, deferImages = false) => {
  const diskStat = await fsPromises.stat(path.resolve(pathname))
  if (diskStat.size >= diskImageThreshold && hasMarkdownExtension(pathname)) {
    const file = await diskImageSource(pathname, autoGuessEncoding)
    if (file) {
      const spans = await scanImageSpans(file.source)
      return readProjectedStorage(pathname, file, file.source, spans, deferImages && shouldDeferCompact(spans))
    }
    throw new DocumentFileError(t('largeFile.unbufferedOpenLimit'))
  }
  const streamed = diskStat.size >= diskVideoThreshold && !isCodePath(pathname) ? await readVideoMarkdown(pathname) : null
  const buffer = streamed?.buffer ?? await fsPromises.readFile(pathname)

  const wideEncoding = streamed?.wideEncoding
  const encoding = wideEncoding
    ? { encoding: wideEncoding, isBom: buffer.indexOf(iconv.encode('\uFEFF', wideEncoding)) === 0 }
    : guessEncoding(buffer, autoGuessEncoding)
  const supported = iconv.encodingExists(encoding.encoding)
  if (!supported) {
    throw new Error(`"${encoding.encoding}" encoding is not supported.`)
  }

  const markdown = iconv.decode(buffer, encoding.encoding)
  if (requireLossless && !iconv.encode(markdown, encoding.encoding, { addBOM: encoding.isBom }).equals(buffer))
    throw new Error('Could not decode the document without changing its original bytes')
  return {
    markdown,
    encoding,
    rawBaseline: { exists: true as const, sizeBytes: streamed?.sizeBytes ?? buffer.byteLength, mtimeMs: diskStat.mtimeMs, rawSha256: streamed?.rawSha256 ?? contentSha256(buffer) }
  }
}

export async function readMarkdownSource(pathname: string, autoGuessEncoding: boolean, requireLossless = false, deferImages = false) {
  const source = await readMarkdownStorage(pathname, autoGuessEncoding, requireLossless, deferImages)
  // Larger Markdown files were already rewritten while streaming. Any remaining
  // am3 text is literal, and reparsing the whole document can exhaust the heap.
  const size = source.rawBaseline.sizeBytes
  if (size < diskImageThreshold && hasMarkdownExtension(pathname) && source.markdown.includes('am3:')) {
    const text = stringSource(source.markdown)
    const staged = forEditor(await scanImageSpans(text), size)
    const deferred = deferImages && shouldDeferCompact(staged)
    if (deferred || staged.some(span => span.framed)) source.markdown = await projectStreamedImages(text, staged, deferred)
    else if (staged.length) source.markdown = await expandCompactImages(source.markdown)
  }
  return source
}

interface ImageSavePlan {
  mode: ImageStorage
  previous?: PreviousImages
  preserve?: boolean
}

export async function planImageSave(pathname: string, preferred?: ImageStorage, sha256?: string): Promise<ImageSavePlan> {
  const previous = await diskImageSource(pathname)
  if (!previous) return { mode: preferred ?? 'compact' }
  const cached = sha256 ? projectedImages.get(sha256 + '/' + previous.encoding) : undefined
  const spans = cached ? cached.map(span => ({ ...span })) : await scanImageSpans(previous.source)
  const images = spans.filter(span => span.kind === 'base64' || span.kind === 'compact')
  const portable = images.length > 0 && images.every(span => span.kind === 'base64')
  const mode = preferred ?? (portable ? 'base64' : 'compact')
  if (!images.length) return { mode }
  const utf16 = previous.encoding === 'utf16le' ? { pathname, bom: previous.bom } : undefined
  return {
    mode,
    previous: { source: previous.source, spans: images, utf16 },
    preserve: images.some(span => span.kind !== mode)
  }
}

export async function imageSourceFormat(
  pathname: string | undefined, preferred: ImageStorage | undefined, src: string, occurrence: number,
  signal = new AbortController().signal
) {
  signal.throwIfAborted()
  const explicit = imageStorageOverride(src)
  if (explicit) return explicit
  if (!pathname) return preferred ?? 'compact'
  if (!hasMarkdownExtension(pathname) && !diskImageReferences().test(src)) return 'base64'
  const file = await diskImageSource(pathname)
  signal.throwIfAborted()
  if (!file) return preferred ?? 'compact'
  return savedImageFormat(file.source, file.baseline.fileVersion, preferred, src, occurrence, signal)
}

// After a text-only edit, every staged reference expands to a known number of
// characters. Conversions or ambiguous syntax require a fresh parse on the next save.
function savedImageSpans(text: string, images: MediaSpan[], targets: MediaSpan[]) {
  if (images.length !== targets.length || images.length > 4096 || /am3:/i.test(text)) return []
  if (text.match(/data:image\//gi)?.length !== images.length) return []
  const result: MediaSpan[] = []
  let delta = 0
  for (const [index, span] of targets.entries()) {
    if (images[index].keepBase64 || span.kind !== 'cache' || span.unquoted) return []
    const start = span.start + delta
    const info = diskImageInfo(span.header)
    if (!info) return []
    if (span.keepBase64 && !info.compact) {
      const header = 'data:' + span.mime + ';base64,'
      const end = start + header.length + 4 * Math.ceil(info.size / 3)
      result.push({ start, end, kind: 'base64', header, mime: span.mime, imageKey: span.imageKey })
    } else if (!span.keepBase64 && span.reuse) {
      const end = start + (span.reuse.end - span.reuse.start) / 2
      result.push({ start, end, kind: 'compact', header: 'am3:', mime: '', compactDigest: span.reuse.digest })
    } else return []
    delta = result[index].end - span.end
  }
  return result
}

interface ImageWriteOptions {
  verify?: (temporary: string) => Promise<void>
  videos?: boolean
  editorPages?: string[]
  onSaved?: ImageSaved
  editorText?: string
}

export async function writeEmbeddedImages(
  destination: string, source: TextSource, requested: ImageSavePlan | (() => Promise<ImageSavePlan>), options: ImageWriteOptions = {}
) {
  const { verify, videos, editorPages, onSaved, editorText } = options
  const spans = await scanImageSpans(source, true)
  const images = spans.filter(span => span.kind === 'cache' || span.kind === 'base64')
  if (!images.length) return
  // Paged attachments carry their own storage format, including after a cold reopen.
  const plan: ImageSavePlan = images.every(image => imageStorageOverride(image.header) || image.keepBase64)
    ? { mode: 'base64' } : typeof requested === 'function' ? await requested() : requested
  if (!plan.preserve && plan.mode === 'base64' && images.every(span => span.kind === 'base64')) return
  const saved = await matchSavedImages(plan.previous, source, images.filter(image => !image.keepBase64), !!plan.preserve)
  const targets: MediaSpan[] = []
  let mode: ImageStorage = 'base64'
  for (const image of images) {
    const format = imageStorageOverride(image.header) ?? saved.get(image) ?? plan.mode
    if (!image.keepBase64 && format === 'compact') {
      targets.push(image)
      mode = 'compact'
    } else if (image.kind === 'cache') {
      targets.push({ ...image, keepBase64: true })
    }
  }
  if (!targets.length) return
  // Only the final pass needs a memory buffer. Keep the editor's URLs before the
  // writer substitutes AM3 records or expands staged attachments.
  async function* capturePages() {
    let units = 0
    for await (const page of source()) {
      units += page.length
      if (units <= maxProjectedUnits) editorPages?.push(page)
      else if (editorPages?.length) editorPages.length = 0
      yield page
    }
  }
  const committed: ImageSaved = (baseline, paged) => {
    onSaved?.(baseline, paged)
    if (editorText && !videos) {
      const output = savedImageSpans(editorText, images, targets)
      rememberImageSpans(baseline.rawSha256, mode === 'compact' ? 'utf16le' : 'utf8', output)
    }
  }
  return writeImageStream(destination, editorPages ? capturePages : source, targets, mode, verify, videos,
    onSaved ? committed : undefined)
}

/** Keep the page-backed editor unless an actual attachment needs a different in-memory representation. */
export async function loadProjectedMarkdownFile(
  pathname: string,
  file: ProbedMarkdown,
  preferredEol: LineEnding,
  autoGuessEncoding: boolean,
  trimTrailingNewline: number,
  autoNormalizeLineEndings: boolean,
  deferImages = false,
  paged?: { force: boolean; accept: (media: PagedMedia) => void }
): Promise<MarkdownDocumentRaw | undefined> {
  const size = file.baseline.sizeBytes
  if (file.sourceOnly) return
  // Reuse the media scan for conflict checks without a second pass over large documents.
  const rememberScan = file.baseline.savedContent ? undefined : async(handle: fsPromises.FileHandle, before: BigIntStats, sha256: string) => {
    file.baseline = await scannedFileBaseline(file.baseline, handle, before, sha256)
  }
  const found = file.hasMediaPrefix ?? await hasCompactImages(pathname, file.encoding, size >= diskImageThreshold,
    size >= inlineVideoThreshold, rememberScan)
  if (!found) {
    rememberProjectedImages(file.baseline.fileVersion, [])
    return
  }
  const source = imageTextSource(pathname, file)
  let units = 0
  let privateMarker = false
  let tail = ''
  async function* measured() {
    for await (const part of source()) {
      units += part.length
      if (!privateMarker && paged && file.encoding === 'utf16le') {
        privateMarker = /~am[iv]-/i.test(tail + part.slice(0, 4)) || /~am[iv]-/i.test(part)
        tail = part.length < 4 ? (tail + part).slice(-4) : part.slice(-4)
      }
      yield part
    }
  }
  const spans = await scanImageSpans(measured)
  const staged = forEditor(spans, size)
  if (!staged.length) {
    rememberProjectedImages(file.baseline.fileVersion, [])
    return
  }
  // Include room for each generated marker. Inline video payloads remain in the editor.
  const projected = staged.reduce((length, span) =>
    span.kind === 'inlineVideo' ? length : length - (span.end - span.start) + 256, units)
  if (paged && (paged.force || projected > maxProjectedUnits)) {
    const media = await indexPagedMedia({ ...file, pathname }, source, staged)
    // Small inline images can stay in the text and never appear in the range index.
    media.compactOnly = !privateMarker && media.ranges.length === spans.length &&
      spans.every(span => span.kind === 'compact' && !span.unquoted)
    if (media.ranges.length) paged.accept(media)
    return
  }
  let storage
  const deferred = deferImages && shouldDeferCompact(staged)
  if (deferred || size >= diskImageThreshold || staged.some(span => span.framed)) {
    storage = await readProjectedStorage(pathname, file, source, spans, deferred)
  } else {
    storage = await readMarkdownStorage(pathname, autoGuessEncoding)
    storage.markdown = await expandCompactImages(storage.markdown)
  }
  return asMarkdownDocument(pathname, storage, preferredEol, trimTrailingNewline, autoNormalizeLineEndings)
}

export const loadMarkdownFile = async(
  pathname: string,
  preferredEol: LineEnding,
  autoGuessEncoding: boolean = true,
  trimTrailingNewline: number = 2,
  autoNormalizeLineEndings: boolean = false,
  deferImages = false
): Promise<MarkdownDocumentRaw> => {
  const source = await readMarkdownSource(pathname, autoGuessEncoding, false, deferImages)
  return asMarkdownDocument(pathname, source, preferredEol, trimTrailingNewline, autoNormalizeLineEndings)
}

export function asMarkdownDocument(
  pathname: string,
  source: Pick<MarkdownDocumentRaw, 'encoding' | 'markdown' | 'rawBaseline'>,
  preferredEol: LineEnding,
  trimTrailingNewline: number,
  autoNormalizeLineEndings: boolean
): MarkdownDocumentRaw {
  const { encoding, rawBaseline } = source
  let { markdown } = source
  const isLf = LF_LINE_ENDING_REG.test(markdown)
  const isCrlf = CRLF_LINE_ENDING_REG.test(markdown)
  const isMixedLineEndings = isLf && isCrlf
  const isUnknownEnding = !isLf && !isCrlf
  let lineEnding: LineEnding = preferredEol
  if (isLf && !isCrlf) {
    lineEnding = 'lf'
  } else if (isCrlf && !isLf) {
    lineEnding = 'crlf'
  }

  let adjustLineEndingOnSave = false

  if (isMixedLineEndings || isUnknownEnding || lineEnding !== 'lf') {
    markdown = convertLineEndings(markdown, 'lf')
    // MarkText always uses LF internally. If the user did not request LF line
    // endings, we need to adjust on save.
    adjustLineEndingOnSave = !autoNormalizeLineEndings && lineEnding !== 'lf'
  }

  if (trimTrailingNewline === 2) {
    if (!markdown) {
      trimTrailingNewline = 3
    } else {
      const lastIndex = markdown.length - 1
      if (lastIndex >= 1 && markdown[lastIndex] === '\n' && markdown[lastIndex - 1] === '\n') {
        trimTrailingNewline = 2
      } else if (markdown[lastIndex] === '\n') {
        trimTrailingNewline = 1
      } else {
        trimTrailingNewline = 0
      }
    }
  }

  const filename = path.basename(pathname)

  return {
    markdown,
    rawBaseline,
    filename,
    pathname,
    encoding,
    lineEnding,
    adjustLineEndingOnSave,
    trimTrailingNewline,
    isMixedLineEndings
  }
}
