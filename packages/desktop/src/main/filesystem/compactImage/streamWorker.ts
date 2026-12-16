/// <reference types="electron-vite/node" />
import { on } from 'node:events'
import { MessageChannel, type MessagePort, type Worker } from 'node:worker_threads'
import type { DecodedImage } from './record'
import { InvalidCompactImage } from './codec'

type Input = string | Uint8Array
type Output = string | { mime: string; bytes: Uint8Array }
export type StreamJob = { port: MessagePort; mime?: string }
export type Request = 'pull' | 'done' | { output: Output } | { error: string; invalidImage: boolean }
export type Reply = 'continue' | 'end' | { input: Input }

let worker: Worker | undefined

async function getWorker(): Promise<Worker> {
  if (worker) return worker
  const { default: create } = await import('./streamWorkerEntry?nodeWorker')
  if (worker) return worker
  const created = create({})
  function clear() {
    if (worker === created) worker = undefined
  }
  created.once('exit', clear)
  created.once('error', clear)
  created.unref()
  worker = created
  return created
}

// A view can retain a multi-gigabyte backing buffer. Give structured clone
// only the input requested on this turn, leaving the caller's buffer intact.
async function* slices(input: AsyncIterable<Input>) {
  const size = 256 * 1024
  for await (const chunk of input) {
    for (let pos = 0; pos < chunk.length; pos += size) {
      if (typeof chunk === 'string') yield chunk.slice(pos, pos + size)
      else yield Uint8Array.from(chunk.subarray(pos, pos + size))
    }
  }
}

// One port per image isolates concurrent jobs on the same worker. The next output
// is requested only when the consumer resumes the generator.
async function* run(input: AsyncIterable<Input>, mime?: string): AsyncGenerator<Output> {
  const current = await getWorker()
  const { port1, port2 } = new MessageChannel()
  const source = slices(input)
  try {
    const job: StreamJob = { port: port2, mime }
    current.postMessage(job, [port2])
    for await (const [message] of on(port1, 'message', { close: ['close'] })) {
      const request: Request = message
      if (request === 'done') return
      if (request === 'pull') {
        const step = await source.next()
        if (step.done) port1.postMessage('end')
        else if (typeof step.value === 'string') port1.postMessage({ input: step.value })
        else port1.postMessage({ input: step.value }, [step.value.buffer])
      } else if ('error' in request) {
        if (request.invalidImage) throw new InvalidCompactImage(request.error)
        throw new Error(request.error)
      } else {
        yield request.output
        port1.postMessage('continue')
      }
    }
    throw new Error('Compact image worker closed before completing the stream')
  } finally {
    port1.close()
    await source.return(undefined)
  }
}

export async function* encodeInWorker(input: AsyncIterable<Uint8Array>, mime: string): AsyncGenerator<string> {
  if (!process.versions.electron) {
    const { encodeCompactImageStream } = await import('./codec')
    yield* encodeCompactImageStream(input, mime)
    return
  }
  for await (const part of run(input, mime)) {
    if (typeof part !== 'string') throw new Error('Expected compact image text')
    yield part
  }
}

export async function* decodeInWorker(input: AsyncIterable<string>): AsyncGenerator<DecodedImage> {
  if (!process.versions.electron) {
    const { decodeCompactImageStream } = await import('./codec')
    yield* decodeCompactImageStream(input)
    return
  }
  for await (const part of run(input)) {
    if (typeof part === 'string') throw new Error('Expected compact image bytes')
    yield { mime: part.mime, bytes: Buffer.from(part.bytes.buffer, part.bytes.byteOffset, part.bytes.byteLength) }
  }
}
