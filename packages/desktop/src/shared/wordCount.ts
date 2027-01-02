import type { FileWordCount } from './types/files'

declare const WORD_COUNT_WASM: string
const binary = typeof WORD_COUNT_WASM === 'string' ? WORD_COUNT_WASM : ''
export const wordCounterBuilt = !!binary
export const smallTextLimit = 256 * 1024

type Kernel = {
  memory: WebAssembly.Memory
  input(): number
  slot(): number
  summary_size(): number
  reset(): void
  feed(length: number, encoding: number, normalize: boolean): number
  merge(): void
  result(): number
}

let compiled: WebAssembly.Module | undefined

export function createWordCounter(normalize: boolean) {
  if (!binary) throw new Error('Missing Rust word counter')
  compiled ??= new WebAssembly.Module(Uint8Array.from(atob(binary), c => c.charCodeAt(0)))
  const kernel = new WebAssembly.Instance(compiled).exports as unknown as Kernel
  const input = new Uint8Array(kernel.memory.buffer, kernel.input(), 1024 * 1024)
  const summary = new Uint8Array(kernel.memory.buffer, kernel.slot(), kernel.summary_size())
  const encoder = new TextEncoder()

  function feed(length: number, encoding: 'utf8' | 'utf16le' | 'utf16be' = 'utf8') {
    const ok = kernel.feed(length, encoding === 'utf8' ? 0 : encoding === 'utf16le' ? 1 : 2, normalize)
    if (!ok) throw new Error('Invalid text in word count')
  }

  return {
    reset: kernel.reset, input, feed, summary, merge: kernel.merge,
    text(value: string) {
      for (let offset = 0; offset < value.length;) {
        const { read, written } = encoder.encodeInto(value.slice(offset), input)
        feed(written)
        offset += read
      }
    },
    finish(): FileWordCount {
      kernel.merge()
      const [word, character, paragraph, all] = Array.from(new BigUint64Array(kernel.memory.buffer, kernel.result(), 4), Number)
      if (!Number.isSafeInteger(all)) throw new Error('Word count exceeds supported precision')
      return { word, character, paragraph, all }
    }
  }
}
