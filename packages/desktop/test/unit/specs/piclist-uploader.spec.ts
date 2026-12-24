// @vitest-environment node
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import fs from 'fs-extra'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_PICLIST_URL,
  isValidPiclistUrl,
  redactPiclistUrl,
  resolvePiclistHeartbeatUrl,
  resolvePiclistUploadUrl
} from '@shared/piclist'

type Handler = (event: unknown, req: unknown) => Promise<unknown>
const handlers = new Map<string, Handler>()

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: Handler) => handlers.set(channel, fn)
  }
}))

const { checkPiclistServer, parsePiclistUploadResponse, registerUploaderHandlers } = await import(
  'main_renderer/ipc/uploader'
)

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

interface RecordedRequest {
  method: string
  url: string
  contentType: string
  body: Buffer
}

let server: ReturnType<typeof createServer>
let baseUrl: string
let requests: RecordedRequest[] = []
let requestHandler: (req: IncomingMessage, res: ServerResponse, body: Buffer) => void

const readBody = (req: IncomingMessage): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })

const invoke = <T = unknown>(channel: string, payload: unknown): Promise<T> => {
  const handler = handlers.get(channel)
  if (!handler) throw new Error(`${channel} was not registered`)
  return handler(null, payload) as Promise<T>
}

beforeAll(async() => {
  registerUploaderHandlers()
  server = createServer(async(req, res) => {
    const body = await readBody(req)
    requests.push({
      method: req.method || '',
      url: req.url || '',
      contentType: String(req.headers['content-type'] || ''),
      body
    })
    requestHandler(req, res, body)
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  baseUrl = `http://127.0.0.1:${port}`
})

afterAll(async() => {
  await new Promise<void>(resolve => server.close(() => resolve()))
})

beforeEach(() => {
  requests = []
  requestHandler = (req, res) => {
    const [pathname] = (req.url || '').split('?')
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'GET' && pathname === '/heartbeat') {
      res.end(JSON.stringify({ success: true, result: 'alive' }))
      return
    }
    if (req.method === 'POST' && pathname === '/upload') {
      res.end(JSON.stringify({ success: true, result: ['https://cdn.example.com/piclist.png'] }))
      return
    }
    res.statusCode = 404
    res.end(JSON.stringify({ success: false }))
  }
})

describe('PicList URL helpers', () => {
  it('validates HTTP(S) URLs and rejects unsafe or malformed addresses', () => {
    expect(isValidPiclistUrl(DEFAULT_PICLIST_URL)).toBe(true)
    expect(isValidPiclistUrl('http://localhost:36677')).toBe(true)
    expect(isValidPiclistUrl('https://piclist.example.com/proxy/upload?picbed=s3')).toBe(true)

    expect(isValidPiclistUrl('')).toBe(false)
    expect(isValidPiclistUrl('   ')).toBe(false)
    expect(isValidPiclistUrl('127.0.0.1:36677')).toBe(false)
    expect(isValidPiclistUrl('ftp://127.0.0.1:36677/upload')).toBe(false)
    expect(isValidPiclistUrl('file:///etc/passwd')).toBe(false)
    expect(isValidPiclistUrl('http://user:pass@127.0.0.1:36677/upload')).toBe(false)
    expect(isValidPiclistUrl('http://127.0.0.1:36677/upload#frag')).toBe(false)
  })

  it('normalizes upload URLs and merges picbed, configName, and key parameters', () => {
    expect(resolvePiclistUploadUrl({ piclistUrl: 'http://127.0.0.1:36677' }))
      .toBe('http://127.0.0.1:36677/upload')
    expect(resolvePiclistUploadUrl({ piclistUrl: 'https://img.example.com/piclist/' }))
      .toBe('https://img.example.com/piclist/upload')
    expect(resolvePiclistUploadUrl({ piclistUrl: 'http://127.0.0.1:36677/heartbeat' }))
      .toBe('http://127.0.0.1:36677/upload')

    const merged = new URL(resolvePiclistUploadUrl({
      piclistUrl: 'http://127.0.0.1:36677/upload?picbed=old&extra=1',
      piclistPicbed: 'aws-s3',
      piclistConfigName: 'Docs',
      piclistServerKey: 'secret-token'
    }))
    expect(merged.pathname).toBe('/upload')
    expect(merged.searchParams.get('picbed')).toBe('aws-s3')
    expect(merged.searchParams.get('configName')).toBe('Docs')
    expect(merged.searchParams.get('key')).toBe('secret-token')
    expect(merged.searchParams.get('extra')).toBe('1')
  })

  it('derives sibling heartbeat URLs without forwarding query parameters or keys', () => {
    expect(resolvePiclistHeartbeatUrl('http://127.0.0.1:36677/upload?key=secret&picbed=s3'))
      .toBe('http://127.0.0.1:36677/heartbeat')
    expect(resolvePiclistHeartbeatUrl('https://img.example.com/piclist/upload'))
      .toBe('https://img.example.com/piclist/heartbeat')
    expect(resolvePiclistHeartbeatUrl('https://img.example.com/piclist/'))
      .toBe('https://img.example.com/piclist/heartbeat')
  })

  it('masks server keys in redacted URLs', () => {
    expect(redactPiclistUrl('https://img.example.com/upload?picbed=s3&key=super-secret'))
      .toBe('https://img.example.com/upload?picbed=s3&key=***')
  })
})

describe('parsePiclistUploadResponse', () => {
  it('extracts URLs from result arrays and fullResult fallbacks', () => {
    expect(parsePiclistUploadResponse({
      success: true,
      result: ['https://cdn.example.com/a.png']
    })).toEqual({ ok: true, url: 'https://cdn.example.com/a.png' })

    expect(parsePiclistUploadResponse({
      success: true,
      fullResult: [{ imgUrl: 'https://cdn.example.com/full.png' }]
    })).toEqual({ ok: true, url: 'https://cdn.example.com/full.png' })

    expect(parsePiclistUploadResponse({
      success: true,
      result: ['javascript:alert(1)']
    })).toEqual({ ok: false, message: '' })
  })

  it('extracts server error messages from message or msg', () => {
    expect(parsePiclistUploadResponse({
      success: false,
      message: 'server key is uncorrect'
    })).toEqual({ ok: false, message: 'server key is uncorrect' })

    expect(parsePiclistUploadResponse({
      success: false,
      msg: 'Unauthorized access'
    })).toEqual({ ok: false, message: 'Unauthorized access' })
  })
})

describe('PicList IPC heartbeat and upload integration', () => {
  it('checks /heartbeat via GET without forwarding URL query keys', async() => {
    const result = await invoke<{ available: boolean; endpoint?: string }>(
      'mt::uploader::check-piclist',
      `${baseUrl}/upload?picbed=github&key=do-not-send`
    )
    expect(result).toEqual({
      available: true,
      endpoint: `${baseUrl}/heartbeat`
    })
    expect(requests).toHaveLength(1)
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe('/heartbeat')
  })

  it('reports unavailable on non-PicList responses, HTTP errors, redirects, and invalid URLs', async() => {
    expect(await checkPiclistServer('not-a-url')).toMatchObject({ available: false })

    requestHandler = (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ ok: true }))
    }
    expect(await checkPiclistServer(`${baseUrl}/upload`)).toMatchObject({ available: false })

    requestHandler = (_req, res) => {
      res.statusCode = 302
      res.setHeader('Location', `${baseUrl}/other`)
      res.end()
    }
    expect(await checkPiclistServer(`${baseUrl}/upload`)).toMatchObject({ available: false })
  })

  it('uploads buffer images as multipart/form-data with routing params and unique names for generic clipboard images', async() => {
    const [url1, url2] = await Promise.all([
      invoke<string>('mt::uploader::upload', {
        pathname: '/tmp/notes/a.md',
        image: { data: new Uint8Array(PNG), name: 'image.png' },
        isPath: false,
        preferences: {
          currentUploader: 'piclist',
          cliScript: '',
          piclistUrl: baseUrl,
          piclistPicbed: 'aws-s3',
          piclistConfigName: 'Docs',
          piclistServerKey: 'top-secret'
        }
      }),
      invoke<string>('mt::uploader::upload', {
        pathname: '/tmp/notes/a.md',
        image: { data: new Uint8Array(PNG), name: 'image.png' },
        isPath: false,
        preferences: {
          currentUploader: 'piclist',
          cliScript: '',
          piclistUrl: baseUrl,
          piclistPicbed: 'aws-s3',
          piclistConfigName: 'Docs',
          piclistServerKey: 'top-secret'
        }
      })
    ])

    expect(url1).toBe('https://cdn.example.com/piclist.png')
    expect(url2).toBe('https://cdn.example.com/piclist.png')
    expect(requests).toHaveLength(2)

    const filenames: string[] = []
    for (const req of requests) {
      expect(req.method).toBe('POST')
      const reqUrl = new URL(req.url, baseUrl)
      expect(reqUrl.pathname).toBe('/upload')
      expect(reqUrl.searchParams.get('picbed')).toBe('aws-s3')
      expect(reqUrl.searchParams.get('configName')).toBe('Docs')
      expect(reqUrl.searchParams.get('key')).toBe('top-secret')
      expect(req.contentType).toMatch(/^multipart\/form-data; boundary=/)
      expect(req.body.includes(PNG)).toBe(true)
      const match = /filename="([^"]+)"/.exec(req.body.toString('latin1'))
      expect(match?.[1]).toMatch(/^\d+-\d+\.png$/)
      if (match?.[1]) filenames.push(match[1])
    }
    expect(new Set(filenames).size).toBe(2)
  })

  it('uploads local image files preserving the original filename and exact bytes', async() => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mt-piclist-src-'))
    const imageFile = path.join(dir, 'architecture-diagram.png')
    await fs.writeFile(imageFile, PNG)
    try {
      const url = await invoke<string>('mt::uploader::upload', {
        pathname: path.join(dir, 'note.md'),
        image: 'architecture-diagram.png',
        isPath: true,
        preferences: {
          currentUploader: 'piclist',
          cliScript: '',
          piclistUrl: `${baseUrl}/upload`
        }
      })
      expect(url).toBe('https://cdn.example.com/piclist.png')
      expect(requests).toHaveLength(1)
      expect(requests[0].body.toString('latin1')).toContain('filename="architecture-diagram.png"')
      expect(requests[0].body.includes(PNG)).toBe(true)
    } finally {
      await fs.remove(dir)
    }
  })

  it('surfaces PicList JSON errors even on HTTP 200 responses and never leaks server keys on network errors', async() => {
    requestHandler = (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ success: false, message: 'server key is uncorrect' }))
    }
    await expect(invoke('mt::uploader::upload', {
      pathname: '/tmp/notes/a.md',
      image: { data: new Uint8Array(PNG), name: 'photo.png' },
      isPath: false,
      preferences: {
        currentUploader: 'piclist',
        cliScript: '',
        piclistUrl: `${baseUrl}/upload`,
        piclistServerKey: 'wrong-key'
      }
    })).rejects.toThrow('PicList upload error: server key is uncorrect')

    // Point at a closed local port so fetch fails and verify key is redacted.
    const deadServer = createServer()
    await new Promise<void>(resolve => deadServer.listen(0, '127.0.0.1', resolve))
    const deadPort = (deadServer.address() as AddressInfo).port
    await new Promise<void>(resolve => deadServer.close(() => resolve()))

    let caughtError = ''
    try {
      await invoke('mt::uploader::upload', {
        pathname: '/tmp/notes/a.md',
        image: { data: new Uint8Array(PNG), name: 'photo.png' },
        isPath: false,
        preferences: {
          currentUploader: 'piclist',
          cliScript: '',
          piclistUrl: `http://127.0.0.1:${deadPort}/upload`,
          piclistServerKey: 'super-secret-do-not-leak'
        }
      })
    } catch (error) {
      caughtError = error instanceof Error ? error.message : String(error)
    }
    expect(caughtError).toContain('PicList upload failed')
    expect(caughtError).not.toContain('super-secret-do-not-leak')
    expect(caughtError).toContain('key=***')
  })
})
