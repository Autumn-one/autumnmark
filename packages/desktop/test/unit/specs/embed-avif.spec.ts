import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'
import { embedImage } from '@/util/embedImage'

const avif = 'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAJwAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAL21kYXQSAAoIGAA2iAhoNCAyGRTHh4ZlAgggnlAAAABIWtlc1jHtPWPHymQ='

afterEach(() => vi.unstubAllGlobals())

describe('AVIF embedding', () => {
  it.each(['avif', 'AVIF'])('embeds a local .%s file with its original bytes and MIME type', async(extension) => {
    const imagePath = path.resolve(`screenshot.${extension}`)
    const bytes = new Uint8Array(Buffer.from(avif, 'base64'))
    const readFile = vi.fn().mockResolvedValue(bytes)
    vi.stubGlobal('window', { path, fileUtils: { readFile, stat: async() => ({ size: bytes.length }) } })

    const embedded = await embedImage(imagePath)

    expect(readFile).toHaveBeenCalledWith(imagePath)
    expect(embedded).toBe(`data:image/avif;base64,${avif}`)
  })

  it.each(['image/avif', '', 'application/octet-stream'])('embeds a dropped AVIF with type "%s" without transcoding it', async(type) => {
    const file = new File([new Uint8Array(Buffer.from(avif, 'base64'))], 'screenshot.avif', { type })

    expect(await embedImage(file)).toBe(`data:image/avif;base64,${avif}`)
  })
})
