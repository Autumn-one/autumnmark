import { describe, expect, it } from 'vitest'
import { searchEmoji } from '@/components/editorWithTabs/emojiSearch'
import { shortcuts } from '@/components/editorWithTabs/symbols'

describe('emoji and symbol search', () => {
  it('keeps every shortcut and indexes complete sequences only once', () => {
    const entries = searchEmoji('')
    const values = new Set(entries.map(item => item.emoji))
    expect(values.size).toBe(entries.length)
    expect(values.size).toBeGreaterThan(4400)
    for (const value of Object.values(shortcuts).flat()) expect(values.has(value)).toBe(true)
    expect(values.has('🏻')).toBe(false)
    expect(values.has('👩🏽‍💻')).toBe(true)
  })

  it.each([
    ['点赞', '👍'], [':rocket:', '🚀'], ['无穷大', '∞'], ['right 箭头', '→'],
    ['👩🏽‍💻', '👩🏽‍💻'], ['square root', '√'], ['🇨🇳', '🇨🇳']
  ])('ranks %s', (query, expected) => {
    expect(searchEmoji(query)[0]?.emoji).toBe(expected)
  })

  it('keeps category browsing separate from global matches', () => {
    expect(searchEmoji('∞', 'arrows')).toHaveLength(0)
    expect(searchEmoji('', 'arrows').length).toBeGreaterThan(80)
    expect(searchEmoji('no-such-symbol-here')).toHaveLength(0)
  })
})
