import type { Worker, WorkerOptions } from 'node:worker_threads'

type WorkerModule = { default: (options: WorkerOptions) => Worker }

export class ImageWorkerHost {
  private worker?: Worker
  private idleTimer?: NodeJS.Timeout
  private users = 0

  constructor(private readonly load: () => Promise<WorkerModule>) {}

  async acquire(): Promise<Worker> {
    if (!this.worker) {
      const { default: create } = await this.load()
      // Concurrent streams can finish importing the same module together.
      if (!this.worker) {
        const worker = create({})
        const clear = () => {
          if (this.worker !== worker) return
          clearTimeout(this.idleTimer)
          this.worker = undefined
          this.users = 0
        }
        worker.once('error', clear)
        worker.once('exit', clear)
        this.worker = worker
      }
    }
    clearTimeout(this.idleTimer)
    this.users++
    this.worker.ref()
    return this.worker
  }

  release(worker: Worker): void {
    if (worker !== this.worker) return
    this.users--
    if (this.users > 0) return
    worker.unref()
    this.idleTimer = setTimeout(() => {
      this.worker = undefined
      void worker.terminate()
    }, 60_000)
    this.idleTimer.unref()
  }
}
