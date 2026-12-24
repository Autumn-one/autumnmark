import {
  normalizeGitHubAvatarUrl,
  type StargazerAccount,
  type StargazerErrorCode
} from '@shared/stargazer'
import { readBody, type FetchSource } from './remoteContent'

const GITHUB_WEB_ORIGIN = 'https://github.com'
const GITHUB_API_ORIGIN = 'https://api.github.com'
const REQUEST_TIMEOUT_MS = 15_000
const MAX_AUTH_JSON_BYTES = 64 * 1024
const MAX_STAR_LIST_BYTES = 512 * 1024

const CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/
const TOKEN_PATTERN = /^[A-Za-z0-9_]{1,255}$/
const USER_CODE_PATTERN = /^[A-Z0-9-]{1,32}$/
const LOGIN_PATTERN = /^[A-Za-z0-9-]{1,39}$/

export interface GitHubDeviceCode {
  deviceCode: string
  userCode: string
  verificationUri: string
  expiresInSeconds: number
  intervalSeconds: number
}

export type GitHubTokenPollResult =
  | { status: 'pending' }
  | { status: 'slow_down'; intervalSeconds?: number }
  | { status: 'expired' }
  | { status: 'denied' }
  | { status: 'token'; token: string }

export interface GitHubStarCheckResult {
  starred: boolean
  /** UTC epoch milliseconds if GitHub's recent-star feed reported starred_at. */
  starredAt: number | null
}

/** Typed authentication error that never exposes OAuth tokens or device codes. */
export class GitHubAuthError extends Error {
  constructor(public readonly code: StargazerErrorCode) {
    super(`GitHub authentication error: ${code}`)
    this.name = 'GitHubAuthError'
  }
}

export const isValidGitHubClientId = (value: unknown): value is string =>
  typeof value === 'string' && CLIENT_ID_PATTERN.test(value)

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const parseVerificationUri = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  try {
    const parsed = new URL(value)
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'github.com' ||
      parsed.port !== '' ||
      parsed.username !== '' ||
      parsed.password !== ''
    ) {
      return null
    }
    return parsed.href
  } catch {
    return null
  }
}

const parseJsonBody = async(response: Response, maxBytes: number): Promise<unknown> => {
  const body = await readBody(response, maxBytes)
  if (!body) throw new GitHubAuthError('network_error')
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body))
  } catch {
    throw new GitHubAuthError('network_error')
  }
}

/**
 * Zero-scope GitHub OAuth Device Flow client (RFC 8628) plus public repo star checks.
 * Uses `redirect: 'error'` on every request so tokens and device codes never leave GitHub origins.
 */
export class GitHubDeviceFlow {
  constructor(private readonly fetchSource: FetchSource) {}

  async requestCode(clientId: string): Promise<GitHubDeviceCode> {
    if (!isValidGitHubClientId(clientId)) throw new GitHubAuthError('unconfigured')
    const data = await this._postForm('/login/device/code', {
      client_id: clientId,
      scope: ''
    })
    if (data.error === 'incorrect_client_credentials' || data.error === 'device_flow_disabled') {
      throw new GitHubAuthError('unconfigured')
    }
    const deviceCode = data.device_code
    const userCode = data.user_code
    const verificationUri = parseVerificationUri(data.verification_uri)
    const expiresIn = data.expires_in
    const interval = data.interval ?? 5
    if (
      typeof deviceCode !== 'string' ||
      deviceCode.length === 0 ||
      deviceCode.length > 255 ||
      typeof userCode !== 'string' ||
      !USER_CODE_PATTERN.test(userCode) ||
      !verificationUri ||
      typeof expiresIn !== 'number' ||
      !Number.isSafeInteger(expiresIn) ||
      expiresIn < 1 ||
      typeof interval !== 'number' ||
      !Number.isSafeInteger(interval) ||
      interval < 1
    ) {
      throw new GitHubAuthError('network_error')
    }
    return {
      deviceCode,
      userCode,
      verificationUri,
      expiresInSeconds: expiresIn,
      intervalSeconds: interval
    }
  }

