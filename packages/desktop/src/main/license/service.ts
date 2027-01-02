import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { sync as writeAtomic } from 'write-file-atomic'
import {
  CLOCK_SKEW_TOLERANCE_MS,
  createInitialLicenseSnapshot,
  LICENSE_ACCESS_DENIED,
  MAX_OFFLINE_LEASE_MS,
  parseMajorVersion,
  type ActivateLicenseInput,
  type DeviceInfo,
  type LicenseErrorCode,
  type LicenseSnapshot,
  type SignedLease
} from '@shared/license'
import type { TokenCipher } from '../ipc/githubStargazer'
import { verifySignedLease } from './crypto'
import type { EndpointDiscovery } from './discovery'
import type { LicenseHttpTransport } from './httpsClient'

const REFRESH_INTERVAL_MS = 12 * 60 * 60 * 1000
const RETRY_BASE_MS = 60_000
const RETRY_MAX_MS = 60 * 60 * 1000

interface PersistedMajorState {
  schema: 1
  lease: SignedLease | null
  lastObservedWallMs: number
  pendingReverify: boolean
  lastBuild: { appVersion: string; buildId: string } | null
}

interface PersistedTokenFile {
  schema: 1
  majorVersion: number
  encryptedToken: string
}

interface ServerErrorBody {
  ok?: boolean
  code?: string
  message?: string
  licensedMajor?: number
  activeDevices?: number
  maxDevices?: number
  serverTime?: number
}

interface ServerActivateBody {
  ok?: boolean
  lease?: SignedLease
  deviceToken?: string
  nonce?: string
  serverTime?: number
}

interface ServerVerifyBody {
  ok?: boolean
  lease?: SignedLease
  nonce?: string
  serverTime?: number
}

export interface LicenseServiceOptions {
  storageDir: string
  appVersion: string
  buildId: string
  leasePublicKeyPem: string
  discovery: Pick<EndpointDiscovery, 'resolveEndpoint'>
  transport: LicenseHttpTransport
  cipher: TokenCipher
  getDeviceInfo: () => Promise<DeviceInfo>
  initialPendingReverify?: boolean
  now?: () => number
  monotonicNow?: () => number
  schedule?: (cb: () => void, delayMs: number) => ReturnType<typeof setTimeout>
  clearScheduled?: (handle: ReturnType<typeof setTimeout>) => void
  onChanged?: (snapshot: LicenseSnapshot) => void
}

function mapServerErrorCode(raw: string | undefined): LicenseErrorCode {
  switch (raw) {
    case 'INVALID_CREDENTIALS': return 'invalid_credentials'
    case 'LICENSE_DISABLED': return 'license_disabled'
    case 'MAJOR_VERSION_MISMATCH': return 'major_version_mismatch'
    case 'DEVICE_LIMIT_REACHED': return 'device_limit_reached'
    case 'DEVICE_UNBOUND': return 'device_unbound'
    case 'DEVICE_NOT_BOUND': return 'device_not_bound'
    case 'INVALID_DEVICE_TOKEN': return 'invalid_device_token'
    case 'RATE_LIMITED': return 'rate_limited'
    case 'INVALID_REQUEST': return 'invalid_request'
    default: return 'server_error'
  }
}

function isHardRejection(code: LicenseErrorCode): boolean {
  return code === 'invalid_credentials' ||
    code === 'license_disabled' ||
    code === 'major_version_mismatch' ||
    code === 'device_unbound' ||
    code === 'device_not_bound' ||
    code === 'invalid_device_token'
}

/**
 * Main-process authority for major-version donation licenses.
 * Enforces strict <72h offline leases, mandatory post-update online verification,
 * clock/monotonic anomaly checks, and split storage (signed lease vs encrypted device token).
 */
export class LicenseService {
  private readonly storageDir: string
  private readonly appVersion: string
  private readonly majorVersion: number
  private readonly buildId: string
  private readonly leasePublicKeyPem: string
  private readonly discovery: LicenseServiceOptions['discovery']
  private readonly transport: LicenseHttpTransport
  private readonly cipher: TokenCipher
  private readonly getDeviceInfo: () => Promise<DeviceInfo>
  private readonly now: () => number
  private readonly monotonicNow: () => number
  private readonly schedule: (cb: () => void, delayMs: number) => ReturnType<typeof setTimeout>
  private readonly clearScheduled: (handle: ReturnType<typeof setTimeout>) => void
  private readonly onChanged?: (snapshot: LicenseSnapshot) => void

