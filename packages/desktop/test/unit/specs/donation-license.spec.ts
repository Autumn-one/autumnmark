// @vitest-environment node
import { execFileSync, spawn } from 'node:child_process'
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import https from 'node:https'
import { createServer, type AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LICENSE_CONFIG_SCHEMA,
  LICENSE_LEASE_SCHEMA,
  MAX_OFFLINE_LEASE_MS,
  parseMajorVersion,
  type DeviceInfo,
  type LeasePayload,
  type SignedLease,
  type SignedServerConfig
} from '@shared/license'
import {
  canonicalConfigMessage,
  canonicalLeaseMessage,
  hmacAnchor,
  isValidLicenseEndpoint,
  sha256Hex,
  verifySignedLease,
  verifySignedServerConfig
} from 'main_renderer/license/crypto'
import { EndpointDiscovery } from 'main_renderer/license/discovery'
import { computeDeviceKeyHash, parseRawSmbiosTable, sanitizeHardwareValue } from 'main_renderer/license/fingerprint'
import { createPinnedHttpsTransport, type LicenseHttpTransport } from 'main_renderer/license/httpsClient'
import { LicenseService } from 'main_renderer/license/service'
import type { TokenCipher } from 'main_renderer/ipc/githubStargazer'
import { createTestTlsAuthority } from '../../e2e/license'

const tempDirs: string[] = []
function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length) {
    const dirToRemove = tempDirs.pop()
    if (dirToRemove) rmSync(dirToRemove, { recursive: true, force: true })
  }
})

function memoryCipher(available = true): TokenCipher {
  return {
    canEncrypt: async() => available,
    encrypt: async text => Buffer.from(text, 'utf8').toString('base64'),
    decrypt: async blob => Buffer.from(blob, 'base64').toString('utf8')
  }
}

function stubDiscovery(online: () => boolean): Pick<EndpointDiscovery, 'resolveEndpoint'> {
  return {
    resolveEndpoint: async() => online()
      ? { endpoint: 'https://43.130.244.35:16888', errorCode: null }
      : { endpoint: null, errorCode: 'config_unavailable' }
  }
}

function sampleDevice(seed = 'machine-a'): DeviceInfo {
  const anchor = hmacAnchor('winSysUuid', seed)
  const anchors = { winSysUuid: anchor }
  return {
    platform: 'win32',
    arch: 'x64',
    fpVersion: 1,
    deviceKeyHash: computeDeviceKeyHash('win32', anchors),
    anchors,
    aux: { boardModel: 'ASUS Z790', cpuModel: 'Intel i9', hostname: 'TEST-PC' },
    degraded: false
  }
}

describe('license protocol crypto & endpoint validation', () => {
  it('parses first semver segment as major version including 0', () => {
    expect(parseMajorVersion('0.33.14')).toBe(0)
    expect(parseMajorVersion('0.34.0')).toBe(0)
    expect(parseMajorVersion('1.0.0')).toBe(1)
    expect(parseMajorVersion('v2.5.1')).toBe(2)
  })

  it('enforces public HTTPS IP endpoints in production and rejects private/loopback/domains', () => {
    expect(isValidLicenseEndpoint('https://43.130.244.35:16888', false)).toBe(true)
    expect(isValidLicenseEndpoint('http://43.130.244.35:16888', false)).toBe(false)
    expect(isValidLicenseEndpoint('https://example.com:16888', false)).toBe(false)
    expect(isValidLicenseEndpoint('https://127.0.0.1:16888', false)).toBe(false)
    expect(isValidLicenseEndpoint('https://10.0.0.2:16888', false)).toBe(false)
    expect(isValidLicenseEndpoint('https://192.168.1.5:16888', false)).toBe(false)
    expect(isValidLicenseEndpoint('https://100.64.0.1:16888', false)).toBe(false)
    expect(isValidLicenseEndpoint('https://127.0.0.1:16888', true)).toBe(true)
  })

  it('verifies Ed25519 config and lease signatures and rejects >72h lease duration', () => {
    const keys = generateKeyPairSync('ed25519')
    const pubPem = keys.publicKey.export({ type: 'spki', format: 'pem' }) as string
    const cfg: SignedServerConfig = {
      schema: LICENSE_CONFIG_SCHEMA,
      version: 1,
      endpoint: 'https://43.130.244.35:16888',
      updatedAt: '2027-01-02T12:00:00Z',
      signature: ''
    }
    cfg.signature = sign(null, canonicalConfigMessage(cfg), keys.privateKey).toString('base64')
    expect(verifySignedServerConfig(cfg, pubPem, false)).toBe(true)
    expect(verifySignedServerConfig({ ...cfg, endpoint: 'https://1.2.3.4:16888' }, pubPem, false)).toBe(false)

    const now = 1_800_000_000_000
    const payload: LeasePayload = {
      schema: LICENSE_LEASE_SCHEMA,
      jti: 'jti-1',
      nonce: '0123456789abcdef',
      licenseId: 'lic-1',
      emailHash: sha256Hex('a@b.com'),
      emailMasked: 'a***@b.com',
      majorVersion: 0,
      appVersion: '0.33.14',
      buildId: 'build-1',
      deviceBindingId: 'dev-1',
      deviceKeyHash: sha256Hex('dk-1'),
      maxDevices: 2,
      activeDevices: 1,
      issuedAt: now,
      expiresAt: now + MAX_OFFLINE_LEASE_MS
    }
    const validLease: SignedLease = {
      payload,
      signature: sign(null, canonicalLeaseMessage(payload), keys.privateKey).toString('base64')
    }
    expect(verifySignedLease(validLease, pubPem)).toBe(true)

    const over72h: LeasePayload = { ...payload, expiresAt: now + MAX_OFFLINE_LEASE_MS + 1 }
    const badDuration: SignedLease = {
      payload: over72h,
      signature: sign(null, canonicalLeaseMessage(over72h), keys.privateKey).toString('base64')
    }
    expect(verifySignedLease(badDuration, pubPem)).toBe(false)
  })
})

