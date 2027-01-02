import { LARGE_FILE_PAGE_BYTES, LARGE_FILE_RECOVERY_CHARS } from '@shared/largeFile'

export function mediaThreshold(draft: string | undefined, maxBytes: number) {
  if (draft === undefined) return maxBytes
  // Base64 uses four characters per three bytes. A patch can also span earlier edits on the same page.
  const available = LARGE_FILE_RECOVERY_CHARS - draft.length - LARGE_FILE_PAGE_BYTES
  return Math.min(maxBytes, Math.max(0, Math.floor(available / 4) * 3))
}

export async function stageMedia(
  channel: 'mt::media::stage-image' | 'mt::media::stage-video', mime: string, chunks: AsyncIterable<Uint8Array>
) {
  const ipc = window.electron.ipcRenderer
  const id = await ipc.invoke(channel, { op: 'begin', mime })
  try {
    for await (const bytes of chunks) await ipc.invoke(channel, { op: 'append', id, bytes })
    return await ipc.invoke(channel, { op: 'finish', id })
  } catch (error) {
    await ipc.invoke(channel, { op: 'cancel', id }).catch(() => {})
    throw error
  }
}

const chunkSize = 1024 * 1024

export async function* blobChunks(blob: Blob) {
  for (let pos = 0; pos < blob.size; pos += chunkSize)
    yield new Uint8Array(await blob.slice(pos, pos + chunkSize).arrayBuffer())
}

export async function* base64Chunks(text: string, start: number) {
  for (let pos = start; pos < text.length; pos += chunkSize)
    yield Uint8Array.fromBase64(text.slice(pos, pos + chunkSize))
}