  private stateFile: string
  private tokenFile: string
  private initialized = false
  private device?: DeviceInfo
  private lease: SignedLease | null = null
  private deviceToken: string | null = null
  private persistenceUnavailable = false
  private lastObservedWallMs = 0
  private pendingReverify = false
  private verifying = false
  private startupCheckPending = true

  // Process-local monotonic countdown anchored on restore or server verification so
  // frozen or rolled-back wall clocks cannot stretch an offline lease past 72 hours.
  private leaseMonotonicBaseMs: number | null = null
  private leaseMonotonicBudgetMs: number | null = null

  private snapshot: LicenseSnapshot
  private generation = 0
  private ready?: Promise<void>
  private inFlight?: Promise<LicenseSnapshot>
  private timer?: ReturnType<typeof setTimeout>
  private retryDelayMs = RETRY_BASE_MS
  private retryAfterMs = 0
  private readonly listeners = new Set<(granted: boolean) => void>()

  constructor(options: LicenseServiceOptions) {
    this.storageDir = options.storageDir
    this.appVersion = options.appVersion
    this.majorVersion = parseMajorVersion(options.appVersion)
    this.buildId = options.buildId
    this.leasePublicKeyPem = options.leasePublicKeyPem
    this.discovery = options.discovery
    this.transport = options.transport
    this.cipher = options.cipher
    this.getDeviceInfo = options.getDeviceInfo
    this.pendingReverify = options.initialPendingReverify === true
    this.now = options.now ?? (() => Date.now())
    this.monotonicNow = options.monotonicNow ?? (() => Number(process.hrtime.bigint() / 1_000_000n))
    this.schedule = options.schedule ?? ((cb, delayMs) => setTimeout(cb, delayMs))
    this.clearScheduled = options.clearScheduled ?? (handle => clearTimeout(handle))
    this.onChanged = options.onChanged

    this.stateFile = path.join(this.storageDir, `major-${this.majorVersion}.json`)
    this.tokenFile = path.join(this.storageDir, `major-${this.majorVersion}.token.json`)
    this.snapshot = createInitialLicenseSnapshot(this.appVersion)
  }

  initialize(): Promise<void> {
    this.ready ??= this.restore()
    return this.ready
  }