describe('hardware fingerprint sanitization and SMBIOS parser', () => {
  it('filters OEM placeholders and parses Type 1 UUID / Type 2 board / Type 4 CPU without disks', () => {
    expect(sanitizeHardwareValue('To Be Filled By O.E.M.')).toBe('')
    expect(sanitizeHardwareValue('Default string')).toBe('')
    expect(sanitizeHardwareValue('00000000-0000-0000-0000-000000000000')).toBe('')
    expect(sanitizeHardwareValue('FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF')).toBe('')
    expect(sanitizeHardwareValue('MB-987654321')).toBe('MB-987654321')

    // Build minimal SMBIOS buffer: Type 1 (len 27) + Type 2 (len 8) + Type 127.
    const type1Header = Buffer.alloc(27)
    type1Header[0] = 1
    type1Header[1] = 27
    Buffer.from('112233445566778899aabbccddeeff00', 'hex').copy(type1Header, 8)
    const type1Strings = Buffer.from('\0\0', 'latin1')

    const type2Header = Buffer.alloc(8)
    type2Header[0] = 2
    type2Header[1] = 8
    type2Header[4] = 1 // mfg
    type2Header[5] = 2 // product
    type2Header[7] = 3 // serial
    const type2Strings = Buffer.from('ASUSTeK\0ROG-Z790\0BSN-998877\0\0', 'latin1')

    const endStruct = Buffer.from([127, 4, 0, 0, 0, 0])
    const body = Buffer.concat([type1Header, type1Strings, type2Header, type2Strings, endStruct])
    const raw = Buffer.alloc(8 + body.length)
    raw.writeUInt32LE(body.length, 4)
    body.copy(raw, 8)

    const parsed = parseRawSmbiosTable(raw)
    expect(parsed.systemUuid).toBe('44332211-6655-8877-99aa-bbccddeeff00')
    expect(parsed.boardSerial).toBe('BSN-998877')
    expect(parsed.boardModel).toBe('ASUSTeK / ROG-Z790')
  })
})

function discoveryFixture() {
  const dir = makeTempDir('am-discovery-')
  const cfgKeys = generateKeyPairSync('ed25519')
  const cfgPubPem = cfgKeys.publicKey.export({ type: 'spki', format: 'pem' }) as string
  const signCfg = (version: number, endpoint: string, updatedAt = '2027-01-02T12:00:00Z'): SignedServerConfig => {
    const c: SignedServerConfig = { schema: 1, version, endpoint, updatedAt, signature: '' }
    c.signature = sign(null, canonicalConfigMessage(c), cfgKeys.privateKey).toString('base64')
    return c
  }
  const v1 = signCfg(1, 'https://43.130.244.35:16888')
  const options = {
    cachePath: path.join(dir, 'cache.json'),
    configPublicKeyPem: cfgPubPem,
    fetchSource: async(url: string) => url.startsWith('https://api.github.com/')
      ? Response.json({ type: 'file', encoding: 'base64', content: Buffer.from(JSON.stringify(v1)).toString('base64') })
      : Response.json(v1)
  }
  return { options, signCfg, v1 }
}

