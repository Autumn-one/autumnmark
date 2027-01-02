import { createSign, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto'
import http from 'node:http'
import https from 'node:https'
import type { AddressInfo } from 'node:net'
import { expect, type ElectronApplication, type Page } from '@playwright/test'
import {
  LICENSE_CONFIG_SCHEMA,
  LICENSE_LEASE_SCHEMA,
  MAX_OFFLINE_LEASE_MS,
  type LeasePayload,
  type SignedLease,
  type SignedServerConfig
} from '../../src/shared/license'

function derLen(length: number): Buffer {
  if (length < 128) return Buffer.from([length])
  const bytes: number[] = []
  let n = length
  while (n > 0) {
    bytes.unshift(n & 0xff)
    n >>= 8
  }
  return Buffer.from([0x80 | bytes.length, ...bytes])
}

function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLen(content.length), content])
}

const derSeq = (...items: Buffer[]): Buffer => derTag(0x30, Buffer.concat(items))
const derSet = (...items: Buffer[]): Buffer => derTag(0x31, Buffer.concat(items))
const derOctet = (buf: Buffer): Buffer => derTag(0x04, buf)
const derBitString = (buf: Buffer, unusedBits = 0): Buffer => derTag(0x03, Buffer.concat([Buffer.from([unusedBits]), buf]))
const derUtf8 = (s: string): Buffer => derTag(0x0c, Buffer.from(s, 'utf8'))
const derExplicit = (n: number, buf: Buffer): Buffer => derTag(0xa0 | n, buf)

function derInt(buf: Buffer): Buffer {
  let start = 0
  while (start < buf.length - 1 && buf[start] === 0) start++
  const trimmed = buf.subarray(start)
  const content = trimmed[0] & 0x80 ? Buffer.concat([Buffer.from([0]), trimmed]) : trimmed
  return derTag(0x02, content)
}

function derOid(oid: string): Buffer {
  const parts = oid.split('.').map(Number)
  const out = [parts[0] * 40 + parts[1]]
  for (let i = 2; i < parts.length; i++) {
    let val = parts[i]
    const enc = [val & 0x7f]
    val >>= 7
    while (val > 0) {
      enc.unshift(0x80 | (val & 0x7f))
      val >>= 7
    }
    out.push(...enc)
  }
  return derTag(0x06, Buffer.from(out))
}

