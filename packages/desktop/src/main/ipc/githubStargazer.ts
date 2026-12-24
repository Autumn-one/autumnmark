import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { app as electronApp, BrowserWindow, ipcMain, net, safeStorage } from 'electron'
import log from 'electron-log'
import { sync as writeAtomic } from 'write-file-atomic'
import { GITHUB_REPO_FULL_NAME } from '@shared/brand'
import {
  createEmptyStargazerSnapshot,
  normalizeGitHubAvatarUrl,
  type StargazerAccount,
  type StargazerErrorCode,
  type StargazerRecord,
  type StargazerSnapshot
} from '@shared/stargazer'
import type Accessor from '../app/accessor'
import { WindowType } from '../windows/base'
import { requireModelWindow } from './aiModels'
import { GitHubAuthError, GitHubDeviceFlow, isValidGitHubClientId } from './githubDeviceFlow'

export interface TokenCipher {
  canEncrypt(): Promise<boolean>
  encrypt(plainText: string): Promise<string>
  decrypt(cipherText: string): Promise<string>
}

interface StoredStargazerState {
  version: 1
  account?: StargazerAccount
  verified?: StargazerRecord
  encryptedToken?: string
}

export interface StargazerServiceOptions {
  storagePath: string
  clientId: string
  repoFullName?: string
  deviceFlow: GitHubDeviceFlow
  cipher: TokenCipher
  now?: () => number
  schedule?: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>
  clearScheduled?: (handle: ReturnType<typeof setTimeout>) => void
  onChanged?: (snapshot: StargazerSnapshot) => void
}

const electronTokenCipher: TokenCipher = {
  async canEncrypt(): Promise<boolean> {
    const available = await safeStorage.isAsyncEncryptionAvailable()
    if (!available) return false
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
      return false
    }
    return true
  },
  async encrypt(plainText: string): Promise<string> {
    const encrypted = await safeStorage.encryptStringAsync(plainText)
    return encrypted.toString('base64')
  },
  async decrypt(cipherText: string): Promise<string> {
    const decrypted = await safeStorage.decryptStringAsync(Buffer.from(cipherText, 'base64'))
    return decrypted.result
  }
}

export const resolveGitHubOAuthClientId = (): string => {
  const runtimeId = process.env.AUTUMNMARK_GITHUB_OAUTH_CLIENT_ID?.trim()
  if (runtimeId) return runtimeId
  if (typeof GITHUB_OAUTH_CLIENT_ID === 'string') return GITHUB_OAUTH_CLIENT_ID.trim()
  return ''
}

const sanitizeAccount = (value: unknown): StargazerAccount | undefined => {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  if (typeof raw.id !== 'number' || !Number.isSafeInteger(raw.id) || raw.id < 1) return undefined
  if (typeof raw.login !== 'string' || !raw.login.trim()) return undefined
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 100) : undefined
  const avatarUrl = normalizeGitHubAvatarUrl(raw.avatarUrl)
  return {
    id: raw.id,
    login: raw.login.trim(),
    ...(name ? { name } : {}),
    ...(avatarUrl ? { avatarUrl } : {})
  }
}

const sanitizeRecord = (value: unknown): StargazerRecord | undefined => {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  if (typeof raw.githubId !== 'number' || !Number.isSafeInteger(raw.githubId) || raw.githubId < 1) {
    return undefined
  }
  if (typeof raw.login !== 'string' || !raw.login.trim()) return undefined
  if (typeof raw.verifiedAt !== 'number' || !Number.isFinite(raw.verifiedAt) || raw.verifiedAt <= 0) {
    return undefined
  }
  const starredAt =
    typeof raw.starredAt === 'number' && Number.isFinite(raw.starredAt) && raw.starredAt > 0
      ? raw.starredAt
      : null
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 100) : undefined
  const avatarUrl = normalizeGitHubAvatarUrl(raw.avatarUrl)
  return {
    githubId: raw.githubId,
    login: raw.login.trim(),
    ...(name ? { name } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
    starredAt,
    verifiedAt: raw.verifiedAt
  }
}

