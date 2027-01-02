import type { UtilityProcess } from 'electron'
import type { FileWordCount } from '@shared/types/files'
import type { PagedMedia } from '../filesystem/pageSource'
import type { ScanRequest } from './scan'

type Response = { result: FileWordCount; cached: boolean } | null
interface Task {
  owner: number
  id: string
  request: string
  prepare(): Promise<ScanRequest>
  progress(percent: number): void
}
type Job = Task & { resolve(value: Response): void }

// Send just the intersecting projection and one prior shift, even for documents
// with a very large number of attachments. Offsets are in the editor byte stream.
function mediaWindow(media: PagedMedia, start: number, end: number) {
  const { ranges } = media
  let low = 0
  let high = ranges.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (ranges[mid].end <= start) low = mid + 1
    else high = mid
  }
  let stop = low
  while (stop < ranges.length && ranges[stop].start < end) stop++
  return ranges.slice(Math.max(0, low - 1), stop)
}

// One scan across all windows. The idle process owns at most one document's
// summaries, so edits can reuse them without passing a cache through IPC.
export class WordCountHost {
  private readonly queue: Job[] = []
  private active?: Job
  private child?: UtilityProcess
  private idle?: Pick<Task, 'owner' | 'id' | 'request'>
  private media?: PagedMedia
  private timer?: NodeJS.Timeout
  private lastBytes = 0

  constructor(private readonly launch: () => Promise<UtilityProcess>, private readonly timeout = 30_000) {}

  run(task: Task): Promise<Response> {
    this.cancel(job => job.owner === task.owner && job.id === task.id && job !== this.idle)
    return new Promise(resolve => {
      this.queue.push({ ...task, resolve })
      this.next()
    })
  }

  cancel(matches: (task: Pick<Task, 'owner' | 'id' | 'request'>) => boolean): void {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (matches(this.queue[i])) this.queue.splice(i, 1)[0].resolve(null)
    }
    if (this.active && matches(this.active)) this.settle(null)
    if (this.idle && matches(this.idle)) this.stop()
  }

  private stop() {
    clearTimeout(this.timer)
    this.idle = undefined
    const child = this.child
    this.child = undefined
    if (child) child.kill()
  }

  private settle(response: Response) {
    const job = this.active
    if (!job) return
    clearTimeout(this.timer)
    this.active = undefined
    this.media = undefined
    if (response?.cached) {
      this.idle = { owner: job.owner, id: job.id, request: job.request }
      this.timer = setTimeout(() => this.stop(), 300_000)
      this.timer.unref()
    } else this.stop()
    job.resolve(response)
    this.next()
  }

  private next() {
    if (this.active) return
    const job = this.queue.shift()
    if (!job) return
    if (this.idle && (this.idle.owner !== job.owner || this.idle.id !== job.id)) this.stop()
    this.idle = undefined
    this.active = job
    this.lastBytes = 0
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.settle(null), this.timeout)
    void this.start(job).catch(() => {
      if (this.active === job) this.settle(null)
    })
  }

  private async start(job: Job) {
    const { source, edits } = await job.prepare()
    if (job !== this.active) return
    if (!this.child) {
      const child = await this.launch()
      child.on('exit', () => {
        if (child !== this.child) return
        this.child = undefined
        if (this.active) this.settle(null)
        else this.stop()
      })
      child.on('error', () => {
        if (child !== this.child) return
        if (this.active) this.settle(null)
        else this.stop()
      })
      if (job !== this.active) {
        child.kill()
        return
      }
      this.child = child
      child.on('message', data => {
        if (child !== this.child || !this.active) return
        try {
          if (data.result) this.settle({ result: data.result, cached: data.cached })
          else if (data.failed) this.settle(null)
          else if (data.start !== undefined && this.media) {
            child.postMessage(mediaWindow(this.media, data.start, data.end))
          } else if (data.bytes > this.lastBytes && data.bytes <= data.total) {
            this.lastBytes = data.bytes
            this.timer?.refresh()
            this.active.progress(Math.min(99, Math.floor(data.bytes * 100 / data.total)))
          }
        } catch {
          this.settle(null)
        }
      })
    }
    this.media = source.media
    const media = source.media ? { size: source.media.size, ranges: [] } : undefined
    this.child.postMessage({ source: { ...source, media, trailer: undefined }, edits })
  }
}
