import { describe, expect, it } from 'vitest'
import { featuredThemes } from 'common/theme'
import { featuredSample } from '@/prefComponents/theme/featuredSamples'

describe('featured theme documents', () => {
  it.each(['zh-CN', 'en'])('has distinct documents covering all six heading levels in %s', locale => {
    const titles = new Set<string>()
    for (const { id } of featuredThemes) {
      const sample = featuredSample(id, locale)
      expect(sample, id).toBeDefined()
      if (!sample) continue
      const { filename, markdown } = sample
      expect(markdown.startsWith('# ' + filename.slice(0, -3) + '\n'), id).toBe(true)
      expect(markdown.match(/^#+(?= )/gm), id).toEqual(['#', '##', '###', '####', '#####', '######'])
      titles.add(filename)
    }
    expect(titles.size).toBe(featuredThemes.length)
  })

  it('uses the default for ordinary themes and custom copies even when the base is featured', () => {
    expect(featuredSample('nord', 'zh-CN')).toBeUndefined()
    expect(featuredSample({ version: 1, name: 'Copy', id: 'local:pine-ink:1', base: 'pine-ink', values: {} }, 'en')).toBeUndefined()
  })

  it('uses Chinese for both Chinese locales and English elsewhere', () => {
    expect(featuredSample('valley-rift', 'zh-TW')?.filename).toBe('山河两断.md')
    expect(featuredSample('valley-reunion', 'ja')?.filename).toBe('The Unison Sign.md')
  })
})
