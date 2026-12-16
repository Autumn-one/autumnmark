import { inflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import {
  buildSlidesFromMarkdown,
  diagramBlockKey
} from '../../../src/main/filesystem/pptxSlides'
import { renderExportPPTX } from '../../../src/main/filesystem/pptxExport'

/** Minimal ZIP reader for inspecting generated OOXML (.pptx) entries in unit tests. */
function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let offset = 0
  while (offset + 30 <= buffer.length) {
    if (buffer.readUInt32LE(offset) !== 0x04034b50) break
    const flags = buffer.readUInt16LE(offset + 6)
    const compression = buffer.readUInt16LE(offset + 8)
    const compressedSize = buffer.readUInt32LE(offset + 18)
    const nameLen = buffer.readUInt16LE(offset + 26)
    const extraLen = buffer.readUInt16LE(offset + 28)
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen)
    const dataStart = offset + 30 + nameLen + extraLen

    // Data descriptor flag (bit 3): locate size from the central directory instead.
    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      return readZipViaCentralDirectory(buffer)
    }

    const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
    const content = compression === 8 ? inflateRawSync(compressed) : Buffer.from(compressed)
    entries.set(name, content)
    offset = dataStart + compressedSize
  }
  return entries
}

function readZipViaCentralDirectory(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let eocd = -1
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd === -1) return entries

  const cdOffset = buffer.readUInt32LE(eocd + 16)
  const cdSize = buffer.readUInt32LE(eocd + 12)
  let ptr = cdOffset
  while (ptr < cdOffset + cdSize && ptr + 46 <= buffer.length) {
    if (buffer.readUInt32LE(ptr) !== 0x02014b50) break
    const compression = buffer.readUInt16LE(ptr + 10)
    const compressedSize = buffer.readUInt32LE(ptr + 20)
    const nameLen = buffer.readUInt16LE(ptr + 28)
    const extraLen = buffer.readUInt16LE(ptr + 30)
    const commentLen = buffer.readUInt16LE(ptr + 32)
    const localOffset = buffer.readUInt32LE(ptr + 42)
    const name = buffer.toString('utf8', ptr + 46, ptr + 46 + nameLen)

    const localNameLen = buffer.readUInt16LE(localOffset + 26)
    const localExtraLen = buffer.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLen + localExtraLen
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
    const content = compression === 8 ? inflateRawSync(compressed) : Buffer.from(compressed)
    entries.set(name, content)

    ptr += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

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
    const mediaFiles = [...entries.keys()].filter(name => name.startsWith('ppt/media/'))
    expect(mediaFiles.length).toBeGreaterThanOrEqual(2)
  })

  it('supports dark, academic, and 4x3 layouts without throwing', async() => {
    const md = '# Title\n\n## Slide\n\nHello **world**\n\n$$E = mc^2$$'
    const darkBuf = await renderExportPPTX(md, { theme: 'dark', aspectRatio: '4x3' })
    const academicBuf = await renderExportPPTX(md, { theme: 'academic', aspectRatio: '16x10' })

    expect(darkBuf.subarray(0, 4).toString('binary')).toBe('PK\x03\x04')
    expect(academicBuf.subarray(0, 4).toString('binary')).toBe('PK\x03\x04')
  })
})
