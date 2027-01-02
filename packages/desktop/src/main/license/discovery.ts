import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { sync as writeAtomic } from 'write-file-atomic'
import type { SignedServerConfig } from '@shared/license'
import { verifySignedServerConfig } from './crypto'
import type { LicenseHttpResponse, LicenseHttpTransport } from './httpsClient'
import { readBody, type FetchSource } from '../ipc/remoteContent'

const NOTIFY_REPO = 'Autumn-one/notify'
const NOTIFY_BRANCH = 'main'
const CONFIG_FILE = 'license-server.json'
const RAW_URL = `https://raw.githubusercontent.com/${NOTIFY_REPO}/${NOTIFY_BRANCH}/${CONFIG_FILE}`
const API_URL = `https://api.github.com/repos/${NOTIFY_REPO}/contents/${CONFIG_FILE}`

// Direct GitHub API/Raw first, then sequential mirrors; mirrors only read public signed JSON.
const MIRROR_PREFIXES = [
  'https://proxy.gitwarp.top/',
  'https://ghfast.top/',
  'https://gh-proxy.org/',
  'https://v4.gh-proxy.org/',
  'https://v6.gh-proxy.org/',
  'https://cdn.gh-proxy.org/'
]

const MAX_CONFIG_BYTES = 16 * 1024
const FETCH_TIMEOUT_MS = 5000
const HEALTH_TIMEOUT_MS = 6000
const HEALTH_ATTEMPT_DELAYS_MS = [0, 400, 1000]

type HealthError = 'network_error' | 'server_error'
type EndpointResolution =
  | { endpoint: string; errorCode: null }
  | { endpoint: null; errorCode: 'config_unavailable' | HealthError }

export interface DiscoveryOptions {
  cachePath: string
  configPublicKeyPem: string
  allowLoopback?: boolean
  notifyOverrideUrl?: string | null
  fetchSource: FetchSource
  transport: LicenseHttpTransport
}

interface EndpointCacheFile {
  schema: 1
  config: SignedServerConfig
}

function withTimeout(ms: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms)
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}

async function fetchJsonText(
  url: URL,
  fetchSource: FetchSource,
  githubApi: boolean,
  signal?: AbortSignal
): Promise<string | null> {
  try {
    const response = await fetchSource(url.href, {
      signal: withTimeout(FETCH_TIMEOUT_MS, signal),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      headers: {
        Accept: githubApi ? 'application/vnd.github+json' : 'application/json, text/plain',
        'User-Agent': 'AutumnMark'
      }
    })
    if (!response.ok) {
      await response.body?.cancel()
      return null
    }
    const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
    if (contentType.includes('text/html')) {
      await response.body?.cancel()
      return null
    }
    const raw = await readBody(response, MAX_CONFIG_BYTES)
    if (!raw) return null
    const text = new TextDecoder('utf-8', { fatal: true }).decode(raw).trim()
    if (!text || /^<(?:!doctype\b|html[\s>])/i.test(text)) return null
    if (!githubApi) return text
    const envelope = JSON.parse(text) as { type?: string; encoding?: string; content?: string }
    if (envelope.type !== 'file' || envelope.encoding !== 'base64' || typeof envelope.content !== 'string') {
      return null
    }
    const decoded = Buffer.from(envelope.content, 'base64')
    if (decoded.length > MAX_CONFIG_BYTES) return null
    return new TextDecoder('utf-8', { fatal: true }).decode(decoded).trim()
  } catch {
    return null
  }
}

export class EndpointDiscovery {
  private readonly cachePath: string
  private readonly configPublicKeyPem: string
  private readonly allowLoopback: boolean
  private readonly notifyOverrideUrl: string | null
  private readonly fetchSource: FetchSource
  private readonly transport: LicenseHttpTransport
  private cached: SignedServerConfig | null = null

  constructor(options: DiscoveryOptions) {
    this.cachePath = options.cachePath
    this.configPublicKeyPem = options.configPublicKeyPem
    this.allowLoopback = options.allowLoopback === true
    this.notifyOverrideUrl = options.notifyOverrideUrl ?? null
    this.fetchSource = options.fetchSource
    this.transport = options.transport
    this.cached = this.loadTrustedCache()
  }

  private loadTrustedCache(): SignedServerConfig | null {
    try {
      if (!existsSync(this.cachePath)) return null
      const parsed = JSON.parse(readFileSync(this.cachePath, 'utf8')) as Partial<EndpointCacheFile>
      if (parsed.schema !== 1) return null
      if (!verifySignedServerConfig(parsed.config, this.configPublicKeyPem, this.allowLoopback)) {
        return null
      }
      return parsed.config
    } catch {
      return null
    }
  }

