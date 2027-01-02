import { createHash, createHmac, createPublicKey, verify } from 'node:crypto'
import { isIP } from 'node:net'
import {
  LICENSE_CONFIG_SCHEMA,
  LICENSE_LEASE_SCHEMA,
  MAX_OFFLINE_LEASE_MS,
  type LeasePayload,
  type SignedLease,
  type SignedServerConfig
} from '@shared/license'

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

export function hmacAnchor(kind: string, rawValue: string): string {
  return createHmac('sha256', `autumnmark:device-anchor:v1:${kind}`)
    .update(rawValue, 'utf8')
    .digest('hex')
}

export function canonicalConfigMessage(cfg: SignedServerConfig): Buffer {
  return Buffer.from(
    `autumnmark-license-config-v1\n${cfg.schema}\n${cfg.version}\n${cfg.endpoint}\n${cfg.updatedAt}`,
    'utf8'
  )
}

export function canonicalLeaseMessage(p: LeasePayload): Buffer {
  return Buffer.from(
    [
      'autumnmark-license-lease-v1',
      String(p.schema),
      p.jti,
      p.nonce,
      p.licenseId,
      p.emailHash,
      p.emailMasked,
      String(p.majorVersion),
      p.appVersion,
      p.buildId,
      p.deviceBindingId,
      p.deviceKeyHash,
      String(p.maxDevices),
      String(p.activeDevices),
      String(p.issuedAt),
      String(p.expiresAt)
    ].join('\n'),
    'utf8'
  )
}

function isPublicIPv4(ip: string): boolean {
  const parts = ip.split('.').map(part => Number.parseInt(part, 10))
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false
  const [a, b] = parts
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false
  if (a === 169 && b === 254) return false
  if (a === 172 && b >= 16 && b <= 31) return false
  if (a === 192 && b === 168) return false
  if (a === 100 && b >= 64 && b <= 127) return false
  return true
}

function isPublicIPv6(ip: string): boolean {
  const lower = ip.toLowerCase()
  if (lower === '::' || lower === '::1') return false
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('ff')) {
    return false
  }
  if (lower.startsWith('::ffff:')) return isPublicIPv4(lower.slice(7))
  return true
}

export function isValidLicenseEndpoint(raw: string, allowLoopback = false): boolean {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (url.username || url.password || url.search || url.hash) return false
  if (url.pathname !== '' && url.pathname !== '/') return false
  if (!url.port) return false
  const port = Number.parseInt(url.port, 10)
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false

  const host = url.hostname.startsWith('[') && url.hostname.endsWith(']')
    ? url.hostname.slice(1, -1)
    : url.hostname
  const version = isIP(host)
  if (version === 0) return false
  if (allowLoopback) return true
  return version === 4 ? isPublicIPv4(host) : isPublicIPv6(host)
}

export function isSignedServerConfig(value: unknown): value is SignedServerConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const c = value as Partial<SignedServerConfig>
  return c.schema === LICENSE_CONFIG_SCHEMA &&
    typeof c.version === 'number' && Number.isSafeInteger(c.version) && c.version >= 1 &&
    typeof c.endpoint === 'string' && c.endpoint.length > 0 && c.endpoint.length <= 256 &&
    typeof c.updatedAt === 'string' && !Number.isNaN(Date.parse(c.updatedAt)) &&
    typeof c.signature === 'string' && c.signature.length > 0 && c.signature.length <= 256
}

export function verifySignedServerConfig(
  cfg: unknown,
  publicKeyPem: string,
  allowLoopback = false
): cfg is SignedServerConfig {
  if (!isSignedServerConfig(cfg)) return false
  if (!isValidLicenseEndpoint(cfg.endpoint, allowLoopback)) return false
  try {
    const sig = Buffer.from(cfg.signature, 'base64')
    if (sig.length !== 64) return false
    const key = createPublicKey(publicKeyPem)
    return verify(null, canonicalConfigMessage(cfg), key, sig)
  } catch {
    return false
  }
}

export function isSignedLease(value: unknown): value is SignedLease {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const s = value as Partial<SignedLease>
  if (typeof s.signature !== 'string' || !s.payload || typeof s.payload !== 'object') return false
  const p = s.payload as Partial<LeasePayload>
  return p.schema === LICENSE_LEASE_SCHEMA &&
    typeof p.jti === 'string' && p.jti.length > 0 &&
    typeof p.nonce === 'string' && p.nonce.length > 0 &&
    typeof p.licenseId === 'string' && p.licenseId.length > 0 &&
    typeof p.emailHash === 'string' && p.emailHash.length === 64 &&
    typeof p.emailMasked === 'string' &&
    typeof p.majorVersion === 'number' && Number.isInteger(p.majorVersion) && p.majorVersion >= 0 &&
    typeof p.appVersion === 'string' && p.appVersion.length > 0 &&
    typeof p.buildId === 'string' && p.buildId.length > 0 &&
    typeof p.deviceBindingId === 'string' && p.deviceBindingId.length > 0 &&
    typeof p.deviceKeyHash === 'string' && p.deviceKeyHash.length === 64 &&
    typeof p.maxDevices === 'number' && Number.isInteger(p.maxDevices) && p.maxDevices >= 1 &&
    typeof p.activeDevices === 'number' && Number.isInteger(p.activeDevices) && p.activeDevices >= 0 &&
    typeof p.issuedAt === 'number' && Number.isSafeInteger(p.issuedAt) &&
    typeof p.expiresAt === 'number' && Number.isSafeInteger(p.expiresAt)
}

export function verifySignedLease(lease: unknown, publicKeyPem: string): lease is SignedLease {
  if (!isSignedLease(lease)) return false
  const duration = lease.payload.expiresAt - lease.payload.issuedAt
  if (duration <= 0 || duration > MAX_OFFLINE_LEASE_MS) return false
  try {
    const sig = Buffer.from(lease.signature, 'base64')
    if (sig.length !== 64) return false
    const key = createPublicKey(publicKeyPem)
    return verify(null, canonicalLeaseMessage(lease.payload), key, sig)
  } catch {
    return false
  }
}