describe('endpoint discovery funnel', () => {
  it('tries GitHub API -> GitHub Raw -> mirrors in order, rejects tampered/downgraded mirrors, and caches verified IP', async() => {
    const { options, v1, signCfg } = discoveryFixture()
    const v2 = signCfg(2, 'https://43.130.244.36:16888', '2027-01-03T12:00:00Z')
    const calls: string[] = []
    let healthyEndpoint = v1.endpoint

    const transport = async(req: { url: string }) => {
      if (req.url === `${healthyEndpoint}/api/v1/health`) {
        return { status: 200, body: JSON.stringify({ ok: true, service: 'autumnmark-license', serverTime: Date.now() }) }
      }
      throw new Error('unreachable')
    }

    // Direct GitHub API & Raw fail; mirror 1 serves tampered JSON; mirror 2 serves valid v1.
    const discovery = new EndpointDiscovery({
      ...options,
      fetchSource: async url => {
        calls.push(url)
        if (url.startsWith('https://api.github.com/') || url.startsWith('https://raw.githubusercontent.com/')) {
          throw new Error('direct blocked')
        }
        if (url.includes('proxy.gitwarp.top')) {
          return new Response(JSON.stringify({ ...v1, endpoint: 'https://9.9.9.9:16888' }), {
            status: 200, headers: { 'content-type': 'application/json' }
          })
        }
        if (url.includes('ghfast.top')) {
          return new Response(JSON.stringify(v1), {
            status: 200, headers: { 'content-type': 'application/json' }
          })
        }
        return new Response('down', { status: 502 })
      },
      transport
    })

    const first = await discovery.resolveEndpoint()
    expect(first).toEqual({ endpoint: v1.endpoint, errorCode: null })
    expect(calls[0]).toContain('api.github.com')
    expect(calls[1]).toContain('raw.githubusercontent.com')
    expect(calls[2]).toContain('proxy.gitwarp.top')
    expect(calls[3]).toContain('ghfast.top')

    // Migrate to v2 on GitHub API, then verify downgraded v1 from stale mirror is rejected.
    healthyEndpoint = v2.endpoint
    const discovery2 = new EndpointDiscovery({
      ...options,
      fetchSource: async url => {
        if (url.startsWith('https://api.github.com/')) {
          const content = Buffer.from(JSON.stringify(v2)).toString('base64')
          return new Response(JSON.stringify({ type: 'file', encoding: 'base64', content }), {
            status: 200, headers: { 'content-type': 'application/json' }
          })
        }
        return new Response('down', { status: 500 })
      },
      transport
    })
    expect((await discovery2.resolveEndpoint()).endpoint).toBe(v2.endpoint)

    // All mirrors serving downgraded v1 must NOT replace cached v2; falls back to cached v2.
    const discovery3 = new EndpointDiscovery({
      ...options,
      transport
    })
    expect((await discovery3.resolveEndpoint()).endpoint).toBe(v2.endpoint)
  })

  it('does not contact a server until the configuration is verified', async() => {
    const { options, v1 } = discoveryFixture()
    const transport = vi.fn<LicenseHttpTransport>()
    const discovery = new EndpointDiscovery({
      ...options,
      fetchSource: async() => Response.json({ ...v1, signature: 'invalid' }),
      transport
    })
    expect(await discovery.resolveEndpoint()).toEqual({ endpoint: null, errorCode: 'config_unavailable' })
    expect(transport).not.toHaveBeenCalled()
    expect(existsSync(options.cachePath)).toBe(false)
  })

  it('bounds connection retries across duplicate mirrors and the trusted cache', async() => {
    const { options, v1 } = discoveryFixture()
    const transport = vi.fn<LicenseHttpTransport>()
      .mockResolvedValueOnce({ status: 200, body: '{"ok":true,"service":"autumnmark-license"}' })
      .mockRejectedValue(new Error('ECONNRESET'))
    const discovery = new EndpointDiscovery({ ...options, transport })
    expect((await discovery.resolveEndpoint()).endpoint).toBe(v1.endpoint)
    transport.mockClear()
    expect(await discovery.resolveEndpoint()).toEqual({ endpoint: null, errorCode: 'network_error' })
    expect(transport).toHaveBeenCalledTimes(3)
  })

  it.each([
    { status: 200, body: '{"ok":true,"service":"other"}' },
    { status: 200, body: 'not-json' },
    { status: 403, body: '' }
  ])('reports a bad health response ($status, $body) without retrying or trusting it', async response => {
    const { options } = discoveryFixture()
    const transport = vi.fn<LicenseHttpTransport>().mockResolvedValue(response)
    const discovery = new EndpointDiscovery({ ...options, transport })
    expect(await discovery.resolveEndpoint()).toEqual({ endpoint: null, errorCode: 'server_error' })
    expect(transport).toHaveBeenCalledTimes(1)
    expect(existsSync(options.cachePath)).toBe(false)
  })

  it('cancels pending retries and skips subsequent mirrors', async() => {
    const { options } = discoveryFixture()
    const controller = new AbortController()
    const transport = vi.fn<LicenseHttpTransport>(async() => {
      setTimeout(() => controller.abort(), 10)
      throw new Error('offline')
    })
    const fetchSource = vi.fn(options.fetchSource)
    const discovery = new EndpointDiscovery({ ...options, fetchSource, transport })
    expect((await discovery.resolveEndpoint(controller.signal)).endpoint).toBeNull()
    expect(transport).toHaveBeenCalledTimes(1)
    expect(fetchSource).toHaveBeenCalledTimes(1)
  })
})