  onAccessChange(listener: (granted: boolean) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  getState(): LicenseSnapshot {
    this.enforceRuntimeClock()
    return structuredClone(this.snapshot)
  }

  isGranted(): boolean {
    this.enforceRuntimeClock()
    return this.snapshot.granted
  }

  requireDonor(): void {
    if (!this.isGranted()) throw new Error(LICENSE_ACCESS_DENIED)
  }

  /**
   * Called when an official update install completes (or is queued for restart) so
   * even an identical-version rebuild requires online verification before unlocking.
   */
  markUpdatePendingReverify(): void {
    this.pendingReverify = true
    if (!this.initialized) {
      // An update may arrive before restore() loads the persisted lease.
      this.persistPendingReverifyOnly()
      return
    }
    this.generation++
    this.inFlight = undefined
    this.verifying = false
    this.persistState()
    this.publish({ status: this.lease ? 'update_required' : 'unlicensed' })
    this.scheduleNextTick()
  }

  async activate(input: ActivateLicenseInput): Promise<LicenseSnapshot> {
    await this.initialize()
    const email = input.email.trim()
    const code = input.code.trim()
    if (!email || !code) {
      return this.publish({ errorCode: 'invalid_request' })
    }

    const generation = ++this.generation
    this.clearTimer()
    this.inFlight = undefined
    this.verifying = true
    this.publish({ errorCode: null })

    try {
      const device = await this.ensureDevice()
      const { endpoint, errorCode } = await this.discovery.resolveEndpoint()
      if (generation !== this.generation) return this.getState()
      if (!endpoint) {
        this.verifying = false
        return this.publish({ errorCode })
      }

      const nonce = randomBytes(16).toString('hex')
      let response: { status: number; body: string }
      try {
        response = await this.transport({
          method: 'POST',
          url: `${endpoint}/api/v1/activate`,
          body: JSON.stringify({
            email,
            code,
            majorVersion: this.majorVersion,
            appVersion: this.appVersion,
            buildId: this.buildId,
            nonce,
            device
          }),
          timeoutMs: 12_000
        })
      } catch {
        if (generation !== this.generation) return this.getState()
        this.verifying = false
        return this.publish({ errorCode: 'network_error' })
      }
      if (generation !== this.generation) return this.getState()

      if (response.status !== 200) {
        this.verifying = false
        return this.handleServerRejection(response.body, false)
      }

      let data: ServerActivateBody
      try {
        data = JSON.parse(response.body) as ServerActivateBody
      } catch {
        this.verifying = false
        return this.publish({ errorCode: 'server_error' })
      }
      if (!data.ok || typeof data.deviceToken !== 'string' || !data.deviceToken || data.nonce !== nonce) {
        this.verifying = false
        return this.publish({ errorCode: 'server_error' })
      }
      if (!this.validateFreshLease(data.lease, nonce, device)) {
        this.verifying = false
        return this.publish({ errorCode: 'server_error' })
      }

      this.applyVerifiedLease(data.lease)
      this.deviceToken = data.deviceToken
      this.startupCheckPending = false

      await this.saveDeviceToken(data.deviceToken, generation)
      if (generation !== this.generation) return this.getState()
      this.verifying = false
      this.persistState()
      this.publish({ errorCode: null })
      return this.getState()
    } finally {
      if (generation === this.generation) {
        this.verifying = false
        this.scheduleNextTick()
      }
    }
  }

  async verifyNow(manual = false): Promise<LicenseSnapshot> {
    await this.initialize()
    if (!this.deviceToken) {
      this.enforceRuntimeClock()
      return this.getState()
    }
    if (this.inFlight) return this.inFlight
    if (!manual && this.retryAfterMs > this.now()) {
      this.enforceRuntimeClock()
      return this.getState()
    }

    const generation = this.generation
    const token = this.deviceToken
    this.inFlight = this.runVerify(token, generation, manual).finally(() => {
      if (generation !== this.generation) return
      this.inFlight = undefined
      this.verifying = false
      this.scheduleNextTick()
    })
    return this.inFlight
  }

  async checkIfDue(): Promise<void> {
    await this.initialize()
    this.enforceRuntimeClock()
    if (!this.deviceToken) {
      this.startupCheckPending = false
      this.scheduleNextTick()
      return
    }
    const mustVerifyNow =
      this.startupCheckPending ||
      this.pendingReverify ||
      !this.snapshot.granted ||
      this.isRefreshDue()
    if (mustVerifyNow) {
      this.startupCheckPending = false
      await this.verifyNow(false)
    } else {
      this.scheduleNextTick()
    }
  }

  clearLocal(): LicenseSnapshot {
    this.generation++
    this.initialized = true
    this.clearTimer()
    this.inFlight = undefined
    this.verifying = false
    this.startupCheckPending = false
    this.lease = null
    this.deviceToken = null
    this.pendingReverify = false
    this.leaseMonotonicBaseMs = null
    this.leaseMonotonicBudgetMs = null
    this.retryDelayMs = RETRY_BASE_MS
    this.retryAfterMs = 0
    this.removeStoredToken()
    this.persistState()
    return this.publish({ status: 'unlicensed', errorCode: null, licensedMajor: null })
  }

  dispose(): void {
    this.generation++
    this.clearTimer()
    this.inFlight = undefined
    this.verifying = false
    this.listeners.clear()
  }

  private readPersistedState(): PersistedMajorState | null {
    if (!existsSync(this.stateFile)) return null
    try {
      const raw = JSON.parse(readFileSync(this.stateFile, 'utf8')) as Partial<PersistedMajorState>
      if (raw.schema !== 1) return null
      return {
        schema: 1,
        lease: raw.lease ?? null,
        lastObservedWallMs: typeof raw.lastObservedWallMs === 'number' ? raw.lastObservedWallMs : 0,
        pendingReverify: raw.pendingReverify === true,
        lastBuild: raw.lastBuild && typeof raw.lastBuild.appVersion === 'string' && typeof raw.lastBuild.buildId === 'string'
          ? raw.lastBuild
          : null
      }
    } catch {
      return null
    }
  }

  private async restore(): Promise<void> {
    const generation = this.generation
    const persisted = this.readPersistedState()
    await this.ensureDevice()
    if (generation !== this.generation) return

    // Re-read in case an update-pending flag was persisted while device lookup ran.
    const latestPersisted = this.readPersistedState() ?? persisted
    let pendingFromDisk = false

    if (latestPersisted) {
      this.lastObservedWallMs = latestPersisted.lastObservedWallMs
      pendingFromDisk = latestPersisted.pendingReverify
      if (latestPersisted.lease && verifySignedLease(latestPersisted.lease, this.leasePublicKeyPem)) {
        this.lease = latestPersisted.lease
      }
      if (latestPersisted.lastBuild &&
        (latestPersisted.lastBuild.appVersion !== this.appVersion || latestPersisted.lastBuild.buildId !== this.buildId)) {
        pendingFromDisk = true
      }
    }

    if (this.lease &&
      (this.lease.payload.appVersion !== this.appVersion ||
       this.lease.payload.buildId !== this.buildId)) {
      pendingFromDisk = true
    }

    // Lock takes priority: merge any pre-init update signal with disk/build mismatch.
    this.pendingReverify = this.pendingReverify || pendingFromDisk

    await this.loadDeviceToken(generation)
    if (generation !== this.generation) return

    const nowMs = this.now()
    if (this.lease) {
      const effectiveNowMs = Math.max(this.lease.payload.issuedAt, this.lastObservedWallMs, nowMs)
      const remainingMs = Math.max(0, this.lease.payload.expiresAt - effectiveNowMs)
      this.leaseMonotonicBaseMs = this.monotonicNow()
      this.leaseMonotonicBudgetMs = Math.min(MAX_OFFLINE_LEASE_MS, remainingMs)
    }

    this.initialized = true
    this.advanceObservedWallClock(nowMs)
    this.persistState()
    this.publish()
    this.scheduleNextTick()
  }

  private async ensureDevice(): Promise<DeviceInfo> {
    if (!this.device) {
      this.device = await this.getDeviceInfo()
    }
    return this.device
  }

  private applyVerifiedLease(lease: SignedLease): void {
    const nowMs = this.now()
    const monoMs = this.monotonicNow()
    const effectiveStartMs = Math.max(nowMs, lease.payload.issuedAt)
    const remainingMs = Math.max(0, lease.payload.expiresAt - effectiveStartMs)

    this.lease = lease
    this.pendingReverify = false
    this.leaseMonotonicBaseMs = monoMs
    this.leaseMonotonicBudgetMs = Math.min(MAX_OFFLINE_LEASE_MS, remainingMs)

    // Re-anchor the wall-clock floor only when a fresh nonce-bound, signature-verified
    // server lease agrees with the local clock so users recover after correcting a future clock jump.
    if (Math.abs(nowMs - lease.payload.issuedAt) <= CLOCK_SKEW_TOLERANCE_MS) {
      this.lastObservedWallMs = effectiveStartMs
    } else {
      this.advanceObservedWallClock(effectiveStartMs)
    }
    this.retryDelayMs = RETRY_BASE_MS
    this.retryAfterMs = 0
  }

  private async runVerify(token: string, generation: number, manual: boolean): Promise<LicenseSnapshot> {
    const device = await this.ensureDevice()
    if (generation !== this.generation) return this.getState()
    this.verifying = true
    if (manual || !this.snapshot.granted) {
      this.publish({ errorCode: null })
    }

    const { endpoint, errorCode } = await this.discovery.resolveEndpoint()
    if (generation !== this.generation) return this.getState()
    if (!endpoint) {
      this.verifying = false
      this.backoffRetry()
      const stillValid = this.evaluateLease().valid
      return this.publish({ errorCode: stillValid && !manual ? null : errorCode })
    }

    const nonce = randomBytes(16).toString('hex')
    let response: { status: number; body: string }
    try {
      response = await this.transport({
        method: 'POST',
        url: `${endpoint}/api/v1/verify`,
        body: JSON.stringify({
          deviceToken: token,
          majorVersion: this.majorVersion,
          appVersion: this.appVersion,
          buildId: this.buildId,
          nonce,
          device
        }),
        timeoutMs: 12_000
      })
    } catch {
      if (generation !== this.generation) return this.getState()
      this.verifying = false
      this.backoffRetry()
      const stillValid = this.evaluateLease().valid
      return this.publish({ errorCode: stillValid && !manual ? null : 'network_error' })
    }
    if (generation !== this.generation) return this.getState()

    if (response.status !== 200) {
      this.verifying = false
      return this.handleServerRejection(response.body, true)
    }

    let data: ServerVerifyBody
    try {
      data = JSON.parse(response.body) as ServerVerifyBody
    } catch {
      this.verifying = false
      this.backoffRetry()
      const stillValid = this.evaluateLease().valid
      return this.publish({ errorCode: stillValid && !manual ? null : 'server_error' })
    }
    if (!data.ok || data.nonce !== nonce || !this.validateFreshLease(data.lease, nonce, device)) {
      this.verifying = false
      this.backoffRetry()
      const stillValid = this.evaluateLease().valid
      return this.publish({ errorCode: stillValid && !manual ? null : 'server_error' })
    }

    this.applyVerifiedLease(data.lease)
    this.startupCheckPending = false
    this.verifying = false
    this.persistState()
    return this.publish({ errorCode: null })
  }

  private handleServerRejection(rawBody: string, duringVerify: boolean): LicenseSnapshot {
    let parsed: ServerErrorBody = {}
    try {
      parsed = JSON.parse(rawBody) as ServerErrorBody
    } catch {
      // Fall through to generic server error.
    }
    const code = mapServerErrorCode(parsed.code)
    const licensedMajor = typeof parsed.licensedMajor === 'number' ? parsed.licensedMajor : null

    if (isHardRejection(code)) {
      // Explicit server rejection immediately invalidates cached local lease & token.
      this.lease = null
      this.leaseMonotonicBaseMs = null
      this.leaseMonotonicBudgetMs = null
      if (duringVerify) {
        this.deviceToken = null
        this.removeStoredToken()
      }
      this.pendingReverify = false
      this.persistState()
      const status = code === 'major_version_mismatch'
        ? 'major_mismatch'
        : code === 'invalid_credentials' && !duringVerify
          ? 'unlicensed'
          : 'revoked'
      return this.publish({ status, errorCode: code, licensedMajor })
    }

    if (code === 'device_limit_reached') {
      return this.publish({
        status: this.fallbackStatus() === 'active' ? 'active' : 'device_limit',
        errorCode: code,
        activeDevices: typeof parsed.activeDevices === 'number' ? parsed.activeDevices : undefined,
        maxDevices: typeof parsed.maxDevices === 'number' ? parsed.maxDevices : undefined
      })
    }

    this.backoffRetry()
    return this.publish({ status: this.fallbackStatus(), errorCode: code })
  }

  private validateFreshLease(lease: unknown, expectedNonce: string, device: DeviceInfo): lease is SignedLease {
    if (!verifySignedLease(lease, this.leasePublicKeyPem)) return false
    const p = lease.payload
    return p.nonce === expectedNonce &&
      p.majorVersion === this.majorVersion &&
      p.appVersion === this.appVersion &&
      p.buildId === this.buildId &&
      p.deviceKeyHash === device.deviceKeyHash
  }

  private evaluateLease(): { valid: boolean; reason: LicenseSnapshot['status']; errorCode: LicenseErrorCode | null } {
    if (!this.lease) {
      return { valid: false, reason: 'unlicensed', errorCode: null }
    }
    if (!verifySignedLease(this.lease, this.leasePublicKeyPem)) {
      return { valid: false, reason: 'revoked', errorCode: 'server_error' }
    }
    const p = this.lease.payload
    if (p.majorVersion !== this.majorVersion) {
      return { valid: false, reason: 'major_mismatch', errorCode: 'major_version_mismatch' }
    }
    if (this.pendingReverify || p.appVersion !== this.appVersion || p.buildId !== this.buildId) {
      return { valid: false, reason: 'update_required', errorCode: null }
    }
    if (this.device && p.deviceKeyHash !== this.device.deviceKeyHash) {
      return { valid: false, reason: 'revoked', errorCode: 'device_not_bound' }
    }

    const nowMs = this.now()
    if (p.expiresAt - p.issuedAt > MAX_OFFLINE_LEASE_MS) {
      return { valid: false, reason: 'expired_offline', errorCode: 'clock_tampered' }
    }
    // Clock rollback check against server issue time and persisted high-water mark.
    if (nowMs < p.issuedAt - CLOCK_SKEW_TOLERANCE_MS || nowMs < this.lastObservedWallMs - CLOCK_SKEW_TOLERANCE_MS) {
      return { valid: false, reason: 'expired_offline', errorCode: 'clock_tampered' }
    }
    // Strict < 72h: exact 72:00:00 (nowMs >= expiresAt) immediately disables access.
    if (nowMs >= p.expiresAt) {
      return { valid: false, reason: 'expired_offline', errorCode: null }
    }
    // Process-local monotonic countdown defeats frozen or rolled-back wall clocks, including after offline restarts.
    if (this.leaseMonotonicBaseMs !== null && this.leaseMonotonicBudgetMs !== null) {
      const elapsed = this.monotonicNow() - this.leaseMonotonicBaseMs
      if (elapsed < 0 || elapsed >= this.leaseMonotonicBudgetMs) {
        return { valid: false, reason: 'expired_offline', errorCode: elapsed < 0 ? 'clock_tampered' : null }
      }
    }
    return { valid: true, reason: 'active', errorCode: null }
  }

  private enforceRuntimeClock(): void {
    // Queries before restore() completes must stay strictly read-only so they cannot clobber persisted leases.
    if (!this.initialized) return
    const nowMs = this.now()
    if (nowMs > this.lastObservedWallMs + 60_000) {
      this.lastObservedWallMs = nowMs
      this.persistState()
    }
    if (!this.snapshot.granted) return
    const check = this.evaluateLease()
    if (!check.valid) {
      this.publish({ status: check.reason, errorCode: check.errorCode })
    }
  }

  private fallbackStatus(): LicenseSnapshot['status'] {
    const check = this.evaluateLease()
    return check.valid ? 'active' : check.reason
  }

  private isRefreshDue(): boolean {
    if (!this.lease) return false
    const nowMs = this.now()
    return nowMs - this.lease.payload.issuedAt >= REFRESH_INTERVAL_MS
  }

  private backoffRetry(): void {
    this.retryAfterMs = this.now() + this.retryDelayMs
    this.retryDelayMs = Math.min(RETRY_MAX_MS, this.retryDelayMs * 2)
  }

  private advanceObservedWallClock(candidateMs: number): void {
    if (candidateMs > this.lastObservedWallMs) {
      this.lastObservedWallMs = candidateMs
    }
  }

  private clearTimer(): void {
    if (this.timer !== undefined) this.clearScheduled(this.timer)
    this.timer = undefined
  }

  private scheduleNextTick(): void {
    this.clearTimer()
    if (!this.initialized) return
    const nowMs = this.now()
    let nextDelay = Infinity

    if (this.lease) {
      const check = this.evaluateLease()
      if (check.valid) {
        const untilExpiry = Math.max(0, this.lease.payload.expiresAt - nowMs)
        nextDelay = Math.min(nextDelay, untilExpiry)
        if (this.leaseMonotonicBaseMs !== null && this.leaseMonotonicBudgetMs !== null) {
          const monoRem = Math.max(0, this.leaseMonotonicBudgetMs - (this.monotonicNow() - this.leaseMonotonicBaseMs))
          nextDelay = Math.min(nextDelay, monoRem)
        }
        if (this.deviceToken) {
          const refreshAt = Math.max(this.lease.payload.issuedAt + REFRESH_INTERVAL_MS, this.retryAfterMs)
          nextDelay = Math.min(nextDelay, Math.max(1000, refreshAt - nowMs))
        }
      } else if (this.deviceToken && (this.pendingReverify || check.reason === 'expired_offline')) {
        nextDelay = Math.min(nextDelay, Math.max(1000, this.retryAfterMs - nowMs))
      }
    }

    if (!Number.isFinite(nextDelay)) return
    const bounded = Math.max(50, Math.min(REFRESH_INTERVAL_MS, nextDelay))
    this.timer = this.schedule(() => { void this.checkIfDue() }, bounded)
  }

  private async loadDeviceToken(generation: number): Promise<void> {
    const canEncrypt = await this.cipher.canEncrypt()
    if (generation !== this.generation) return
    this.persistenceUnavailable = !canEncrypt
    if (!canEncrypt || !existsSync(this.tokenFile)) return
    try {
      const raw = JSON.parse(readFileSync(this.tokenFile, 'utf8')) as Partial<PersistedTokenFile>
      if (raw.schema !== 1 || raw.majorVersion !== this.majorVersion || typeof raw.encryptedToken !== 'string') {
        return
      }
      const decrypted = await this.cipher.decrypt(raw.encryptedToken)
      if (generation !== this.generation) return
      if (decrypted && decrypted.length <= 256) {
        this.deviceToken = decrypted
      }
    } catch {
      // Unreadable keyring blob does not erase a valid signed offline lease.
    }
  }

  private async saveDeviceToken(token: string, generation: number): Promise<void> {
    try {
      const canEncrypt = await this.cipher.canEncrypt()
      if (generation !== this.generation) return
      if (!canEncrypt) {
        // Never obfuscate or write long-lived tokens plaintext when OS keyring is unavailable.
        this.persistenceUnavailable = true
        this.removeStoredToken()
        return
      }
      const encrypted = await this.cipher.encrypt(token)
      if (generation !== this.generation) return
      mkdirSync(this.storageDir, { recursive: true, mode: 0o700 })
      const payload: PersistedTokenFile = {
        schema: 1,
        majorVersion: this.majorVersion,
        encryptedToken: encrypted
      }
      writeAtomic(this.tokenFile, JSON.stringify(payload), { mode: 0o600 })
      this.persistenceUnavailable = false
    } catch {
      if (generation !== this.generation) return
      this.persistenceUnavailable = true
      this.removeStoredToken()
    }
  }

  private removeStoredToken(): void {
    try {
      rmSync(this.tokenFile, { force: true })
    } catch {
      // ignore missing file
    }
  }

  private persistPendingReverifyOnly(): void {
    const existing = this.readPersistedState()
    if (!existing || existing.pendingReverify) return
    try {
      mkdirSync(this.storageDir, { recursive: true, mode: 0o700 })
      writeAtomic(this.stateFile, JSON.stringify({ ...existing, pendingReverify: true }), { mode: 0o600 })
    } catch {
      // Keep pendingReverify in memory even if disk is read-only.
    }
  }

  private persistState(): void {
    try {
      mkdirSync(this.storageDir, { recursive: true, mode: 0o700 })
      const payload: PersistedMajorState = {
        schema: 1,
        lease: this.lease,
        lastObservedWallMs: this.lastObservedWallMs,
        pendingReverify: this.pendingReverify,
        lastBuild: { appVersion: this.appVersion, buildId: this.buildId }
      }
      writeAtomic(this.stateFile, JSON.stringify(payload), { mode: 0o600 })
    } catch {
      // Keep runtime state consistent even on read-only userData.
    }
  }

  private publish(overrides?: {
    status?: LicenseSnapshot['status']
    errorCode?: LicenseErrorCode | null
    licensedMajor?: number | null
    activeDevices?: number
    maxDevices?: number
  }): LicenseSnapshot {
    const prevGranted = this.snapshot.granted
    const evaluated = this.evaluateLease()
    const status = overrides?.status ?? (this.verifying && !evaluated.valid ? 'verifying' : evaluated.reason)
    const granted = status === 'active' && evaluated.valid
    const p = this.lease?.payload

    const next: LicenseSnapshot = {
      status,
      granted,
      verifying: this.verifying,
      majorVersion: this.majorVersion,
      appVersion: this.appVersion,
      emailMasked: p?.emailMasked ?? null,
      maxDevices: overrides?.maxDevices ?? p?.maxDevices ?? null,
      activeDevices: overrides?.activeDevices ?? p?.activeDevices ?? null,
      issuedAt: p?.issuedAt ?? null,
      expiresAt: p?.expiresAt ?? null,
      lastVerifiedAt: p?.issuedAt ?? null,
      licensedMajor: overrides?.licensedMajor !== undefined
        ? overrides.licensedMajor
        : (status === 'major_mismatch' ? p?.majorVersion ?? null : null),
      errorCode: overrides?.errorCode !== undefined ? overrides.errorCode : evaluated.errorCode,
      persistenceUnavailable: this.persistenceUnavailable,
      hasStoredToken: Boolean(this.deviceToken),
      degradedFingerprint: this.device?.degraded === true
    }

    this.snapshot = next
    if (prevGranted !== next.granted) {
      for (const listener of this.listeners) listener(next.granted)
    }
    const clone = structuredClone(next)
    this.onChanged?.(clone)
    return clone
  }
}
