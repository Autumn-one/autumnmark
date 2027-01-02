import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { app as electronApp, BrowserWindow, ipcMain, net, powerMonitor, safeStorage } from 'electron'
import log from 'electron-log'
import { sync as writeAtomic } from 'write-file-atomic'
import { GITHUB_REPO_FULL_NAME } from '@shared/brand'
import {
  createEmptyStargazerSnapshot,
  ONLINE_THEME_ACCESS_DENIED,
  type StargazerAccount,
  type StargazerErrorCode,
  type StargazerRecord,
  type StargazerDevicePrompt,
  type StargazerSnapshot
} from '@shared/stargazer'
import type Accessor from '../app/accessor'
import { WindowType } from '../windows/base'
import { requireModelWindow } from './aiModels'
import { GitHubAuthError, GitHubDeviceFlow, isValidGitHubClientId, type GitHubCredential } from './githubDeviceFlow'

export interface TokenCipher {
  canEncrypt(): Promise<boolean>
  encrypt(plainText: string): Promise<string>
  decrypt(cipherText: string): Promise<string>
}

const DAY = 24 * 60 * 60 * 1000
const GRACE = 7 * DAY
const CLOCK_SKEW = 5 * 60 * 1000

interface Session {
  token: string
  refreshToken?: string
  expiresAt?: number
  account?: StargazerAccount
  verified?: StargazerRecord
  lastCheckedAt?: number
  retryAfter?: number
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

  private session?: Session
  private snapshot: StargazerSnapshot
  private timer?: ReturnType<typeof setTimeout>
  private generation = 0
  private writeId = 0
  private permissionId = 0
  private inFlight?: Promise<StargazerSnapshot>
  private ready?: Promise<void>
  private persistenceUnavailable = false
  private retryAt = 0
  private retryDelay = 60_000
  private readonly listeners = new Set<() => void>()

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