function derGeneralizedTime(date: Date): Buffer {
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  const s = `${pad(date.getUTCFullYear(), 4)}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  return derTag(0x18, Buffer.from(s, 'ascii'))
}

function derName(commonName: string): Buffer {
  return derSeq(
    derSet(derSeq(derOid('2.5.4.3'), derUtf8(commonName)))
  )
}

function derExtension(oid: string, critical: boolean, value: Buffer): Buffer {
  const parts = [derOid(oid)]
  if (critical) parts.push(Buffer.from([0x01, 0x01, 0xff]))
  parts.push(derOctet(value))
  return derSeq(...parts)
}

function toPem(label: string, der: Buffer): string {
  const b64 = der.toString('base64').match(/.{1,64}/g)?.join('\n') ?? ''
  return `-----BEGIN ${label}-----\n${b64}\n-----END ${label}-----\n`
}

// ECDSA P-256 + SHA-256 X.509v3 certificate builder for ephemeral test CAs and 127.0.0.1 IP-SAN certs.
const ECDSA_SHA256_ALG = derSeq(derOid('1.2.840.10045.4.3.2'))

function signX509(tbs: Buffer, issuerKey: KeyObject): Buffer {
  const signer = createSign('SHA256')
  signer.update(tbs)
  const sig = signer.sign(issuerKey)
  return derSeq(tbs, ECDSA_SHA256_ALG, derBitString(sig, 0))
}

export function createTestTlsAuthority(ipv4: [number, number, number, number] = [127, 0, 0, 1]) {
  const caKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const leafKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const now = Date.now()
  const notBefore = new Date(now - 5 * 60_000)
  const notAfter = new Date(now + 24 * 60 * 60_000)

  const caTbs = derSeq(
    derExplicit(0, derInt(Buffer.from([2]))), // v3
    derInt(randomBytes(16)),
    ECDSA_SHA256_ALG,
    derName('AutumnMark E2E Test CA'),
    derSeq(derGeneralizedTime(notBefore), derGeneralizedTime(notAfter)),
    derName('AutumnMark E2E Test CA'),
    caKeys.publicKey.export({ type: 'spki', format: 'der' }) as Buffer,
    derExplicit(3, derSeq(
      derExtension('2.5.29.19', true, derSeq(Buffer.from([0x01, 0x01, 0xff]))), // basicConstraints cA=true
      derExtension('2.5.29.15', true, derBitString(Buffer.from([0x06]), 1)) // keyCertSign | cRLSign
    ))
  )
  const caDer = signX509(caTbs, caKeys.privateKey)

  const ipBytes = Buffer.from(ipv4)
  const leafTbs = derSeq(
    derExplicit(0, derInt(Buffer.from([2]))),
    derInt(randomBytes(16)),
    ECDSA_SHA256_ALG,
    derName('AutumnMark E2E Test CA'),
    derSeq(derGeneralizedTime(notBefore), derGeneralizedTime(notAfter)),
    derName(ipv4.join('.')),
    leafKeys.publicKey.export({ type: 'spki', format: 'der' }) as Buffer,
    derExplicit(3, derSeq(
      derExtension('2.5.29.19', true, derSeq()), // cA=false
      derExtension('2.5.29.15', true, derBitString(Buffer.from([0x80]), 7)), // digitalSignature
      derExtension('2.5.29.37', false, derSeq(derOid('1.3.6.1.5.5.7.3.1'))), // serverAuth
      derExtension('2.5.29.17', false, derSeq(derTag(0x87, ipBytes))) // SAN iPAddress
    ))
  )
  const leafDer = signX509(leafTbs, caKeys.privateKey)

  return {
    caPem: toPem('CERTIFICATE', caDer),
    leafCertPem: toPem('CERTIFICATE', leafDer),
    leafKeyPem: leafKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string
  }
}

export interface TestLicenseFixture {
  endpoint: string
  notifyUrl: string
  env: Record<string, string>
  email: string
  code: string
  setRevoked(revoked: boolean, code?: string): void
  setMajorVersion(major: number): void
  setOffline(offline: boolean): void
  failNextHealthChecks(count: number): void
  close(): Promise<void>
}

function canonicalConfig(cfg: SignedServerConfig): Buffer {
  return Buffer.from(
    `autumnmark-license-config-v1\n${cfg.schema}\n${cfg.version}\n${cfg.endpoint}\n${cfg.updatedAt}`,
    'utf8'
  )
}

function canonicalLease(p: LeasePayload): Buffer {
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

/**
 * Starts an ephemeral real HTTPS license server + signed notify server using
 * fresh test-only CA and Ed25519 keys. Exercises 100% real TLS & signature verification.
 */
export async function startTestLicenseServer(options?: {
  email?: string
  code?: string
  majorVersion?: number
  maxDevices?: number
  appVersionOverride?: string
  buildIdOverride?: string
}): Promise<TestLicenseFixture> {
  const email = (options?.email ?? 'donor@example.com').toLowerCase()
  const code = options?.code ?? 'AM0-TEST-CODE-2027-V1OK'
  let licensedMajor = options?.majorVersion ?? 0
  const maxDevices = options?.maxDevices ?? 2
  const licenseId = 'lic-e2e-' + randomBytes(6).toString('hex')
  const tlsAuth = createTestTlsAuthority([127, 0, 0, 1])
  const cfgKeys = generateKeyPairSync('ed25519')
  const leaseKeys = generateKeyPairSync('ed25519')
  const boundTokens = new Map<string, { bindingId: string; deviceKeyHash: string }>()
  let revokedCode: string | null = null
  let offline = false
  let healthFailures = 0

  const mintLease = (req: {
    nonce: string
    appVersion: string
    buildId: string
    device: { deviceKeyHash: string }
  }, bindingId: string): SignedLease => {
    const now = Date.now()
    const payload: LeasePayload = {
      schema: LICENSE_LEASE_SCHEMA,
      jti: randomBytes(12).toString('hex'),
      nonce: req.nonce,
      licenseId,
      emailHash: '0'.repeat(64),
      emailMasked: 'd***r@example.com',
      majorVersion: licensedMajor,
      appVersion: req.appVersion,
      buildId: req.buildId,
      deviceBindingId: bindingId,
      deviceKeyHash: req.device.deviceKeyHash,
      maxDevices,
      activeDevices: Math.max(1, boundTokens.size),
      issuedAt: now,
      expiresAt: now + MAX_OFFLINE_LEASE_MS
    }
    const sig = sign(null, canonicalLease(payload), leaseKeys.privateKey).toString('base64')
    return { payload, signature: sig }
  }

  const httpsServer = https.createServer(
    { cert: tlsAuth.leafCertPem, key: tlsAuth.leafKeyPem, minVersion: 'TLSv1.2' },
    (req, res) => {
      if (offline) {
        res.destroy()
        return
      }
      if (req.method === 'GET' && req.url === '/api/v1/health') {
        if (healthFailures > 0) {
          healthFailures--
          res.destroy()
          return
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true, service: 'autumnmark-license', serverTime: Date.now() }))
        return
      }
      const chunks: Buffer[] = []
      req.on('data', (c: Buffer) => chunks.push(c))
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
        const writeJson = (status: number, data: unknown) => {
          res.writeHead(status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify(data))
        }
        if (revokedCode) {
          writeJson(403, { ok: false, code: revokedCode, message: 'revoked', serverTime: Date.now() })
          return
        }
        if (req.method === 'POST' && req.url === '/api/v1/activate') {
          if (String(body.email || '').trim().toLowerCase() !== email || String(body.code || '').trim().toUpperCase() !== code) {
            writeJson(401, { ok: false, code: 'INVALID_CREDENTIALS', message: 'invalid', serverTime: Date.now() })
            return
          }
          if (body.majorVersion !== licensedMajor) {
            writeJson(403, { ok: false, code: 'MAJOR_VERSION_MISMATCH', licensedMajor, message: 'major mismatch', serverTime: Date.now() })
            return
          }
          const token = randomBytes(24).toString('hex')
          const bindingId = 'dev-' + randomBytes(6).toString('hex')
          boundTokens.set(token, { bindingId, deviceKeyHash: body.device.deviceKeyHash })
          const lease = mintLease(body, bindingId)
          writeJson(200, { ok: true, lease, deviceToken: token, nonce: body.nonce, serverTime: lease.payload.issuedAt })
          return
        }
        if (req.method === 'POST' && req.url === '/api/v1/verify') {
          const bound = boundTokens.get(body.deviceToken)
          if (!bound) {
            writeJson(403, { ok: false, code: 'DEVICE_UNBOUND', message: 'unbound', serverTime: Date.now() })
            return
          }
          if (body.majorVersion !== licensedMajor) {
            writeJson(403, { ok: false, code: 'MAJOR_VERSION_MISMATCH', licensedMajor, message: 'major mismatch', serverTime: Date.now() })
            return
          }
          const lease = mintLease(body, bound.bindingId)
          writeJson(200, { ok: true, lease, nonce: body.nonce, serverTime: lease.payload.issuedAt })
          return
        }
        writeJson(404, { ok: false, code: 'NOT_FOUND', serverTime: Date.now() })
      })
    }
  )

  await new Promise<void>(resolve => httpsServer.listen(0, '127.0.0.1', resolve))
  const httpsPort = (httpsServer.address() as AddressInfo).port
  const endpoint = `https://127.0.0.1:${httpsPort}`

  const cfg: SignedServerConfig = {
    schema: LICENSE_CONFIG_SCHEMA,
    version: 1,
    endpoint,
    updatedAt: new Date().toISOString(),
    signature: ''
  }
  cfg.signature = sign(null, canonicalConfig(cfg), cfgKeys.privateKey).toString('base64')

  const notifyServer = http.createServer((_req, res) => {
    if (offline) {
      res.destroy()
      return
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(cfg))
  })
  await new Promise<void>(resolve => notifyServer.listen(0, '127.0.0.1', resolve))
  const notifyPort = (notifyServer.address() as AddressInfo).port
  const notifyUrl = `http://127.0.0.1:${notifyPort}/license-server.json`

  const env: Record<string, string> = {
    AUTUMNMARK_TEST_LICENSE_CA_PEM: tlsAuth.caPem,
    AUTUMNMARK_TEST_LICENSE_CONFIG_PUBKEY_PEM: cfgKeys.publicKey.export({ type: 'spki', format: 'pem' }) as string,
    AUTUMNMARK_TEST_LICENSE_LEASE_PUBKEY_PEM: leaseKeys.publicKey.export({ type: 'spki', format: 'pem' }) as string,
    AUTUMNMARK_TEST_LICENSE_NOTIFY_URL: notifyUrl,
    AUTUMNMARK_TEST_LICENSE_KEYRING: '1'
  }
  if (options?.appVersionOverride) env.AUTUMNMARK_TEST_LICENSE_APP_VERSION = options.appVersionOverride
  if (options?.buildIdOverride) env.AUTUMNMARK_TEST_LICENSE_BUILD_ID = options.buildIdOverride

  return {
    endpoint,
    notifyUrl,
    env,
    email,
    code,
    setRevoked(revoked: boolean, errCode = 'DEVICE_UNBOUND') {
      revokedCode = revoked ? errCode : null
    },
    setMajorVersion(major: number) {
      licensedMajor = major
    },
    setOffline(next: boolean) {
      offline = next
    },
    failNextHealthChecks(count: number) {
      healthFailures = count
    },
    async close() {
      await Promise.all([
        new Promise<void>(resolve => httpsServer.close(() => resolve())),
        new Promise<void>(resolve => notifyServer.close(() => resolve()))
      ])
    }
  }
}

export async function activateTestLicense(
  _app: ElectronApplication,
  page: Page,
  fixture: TestLicenseFixture
): Promise<void> {
  const state = await page.evaluate(
    input => window.electron.ipcRenderer.invoke('mt::license::activate', input),
    { email: fixture.email, code: fixture.code }
  )
  expect(state.granted).toBe(true)
}
