import http from 'node:http'
import https from 'node:https'
import type { Socket } from 'node:net'
import tls from 'node:tls'

export interface LicenseHttpRequest {
  method: 'GET' | 'POST'
  url: string
  body?: string
  timeoutMs?: number
  signal?: AbortSignal
}

export interface LicenseHttpResponse {
  status: number
  body: string
}

export type ProxyResolver = (url: string) => Promise<string>
export type LicenseHttpTransport = (request: LicenseHttpRequest) => Promise<LicenseHttpResponse>

const MAX_RESPONSE_BYTES = 64 * 1024

function parseHttpProxy(proxyResult: string): URL | null {
  for (const part of proxyResult.split(';')) {
    const trimmed = part.trim()
    if (/^DIRECT$/i.test(trimmed)) return null
    const match = /^(?:PROXY|HTTPS)\s+(.+)$/i.exec(trimmed)
    if (!match) continue
    try {
      return new URL(match[1].includes('://') ? match[1] : `http://${match[1]}`)
    } catch {
      continue
    }
  }
  return null
}

async function openProxyTunnel(
  proxyUrl: URL,
  targetHost: string,
  targetPort: number,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const connectReq = http.request({
      host: proxyUrl.hostname,
      port: Number(proxyUrl.port || 80),
      method: 'CONNECT',
      path: `${targetHost}:${targetPort}`,
      timeout: timeoutMs,
      signal
    })
    connectReq.once('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy()
        reject(new Error(`Proxy tunnel failed: ${res.statusCode}`))
        return
      }
      resolve(socket)
    })
    connectReq.once('timeout', () => {
      connectReq.destroy(new Error('Proxy tunnel timed out'))
    })
    connectReq.once('error', reject)
    connectReq.end()
  })
}

/**
 * Performs HTTPS calls against the pinned private CA using Node's full standard
 * TLS chain, validity window, and IP SAN verification (never skipping checkServerIdentity).
 */
export function createPinnedHttpsTransport(
  rootCaPem: string,
  resolveProxy?: ProxyResolver
): LicenseHttpTransport {
  return async(request: LicenseHttpRequest): Promise<LicenseHttpResponse> => {
    const target = new URL(request.url)
    if (target.protocol !== 'https:') throw new Error('License transport requires HTTPS')
    const timeoutMs = request.timeoutMs ?? 10_000
    const rawHost = target.hostname.startsWith('[') && target.hostname.endsWith(']')
      ? target.hostname.slice(1, -1)
      : target.hostname
    const port = Number(target.port || 443)

    let proxyUrl: URL | null = null
    if (resolveProxy) {
      try {
        proxyUrl = parseHttpProxy(await resolveProxy(request.url))
      } catch {
        proxyUrl = null
      }
    }

    request.signal?.throwIfAborted()
    let tunnelSocket: ReturnType<typeof tls.connect> | undefined
    if (proxyUrl) {
      const baseSocket = await openProxyTunnel(proxyUrl, rawHost, port, timeoutMs, request.signal)
      tunnelSocket = tls.connect({
        socket: baseSocket,
        ca: [rootCaPem],
        rejectUnauthorized: true,
        minVersion: 'TLSv1.2',
        checkServerIdentity: (hostname, cert) => tls.checkServerIdentity(rawHost, cert)
      })
    }

    return new Promise<LicenseHttpResponse>((resolve, reject) => {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': 'AutumnMark-License'
      }
      if (request.body !== undefined) {
        headers['Content-Type'] = 'application/json'
        headers['Content-Length'] = String(Buffer.byteLength(request.body, 'utf8'))
      }

      const req = https.request(
        {
          hostname: rawHost,
          port,
          path: target.pathname + target.search,
          method: request.method,
          headers,
          signal: request.signal,
          ca: [rootCaPem],
          rejectUnauthorized: true,
          minVersion: 'TLSv1.2',
          checkServerIdentity: (hostname, cert) => tls.checkServerIdentity(hostname, cert),
          ...(tunnelSocket ? { createConnection: () => tunnelSocket } : {})
        },
        res => {
          const status = res.statusCode ?? 0
          // Never follow redirects on license requests.
          if (status >= 300 && status < 400) {
            res.resume()
            reject(new Error(`Unexpected redirect (${status})`))
            return
          }
          const chunks: Buffer[] = []
          let total = 0
          res.on('data', (chunk: Buffer) => {
            total += chunk.length
            if (total > MAX_RESPONSE_BYTES) {
              req.destroy(new Error('Response exceeds size limit'))
              return
            }
            chunks.push(chunk)
          })
          res.on('end', () => {
            resolve({ status, body: Buffer.concat(chunks, total).toString('utf8') })
          })
          res.on('error', reject)
        }
      )

      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error('License request timed out'))
      })
      req.once('error', reject)
      if (request.body !== undefined) req.write(request.body)
      req.end()
    })
  }
}