    this.snapshot = createEmptyStargazerSnapshot(this.configured)
  }

  initialize(): Promise<void> {
    this.ready ??= this._restore()
    return this.ready
  }

  onAccessChange(listener: () => void): void {
    this.listeners.add(listener)
  }

  getState(): StargazerSnapshot {
    return structuredClone(this.snapshot)
  }

  canUseInstalled(): boolean {
    return !!this.session?.verified && this._fresh(GRACE)
  }

  requireInstalled(): void {
    if (!this.canUseInstalled()) throw new Error(ONLINE_THEME_ACCESS_DENIED)
  }

  // Bind the entire download to its original login, including the final write.
  async authorizeDownload(): Promise<() => void> {
    await this.initialize()
    const generation = this.generation
    await this.checkIfDue()
    const permission = this.permissionId
    const guard = (): void => {
      if (generation !== this.generation || permission !== this.permissionId || !this.session?.verified || !this._fresh(DAY)) {
        throw new Error(ONLINE_THEME_ACCESS_DENIED)
      }
    }
    guard()
    return guard
  }

  private _fresh(duration: number): boolean {
    const checked = this.session?.lastCheckedAt
    if (checked === undefined) return false
    const age = this.now() - checked
    return age >= -CLOCK_SKEW && age < duration
  }

  private async _restore(): Promise<void> {
    if (!this.configured || !existsSync(this.storagePath)) return
    const generation = this.generation
    try {
      const raw = JSON.parse(readFileSync(this.storagePath, 'utf8').replace(/^\uFEFF/, ''))
      if (typeof raw?.encryptedToken !== 'string' || raw.encryptedToken.length > 65536) return
      const available = await this.cipher.canEncrypt()
      if (generation !== this.generation) return
      if (!available) {
        this.persistenceUnavailable = true
        this._publish()
        return
      }
      const decoded = await this.cipher.decrypt(raw.encryptedToken)
      if (generation !== this.generation) return
      // Only the legacy token was sealed. Never trust a legacy identity or verification timestamp.
      if (raw.version === 1 && /^[a-zA-Z0-9_.-]+$/.test(decoded)) {
        this.session = { token: decoded }
      } else {
        const cached = JSON.parse(decoded)
        if (raw.version !== 2 || cached.clientId !== this.clientId || cached.repo !== this.repoFullName ||
          typeof cached.session?.token !== 'string' || !cached.session.token) return
        if (cached.session.verified && (!cached.session.account ||
          cached.session.verified.githubId !== cached.session.account.id)) return
        this.session = cached.session
      }
      if (!this._fresh(DAY) && (this.session?.retryAfter ?? 0) <= this.now()) {
        this._publish(null, true)
      } else {
        this._publish()
      }
      this._scheduleCheck()
    } catch {
      if (generation === this.generation) this._publish('auth_invalid')
    }
  }

  async startSignIn(): Promise<StargazerSnapshot> {
    await this.initialize()
    if (!this.configured) return this._publish('unconfigured')
    if (this.session || this.snapshot.device) return this.getState()
    this._stop()
    const sessionId = this.generation
    try {
      const code = await this.deviceFlow.requestCode(this.clientId)
      if (sessionId !== this.generation) return this.getState()
      const expiresAt = this.now() + code.expiresInSeconds * 1000
      this._publish(null, false, {
        userCode: code.userCode, verificationUri: code.verificationUri,
        expiresAt, intervalSeconds: code.intervalSeconds
      })
      this._scheduleNextPoll(sessionId, code.deviceCode, expiresAt, code.intervalSeconds)
      return this.getState()
    } catch (error) {
      if (sessionId !== this.generation) return this.getState()
      return this._publish(errorCodeOf(error))
    }
  }

  cancelSignIn(): StargazerSnapshot {
    if (this.session) return this.getState()
    this._stop()
    return this._publish()
  }

  async checkIfDue(): Promise<void> {
    await this.initialize()
    if (!this.session) return
    if (this._fresh(DAY)) return
    if (this._retryDeadline() > this.now()) {
      if (this.session.verified && !this._fresh(GRACE)) {
        delete this.session.verified
        delete this.session.lastCheckedAt
        await this._save()
        if (!this.session) return
      }
      this._publish('network_error')
      this._scheduleCheck()
      return
    }
    await this.verify()
  }

  private _retryDeadline(manual = false): number {
    const latest = this.now() + 60 * 60 * 1000
    const server = this.session?.retryAfter ?? 0
    // Discard implausible persisted deadlines after a clock change.
    return Math.max(server <= latest ? server : 0, !manual && this.retryAt <= latest ? this.retryAt : 0)
  }

  async verify(): Promise<StargazerSnapshot> {
    await this.initialize()
    if (!this.session) return this.getState()
    if (this.inFlight) return this.inFlight
    if (this._retryDeadline(true) > this.now()) return this._publish('network_error')
    this._clearTimer()
    const generation = this.generation
    this.inFlight = this._verify(this.session, generation).finally(() => {
      if (generation !== this.generation) return
      this.inFlight = undefined
      this._scheduleCheck()
    })
    return this.inFlight
  }

  signOut(error: StargazerErrorCode | null = null): StargazerSnapshot {
    this._stop()
    this.session = undefined
    this.persistenceUnavailable = false
    this.retryAt = 0
    this.retryDelay = 60_000
    this._removeStored()
    return this._publish(error)
  }

  dispose(): void {
    this._stop()
    this.listeners.clear()
  }

  private _clearTimer(): void {
    if (this.timer !== undefined) this.clearScheduled(this.timer)
    this.timer = undefined
  }

  private _stop(): void {
    this.generation++
    this._clearTimer()
    this.inFlight = undefined
  }

  private _scheduleCheck(): void {
    this._clearTimer()
    if (!this.session) return
    const now = this.now()
    const checked = this.session.lastCheckedAt
    const due = checked !== undefined && this._fresh(DAY) ? checked + DAY : now
    const expires = this.session.verified && checked !== undefined ? checked + GRACE : Infinity
    const next = Math.min(expires, Math.max(due, this._retryDeadline()))
    this.timer = this.schedule(() => { void this.checkIfDue() }, Math.max(0, Math.min(DAY, next - now)))
  }

  private _scheduleNextPoll(
    sessionId: number,
    deviceCode: string,
    expiresAt: number,
    intervalSeconds: number
  ): void {
    const delayMs = Math.max(1000, intervalSeconds * 1000)
    this.timer = this.schedule(() => {
      void this._runPollStep(sessionId, deviceCode, expiresAt, intervalSeconds)
    }, delayMs)
  }

  private async _runPollStep(
    sessionId: number,
    deviceCode: string,
    expiresAt: number,
    intervalSeconds: number
  ): Promise<void> {
    if (sessionId !== this.generation) return
    if (this.now() >= expiresAt) {
      this._stop()
      this._publish('expired')
      return
    }

    try {
      const poll = await this.deviceFlow.pollToken(this.clientId, deviceCode)
      if (sessionId !== this.generation) return

      if (poll.status === 'pending') {
        this._scheduleNextPoll(sessionId, deviceCode, expiresAt, intervalSeconds)
        return
      }
      if (poll.status === 'slow_down') {
        const nextInterval = poll.intervalSeconds ?? intervalSeconds + 5
        if (this.snapshot.device) {
          this._publish(null, false, { ...this.snapshot.device, intervalSeconds: nextInterval })
        }
        this._scheduleNextPoll(sessionId, deviceCode, expiresAt, nextInterval)
        return
      }
      if (poll.status === 'expired' || poll.status === 'denied') {
        this._stop()
        this._publish(poll.status)
        return
      }

      this.session = this._credential(poll)
      this._publish(null, true)
      await this._save()
      if (sessionId === this.generation) await this.verify()
    } catch (error) {
      if (sessionId !== this.generation) return
      this._stop()
      this._publish(errorCodeOf(error))
    }
  }

  private _credential(data: GitHubCredential): Session {
    return {
      token: data.token,
      refreshToken: data.refreshToken,
      expiresAt: data.expiresInSeconds ? this.now() + data.expiresInSeconds * 1000 : undefined
    }
  }

  private async _verify(session: Session, generation: number, forceRefresh = false): Promise<StargazerSnapshot> {
    this._publish(null, true)
    const renew = forceRefresh || (session.expiresAt !== undefined && session.expiresAt <= this.now() + 60_000)
    try {
      if (renew && session.refreshToken) {
        const next = await this.deviceFlow.refresh(this.clientId, session.refreshToken)
        if (generation !== this.generation) return this.getState()
        Object.assign(session, this._credential(next))
        // Rotation invalidates the old pair, even if the next API call fails.
        await this._save()
        if (generation !== this.generation) return this.getState()
      }
      const account = session.account ?? await this.deviceFlow.fetchUser(session.token)
      if (generation !== this.generation) return this.getState()
      session.account = account
      const starred = await this.deviceFlow.checkRepoStarred(session.token, this.repoFullName)
      if (generation !== this.generation) return this.getState()
      session.lastCheckedAt = this.now()
      this.retryAt = 0
      this.retryDelay = 60_000
      delete session.retryAfter
      session.verified = starred ? {
        githubId: account.id, login: account.login,
        ...(account.name ? { name: account.name } : {}),
        ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}),
        starredAt: session.verified?.starredAt ?? null,
        verifiedAt: session.verified?.verifiedAt ?? session.lastCheckedAt
      } : undefined
      this._publish()
      await this._save()
    } catch (error) {
      if (generation !== this.generation) return this.getState()
      const code = errorCodeOf(error)
      if (code === 'auth_invalid') {
        if (!renew && session.refreshToken) return this._verify(session, generation, true)
        return this.signOut(code)
      }
      if (error instanceof GitHubAuthError && error.retryMs) session.retryAfter = this.now() + error.retryMs
      this.retryAt = this.now() + this.retryDelay
      this.retryDelay = Math.min(60 * 60 * 1000, this.retryDelay * 2)
      if (!this._fresh(GRACE)) {
        delete session.verified
        delete session.lastCheckedAt
      }
      this._publish(code)
      await this._save()
    }
    return this.getState()
  }

  private _removeStored(): void {
    try {
      rmSync(this.storagePath, { force: true })
    } catch (error) {
      log.warn('[stargazer] failed to remove stored state:', error)
    }
  }

  private async _save(): Promise<void> {
    const session = this.session
    if (!session) return
    const generation = this.generation
    const writeId = ++this.writeId
    const payload = JSON.stringify({ clientId: this.clientId, repo: this.repoFullName, session })
    try {
      const available = await this.cipher.canEncrypt()
      if (!available) throw new Error('No secure storage')
      const encryptedToken = await this.cipher.encrypt(payload)
      if (generation !== this.generation || writeId !== this.writeId) return
      writeAtomic(this.storagePath, JSON.stringify({ version: 2, encryptedToken }), { mode: 0o600 })
    } catch {
      if (generation !== this.generation || writeId !== this.writeId) return
      this._removeStored()
      this.persistenceUnavailable = true
      this._publish(this.snapshot.error, this.snapshot.phase === 'checking')
    }
  }

  private _publish(error: StargazerErrorCode | null = null, checking = false,
    device: StargazerDevicePrompt | null = null): StargazerSnapshot {
    const verified = this.canUseInstalled() ? this.session?.verified ?? null : null
    const account = this.session?.account ?? null
    const fresh = this._fresh(DAY)
    const next: StargazerSnapshot = {
      configured: this.configured,
      persistenceUnavailable: this.persistenceUnavailable,
      phase: device ? 'authorizing' : checking ? 'checking' : verified ? 'verified' : fresh && account ? 'not_starred' : 'idle',
      onlineThemeAccess: !this.configured ? 'unconfigured' : !this.session ? 'unauthenticated'
        : fresh ? verified ? 'granted' : 'not_starred' : checking ? 'checking' : 'expired_network',
      account, verified, device, error
    }
    if (this.snapshot.onlineThemeAccess === 'granted' && next.onlineThemeAccess !== 'granted') {
      this.permissionId++
    }
    this.snapshot = next
    for (const listener of this.listeners) listener()
    const clone = structuredClone(next)
    this.onChanged?.(clone)
    return clone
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

  const check = (): void => { void service.checkIfDue() }
  void electronApp.whenReady().then(() => {
    powerMonitor.on('resume', check)
    electronApp.on('browser-window-focus', check)
    check()
  })
  ipcMain.handle('mt::stargazer::state', async(event) => {
    requireModelWindow(accessor, event, WindowType.EDITOR, WindowType.SETTINGS, WindowType.STUDIO)
    await service.initialize()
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
