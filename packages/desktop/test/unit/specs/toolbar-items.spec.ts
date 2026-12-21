import { describe, expect, it } from 'vitest'
import { defaultToolbarItems, normalizeToolbarItems } from '@shared/preferences/toolbar'

describe('toolbar item preferences', () => {
  it('adds inline code after strike only for new defaults', () => {
    expect(defaultToolbarItems).toHaveLength(11)
    expect(defaultToolbarItems[defaultToolbarItems.indexOf('del') + 1]).toBe('inline_code')
    const old = defaultToolbarItems.filter(id => id !== 'inline_code')
    expect(normalizeToolbarItems(old)).toEqual(old)
    const extras = ['clear', 'inline_math', 'mark', 'u', 'hr']
    expect(normalizeToolbarItems(extras)).toEqual(extras)
  })

  it('keeps the chosen order and ignores unknown or duplicate items', () => {
    expect(normalizeToolbarItems(['image', 'no', 'image', 'link'])).toEqual(['image', 'link'])
    expect(normalizeToolbarItems([])).toEqual([])
  })

  it('restores defaults for invalid or obsolete configurations', () => {
    expect(normalizeToolbarItems(null)).toEqual(defaultToolbarItems)
    expect(normalizeToolbarItems(['obsolete'])).toEqual(defaultToolbarItems)
  })
})
