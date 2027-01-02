import { on } from 'node:events'
import { parentPort } from 'node:worker_threads'
import { decodeCompactImageStream, encodeCompactImageStream, InvalidCompactImage } from './codec'
import type { Reply, Request, StreamJob } from './streamWorker'

async function processStream({ port, mime }: StreamJob) {
  const replies = on(port, 'message', { close: ['close'] })
  async function ask(message: Request): Promise<Reply> {
    port.postMessage(message)
    const response = await replies.next()
    if (response.done) throw new Error('Compact image stream canceled')
    return response.value[0]
  }

  async function* input<T extends string | Uint8Array>(): AsyncGenerator<T> {
    while (true) {
      const reply = await ask('pull')
      if (reply === 'end') return
      if (reply === 'continue') throw new Error('Missing compact image input')
      yield reply.input as T
    }
  }

  try {
    const stream = mime === undefined
      ? decodeCompactImageStream(input<string>())
      : encodeCompactImageStream(input<Uint8Array>(), mime)
    for await (const output of stream) {
      const reply = await ask({ output })
      if (reply !== 'continue') throw new Error('Unexpected compact image worker response')
    }
    port.postMessage('done')
  } catch (error) {
    port.postMessage({ error: error instanceof Error ? error.message : String(error), invalidImage: error instanceof InvalidCompactImage })
  } finally {
    port.close()
  }
}

parentPort?.on('message', (job: StreamJob) => {
  void processStream(job)
})
