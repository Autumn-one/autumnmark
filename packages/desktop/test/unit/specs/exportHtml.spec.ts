import { describe, it, expect, vi } from 'vitest'

// `@/util/pdf` (imported transitively for `getHtmlToc`) and the export wrapper
// reach `window.path` / `window.fileUtils` / `window.marktext` via the preload
// bridge. Stub the surfaces the modules touch before the hoisted imports run.
vi.hoisted(() => {
  const w = globalThis as unknown as {
    window?: {
      path?: {
        sep: string
        join?: (...parts: string[]) => string
        resolve?: (...parts: string[]) => string
      }
      fileUtils?: unknown
      marktext?: unknown
      DIRNAME?: string
    }
  }
  w.window ??= {}
  w.window.path ??= {
    sep: '/',
    join: (...parts: string[]) =>
      parts.join('/').replace(/\/\.\//g, '/').replace(/\/{3,}/g, '//'),
    // Some transitive helpers still expect a minimal POSIX-ish `resolve`.
    resolve: (...parts: string[]) =>
      parts.join('/').replace(/\/\.\//g, '/').replace(/\/{2,}/g, '/')
  }
  // The document directory relative <img> srcs and links resolve against (the
  // engine's `resolveExportImageSrc` and `resolveLocalLinkHref`).
  w.window.DIRNAME = '/docs'
})

import { exportStyledHTML, renderStyledArticleFragment } from '@/util/exportHtml'
import { capturePdfEditorTheme } from '@/util/pdfEditorTheme'
import { THEME_STYLE_ID } from '@/editorStyleConfig'

// `exportStyledHTML(muya, markdown, options)` renders through the real
// `@muyajs/core` `MarkdownToHtml` engine (which runs in jsdom). The first arg is
// a Muya instance, but the engine treats it as optional — the export path only
// reads a few `muya.options.*` flags with `??` defaults — so the desktop wrapper
// works with a bare `null` here, matching the engine's own parity suite which
// calls `new MarkdownToHtml(md).generate(...)` with no muya.
const NO_MUYA = null as unknown as Parameters<typeof exportStyledHTML>[0]

describe('standalone HTML layout', () => {
  const markdown = '[TOC]\n\n<!-- tabs -->\n\nIntro\n\n## | **One**\n\nFirst\n\n## \\| Two\n\nSecond\n\n<!-- /tabs -->'
  const steps = '<!-- steps -->\n\n### **Start**\n\n- [x] Ready\n\n### Finish\n\nDone.\n\n<!-- /steps -->'

  it('expands tabs with screen styling and no interactive scripts for a document PNG', async() => {
    const html = await exportStyledHTML(NO_MUYA, markdown, {
      staticScreen: true, printOptimization: false, editorLineWidth: '72ch'
    })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.scripts).toHaveLength(0)
    expect(doc.querySelector('.mu-export-tabs')).toBeNull()
    expect(doc.body.textContent).toContain('First')
    expect(doc.body.textContent).toContain('Second')
    expect(doc.head.textContent).toContain('--export-line-width:72ch')
  })

  it.each([false, true])('keeps answers out of print, streamed PDF and the script source (editor theme %s)', async themed => {
    const editorTheme = themed ? { css: ':root { --themeColor: #396953; }', dark: false, useThemeFont: false } : undefined
    const source = [
      '<!-- quiz -->', '### Pick one', '- [x] Ready\n- [ ] Pending', 'ExplanationOnly', '<!-- /quiz -->'
    ].join('\n\n')
    const html = await exportStyledHTML(NO_MUYA, '[TOC]\n\n' + source, { printOptimization: false, editorTheme })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelector('.toc-list a[href="#pick-one"]')?.textContent).toBe('Pick one')
    expect(doc.querySelector('.mu-quiz-question > h3#pick-one')?.textContent).toBe('Pick one')
    expect(doc.querySelector('.mu-quiz-question')?.getAttribute('data-quiz-key')).toBe('0')
    expect(doc.querySelector('.mu-quiz-explanation[hidden]')?.textContent).toBe('ExplanationOnly')
    expect(doc.querySelector('.mu-quiz input, .mu-quiz [aria-checked]')).toBeNull()
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).toContain('function mountQuiz')
    expect(doc.scripts[0].textContent).not.toMatch(/^\s*(?:import|export)\b|\beval\s*\(|ExplanationOnly/m)
    const outputs = [
      await exportStyledHTML(NO_MUYA, source, { printOptimization: true, editorTheme }),
      await renderStyledArticleFragment({ options: {} }, source, { printOptimization: true, editorTheme }, false)
    ]
    for (const output of outputs) {
      const sheet = new DOMParser().parseFromString(output, 'text/html')
      expect(sheet.scripts).toHaveLength(0)
      expect(sheet.querySelectorAll('.mu-quiz-option')).toHaveLength(2)
      expect(sheet.body.innerHTML).not.toMatch(/ExplanationOnly|data-quiz-key|aria-checked|\[x\]/)
    }
  })

  it('keeps spoiler text readable without script and gives TOC links plain labels', async() => {
    const source = '[TOC]\n\n## A ||**Surprise**||\n\n||Secret||'
    const html = await exportStyledHTML(NO_MUYA, source, { printOptimization: false })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).toContain('aria-expanded')
    expect(doc.scripts[0].textContent).not.toContain('Secret')
    expect(doc.querySelector('.toc-list a[href="#a-surprise"]')?.textContent).toBe('A Surprise')
    expect(doc.querySelectorAll('.mu-spoiler')).toHaveLength(2)
    expect(doc.querySelector('.mu-spoiler[aria-expanded]')).toBeNull()
    const print = await exportStyledHTML(NO_MUYA, source, { printOptimization: true })
    expect(print).not.toContain('<script')
    expect(print).toContain('Secret')
    const plain = await exportStyledHTML(NO_MUYA, 'a || b || c', { printOptimization: false })
    expect(plain).not.toContain('<script')
  })

  it.each([false, true])('keeps all columns, task states and clean TOC links for a static board (print %s)', async printOptimization => {
    const source = '[TOC]\n\n<!-- kanban -->\n\n### Soon\n\n### Done\n\n- [x] Release\n\n<!-- /kanban -->'
    const html = await exportStyledHTML(NO_MUYA, source, { printOptimization })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.scripts).toHaveLength(0)
    expect(doc.querySelectorAll('.mu-kanban-column')).toHaveLength(2)
    expect(doc.querySelector('.toc-list a[href="#done"]')?.textContent).toBe('Done')
    expect(doc.querySelector('.mu-kanban-column #done + .mu-kanban-count')?.textContent).toBe('1')
    expect(doc.querySelector('.mu-kanban-column input:checked')).not.toBeNull()
    expect(doc.querySelector('.mu-kanban-empty')).not.toBeNull()
  })

  it('bundles chart controls offline without treating user data as script source', async() => {
    const source = [
      '<!-- chart type="line" view="table" title="Values & </script>" -->',
      '| Label | Units |\n| --- | --- |\n| UserData | 2 |\n| Another | 4 |',
      '<!-- /chart -->'
    ].join('\n\n')
    const html = await exportStyledHTML(NO_MUYA, source, { printOptimization: false })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).toContain('function mountChart')
    expect(doc.scripts[0].textContent).not.toMatch(/^\s*(?:import|export)\b|\beval\s*\(|UserData|mountGallery/m)
    expect(doc.querySelector('.mu-chart-title')?.textContent).toBe('Values & </script>')
    expect(doc.querySelector('.mu-chart-view-table svg')).not.toBeNull()
    const print = await exportStyledHTML(NO_MUYA, source, { printOptimization: true })
    const printed = new DOMParser().parseFromString(print, 'text/html')
    expect(printed.scripts).toHaveLength(0)
    expect(printed.querySelector('.mu-chart-plot svg')).not.toBeNull()
    expect(printed.querySelectorAll('.mu-chart-table tbody tr')).toHaveLength(2)
  })

  it('preserves ratios and source order in standalone, print and streamed PDF content', async() => {
    const source = '<!-- columns ratio="2:1" -->\n\n**Text**\n\n<!-- column -->\n\n![Ridge](./ridge.jpg)\n\n<!-- /columns -->'
    const outputs = [
      await exportStyledHTML(NO_MUYA, source, { printOptimization: false }),
      await exportStyledHTML(NO_MUYA, source, { printOptimization: true }),
      await renderStyledArticleFragment({ options: {} }, source, { printOptimization: true }, false)
    ]
    for (const html of outputs) {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      expect(doc.scripts).toHaveLength(0)
      expect(doc.querySelector('.mu-columns')?.getAttribute('style')).toMatch(/2fr.*1fr/)
      expect(doc.querySelector('.mu-column:first-child strong')?.textContent).toBe('Text')
      expect(doc.querySelector('.mu-column:last-child img')?.getAttribute('alt')).toBe('Ridge')
    }
  })

  it('exports both sides of comparisons and loads only the relevant standalone script', async() => {
    const source = '<!-- compare -->\n\n![Old](./before.jpg)\n![New](./after.jpg)\n\n<!-- /compare -->'
    const html = await exportStyledHTML(NO_MUYA, source, { printOptimization: false })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).toContain('function mountComparison')
    expect(doc.scripts[0].textContent).not.toMatch(/^export |mountGallery|\beval\s*\(/m)
    const print = await exportStyledHTML(NO_MUYA, source, { printOptimization: true })
    const printed = new DOMParser().parseFromString(print, 'text/html')
    expect(printed.scripts).toHaveLength(0)
    expect([...printed.querySelectorAll('.mu-compare img')].map(image => image.getAttribute('alt'))).toEqual(['Old', 'New'])
  })

  it('packs the same offline gallery controller only for interactive exports', async() => {
    const source = '<!-- gallery layout="carousel" -->\n\n![Valley](./peak.jpg)\n![Dusk](./night.jpg)\n\n<!-- /gallery -->'
    const html = await exportStyledHTML(NO_MUYA, source, { printOptimization: false })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelectorAll('.mu-gallery-carousel .mu-gallery-item')).toHaveLength(2)
    expect(doc.querySelector('figure > img')?.getAttribute('src')).toBe('file:///docs/peak.jpg')
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).toContain('function mountGallery')
    expect(doc.scripts[0].textContent).not.toMatch(/^export |\beval\s*\(/m)
    const print = await exportStyledHTML(NO_MUYA, source, { printOptimization: true })
    const printed = new DOMParser().parseFromString(print, 'text/html')
    expect(printed.querySelectorAll('.mu-gallery-item')).toHaveLength(2)
    expect(printed.scripts).toHaveLength(0)
  })

  it.each([false, true])('retains a static task summary without scripts (print %s)', async printOptimization => {
    const source = '<!-- progress -->\n\n- [x] Ready\n- [ ] Pending\n\n<!-- /progress -->'
    const html = await exportStyledHTML(NO_MUYA, source, { printOptimization })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.scripts).toHaveLength(0)
    expect(doc.querySelector('progress[max="2"][value="1"]')?.getAttribute('aria-label')).toBe('1 / 2')
    expect(doc.querySelector('.mu-progress-percent')?.textContent).toBe('50%')
    expect(doc.querySelectorAll('.mu-progress input[type="checkbox"]')).toHaveLength(2)
  })

  it('enhances steps only in standalone documents and keeps numbering independent of JavaScript', async() => {
    const html = await exportStyledHTML(NO_MUYA, steps + '\n\n<script>untrusted()</script>', { printOptimization: false })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelector('.mu-step-done > h3#start strong')?.textContent).toBe('Start')
    expect(doc.querySelectorAll('button.mu-step-toggle[disabled]')).toHaveLength(2)
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).toContain('mu-step-done')
    expect(doc.scripts[0].textContent).not.toContain('untrusted')
    const print = await exportStyledHTML(NO_MUYA, steps, { printOptimization: true })
    expect(print).not.toContain('<script')
    expect(print).toContain('data-step="2"')
    expect(print).toContain('<p>Done.</p>')
  })

  it('retains sanitized headings and all content before the tab script runs', async() => {
    const html = await exportStyledHTML(NO_MUYA, markdown + '\n\n<script>bad()</script>', { printOptimization: false })
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelector('.mu-export-tabs')?.previousElementSibling?.textContent).toBe('Intro')
    expect(doc.querySelector('h2#one strong')?.textContent).toBe('One')
    expect(doc.querySelector('.toc-list a[href="#two"]')?.textContent).toBe('Two')
    expect([...doc.querySelectorAll('.mu-export-panel > p')].map(p => p.textContent)).toEqual(['First', 'Second'])
    expect(doc.scripts).toHaveLength(1)
    expect(doc.scripts[0].textContent).not.toContain('bad()')
  })

  it('keeps print output expanded and omits scripts for documents without groups', async() => {
    const print = await exportStyledHTML(NO_MUYA, markdown, { printOptimization: true, editorLineWidth: '640px' })
    expect(print).toContain('<p>First</p>')
    expect(print).toContain('<p>Second</p>')
    expect(print).not.toMatch(/<script|mu-export-tabs|--export-line-width/)
    const plain = await exportStyledHTML(NO_MUYA, '## | Outside', { printOptimization: false })
    expect(plain).not.toContain('<script')
  })

  it.each(['720px', '65ch', '80%', '', '0px', '42em', '1px;color:red'])('resolves line width %j', async width => {
    const html = await exportStyledHTML(NO_MUYA, 'Text', { printOptimization: false, editorLineWidth: width })
    const expected = ['720px', '65ch', '80%'].includes(width) ? width : '100%'
    expect(html).toContain('--export-line-width:' + expected + '}')
  })
})

