import { noteBody } from './flashcards/trailer'
import type { DocumentChatSelection, DocumentChatSnapshot, DocumentChatImage, DocumentChatProjectionOptions } from './documentChat'
import { locateSelectionInMarkdown, type EditorSelectionSnapshot } from './editorSelection'
import type { MarkdownEdit } from './markdownEdits'

const imageHeader = /data:image\/[\w.+-]+(?:;[\w-]+=[\w.%+-]+)*;base64,(?=[a-z\d+/])/gi
const incompleteImageHeader = /data:image\/[\w.%+=;-]*,?$/i
const imagePayload = /[a-z\d+/=]+/iy
const imageHeaderPrefix = 'data:image/'
export function* chatImageReferences(text: string): Generator<RegExpExecArray> {
  const pattern = /autumnmark-image:[\w-]*/g
  let match = pattern.exec(text)
  while (match) {
    yield match
    match = pattern.exec(text)
  }
}

function completeTextEnd(text: string): number {
  const incomplete = incompleteImageHeader.exec(text)
  if (incomplete) return incomplete.index
  const tail = text.slice(1 - imageHeaderPrefix.length).toLowerCase()
  for (let length = tail.length; length > 0; length--) {
    if (imageHeaderPrefix.startsWith(tail.slice(-length))) return text.length - length
  }
  return text.length
}

export const newChatImageNamespace = () => crypto.randomUUID().slice(0, 8)

export const maxDocumentChatImages = 4
const maxSourceImageChars = 16 * 1024 ** 2

interface PendingImage {
  start: number
  hash: number
  parts?: string[]
}

export class ChatImageProjection {
  readonly images: MarkdownEdit[] = []
  readonly sources: DocumentChatImage[] = []
  private readonly _prefix: string
  private _tail = ''
  private _offset = 0
  private _image?: PendingImage

  constructor(namespace: string, private readonly requested: readonly string[] = []) {
    this._prefix = 'autumnmark-image:' + namespace + '-'
  }

  write(text: string, final = false): string {
    const source = this._tail + text
    const parts: string[] = []
    let cursor = 0
    while (cursor < source.length || (final && this._image)) {
      if (this._image) {
        imagePayload.lastIndex = cursor
        const payload = imagePayload.exec(source)
        if (payload) {
          if (this._image.parts) {
            if (this._offset + imagePayload.lastIndex - this._image.start <= maxSourceImageChars) this._image.parts.push(payload[0])
            else delete this._image.parts
          }
          for (; cursor < imagePayload.lastIndex; cursor++) {
            this._image.hash = Math.imul(this._image.hash ^ source.charCodeAt(cursor), 0x01000193)
          }
        }
        if (cursor === source.length && !final) break
        const end = this._offset + cursor
        const { start, hash, parts: sourceParts } = this._image
        const reference = this._prefix + (this.images.length + 1) + '-' + (hash >>> 0).toString(16).padStart(8, '0')
        if (sourceParts && this.requested.includes(reference)) this.sources.push({ reference, url: sourceParts.join('') })
        this.images.push({ start, end, text: reference })
        parts.push(reference)
        this._image = undefined
      }

      imageHeader.lastIndex = cursor
      const header = imageHeader.exec(source)
      if (header) {
        parts.push(source.slice(cursor, header.index))
        const ordinalPrefix = this._prefix + (this.images.length + 1) + '-'
        const capture = this.requested.some(reference => reference.startsWith(ordinalPrefix))
        this._image = { start: this._offset + header.index, hash: 0x811c9dc5,
          parts: capture ? [header[0]] : undefined }
        for (cursor = header.index; cursor < imageHeader.lastIndex; cursor++) {
          this._image.hash = Math.imul(this._image.hash ^ source.charCodeAt(cursor), 0x01000193)
        }
      } else {
        const rest = source.slice(cursor)
        // A page can end in either the data URL header or its payload.
        const end = final ? rest.length : completeTextEnd(rest)
        parts.push(rest.slice(0, end))
        cursor += end
        break
      }
    }
    this._tail = source.slice(cursor)
    this._offset += cursor
    return parts.join('')
  }

  restore(edited: string, source: string): string {
    const images = new Map(this.images.map(image => [image.text, image]))
    return edited.replace(new RegExp(this._prefix + '[\\w-]*', 'g'), reference => {
      const image = images.get(reference)
      if (!image) throw new Error('Unknown embedded image reference')
      return source.slice(image.start, image.end)
    })
  }
}

export function projectChatImages(source: string, namespace: string, requested?: readonly string[]) {
  const projection = new ChatImageProjection(namespace, requested)
  return { markdown: projection.write(source, true), projection }
}

export function projectChatSnapshot(source: string, options?: DocumentChatProjectionOptions) {
  source = noteBody(source)
  if (!options) return { markdown: source }
  const { markdown, projection } = projectChatImages(source, options.namespace, options.readImages)
  return { markdown, imageOffsets: options.includeOffsets && projection.images.length ? projection.images : undefined, images: options.readImages ? projection.sources : undefined }
}

export function chatImageProjectedOffset(images: readonly MarkdownEdit[], offset: number): number {
  let delta = 0
  for (const image of images) {
    if (offset <= image.start) break
    if (offset < image.end) return image.start + delta
    delta += image.text.length - (image.end - image.start)
  }
  return offset + delta
}

export function projectChatSelection(selected: EditorSelectionSnapshot, namespace: string,
  snapshot?: DocumentChatSnapshot, viewportStart?: number): DocumentChatSelection {
  const { range, viewportOffset, truncated } = selected
  const lines = { startLine: range?.startLine, endLine: range?.endLine, truncated }
  const local = viewportOffset ?? range?.start
  const origin = viewportStart === undefined ? range?.start : local === undefined ? undefined : local - viewportStart
  if (snapshot && origin !== undefined && origin >= 0) {
    const offsets = snapshot.imageOffsets ?? []
    const limit = origin + selected.markdown.length
    const start = chatImageProjectedOffset(offsets, origin)
    const last = offsets.find(image => image.start < limit && image.end > limit)
    const end = chatImageProjectedOffset(offsets, last?.end ?? limit)
    const markdown = snapshot.markdown.slice(start, end)
    if (markdown === selected.markdown) return { markdown, start, end, ...lines }
    const images = offsets.filter(image => image.start < limit && image.end > origin)
    if (images.length) {
      const pieces = []
      let cursor = 0
      for (const image of images) {
        pieces.push(selected.markdown.slice(cursor, Math.max(0, image.start - origin)), image.text)
        cursor = image.end - origin
      }
      pieces.push(selected.markdown.slice(cursor))
      if (markdown === pieces.join('')) return { markdown, start, end, ...lines }
    }
  }
  const { markdown: projected, projection } = projectChatImages(selected.markdown, namespace)
  let markdown = projected
  if (snapshot && projection.images.length) {
    // A partial viewport may omit earlier images, so local ordinals cannot identify the original.
    const images = snapshot.imageOffsets ?? []
    markdown = projected.replace(/autumnmark-image:[a-f0-9]{8}-\d+-[a-f0-9]{8}/g, ref => {
      const matches = images.filter(image => image.text.endsWith(ref.slice(-9)))
      return matches.length === 1 ? matches[0].text : ref
    })
  }
  const match = snapshot && locateSelectionInMarkdown(snapshot.markdown, markdown)
  return { markdown, start: match?.start, end: match?.end, ...lines }
}