const errorCodeOf = (error: unknown): StargazerErrorCode =>
  error instanceof GitHubAuthError ? error.code : 'network_error'

/**
 * Owns GitHub OAuth Device Flow polling, OS-encrypted token persistence, and
 * repository star verification in the main process so OAuth tokens never enter the renderer.
 */
export class StargazerService {
  private readonly storagePath: string
  private readonly clientId: string
  private readonly configured: boolean
  private readonly repoFullName: string
  private readonly deviceFlow: GitHubDeviceFlow
  private readonly cipher: TokenCipher
  private readonly now: () => number
  private readonly schedule: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>
  private readonly clearScheduled: (handle: ReturnType<typeof setTimeout>) => void
  private readonly onChanged?: (snapshot: StargazerSnapshot) => void

  private stored: StoredStargazerState = { version: 1 }
  private memoryToken: string | null = null
  private snapshot: StargazerSnapshot
  private pollTimer: ReturnType<typeof setTimeout> | null = null
  private pollSessionId = 0

  constructor(options: StargazerServiceOptions) {
    this.storagePath = options.storagePath
    this.clientId = options.clientId.trim()
    this.configured = isValidGitHubClientId(this.clientId)
    this.repoFullName = options.repoFullName ?? GITHUB_REPO_FULL_NAME
    this.deviceFlow = options.deviceFlow
    this.cipher = options.cipher
    this.now = options.now ?? (() => Date.now())
    this.schedule = options.schedule ?? ((callback, delayMs) => setTimeout(callback, delayMs))
    this.clearScheduled = options.clearScheduled ?? ((handle) => clearTimeout(handle))
    this.onChanged = options.onChanged

    this.stored = this._readStored()
    this.snapshot = this._buildRestingSnapshot(null)
  }

  getState(): StargazerSnapshot {
    return structuredClone(this.snapshot)
  }

  async startSignIn(): Promise<StargazerSnapshot> {
    this._stopPolling()
    if (!this.configured) {
      return this._publish(this._buildRestingSnapshot('unconfigured'))
    }

    const sessionId = ++this.pollSessionId
    try {
      const code = await this.deviceFlow.requestCode(this.clientId)
      if (sessionId !== this.pollSessionId) return this.getState()

      const expiresAt = this.now() + code.expiresInSeconds * 1000
      const next: StargazerSnapshot = {
        configured: this.configured,
        phase: 'authorizing',
        account: this.stored.account ?? null,
        verified: this.stored.verified ?? null,
        device: {
          userCode: code.userCode,
          verificationUri: code.verificationUri,
          expiresAt,
          intervalSeconds: code.intervalSeconds
        },
        error: null
      }
      this._publish(next)
      this._scheduleNextPoll(sessionId, code.deviceCode, expiresAt, code.intervalSeconds)
      return this.getState()
    } catch (error) {
      if (sessionId !== this.pollSessionId) return this.getState()
      return this._publish(this._buildRestingSnapshot(errorCodeOf(error)))
    }
  }

  cancelSignIn(): StargazerSnapshot {
    this._stopPolling()
    return this._publish(this._buildRestingSnapshot(null))
  }

  async verify(): Promise<StargazerSnapshot> {
    this._stopPolling()
    const token = await this._resolveToken()
    if (!token) {
      return this._publish(this._buildRestingSnapshot('auth_invalid'))
    }

    this._publish({
      ...this.snapshot,
      phase: 'checking',
      device: null,
      error: null
    })

    try {
      const account = this.stored.account ?? await this.deviceFlow.fetchUser(token)
      await this._verifyWithToken(token, account)
      return this.getState()
    } catch (error) {
      const code = errorCodeOf(error)
      if (code === 'auth_invalid') {
        this._clearTokenOnly()
      }
      return this._publish(this._buildRestingSnapshot(code))
    }
  }

  signOut(): StargazerSnapshot {
    this._stopPolling()
    this.memoryToken = null
    this.stored = { version: 1 }
    try {
      if (existsSync(this.storagePath)) rmSync(this.storagePath, { force: true })
    } catch (error) {
      log.warn('[stargazer] failed to remove stored state:', error)
    }
    return this._publish(createEmptyStargazerSnapshot(this.configured))
  }

