import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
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

  it('verifies 204 star status and extracts starred_at timestamp', async() => {
    const flow = new GitHubDeviceFlow(async(url, init) => {
      const headers = init.headers as Record<string, string>
      expect(init.redirect).toBe('error')
      expect(headers.Authorization).toBe('Bearer gho_tok')
      if (url.endsWith('/user/starred/Autumn-one/autumnmark')) {
        return new Response(null, { status: 204 })
      }
      if (url.includes('/user/starred?per_page=50')) {
        expect(headers.Accept).toBe('application/vnd.github.star+json')
        return jsonResponse([
          {
            starred_at: '2026-12-20T08:30:00Z',
            repo: { full_name: 'Autumn-one/autumnmark' }
          }
        ])
      }
      throw new Error(`Unexpected URL ${url}`)
    })

    const result = await flow.checkRepoStarred('gho_tok', 'Autumn-one/autumnmark')
    expect(result).toEqual({
      starred: true,
      starredAt: Date.parse('2026-12-20T08:30:00Z')
    })
  })

  it('treats 404 as not starred and 401 as auth_invalid', async() => {
    const notStarredFlow = new GitHubDeviceFlow(async() => new Response(null, { status: 404 }))
    expect(await notStarredFlow.checkRepoStarred('gho_tok', 'Autumn-one/autumnmark')).toEqual({
      starred: false,
      starredAt: null
    })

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
      if (url.includes('/user/starred?per_page=50')) {
        return jsonResponse([
          {
            starred_at: '2026-12-24T10:00:00Z',
            repo: { full_name: 'Autumn-one/autumnmark' }
          }
        ])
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
      starredAt: Date.parse('2026-12-24T10:00:00Z'),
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
      cipher
    })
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

    const persisted = JSON.parse(readFileSync(storagePath, 'utf8')) as Record<string, unknown>
    expect(persisted.encryptedToken).toBeUndefined()
    expect(JSON.stringify(persisted)).not.toContain('gho_mem_only_token')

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
