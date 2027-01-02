import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import katex from 'katex'
import { describe, expect, it, vi } from 'vitest'
import { linearMath } from '@/util/pptxMath'
import { parseHighlightedCodeLines } from '@/util/exportPptx'
import { compactPreviewUrl, withImageStorage } from '@shared/diskImage'
import { parsePptxMarkdown } from '@shared/pptxMarkdown'
import {
  parseCssColor,
  parsePptxInlineStyle,
  resolveCssColorHex,
  resolveRunFontSize,
  resolveSafeFontFace
} from '@shared/pptxInlineStyle'
import { encodeCompactImage } from 'main_renderer/filesystem/compactImage/codec'
import { storeDiskImage, stageCompactImage } from 'main_renderer/filesystem/diskImage'
import { readZipEntries, slidePictures } from '../../pptx'
import {
  buildSlidesFromMarkdown,
  computeContentSlideLayout,
  computeCoverSlideLayout,
  computeSectionSlideLayout,
  diagramBlockKey,
  estimateBlockHeight,
  getSlideDimensions
} from '../../../src/main/filesystem/pptxSlides'
import { pptxCodeBlockKey } from '@shared/types/pptxExport'
import { renderExportPPTX } from '../../../src/main/filesystem/pptxExport'

let userData: string
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('electron-log', () => ({ default: { warn: vi.fn() } }))
vi.mock('@muyajs/core', () => ({ getKatexExportCss: vi.fn() }))

// Valid 1x1 transparent PNG
const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

