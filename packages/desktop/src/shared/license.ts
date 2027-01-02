export const LICENSE_ACCESS_DENIED = 'LICENSE_ACCESS_DENIED'
export const LICENSE_CONFIG_SCHEMA = 1
export const LICENSE_LEASE_SCHEMA = 1
export const LICENSE_FP_VERSION = 1
export const MAX_OFFLINE_LEASE_MS = 72 * 60 * 60 * 1000
export const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000

export type LicenseStatus =
  | 'unlicensed'
  | 'verifying'
  | 'active'
  | 'update_required'
  | 'expired_offline'
  | 'revoked'
  | 'major_mismatch'
  | 'device_limit'
  | 'network_error'

export type LicenseErrorCode =
  | 'invalid_credentials'
  | 'license_disabled'
  | 'major_version_mismatch'
  | 'device_limit_reached'
  | 'device_unbound'
  | 'device_not_bound'
  | 'invalid_device_token'
  | 'rate_limited'
  | 'network_error'
  | 'invalid_request'
  | 'clock_tampered'
  | 'config_unavailable'
  | 'server_error'

export interface LicenseSnapshot {
  status: LicenseStatus
  granted: boolean
  verifying: boolean
  majorVersion: number
  appVersion: string
  emailMasked: string | null
  maxDevices: number | null
  activeDevices: number | null
  issuedAt: number | null
  expiresAt: number | null
  lastVerifiedAt: number | null
  licensedMajor: number | null
  errorCode: LicenseErrorCode | null
  persistenceUnavailable: boolean
  hasStoredToken: boolean
  degradedFingerprint: boolean
}

export interface ActivateLicenseInput {
  email: string
  code: string
}

export interface SignedServerConfig {
  schema: number
  version: number
  endpoint: string
  updatedAt: string
  signature: string
}

export interface DeviceAnchors {
  winSysUuid?: string
  winBoardSerial?: string
  macPlatformUuid?: string
  macPlatformSerial?: string
  linuxMachineId?: string
  installId?: string
}

export interface DeviceAux {
  boardModel?: string
  cpuModel?: string
  hostname?: string
}

export interface DeviceInfo {
  platform: 'win32' | 'darwin' | 'linux'
  arch: 'x64' | 'arm64' | 'ia32'
  fpVersion: number
  deviceKeyHash: string
  anchors: DeviceAnchors
  aux: DeviceAux
  degraded: boolean
}

export interface LeasePayload {
  schema: number
  jti: string
  nonce: string
  licenseId: string
  emailHash: string
  emailMasked: string
  majorVersion: number
  appVersion: string
  buildId: string
  deviceBindingId: string
  deviceKeyHash: string
  maxDevices: number
  activeDevices: number
  issuedAt: number
  expiresAt: number
}

export interface SignedLease {
  payload: LeasePayload
  signature: string
}

export function parseMajorVersion(version: string): number {
  const match = /^v?(\d+)\.\d+\.\d+/.exec(version.trim())
  if (!match) return 0
  return Number.parseInt(match[1], 10)
}

export function createInitialLicenseSnapshot(appVersion: string): LicenseSnapshot {
  return {
    status: 'unlicensed',
    granted: false,
    verifying: false,
    majorVersion: parseMajorVersion(appVersion),
    appVersion,
    emailMasked: null,
    maxDevices: null,
    activeDevices: null,
    issuedAt: null,
    expiresAt: null,
    lastVerifiedAt: null,
    licensedMajor: null,
    errorCode: null,
    persistenceUnavailable: false,
    hasStoredToken: false,
    degradedFingerprint: false
  }
}
