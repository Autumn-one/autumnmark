import { spawn } from 'node:child_process'

export class RipgrepSearchLimit extends Error {}

/** Bounds incomplete records before concatenation; async consumption also applies stdout backpressure. */
export async function runRipgrep(
  executable: string, args: string[], cwd: string, signal: AbortSignal,
  receive: (record: string) => void | Promise<void>, delimiter = 10, maxRecordBytes = 16 * 1024 ** 2
): Promise<void> {
  signal.throwIfAborted()
  const child = spawn(executable, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let stderr = ''
  child.stderr.on('data', (chunk: Buffer) => {
    if (stderr.length < 64 * 1024) stderr += chunk.toString().slice(0, 64 * 1024 - stderr.length)
  })
  const closed = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', resolve)
  })
  void closed.catch(() => {})
  const cancel = () => { child.kill() }
  signal.addEventListener('abort', cancel, { once: true })
  let parts: Buffer[] = []
  let bytes = 0
  try {
    for await (const chunk of child.stdout) {
      signal.throwIfAborted()
      const data = chunk as Buffer
      let start = 0
      while (start < data.length) {
        const newline = data.indexOf(delimiter, start)
        const end = newline < 0 ? data.length : newline
        bytes += end - start
        if (bytes > maxRecordBytes) throw new RipgrepSearchLimit('record-size')
        parts.push(data.subarray(start, end))
        if (newline < 0) break
        const record = Buffer.concat(parts, bytes).toString('utf8')
        parts = []
        bytes = 0
        if (record) await receive(record)
        signal.throwIfAborted()
        start = newline + 1
      }
    }
    if (bytes) await receive(Buffer.concat(parts, bytes).toString('utf8'))
    const code = await closed
    signal.throwIfAborted()
    if (code !== 0 && code !== 1) throw new Error(stderr || `Ripgrep exited with code ${code}`)
  } finally {
    parts.length = 0
    signal.removeEventListener('abort', cancel)
    child.kill()
    await closed.catch(() => {})
  }
}

export function ripgrepPathBatches(paths: string[]): string[][] {
  const batches: string[][] = []
  let current: string[] = []
  let length = 0
  for (const pathname of paths) {
    if (length + pathname.length + 3 > 16000 && current.length) {
      batches.push(current)
      current = []
      length = 0
    }
    current.push(pathname)
    length += pathname.length + 3
  }
  if (current.length) batches.push(current)
  return batches
}
