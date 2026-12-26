import type { VideoAttachments } from '@/util/videoAttachments'
import { projectSkillMedia } from '@shared/skillMedia'

const maxEntries = 256
const maxCharsBudget = 64 * 1024 * 1024
const placeholderPattern = /autumnmark-media(?:-[a-f0-9]{8})?:(?:img|vid)-\d+-[a-f0-9]{8}\b/g

const registry = new Map<string, string>()
let totalChars = 0

function remember(ref: string, raw: string): void {
  if (raw.length > maxCharsBudget) return
  const existing = registry.get(ref)
  if (existing !== undefined) {
    totalChars -= existing.length
    registry.delete(ref)
  }
  while ((registry.size >= maxEntries || totalChars + raw.length > maxCharsBudget) && registry.size > 0) {
    const oldest = registry.entries().next().value
    if (!oldest) break
    totalChars -= oldest[1].length
    registry.delete(oldest[0])
  }
  registry.set(ref, raw)
  totalChars += raw.length
}

export function prepareCleanMarkdownForAi(markdown: string): { markdown: string; mediaCount: number } {
  const projection = projectSkillMedia(markdown)
  for (const span of projection.spans) {
    remember(span.ref, markdown.slice(span.start, span.end))
  }
  return {
    markdown: projection.markdown,
    mediaCount: projection.media.length
  }
}

export function restoreCleanMarkdownFromAi(
  text: string,
  activeDocumentMarkdown?: string,
  videos?: VideoAttachments
): { text: string; restoredCount: number } {
  if (!text || !text.includes('autumnmark-media')) {
    return { text, restoredCount: 0 }
  }
  const matches = text.match(placeholderPattern)
  if (!matches?.length) {
    return { text, restoredCount: 0 }
  }

  let fallback: Map<string, string> | undefined
  const missingFromRegistry = matches.some(ref => !registry.has(ref))
  if (missingFromRegistry && activeDocumentMarkdown) {
    const source = videos ? videos.expand(activeDocumentMarkdown) : activeDocumentMarkdown
    const projection = projectSkillMedia(source)
    if (projection.spans.length) {
      fallback = new Map(
        projection.spans.map(span => [span.ref, source.slice(span.start, span.end)])
      )
    }
  }

  let restoredCount = 0
  const restored = text.replace(placeholderPattern, ref => {
    const raw = registry.get(ref) ?? fallback?.get(ref)
    if (raw === undefined) return ref
    restoredCount++
    return raw
  })
  return { text: videos && restoredCount ? videos.compact(restored) : restored, restoredCount }
}

export function clearCleanMarkdownRegistry(): void {
  registry.clear()
  totalChars = 0
}