describe('exportStyledHTML — wrapper parity', () => {
  it('emits a self-contained document: inline <style> blocks, no CDN <link>', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi\n\ntext', {})

    // The engine inlines github-markdown-css / katex / prism as <style> blocks
    // by default (inlineStyles: true) instead of CDN <link rel="stylesheet">
    // tags — so a saved file renders offline / behind CSP.
    expect(out).toContain('<style>')
    expect(out).not.toMatch(/<link[^>]+rel="stylesheet"[^>]+href="https:\/\//)
    expect(out).not.toMatch(/href="https:\/\/cdnjs\.cloudflare\.com/)
  })

  it('wraps the rendered body in exactly one <article class="markdown-body"> with the rendered <h1>', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi\n\ntext', {})

    expect((out.match(/<article class="markdown-body">/g) || []).length).toBe(1)
    expect(out).toMatch(/<h1[^>]*\sid="hi"[^>]*>Hi<\/h1>/)
    expect(out).toContain('<p>text</p>')
  })

  it('cleanly replaces <body> exactly once (no duplicate <body>)', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi\n\ntext', {})

    expect((out.match(/<body>/g) || []).length).toBe(1)
    expect((out.match(/<\/body>/g) || []).length).toBe(1)
    const body = /<body>([\s\S]*)<\/body>/.exec(out)![1]
    expect(body).toContain('<article class="markdown-body">')
    expect(body).not.toContain('<body>')
  })

  it('preserves `$<` in the exported body', async() => {
    const out = await exportStyledHTML(NO_MUYA, 'literal `$<` text', {})

    expect((out.match(/<body>/g) || []).length).toBe(1)
    expect((out.match(/<\/body>/g) || []).length).toBe(1)
    expect((out.match(/<article class="markdown-body">/g) || []).length).toBe(1)
    expect(out).toContain('<p>literal <code>$&lt;</code> text</p>')
  })
})

