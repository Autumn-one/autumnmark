import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { sync as writeAtomic } from 'write-file-atomic'
import { LICENSE_FP_VERSION, type DeviceAnchors, type DeviceAux, type DeviceInfo } from '@shared/license'
import { hmacAnchor, sha256Hex } from './crypto'

const execFileAsync = promisify(execFile)

const PLACEHOLDER_VALUES = new Set([
  '',
  'none',
  'n/a',
  'na',
  'null',
  'unknown',
  'not specified',
  'not available',
  'default string',
  'system serial number',
  'base board serial number',
  'chassis serial number',
  'to be filled by o.e.m.',
  'to be filled by oem',
  '00000000-0000-0000-0000-000000000000',
  'ffffffff-ffff-ffff-ffff-ffffffffffff'
])

export function sanitizeHardwareValue(raw: string | null | undefined): string {
  if (!raw) return ''
  const cleaned = raw.trim().replace(/\s+/g, ' ')
  const lower = cleaned.toLowerCase()
  if (PLACEHOLDER_VALUES.has(lower)) return ''
  if (/^[0f\-\s]+$/i.test(cleaned)) return ''
  if (cleaned.length < 4) return ''
  return cleaned
}

function formatSmbiosUuid(bytes: Buffer): string {
  if (bytes.length !== 16) return ''
  const hex = (start: number, end: number, reverse = false): string => {
    const slice = bytes.subarray(start, end)
    const ordered = reverse ? Buffer.from(slice).reverse() : slice
    return ordered.toString('hex')
  }
  const uuid = [
    hex(0, 4, true),
    hex(4, 6, true),
    hex(6, 8, true),
    hex(8, 10, false),
    hex(10, 16, false)
  ].join('-')
  return sanitizeHardwareValue(uuid)
}

export interface SmbiosFields {
  systemUuid: string
  boardSerial: string
  boardModel: string
  cpuModel: string
}

/** Parses Windows RawSMBIOSData (Type 1 System UUID, Type 2 BaseBoard, Type 4 CPU). */
export function parseRawSmbiosTable(buf: Buffer): SmbiosFields {
  const result: SmbiosFields = { systemUuid: '', boardSerial: '', boardModel: '', cpuModel: '' }
  if (buf.length < 12) return result
  const tableLength = buf.readUInt32LE(4)
  const end = Math.min(buf.length, 8 + tableLength)
  let offset = 8

  while (offset + 4 <= end) {
    const type = buf[offset]
    const len = buf[offset + 1]
    if (len < 4 || offset + len > end) break
    const structStart = offset
    const stringsStart = offset + len
    const strings: string[] = []
    let cursor = stringsStart
    while (cursor < end) {
      if (buf[cursor] === 0) {
        if (cursor === stringsStart && cursor + 1 < end && buf[cursor + 1] === 0) {
          cursor += 2
          break
        }
        cursor++
        break
      }
      const zero = buf.indexOf(0, cursor)
      if (zero < 0 || zero >= end) {
        cursor = end
        break
      }
      strings.push(buf.subarray(cursor, zero).toString('latin1').trim())
      cursor = zero + 1
      if (cursor < end && buf[cursor] === 0) {
        cursor++
        break
      }
    }
    const strAt = (fieldOffset: number): string => {
      if (fieldOffset >= len) return ''
      const idx = buf[structStart + fieldOffset]
      return idx > 0 && idx <= strings.length ? strings[idx - 1] : ''
    }

    if (type === 1 && len >= 24 && !result.systemUuid) {
      result.systemUuid = formatSmbiosUuid(buf.subarray(structStart + 8, structStart + 24))
    } else if (type === 2) {
      const serial = sanitizeHardwareValue(strAt(7))
      if (serial && !result.boardSerial) result.boardSerial = serial
      const mfg = sanitizeHardwareValue(strAt(4))
      const prod = sanitizeHardwareValue(strAt(5))
      const combined = [mfg, prod].filter(Boolean).join(' / ')
      if (combined && !result.boardModel) result.boardModel = combined.slice(0, 140)
    } else if (type === 4 && !result.cpuModel) {
      const cpu = sanitizeHardwareValue(strAt(16))
      if (cpu) result.cpuModel = cpu.slice(0, 140)
    } else if (type === 127) {
      break
    }

    offset = cursor
  }
  return result
}

