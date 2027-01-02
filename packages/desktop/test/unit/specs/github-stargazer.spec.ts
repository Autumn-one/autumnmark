import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  deriveStargazerConstellation,
  deriveStargazerEdition,
  formatStargazerDate,
  normalizeGitHubAvatarUrl,
  STARGAZER_EDITIONS,
  type StargazerSnapshot
} from '@shared/stargazer'
import { GitHubAuthError, GitHubDeviceFlow } from '../../../src/main/ipc/githubDeviceFlow'
import { StargazerService, type TokenCipher } from '../../../src/main/ipc/githubStargazer'
import type { FetchSource } from '../../../src/main/ipc/remoteContent'

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })

const createMockCipher = (available = true): TokenCipher => ({
  canEncrypt: vi.fn(async() => available),
  encrypt: vi.fn(async(plainText: string) => `enc:${Buffer.from(plainText).toString('base64')}`),
  decrypt: vi.fn(async(cipherText: string) => {
    if (!cipherText.startsWith('enc:')) throw new Error('corrupt')
    return Buffer.from(cipherText.slice(4), 'base64').toString('utf8')
  })
})

const tempDirs: string[] = []
const makeTempStorage = (): string => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'autumnmark-stargazer-'))
  tempDirs.push(dir)
  return path.join(dir, 'github-stargazer.json')
}

