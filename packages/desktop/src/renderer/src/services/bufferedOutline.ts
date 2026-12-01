import type { ILexOption } from '@muyajs/core/utils/marked/types'
import type { BufferedOutlineHeading } from '@shared/bufferedOutline'
import type { BufferedOutlineRequest, BufferedOutlineResponse } from './bufferedOutline.worker'
import BufferedOutlineWorker from './bufferedOutline.worker?worker'

export class BufferedOutlineReader {
  private readonly _worker = new BufferedOutlineWorker()
  private _nextId = 0

  async scan(
    count: number, page: number, options: ILexOption, signal: AbortSignal,
    read: (page: number) => Promise<string[]>,
    publish: (start: number, items: BufferedOutlineHeading[], scanned: number) => void
  ): Promise<void> {
    const resume = await this._request({ type: 'rewind', page, options }, signal)
    if (resume.type !== 'rewind') throw new Error('Could not resume the outline scan')
    signal.throwIfAborted()
    publish(resume.start, [], resume.page)
    for (let index = resume.page; index < count;) {
      const pages = await read(index)
      signal.throwIfAborted()
      index += pages.length
      const result = await this._request({ type: 'scan', pages, final: index === count }, signal)
      if (result.type !== 'scan') throw new Error('Could not scan Markdown headings')
      signal.throwIfAborted()
      publish(result.start, result.items, index)
    }
  }

  private async _request(request: BufferedOutlineRequest, signal: AbortSignal): Promise<BufferedOutlineResponse> {
    signal.throwIfAborted()
    const id = ++this._nextId
    let cancel: () => void = () => {}
    try {
      return await new Promise<BufferedOutlineResponse>((resolve, reject) => {
        cancel = () => reject(signal.reason)
        signal.addEventListener('abort', cancel, { once: true })
        this._worker.onerror = event => reject(new Error(event.message))
        this._worker.onmessage = ({ data }: MessageEvent<BufferedOutlineResponse & { id: number }>) => {
          if (data.id === id) resolve(data)
        }
        this._worker.postMessage({ ...request, id })
      })
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }

  close(): void {
    this._worker.terminate()
  }
}
