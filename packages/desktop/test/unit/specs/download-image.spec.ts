// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { diskImageThreshold } from '@shared/diskImage'
import { downloadImage } from '../../../src/main/ipc/downloadImage'

const { fetch, store } = vi.hoisted(() => ({ fetch: vi.fn(), store: vi.fn() }))
vi.mock('electron', () => ({ net: { fetch } }))
vi.mock('../../../src/main/filesystem/diskImage', () => ({ storeDiskImage: store }))

afterEach(() => vi.resetAllMocks())

describe('remote image embedding', () => {
  it('preserves small images and does not pass credentials to image hosts', async() => {
    fetch.mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'application/octet-stream' } }))
    const src = 'https://example.org/leaf.png?ver=1'
    expect(await downloadImage(src)).toBe('data:image/png;base64,AQID')
    expect(fetch).toHaveBeenCalledWith(src, expect.objectContaining({ credentials: 'omit', redirect: 'follow' }))
    expect(store).not.toHaveBeenCalled()
  })

  it('streams replies larger than the former clipboard limit without trusting Content-Length', async() => {
    let sent = 0
    const chunk = new Uint8Array(1024 * 1024)
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 24 * 1024 * 1024) controller.close()
        else {
          sent += chunk.length
          controller.enqueue(chunk)
        }
      }
    })
    fetch.mockResolvedValue(new Response(stream, { headers: { 'Content-Type': 'image/webp', 'Content-Length': '10' } }))
    let received = 0
    store.mockImplementation(async(input: AsyncIterable<Uint8Array>, mime: string) => {
      expect(sent).toBeLessThanOrEqual(diskImageThreshold + chunk.length)
      expect(mime).toBe('image/webp')
      for await (const part of input) received += part.length
      return 'cached'
    })
    expect(await downloadImage('https://example.org/unknown')).toBe('cached')
    expect(received).toBe(24 * 1024 * 1024)
  })

  it('rejects unsupported protocols and cancels a rejected document response', async() => {
    await expect(downloadImage('file:///image.png')).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
    const cancel = vi.fn()
    fetch.mockResolvedValue(new Response(new ReadableStream({ cancel }), { headers: { 'Content-Type': 'text/html' } }))
    await expect(downloadImage('https://example.org/image.png')).rejects.toThrow()
    expect(cancel).toHaveBeenCalledOnce()
    expect(store).not.toHaveBeenCalled()
  })
})

it('uses the final response path when the redirect has no MIME type', async() => {
  const response = new Response(new Uint8Array([1]))
  Object.defineProperty(response, 'url', { value: 'https://cdn.example.org/image.png' })
  fetch.mockResolvedValue(response)
  expect(await downloadImage('https://example.org/short')).toBe('data:image/png;base64,AQ==')
})

it('cancels a streaming response at the decoded byte limit', async() => {
  const cancel = vi.fn()
  const chunk = new Uint8Array(1024 ** 2)
  fetch.mockResolvedValue(new Response(new ReadableStream({ pull(c) { c.enqueue(chunk) }, cancel })))
  let received = 0
  store.mockImplementation(async(input: AsyncIterable<Uint8Array>) => {
    for await (const part of input) received += part.length
  })
  await expect(downloadImage('https://example.org/image.png')).rejects.toThrow('128 MiB')
  expect(received).toBe(128 * 1024 ** 2)
  expect(cancel).toHaveBeenCalledOnce()
})

it('does not extend the overall deadline for a trickle of bytes', async() => {
  vi.useFakeTimers()
  try {
    let sent = 0
    fetch.mockImplementation(async(_url, { signal }: RequestInit) => new Response(new ReadableStream({
      start(c) {
        const timer = setInterval(() => {
          c.enqueue(new Uint8Array([1]))
          sent++
        }, 10_000)
        signal?.addEventListener('abort', () => {
          clearInterval(timer)
          c.error(new Error('deadline'))
        })
      }
    })))
    const rejected = expect(downloadImage('https://example.org/slow.png')).rejects.toThrow('deadline')
    await vi.advanceTimersByTimeAsync(120_000)
    await rejected
    expect(sent).toBeGreaterThan(10)
  } finally {
    vi.useRealTimers()
  }
})
