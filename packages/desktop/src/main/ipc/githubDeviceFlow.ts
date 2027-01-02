import {
  normalizeGitHubAvatarUrl,
  type StargazerAccount
} from '@shared/stargazer'
import { readBody, type FetchSource } from './remoteContent'

const GITHUB_WEB_ORIGIN = 'https://github.com'
const GITHUB_API_ORIGIN = 'https://api.github.com'
const REQUEST_TIMEOUT_MS = 15_000
const MAX_AUTH_JSON_BYTES = 64 * 1024

const CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/
const TOKEN_PATTERN = /^[A-Za-z0-9_.-]{1,1024}$/
const USER_CODE_PATTERN = /^[A-Z0-9-]{1,32}$/
const LOGIN_PATTERN = /^[A-Za-z0-9-]{1,39}$/

export interface GitHubDeviceCode {
  deviceCode: string
  userCode: string
  verificationUri: string
  expiresInSeconds: number
  intervalSeconds: number
}

export interface GitHubCredential {
  token: string
  refreshToken?: string
  expiresInSeconds?: number
}

export type GitHubTokenPollResult =
  | { status: 'pending' }
  | { status: 'slow_down'; intervalSeconds?: number }
  | { status: 'expired' }
  | { status: 'denied' }
  | ({ status: 'token' } & GitHubCredential)

/** Typed authentication error that never exposes OAuth tokens or device codes. */
export class GitHubAuthError extends Error {
  constructor(public readonly code: 'unconfigured' | 'expired' | 'denied' | 'auth_invalid' | 'network_error', public readonly retryMs?: number) {
    super(`GitHub authentication error: ${code}`)
    this.name = 'GitHubAuthError'
  }
}

export const isValidGitHubClientId = (value: unknown): value is string =>
  typeof value === 'string' && CLIENT_ID_PATTERN.test(value)

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

const credential = (data: Record<string, unknown>): GitHubCredential => {
  const { access_token: token, refresh_token: refreshToken, expires_in: expires } = data
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) throw new GitHubAuthError('network_error')
  if (refreshToken === undefined && expires === undefined) return { token }
  if (typeof refreshToken !== 'string' || !TOKEN_PATTERN.test(refreshToken) ||
    typeof expires !== 'number' || !Number.isSafeInteger(expires) || expires < 1) {
    throw new GitHubAuthError('network_error')
  }
  return { token, refreshToken, expiresInSeconds: expires }
}

const checkRateLimit = async(response: Response): Promise<void> => {
  if (response.status !== 429 && response.status !== 403) return
  const after = Number(response.headers.get('retry-after')) * 1000
  const reset = response.headers.get('x-ratelimit-remaining') === '0'
    ? Number(response.headers.get('x-ratelimit-reset')) * 1000 - Date.now()
    : 0
  await response.body?.cancel().catch(() => {})
  throw new GitHubAuthError('network_error', Math.min(3_600_000, Math.max(60_000, after || 0, reset || 0)))
}

const parseVerificationUri = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  try {
    const parsed = new URL(value)
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'github.com' ||
      parsed.pathname !== '/login/device' ||
      parsed.port !== '' ||
      parsed.username !== '' ||
      parsed.password !== '' || parsed.search || parsed.hash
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

/** Only GitHub origins may receive device codes or credentials. App installations define repository access. */
export class GitHubAppDeviceFlow {
  constructor(private readonly fetchSource: FetchSource) {}

  protected fields(clientId: string): Record<string, string> {
    return { client_id: clientId }
  }

  async requestCode(clientId: string): Promise<GitHubDeviceCode> {
    if (!isValidGitHubClientId(clientId)) throw new GitHubAuthError('unconfigured')
    const data = await this._postForm('/login/device/code', this.fields(clientId))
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

    return { status: 'token', ...credential(data) }
  }

  async refresh(clientId: string, refreshToken: string): Promise<GitHubCredential> {
    const data = await this._postForm('/login/oauth/access_token', {
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    })
    if (data.error === 'bad_refresh_token' || data.error === 'invalid_grant') {
      throw new GitHubAuthError('auth_invalid')
    }
    if (data.error === 'incorrect_client_credentials') throw new GitHubAuthError('unconfigured')
    return credential(data)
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
    await checkRateLimit(response)
    // RFC 8628 permits 400 for pending/slow_down/expired errors alongside GitHub's 200 JSON responses.
    if (response.status !== 200 && response.status !== 400) {
      await response.body?.cancel().catch(() => {})
      throw new GitHubAuthError('network_error')
    }
    const parsed = await parseJsonBody(response, MAX_AUTH_JSON_BYTES)
    if (!isPlainRecord(parsed)) throw new GitHubAuthError('network_error')
    return parsed
  }

  protected async _apiGet(pathname: string, token: string, accept: string): Promise<Response> {
    try {
      const response = await this.fetchSource(`${GITHUB_API_ORIGIN}${pathname}`, {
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
      await checkRateLimit(response)
      return response
    } catch (error) {
      if (error instanceof GitHubAuthError) throw error
      throw new GitHubAuthError('network_error')
    }
  }
}

/** Theme verification must never request repository access. */
export class GitHubDeviceFlow extends GitHubAppDeviceFlow {
  protected override fields(clientId: string) {
    return { client_id: clientId, scope: '' }
  }

  async checkRepoStarred(token: string, ownerRepo: string): Promise<boolean> {
    const response = await this._apiGet(
      `/user/starred/${ownerRepo}`,
      token,
      'application/vnd.github+json'
    )
    await response.body?.cancel().catch(() => {})
    if (response.status === 404) return false
    if (response.status === 401) throw new GitHubAuthError('auth_invalid')
    if (response.status !== 204) throw new GitHubAuthError('network_error')

    return true
  }
}