async function readWindowsSmbiosViaKoffi(): Promise<SmbiosFields | null> {
  try {
    const koffi = await import('koffi')
    const kernel32 = koffi.load('kernel32.dll')
    const getFirmware = kernel32.func('uint32 __stdcall GetSystemFirmwareTable(uint32, uint32, uint8*, uint32)')
    const RSMB = 0x52534d42
    const needed: number = getFirmware(RSMB, 0, null, 0)
    if (!needed || needed > 2 * 1024 * 1024) return null
    const buffer = Buffer.alloc(needed)
    const written: number = getFirmware(RSMB, 0, buffer, needed)
    if (written < 12) return null
    return parseRawSmbiosTable(buffer.subarray(0, written))
  } catch {
    return null
  }
}

async function readWindowsViaCim(): Promise<SmbiosFields> {
  const script = [
    '$p = Get-CimInstance -ClassName Win32_ComputerSystemProduct -ErrorAction SilentlyContinue | Select-Object -First 1 UUID',
    '$b = Get-CimInstance -ClassName Win32_BaseBoard -ErrorAction SilentlyContinue | Select-Object -First 1 Manufacturer,Product,SerialNumber',
    '$c = Get-CimInstance -ClassName Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1 Name',
    '[PSCustomObject]@{ uuid=$p.UUID; boardMfg=$b.Manufacturer; boardProd=$b.Product; boardSerial=$b.SerialNumber; cpu=$c.Name } | ConvertTo-Json -Compress'
  ].join('; ')
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 4500, windowsHide: true }
    )
    const parsed = JSON.parse(stdout.trim()) as Record<string, string | undefined>
    const boardModel = [sanitizeHardwareValue(parsed.boardMfg), sanitizeHardwareValue(parsed.boardProd)]
      .filter(Boolean).join(' / ').slice(0, 140)
    return {
      systemUuid: sanitizeHardwareValue(parsed.uuid),
      boardSerial: sanitizeHardwareValue(parsed.boardSerial),
      boardModel,
      cpuModel: sanitizeHardwareValue(parsed.cpu).slice(0, 140)
    }
  } catch {
    return { systemUuid: '', boardSerial: '', boardModel: '', cpuModel: '' }
  }
}

async function collectWindowsAnchors(): Promise<{ anchors: DeviceAnchors; aux: DeviceAux }> {
  let info = await readWindowsSmbiosViaKoffi()
  if (!info || (!info.systemUuid && !info.boardSerial)) {
    const fallback = await readWindowsViaCim()
    info = {
      systemUuid: info?.systemUuid || fallback.systemUuid,
      boardSerial: info?.boardSerial || fallback.boardSerial,
      boardModel: info?.boardModel || fallback.boardModel,
      cpuModel: info?.cpuModel || fallback.cpuModel
    }
  }
  const anchors: DeviceAnchors = {}
  if (info.systemUuid) anchors.winSysUuid = hmacAnchor('winSysUuid', info.systemUuid.toLowerCase())
  if (info.boardSerial) anchors.winBoardSerial = hmacAnchor('winBoardSerial', info.boardSerial.toLowerCase())
  return {
    anchors,
    aux: {
      boardModel: info.boardModel || undefined,
      cpuModel: info.cpuModel || os.cpus()[0]?.model?.slice(0, 140) || undefined,
      hostname: os.hostname().slice(0, 120)
    }
  }
}

async function collectMacAnchors(): Promise<{ anchors: DeviceAnchors; aux: DeviceAux }> {
  const anchors: DeviceAnchors = {}
  let boardModel = ''
  try {
    const { stdout } = await execFileAsync('/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { timeout: 4000 })
    const uuidMatch = /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(stdout)
    const serialMatch = /"IOPlatformSerialNumber"\s*=\s*"([^"]+)"/.exec(stdout)
    const modelMatch = /"model"\s*=\s*<"([^"]+)">/.exec(stdout)
    const uuid = sanitizeHardwareValue(uuidMatch?.[1])
    const serial = sanitizeHardwareValue(serialMatch?.[1])
    if (uuid) anchors.macPlatformUuid = hmacAnchor('macPlatformUuid', uuid.toLowerCase())
    if (serial) anchors.macPlatformSerial = hmacAnchor('macPlatformSerial', serial.toLowerCase())
    boardModel = sanitizeHardwareValue(modelMatch?.[1]).slice(0, 140)
  } catch {
    // Falls back to degraded install ID below if ioreg is unavailable.
  }
  return {
    anchors,
    aux: {
      boardModel: boardModel || undefined,
      cpuModel: os.cpus()[0]?.model?.slice(0, 140) || undefined,
      hostname: os.hostname().slice(0, 120)
    }
  }
}