describe('exportStyledHTML — [TOC] expansion and slug matching', () => {
  const MD = [
    '# Getting Started',
    '',
    '[TOC]',
    '',
    '## Installation',
    '',
    'first',
    '',
    '## Installation',
    '',
    'second',
    '',
    '## Use **bold** and [a link](http://x)'
  ].join('\n')

  it('replaces the rendered <p>[TOC]</p> with the toc list', async() => {
    const tocOptions = {}
    const out = await exportStyledHTML(NO_MUYA, MD, { tocOptions })

    expect(out).toContain('toc-container')
    expect(out).toContain('Table of Contents')
    expect(out).not.toMatch(/<p>\s*\[TOC\]\s*<\/p>/i)
  })

  it('dedups repeated headings: two "Installation" → installation / installation-1, with matching anchors', async() => {
    const tocOptions = {}
    const out = await exportStyledHTML(NO_MUYA, MD, { tocOptions })

    const ids = [...out.matchAll(/<h[1-6][^>]*\sid="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toEqual([
      'getting-started',
      'installation',
      'installation-1',
      'use-bold-and-a-link'
    ])

    expect(out).toContain('href="#installation"')
    expect(out).toContain('href="#installation-1"')
    expect(ids).toContain('installation')
    expect(ids).toContain('installation-1')
  })

  it('a heading with inline markup produces a TOC anchor that matches the heading id (#4811)', async() => {
    const tocOptions = {}
    const out = await exportStyledHTML(NO_MUYA, MD, { tocOptions })

    const hrefs = [...out.matchAll(/href="#([^"]+)"/g)].map((m) => m[1])
    const ids = [...out.matchAll(/<h[1-6][^>]*\sid="([^"]+)"/g)].map((m) => m[1])

    expect(hrefs).toContain('use-bold-and-a-link')
    expect(ids).toContain('use-bold-and-a-link')
    expect(hrefs).not.toContain('use-bold-and-a-linkhttpx')
  })

  it('uses exported IDs when a nested heading consumes a duplicate slug', async() => {
    const out = await exportStyledHTML(NO_MUYA, '[TOC]\n\n> ## Intro\n\n## Intro', { tocOptions: {} })
    const doc = new DOMParser().parseFromString(out, 'text/html')
    const headings = [...doc.querySelectorAll('h2')]
    const links = [...doc.querySelectorAll('.toc-container a')]

    expect(headings.map(heading => heading.id)).toEqual(['intro', 'intro-1'])
    expect(links.map(link => link.getAttribute('href'))).toEqual(['#intro', '#intro-1'])
  })

  it('preserves explicit HTML heading IDs and their collisions', async() => {
    const markdown = '[TOC]\n\n<h2 id="intro">Custom title</h2>\n\n## Intro'
    const out = await exportStyledHTML(NO_MUYA, markdown, { tocOptions: {} })
    const doc = new DOMParser().parseFromString(out, 'text/html')

    expect([...doc.querySelectorAll('.toc-container a')].map(link => [link.textContent, link.getAttribute('href')]))
      .toEqual([['Custom title', '#intro'], ['Intro', '#intro-1']])
  })

  it('escapes explicit heading IDs when writing TOC href attributes', async() => {
    const out = await exportStyledHTML(NO_MUYA, '[TOC]\n\n<h2 id="a&quot;b">Quoted</h2>', { tocOptions: {} })
    const doc = new DOMParser().parseFromString(out, 'text/html')
    const link = doc.querySelector('.toc-container a')

    expect(doc.querySelector('h2')?.id).toBe('a"b')
    expect(link?.getAttribute('href')).toBe('#a"b')
    expect(link?.getAttributeNames()).toEqual(['class', 'href'])
  })

  it('keeps heading formatting without nesting source links inside TOC links', async() => {
    const markdown = '[TOC]\n\n## Use **bold** and [a link](https://example.com)'
    const out = await exportStyledHTML(NO_MUYA, markdown, { tocOptions: {} })
    const doc = new DOMParser().parseFromString(out, 'text/html')
    const links = doc.querySelectorAll('.toc-container a')

    expect(links).toHaveLength(1)
    expect(links[0].textContent).toBe('Use bold and a link')
    expect(links[0].querySelector('strong')?.textContent).toBe('bold')
    expect(links[0].getAttribute('href')).toBe(`#${doc.querySelector('h2')?.id}`)
  })

  it.each([
    ['![Logo](./logo.png)', 'Logo'],
    ['$x^2$', 'x^2'],
    [String.raw`$\frac{a}{b}$ and $\alpha_1$`, String.raw`\frac{a}{b} and \alpha_1`],
    ['$x < y$', 'x < y'],
    ['![A < B & C](./logo.png)', 'A < B & C'],
    ['**Energy** $E = mc^2$ and ![Logo](./logo.png)', 'Energy E = mc^2 and Logo']
  ])('keeps a readable TOC label for %s', async(heading, expectedLabel) => {
    const out = await exportStyledHTML(NO_MUYA, `[TOC]\n\n## ${heading}`, { tocOptions: {} })
    const doc = new DOMParser().parseFromString(out, 'text/html')
    const link = doc.querySelector('.toc-container a')

    expect(link?.textContent).toBe(expectedLabel)
    expect(link?.getAttribute('href')).toBe(`#${doc.querySelector('h2')?.id}`)
    expect(link?.querySelector('img, .katex, a')).toBeNull()
    if (heading.includes('**Energy**')) {
      expect(link?.querySelector('strong')?.textContent).toBe('Energy')
    }
  })

  it('does not inject the toc when the document has no [TOC] marker', async() => {
    const tocOptions = {}
    const out = await exportStyledHTML(NO_MUYA, '# Getting Started\n\n## Installation\n', {
      tocOptions
    })

    expect(new DOMParser().parseFromString(out, 'text/html').querySelector('.toc-container')).toBeNull()
  })
})

