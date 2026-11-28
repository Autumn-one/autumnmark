/// <reference lib="webworker" />

import { MarkdownToState, type IMarkdownToStateOptions } from '@muyajs/core/state/markdownToState'
import type { TState } from '@muyajs/core/state/types'

export interface MarkdownParseRequest {
  id: number
  markdown: string
  options: IMarkdownToStateOptions
}

export interface MarkdownParseReply {
  id: number
  state: TState[] | null
}

const worker = self as unknown as DedicatedWorkerGlobalScope

worker.onmessage = ({ data }: MessageEvent<MarkdownParseRequest>) => {
  const { id, markdown, options } = data
  try {
    const state = new MarkdownToState(options).generate(markdown)
    worker.postMessage({ id, state } satisfies MarkdownParseReply)
  } catch {
    worker.postMessage({ id, state: null } satisfies MarkdownParseReply)
  }
}