  dispose(): void {
    this._stopPolling()
  }

  private _scheduleNextPoll(
    sessionId: number,
    deviceCode: string,
    expiresAt: number,
    intervalSeconds: number
  ): void {
    const delayMs = Math.max(1000, intervalSeconds * 1000)
    this.pollTimer = this.schedule(() => {
      void this._runPollStep(sessionId, deviceCode, expiresAt, intervalSeconds)
    }, delayMs)
  }

  private async _runPollStep(
    sessionId: number,
    deviceCode: string,
    expiresAt: number,
    intervalSeconds: number
  ): Promise<void> {
    if (sessionId !== this.pollSessionId) return
    if (this.now() >= expiresAt) {
      this._stopPolling()
      this._publish(this._buildRestingSnapshot('expired'))
      return
    }

    try {
      const poll = await this.deviceFlow.pollToken(this.clientId, deviceCode)
      if (sessionId !== this.pollSessionId) return

      if (poll.status === 'pending') {
        this._scheduleNextPoll(sessionId, deviceCode, expiresAt, intervalSeconds)
        return
      }
      if (poll.status === 'slow_down') {
        const nextInterval = poll.intervalSeconds ?? intervalSeconds + 5
        if (this.snapshot.device) {
          this._publish({
            ...this.snapshot,
            device: { ...this.snapshot.device, intervalSeconds: nextInterval }
          })
        }
        this._scheduleNextPoll(sessionId, deviceCode, expiresAt, nextInterval)
        return
      }
      if (poll.status === 'expired' || poll.status === 'denied') {
        this._stopPolling()
        this._publish(this._buildRestingSnapshot(poll.status))
        return
      }

      this._stopPolling()
      await this._completeSignIn(poll.token)
    } catch (error) {
      if (sessionId !== this.pollSessionId) return
      this._stopPolling()
      this._publish(this._buildRestingSnapshot(errorCodeOf(error)))
    }
  }

  private async _completeSignIn(token: string): Promise<void> {
    this.memoryToken = token
    const encryptedToken = await this._tryEncryptToken(token)

    this._publish({
      configured: this.configured,
      phase: 'checking',
      account: this.stored.account ?? null,
      verified: this.stored.verified ?? null,
      device: null,
      error: null
    })

    try {
      const account = await this.deviceFlow.fetchUser(token)
      const sameUser = this.stored.verified?.githubId === account.id
      this.stored = {
        version: 1,
        account,
        ...(sameUser && this.stored.verified ? { verified: this.stored.verified } : {}),
        ...(encryptedToken ? { encryptedToken } : {})
      }
      this._writeStored()
      await this._verifyWithToken(token, account)
    } catch (error) {
      const code = errorCodeOf(error)
      if (code === 'auth_invalid') this._clearTokenOnly()
      this._publish(this._buildRestingSnapshot(code))
    }
  }