describe('exportStyledHTML — header/footer assembly', () => {
  it('type:2 + headerFooterStyled:true → styled page table with all parts', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi', {
      header: { type: 2, left: 'L', center: 'C', right: 'R' },
      footer: { type: 2, center: 'FC' },
      headerFooterStyled: true
    })

    expect(out).toContain('page-container')
    expect(out).toMatch(/class="page-header\s+styled"/)
    expect(out).toContain('header-content-left')
    expect(out).toContain('header-content-right')
    expect(out).toMatch(/<div class="header-content">C<\/div>/)
    expect(out).toContain('page-footer-fake')
    expect(out).toMatch(/class="page-footer\s+styled"/)
    expect(out).toMatch(/<div class="footer-content">FC<\/div>/)
  })

  it('type:1 + headerFooterStyled:false → single + simple', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi', {
      header: { type: 1, center: 'C' },
      headerFooterStyled: false
    })

    expect(out).toContain('page-container')
    expect(out).toMatch(/page-header[^"]*single/)
    expect(out).toMatch(/page-header[^"]*simple/)
  })

  it('no header/footer → no page-container table', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi', {})

    expect(out).not.toContain('page-container')
    expect(out).not.toContain('page-footer')
    const body = /<body>([\s\S]*)<\/body>/.exec(out)![1]
    expect(body.trim()).toMatch(/^<article class="markdown-body">/)
  })

  it('a footer alone still builds the page table (real footer + fake footer row)', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi', {
      footer: { type: 2, center: 'only-footer' }
    })

    expect(out).toContain('page-container')
    expect(out).toContain('page-footer-fake')
    expect(out).toMatch(/class="page-footer"/)
    expect(out).toContain('only-footer')
  })
})

