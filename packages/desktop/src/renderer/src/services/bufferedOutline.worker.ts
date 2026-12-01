/// <reference lib="webworker" />

import type { ILexOption } from '@muyajs/core/utils/marked/types'
import { BufferedOutlineScanner, type BufferedOutlineHeading } from '@shared/bufferedOutline'

export type BufferedOutlineRequest =
  | { type: 'rewind'; page: number; options: ILexOption }
  | { type: 'scan'; pages: string[]; final: boolean }

export type BufferedOutlineResponse =
  | { type: 'rewind'; page: number; start: number }
  | { type: 'scan'; start: number; items: BufferedOutlineHeading[] }
  | { type: 'error' }

const worker = self as unknown as DedicatedWorkerGlobalScope
let scanner: BufferedOutlineScanner | undefined
worker.onmessage = ({ data }: MessageEvent<BufferedOutlineRequest & { id: number }>) => {
  let response: BufferedOutlineResponse
  try {
    if (data.type === 'rewind') {
      scanner ??= new BufferedOutlineScanner(data.options)
      response = { type: 'rewind', ...scanner.rewind(data.page) }
    } else if (scanner) {
      response = { type: 'scan', ...scanner.addPages(data.pages, data.final) }
    } else response = { type: 'error' }
  } catch {
    response = { type: 'error' }
  }
  worker.postMessage({ id: data.id, ...response })
}
