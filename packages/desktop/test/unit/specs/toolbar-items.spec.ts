import { describe, expect, it } from 'vitest'
import {
  defaultToolbarItems,
  defaultToolbarSize,
  normalizeToolbarItems,
  normalizeToolbarSize,
  toolbarItems,
  toolbarSizeOptions,
  toolbarSizes
} from '@shared/preferences/toolbar'

describe('toolbar item preferences', () => {
  it('places superscript and subscript between strike and inline code only for new defaults', () => {
    expect(defaultToolbarItems).toHaveLength(15)
    expect(toolbarItems).toHaveLength(26)
    const delIndex = defaultToolbarItems.indexOf('del')
    expect(defaultToolbarItems.slice(delIndex, delIndex + 4)).toEqual(['del', 'sup', 'sub', 'inline_code'])
    const oldWithoutScripts = defaultToolbarItems.filter(id => id !== 'sup' && id !== 'sub')
    expect(normalizeToolbarItems(oldWithoutScripts)).toEqual(oldWithoutScripts)
    const oldWithoutCode = oldWithoutScripts.filter(id => id !== 'inline_code')
    expect(normalizeToolbarItems(oldWithoutCode)).toEqual(oldWithoutCode)
    const extras = ['clear', 'inline_math', 'mark', 'u', 'hr']
    expect(normalizeToolbarItems(extras)).toEqual(extras)
  })

  it('keeps drawing and extension menus independently configurable beside the table picker', () => {
    const table = defaultToolbarItems.indexOf('table')
    expect(defaultToolbarItems.slice(table, table + 4)).toEqual(['table', 'diagrams', 'extensions', 'footnote'])
    expect(normalizeToolbarItems(['diagrams', 'table', 'diagrams'])).toEqual(['diagrams', 'table'])
    const hidden = defaultToolbarItems.filter(id => id !== 'diagrams')
    expect(normalizeToolbarItems(hidden)).toEqual(hidden)
  })

  it('keeps the chosen order and ignores unknown or duplicate items', () => {
    expect(normalizeToolbarItems(['image', 'no', 'image', 'link'])).toEqual(['image', 'link'])
    expect(normalizeToolbarItems([])).toEqual([])
  })

  it('restores defaults for invalid or obsolete configurations', () => {
    expect(normalizeToolbarItems(null)).toEqual(defaultToolbarItems)
    expect(normalizeToolbarItems(['obsolete'])).toEqual(defaultToolbarItems)
  })

  it('normalizes toolbar sizes and exposes all four tiers in order', () => {
    expect(defaultToolbarSize).toBe('standard')
    expect(toolbarSizes).toEqual(['compact', 'standard', 'large', 'extraLarge'])
    expect(toolbarSizeOptions.map(({ value }) => value)).toEqual(toolbarSizes)
    for (const size of toolbarSizes) expect(normalizeToolbarSize(size)).toBe(size)
    for (const invalid of [undefined, null, '', 'medium', 'huge', 32]) {
      expect(normalizeToolbarSize(invalid)).toBe('standard')
    }
  })
})