  async pollToken(clientId: string, deviceCode: string): Promise<GitHubTokenPollResult> {
    if (!isValidGitHubClientId(clientId)) throw new GitHubAuthError('unconfigured')
    const data = await this._postForm('/login/oauth/access_token', {
      client_id: clientId,
      device_code: deviceCode,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
    })
    if (data.error === 'authorization_pending') return { status: 'pending' }
    if (data.error === 'slow_down') {
      const nextInterval =
        typeof data.interval === 'number' && Number.isSafeInteger(data.interval) && data.interval >= 1
          ? data.interval
          : undefined
      return { status: 'slow_down', intervalSeconds: nextInterval }
    }
    if (data.error === 'expired_token') return { status: 'expired' }
    if (data.error === 'access_denied') return { status: 'denied' }
    if (data.error === 'incorrect_client_credentials' || data.error === 'device_flow_disabled') {
      throw new GitHubAuthError('unconfigured')
    }
    if (data.error !== undefined) throw new GitHubAuthError('network_error')

    const token = data.access_token
    if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) {
      throw new GitHubAuthError('network_error')
    }
    return { status: 'token', token }
  }

  async fetchUser(token: string): Promise<StargazerAccount> {
    const response = await this._apiGet('/user', token, 'application/vnd.github+json')
    if (response.status === 401) {
      await response.body?.cancel().catch(() => {})
      throw new GitHubAuthError('auth_invalid')
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {})
      throw new GitHubAuthError('network_error')
    }
    const parsed = await parseJsonBody(response, MAX_AUTH_JSON_BYTES)
    if (!isPlainRecord(parsed)) throw new GitHubAuthError('network_error')
    const { id, login, name, avatar_url: rawAvatar } = parsed
    if (
      typeof id !== 'number' ||
      !Number.isSafeInteger(id) ||
      id < 1 ||
      typeof login !== 'string' ||
      !LOGIN_PATTERN.test(login)
    ) {
      throw new GitHubAuthError('network_error')
    }
    const trimmedName = typeof name === 'string' ? name.trim().slice(0, 100) : ''
    const avatarUrl = normalizeGitHubAvatarUrl(rawAvatar)
    return {
      id,
      login,
      ...(trimmedName ? { name: trimmedName } : {}),
      ...(avatarUrl ? { avatarUrl } : {})
    }
  }

  async checkRepoStarred(token: string, ownerRepo: string): Promise<GitHubStarCheckResult> {
    const response = await this._apiGet(
      `/user/starred/${ownerRepo}`,
      token,
      'application/vnd.github+json'
    )
    await response.body?.cancel().catch(() => {})
    if (response.status === 404) return { starred: false, starredAt: null }
    if (response.status === 401) throw new GitHubAuthError('auth_invalid')
    if (response.status !== 204) throw new GitHubAuthError('network_error')

    const starredAt = await this._tryReadStarredAt(token, ownerRepo)
    return { starred: true, starredAt }
  }

  private async _tryReadStarredAt(token: string, ownerRepo: string): Promise<number | null> {
    try {
      const response = await this._apiGet(
        '/user/starred?per_page=50&sort=created&direction=desc',
        token,
        'application/vnd.github.star+json'
      )
      if (response.status !== 200) {
        await response.body?.cancel().catch(() => {})
        return null
      }
      const decoded = await parseJsonBody(response, MAX_STAR_LIST_BYTES)
      if (!Array.isArray(decoded)) return null
      const expected = ownerRepo.toLowerCase()
      for (const item of decoded) {
        if (!isPlainRecord(item) || !isPlainRecord(item.repo)) continue
        const fullName = item.repo.full_name
        const starredAt = item.starred_at
        if (
          typeof fullName === 'string' &&
          fullName.toLowerCase() === expected &&
          typeof starredAt === 'string'
        ) {
          const parsed = Date.parse(starredAt)
          if (Number.isFinite(parsed) && parsed > 0) return parsed
        }
      }
      return null
    } catch {
      return null
    }
  }

  private async _postForm(
    pathname: string,
    fields: Record<string, string>
  ): Promise<Record<string, unknown>> {
    let response: Response
    try {
      response = await this.fetchSource(`${GITHUB_WEB_ORIGIN}${pathname}`, {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'AutumnMark'
        },
        body: new URLSearchParams(fields).toString()
      })
    } catch {
      throw new GitHubAuthError('network_error')
    }
    // RFC 8628 permits 400 for pending/slow_down/expired errors alongside GitHub's 200 JSON responses.
    if (response.status !== 200 && response.status !== 400) {
      await response.body?.cancel().catch(() => {})
      throw new GitHubAuthError('network_error')
    }
    const parsed = await parseJsonBody(response, MAX_AUTH_JSON_BYTES)
    if (!isPlainRecord(parsed)) throw new GitHubAuthError('network_error')
    return parsed
  }

  private async _apiGet(pathname: string, token: string, accept: string): Promise<Response> {
    try {
      return await this.fetchSource(`${GITHUB_API_ORIGIN}${pathname}`, {
        method: 'GET',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: accept,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'AutumnMark'
        }
      })
    } catch {
      throw new GitHubAuthError('network_error')
    }
  }
}