  private async _verifyWithToken(token: string, account: StargazerAccount): Promise<void> {
    const result = await this.deviceFlow.checkRepoStarred(token, this.repoFullName)
    if (!result.starred) {
      this.stored = {
        version: 1,
        account,
        ...(this.stored.encryptedToken ? { encryptedToken: this.stored.encryptedToken } : {})
      }
      this._writeStored()
      this._publish({
        configured: this.configured,
        phase: 'not_starred',
        account,
        verified: null,
        device: null,
        error: null
      })
      return
    }

    const previous = this.stored.verified?.githubId === account.id ? this.stored.verified : undefined
    const verified: StargazerRecord = {
      githubId: account.id,
      login: account.login,
      ...(account.name ? { name: account.name } : {}),
      ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}),
      starredAt: result.starredAt ?? previous?.starredAt ?? null,
      verifiedAt: previous?.verifiedAt ?? this.now()
    }
    this.stored = {
      version: 1,
      account,
      verified,
      ...(this.stored.encryptedToken ? { encryptedToken: this.stored.encryptedToken } : {})
    }
    this._writeStored()
    this._publish({
      configured: this.configured,
      phase: 'verified',
      account,
      verified,
      device: null,
      error: null
    })
  }

  private async _tryEncryptToken(token: string): Promise<string | undefined> {
    try {
      const canEncrypt = await this.cipher.canEncrypt()
      if (!canEncrypt) return undefined
      return await this.cipher.encrypt(token)
    } catch {
      return undefined
    }
  }

  private async _resolveToken(): Promise<string | null> {
    if (this.memoryToken) return this.memoryToken
    const encrypted = this.stored.encryptedToken
    if (!encrypted) return null
    try {
      const canEncrypt = await this.cipher.canEncrypt()
      if (!canEncrypt) return null
      const decrypted = await this.cipher.decrypt(encrypted)
      this.memoryToken = decrypted
      return decrypted
    } catch {
      this._clearTokenOnly()
      return null
    }
  }

  private _clearTokenOnly(): void {
    this.memoryToken = null
    if (!this.stored.encryptedToken) return
    this.stored = {
      version: 1,
      ...(this.stored.account ? { account: this.stored.account } : {}),
      ...(this.stored.verified ? { verified: this.stored.verified } : {})
    }
    this._writeStored()
  }

  private _stopPolling(): void {
    this.pollSessionId++
    if (this.pollTimer !== null) {
      this.clearScheduled(this.pollTimer)
      this.pollTimer = null
    }
  }

  private _buildRestingSnapshot(error: StargazerErrorCode | null): StargazerSnapshot {
    const verified = this.stored.verified ?? null
    const account = this.stored.account ?? null
    const hasCredential = !!this.memoryToken || !!this.stored.encryptedToken
    const phase = verified ? 'verified' : account && hasCredential ? 'not_starred' : 'idle'
    return {
      configured: this.configured,
      phase,
      account,
      verified,
      device: null,
      error
    }
  }

  private _publish(next: StargazerSnapshot): StargazerSnapshot {
    this.snapshot = next
    const clone = structuredClone(next)
    this.onChanged?.(clone)
    return clone
  }

  private _readStored(): StoredStargazerState {
    if (!existsSync(this.storagePath)) return { version: 1 }
    try {
      const raw = JSON.parse(readFileSync(this.storagePath, 'utf8').replace(/^\uFEFF/, '')) as Record<string, unknown>
      if (!raw || typeof raw !== 'object') return { version: 1 }
      const account = sanitizeAccount(raw.account)
      const verified = sanitizeRecord(raw.verified)
      const encryptedToken =
        typeof raw.encryptedToken === 'string' && raw.encryptedToken.length > 0 && raw.encryptedToken.length <= 16384
          ? raw.encryptedToken
          : undefined
      return {
        version: 1,
        ...(account ? { account } : {}),
        ...(verified ? { verified } : {}),
        ...(encryptedToken ? { encryptedToken } : {})
      }
    } catch {
      return { version: 1 }
    }
  }

  private _writeStored(): void {
    try {
      writeAtomic(this.storagePath, JSON.stringify(this.stored), { mode: 0o600 })
    } catch (error) {
      log.warn('[stargazer] failed to persist state:', error)
    }
  }
}

export const registerGitHubStargazer = (accessor: Accessor): StargazerService => {
  const service = new StargazerService({
    storagePath: path.join(accessor.paths.userDataPath, 'github-stargazer.json'),
    clientId: resolveGitHubOAuthClientId(),
    deviceFlow: new GitHubDeviceFlow((url, init) => net.fetch(url, init)),
    cipher: electronTokenCipher,
    onChanged: (snapshot) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.webContents.isDestroyed()) {
          win.webContents.send('mt::stargazer::changed', snapshot)
        }
      }
    }
  })

  ipcMain.handle('mt::stargazer::state', (event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    return service.getState()
  })
  ipcMain.handle('mt::stargazer::start-sign-in', (event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    return service.startSignIn()
  })
  ipcMain.handle('mt::stargazer::cancel-sign-in', (event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    return service.cancelSignIn()
  })
  ipcMain.handle('mt::stargazer::verify', (event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    return service.verify()
  })
  ipcMain.handle('mt::stargazer::sign-out', (event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS)
    return service.signOut()
  })

  electronApp.once('will-quit', () => service.dispose())
  return service
}