  private persistTrustedCache(cfg: SignedServerConfig): void {
    this.cached = cfg
    try {
      mkdirSync(path.dirname(this.cachePath), { recursive: true, mode: 0o700 })
      const payload: EndpointCacheFile = { schema: 1, config: cfg }
      writeAtomic(this.cachePath, JSON.stringify(payload), { mode: 0o600 })
    } catch {
      // Keep verified endpoint in memory even if disk is read-only.
    }
  }

  private acceptsCandidate(candidate: SignedServerConfig): boolean {
    if (!this.cached) return true
    if (candidate.version < this.cached.version) return false
    if (candidate.version === this.cached.version) {
      return candidate.endpoint === this.cached.endpoint && candidate.updatedAt === this.cached.updatedAt
    }
    return true
  }

  private async probeHealth(endpoint: string, signal?: AbortSignal): Promise<HealthError | null> {
    // Only the read-only health check is safe to replay. Never retry activation or verification POSTs here.
    let lastError: HealthError = 'network_error'
    for (const waitMs of HEALTH_ATTEMPT_DELAYS_MS) {
      if (waitMs) {
        try {
          await delay(waitMs, undefined, { signal })
        } catch {
          return 'network_error'
        }
      }
      if (signal?.aborted) return 'network_error'
      let res: LicenseHttpResponse
      try {
        res = await this.transport({
          method: 'GET',
          url: `${endpoint}/api/v1/health`,
          timeoutMs: HEALTH_TIMEOUT_MS,
          // A socket inactivity timeout alone does not bound a stalled TLS handshake.
          signal: withTimeout(HEALTH_TIMEOUT_MS, signal)
        })
      } catch {
        lastError = 'network_error'
        continue
      }
      if (res.status === 408 || res.status >= 500) {
        lastError = 'server_error'
        continue
      }
      if (res.status !== 200) return 'server_error'
      try {
        const parsed = JSON.parse(res.body) as { ok?: boolean; service?: string }
        return parsed.ok === true && parsed.service === 'autumnmark-license' ? null : 'server_error'
      } catch {
        return 'server_error'
      }
    }
    return lastError
  }

  private buildSources(cacheBuster: string): Array<{ url: URL; githubApi: boolean }> {
    if (this.notifyOverrideUrl) {
      const url = new URL(this.notifyOverrideUrl)
      url.searchParams.set('_', cacheBuster)
      return [{ url, githubApi: false }]
    }
    const sources: Array<{ url: URL; githubApi: boolean }> = []
    const api = new URL(API_URL)
    api.searchParams.set('ref', NOTIFY_BRANCH)
    api.searchParams.set('_', cacheBuster)
    sources.push({ url: api, githubApi: true })

    const raw = new URL(RAW_URL)
    raw.searchParams.set('_', cacheBuster)
    sources.push({ url: raw, githubApi: false })

    for (const prefix of MIRROR_PREFIXES) {
      const mirror = new URL(`${prefix}${RAW_URL}`)
      mirror.searchParams.set('_', cacheBuster)
      sources.push({ url: mirror, githubApi: false })
    }
    return sources
  }

  /**
   * Resolves a verified, reachable license server endpoint following the strict funnel:
   * GitHub direct (API -> Raw) -> mirrors sequentially -> last verified trusted cache.
   */
  async resolveEndpoint(signal?: AbortSignal): Promise<EndpointResolution> {
    const sources = this.buildSources(String(Date.now()))
    const probedEndpoints = new Set<string>()
    let lastError: HealthError | null = null

    const tryEndpoint = async(config: SignedServerConfig): Promise<string | null> => {
      // Mirrors and the trusted cache share one retry budget per verified server.
      const endpoint = new URL(config.endpoint).origin
      if (signal?.aborted || probedEndpoints.has(endpoint)) return null
      probedEndpoints.add(endpoint)
      lastError = await this.probeHealth(endpoint, signal)
      return lastError || signal?.aborted ? null : endpoint
    }

    for (const source of sources) {
      if (signal?.aborted) break
      const text = await fetchJsonText(source.url, this.fetchSource, source.githubApi, signal)
      if (!text) continue
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        continue
      }
      if (!verifySignedServerConfig(parsed, this.configPublicKeyPem, this.allowLoopback)) {
        continue
      }
      if (!this.acceptsCandidate(parsed)) {
        continue
      }
      const endpoint = await tryEndpoint(parsed)
      if (endpoint) {
        this.persistTrustedCache(parsed)
        return { endpoint, errorCode: null }
      }
    }

    // Fallback to last verified trusted cache ONLY when all remote sources failed or were unreachable.
    if (this.cached) {
      const endpoint = await tryEndpoint(this.cached)
      if (endpoint) return { endpoint, errorCode: null }
    }
    return { endpoint: null, errorCode: lastError ?? 'config_unavailable' }
  }
}