describe('LicenseService lifecycle, 72h exact cutoff, update lock, and clock checks', () => {
  let dir: string
  let nowMs: number
  let monoMs: number
  let leaseKeys: { publicKey: KeyObject; privateKey: KeyObject }
  let leasePubPem: string

  beforeEach(() => {
    dir = makeTempDir('am-lic-svc-')
    nowMs = 1_800_000_000_000
    monoMs = 10_000
    leaseKeys = generateKeyPairSync('ed25519')
    leasePubPem = leaseKeys.publicKey.export({ type: 'spki', format: 'pem' }) as string
  })

  function mint(appVersion: string, buildId: string, nonce: string, device: DeviceInfo, majorVersion = 0): SignedLease {
    const payload: LeasePayload = {
      schema: 1,
      jti: 'jti-' + nonce,
      nonce,
      licenseId: 'lic-abc',
      emailHash: sha256Hex('donor@example.com'),
      emailMasked: 'd***r@example.com',
      majorVersion,
      appVersion,
      buildId,
      deviceBindingId: 'bind-1',
      deviceKeyHash: device.deviceKeyHash,
      maxDevices: 2,
      activeDevices: 1,
      issuedAt: nowMs,
      expiresAt: nowMs + MAX_OFFLINE_LEASE_MS
    }
    return {
      payload,
      signature: sign(null, canonicalLeaseMessage(payload), leaseKeys.privateKey).toString('base64')
    }
  }

  it('recovers after a reset and a 503, sends one activation POST, and reports cached server failures on verify', async() => {
    const { options, v1 } = discoveryFixture()
    const device = sampleDevice()
    const appVersion = '0.33.14'
    const buildId = 'build-14'
    const fetchSource = vi.fn(options.fetchSource)
    const health = vi.fn<LicenseHttpTransport>()
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce({ status: 503, body: '' })
      .mockResolvedValueOnce({ status: 200, body: '{"ok":true,"service":"autumnmark-license"}' })
      .mockRejectedValue(new Error('offline'))
    const post = vi.fn<LicenseHttpTransport>(async req => {
      const { nonce } = JSON.parse(req.body ?? '{}')
      return {
        status: 200,
        body: JSON.stringify({ ok: true, deviceToken: 'test', nonce, lease: mint(appVersion, buildId, nonce, device) })
      }
    })
    const svc = new LicenseService({
      storageDir: dir, appVersion, buildId, leasePublicKeyPem: leasePubPem,
      discovery: new EndpointDiscovery({ ...options, fetchSource, transport: health }),
      transport: post, cipher: memoryCipher(), getDeviceInfo: async() => device,
      now: () => nowMs, monotonicNow: () => monoMs
    })
    try {
      const active = await svc.activate({ email: 'donor@example.com', code: 'test' })
      expect(active.granted).toBe(true)
      expect(fetchSource).toHaveBeenCalledTimes(1)
      expect(health.mock.calls.map(([req]) => [req.method, req.url])).toEqual(
        Array(3).fill(['GET', `${v1.endpoint}/api/v1/health`])
      )
      expect(post).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        method: 'POST', url: `${v1.endpoint}/api/v1/activate`
      }))

      fetchSource.mockRejectedValue(new Error('config unavailable'))
      expect(await svc.verifyNow(true)).toMatchObject({ granted: true, verifying: false, errorCode: 'network_error' })
      expect(health).toHaveBeenCalledTimes(6)
      expect(post).toHaveBeenCalledTimes(1)
    } finally {
      svc.dispose()
    }
  })

  it('enforces exact 71:59:59 vs 72:00:00, clock rollback, monotonic cutoff, patch update lock, and keyring-less Linux', async() => {
    const device = sampleDevice('pc-1')
    let online = true
    let revoked = false
    const fakeDiscovery = stubDiscovery(() => online)

    const makeTransport = () => async(req: { url: string; body?: string }) => {
      if (!online) throw new Error('offline')
      const body = JSON.parse(req.body || '{}')
      if (revoked) {
        return { status: 403, body: JSON.stringify({ ok: false, code: 'DEVICE_UNBOUND', serverTime: nowMs }) }
      }
      if (req.url.endsWith('/api/v1/activate')) {
        return {
          status: 200,
          body: JSON.stringify({
            ok: true,
            lease: mint(body.appVersion, body.buildId, body.nonce, device, body.majorVersion),
            deviceToken: 'tok-secret-1',
            nonce: body.nonce,
            serverTime: nowMs
          })
        }
      }
      if (req.url.endsWith('/api/v1/verify')) {
        return {
          status: 200,
          body: JSON.stringify({
            ok: true,
            lease: mint(body.appVersion, body.buildId, body.nonce, device, body.majorVersion),
            nonce: body.nonce,
            serverTime: nowMs
          })
        }
      }
      return { status: 404, body: '{}' }
    }

    const svc = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport: makeTransport(),
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })

    const activated = await svc.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })
    expect(activated.granted).toBe(true)
    expect(activated.errorCode).toBeNull()

    // 71:59:59 offline -> STILL GRANTED.
    online = false
    nowMs += MAX_OFFLINE_LEASE_MS - 1000
    monoMs += MAX_OFFLINE_LEASE_MS - 1000
    expect(svc.isGranted()).toBe(true)

    // Exact 72:00:00 offline -> IMMEDIATELY LOCKED.
    nowMs += 1000
    monoMs += 1000
    expect(svc.isGranted()).toBe(false)
    expect(svc.getState().status).toBe('expired_offline')

    online = true
    const renewed = await svc.verifyNow(true)
    expect(renewed.granted).toBe(true)

    // Clock rollback by 10 minutes -> IMMEDIATELY LOCKED (clock_tampered).
    nowMs -= 10 * 60_000
    expect(svc.isGranted()).toBe(false)
    expect(svc.getState().errorCode).toBe('clock_tampered')
    nowMs += 10 * 60_000
    await svc.verifyNow(true)
    expect(svc.isGranted()).toBe(true)

    // Frozen wall clock but monotonic clock advances >= 72h -> IMMEDIATELY LOCKED.
    monoMs += MAX_OFFLINE_LEASE_MS
    expect(svc.isGranted()).toBe(false)
    svc.dispose()

    // Simulate patch update 0.33.14 -> 0.33.15 while OFFLINE: must start locked across offline restarts!
    online = false
    const updatedOffline = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.15',
      buildId: 'build-15',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport: makeTransport(),
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    await updatedOffline.initialize()
    expect(updatedOffline.isGranted()).toBe(false)
    expect(updatedOffline.getState().status).toBe('update_required')

    // Coming online verifies against server and unlocks 0.33.15 without re-entering code.
    online = true
    const afterUpdateVerify = await updatedOffline.verifyNow(true)
    expect(afterUpdateVerify.granted).toBe(true)

    // Revoked on server -> immediately invalidates local lease & token.
    revoked = true
    const afterRevoke = await updatedOffline.verifyNow(true)
    expect(afterRevoke.granted).toBe(false)
    expect(afterRevoke.status).toBe('revoked')
    expect(afterRevoke.hasStoredToken).toBe(false)
    updatedOffline.dispose()

    // Linux without OS keyring: signed offline lease STILL survives restart, token stays memory-only.
    revoked = false
    const linuxDir = makeTempDir('am-lic-linux-')
    const linuxSvc1 = new LicenseService({
      storageDir: linuxDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport: makeTransport(),
      cipher: memoryCipher(false),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const linuxAct = await linuxSvc1.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })
    expect(linuxAct.granted).toBe(true)
    expect(linuxAct.persistenceUnavailable).toBe(true)
    expect(existsSync(path.join(linuxDir, 'major-0.token.json'))).toBe(false)
    linuxSvc1.dispose()

    const linuxSvc2 = new LicenseService({
      storageDir: linuxDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport: makeTransport(),
      cipher: memoryCipher(false),
      getDeviceInfo: async() => device,
      now: () => nowMs + 60_000,
      monotonicNow: () => monoMs + 60_000
    })
    await linuxSvc2.initialize()
    expect(linuxSvc2.isGranted()).toBe(true)
    expect(linuxSvc2.getState().hasStoredToken).toBe(false)
    linuxSvc2.dispose()
  })

  it('keeps pre-init getState/isGranted read-only during delayed device lookup and merges pre-init update lock', async() => {
    const device = sampleDevice('pc-early-read')
    let online = true
    const fakeDiscovery = stubDiscovery(() => online)
    const transport = async(req: { url: string; body?: string }) => {
      if (!online) throw new Error('offline')
      const body = JSON.parse(req.body || '{}')
      return {
        status: 200,
        body: JSON.stringify({
          ok: true,
          lease: mint(body.appVersion, body.buildId, body.nonce, device, body.majorVersion),
          deviceToken: 'tok-early-1',
          nonce: body.nonce,
          serverTime: nowMs
        })
      }
    }

    const svc1 = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const act = await svc1.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })
    expect(act.granted).toBe(true)
    svc1.dispose()

    // Access checks can run before device lookup returns during an offline restart.
    online = false
    nowMs += 5 * 60_000
    monoMs += 5 * 60_000
    let resolveDevice!: (d: DeviceInfo) => void
    const delayedDevice = new Promise<DeviceInfo>(resolve => { resolveDevice = resolve })
    const svc2 = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: () => delayedDevice,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const initPromise = svc2.initialize()
    expect(svc2.getState().granted).toBe(false)
    expect(svc2.isGranted()).toBe(false)
    resolveDevice(device)
    await initPromise
    expect(svc2.getState().status).toBe('active')
    expect(svc2.isGranted()).toBe(true)
    svc2.dispose()

    // A signed lease can survive a restart even without an OS keyring.
    const noKeyringDir = makeTempDir('am-lic-nokeyring-early-')
    online = true
    const nk1 = new LicenseService({
      storageDir: noKeyringDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(false),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    expect((await nk1.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })).granted).toBe(true)
    nk1.dispose()

    online = false
    nowMs += 5 * 60_000
    monoMs += 5 * 60_000
    let resolveNkDevice!: (d: DeviceInfo) => void
    const nk2 = new LicenseService({
      storageDir: noKeyringDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(false),
      getDeviceInfo: () => new Promise<DeviceInfo>(resolve => { resolveNkDevice = resolve }),
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const nkInit = nk2.initialize()
    expect(nk2.getState().granted).toBe(false)
    expect(nk2.isGranted()).toBe(false)
    resolveNkDevice(device)
    await nkInit
    expect(nk2.getState().status).toBe('active')
    expect(nk2.isGranted()).toBe(true)
    expect(nk2.getState().persistenceUnavailable).toBe(true)
    nk2.dispose()

    // 4. Update signal arriving before/during initialize() merges lock-first and NEVER broadcasts granted=true.
    let resolveLockedDevice!: (d: DeviceInfo) => void
    const observedGrants: boolean[] = []
    const svc3 = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: () => new Promise<DeviceInfo>(resolve => { resolveLockedDevice = resolve }),
      now: () => nowMs,
      monotonicNow: () => monoMs,
      onChanged: snap => { observedGrants.push(snap.granted) }
    })
    const accessEvents: boolean[] = []
    svc3.onAccessChange(granted => { accessEvents.push(granted) })
    const init3 = svc3.initialize()
    svc3.markUpdatePendingReverify()
    resolveLockedDevice(device)
    await init3
    expect(svc3.getState().status).toBe('update_required')
    expect(svc3.isGranted()).toBe(false)
    expect(observedGrants).not.toContain(true)
    expect(accessEvents).toEqual([])
    svc3.dispose()

    // Initial --update-confirm lock also prevents any granted=true broadcast on first launch.
    const confirmDir = makeTempDir('am-lic-confirm-')
    online = true
    const c1 = new LicenseService({
      storageDir: confirmDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    expect((await c1.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })).granted).toBe(true)
    c1.dispose()

    online = false
    const confirmGrants: boolean[] = []
    const c2 = new LicenseService({
      storageDir: confirmDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      initialPendingReverify: true,
      now: () => nowMs,
      monotonicNow: () => monoMs,
      onChanged: snap => { confirmGrants.push(snap.granted) }
    })
    await c2.initialize()
    expect(c2.getState().status).toBe('update_required')
    expect(c2.isGranted()).toBe(false)
    expect(confirmGrants).not.toContain(true)
    c2.dispose()
  })

  it('restores conservative monotonic budget on offline restart and recovers cleanly after future clock correction', async() => {
    const device = sampleDevice('pc-clock')
    const HOUR = 60 * 60 * 1000
    let online = true
    let serverNowMs = nowMs
    const fakeDiscovery = stubDiscovery(() => online)
    const transport = async(req: { url: string; body?: string }) => {
      if (!online) throw new Error('offline')
      const body = JSON.parse(req.body || '{}')
      const payload: LeasePayload = {
        schema: LICENSE_LEASE_SCHEMA,
        jti: `jti-${serverNowMs}`,
        nonce: body.nonce,
        licenseId: 'lic-clock-1',
        emailHash: sha256Hex('donor@example.com'),
        emailMasked: 'd***r@example.com',
        majorVersion: body.majorVersion,
        appVersion: body.appVersion,
        buildId: body.buildId,
        deviceBindingId: 'bind-clock',
        deviceKeyHash: device.deviceKeyHash,
        maxDevices: 2,
        activeDevices: 1,
        issuedAt: serverNowMs,
        expiresAt: serverNowMs + MAX_OFFLINE_LEASE_MS
      }
      const lease: SignedLease = {
        payload,
        signature: sign(null, canonicalLeaseMessage(payload), leaseKeys.privateKey).toString('base64')
      }
      return {
        status: 200,
        body: JSON.stringify({
          ok: true,
          lease,
          deviceToken: 'tok-clock-1',
          nonce: body.nonce,
          serverTime: serverNowMs
        })
      }
    }

    // 1. Activate at hour 0, then advance to hour 71 and restart offline with frozen wall clock.
    const t0 = nowMs
    const svc1 = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(false),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    expect((await svc1.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })).granted).toBe(true)
    svc1.dispose()

    online = false
    nowMs = t0 + 71 * HOUR
    let restartMonoMs = 10_000
    const scheduledDelays: number[] = []
    const svc2 = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(false),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => restartMonoMs,
      schedule: (_cb, delayMs) => {
        scheduledDelays.push(delayMs)
        return 1 as unknown as ReturnType<typeof setTimeout>
      },
      clearScheduled: () => {}
    })
    await svc2.initialize()
    expect(svc2.isGranted()).toBe(true)
    expect(scheduledDelays[scheduledDelays.length - 1]).toBe(HOUR)

    // Wall clock remains frozen at hour 71 while monotonic advances 59m59s -> still active (71:59:59).
    restartMonoMs += HOUR - 1000
    expect(svc2.isGranted()).toBe(true)

    // Monotonic hits +1h (72:00:00 effective) even with wall clock frozen at hour 71 -> expired_offline!
    restartMonoMs += 1000
    expect(svc2.isGranted()).toBe(false)
    expect(svc2.getState().status).toBe('expired_offline')
    svc2.dispose()

    // 2. Future clock jump to hour 100 -> read state -> correct clock to hour 1.
    const clockDir = makeTempDir('am-lic-future-clock-')
    nowMs = t0
    serverNowMs = t0
    monoMs = 1000
    online = true
    const svc3 = new LicenseService({
      storageDir: clockDir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    expect((await svc3.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })).granted).toBe(true)

    // Mis-set system clock to hour 100 and read state -> records 100h high-water mark & expires.
    nowMs = t0 + 100 * HOUR
    expect(svc3.getState().status).toBe('expired_offline')
    expect(svc3.isGranted()).toBe(false)

    // Correct clock back to real hour 1 while OFFLINE -> must NOT self-renew locally.
    nowMs = t0 + HOUR
    serverNowMs = t0 + HOUR
    monoMs += HOUR
    online = false
    expect(svc3.isGranted()).toBe(false)
    const failedVerify = await svc3.verifyNow(true)
    expect(failedVerify.granted).toBe(false)
    expect(failedVerify.status).toBe('expired_offline')

    // Reconnect online at corrected hour 1 -> fresh server-signed lease re-establishes trusted baseline.
    online = true
    const recovered = await svc3.verifyNow(true)
    expect(recovered.granted).toBe(true)
    expect(recovered.status).toBe('active')
    expect(svc3.isGranted()).toBe(true)
    svc3.dispose()
  })

  it('does not revoke active access during manual/background verify or failed activate, and reschedules expiry timer', async() => {
    const device = sampleDevice('pc-reverify')
    let mode: 'ok' | 'network_error' | 'config_missing' | 'bad_json' | 'revoked' = 'ok'
    const fakeDiscovery = stubDiscovery(() => mode !== 'config_missing')
    const transport = async(req: { url: string; body?: string }) => {
      if (mode === 'network_error') throw new Error('network failed')
      if (mode === 'bad_json') return { status: 200, body: 'not-json' }
      if (mode === 'revoked') {
        return { status: 403, body: JSON.stringify({ ok: false, code: 'DEVICE_UNBOUND', serverTime: nowMs }) }
      }
      const body = JSON.parse(req.body || '{}')
      return {
        status: 200,
        body: JSON.stringify({
          ok: true,
          lease: mint(body.appVersion, body.buildId, body.nonce, device, body.majorVersion),
          deviceToken: 'tok-reverify-1',
          nonce: body.nonce,
          serverTime: nowMs
        })
      }
    }

    let timerHandleSeq = 0
    let activeTimer: { id: number; cb: () => void; delayMs: number } | null = null
    const svc = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs,
      schedule: (cb, delayMs) => {
        const id = ++timerHandleSeq
        activeTimer = { id, cb, delayMs }
        return id as unknown as ReturnType<typeof setTimeout>
      },
      clearScheduled: handle => {
        if (activeTimer?.id === (handle as unknown as number)) activeTimer = null
      }
    })

    const changes: boolean[] = []
    svc.onAccessChange(granted => { changes.push(granted) })

    expect((await svc.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })).granted).toBe(true)
    expect(changes).toEqual([true])
    changes.length = 0

    // Manual verify succeeding must NEVER emit false -> true.
    const verified = await svc.verifyNow(true)
    expect(verified.granted).toBe(true)
    expect(verified.verifying).toBe(false)
    expect(changes).toEqual([])

    // Manual verify encountering network failure must NEVER emit false -> true.
    mode = 'network_error'
    const failedNet = await svc.verifyNow(true)
    expect(failedNet.granted).toBe(true)
    expect(changes).toEqual([])

    // activate() failing on config, network, or parse error keeps access active AND reschedules expiry timer.
    for (const errMode of ['config_missing', 'network_error', 'bad_json'] as const) {
      mode = errMode
      activeTimer = null
      const res = await svc.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })
      expect(res.granted).toBe(true)
      expect(changes).toEqual([])
      expect(activeTimer).not.toBeNull()
    }

    // Explicit revocation disables access exactly ONCE.
    mode = 'revoked'
    const revoked = await svc.verifyNow(true)
    expect(revoked.granted).toBe(false)
    expect(revoked.status).toBe('revoked')
    expect(changes).toEqual([false])

    // Re-activate then let 72h expire -> disables access exactly ONCE.
    mode = 'ok'
    changes.length = 0
    expect((await svc.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })).granted).toBe(true)
    expect(changes).toEqual([true])
    changes.length = 0
    nowMs += MAX_OFFLINE_LEASE_MS
    monoMs += MAX_OFFLINE_LEASE_MS
    expect(svc.isGranted()).toBe(false)
    expect(svc.getState().status).toBe('expired_offline')
    expect(changes).toEqual([false])
    svc.dispose()
  })

  it('performs one asynchronous startup verification even with a 1-hour-old lease without blocking offline work or duplicating calls', async() => {
    const device = sampleDevice('pc-startup')
    const HOUR = 60 * 60 * 1000
    let online = true
    let revoked = false
    let verifyCalls = 0
    let releaseVerify: (() => void) | null = null
    const fakeDiscovery = stubDiscovery(() => online)
    const transport = async(req: { url: string; body?: string }) => {
      if (!online) throw new Error('offline')
      const body = JSON.parse(req.body || '{}')
      if (req.url.endsWith('/api/v1/verify')) {
        verifyCalls++
        if (releaseVerify) {
          await new Promise<void>(resolve => {
            const done = releaseVerify
            releaseVerify = null
            done?.()
            setTimeout(resolve, 10)
          })
        }
        if (revoked) {
          return { status: 403, body: JSON.stringify({ ok: false, code: 'LICENSE_DISABLED', serverTime: nowMs }) }
        }
      }
      return {
        status: 200,
        body: JSON.stringify({
          ok: true,
          lease: mint(body.appVersion, body.buildId, body.nonce, device, body.majorVersion),
          deviceToken: 'tok-startup-1',
          nonce: body.nonce,
          serverTime: nowMs
        })
      }
    }

    const svc1 = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const initial = await svc1.activate({ email: 'donor@example.com', code: 'AM0-TEST-CODE-1234-5678' })
    expect(initial.granted).toBe(true)
    const originalExpiresAt = initial.expiresAt
    svc1.dispose()

    // 1. Restart 1 hour later OFFLINE: keeps offline access without resetting expiry deadline.
    nowMs += HOUR
    monoMs += HOUR
    online = false
    const offlineRestart = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const offlineChanges: boolean[] = []
    offlineRestart.onAccessChange(g => { offlineChanges.push(g) })
    await offlineRestart.checkIfDue()
    expect(offlineRestart.isGranted()).toBe(true)
    expect(offlineRestart.getState().expiresAt).toBe(originalExpiresAt)
    expect(offlineChanges).toEqual([true])
    offlineRestart.dispose()

    // 2. Restart 1 hour later ONLINE when server disabled license: concurrent multi-window checkIfDue()
    // sends exactly 1 verify request (not short-circuited by 12h refresh) and revokes immediately.
    online = true
    revoked = true
    verifyCalls = 0
    releaseVerify = () => {}
    const revokedRestart = new LicenseService({
      storageDir: dir,
      appVersion: '0.33.14',
      buildId: 'build-14',
      leasePublicKeyPem: leasePubPem,
      discovery: fakeDiscovery,
      transport,
      cipher: memoryCipher(true),
      getDeviceInfo: async() => device,
      now: () => nowMs,
      monotonicNow: () => monoMs
    })
    const revokedChanges: boolean[] = []
    revokedRestart.onAccessChange(g => { revokedChanges.push(g) })
    await Promise.all([revokedRestart.checkIfDue(), revokedRestart.checkIfDue(), revokedRestart.checkIfDue()])
    expect(verifyCalls).toBe(1)
    expect(revokedRestart.isGranted()).toBe(false)
    expect(revokedRestart.getState().status).toBe('revoked')
    expect(revokedChanges).toEqual([true, false])
    revokedRestart.dispose()
  })

  it.each(['direct TLS', 'proxy CONNECT', 'proxied TLS'])('aborts a stalled %s handshake', async stage => {
    const server = createServer(socket => {
      if (stage === 'proxied TLS') {
        socket.once('data', () => socket.write('HTTP/1.1 200 Connection Established\r\n\r\n'))
      }
      socket.resume()
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as AddressInfo).port
    try {
      const proxy = stage === 'direct TLS' ? 'DIRECT' : `PROXY 127.0.0.1:${port}`
      const transport = createPinnedHttpsTransport(createTestTlsAuthority([127, 0, 0, 1]).caPem, async() => proxy)
      await expect(transport({
        method: 'GET', url: `https://127.0.0.1:${port}/api/v1/health`,
        timeoutMs: 6000, signal: AbortSignal.timeout(150)
      })).rejects.toMatchObject({ code: 'ABORT_ERR' })
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  })

  it('validates real pinned HTTPS chain and rejects untrusted CA certificates', async() => {
    const trusted = createTestTlsAuthority([127, 0, 0, 1])
    const rogue = createTestTlsAuthority([127, 0, 0, 1])
    const server = https.createServer(
      { cert: rogue.leafCertPem, key: rogue.leafKeyPem, minVersion: 'TLSv1.2' },
      (_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: true, service: 'autumnmark-license' }))
      }
    )
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as AddressInfo).port
    try {
      const pinnedToTrusted = createPinnedHttpsTransport(trusted.caPem)
      await expect(pinnedToTrusted({ method: 'GET', url: `https://127.0.0.1:${port}/api/v1/health` })).rejects.toThrow()

      const pinnedToRogue = createPinnedHttpsTransport(rogue.caPem)
      const ok = await pinnedToRogue({ method: 'GET', url: `https://127.0.0.1:${port}/api/v1/health` })
      expect(ok.status).toBe(200)
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  })

  it('round-trips live with the real standalone Go server binary', async(ctx) => {
    const goDir = process.env.AUTUMNMARK_LICENSE_SERVER_DIR
      ? path.resolve(process.env.AUTUMNMARK_LICENSE_SERVER_DIR)
      : path.resolve(__dirname, '../../../../../..', 'autumnmark-server')
    const binExt = process.platform === 'win32' ? '.exe' : ''
    const ctlBin = path.join(goDir, 'bin', `am-license-ctl${binExt}`)
    const srvBin = path.join(goDir, 'bin', `am-license-server${binExt}`)
    const hasGoBinaries = existsSync(ctlBin) && existsSync(srvBin)
    if (!hasGoBinaries) {
      if (process.env.AUTUMNMARK_REQUIRE_GO_LICENSE_IT === '1') {
        throw new Error(`Required Go license server binaries missing under ${path.join(goDir, 'bin')} (${ctlBin}, ${srvBin})`)
      }
      ctx.skip()
      return
    }

    const work = makeTempDir('am-go-live-')
    const caDir = path.join(work, 'ca')
    const tlsDir = path.join(work, 'tls')
    const dbPath = path.join(work, 'licenses.db')
    const cfgPath = path.join(work, 'license-server.json')

    execFileSync(ctlBin, ['init-ca', '--out', caDir])
    execFileSync(ctlBin, ['issue-cert', '--ca-dir', caDir, '--ip', '127.0.0.1', '--out', tlsDir])
    execFileSync(ctlBin, ['init-admin', '--db', dbPath, '--username', 'admin', '--password-stdin'], {
      input: 'GoIntegrationPass!2027\n'
    })

    const port = 17888 + Math.floor(Math.random() * 1000)
    execFileSync(ctlBin, [
      'sign-config', '--ca-dir', caDir, '--endpoint', `https://127.0.0.1:${port}`,
      '--version', '1', '--allow-loopback', '--out', cfgPath
    ])

    const child = spawn(srvBin, [
      '--addr', `127.0.0.1:${port}`,
      '--db', dbPath,
      '--tls-cert', path.join(tlsDir, 'server.crt.pem'),
      '--tls-key', path.join(tlsDir, 'server.key.pem'),
      '--lease-key', path.join(caDir, 'server-runtime', 'lease-sign.key.pem')
    ], { stdio: 'ignore' })

    try {
      const caPem = readFileSync(path.join(caDir, 'public', 'root-ca.crt.pem'), 'utf8')
      const cfgPubPem = readFileSync(path.join(caDir, 'public', 'config-sign.pub.pem'), 'utf8')
      const leasePubPemGo = readFileSync(path.join(caDir, 'public', 'lease-sign.pub.pem'), 'utf8')
      const signedCfgRaw = readFileSync(cfgPath, 'utf8')
      const transport = createPinnedHttpsTransport(caPem)

      // Wait for Go HTTPS server readiness.
      let ready = false
      for (let i = 0; i < 40; i++) {
        try {
          const h = await transport({ method: 'GET', url: `https://127.0.0.1:${port}/api/v1/health`, timeoutMs: 1000 })
          if (h.status === 200) {
            ready = true
            break
          }
        } catch {
          await new Promise(r => setTimeout(r, 100))
        }
      }
      expect(ready).toBe(true)

      // Login as admin and issue a real major=0 license code via single-port HTTPS.
      const loginRes = await new Promise<{ cookie: string; csrf: string }>((resolve, reject) => {
        const body = JSON.stringify({ username: 'admin', password: 'GoIntegrationPass!2027' })
        const req = https.request({
          hostname: '127.0.0.1', port, path: '/admin/api/login', method: 'POST',
          ca: [caPem], rejectUnauthorized: true,
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
        }, res => {
          const chunks: Buffer[] = []
          res.on('data', (c: Buffer) => chunks.push(c))
          res.on('end', () => {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { csrfToken: string }
            const cookie = (res.headers['set-cookie']?.[0] ?? '').split(';')[0]
            resolve({ cookie, csrf: parsed.csrfToken })
          })
        })
        req.on('error', reject)
        req.write(body)
        req.end()
      })

      const createdCode = await new Promise<string>((resolve, reject) => {
        const body = JSON.stringify({ email: 'real@example.com', majorVersion: 0, maxDevices: 2 })
        const req = https.request({
          hostname: '127.0.0.1', port, path: '/admin/api/licenses', method: 'POST',
          ca: [caPem], rejectUnauthorized: true,
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
            Cookie: loginRes.cookie,
            'X-CSRF-Token': loginRes.csrf
          }
        }, res => {
          const chunks: Buffer[] = []
          res.on('data', (c: Buffer) => chunks.push(c))
          res.on('end', () => {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { license: { code: string } }
            resolve(parsed.license.code)
          })
        })
        req.on('error', reject)
        req.write(body)
        req.end()
      })

      // Now run Desktop EndpointDiscovery + LicenseService directly against the Go server!
      const discovery = new EndpointDiscovery({
        cachePath: path.join(work, 'endpoint-cache.json'),
        configPublicKeyPem: cfgPubPem,
        allowLoopback: true,
        notifyOverrideUrl: 'http://mock-notify/license-server.json',
        fetchSource: async() => new Response(signedCfgRaw, { status: 200, headers: { 'content-type': 'application/json' } }),
        transport
      })
      const device = sampleDevice('go-e2e-pc')
      const desktopSvc = new LicenseService({
        storageDir: path.join(work, 'client-state'),
        appVersion: '0.33.14',
        buildId: 'go-build-14',
        leasePublicKeyPem: leasePubPemGo,
        discovery,
        transport,
        cipher: memoryCipher(true),
        getDeviceInfo: async() => device
      })
      const snap = await desktopSvc.activate({ email: 'real@example.com', code: createdCode })
      expect(snap.granted).toBe(true)
      expect(snap.maxDevices).toBe(2)
      expect(snap.activeDevices).toBe(1)

      const verified = await desktopSvc.verifyNow(true)
      expect(verified.granted).toBe(true)
      desktopSvc.dispose()
    } finally {
      const exited = new Promise<void>(resolve => {
        if (child.exitCode !== null || child.killed) return resolve()
        child.once('exit', () => resolve())
      })
      child.kill()
      await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 3000))])
    }
  })
})
