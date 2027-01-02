import { assert, describe, expect, it } from 'vitest'
import { MarkdownToState } from '@muyajs/core/state/markdownToState'
import { featuredThemes } from 'common/theme'
import { featuredSample } from '@/prefComponents/theme/featuredSamples'

const parser = new MarkdownToState({
  githubAlerts: true,
  fancyLists: true,
  multilineBlockquote: true,
  footnote: true,
  texMathGfm: true,
  texMathSingleBackslash: true,
  texMathDoubleBackslash: true
})

const illustrations = import.meta.glob('/static/theme-preview/featured/*.{svg,png}')
const sampleThemes = featuredThemes.filter(theme => theme.id !== 'liquid-glass-light')

describe('featured theme documents', () => {
  it.each(['zh-CN', 'en'])('preserves the same glass manuscript in both palettes in %s', locale => {
    const sample = featuredSample('liquid-glass', locale)
    expect(sample).toBeDefined()
    expect(featuredSample('liquid-glass-light', locale)).toEqual(sample)
  })

  it.each(['zh-CN', 'en'])('has distinct documents covering all six heading levels in %s', locale => {
    const titles = new Set<string>()
    for (const { id } of sampleThemes) {
      const sample = featuredSample(id, locale)
      expect(sample, id).toBeDefined()
      if (!sample) continue
      const { filename, markdown } = sample
      const blocks = parser.generate(markdown)
      expect(blocks[0].name, id).toBe('frontmatter')
      expect(blocks[1], id).toMatchObject({ name: 'atx-heading', text: '# ' + filename.slice(0, -3) })
      const headings = blocks.filter(block => block.name === 'atx-heading' || block.name === 'setext-heading')
      const chapters = headings.filter(heading => !/^#+\s+\| /.test(heading.text))
      const levels = [1, 2, 3, 4, 5, 6]
      expect(chapters.map(heading => heading.meta.level), id).toEqual(levels)
      // The picker positions its H1–H6 labels on :first-of-type, including hidden tab titles.
      for (const chapter of chapters.filter((item, index) => levels.indexOf(item.meta.level) === index)) {
        expect(headings.find(heading => heading.meta.level === chapter.meta.level), id).toBe(chapter)
      }
      titles.add(filename)
    }
    expect(titles.size).toBe(sampleThemes.length)
  })

  for (const locale of ['zh-CN', 'en']) {
    it.each(sampleThemes)(`parses an offline sample with Markdown extensions in ${locale} for $id`, ({ id }) => {
      const sample = featuredSample(id, locale)
      assert(sample)
      const { markdown } = sample
      const blocks = parser.generate(markdown)
      expect(blocks.map(block => block.name)).toEqual(expect.arrayContaining([
        'bullet-list', 'order-list', 'task-list', 'table', 'footnote', 'math-block', 'thematic-break', 'setext-heading'
      ]))
      expect(blocks.some(block => block.name === 'block-quote' && block.meta?.style === 'fenced')).toBe(true)
      const alerts = blocks.filter(block => block.name === 'github-alert')
      expect(alerts.map(alert => alert.meta.type.toLowerCase()).sort()).toEqual(['caution', 'important', 'note', 'tip', 'warning'])
      const code = blocks.filter(block => block.name === 'code-block')
      expect(code.some(block => block.meta.type === 'indented')).toBe(true)
      expect(code.some(block => block.meta.lang === 'input')).toBe(true)
      const example = code.find(block => /title=".+".*\{[\d,-]+\}.*max-lines=\d+/.test(block.meta.lang))
      assert(example)
      const limit = Number(/max-lines=(\d+)/.exec(example.meta.lang)?.[1])
      expect(example.text.split('\n').length).toBeGreaterThan(limit)
      const diagrams = blocks.filter(block => block.name === 'diagram')
      expect(diagrams.map(block => block.meta.type).sort()).toEqual(['flowchart', 'mermaid', 'sequence', 'vega-lite'])
      const chart = diagrams.find(block => block.meta.type === 'vega-lite')
      assert(chart)
      expect(JSON.parse(chart.text).data.values.length).toBeGreaterThanOrEqual(4)
      // PlantUML normally asks a remote server for an image. Keep its source next to the local sequence diagram.
      expect(code.some(block => block.text.includes('@startuml') && block.text.includes('@enduml'))).toBe(true)
      for (const marker of ['<!-- tabs -->', '<!-- /tabs -->', '<!-- fold -->', '<!-- fold open -->',
        '<!-- table-layout:', '<!-- drawing-layout:', 'data-blank=', '<ruby>', '<kbd>', '<details>', '==', '~~', '[-', '{+']) {
        expect(markdown).toContain(marker)
      }
      expect(markdown.match(/<!-- \/fold -->/g)).toHaveLength(2)
      const expanded = markdown.replace(/<!-- fold -->[\s\S]*?<!-- \/fold -->/g, '')
      for (const visible of ['<!-- tabs -->', '$$', example.meta.lang, '[!WARNING]', '[!CAUTION]']) {
        expect(expanded).toContain(visible)
      }
      expect(markdown).toMatch(/\shttps?:\/\/[^\s<>]+/)
      expect(markdown).toMatch(/<kbd>Esc<\/kbd>/)
      if (locale === 'zh-CN') expect(markdown).toMatch(/\*\*[^*]+：\*\*\p{Script=Han}/u)
      expect(markdown).toContain(`(./featured/${id}.svg`)
      const drawing = /data:application\/x-excalidraw;base64,([\w+/=]+)/.exec(markdown)
      assert(drawing)
      const scene = JSON.parse(Buffer.from(drawing[1], 'base64').toString())
      expect(scene.appState.name).toBe(id)
      expect(scene.elements.length).toBeGreaterThan(0)
      expect(illustrations[`/static/theme-preview/featured/${id}.svg`]).toBeDefined()
      expect(illustrations[`/static/theme-preview/featured/${id}.png`]).toBeDefined()
    })
  }

  it('uses the default for ordinary themes and custom copies even when the base is featured', () => {
    expect(featuredSample('nord', 'zh-CN')).toBeUndefined()
    expect(featuredSample({ version: 1, name: 'Copy', id: 'local:pine-ink:1', base: 'pine-ink', values: {} }, 'en')).toBeUndefined()
  })

  it('uses Chinese for both Chinese locales and English elsewhere', () => {
    expect(featuredSample('airmail', 'zh-TW')).toEqual(featuredSample('airmail', 'zh-CN'))
    expect(featuredSample('airmail', 'ja')).toEqual(featuredSample('airmail', 'en'))
  })
})
