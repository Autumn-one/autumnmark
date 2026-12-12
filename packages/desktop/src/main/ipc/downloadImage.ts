import { net } from 'electron'
import { diskImageThreshold } from '@shared/diskImage'
import { mimeFromImagePath } from '@shared/embeddedImage'
import { storeDiskImage } from '../filesystem/diskImage'
import { TIMEOUT_MS } from './plantumlFetch'

export async function downloadImage(src: string): Promise<string> {
  const url = new URL(src)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Invalid image URL')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await net.fetch(url.href, { credentials: 'omit', redirect: 'follow', signal: controller.signal })
    const reader = response.body?.getReader()
    if (!reader) throw new Error('Empty image response')
    try {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
      const mime = !type || type === 'application/octet-stream' ? mimeFromImagePath(url.pathname) : type
      if (!/^image\/[\w.+-]+$/.test(mime)) throw new Error('Expected an image response')

      // Count delivered bytes. Content-Length may be absent or describe compressed transfer bytes.
      const parts: Uint8Array[] = []
      let size = 0
      while (size < diskImageThreshold) {
        timeout.refresh()
        const { value, done } = await reader.read()
        if (done) {
          if (!size) throw new Error('Empty image response')
          return 'data:' + mime + ';base64,' + Buffer.concat(parts, size).toString('base64')
        }
        parts.push(value)
        size += value.byteLength
      }
      async function* remaining(input: NonNullable<typeof reader>) {
        yield* parts
        parts.length = 0
        for (;;) {
          timeout.refresh()
          const { value, done } = await input.read()
          if (done) return
          yield value
        }
      }
      return await storeDiskImage(remaining(reader), mime)
    } finally {
      await reader.cancel().catch(() => {})
    }
  } finally {
    clearTimeout(timeout)
  }
}
