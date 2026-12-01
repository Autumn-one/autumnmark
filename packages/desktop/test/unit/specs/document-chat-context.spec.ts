import { describe, expect, it } from 'vitest'
import { clipChatViewport, collectChatMarkdown, documentChatMarkdownBudget, jsonMarkdownBytes } from '@shared/documentChatContext'

describe('document chat context', () => {
  it('stops collecting immediately after a large source exceeds the budget', async() => {
    let pagesRead = 0
    function* document() {
      const page = 'a'.repeat(64 * 1024)
      for (let i = 0; i < 16_384; i++) {
        pagesRead++
        yield page
      }
    }
    expect(await collectChatMarkdown(document(), 80 * 1024)).toBeNull()
    expect(pagesRead).toBe(2)
  })

  it('keeps a well-formed excerpt near the viewport within the serialized budget', () => {
    const text = '"🙂\n\n'.repeat(200) + 'Viewport heading\n\n' + '藏🙂\\\n'.repeat(200)
    const anchor = text.indexOf('Viewport heading')
    const range = clipChatViewport(text, anchor, 200)
    expect(range).toBeDefined()
    const excerpt = text.slice(range?.start, range?.end)
    expect(excerpt).toContain('Viewport heading')
    expect(excerpt.isWellFormed()).toBe(true)
    expect(jsonMarkdownBytes(excerpt)).toBeLessThanOrEqual(200)
  })

  it('leaves less room for Markdown when the prompt or the reserved output grows', () => {
    const settings = { contextSize: 4096, outputSize: 1024 }
    const standard = documentChatMarkdownBudget(settings, 'Edit', undefined, true)
    expect(standard).toBeGreaterThan(0)
    expect(documentChatMarkdownBudget(settings, 'Edit '.repeat(100), undefined, true)).toBeLessThan(standard)
    expect(documentChatMarkdownBudget({ ...settings, outputSize: 2048 }, 'Edit', undefined, true)).toBeLessThan(standard)
  })
})
