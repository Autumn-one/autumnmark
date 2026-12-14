import { parentPort } from 'node:worker_threads'
import { transformImages, type ImageJob } from './imageTransform'

const port = parentPort
port?.on('message', (job: ImageJob) => {
  try {
    port.postMessage(transformImages(job))
  } catch (error) {
    port.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
})