describe('pptxSlides heading pagination', () => {
  it('builds a cover slide from YAML front matter and splits H1 sections and H2 slides', () => {
    const md = [
      '---',
      'title: Quarterly Review',
      'subtitle: Engineering & Product',
      'author: AutumnMark Team',
      'date: 2026-12-16',
      '---',
      '',
      '# Architecture',
      '',
      'High-level overview of the platform.',
      '',
      '## Key Highlights',
      '',
      '### Performance',
      '',
      '- Fast startup',
      '- **Editable** slides with `code`',
      '',
      '<!-- notes: Emphasize native editability during the demo -->',
      '',
      '## Next Steps',
      '',
      '1. Ship v1',
      '2. Gather feedback'
    ].join('\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2 })
    expect(slides).toHaveLength(4)
    expect(slides[0].kind).toBe('cover')
    expect(slides[0].title).toBe('Quarterly Review')
    expect(slides[0].subtitle).toBe('Engineering & Product')
    expect(slides[0].meta).toEqual(['AutumnMark Team', '2026-12-16'])

    expect(slides[1].kind).toBe('section')
    expect(slides[1].title).toBe('Architecture')
    expect(slides[1].subtitle).toBe('High-level overview of the platform.')

    expect(slides[2].kind).toBe('content')
    expect(slides[2].title).toBe('Key Highlights')
    expect(slides[2].blocks[0].type).toBe('subheading')
    expect(slides[2].blocks[1].type).toBe('list')
    expect(slides[2].notes).toEqual(['Emphasize native editability during the demo'])

    expect(slides[3].kind).toBe('content')
    expect(slides[3].title).toBe('Next Steps')
  })

  it('splits only on H1 when headingLevel is 1', () => {
    const md = [
      '# Slide One',
      '## Subheading A',
      'Body text',
      '# Slide Two',
      '## Subheading B',
      '- Bullet 1'
    ].join('\n\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 1 })
    expect(slides).toHaveLength(2)
    expect(slides[0].kind).toBe('content')
    expect(slides[0].title).toBe('Slide One')
    expect(slides[0].blocks.some(b => b.type === 'subheading' && b.text === 'Subheading A')).toBe(true)
    expect(slides[1].title).toBe('Slide Two')
  })

  it('falls back to the shallowest heading level when no headings match headingLevel', () => {
    const md = [
      '### Alpha',
      'First body',
      '### Beta',
      'Second body'
    ].join('\n\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2 })
    expect(slides).toHaveLength(2)
    expect(slides[0].title).toBe('Alpha')
    expect(slides[1].title).toBe('Beta')
  })

  it('upgrades a section heading to a content slide when rich body blocks follow directly', () => {
    const md = [
      '# Overview',
      '',
      '- Point A',
      '- Point B',
      '',
      '## Details',
      '',
      'More info'
    ].join('\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2 })
    expect(slides).toHaveLength(2)
    expect(slides[0].kind).toBe('content')
    expect(slides[0].blocks).toHaveLength(1)
    expect(slides[0].blocks[0].type).toBe('list')
  })

  it('auto-paginates long lists and tall tables with repeated headers', () => {
    const longList = Array.from({ length: 24 }, (_, i) => `- Item ${i + 1}: detailed point for presentation`).join('\n')
    const tableRows = Array.from({ length: 20 }, (_, i) => `| Row ${i + 1} | Value ${i + 1} | Notes ${i + 1} |`).join('\n')
    const md = [
      '## Long List',
      '',
      longList,
      '',
      '## Big Table',
      '',
      '| Name | Metric | Notes |',
      '| --- | --- | --- |',
      tableRows
    ].join('\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2, aspectRatio: '16x9' })
    const listSlides = slides.filter(s => s.title === 'Long List')
    const tableSlides = slides.filter(s => s.title === 'Big Table')

    expect(listSlides.length).toBeGreaterThan(1)
    expect(listSlides[0].partIndex).toBe(1)
    expect(listSlides[0].partTotal).toBe(listSlides.length)

    expect(tableSlides.length).toBeGreaterThan(1)
    for (const s of tableSlides) {
      expect(s.blocks[0].type).toBe('table')
      if (s.blocks[0].type === 'table') {
        expect(s.blocks[0].headers).toHaveLength(3)
      }
    }
  })

  it('recognizes GitHub alerts, task lists, and ignores standalone [TOC]', () => {
    const md = [
      '## Features',
      '',
      '[TOC]',
      '',
      '> [!WARNING]',
      '> Watch out for breaking changes.',
      '',
      '- [x] Done task',
      '- [ ] Pending task'
    ].join('\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2 })
    expect(slides).toHaveLength(1)
    expect(slides[0].blocks).toHaveLength(2)
    expect(slides[0].blocks[0]).toMatchObject({ type: 'blockquote', alertKind: 'WARNING' })
    expect(slides[0].blocks[1]).toMatchObject({
      type: 'list',
      items: [
        expect.objectContaining({ checked: true }),
        expect.objectContaining({ checked: false })
      ]
    })
  })
})

describe('renderExportPPTX', () => {
  it('generates a valid editable PPTX containing native text, tables, notes, and embedded images', async() => {
    const mermaidCode = 'graph TD\n  A-->B'
    const md = [
      '# Product Launch',
      '',
      'AutumnMark Native PPTX Export',
      '',
      '## Core Capabilities',
      '',
      '- **Editable** text boxes and lists',
      '- Links like [AutumnMark](https://example.com)',
      '',
      '| Feature | Status |',
      '| --- | --- |',
      '| Headings | Ready |',
      '| Tables | Ready |',
      '',
      '<!-- notes: Remind audience that every text box is editable -->',
      '',
      '## Visuals & Code',
      '',
      '```ts',
      'const slides = exportPptx(markdown)',
      '```',
      '',
      '```mermaid',
      mermaidCode,
      '```',
      '',
      `![Tiny Sample](${SAMPLE_PNG_DATA_URL})`
    ].join('\n')

    const buffer = await renderExportPPTX(md, {
      aspectRatio: '16x9',
      headingLevel: 2,
      theme: 'ocean',
      showSlideNumbers: true,
      renderedDiagrams: {
        [diagramBlockKey('mermaid', mermaidCode)]: {
          dataUrl: SAMPLE_PNG_DATA_URL,
          width: 400,
          height: 240
        }
      }
    })

    expect(buffer.length).toBeGreaterThan(2000)
    // ZIP magic bytes: PK\x03\x04
    expect(buffer.subarray(0, 4).toString('binary')).toBe('PK\x03\x04')

    const entries = readZipEntries(buffer)
    const slideFiles = [...entries.keys()].filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    expect(slideFiles.length).toBeGreaterThanOrEqual(3)

    const allSlideXml = slideFiles.map(f => entries.get(f)?.toString('utf8') ?? '').join('\n')
    // Native editable text runs
    expect(allSlideXml).toContain('<a:t>Product Launch</a:t>')
    expect(allSlideXml).toContain('<a:t>Core Capabilities</a:t>')
    expect(allSlideXml).toContain('<a:t>Editable</a:t>')
    // Native PowerPoint table element
    expect(allSlideXml).toContain('<a:tbl>')
    expect(allSlideXml).toContain('<a:t>Headings</a:t>')
    // Native code text
    expect(allSlideXml).toContain('const slides = exportPptx(markdown)')

    // Native speaker notes XML
    const notesFiles = [...entries.keys()].filter(name => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name))
    expect(notesFiles.length).toBeGreaterThanOrEqual(1)
    const allNotesXml = notesFiles.map(f => entries.get(f)?.toString('utf8') ?? '').join('\n')
    expect(allNotesXml).toContain('Remind audience that every text box is editable')

    // Embedded images (diagram + inline PNG)
    const pictures = slidePictures(entries)
    expect(pictures).toHaveLength(2)
    for (const picture of pictures) {
      expect(picture.data).toEqual(Buffer.from(SAMPLE_PNG_DATA_URL.split(',')[1], 'base64'))
    }
  })

  it('supports dark, academic, and 4x3 layouts without throwing', async() => {
    const md = '# Title\n\n## Slide\n\nHello **world**\n\n$$E = mc^2$$'
    const darkBuf = await renderExportPPTX(md, { theme: 'dark', aspectRatio: '4x3' })
    const academicBuf = await renderExportPPTX(md, { theme: 'academic', aspectRatio: '16x10' })

    expect(darkBuf.subarray(0, 4).toString('binary')).toBe('PK\x03\x04')
    expect(academicBuf.subarray(0, 4).toString('binary')).toBe('PK\x03\x04')
  })
})

describe('PPTX math and media', () => {
  it('keeps simple formula-only list items in the same native list', async() => {
    const md = '- $E = mc^2$\n- $F = ma$\n- [x] \\(x_1\\)'
    const mathOptions = { texMathSingleBackslash: true }
    const { formulas } = parsePptxMarkdown(md, { mathOptions })
    expect([...formulas.keys()]).toEqual(['inline\nE = mc^2', 'inline\nF = ma', 'inline\nx_1'])
    expect([...formulas.values()].every(f => !f.display)).toBe(true)
    const renderedMath = {
      'inline\nE = mc^2': { text: 'E=mc²' },
      'inline\nF = ma': { text: 'F=ma' },
      'inline\nx_1': { text: 'x₁' }
    }
    const [slide] = buildSlidesFromMarkdown(md, { mathOptions, renderedMath })
    expect(slide.blocks).toMatchObject([{ type: 'list', items: [
      { runs: [{ text: 'E=mc²' }] }, { runs: [{ text: 'F=ma' }] }, { checked: true, runs: [{ text: 'x₁' }] }
    ] }])
    const entries = readZipEntries(await renderExportPPTX(md, { mathOptions, renderedMath }))
    const xml = entries.get('ppt/slides/slide1.xml')?.toString()
    expect(xml).toContain('<a:buChar')
    expect(xml).toContain('☑')
    expect(xml).not.toContain('<p:pic>')
  })

  it.each([
    ['E=mc^2', true], ['x_1', true], ['\\sum_{i=1}^n x_i', false], ['\\int_0^1 x^2 dx', false],
    ['\\mathbb{R}^n', false], ['\\mathbf{v}', false], ['\\color{red}{x}', false]
  ] as const)('chooses editable text only for simple MathML in %s', (tex, simple) => {
    const host = document.createElement('div')
    katex.render(tex, host, { output: 'mathml' })
    const root = host.querySelector('semantics')?.firstElementChild
    if (!root) throw new Error('Missing KaTeX semantics')
    expect(linearMath(root).simple).toBe(simple)
  })

  it('keeps unquoted self-closing images and accepts padding only after complete PNG chunks', async() => {
    expect(parsePptxMarkdown('<img src=foo.png/>').images).toEqual(['foo.png'])
    const source = Buffer.from(SAMPLE_PNG_DATA_URL.split(',')[1], 'base64')
    const padded = Buffer.concat([source, Buffer.alloc(8)])
    const damaged = source.subarray(0, -6)
    const md = [padded, damaged].map(bytes => '![](data:image/png;base64,' + bytes.toString('base64') + ')').join(' ')
    const pictures = slidePictures(readZipEntries(await renderExportPPTX(md)))
    expect(pictures).toHaveLength(1)
    expect(pictures[0].data).toEqual(padded)
  })

  it('matches the editor syntax flags and ignores prices, escapes, code and front matter', () => {
    const md = [
      '---\ntitle: $ignored$\n---',
      'From $13B to $24B, \\$3 and `$x$` or $a_i^2$.',
      '~~$a_i^2$~~', '$$\\frac{1}{2}$$', '$$\n\\begin{aligned}a&=1\\\\\nb&=2\\end{aligned}\n$$',
      '```js\n$code$\n```',
      ...['math', 'latex', 'katex'].map(lang => '```' + lang + '\n' + lang + '\n```')
    ].join('\n\n')
    expect([...parsePptxMarkdown(md).formulas.keys()]).toEqual([
      'inline\na_i^2', 'display\n\\frac{1}{2}', 'display\n\\begin{aligned}a&=1\\\\\nb&=2\\end{aligned}',
      'display\nmath', 'display\nlatex', 'display\nkatex'
    ])

    const modes = 'Ignore $x$ and $$y$$ but show $`g`$, \\(a\\), \\[b\\], \\\\(c\\\\) and \\\\[d\\\\].'
    const mathOptions = {
      texMathDollars: false, texMathGfm: true, texMathSingleBackslash: true, texMathDoubleBackslash: true
    }
    expect([...parsePptxMarkdown(modes, { mathOptions }).formulas.keys()]).toEqual([
      'inline\ng', 'inline\na', 'display\nb', 'inline\nc', 'display\nd'
    ])
    expect(parsePptxMarkdown('$$z$$ and \\(n\\)', { mathOptions: { texMathDollars: false } }).formulas.size).toBe(0)
  })

  it('keeps media in reading order across headings, inline links, lists, quotations, HTML and references', () => {
    const markdown = [
      '# Gallery', 'Before [![A](a.png)](https://example.org)![B][b] **after**',
      '- item ![C](c.png)\n- next', '> quoted <img src="d.png"> end',
      '<div align="center"><img alt="E" src="e.png"><img src=f.png></div>',
      '<figure><img src="g.png"><figcaption>Details</figcaption></figure>',
      '<!-- <img src="private.png"> -->', '[b]: b.png', '## End'
    ].join('\n\n')
    const parsed = parsePptxMarkdown(markdown)
    const sources = [...'abcdefg'].map(c => c + '.png')
    expect(parsed.images).toEqual(sources)
    const slides = buildSlidesFromMarkdown(markdown)
    expect(slides[0].kind).toBe('content')
    const blocks = slides.flatMap(s => s.blocks)
    expect(blocks.filter(b => b.type === 'image').map(b => b.src)).toEqual(sources)
    expect(blocks.slice(0, 4)).toMatchObject([
      { type: 'paragraph', runs: [{ text: 'Before' }] },
      { type: 'image', alt: 'A' },
      { type: 'image', alt: 'B' },
      { type: 'paragraph', runs: expect.arrayContaining([{ text: 'after', bold: true }]) }
    ])
    expect(blocks.at(-1)).toMatchObject({ type: 'paragraph', runs: [{ text: 'Details' }] })
  })

  it('embeds the original bytes from local, inline, compact, and staged sources', async() => {
    userData = await mkdtemp(join(tmpdir(), 'pptx-images-'))
    try {
      const png = Buffer.from(SAMPLE_PNG_DATA_URL.split(',')[1], 'base64')
      const file = join(userData, '图 1.png')
      await writeFile(file, png)
      const marker = await storeDiskImage(Readable.from([png]), 'image/png')
      const compact = encodeCompactImage(png, 'image/png')
      const digest = createHash('sha256').update(compact, 'utf16le').digest('hex')
      const staged = await stageCompactImage(Readable.from([compact]), 'image/png', digest)
      const sources = [
        '图%201.png?cache=2#top', '<图 1.png>', '<' + file + '>', pathToFileURL(file).href + '?v=3#ref',
        SAMPLE_PNG_DATA_URL, compact, withImageStorage(marker, 'compact'), staged, compactPreviewUrl('image/png', digest)
      ]
      const markdown = sources.map((src, i) => '![photo' + i + '](' + src + ')').join('\n')
      const entries = readZipEntries(await renderExportPPTX(markdown, {}, join(userData, 'report.md')))
      const pictures = slidePictures(entries)
      expect(pictures).toHaveLength(sources.length)
      for (const picture of pictures) expect(picture.data).toEqual(png)
      const invalid = marker.replace(/am-size=\d+/, 'am-size=1')
      const damaged = readZipEntries(await renderExportPPTX('![](' + invalid + ')'))
      expect(slidePictures(damaged)).toHaveLength(0)
      expect(damaged.get('ppt/slides/slide1.xml')?.toString()).not.toContain('~ami-')
    } finally {
      await rm(userData, { recursive: true, force: true })
    }
  })

  it('paginates tall formulas, leaves surrounding text editable and isolates missing pictures', async() => {
    const image = { dataUrl: SAMPLE_PNG_DATA_URL, width: 200, height: 600, heightInches: 3.25 }
    const renderedMath = {
      'inline\nx^2': { text: 'x²' },
      'inline\n\\frac{1}{2}': { text: '(1)/(2)', image },
      'display\ny': { text: 'y', image }
    }
    const md = [
      '## Test $x^2$', 'From $\\frac{1}{2}$ to $x^2$', '$$y$$', '$$\\badcommand$$',
      '|Area|Ratio|\n|--|--|\n|$x^2$|$\\frac{1}{2}$|',
      '![](https://example.org/private?token=secret) ![](data:image/png;base64,AAAA) ![](missing.png)',
      '![converted](https://example.org/converted.webp)'
    ].join('\n\n')
    const slides = buildSlidesFromMarkdown(md, { renderedMath })
    expect(slides[0].title).toBe('Test x²')
    expect(slides[0].blocks.map(b => b.type)).toEqual(['paragraph', 'math'])
    expect(slides[1].blocks[0]).toMatchObject({ type: 'paragraph', runs: [{ text: 'to x²' }] })
    const entries = readZipEntries(await renderExportPPTX(md, {
      renderedMath, renderedImages: { 3: SAMPLE_PNG_DATA_URL }
    }))
    const pictures = slidePictures(entries)
    expect(pictures).toHaveLength(3)
    const xml = [...entries].filter(([path]) => /^ppt\/slides\//.test(path)).map(([, data]) => data.toString()).join('')
    expect(xml).toContain('<a:t>\\badcommand</a:t>')
    expect(xml).toContain('<a:t>(1)/(2)</a:t>')
    expect(xml).toContain('[Image: unavailable]')
    expect(xml).not.toMatch(/secret|example\.org|base64|missing\.png|~ami-/)
  })
})

describe('PPTX inline styles, Muya syntax, and code highlighting', () => {
  it('normalizes CSS colors, font sizes, and XML-safe font families while ignoring unsafe values', () => {
    expect(parseCssColor('#f0a')).toEqual({ r: 255, g: 0, b: 170, a: 1 })
    expect(resolveCssColorHex('rgb(211, 47, 47)', 'FFFFFF')).toBe('D32F2F')
    expect(resolveCssColorHex('rgba(255, 0, 0, 0.5)', 'FFFFFF')).toBe('FF8080')
    expect(resolveCssColorHex('hsl(120, 100%, 25%)', 'FFFFFF')).toBe('008000')
    expect(resolveCssColorHex('crimson', 'FFFFFF')).toBe('DC143C')
    expect(resolveCssColorHex('transparent', 'FFFFFF')).toBeUndefined()
    expect(parseCssColor('expression(alert(1))')).toBeNull()

    expect(resolveRunFontSize({ kind: 'pt', value: 24 * 0.75 }, 15.5)).toBe(18)
    expect(resolveRunFontSize({ kind: 'pt', value: 24 * 0.75 }, 38)).toBe(18)
    expect(resolveRunFontSize({ kind: 'em', factor: 1.5 }, 16)).toBe(24)
    expect(resolveRunFontSize({ kind: 'pt', value: 200 }, 15.5)).toBe(72)
    expect(resolveRunFontSize({ kind: 'pt', value: 2 }, 15.5)).toBe(7)

    const fallbacks = { bodyFont: 'Microsoft YaHei', codeFont: 'Consolas' }
    expect(resolveSafeFontFace('"Times New Roman", serif', fallbacks)).toBe('Times New Roman')
    expect(resolveSafeFontFace('"Bad<Font>", Georgia', fallbacks)).toBe('Georgia')
    expect(resolveSafeFontFace('monospace', fallbacks)).toBe('Consolas')
    expect(resolveSafeFontFace('Arial"><evil', fallbacks)).toBeUndefined()

    const parsed = parsePptxInlineStyle(
      'color:#d32f2f; background-color:#fff176; font-size:24px; font-family:Georgia; position:fixed; background-image:url(x)'
    )
    expect(parsed).toEqual({
      color: '#d32f2f',
      backgroundColor: '#fff176',
      fontSize: { value: 24, unit: 'px' },
      fontFamily: 'Georgia'
    })
    expect(parsePptxInlineStyle('font-size:0px; color:var(--x); font-family:"bad<font>"')).toBeNull()
  })

  it('tracks scoped inline HTML tags, nested spans, and isolates adjacent different styles', () => {
    const md = [
      '## Scoped',
      '',
      '<span style="color:#d32f2f">outer <span class="noop">still-red</span> <u>**bold-u**</u> <span style="background-color:#fff176">both</span> back</span> plain',
      '',
      'H<sub>2</sub>O and X<sup>3</sup> and <kbd>Ctrl</kbd> and <a href="https://example.org">ok</a> <a href="javascript:alert(1)">no</a><script>evil()</script>'
    ].join('\n')

    const [slide] = buildSlidesFromMarkdown(md)
    expect(slide.blocks[0]).toMatchObject({
      type: 'paragraph',
      runs: [
        { text: 'outer still-red ', color: '#d32f2f' },
        { text: 'bold-u', color: '#d32f2f', bold: true, underline: true },
        { text: ' ', color: '#d32f2f' },
        { text: 'both', color: '#d32f2f', backgroundColor: '#fff176' },
        { text: ' back', color: '#d32f2f' },
        { text: ' plain' }
      ]
    })
    expect(slide.blocks[1]).toMatchObject({
      type: 'paragraph',
      runs: expect.arrayContaining([
        expect.objectContaining({ text: '2', subscript: true }),
        expect.objectContaining({ text: '3', superscript: true }),
        expect.objectContaining({ text: 'Ctrl', kbd: true, code: true }),
        expect.objectContaining({ text: 'ok', href: 'https://example.org' }),
        { text: ' no' }
      ])
    })
    const fullText = slide.blocks[1].type === 'paragraph' ? slide.blocks[1].runs.map(r => r.text).join('') : ''
    expect(fullText).not.toContain('evil()')
  })

  it('respects highlightSyntax, superSubScript, and inlineDiff options without breaking GFM del, code, math, escapes, or URLs', () => {
    const md = [
      '## Syntax',
      '',
      '~~deleted~~ and H~2~O and X^3^ and ==**marked**== and {+added+} and {-removed-}',
      '',
      'Guards: `a == b` `H~2~O` \\==lit\\== \\~lit\\~ \\^lit\\^ ===eq=== $x^3$ https://example.org/a~b~c?x==y==z&p=a^b^c'
    ].join('\n')

    const [enabled] = buildSlidesFromMarkdown(md, {
      syntaxOptions: { highlightSyntax: true, superSubScript: true, inlineDiff: true }
    })
    expect(enabled.blocks[0]).toMatchObject({
      type: 'paragraph',
      runs: expect.arrayContaining([
        expect.objectContaining({ text: 'deleted', strike: true }),
        expect.objectContaining({ text: '2', subscript: true }),
        expect.objectContaining({ text: '3', superscript: true }),
        expect.objectContaining({ text: 'marked', mark: true, bold: true }),
        expect.objectContaining({ text: 'added', diff: 'add', underline: true }),
        expect.objectContaining({ text: 'removed', diff: 'del', strike: true })
      ])
    })
    if (enabled.blocks[0].type === 'paragraph') {
      const subRun = enabled.blocks[0].runs.find(r => r.text === '2')
      expect(subRun?.strike).toBeUndefined()
    }
    if (enabled.blocks[1].type === 'paragraph') {
      expect(enabled.blocks[1].runs.some(r => r.mark || r.subscript || r.superscript || r.diff)).toBe(false)
      const urlRun = enabled.blocks[1].runs.find(r => r.href?.startsWith('https://example.org/'))
      expect(urlRun?.href).toBe('https://example.org/a~b~c?x==y==z&p=a^b^c')
    }

    const [disabled] = buildSlidesFromMarkdown(md, {
      syntaxOptions: { highlightSyntax: false, superSubScript: false, inlineDiff: false }
    })
    if (disabled.blocks[0].type === 'paragraph') {
      const plain = disabled.blocks[0].runs.map(r => r.text).join('')
      expect(plain).toContain('==')
      expect(plain).toContain('X^3^')
      expect(plain).toContain('{+added+}')
      expect(disabled.blocks[0].runs.some(r => r.mark || r.subscript || r.superscript || r.diff)).toBe(false)
    }
  })

  it('preserves formatted title/subtitle runs across cover, section, content, and continuation slides and adjusts height for large font sizes', () => {
    const longList = Array.from({ length: 24 }, (_, i) => `- Item ${i + 1} with text`).join('\n')
    const md = [
      '# 研讨会 <span style="color:#c0392b">春季计划</span>',
      '',
      '报告人 <u>陈晓</u> 和 *Lin*',
      '',
      '## 重点 <mark>项目</mark> 与 [资料](https://example.org/plan)',
      '',
      longList
    ].join('\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2 })
    expect(slides[0].kind).toBe('cover')
    expect(slides[0].title).toBe('研讨会 春季计划')
    expect(slides[0].titleRuns).toEqual([
      { text: '研讨会 ' },
      { text: '春季计划', color: '#c0392b' }
    ])
    expect(slides[0].subtitleRuns).toEqual([
      { text: '报告人 ' },
      { text: '陈晓', underline: true },
      { text: ' 和 ' },
      { text: 'Lin', italic: true }
    ])
    const continuation = slides.filter(s => s.title.includes('重点'))
    expect(continuation.length).toBeGreaterThan(1)
    for (const page of continuation) {
      expect(page.titleRuns).toEqual(expect.arrayContaining([
        expect.objectContaining({ text: '项目', mark: true }),
        expect.objectContaining({ text: '资料', href: 'https://example.org/plan' })
      ]))
    }

    const normalH = estimateBlockHeight({ type: 'paragraph', runs: [{ text: 'Plan A' }] }, 8.8, 4)
    const largeH = estimateBlockHeight(
      { type: 'paragraph', runs: [{ text: 'Plan A', fontSize: { kind: 'pt', value: 36 } }] },
      8.8,
      4
    )
    expect(largeH).toBeGreaterThan(normalH * 1.6)
  })

  it('emits native OOXML run properties, dark-theme contrast, XML-safe fonts, alert tints, and highlighted code runs', async() => {
    const codeText = 'const count = 42\n\n// comment\nreturn count'
    const highlighted = parseHighlightedCodeLines([
      '<span class="mu-export-code-line"><span class="token keyword">const</span> count <span class="token operator">=</span> <span class="token number">42</span>\n</span>',
      '<span class="mu-export-code-line">\n</span>',
      '<span class="mu-export-code-line"><span class="token comment">// comment</span>\n</span>',
      '<span class="mu-export-code-line"><span class="token keyword">return</span> count\n</span>'
    ].join(''))
    expect(highlighted).not.toBeNull()

    const md = [
      '# 研讨会 <span style="color:#c0392b">春季计划</span>',
      '',
      '报告人 <u>陈晓</u> 和 *Lin*',
      '',
      '## 重点 <mark>项目</mark> 与 [资料](https://example.org/plan)',
      '',
      '建议 <span style="color:#d32f2f;background-color:#fff176;font-size:24px;font-family:Georgia">Plan A</span> 与 ==高亮== 与 H~2~O 与 X^3^，`a == b`。',
      '',
      '> [!TIP]',
      '> 注意 <mark>日期</mark>',
      '',
      '- [x] <mark>完成</mark> 筛选',
      '- [ ] 等待确认',
      '',
      '| [标题链接](https://example.org/h) | 公式 | 数值 |',
      '| :-- | :--: | --: |',
      '| <u>甲</u> | CO<sub>2</sub> | <span style="color:#d32f2f">42</span> |',
      '',
      '```ts',
      codeText,
      '```'
    ].join('\n')

    for (const theme of ['light', 'dark'] as const) {
      const buffer = await renderExportPPTX(md, {
        theme,
        fontFamily: 'Bad"Font<Inject>',
        syntaxOptions: { highlightSyntax: true, superSubScript: true },
        renderedCode: highlighted ? { [pptxCodeBlockKey('ts', codeText)]: highlighted } : undefined
      })
      const entries = readZipEntries(buffer)
      const slide1 = entries.get('ppt/slides/slide1.xml')?.toString('utf8') ?? ''
      const slide2 = entries.get('ppt/slides/slide2.xml')?.toString('utf8') ?? ''
      const allXml = [...entries]
        .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
        .map(([, data]) => data.toString('utf8'))
        .join('\n')

      expect(allXml).not.toContain('Bad"Font<Inject>')
      expect(slide1).toContain('<a:srgbClr val="C0392B"/>')
      expect(slide1).toContain('u="sng"')
      expect(slide1).toContain('i="1"')

      expect(slide2).toContain('<a:highlight>')
      expect(slide2).toContain('<a:hlinkClick')
      expect(allXml).toContain('sz="1800"')
      expect(allXml).toContain('typeface="Georgia"')
      expect(allXml).toContain('<a:srgbClr val="FFF176"/>')
      expect(allXml).toContain('<a:srgbClr val="D32F2F"/>')
      expect(allXml).toContain('baseline="-40000"')
      expect(allXml).toContain('baseline="30000"')
      expect(allXml).toContain('☑\uFE0E')
      expect(allXml).toContain('<a:tbl>')
      expect(allXml).toContain(theme === 'dark' ? '<a:srgbClr val="052E16"/>' : '<a:srgbClr val="F0FDF4"/>')
      // Prism keyword and comment colors are emitted as native editable runs.
      expect(allXml).toContain(theme === 'dark' ? '<a:srgbClr val="C084FC"/>' : '<a:srgbClr val="7C3AED"/>')
      expect(allXml).toContain('<a:t>// comment</a:t>')

      if (theme === 'dark') {
        // Uncolored <mark> text over bright yellow highlight switches to dark ink for contrast.
        expect(allXml).toMatch(/<a:rPr[^>]*><a:solidFill><a:srgbClr val="0F172A"\/><\/a:solidFill><a:highlight><a:srgbClr val="FACC15"\/><\/a:highlight>/)
      }
      // Header hyperlink uses high-contrast light blue instead of dark blue on dark table header.
      if (theme === 'light') {
        expect(allXml).toContain('<a:srgbClr val="7DD3FC"/>')
      }
    }
  })

  it('computes wrapped multi-line title layout consistently and keeps divider below title text', async() => {
    const md = [
      '## <span style="font-size:48px">大型演示文稿里的标题应当能自动换行并且不盖住分隔线与后文</span>',
      '',
      '正文的第一句话，验证是否被标题遮挡。'
    ].join('\n')

    const dims = getSlideDimensions('16x9')
    const [slide] = buildSlidesFromMarkdown(md, { headingLevel: 2, aspectRatio: '16x9' })
    const layout = computeContentSlideLayout(slide, dims, false)
    expect(layout.titleWrapped).toBe(true)
    expect(layout.titleH).toBeGreaterThan(1.1)
    expect(layout.dividerY).toBeGreaterThan(layout.titleY + layout.titleH)
    expect(layout.contentStartY).toBeGreaterThan(layout.dividerY)
    expect(layout.availableH).toBeLessThan(dims.contentHeight)

    const entries = readZipEntries(await renderExportPPTX(md, { headingLevel: 2, aspectRatio: '16x9' }))
    const xml = entries.get('ppt/slides/slide1.xml')?.toString('utf8') ?? ''
    const titleBox = /<p:sp>[\s\S]*?<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="(\d+)"\/>[\s\S]*?大型演示文稿里的标题/.exec(xml)
    const dividerBox = /<p:sp>[\s\S]*?<a:off x="\d+" y="(\d+)"\/><a:ext cx="\d+" cy="22860"\/>/.exec(xml)
    expect(titleBox).not.toBeNull()
    expect(dividerBox).not.toBeNull()
    if (titleBox && dividerBox) {
      const titleBottom = Number(titleBox[1]) + Number(titleBox[2])
      const dividerTop = Number(dividerBox[1])
      expect(dividerTop).toBeGreaterThan(titleBottom)
    }
  })

  it('splits oversized paragraphs, single list items, alerts, and table rows across pages without losing text or styles', async() => {
    const sentence = '这段带颜色的文字较长，需要根据实际可用空间自动换页。'
    const longParagraph = sentence.repeat(5)
    const longListItem = sentence.repeat(4)
    const longTableCell = sentence.repeat(6)
    const md = [
      '## 大号正文',
      '',
      `<!-- notes: Keep notes only on the first page -->`,
      '',
      `<span style="color:#c55d24;font-size:48px">${longParagraph}</span>`,
      '',
      '结尾',
      '',
      '## <u>列表标题</u>',
      '',
      `1. <span style="color:#ff0000;font-size:48px">${longListItem}</span>`,
      '2. <mark>结束</mark>',
      '',
      '## 超长提示与表格',
      '',
      '> [!WARNING]',
      `> <span style="font-size:48px">${longListItem}</span>`,
      '',
      '| 标题 | 内容 |',
      '| -- | -- |',
      `| 常规 | <span style="color:#ff0000;font-size:36px">${sentence.repeat(2)}</span> |`,
      `| 超高 | <span style="color:#ff0000;font-size:48px">${longTableCell}</span> |`
    ].join('\n')

    const dims = getSlideDimensions('16x9')
    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2, aspectRatio: '16x9' })

    const paraSlides = slides.filter(s => s.title === '大号正文')
    expect(paraSlides.length).toBeGreaterThan(1)
    expect(paraSlides[0].notes).toEqual(['Keep notes only on the first page'])
    expect(paraSlides.slice(1).every(s => s.notes.length === 0)).toBe(true)
    const reassembledPara = paraSlides
      .flatMap(s => s.blocks.filter(b => b.type === 'paragraph'))
      .map(b => (b.type === 'paragraph' ? b.runs.map(r => r.text).join('') : ''))
      .filter(t => t !== '结尾')
      .join('')
    expect(reassembledPara).toBe(longParagraph)
    for (const s of paraSlides) {
      const styledRuns = s.blocks.flatMap(b => (b.type === 'paragraph' ? b.runs : [])).filter(r => r.text !== '结尾')
      for (const r of styledRuns) {
        expect(r.color).toBe('#c55d24')
        expect(r.fontSize).toEqual({ kind: 'pt', value: 36 })
      }
      const layout = computeContentSlideLayout(s, dims, (s.partTotal ?? 1) > 1)
      const totalH = s.blocks.reduce((sum, b) => sum + estimateBlockHeight(b, dims.contentWidth, layout.availableH), 0)
      expect(totalH).toBeLessThanOrEqual(layout.availableH + 0.05)
    }

    const listSlides = slides.filter(s => s.title === '列表标题')
    expect(listSlides.length).toBeGreaterThan(1)
    for (const s of listSlides) {
      expect(s.titleRuns).toEqual([{ text: '列表标题', underline: true }])
    }
    const listItems = listSlides.flatMap(s => s.blocks.flatMap(b => (b.type === 'list' ? b.items : [])))
    const firstItemParts = listItems.filter(item => item.index === 1)
    expect(firstItemParts.length).toBeGreaterThan(1)
    expect(firstItemParts[0].continuation).toBeUndefined()
    expect(firstItemParts.slice(1).every(item => item.continuation === true)).toBe(true)
    expect(firstItemParts.map(item => item.runs.map(r => r.text).join('')).join('')).toBe(longListItem)
    const secondItem = listItems.find(item => item.index === 2)
    expect(secondItem?.runs).toEqual([{ text: '结束', mark: true }])

    const alertTableSlides = slides.filter(s => s.title === '超长提示与表格')
    const alertBlocks = alertTableSlides.flatMap(s => s.blocks.filter(b => b.type === 'blockquote'))
    expect(alertBlocks.length).toBeGreaterThan(1)
    expect(alertBlocks[0].type === 'blockquote' && alertBlocks[0].alertContinuation).toBeUndefined()
    expect(alertBlocks.slice(1).every(b => b.type === 'blockquote' && b.alertKind === 'WARNING' && b.alertContinuation === true)).toBe(true)
    expect(alertBlocks.map(b => (b.type === 'blockquote' ? b.runs.map(r => r.text).join('') : '')).join('')).toBe(longListItem)

    const tableBlocks = alertTableSlides.flatMap(s => s.blocks.filter(b => b.type === 'table'))
    expect(tableBlocks.length).toBeGreaterThanOrEqual(2)
    for (const tb of tableBlocks) {
      if (tb.type === 'table') expect(tb.headers).toHaveLength(2)
    }
    const normalRow = tableBlocks
      .flatMap(tb => (tb.type === 'table' ? tb.rows : []))
      .find(row => row[0]?.map(r => r.text).join('') === '常规')
    expect(normalRow?.[1]?.[0]?.fontSize).toEqual({ kind: 'pt', value: 27 })
    const tallCellReassembled = tableBlocks
      .flatMap(tb => (tb.type === 'table' ? tb.rows : []))
      .filter(row => row[0]?.map(r => r.text).join('') !== '常规')
      .map(row => row[1]?.map(r => r.text).join('') ?? '')
      .join('')
    expect(tallCellReassembled).toBe(longTableCell)

    const entries = readZipEntries(await renderExportPPTX(md, { headingLevel: 2, aspectRatio: '16x9' }))
    const allXml = [...entries]
      .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString('utf8'))
      .join('\n')
    expect(allXml).toContain('<a:tbl>')
    expect(allXml).toContain('sz="2700"')
    expect(allXml).toContain('sz="3600"')
  })

  it('paginates long wrapped code lines by visual height, locks font size, and preserves indentation, empty lines, and highlighting', async() => {
    const codeLines = Array.from({ length: 12 }, (_, i) =>
      i === 5
        ? ''
        : `  const number${i} = 'Some long sentence in the document. Some long sentence in the document. Some long sentence in the document. '`
    )
    const codeText = codeLines.join('\n')
    const highlightedLines = codeLines.map(line => (
      line === ''
        ? []
        : [
          { text: '  ' },
          { text: 'const', kind: 'keyword' as const },
          { text: line.slice(7, line.indexOf("'")) },
          { text: line.slice(line.indexOf("'")), kind: 'string' as const }
        ]
    ))

    const md = ['## 长代码', '', '```ts', codeText, '```', '', '代码结束'].join('\n')
    const dims = getSlideDimensions('16x9')
    const slides = buildSlidesFromMarkdown(md, {
      headingLevel: 2,
      aspectRatio: '16x9',
      renderedCode: { [pptxCodeBlockKey('ts', codeText)]: highlightedLines }
    })

    const codeSlides = slides.filter(s => s.title === '长代码')
    expect(codeSlides.length).toBeGreaterThan(1)
    const codeBlocks = codeSlides.flatMap(s => s.blocks.filter(b => b.type === 'code'))
    expect(codeBlocks.length).toBeGreaterThan(1)

    const fontSizes = new Set(codeBlocks.map(b => (b.type === 'code' ? b.fontSize : undefined)))
    expect(fontSizes.size).toBe(1)
    expect([...fontSizes][0]).toBe(10)

    const reassembledText = codeBlocks.map(b => (b.type === 'code' ? b.text : '')).join('\n')
    expect(reassembledText).toBe(codeText)
    const reassembledHighlightText = codeBlocks
      .flatMap(b => (b.type === 'code' ? (b.highlightedLines ?? []) : []))
      .map(line => line.map(run => run.text).join(''))
      .join('\n')
    expect(reassembledHighlightText).toBe(codeText)

    for (const s of codeSlides) {
      const layout = computeContentSlideLayout(s, dims, (s.partTotal ?? 1) > 1)
      const totalH = s.blocks.reduce((sum, b) => sum + estimateBlockHeight(b, dims.contentWidth, layout.availableH), 0)
      expect(totalH).toBeLessThanOrEqual(layout.availableH + 0.05)
    }

    const entries = readZipEntries(await renderExportPPTX(md, {
      headingLevel: 2,
      aspectRatio: '16x9',
      renderedCode: { [pptxCodeBlockKey('ts', codeText)]: highlightedLines }
    }))
    const slide1Xml = entries.get('ppt/slides/slide1.xml')?.toString('utf8') ?? ''
    const slide2Xml = entries.get('ppt/slides/slide2.xml')?.toString('utf8') ?? ''
    expect(slide1Xml).toContain('<a:srgbClr val="7C3AED"/>')
    expect(slide2Xml).toContain('<a:srgbClr val="7C3AED"/>')
    const codeShapeSlide2 = slide2Xml.split('<p:sp>').find(part => part.includes('number11')) ?? ''
    expect(codeShapeSlide2).toContain('sz="1000"')
    expect(codeShapeSlide2).not.toContain('sz="1200"')
  })

  it('keeps header-only tables on continuation slides when the current slide is full', async() => {
    const md = [
      '## 最后是只有表头的表',
      '',
      ...Array.from({ length: 7 }, (_, i) => `事项 ${i + 1}\n`),
      '| <u>时间段</u> | 对接人 |',
      '|----|----|'
    ].join('\n')

    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2, aspectRatio: '16x9' })
    expect(slides.length).toBe(2)
    const tableSlide = slides.find(s => s.blocks.some(b => b.type === 'table'))
    expect(tableSlide).toBeDefined()
    expect(tableSlide?.partIndex).toBe(2)

    const entries = readZipEntries(await renderExportPPTX(md, { headingLevel: 2, aspectRatio: '16x9' }))
    const allXml = [...entries]
      .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString('utf8'))
      .join('\n')
    expect(allXml).toContain('<a:tbl>')
    expect(allXml).toContain('<a:t>时间段</a:t>')
    expect(allXml).toContain('<a:t>对接人</a:t>')
    expect(allXml).toContain('u="sng"')
  })

  it('fits large-font cover/section subtitles by shifting upward and upgrades overflowing subtitles to paginated content slides', async() => {
    const subtitle90 = '各组请在周五之前完成节目时长核对，并把需要的设备清单提交给现场负责人。合唱组本周新增两首返场曲，首次联排暂定下周四下午两点。演出场地的灯光和音响需要提前调试，请各组负责人预留十分钟。'
    const md = [
      '# <span style="font-size:48px">初夏音乐节排练周报</span>',
      '',
      `<span style="font-size:36px;color:#157370">${subtitle90}</span>`,
      '',
      '# 下一阶段',
      '',
      `<span style="font-size:36px;color:#157370">${subtitle90}</span>`
    ].join('\n')

    const dims = getSlideDimensions('16x9')
    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2, aspectRatio: '16x9' })
    expect(slides).toHaveLength(2)
    expect(slides[0].kind).toBe('cover')
    expect(slides[1].kind).toBe('section')

    const coverLayout = computeCoverSlideLayout(slides[0], dims)
    expect(coverLayout.fits).toBe(true)
    expect(coverLayout.titleY).toBeLessThan(dims.height * 0.3)
    expect(coverLayout.subtitleY + coverLayout.subtitleH).toBeLessThanOrEqual(dims.height - 0.44)

    const sectionLayout = computeSectionSlideLayout(slides[1], dims)
    expect(sectionLayout.fits).toBe(true)
    expect(sectionLayout.barY).toBeLessThan(dims.height * 0.36)
    expect(sectionLayout.subtitleY + sectionLayout.subtitleH).toBeLessThanOrEqual(dims.height - dims.contentBottom)

    // A short paragraph that still overflows vertically at 72px upgrades to paginated content slides.
    const hugeMd = [
      '# 超大封面',
      '',
      `<span style="font-size:72px">${'需要自动分页的超大字号副标题内容。'.repeat(5)}</span>`
    ].join('\n')
    const hugeSlides = buildSlidesFromMarkdown(hugeMd, { headingLevel: 2, aspectRatio: '16x9' })
    expect(hugeSlides.length).toBeGreaterThan(1)
    expect(hugeSlides.every(s => s.kind === 'content')).toBe(true)
    const joined = hugeSlides
      .flatMap(s => s.blocks.filter(b => b.type === 'paragraph'))
      .map(b => (b.type === 'paragraph' ? b.runs.map(r => r.text).join('') : ''))
      .join('')
    expect(joined).toBe('需要自动分页的超大字号副标题内容。'.repeat(5))
  })

  it('paginates failed diagram source fallback without losing lines while keeping rendered diagrams indivisible', async() => {
    const failedMermaid = ['not-a-diagram', ...Array.from({ length: 35 }, (_, i) => `node${i} [text${i}]`)].join('\n')
    const validMermaid = 'graph LR\nA-->B'
    const md = [
      '## 未成功出图时',
      '',
      '```mermaid',
      failedMermaid,
      '```',
      '',
      '## 成功出图时',
      '',
      '```mermaid',
      validMermaid,
      '```'
    ].join('\n')

    const renderedDiagrams = {
      [diagramBlockKey('mermaid', validMermaid)]: {
        dataUrl: SAMPLE_PNG_DATA_URL,
        width: 400,
        height: 200
      }
    }
    const slides = buildSlidesFromMarkdown(md, { headingLevel: 2, aspectRatio: '16x9', renderedDiagrams })
    const failedSlides = slides.filter(s => s.title === '未成功出图时')
    expect(failedSlides.length).toBeGreaterThan(1)
    const reassembled = failedSlides
      .flatMap(s => s.blocks.filter(b => b.type === 'code'))
      .map(b => (b.type === 'code' ? b.text : ''))
      .join('\n')
    expect(reassembled).toBe(failedMermaid)

    const validSlides = slides.filter(s => s.title === '成功出图时')
    expect(validSlides).toHaveLength(1)

    const entries = readZipEntries(await renderExportPPTX(md, { headingLevel: 2, aspectRatio: '16x9', renderedDiagrams }))
    const allXml = [...entries]
      .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString('utf8'))
      .join('\n')
    expect(allXml).toContain('not-a-diagram')
    expect(allXml).toContain('node24 [text24]')
    expect(allXml).toContain('node34 [text34]')
    expect(slidePictures(entries)).toHaveLength(1)
  })
})
