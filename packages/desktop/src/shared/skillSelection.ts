import type { SkillSelection } from './autumnmarkSkill'
import { extractSelectionContextLines, locateSelectionInMarkdown, selectionLimit, type EditorSelectionSnapshot } from './editorSelection'
import { rawMarkdownOffset } from './markdownEdits'
import { projectSkillMedia, type SkillMediaItem, type SkillMediaProjection } from './skillMedia'

export function buildSkillSelection(tabId: string, source: string, projection: SkillMediaProjection,
  snapshot?: EditorSelectionSnapshot | null): SkillSelection | null {
  if (!snapshot?.markdown.trim() || snapshot.documentId !== tabId) return null
  const { markdown, truncated } = snapshot
  const range = snapshot.range ?? locateSelectionInMarkdown(source, markdown)
  if (!range) {
    const independent = projectSkillMedia(markdown)
    const parts: string[] = []
    const media = new Map<string, SkillMediaItem>()
    let cursor = 0
    for (const span of independent.spans) {
      const token = markdown.slice(span.start, span.end)
      const index = projection.spans.findIndex(item => source.slice(item.start, item.end) === token)
      const item = projection.media[index]
      parts.push(markdown.slice(cursor, span.start), item?.ref ?? span.ref)
      if (item) media.set(item.ref, item)
      cursor = span.end
    }
    parts.push(markdown.slice(cursor))
    const text = parts.join('')
    const clipped = text.slice(0, selectionLimit)
    return {
      markdown: clipped, truncated: truncated || text.length > selectionLimit || undefined,
      ...(media.size ? { media: [...media.values()].filter(item => clipped.includes(item.ref)) } : {})
    }
  }
  const { startLine, endLine } = range
  const start = rawMarkdownOffset(source, range.start)
  const end = rawMarkdownOffset(source, range.end)
  if (source.slice(start, end).replace(/\r\n?/g, '\n') !== markdown.replace(/\r\n?/g, '\n')) return null
  let startOffset = start
  let endOffset = end
  const media = []
  for (const [index, span] of projection.spans.entries()) {
    if (span.start >= end) break
    const delta = span.ref.length - (span.end - span.start)
    if (span.end <= start) startOffset += delta
    else {
      media.push(projection.media[index])
      if (span.start < start) startOffset -= start - span.start
      if (span.end > end) endOffset += span.end - end
    }
    endOffset += delta
  }
  const clipped = endOffset - startOffset > selectionLimit
  const text = projection.markdown.slice(startOffset, Math.min(endOffset, startOffset + selectionLimit))
  const included = clipped ? media.filter(item => text.includes(item.ref)) : media
  return {
    markdown: text, startLine, endLine, startOffset, endOffset: startOffset + text.length,
    ...(truncated || clipped ? { truncated: true } : {}),
    ...(included.length ? { media: included } : {})
  }
}

export function skillSelectionResponse(markdown: string, revision: string, selection: SkillSelection | null, contextLines = 3) {
  const totalLines = markdown.split(/\r\n?|\n/).length
  if (!selection) return { selection, revision, totalLines }
  const context = selection.startLine && selection.endLine
    ? extractSelectionContextLines(markdown, selection.startLine, selection.endLine, contextLines)
    : { contextBefore: '', contextAfter: '' }
  return { selection, revision, totalLines,
    contextBefore: context.contextBefore.slice(-selectionLimit), contextAfter: context.contextAfter.slice(0, selectionLimit),
    ...(selection.media ? { media: selection.media } : {}) }
}
