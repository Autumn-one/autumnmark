// Electron builds inline the kernel in the main and worker bundles. Standalone tools use TypeScript.
declare const AM3_RANGE_WASM: string
const binary = typeof AM3_RANGE_WASM === 'string' ? AM3_RANGE_WASM : ''
const maxRecordBytes = 6 * 768 * 1024

interface Kernel {
  memory: WebAssembly.Memory
  range(input: number, length: number, output: number, capacity: number, model: number, short: boolean, decode: boolean): number
}

let kernel: Kernel | undefined
let model = 0

export function canUseRangeWasm(length: number, size: number): boolean {
  // Historical oversized records and untrusted high expansion ratios need the paged decoder.
  return !!binary && length <= maxRecordBytes && size <= maxRecordBytes && size <= Math.max(256 * 1024, length * 8)
}

export function rangeWasm(input: Buffer, short: boolean, decode: boolean, size: number): Buffer | undefined {
  if (!kernel) {
    const module = new WebAssembly.Module(Buffer.from(binary, 'base64'))
    kernel = new WebAssembly.Instance(module).exports as unknown as Kernel
    // Allocate above the module's static data and stack. Each worker owns its instance.
    model = kernel.memory.buffer.byteLength
  }
  const { memory, range } = kernel
  const source = model + (short ? 1 << 17 : 1 << 19) * Uint32Array.BYTES_PER_ELEMENT
  const destination = source + input.length
  const needed = destination + size - memory.buffer.byteLength
  if (needed > 0) memory.grow(Math.ceil(needed / 65536))
  new Uint8Array(memory.buffer, source, input.length).set(input)
  const written = range(source, input.length, destination, size, model, short, decode)
  if (written === -2) throw new Error('Truncated compact image range stream')
  if (written < 0 || (decode && written !== size)) throw new Error('Invalid compact image range stream')
  if (written === 0) return
  // A subsequent record may overwrite or grow the same memory.
  return Buffer.from(new Uint8Array(memory.buffer, destination, written))
}
