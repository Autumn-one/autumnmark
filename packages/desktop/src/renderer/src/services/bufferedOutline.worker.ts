/// <reference lib="webworker" />

import type { ILexOption } from '@muyajs/core/utils/marked/types'
import { BufferedOutlineScanner, type BufferedOutlineHeading } from '@shared/bufferedOutline'

export type BufferedOutlineRequest =
  | { type: 'rewind'; page: number; pageCount: number; changedThrough?: number; projection?: number; options: ILexOption }
  | { type: 'scan'; pages: string[]; final: boolean }

export type BufferedOutlineUpdate = {
  start: number
  items: BufferedOutlineHeading[]
  scannedPages: number
  projection?: number
  previousEnd?: number
}

export type BufferedOutlineResponse =
  | { type: 'rewind'; page: number; start: number }
  | ({ type: 'scan' } & BufferedOutlineUpdate)
  | { type: 'error' }

type Projection = { id: number; items: BufferedOutlineHeading[] }

const worker = self as unknown as DedicatedWorkerGlobalScope
let scanner: BufferedOutlineScanner | undefined
let pageCount = 0
let items: BufferedOutlineHeading[] = []
let baseline: Projection | undefined
let latest: Projection | undefined

function sameHeading(a: BufferedOutlineHeading, b: BufferedOutlineHeading): boolean {
  return a === b || (a.slug === b.slug && a.githubSlug === b.githubSlug && a.lvl === b.lvl &&
    a.content === b.content && a.contentHtml === b.contentHtml &&
    a.position.page === b.position.page && a.position.offset === b.position.offset)
}

function outlineChange(previous: BufferedOutlineHeading[], current: BufferedOutlineHeading[]) {
  let start = 0
  let previousEnd = previous.length
  let end = current.length
  while (start < Math.min(previousEnd, end) && sameHeading(previous[start], current[start])) start++
  while (start < Math.min(previousEnd, end) && sameHeading(previous[previousEnd - 1], current[end - 1])) {
    previousEnd--
    end--
  }
  return { start, previousEnd, items: current.slice(start, end) }
}

worker.onmessage = ({ data }: MessageEvent<BufferedOutlineRequest & { id: number }>) => {
  let response: BufferedOutlineResponse
  try {
    if (data.type === 'rewind') {
      scanner ??= new BufferedOutlineScanner(data.options)
      const resume = scanner.rewind(data.page, data.changedThrough)
      pageCount = data.pageCount
      items = items.slice(0, resume.start)
      // An aborted scan may have finished on the worker before the renderer accepted it.
      baseline = [baseline, latest].find(projection => projection && projection.id === data.projection)
      response = { type: 'rewind', ...resume }
    } else if (scanner) {
      const batch = scanner.addPages(data.pages, data.final)
      items.length = batch.start
      for (const item of batch.items) items.push(item)
      if (batch.scannedPages === pageCount) {
        latest = { id: data.id, items }
        const change = baseline ? outlineChange(baseline.items, items) : undefined
        response = { type: 'scan', ...batch, ...change, projection: data.id }
      } else response = { type: 'scan', ...batch }
    } else response = { type: 'error' }
  } catch {
    response = { type: 'error' }
  }
  worker.postMessage({ id: data.id, ...response })
}