function readSmallText(filePath: string): string {
  try {
    return readFileSync(filePath, 'utf8').trim()
  } catch {
    return ''
  }
}

function collectLinuxAnchors(): { anchors: DeviceAnchors; aux: DeviceAux } {
  const anchors: DeviceAnchors = {}
  // Only read non-root accessible sources so elevated/non-elevated launches never drift.
  const rawMachineId = readSmallText('/etc/machine-id') || readSmallText('/var/lib/dbus/machine-id')
  if (/^[0-9a-f]{32}$/i.test(rawMachineId) && !/^0+$/.test(rawMachineId)) {
    anchors.linuxMachineId = hmacAnchor('linuxMachineId', rawMachineId.toLowerCase())
  }
  const boardVendor = sanitizeHardwareValue(readSmallText('/sys/class/dmi/id/board_vendor'))
  const boardName = sanitizeHardwareValue(readSmallText('/sys/class/dmi/id/board_name'))
  const productName = sanitizeHardwareValue(readSmallText('/sys/class/dmi/id/product_name'))
  const boardModel = [boardVendor, boardName || productName].filter(Boolean).join(' / ').slice(0, 140)
  return {
    anchors,
    aux: {
      boardModel: boardModel || undefined,
      cpuModel: os.cpus()[0]?.model?.slice(0, 140) || undefined,
      hostname: os.hostname().slice(0, 120)
    }
  }
}

function loadOrCreateInstallId(userDataPath: string): string {
  const file = path.join(userDataPath, 'license-v1', 'install-id.json')
  try {
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as { installId?: string }
      if (typeof parsed.installId === 'string' && /^[0-9a-f]{64}$/.test(parsed.installId)) {
        return parsed.installId
      }
    }
  } catch {
    // Regenerate below if unreadable.
  }
  const fresh = randomBytes(32).toString('hex')
  try {
    mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
    writeAtomic(file, JSON.stringify({ version: 1, installId: fresh }), { mode: 0o600 })
  } catch {
    // Even if read-only, keep the generated ID for the current session.
  }
  return fresh
}

export function computeDeviceKeyHash(platform: string, anchors: DeviceAnchors): string {
  const pairs: string[] = []
  for (const key of ['winSysUuid', 'winBoardSerial', 'macPlatformUuid', 'macPlatformSerial', 'linuxMachineId'] as const) {
    const val = anchors[key]
    if (val) pairs.push(`${key}=${val}`)
  }
  if (!pairs.length && anchors.installId) {
    pairs.push(`installId=${anchors.installId}`)
  }
  pairs.sort()
  return sha256Hex(`autumnmark:device-key:v1:${platform}:${pairs.join('&')}`)
}

export async function collectDeviceInfo(userDataPath: string): Promise<DeviceInfo> {
  const platform: DeviceInfo['platform'] =
    process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
  const arch: DeviceInfo['arch'] =
    process.arch === 'arm64' ? 'arm64' : process.arch === 'ia32' ? 'ia32' : 'x64'

  const collected = platform === 'win32'
    ? await collectWindowsAnchors()
    : platform === 'darwin'
      ? await collectMacAnchors()
      : collectLinuxAnchors()

  const hasStrong = Object.values(collected.anchors).some(Boolean)
  let degraded = false
  if (!hasStrong) {
    degraded = true
    collected.anchors.installId = hmacAnchor('installId', loadOrCreateInstallId(userDataPath))
  }

  return {
    platform,
    arch,
    fpVersion: LICENSE_FP_VERSION,
    deviceKeyHash: computeDeviceKeyHash(platform, collected.anchors),
    anchors: collected.anchors,
    aux: collected.aux,
    degraded
  }
}