describe('exportStyledHTML — text direction (issue #4553)', () => {
  it('sets dir="rtl" on the exported <html> when dir is "rtl"', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# سلام\n\nمتن', { dir: 'rtl' })

    expect(out).toMatch(/<html lang="en" dir="rtl">/)
  })

  it('forwards dir="auto" to the exported <html>', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Hi', { dir: 'auto' })

    expect(out).toMatch(/<html lang="en" dir="auto">/)
  })

  it('leaves the default LTR export without a dir attribute', async() => {
    const ltr = await exportStyledHTML(NO_MUYA, '# Hi', { dir: 'ltr' })
    const none = await exportStyledHTML(NO_MUYA, '# Hi', {})

    expect(ltr).toContain('<html lang="en">')
    expect(ltr).not.toMatch(/<html[^>]+dir=/)
    expect(none).not.toMatch(/<html[^>]+dir=/)
  })
})

describe('exportStyledHTML — relative image paths', () => {
  it('rewrites a relative img src to an absolute file:// URL (issue 230)', async() => {
    // window.DIRNAME is stubbed to '/docs', so `./a.png` resolves against it.
    const out = await exportStyledHTML(NO_MUYA, '![alt](./a.png)', {})

    expect(out).toMatch(/<img[^>]+src="file:\/\/\/docs\/a\.png"/)
    expect(out).not.toContain('src="./a.png"')
    expect(out).toContain('alt="alt"')
  })

  it('resolves Windows separators in Markdown image destinations (#5714)', async() => {
    const filename = '90ddb94aced7dd9421a1dc67e76a83c9f0a77378.png'
    const out = await exportStyledHTML(NO_MUYA, `![](assets\\${filename})`, {})

    expect(out).toContain(`src="file:///docs/assets/${filename}"`)
  })

  it('keeps a Windows drive image path as a file:// URL (#3323)', async() => {
    const out = await exportStyledHTML(NO_MUYA, '![alt](<C:\\Users\\Alice\\My Pictures\\a.png>)', {})

    expect(out).toContain('src="file:///C:/Users/Alice/My%20Pictures/a.png"')
  })

  it('resolves a raw <img> tag, as written for resized images', async() => {
    const out = await exportStyledHTML(NO_MUYA, '<img src="./a.png" width="200">', {})

    expect(out).toMatch(/<img[^>]+src="file:\/\/\/docs\/a\.png"/)
  })

  it('leaves a remote http(s) img src untouched', async() => {
    const out = await exportStyledHTML(NO_MUYA, '![alt](https://example.com/a.png)', {})

    expect(out).toMatch(/<img[^>]+src="https:\/\/example\.com\/a\.png"/)
    expect(out).not.toContain('file://')
  })
})

