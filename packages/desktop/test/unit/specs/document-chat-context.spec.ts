import { describe, expect, it } from 'vitest'
import { clipChatViewport, collectChatSnapshot, documentChatMarkdownBudget, jsonMarkdownBytes } from '@shared/documentChatContext'
import { projectChatImages } from '@shared/documentChatImages'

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
    expect(await collectChatSnapshot(document(), 80 * 1024)).toBeNull()
    expect(pagesRead).toBe(2)
  })

  it('counts image references within the budget even when the header and payload cross pages', async() => {
    const namespace = '01234567'
    const header = 'data:image/png;name=photo.png;base64,'
    const bytes = 'aB0+'.repeat(20_000)
    const html = '<img alt="Chart" src="data:image/gif;base64,QkJC" width="50">'
    const original = '![Map](' + header + bytes + 'AA== "Caption")\n\n' + html + '\n\n![Local](local.png)'
    const { markdown, projection } = projectChatImages(original, namespace)
    expect(markdown).toMatch(/^!\[Map\]\(autumnmark-image:01234567-1-[a-f0-9]{8} "Caption"\)/)
    expect(markdown).toContain('<img alt="Chart" src="autumnmark-image:01234567-2-')
    expect(markdown).toContain('width="50"')
    expect(markdown).toContain('![Local](local.png)')
    expect(markdown).not.toContain('base64')
    expect(projection.restore(markdown.replace('Map', 'New map'), original)).toBe(original.replace('Map', 'New map'))
    expect(projection.restore(markdown, original)).toBe(original)
    const pages = ['![Map](', ...header, bytes.slice(0, 65_536), bytes.slice(65_536), 'AA== "Caption")\n\n', html, '\n\n![Local](local.png)']
    await expect(collectChatSnapshot(pages, jsonMarkdownBytes(markdown), { namespace })).resolves.toEqual({ markdown })
    await expect(collectChatSnapshot(pages, jsonMarkdownBytes(markdown) - 1, { namespace })).resolves.toBeNull()
    const reference = projection.images[0].text
    const selectedImage = await collectChatSnapshot(pages, jsonMarkdownBytes(markdown), { namespace, readImages: [reference] })
    expect(selectedImage).toEqual({ markdown, images: [{ reference, url: header + bytes + 'AA==' }] })
    const stale = await collectChatSnapshot(pages, jsonMarkdownBytes(markdown), { namespace, readImages: [reference + '-stale'] })
    expect(stale?.images).toEqual([])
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
