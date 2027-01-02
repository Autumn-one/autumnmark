import { describe, expect, it } from 'vitest'
import { extractSelectionContextLines, locateSelectionInMarkdown, offsetRangeToLines } from '@shared/editorSelection'
import { projectChatSelection, projectChatSnapshot } from '@shared/documentChatImages'
import { documentChatMarkdownBudget } from '@shared/documentChatContext'

describe('Markdown selections', () => {
  it('counts UTF-16 indices in LF text without counting a trailing line break twice', () => {
    expect(offsetRangeToLines('A\n文🙂\nB', 2, 6)).toEqual({ start: 2, end: 6, startLine: 2, endLine: 2 })
    expect(locateSelectionInMarkdown('A\r\n文🙂\r\nB', '文🙂\r\nB')).toEqual({ start: 2, end: 7, startLine: 2, endLine: 3 })
    expect(extractSelectionContextLines('a\r\nb\r\nc\r\nd', 2, 3, 1)).toEqual({ contextBefore: 'a', contextAfter: 'd' })
    expect(extractSelectionContextLines('a\nb\nc', 2, 2, 0)).toEqual({ contextBefore: '', contextAfter: '' })
  })

  it('requires an unambiguous match, including overlapping occurrences', () => {
    expect(locateSelectionInMarkdown('aaa', 'aa')).toBeUndefined()
    expect(locateSelectionInMarkdown('x x', 'x', 1)).toBeUndefined()
    expect(locateSelectionInMarkdown('x x', 'x', 2)?.start).toBe(2)
    expect(locateSelectionInMarkdown('x x', 'y', 2)).toBeUndefined()
  })

  it('keeps the second image reference and projected offsets consistent with the full chat snapshot', () => {
    const markdown = '![selected](data:image/png;base64,QUJD)'
    const source = '![first](data:image/png;base64,REVG)\n' + markdown + '\nend'
    const selected = { documentId: 'd', markdown, range: locateSelectionInMarkdown(source, markdown), mode: 'source' as const, revision: 1 }
    const namespace = '12345678'
    const snapshot = projectChatSnapshot(source, { namespace, includeOffsets: true })
    const chat = projectChatSelection(selected, namespace, snapshot)
    expect(chat.markdown).toContain('autumnmark-image:12345678-2-')
    expect(snapshot.markdown.slice(chat.start, chat.end)).toBe(chat.markdown)
  })

  it('reserves space for selection contents alongside the document', () => {
    const budget = (markdown: string) => documentChatMarkdownBudget({ contextSize: null, outputSize: null }, 'edit', undefined, false, undefined, { markdown })
    expect(budget('中文'.repeat(200))).toBeLessThan(budget('中文'))
  })
})
