import type { PagedMedia } from '../filesystem/pageSource'
import { scanDocument, type ScanCache, type ScanRequest } from './scan'

const port = process.parentPort
let cache: ScanCache | undefined
let receive: ((ranges: PagedMedia['ranges']) => void) | undefined

async function count(request: ScanRequest) {
  let last = 0
  const scan = await scanDocument(request, cache, (bytes, total) => {
    const now = performance.now()
    if (now - last < 250) return
    last = now
    port.postMessage({ bytes, total })
  }, (start, end) => new Promise(resolve => {
    receive = resolve
    port.postMessage({ start, end })
  }))
  cache = scan.cache
  port.postMessage({ result: scan.result, cached: !!cache })
}

port.on('message', ({ data }) => {
  if (receive) {
    const resolve = receive
    receive = undefined
    resolve(data)
  } else {
    void count(data).catch(() => port.postMessage({ failed: true }))
  }
})
