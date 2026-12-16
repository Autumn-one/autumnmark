import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  Object.assign(window, { path: { sep: '/' }, DIRNAME: '/docs' })
})

import { MarkdownToHtml } from '@muyajs/core'
import { exportStyledHTML, injectHtmlToc } from '@/util/exportHtml'

const TOC = '<div class="toc-container">Contents</div>'

describe('export TOC paragraph attributes (#4954)', () => {
  it.each([
    '<p class="toc-marker">[TOC]</p>',
    '<p data-align="center"> [toc] </p>',
    '<p title="a > b">[TOC]</p>'
  ])('expands a rendered TOC paragraph: %s', async(marker) => {
    const article = await new MarkdownToHtml(`# Title\n\n${marker}\n\n## Section`).renderHtml()
    const out = injectHtmlToc(article, TOC)
    const doc = new DOMParser().parseFromString(out, 'text/html')

    expect(doc.querySelectorAll('.toc-container')).toHaveLength(1)
    expect(doc.querySelector('article')?.textContent).not.toMatch(/\[toc\]/i)
    expect(doc.querySelector('h2')?.id).toBe('section')
  })

  it('accepts data attributes added after sanitization', () => {
    expect(injectHtmlToc('<p data-md="">[TOC]</p>', TOC)).toBe(TOC)
  })

  it('expands all markers with default settings, including a document with only H1s', async() => {
    const markdown = '[toc]\n\n# 目录项\n\n[TOC]\n\n# 目录项'
    const html = await exportStyledHTML({ options: {} }, markdown)
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect([...doc.querySelectorAll('.toc-container a')].map(link => link.getAttribute('href')))
      .toEqual(['#目录项', '#目录项-1', '#目录项', '#目录项-1'])
    expect(doc.body.textContent).not.toMatch(/\[toc\]/i)
  })

  it('omits empty directories when all headings are filtered out', async() => {
    const html = await exportStyledHTML({ options: {} }, '# Top\n\n[TOC]', { tocOptions: { tocIncludeTopHeading: false } })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelector('.toc-container')).toBeNull()
    expect(doc.body.textContent).not.toContain('[TOC]')
  })

  it('preserves escaped markers and reference links', async() => {
    const markdown = '# Top\n\n\\[TOC]\n\n[TOC]\n\n[toc]: https://example.com'
    const html = await exportStyledHTML({ options: {} }, markdown)
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelector('.toc-container')).toBeNull()
    expect(doc.querySelector('p')?.textContent).toBe('[TOC]')
    expect(doc.querySelector('p a')?.textContent).toBe('TOC')
  })

  it('leaves literal and formatted examples alone without building a directory', () => {
    const build = vi.fn(() => TOC)
    const code = '<pre><code>example\n[TOC]\n</code></pre><p><strong>[toc]</strong></p><p><code>[ToC]</code></p>'
    expect(injectHtmlToc(code, build)).toBe(code)
    expect(build).not.toHaveBeenCalled()
    expect(injectHtmlToc(code + '<p> [ToC] </p>', build)).toBe(code + TOC)
    expect(build).toHaveBeenCalledTimes(1)
  })
})
