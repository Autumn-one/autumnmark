import { createWordCounter } from '@shared/wordCount'

const counter = createWordCounter(false)
self.onmessage = ({ data }: MessageEvent<{ text: string; last: boolean }>) => {
  counter.text(data.text)
  self.postMessage(data.last ? counter.finish() : null)
}