describe('exportStyledHTML — relative link paths (#1688)', () => {
  it('rewrites a relative <a href> to an absolute file:// URL', async() => {
    // window.DIRNAME is stubbed to '/docs', so `./my_file.pdf` resolves against it.
    const out = await exportStyledHTML(NO_MUYA, '[doc](./my_file.pdf)', {})

    expect(out).toMatch(/<a[^>]+href="file:\/\/\/docs\/my_file\.pdf"/)
    expect(out).not.toContain('href="./my_file.pdf"')
  })

  it('leaves a remote http(s) link untouched', async() => {
    const out = await exportStyledHTML(NO_MUYA, '[site](https://example.com/p)', {})

    expect(out).toMatch(/<a[^>]+href="https:\/\/example\.com\/p"/)
    expect(out).not.toContain('file://')
  })

  it('leaves an in-page fragment anchor untouched', async() => {
    const out = await exportStyledHTML(NO_MUYA, '# Heading\n\n[jump](#heading)', {})

    expect(out).toContain('href="#heading"')
    expect(out).not.toContain('file://')
  })
})

describe('exportStyledHTML — editor theme parity', () => {
  const EDITOR_THEME = { css: ':root { --themeColor: #396953; }', dark: false, useThemeFont: true }
  const MUYA_FULL = {
    options: {
      footnote: true,
      githubAlerts: true,
      inlineDiff: true,
      fancyLists: true,
      wrapCodeBlocks: true
    }
  }

  it('captures active theme, independent code block theme, and custom CSS together', () => {
    const addStyle = (id: string, text: string) => {
      const style = document.createElement('style')
      style.id = id
      style.textContent = text
      document.head.append(style)
      return style
    }
    const themeEl = addStyle(THEME_STYLE_ID, ':root { --editorColor: #222; }')
    const codeEl = addStyle('code-block-theme-style', 'pre.mu-code-block { background: #111; }')
    const customEl = addStyle('custom-styles', '.mu-paragraph { letter-spacing: 0.02em; }')
    try {
      const captured = capturePdfEditorTheme(true)
      expect(captured?.css).toContain('--editorColor: #222')
      expect(captured?.css).toContain('pre.mu-code-block { background: #111; }')
      expect(captured?.css).toContain('.mu-paragraph { letter-spacing: 0.02em; }')
      expect(captured?.useThemeFont).toBe(true)
    } finally {
      themeEl.remove()
      codeEl.remove()
      customEl.remove()
    }
  })

  it('wraps tables with sizing classes and cell hooks matching the editor', async() => {
    const markdown = [
      '| Default | Aligned |\n| --- | ---: |\n| A | B |',
      '<!-- table-layout: col-widths="1:120,2:160" -->\n| Sized | Two |\n| --- | --- |\n| 1 | 2 |',
      '<!-- table-layout: col-widths="1:120,2:100%" -->\n| Fixed | Fill |\n| --- | --- |\n| 1 | 2 |'
    ].join('\n\n')
    const out = await exportStyledHTML(MUYA_FULL, markdown, {
      printOptimization: false,
      editorTheme: EDITOR_THEME
    })
    const doc = new DOMParser().parseFromString(out, 'text/html')
    const figures = [...doc.querySelectorAll('figure.mu-table')]
    expect(figures).toHaveLength(3)

    const [normal, sized, fill] = figures.map(fig => fig.querySelector('table'))
    expect(normal?.classList.contains('mu-table-inner')).toBe(true)
    expect(normal?.classList.contains('mu-table-sized')).toBe(false)
    expect(normal?.classList.contains('mu-table-fill')).toBe(false)
    expect(normal?.querySelectorAll('.mu-table-cell')).toHaveLength(4)
    expect(sized?.classList.contains('mu-table-sized')).toBe(true)
    expect(fill?.classList.contains('mu-table-fill')).toBe(true)
  })

  it('aligns tight lists, loose task lists, and ordered/fancy list attributes with editor selectors', async() => {
    const markdown = [
      '1. First\n2. Second',
      'a) Alpha\nb) Beta',
      '- [x] Tight done\n- [ ] Tight todo',
      'Between',
      '- [x] Loose done\n\n- [ ] Loose todo',
      'Before nested',
      '- Parent\n  - Child'
    ].join('\n\n')
    const out = await exportStyledHTML(MUYA_FULL, markdown, {
      printOptimization: false,
      editorTheme: EDITOR_THEME
    })
    const doc = new DOMParser().parseFromString(out, 'text/html')

    const ordered = doc.querySelectorAll('ol.mu-order-list')
    expect(ordered[0]?.getAttribute('data-delimiter')).toBe('.')
    expect(ordered[0]?.hasAttribute('data-style')).toBe(false)
    expect(ordered[0]?.querySelector('li > p.mu-paragraph')?.textContent).toBe('First')

    expect(ordered[1]?.getAttribute('data-style')).toBe('lower-alpha')
    expect(ordered[1]?.getAttribute('data-delimiter')).toBe(')')

    const taskLists = doc.querySelectorAll('ul.mu-task-list')
    expect(taskLists).toHaveLength(2)
    for (const list of taskLists) {
      expect(list.classList.contains('mu-bullet-list')).toBe(false)
      const items = [...list.querySelectorAll(':scope > li')]
      expect(items).toHaveLength(2)
      expect(items[0].classList.contains('mu-task-list-item')).toBe(true)
      expect(items[0].classList.contains('mu-list-item')).toBe(false)
      expect(items[0].firstElementChild?.matches('input.mu-task-list-checkbox.mu-checkbox-checked')).toBe(true)
      expect(items[0].querySelector(':scope > p.mu-paragraph')?.textContent).toContain('done')
      expect(items[1].firstElementChild?.matches('input.mu-task-list-checkbox:not(.mu-checkbox-checked)')).toBe(true)
      expect(items[1].querySelector(':scope > p.mu-paragraph')?.textContent).toContain('todo')
    }

    const parentItem = doc.querySelector('ul.mu-bullet-list > li.mu-list-item')
    expect(parentItem?.querySelector(':scope > p.mu-paragraph')?.textContent).toBe('Parent')
    expect(parentItem?.querySelector(':scope > ul.mu-bullet-list > li > p.mu-paragraph')?.textContent).toBe('Child')
  })

  it('unwraps annotated code blocks, styles front matter, and preserves fold summaries and footnotes', async() => {
    const markdown = [
      '---\ntitle: Demo\n---',
      '```ts title="app.ts" {1}\nconst x = 1\n```',
      '<!-- fold -->\n\n### Fold heading\n\nInside fold\n\n<!-- /fold -->',
      'Text with **bold**, *em*, {+add+}, [-del-], and ref[^1].\n\n[^1]: Footnote body.'
    ].join('\n\n')
    const out = await exportStyledHTML(MUYA_FULL, markdown, {
      printOptimization: false,
      editorTheme: EDITOR_THEME
    })
    const doc = new DOMParser().parseFromString(out, 'text/html')

    expect(doc.querySelector('.mu-editor')?.classList.contains('mu-code-wrap')).toBe(true)
    expect(doc.querySelector('pre.front-matter')?.classList.contains('mu-frontmatter')).toBe(true)

    expect(doc.querySelector('figure.mu-export-code')).toBeNull()
    const annotated = doc.querySelector('pre.mu-code-block.mu-code-panel.mu-code-block-annotated')
    expect(annotated?.querySelector(':scope > span.mu-code-block-title')?.textContent).toBe('app.ts')
    expect(annotated?.querySelector(':scope > code.mu-code .mu-export-code-highlight')).not.toBeNull()

    const foldHeading = doc.querySelector('details.mu-export-fold > summary > h3')
    expect(foldHeading).not.toBeNull()
    expect(foldHeading?.classList.contains('mu-atx-heading')).toBe(false)
    expect(foldHeading?.querySelector('.mu-content')).toBeNull()

    expect(doc.querySelector('strong.mu-inline-rule')?.textContent).toBe('bold')
    expect(doc.querySelector('em.mu-inline-rule')?.textContent).toBe('em')
    expect(doc.querySelector('ins.mu-inline-rule.mu-inline-diff-addition')?.textContent).toBe('add')
    expect(doc.querySelector('del.mu-inline-rule.mu-inline-diff-deletion')?.textContent).toBe('del')

    expect(doc.querySelector('sup.footnote-ref > a')?.classList.contains('mu-link')).toBe(false)
    expect(doc.querySelector('a.footnote-backref')?.classList.contains('mu-link')).toBe(false)
    expect(doc.querySelector('section.footnotes > ol')?.hasAttribute('data-delimiter')).toBe(false)
  })
})
