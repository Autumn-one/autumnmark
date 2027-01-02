import path from 'node:path'
import { existsSync } from 'node:fs'
import { app } from 'electron'
import type { LibraryHandle } from 'koffi'

function libraryPath(): string {
  return path.join(app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..'), 'autumnmark_glass.dll')
}

export function hasGlassEngine(): boolean {
  return process.platform === 'win32' && process.arch === 'x64' && existsSync(libraryPath())
}

export interface HostBackdrop {
  attach: (handle: bigint) => number
  frost?: (handle: bigint, strength: number) => number
  detach: (handle: bigint) => number
  reset: (shutdown: boolean) => number
}

let library: Promise<LibraryHandle> | undefined

function openLibrary() {
  library ??= import('koffi').then(({ load }) => load(libraryPath()))
  return library
}

// A DLL from an earlier local build can still render glass with fixed blur.
function optionalExport(dll: LibraryHandle, signature: string) {
  try {
    return dll.func(signature)
  } catch {
    return undefined
  }
}

export async function loadHostBackdrop(): Promise<HostBackdrop> {
  const dll = await openLibrary()
  return {
    attach: dll.func('int host_attach(intptr_t hwnd)'),
    frost: optionalExport(dll, 'int host_frost(intptr_t hwnd, uint32_t frost)'),
    detach: dll.func('int host_detach(intptr_t hwnd)'),
    reset: dll.func('int host_reset(bool shutdown)')
  }
}

export interface GlassEngine {
  attach: (handle: bigint, dark: boolean) => number
  refresh: (handle: bigint, dark: boolean) => number
  detach: (handle: bigint) => number
  state: (handle: bigint) => number
  adjustableFrost: boolean
  look: (refraction: number, frost: number) => number
}

function bindLook(dll: LibraryHandle): Pick<GlassEngine, 'look' | 'adjustableFrost'> {
  const look = optionalExport(dll, 'int glass_look_with_frost(uint32_t refraction, uint32_t frost)')
  if (look) return { adjustableFrost: true, look }
  const legacyLook = dll.func('int glass_look(uint32_t refraction)')
  return { adjustableFrost: false, look: strength => legacyLook(strength) }
}

export async function loadGlassEngine(): Promise<GlassEngine> {
  const dll = await openLibrary()
  return {
    attach: dll.func('int glass_attach(intptr_t hwnd, bool dark)'),
    refresh: dll.func('int glass_refresh(intptr_t hwnd, bool dark)'),
    detach: dll.func('int glass_detach(intptr_t hwnd)'),
    state: dll.func('int glass_state(intptr_t hwnd)'),
    ...bindLook(dll)
  }
}
