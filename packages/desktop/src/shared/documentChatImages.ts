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

export class ChatImageProjection {
  readonly images: MarkdownEdit[] = []
  private readonly _prefix: string
  private _tail = ''
  private _offset = 0
  private _image?: { start: number; hash: number }

  constructor(namespace: string) {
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
          for (; cursor < imagePayload.lastIndex; cursor++) {
            this._image.hash = Math.imul(this._image.hash ^ source.charCodeAt(cursor), 0x01000193)
          }
        }
        if (cursor === source.length && !final) break
        const end = this._offset + cursor
        const { start, hash } = this._image
        const reference = this._prefix + (this.images.length + 1) + '-' + (hash >>> 0).toString(16).padStart(8, '0')
        this.images.push({ start, end, text: reference })
        parts.push(reference)
        this._image = undefined
      }

      imageHeader.lastIndex = cursor
      const header = imageHeader.exec(source)
      if (header) {
        parts.push(source.slice(cursor, header.index))
        this._image = { start: this._offset + header.index, hash: 0x811c9dc5 }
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

export function projectChatImages(source: string, namespace: string) {
  const projection = new ChatImageProjection(namespace)
  return { markdown: projection.write(source, true), projection }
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