afterEach(() => {
  while (tempDirs.length) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('shared stargazer helpers', () => {
  it('deterministically derives an edition and constellation from githubId', () => {
    const first = deriveStargazerEdition(123456)
    const second = deriveStargazerEdition(123456)
    expect(first).toEqual(second)
    expect(STARGAZER_EDITIONS).toContain(first)

    const starsA = deriveStargazerConstellation(123456)
    const starsB = deriveStargazerConstellation(123456)
    expect(starsA).toEqual(starsB)
    expect(starsA.length).toBe(11)
    for (const star of starsA) {
      expect(star.x).toBeGreaterThanOrEqual(8)
      expect(star.x).toBeLessThanOrEqual(92)
      expect(star.y).toBeGreaterThanOrEqual(10)
      expect(star.y).toBeLessThanOrEqual(88)
    }
  })

  it('formats valid timestamps as YYYY.MM.DD and rejects invalid ones', () => {
    const date = new Date(2026, 11, 25, 12, 0, 0)
    expect(formatStargazerDate(date.getTime())).toBe('2026.12.25')
    expect(formatStargazerDate(null)).toBe('')
    expect(formatStargazerDate(0)).toBe('')
  })

  it('restricts GitHub avatar URLs to HTTPS avatars.githubusercontent.com', () => {
    expect(normalizeGitHubAvatarUrl('https://avatars.githubusercontent.com/u/42?v=4')).toBe(
      'https://avatars.githubusercontent.com/u/42?v=4'
    )
    expect(normalizeGitHubAvatarUrl('http://avatars.githubusercontent.com/u/42')).toBeUndefined()
    expect(normalizeGitHubAvatarUrl('https://evil.example.com/u/42')).toBeUndefined()
    expect(normalizeGitHubAvatarUrl('https://avatars.githubusercontent.com:8443/u/42')).toBeUndefined()
    expect(normalizeGitHubAvatarUrl('https://user@avatars.githubusercontent.com/u/42')).toBeUndefined()
  })
})

describe('GitHubDeviceFlow', () => {
  it('requests a zero-scope device code with redirect disabled', async() => {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fetchMock: FetchSource = async(url, init) => {
      calls.push({ url, init })
      return jsonResponse({
        device_code: 'dev_secret_123',
        user_code: 'WDJB-MJHT',
        verification_uri: 'https://github.com/login/device',
        expires_in: 900,
        interval: 5
      })
    }

    const flow = new GitHubDeviceFlow(fetchMock)
    const code = await flow.requestCode('Ov23liTestClientId')

    expect(code).toEqual({
      deviceCode: 'dev_secret_123',
      userCode: 'WDJB-MJHT',
      verificationUri: 'https://github.com/login/device',
      expiresInSeconds: 900,
      intervalSeconds: 5
    })
    expect(calls[0].url).toBe('https://github.com/login/device/code')
    expect(calls[0].init.redirect).toBe('error')
    expect(String(calls[0].init.body)).toContain('scope=')
    expect(String(calls[0].init.body)).toContain('client_id=Ov23liTestClientId')
  })

  it('rejects untrusted verification_uri hosts and reports unconfigured apps', async() => {
    const spoofedFlow = new GitHubDeviceFlow(async() => jsonResponse({
      device_code: 'abc',
      user_code: 'ABCD-1234',
      verification_uri: 'https://phishing.example/login/device',
      expires_in: 900,
      interval: 5
    }))
    await expect(spoofedFlow.requestCode('Ov23liValid')).rejects.toMatchObject({
      code: 'network_error'
    })

    const disabledFlow = new GitHubDeviceFlow(async() => jsonResponse({
      error: 'device_flow_disabled'
    }, 400))
    await expect(disabledFlow.requestCode('Ov23liValid')).rejects.toMatchObject({
      code: 'unconfigured'
    })
  })

  it('handles pending, slow_down, expired, denied, and token poll outcomes', async() => {
    const payloads = [
      jsonResponse({ error: 'authorization_pending' }, 400),
      jsonResponse({ error: 'slow_down', interval: 10 }, 400),
      jsonResponse({ error: 'expired_token' }, 400),
      jsonResponse({ error: 'access_denied' }, 400),
      jsonResponse({ access_token: 'gho_validToken123' }, 200)
    ]
    const flow = new GitHubDeviceFlow(async() => {
      const next = payloads.shift()
      if (!next) throw new Error('unexpected poll request')
      return next
    })

    expect(await flow.pollToken('Ov23liValid', 'dev1')).toEqual({ status: 'pending' })
    expect(await flow.pollToken('Ov23liValid', 'dev1')).toEqual({ status: 'slow_down', intervalSeconds: 10 })
    expect(await flow.pollToken('Ov23liValid', 'dev1')).toEqual({ status: 'expired' })
    expect(await flow.pollToken('Ov23liValid', 'dev1')).toEqual({ status: 'denied' })
    expect(await flow.pollToken('Ov23liValid', 'dev1')).toEqual({ status: 'token', token: 'gho_validToken123' })
  })

  it('only queries the requested repository and distinguishes 204, 404 and 401', async() => {
    const request = vi.fn(async(_url: string, _init: RequestInit) => new Response(null, { status: 204 }))
    const flow = new GitHubDeviceFlow(request)
    expect(await flow.checkRepoStarred('gho_tok', 'Autumn-one/autumnmark')).toBe(true)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toBe('https://api.github.com/user/starred/Autumn-one/autumnmark')
    expect(request.mock.calls[0][1]).toMatchObject({ redirect: 'error', headers: { Authorization: 'Bearer gho_tok' } })
    const missing = new GitHubDeviceFlow(async() => new Response(null, { status: 404 }))
    expect(await missing.checkRepoStarred('gho_tok', 'Autumn-one/autumnmark')).toBe(false)

    const revokedFlow = new GitHubDeviceFlow(async() => new Response(null, { status: 401 }))
    await expect(revokedFlow.checkRepoStarred('gho_tok', 'Autumn-one/autumnmark')).rejects.toBeInstanceOf(GitHubAuthError)
    await expect(revokedFlow.checkRepoStarred('gho_tok', 'Autumn-one/autumnmark')).rejects.toMatchObject({
      code: 'auth_invalid'
    })
  })
})

describe('StargazerService', () => {
  it('reports unconfigured when no OAuth client ID is set', async() => {
    const service = new StargazerService({
      storagePath: makeTempStorage(),
      clientId: '',
      deviceFlow: new GitHubDeviceFlow(async() => {
        throw new Error('should not fetch')
      }),
      cipher: createMockCipher()
    })

    expect(service.getState().configured).toBe(false)
    const next = await service.startSignIn()
    expect(next.phase).toBe('idle')
    expect(next.error).toBe('unconfigured')
  })

  it('completes Device Flow polling, verifies star, encrypts token, and restores verified state', async() => {
    const storagePath = makeTempStorage()
    const cipher = createMockCipher(true)
    const pendingTimers: Array<() => void> = []
    const updates: StargazerSnapshot[] = []
    let pollCalls = 0
    let now = 1_766_600_000_000

    const fetchMock: FetchSource = async(url) => {
      if (url.endsWith('/login/device/code')) {
        return jsonResponse({
          device_code: 'secret_device_code',
          user_code: 'AUTM-2026',
          verification_uri: 'https://github.com/login/device',
          expires_in: 600,
          interval: 5
        })
      }
      if (url.endsWith('/login/oauth/access_token')) {
        pollCalls++
        if (pollCalls === 1) return jsonResponse({ error: 'authorization_pending' }, 400)
        return jsonResponse({ access_token: 'gho_secret_token_abc' }, 200)
      }
      if (url.endsWith('/user')) {
        return jsonResponse({
          id: 9527,
          login: 'autumn-reader',
          name: 'Autumn Reader',
          avatar_url: 'https://avatars.githubusercontent.com/u/9527?v=4'
        })
      }
      if (url.endsWith('/user/starred/Autumn-one/autumnmark')) {
        return new Response(null, { status: 204 })
      }
      throw new Error(`Unexpected URL ${url}`)
    }

    const service = new StargazerService({
      storagePath,
      clientId: 'Ov23liAutumnMark',
      deviceFlow: new GitHubDeviceFlow(fetchMock),
      cipher,
      now: () => now,
      schedule: (callback) => {
        pendingTimers.push(callback)
        return pendingTimers.length as unknown as ReturnType<typeof setTimeout>
      },
      clearScheduled: () => {},
      onChanged: (snapshot) => updates.push(snapshot)
    })

    const authSnapshot = await service.startSignIn()
    expect(authSnapshot.phase).toBe('authorizing')
    expect(authSnapshot.device?.userCode).toBe('AUTM-2026')
    expect(JSON.stringify(authSnapshot)).not.toContain('secret_device_code')

    // First poll: authorization_pending -> reschedules
    now += 5000
    pendingTimers.shift()?.()
    await vi.waitFor(() => expect(pendingTimers.length).toBe(1))

    // Second poll: receives token -> fetches user -> checks star -> verified
    now += 5000
    pendingTimers.shift()?.()
    await vi.waitFor(() => expect(service.getState().phase).toBe('verified'))

    const finalState = service.getState()
    expect(finalState.verified).toEqual({
      githubId: 9527,
      login: 'autumn-reader',
      name: 'Autumn Reader',
      avatarUrl: 'https://avatars.githubusercontent.com/u/9527?v=4',
      starredAt: null,
      verifiedAt: now
    })
    expect(updates.some((s) => s.phase === 'verified')).toBe(true)

    // Disk file never contains plaintext OAuth token
    const rawDisk = readFileSync(storagePath, 'utf8')
    expect(rawDisk).not.toContain('gho_secret_token_abc')
    expect(rawDisk).toContain('enc:')

    // Fresh service instance restores verified badge from disk
    const restored = new StargazerService({
      storagePath,
      clientId: 'Ov23liAutumnMark',
      deviceFlow: new GitHubDeviceFlow(fetchMock),
      cipher,
      now: () => now
    })
    await restored.initialize()
    restored.dispose()
    expect(restored.getState().phase).toBe('verified')
    expect(restored.getState().verified?.login).toBe('autumn-reader')
  })

  it('transitions from not_starred to verified on re-check and never writes plaintext tokens without encryption', async() => {
    const storagePath = makeTempStorage()
    const cipher = createMockCipher(false)
    const pendingTimers: Array<() => void> = []
    let starred = false

    const fetchMock: FetchSource = async(url) => {
      if (url.endsWith('/login/device/code')) {
        return jsonResponse({
          device_code: 'dev_2',
          user_code: 'STAR-2026',
          verification_uri: 'https://github.com/login/device',
          expires_in: 600,
          interval: 5
        })
      }
      if (url.endsWith('/login/oauth/access_token')) {
        return jsonResponse({ access_token: 'gho_mem_only_token' })
      }
      if (url.endsWith('/user')) {
        return jsonResponse({ id: 77, login: 'ginkgo-fan' })
      }
      if (url.endsWith('/user/starred/Autumn-one/autumnmark')) {
        return new Response(null, { status: starred ? 204 : 404 })
      }
      return jsonResponse([])
    }

    const service = new StargazerService({
      storagePath,
      clientId: 'Ov23liAutumnMark',
      deviceFlow: new GitHubDeviceFlow(fetchMock),
      cipher,
      schedule: (callback) => {
        pendingTimers.push(callback)
        return pendingTimers.length as unknown as ReturnType<typeof setTimeout>
      },
      clearScheduled: () => {}
    })

    await service.startSignIn()
    pendingTimers.shift()?.()
    await vi.waitFor(() => expect(service.getState().phase).toBe('not_starred'))
    expect(service.getState().account?.login).toBe('ginkgo-fan')

    // User stars the repo and triggers verify() using the in-memory token
    starred = true
    const verifiedSnapshot = await service.verify()
    expect(verifiedSnapshot.phase).toBe('verified')
    expect(verifiedSnapshot.verified?.login).toBe('ginkgo-fan')

    expect(verifiedSnapshot.persistenceUnavailable).toBe(true)
    expect(existsSync(storagePath)).toBe(false)

    // Sign out clears stored file and resets to idle
    const signedOut = service.signOut()
    expect(signedOut.phase).toBe('idle')
    expect(signedOut.verified).toBeNull()
    expect(existsSync(storagePath)).toBe(false)
  })

  it('cancels active polling cleanly and ignores late callbacks', async() => {
    const pendingTimers: Array<() => void> = []
    const fetchMock: FetchSource = async(url) => {
      if (url.endsWith('/login/device/code')) {
        return jsonResponse({
          device_code: 'dev_cancel',
          user_code: 'CANC-0001',
          verification_uri: 'https://github.com/login/device',
          expires_in: 600,
          interval: 5
        })
      }
      return jsonResponse({ access_token: 'gho_late_token' })
    }

    const service = new StargazerService({
      storagePath: makeTempStorage(),
      clientId: 'Ov23liAutumnMark',
      deviceFlow: new GitHubDeviceFlow(fetchMock),
      cipher: createMockCipher(),
      schedule: (callback) => {
        pendingTimers.push(callback)
        return pendingTimers.length as unknown as ReturnType<typeof setTimeout>
      },
      clearScheduled: () => {}
    })

    await service.startSignIn()
    expect(service.getState().phase).toBe('authorizing')

    const canceled = service.cancelSignIn()
    expect(canceled.phase).toBe('idle')
    expect(canceled.device).toBeNull()

    // Even if a stale timer callback fires, it must not re-enter sign-in
    pendingTimers.shift()?.()
    await Promise.resolve()
    expect(service.getState().phase).toBe('idle')
  })
})

const day = 86_400_000

async function signedIn() {
  const storagePath = makeTempStorage()
  let now = 1_800_000_000_000
  const cipher = createMockCipher()
  const clientId = 'Ov23test'
  const flow = new GitHubDeviceFlow(async() => { throw new Error('unexpected request') })
  vi.spyOn(flow, 'fetchUser').mockResolvedValue({ id: 42, login: 'reader' })
  const star = vi.spyOn(flow, 'checkRepoStarred').mockResolvedValue(true)
  const schedule = vi.fn((_fn: () => void, _delay: number) => 1 as unknown as ReturnType<typeof setTimeout>)
  const options = { storagePath, clientId, cipher, deviceFlow: flow, now: () => now, schedule, clearScheduled: vi.fn() }
  const encryptedToken = await cipher.encrypt('gho_legacy')
  writeFileSync(storagePath, JSON.stringify({ version: 1, encryptedToken, verified: { githubId: 99 } }))
  const service = new StargazerService(options)
  await service.checkIfDue()
  expect(service.getState().verified?.githubId).toBe(42)
  return { service, options, star, flow, tick: (duration: number) => { now += duration } }
}

describe('daily repository checks', () => {
  it('does not trust a plaintext positive result', async() => {
    const { options } = await signedIn()
    writeFileSync(options.storagePath, JSON.stringify({ version: 1, verified: { githubId: 42, login: 'reader', verifiedAt: Date.now() } }))
    const service = new StargazerService(options)
    await service.checkIfDue()
    expect(service.getState().verified).toBeNull()
    await expect(service.authorizeDownload()).rejects.toThrow('ONLINE_THEME_ACCESS_DENIED')
  })

  it('restores sealed results, coalesces daily checks and cancels outstanding grants on unstar', async() => {
    const { options, star, tick } = await signedIn()
    const service = new StargazerService(options)
    const guard = await service.authorizeDownload()
    expect(star).toHaveBeenCalledTimes(1)
    expect(options.schedule.mock.calls.at(-1)?.[1]).toBe(day)
    const first = service.getState().verified?.verifiedAt
    tick(day)
    await Promise.all([service.checkIfDue(), service.checkIfDue(), service.authorizeDownload()])
    expect(star).toHaveBeenCalledTimes(2)
    expect(service.getState().verified?.verifiedAt).toBe(first)
    star.mockResolvedValue(false)
    await service.verify()
    expect(guard).toThrow('ONLINE_THEME_ACCESS_DENIED')
    expect(service.getState()).toMatchObject({ onlineThemeAccess: 'not_starred', verified: null, account: { id: 42 } })
    star.mockResolvedValue(true)
    await service.verify()
    expect(service.canUseInstalled()).toBe(true)
    expect(guard).toThrow('ONLINE_THEME_ACCESS_DENIED')
  })

  it('ends offline use exactly seven days after the last success, even across restarts', async() => {
    const { options, service, star, tick } = await signedIn()
    star.mockRejectedValue(new GitHubAuthError('network_error'))
    tick(day)
    await expect(service.authorizeDownload()).rejects.toThrow('ONLINE_THEME_ACCESS_DENIED')
    expect(service.getState().onlineThemeAccess).toBe('expired_network')
    expect(service.canUseInstalled()).toBe(true)
    tick(6 * day - 1)
    const restored = new StargazerService(options)
    await restored.checkIfDue()
    expect(restored.canUseInstalled()).toBe(true)
    expect(options.schedule.mock.calls.at(-1)?.[1]).toBe(1)
    tick(1)
    await restored.checkIfDue()
    expect(restored.canUseInstalled()).toBe(false)
    expect(restored.getState().verified).toBeNull()
    expect(restored.getState().account?.login).toBe('reader')
    expect(restored.getState().phase).toBe('idle')
    star.mockResolvedValue(true)
    await restored.verify()
    expect(restored.canUseInstalled()).toBe(true)
  })

  it('does not revoke a valid selection just because the application was closed for a week', async() => {
    const { service, options, tick } = await signedIn()
    const originalDate = service.getState().verified?.verifiedAt
    tick(8 * day)
    const states: StargazerSnapshot[] = []
    const restored = new StargazerService({ ...options, onChanged: snapshot => states.push(snapshot) })
    await restored.checkIfDue()
    expect(states.every(s => s.phase === 'checking' || s.phase === 'verified')).toBe(true)
    expect(restored.canUseInstalled()).toBe(true)
    expect(restored.getState().verified?.verifiedAt).toBe(originalDate)
  })

  it('caps an invalidly long rate limit at one hour', async() => {
    const client = new GitHubDeviceFlow(async() => new Response(null, {
      status: 429, headers: { 'Retry-After': '999999999999999' }
    }))
    await expect(client.checkRepoStarred('token', 'owner/repo')).rejects.toMatchObject({ retryMs: 3_600_000 })
  })

  it('rotates only once on premature 401 before requiring authorization again', async() => {
    const { options, star, flow } = await signedIn()
    const encryptedToken = await options.cipher.encrypt(JSON.stringify({
      clientId: options.clientId, repo: 'Autumn-one/autumnmark',
      session: { token: 'old', refreshToken: 'first', expiresAt: options.now() + day }
    }))
    writeFileSync(options.storagePath, JSON.stringify({ version: 2, encryptedToken }))
    const refresh = vi.spyOn(flow, 'refresh').mockResolvedValue({ token: 'new', refreshToken: 'second', expiresInSeconds: 28800 })
    star.mockRejectedValueOnce(new GitHubAuthError('auth_invalid'))
    const service = new StargazerService(options)
    await service.checkIfDue()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(service.canUseInstalled()).toBe(true)
    star.mockRejectedValue(new GitHubAuthError('auth_invalid'))
    await service.verify()
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(service.getState()).toMatchObject({ error: 'auth_invalid', verified: null, account: null })
  })

  it('honors Retry-After on manual and automatic checks', async() => {
    const { service, star, tick } = await signedIn()
    star.mockRejectedValueOnce(new GitHubAuthError('network_error', 180_000))
    tick(day)
    await service.verify()
    tick(90_000)
    await service.verify()
    await service.checkIfDue()
    expect(star).toHaveBeenCalledTimes(2)
    tick(90_000)
    await service.checkIfDue()
    expect(star).toHaveBeenCalledTimes(3)
  })

  it('forces revalidation on clock rollback and clears revoked credentials', async() => {
    const { service, options, star, tick } = await signedIn()
    tick(-301_000)
    star.mockRejectedValueOnce(new GitHubAuthError('auth_invalid'))
    await service.checkIfDue()
    expect(service.getState()).toMatchObject({ phase: 'idle', verified: null, account: null, error: 'auth_invalid' })
    expect(existsSync(options.storagePath)).toBe(false)
  })

  it('ignores a late verification result after sign-out', async() => {
    const { service, options, star } = await signedIn()
    let complete!: (ok: boolean) => void
    star.mockImplementationOnce(() => new Promise(resolve => { complete = resolve }))
    const check = service.verify()
    await vi.waitFor(() => expect(star).toHaveBeenCalledTimes(2))
    service.signOut()
    complete(true)
    await check
    expect(service.getState().verified).toBeNull()
    expect(existsSync(options.storagePath)).toBe(false)
  })

  it('rotates expiring device credentials without a client secret and persists the new pair before checking', async() => {
    const { options, flow, star, tick } = await signedIn()
    const encryptedToken = await options.cipher.encrypt(JSON.stringify({
      clientId: options.clientId, repo: 'Autumn-one/autumnmark',
      session: { token: 'old', refreshToken: 'refresh_old', expiresAt: options.now() }
    }))
    writeFileSync(options.storagePath, JSON.stringify({ version: 2, encryptedToken }))
    const refresh = vi.spyOn(flow, 'refresh').mockResolvedValue({ token: 'new', refreshToken: 'refresh_new', expiresInSeconds: 28800 })
    star.mockRejectedValueOnce(new GitHubAuthError('network_error'))
    const service = new StargazerService(options)
    await service.checkIfDue()
    expect(star).toHaveBeenLastCalledWith('new', 'Autumn-one/autumnmark')
    expect(JSON.stringify(service.getState())).not.toContain('refresh_new')
    expect(readFileSync(options.storagePath, 'utf8')).not.toContain('refresh_new')
    tick(day)
    const restored = new StargazerService(options)
    await restored.checkIfDue()
    expect(refresh).toHaveBeenLastCalledWith(options.clientId, 'refresh_new')
    const request = vi.fn(async(_url: string, _init: RequestInit) => jsonResponse({ error: 'bad_refresh_token' }))
    await expect(new GitHubDeviceFlow(request).refresh('client', 'refresh')).rejects.toMatchObject({ code: 'auth_invalid' })
    expect(request.mock.calls[0][1].body).toBe('client_id=client&grant_type=refresh_token&refresh_token=refresh')
  })
})
